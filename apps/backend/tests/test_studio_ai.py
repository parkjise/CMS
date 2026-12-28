# ruff: noqa: F811 — 픽스처를 다른 테스트 파일에서 가져와 쓴다
"""T-392 말로 꾸미기 — 고른 블록 하나 (스튜디오 기획 14장).

- AI 답(명령)을 스튜디오 명령 검사로 본 결과만, 저장하지 않는다
- 고른 블록만 · 글 · 디자인 · 모양만, AI 가 하지 않는 일은 이유와 함께 거절
- 문구 추천 월 한도를 함께 쓰고, 모델이 답했으면 형식이 틀려도 센다
"""

import json

import pytest
from httpx import AsyncClient

from app.services import ai as ai_service
from app.services import feature as feature_service
from app.services import section_look, section_manage, site_cache, studio_ai
from tests.test_ai_assist import _enable, _fill_usage
from tests.test_code_layout import _sql
from tests.test_template_carry import (
    A_SAMPLE,
    _apply,
    two_code_templates,  # noqa: F401 (픽스처)
)
from tests.test_templates_code import _sections
from tests.test_tenant_viewer import viewer_headers  # noqa: F401 (픽스처)

URL = "/api/v1/ai/studio-edit"


@pytest.fixture(autouse=True)
async def _setup(test_tenant: dict, monkeypatch):
    monkeypatch.setattr(section_manage, "load_sample", lambda code: A_SAMPLE)

    async def fake_purge(_db, _tenant_id):
        return True

    monkeypatch.setattr(site_cache, "purge_site", fake_purge)
    await _sql(
        "UPDATE tenants SET plan_type = 'STANDARD' WHERE id = :t",
        {"t": test_tenant["id"]},
    )
    await _enable(test_tenant["id"], "AI_COPY_SUGGEST")
    await feature_service.invalidate_cache(test_tenant["id"])
    yield
    for table in ("ai_usage_log", "tenant_features"):
        await _sql(
            f"DELETE FROM {table} WHERE tenant_id = :t", {"t": test_tenant["id"]}
        )
    await feature_service.invalidate_cache(test_tenant["id"])


class _Model:
    """모델 대신 — 받은 안내문을 남기고 정한 답을 돌려준다"""

    def __init__(self, monkeypatch, answer: str | Exception) -> None:
        self.messages: list = []
        self.answer = answer
        monkeypatch.setattr(ai_service, "_call_model", self)

    async def __call__(self, messages, **_options):
        self.messages = messages
        if isinstance(self.answer, Exception):
            raise self.answer
        return self.answer, 77


async def _home(client: AsyncClient, headers: dict, templates: dict):
    await _apply(client, headers, templates["a"], "replace_with_sample")
    pages = (await client.get("/api/v1/pages", headers=headers)).json()["data"]
    items = pages["pages"] if isinstance(pages, dict) else pages
    page = next(p for p in items if p["page_key"] == "home")
    home = [s for s in await _sections(client, headers) if s["page_key"] == "home"]
    home.sort(key=lambda s: s["display_order"])
    by_type = {s["section_type"]: (f"b{i}", s) for i, s in enumerate(home, start=1)}
    return page["id"], by_type


def _answer(*commands: dict, summary: str = "휴대폰을 한 줄로 바꿨어요") -> str:
    return (
        "```json\n"
        + json.dumps(
            {"summary": summary, "commands": list(commands)}, ensure_ascii=False
        )
        + "\n```"
    )


async def _usage_count(tenant_id: str) -> int:
    rows = await _sql(
        "SELECT count(*) AS n FROM ai_usage_log WHERE tenant_id = :t"
        " AND action_type = 'assist_studio_edit'",
        {"t": tenant_id},
    )
    return int(rows[0]["n"])


class TestStudioEdit:
    async def test_block_changes_checked_not_saved(
        self, client, auth_headers, test_tenant, two_code_templates, monkeypatch
    ):
        page_id, by_type = await _home(client, auth_headers, two_code_templates)
        intro, section = by_type["INTRO"]
        hero, _ = by_type["HERO_SLIDER"]
        model = _Model(
            monkeypatch,
            _answer(
                {
                    "op": "set_fields",
                    "block": intro,
                    "values": {"title": "말로 바꾼 제목"},
                },
                {
                    "op": "set_style",
                    "block": intro,
                    "style": {"mobile": {"columns": 1}},
                },
                {"op": "set_style", "block": hero, "style": {"pc": {"gap": 8}}},
                {"op": "move_block", "block": intro},
                {"op": "publish"},
            ),
        )
        resp = await client.post(
            URL,
            json={
                "page_id": page_id,
                "section_id": section["id"],
                "instruction": "휴대폰은 한 줄에 하나씩, 제목은 더 짧게",
            },
            headers=auth_headers,
        )
        assert resp.status_code == 200, resp.text
        data = resp.json()["data"]
        results = data["results"]
        assert [r["ok"] for r in results] == [True, True, False, False, False]
        assert results[0]["after"] == {
            "title": {"value": "말로 바꾼 제목", "format": "plain"}
        }
        assert results[0]["section_id"] == section["id"]
        assert results[1]["after"]["mobile"] == {"columns": 1}
        assert results[2]["reason"] == studio_ai.MSG_ONLY_BLOCK
        assert results[3]["reason"] == studio_ai.MSG_LATER
        assert "공개" in results[4]["reason"]
        assert (data["ok_count"], data["rejected_count"]) == (2, 3)
        assert data["summary"] == "휴대폰을 한 줄로 바꿨어요"
        assert data["usage"]["used"] == 1
        assert data["usage"]["limit"] == ai_service.monthly_limit("STANDARD")

        # AI 에는 고른 블록 정보만 — 별명 · 글 칸 · 디자인 범위
        # (진짜 id · 주소 칸은 없다)
        system, human = model.messages[0].content, model.messages[1].content
        assert "columns: 1~6" in system
        assert f'"block": "{intro}"' in human
        assert "A 소개 제목" in human
        assert section["id"] not in human
        assert "button_url" not in human
        assert "휴대폰은 한 줄에 하나씩" in human

        # 저장하지 않는다 · 사용량은 하나
        rows = await _sql(
            "SELECT st.field_value, s.style FROM sections s"
            " JOIN section_settings st ON st.section_id = s.id"
            " WHERE s.id = :i AND st.field_key = 'title'",
            {"i": section["id"]},
        )
        assert rows[0]["field_value"] == "A 소개 제목"
        assert not (rows[0]["style"] or {}).get("mobile")
        assert await _usage_count(test_tenant["id"]) == 1

    async def test_look_choices_sent_and_checked(
        self, client, auth_headers, two_code_templates, monkeypatch
    ):
        page_id, by_type = await _home(client, auth_headers, two_code_templates)
        intro, section = by_type["INTRO"]
        looks = {
            "blocks": {
                "INTRO": {
                    "default": "basic",
                    "looks": [
                        {"key": "basic", "label": "기본"},
                        {"key": "split", "label": "사진 옆 글", "fill": {"x": 1}},
                    ],
                }
            }
        }
        monkeypatch.setattr(section_look, "load_looks", lambda code: looks)
        model = _Model(
            monkeypatch,
            _answer(
                {"op": "set_look", "block": intro, "look": "split"},
                {"op": "set_look", "block": intro, "look": "nope"},
            ),
        )
        resp = await client.post(
            URL,
            json={
                "page_id": page_id,
                "section_id": section["id"],
                "instruction": "사진 옆에 글",
            },
            headers=auth_headers,
        )
        results = resp.json()["data"]["results"]
        assert [r["ok"] for r in results] == [True, False]
        assert results[0]["after"] == {"look": "split"}
        assert "사진 옆 글" in model.messages[1].content
        assert '"fill"' not in model.messages[1].content  # 예시 값은 보내지 않는다

    async def test_bad_answer_counts_and_502(
        self, client, auth_headers, test_tenant, two_code_templates, monkeypatch
    ):
        page_id, by_type = await _home(client, auth_headers, two_code_templates)
        _, section = by_type["INTRO"]
        _Model(monkeypatch, "모르겠어요")
        body = {"page_id": page_id, "section_id": section["id"], "instruction": "x"}
        resp = await client.post(URL, json=body, headers=auth_headers)
        assert resp.status_code == 502
        assert resp.json()["error"]["message"] == studio_ai.MSG_FAILED
        assert await _usage_count(test_tenant["id"]) == 1  # 답했으니 센다

        _Model(monkeypatch, TimeoutError())
        resp = await client.post(URL, json=body, headers=auth_headers)
        assert resp.status_code == 502
        assert await _usage_count(test_tenant["id"]) == 1  # 답이 없으면 안 센다

    async def test_limit_shared_with_copy_suggest(
        self, client, auth_headers, test_tenant, two_code_templates, monkeypatch
    ):
        page_id, by_type = await _home(client, auth_headers, two_code_templates)
        _, section = by_type["INTRO"]
        await _fill_usage(test_tenant["id"], ai_service.monthly_limit("STANDARD") or 0)
        model = _Model(monkeypatch, _answer())
        resp = await client.post(
            URL,
            json={"page_id": page_id, "section_id": section["id"], "instruction": "x"},
            headers=auth_headers,
        )
        assert resp.status_code == 422
        assert resp.json()["error"]["message"] == studio_ai.MSG_LIMIT
        assert model.messages == []  # 모델을 부르지 않는다

    async def test_not_found_and_input(
        self, client, auth_headers, two_code_templates, monkeypatch
    ):
        page_id, by_type = await _home(client, auth_headers, two_code_templates)
        _, section = by_type["INTRO"]
        _Model(monkeypatch, _answer())
        other = "00000000-0000-0000-0000-000000000001"
        for body in (
            {"page_id": other, "section_id": section["id"], "instruction": "x"},
            {"page_id": page_id, "section_id": other, "instruction": "x"},
        ):
            resp = await client.post(URL, json=body, headers=auth_headers)
            assert resp.status_code == 404, resp.text
        too_long = {
            "page_id": page_id,
            "section_id": section["id"],
            "instruction": "가" * 501,
        }
        resp = await client.post(URL, json=too_long, headers=auth_headers)
        assert resp.status_code == 400
        assert resp.json()["error"]["code"] == "VALIDATION_ERROR"

    async def test_switch_off_viewer_and_auth(
        self, client, auth_headers, viewer_headers, test_tenant, monkeypatch
    ):
        model = _Model(monkeypatch, _answer())
        body = {
            "page_id": "00000000-0000-0000-0000-000000000001",
            "section_id": "00000000-0000-0000-0000-000000000002",
            "instruction": "x",
        }
        assert (await client.post(URL, json=body)).status_code == 401
        resp = await client.post(URL, json=body, headers=viewer_headers)
        assert resp.status_code == 403
        await _sql(
            "UPDATE tenant_features SET is_enabled = false WHERE tenant_id = :t",
            {"t": test_tenant["id"]},
        )
        await feature_service.invalidate_cache(test_tenant["id"])
        resp = await client.post(URL, json=body, headers=auth_headers)
        assert resp.status_code == 403
        assert model.messages == []


class TestParse:
    def test_parse_answer(self):
        summary, commands = studio_ai.parse_answer(
            '{"summary": " 바꿨어요 ", "commands": [{"op": "set_look"}, 3]}'
        )
        assert summary == "바꿨어요"
        assert commands == [{"op": "set_look"}]
        with pytest.raises(ValueError):
            studio_ai.parse_answer('["x"]')
        with pytest.raises(ValueError):
            studio_ai.parse_answer('{"summary": "x"}')
