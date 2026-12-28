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
from tests.test_board_latest import _board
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


class TestPageScope:
    """페이지 전체 (T-393a) — 블록 넣기 · 순서 · 숨기기 · 게시판 · 헤더 · 푸터"""

    async def test_page_commands_checked_with_aliases(
        self, client, auth_headers, two_code_templates, monkeypatch
    ):
        page_id, by_type = await _home(client, auth_headers, two_code_templates)
        intro, intro_section = by_type["INTRO"]
        hero, _ = by_type["HERO_SLIDER"]
        board = await _board(client, auth_headers, "studio-ai-news")
        looks = {
            "blocks": {},
            "header": {
                "default": "bar",
                "looks": [{"key": "bar", "label": "기본"}, {"key": "center"}],
            },
        }
        monkeypatch.setattr(section_look, "load_looks", lambda code: looks)
        model = _Model(
            monkeypatch,
            _answer(
                {"op": "set_style", "block": hero, "style": {"pc": {"gap": 8}}},
                {"op": "move_block", "block": intro},
                {"op": "set_visible", "block": hero, "visible": False},
                {
                    "op": "insert_block",
                    "section_type": "BOARD_LATEST",
                    "after": intro,
                    "board": "g1",
                    "count": 3,
                },
                {"op": "set_chrome_look", "part": "header", "look": "center"},
                {"op": "link_board", "block": intro, "board": "g1"},
                {"op": "publish"},
                summary="공지 블록을 넣었어요",
            ),
        )
        resp = await client.post(
            URL,
            json={
                "page_id": page_id,
                "scope": "page",
                "instruction": "공지사항을 소개 아래에 넣어 줘",
            },
            headers=auth_headers,
        )
        assert resp.status_code == 200, resp.text
        data = resp.json()["data"]
        assert data["scope"] == "page"
        assert data["prompt_version"] == "studio-page-v1"
        results = data["results"]
        assert [r["ok"] for r in results] == [
            True,
            True,
            True,
            True,
            True,
            False,
            False,
        ], results
        inserted = results[3]["after"]
        assert inserted["settings"]["latest_board"] == board["id"]
        assert inserted["after_section_id"] == intro_section["id"]
        assert inserted["label"]  # 블록 추가 창과 같은 이름
        assert results[4]["after"] == {"part": "header", "look": "center"}
        assert "게시판" in results[5]["reason"]  # 최근 글 블록만
        assert data["boards"] == {board["id"]: board["name"]}

        # AI 에는 별명만 — 블록 · 게시판 진짜 id 는 보내지 않는다
        human = model.messages[1].content
        assert f'"block": "{intro}"' in human
        assert '"board": "g1"' in human
        assert board["id"] not in human
        assert intro_section["id"] not in human
        assert '"insertable"' in human
        assert '"header"' in human
        assert "focus" not in human

    async def test_scope_rules(
        self, client, auth_headers, two_code_templates, monkeypatch
    ):
        page_id, by_type = await _home(client, auth_headers, two_code_templates)
        intro, section = by_type["INTRO"]
        model = _Model(monkeypatch, _answer())
        # 블록 범위는 블록이 있어야 한다
        resp = await client.post(
            URL, json={"page_id": page_id, "instruction": "x"}, headers=auth_headers
        )
        assert resp.status_code == 400
        # 페이지 전체에서 고른 블록은 focus 로
        resp = await client.post(
            URL,
            json={
                "page_id": page_id,
                "scope": "page",
                "section_id": section["id"],
                "instruction": "이 블록을 맨 위로",
            },
            headers=auth_headers,
        )
        assert resp.status_code == 200, resp.text
        assert f'"focus": "{intro}"' in model.messages[1].content
        # 블록이 너무 많으면 모델을 부르지 않는다
        model.messages = []
        monkeypatch.setattr(studio_ai, "PAGE_BLOCK_MAX", 1)
        resp = await client.post(
            URL,
            json={"page_id": page_id, "scope": "page", "instruction": "x"},
            headers=auth_headers,
        )
        assert resp.status_code == 400
        assert resp.json()["error"]["message"] == studio_ai.MSG_PAGE_TOO_BIG
        assert model.messages == []


class TestSiteScope:
    """사이트 전체 (T-393b) — 여러 페이지의 디자인 · 모양 · 헤더 · 푸터만"""

    async def _story(self, test_tenant: dict) -> None:
        # 샘플에 이야기 블록은 있고 페이지 줄이 없다 — 두 번째 페이지로 쓴다
        await _sql(
            "INSERT INTO pages (tenant_id, page_key, title, origin, display_order)"
            " VALUES (:t, 'story', '이야기', 'CUSTOM', 1)",
            {"t": test_tenant["id"]},
        )

    async def test_pages_checked_per_page(
        self, client, auth_headers, two_code_templates, monkeypatch, test_tenant
    ):
        page_id, by_type = await _home(client, auth_headers, two_code_templates)
        await self._story(test_tenant)
        hero, hero_section = by_type["HERO_SLIDER"]
        story_alias = f"b{len(by_type) + 1}"
        looks = {
            "blocks": {},
            "header": {
                "default": "bar",
                "looks": [{"key": "bar", "label": "기본"}, {"key": "center"}],
            },
        }
        monkeypatch.setattr(section_look, "load_looks", lambda code: looks)
        model = _Model(
            monkeypatch,
            _answer(
                {"op": "set_style", "block": hero, "style": {"pc": {"gap": 8}}},
                {
                    "op": "set_style",
                    "block": story_alias,
                    "style": {"pc": {"paddingTop": 80}},
                },
                {"op": "set_chrome_look", "part": "header", "look": "center"},
                {"op": "set_fields", "block": hero, "values": {"title": "x"}},
                {"op": "insert_block", "section_type": "INTRO"},
                {"op": "publish"},
                {"op": "set_style", "block": "b999", "style": {"pc": {"gap": 8}}},
                summary="제목 블록 여백을 넓혔어요",
            ),
        )
        resp = await client.post(
            URL,
            json={
                "page_id": page_id,
                "scope": "site",
                "instruction": "모든 페이지 제목 블록 여백을 넓게",
            },
            headers=auth_headers,
        )
        assert resp.status_code == 200, resp.text
        data = resp.json()["data"]
        assert data["scope"] == "site"
        assert data["prompt_version"] == "studio-site-v1"
        results = data["results"]
        assert [r["ok"] for r in results] == [
            True,
            True,
            True,
            False,
            False,
            False,
            False,
        ], results
        story = data["pages"]
        assert sorted(story.values()) == ["이야기", "홈"]
        story_id = next(k for k, v in story.items() if v == "이야기")
        assert results[0]["page_id"] == page_id
        assert results[0]["section_id"] == hero_section["id"]
        assert results[1]["page_id"] == story_id
        assert results[2]["after"] == {"part": "header", "look": "center"}
        assert results[3]["reason"] == studio_ai.MSG_SITE_ONLY
        assert results[4]["reason"] == studio_ai.MSG_SITE_ONLY
        assert "공개" in results[5]["reason"]
        assert results[6]["page_id"] is None

        # AI 에는 페이지 · 블록 별명 · 디자인만 — 글 · 진짜 id 는 보내지 않는다
        human = model.messages[1].content
        assert '"page": "이야기"' in human
        assert f'"block": "{story_alias}"' in human
        assert '"fields"' not in human
        assert hero_section["id"] not in human
        assert '"current": true' in human

    async def test_site_too_big(
        self, client, auth_headers, two_code_templates, monkeypatch
    ):
        page_id, _ = await _home(client, auth_headers, two_code_templates)
        model = _Model(monkeypatch, _answer())
        monkeypatch.setattr(studio_ai, "SITE_BLOCK_MAX", 1)
        resp = await client.post(
            URL,
            json={"page_id": page_id, "scope": "site", "instruction": "x"},
            headers=auth_headers,
        )
        assert resp.status_code == 400
        assert resp.json()["error"]["message"] == studio_ai.MSG_SITE_TOO_BIG
        assert model.messages == []


class TestParse:
    def test_style_without_device_goes_to_pc(self):
        """실제 AI 가 pc 를 빼먹은 답 (T-393b 확인) — PC 값으로, 기기 칸 값이 먼저"""
        fixed = studio_ai._fix_style(
            {
                "op": "set_style",
                "block": "b1",
                "style": {
                    "paddingTop": 120,
                    "textAlign": "center",
                    "pc": {"paddingTop": 40},
                    "mobile": {"columns": 1},
                },
            }
        )
        assert fixed["style"] == {
            "pc": {"paddingTop": 40, "textAlign": "center"},
            "mobile": {"columns": 1},
        }
        same = {"op": "set_style", "block": "b1", "style": {"pc": {"gap": 8}}}
        assert studio_ai._fix_style(same) is same
        look = {"op": "set_look", "block": "b1", "look": "x"}
        assert studio_ai._fix_style(look) is look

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
