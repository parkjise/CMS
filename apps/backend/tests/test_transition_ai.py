# ruff: noqa: F811 — 픽스처를 다른 테스트 파일에서 가져와 쓴다
"""T-364 AI 배치 추천 (전환 기획서 5장).

- 후보가 여럿인 블록만, 최대 20블록
- 구조 정보만 보낸다(글 · 이미지 주소 · 실제 id 없음)
- 서버가 블록 · 후보 · 사유 코드를 다시 검사, 틀린 것은 기본 배치
- 다시 시도 안 함 · 생각 단계는 설정값(비우면 보내지 않음), 최대 대기도 설정값
- 시간 초과 · 오류 · 형식 불일치 · 한도 초과 → 기본 배치 그대로(200), 전환안은 적용 가능
- 같은 입력 1시간 캐시(두 번째는 사용량 0), 직접 고른 블록은 다시 추천에서 빠짐
- 낡은 버전 · 늦게 온 응답 409, 기능 꺼짐 403, 보기 전용 403, 다른 사업체 404
- 감사 기록에는 후보 · 사유만 (원문 없음)
"""

import asyncio
import json

import pytest
from httpx import AsyncClient

from app.core.config import settings
from app.core.redis import get_redis
from app.services import ai as ai_service
from app.services import transition_ai
from tests.test_ai_assist import _enable, _fill_usage
from tests.test_code_data_binding import (
    no_purge,  # noqa: F401 (픽스처)
    templates,  # noqa: F401 (픽스처)
)
from tests.test_code_layout import _sql
from tests.test_content_types import contents_on  # noqa: F401 (픽스처)
from tests.test_rls import tenant_b, tenant_b_headers  # noqa: F401
from tests.test_tenant_viewer import viewer_headers  # noqa: F401
from tests.test_transition_choices import ITEMS, _patch, _prepare, _row


@pytest.fixture
async def ai_on(contents_on: dict):
    await _enable(contents_on["id"])
    yield contents_on
    tid = contents_on["id"]
    await _sql("DELETE FROM ai_usage_log WHERE tenant_id = :t", {"t": tid})
    await _sql(
        "DELETE FROM audit_logs WHERE tenant_id = :t AND action = :a",
        {"t": tid, "a": transition_ai.AUDIT_ACTION},
    )
    redis = await get_redis()
    async for key in redis.scan_iter(f"ai:transition:{tid}:*"):
        await redis.delete(key)
    async for key in redis.scan_iter(f"ai:rate:{tid}:*"):
        await redis.delete(key)


def _answer(choice: str = "common-cards", reason: str = "short_items") -> str:
    return json.dumps({"picks": [{"block": "b1", "choice": choice, "reason": reason}]})


AUTO = "auto"


def _auto(messages: list) -> str:
    """보낸 블록마다 기본이 아닌 첫 후보를 고른다"""
    blocks = json.loads(messages[1].content)["blocks"]
    return json.dumps(
        {
            "picks": [
                {
                    "block": b["block"],
                    "choice": next(c for c in b["candidates"] if c != b["default"]),
                    "reason": "short_items",
                }
                for b in blocks
            ]
        }
    )


class FakeModel:
    def __init__(self, content: str | None = None, error: Exception | None = None):
        self.content = content
        self.error = error
        self.calls: list[list] = []
        self.options: list[dict] = []

    async def __call__(self, messages, **options):
        self.calls.append(messages)
        self.options.append(options)
        if self.error is not None:
            raise self.error
        return (_auto(messages) if self.content == AUTO else self.content), 42


async def _recommend(client: AsyncClient, headers: dict, plan: dict):
    return await client.post(
        f"/api/v1/transition-plans/{plan['id']}/recommendations",
        json={"version": plan["version"]},
        headers=headers,
    )


async def _usage_rows(tid: str) -> int:
    rows = await _sql(
        "SELECT count(*) AS n FROM ai_usage_log"
        " WHERE tenant_id = :t AND action_type = :a",
        {"t": tid, "a": transition_ai.ACTION_TYPE},
    )
    return int(rows[0]["n"])


class TestStructureOnly:
    def test_sends_shape_not_text(self):
        row = {
            "id": "x",
            "design": {
                "candidates": ["common-list", "common-cards"],
                "default": "common-list",
            },
        }
        items = [
            {
                "id": "i1",
                "title": "비밀 제품명",
                "description": "긴 설명" * 30,
                "image_url": "/uploads/secret.webp",
                "link_url": "/p/1",
            },
            {"id": "i2", "title": "짧음", "date": "2024-01"},
        ]
        block = transition_ai.describe("b1", row, items)
        sent = json.dumps(block, ensure_ascii=False)
        assert "비밀" not in sent and "secret" not in sent and "/p/1" not in sent
        assert block["items"] == 2
        assert block["fields"] == ["date", "image", "link", "text", "title"]
        assert block["text_lengths"][0] > block["text_lengths"][1]
        assert block["image_ratio"] == 0.5
        assert block["candidates"] == ["common-list", "common-cards"]

    def test_eligible_skips_locked_bound_function_and_caps(self):
        design = {
            "candidates": ["common-list", "common-cards"],
            "default": "common-list",
        }
        rows = [
            {
                "id": f"s{n}",
                "section_type": "CONTENT_BLOCK",
                "bound": False,
                "design": design,
            }
            for n in range(25)
        ]
        rows += [
            {
                "id": "one",
                "section_type": "X",
                "bound": False,
                "design": {"candidates": ["common-faq"], "default": "common-faq"},
            },
            {"id": "bound", "section_type": "X", "bound": True, "design": design},
            {"id": "board", "section_type": "BOARD", "bound": False, "design": design},
            {"id": "plain", "section_type": "X", "bound": False, "design": None},
        ]
        result = {"pages": [{"page_key": "home", "sections": rows[25:] + rows[:25]}]}
        picked = transition_ai.eligible_rows(
            result, {"layouts": {"s0": "common-cards"}}
        )
        ids = [r["id"] for r in picked]
        assert len(ids) == transition_ai.MAX_BLOCKS
        assert not {"one", "bound", "board", "plain", "s0"} & set(ids)

    def test_parse_keeps_only_known_blocks_choices_reasons(self):
        blocks = [
            {"block": "b1", "candidates": ["common-list", "common-cards"]},
            {"block": "b2", "candidates": ["common-faq", "common-list"]},
        ]
        content = (
            "```json\n"
            + json.dumps(
                {
                    "picks": [
                        {
                            "block": "b1",
                            "choice": "common-cards",
                            "reason": "short_items",
                        },
                        {
                            "block": "b1",
                            "choice": "common-list",
                            "reason": "many_items",
                        },
                        {
                            "block": "b2",
                            "choice": "common-timeline",
                            "reason": "time_flow",
                        },
                        {
                            "block": "b9",
                            "choice": "common-list",
                            "reason": "many_items",
                        },
                        {"block": "b2", "choice": "common-list", "reason": "<script>"},
                    ]
                }
            )
            + "\n```"
        )
        assert transition_ai.parse_picks(content, blocks) == {
            "b1": {"layout": "common-cards", "reason": "short_items"}
        }
        with pytest.raises(ValueError):
            transition_ai.parse_picks("좋은 배치는 카드입니다", blocks)


def test_model_options_follow_settings(monkeypatch):
    """생각 단계는 설정했을 때만 보낸다 — OpenAI 등 받지 않는 모델 보호"""
    monkeypatch.setattr(settings, "ai_layout_reasoning_effort", "")
    assert transition_ai.model_options() == {"max_retries": 0}
    monkeypatch.setattr(settings, "ai_layout_reasoning_effort", "low")
    assert transition_ai.model_options() == {
        "max_retries": 0,
        "reasoning_effort": "low",
    }


class TestRecommend:
    async def test_recommend_reflects_in_plan_and_caches(
        self, client: AsyncClient, auth_headers, ai_on, templates, monkeypatch
    ):
        tid = ai_on["id"]
        cards, plan = await _prepare(client, auth_headers, tid, templates)
        eligible = plan["ai"]["eligible"]
        assert plan["ai"]["available"] is True and eligible >= 1
        assert plan["ai"]["usage"] == {"used": 0, "limit": 100, "remaining": 100}
        fake = FakeModel(AUTO)
        monkeypatch.setattr(ai_service, "_call_model", fake)

        monkeypatch.setattr(settings, "ai_layout_reasoning_effort", "low")
        resp = await _recommend(client, auth_headers, plan)
        assert resp.status_code == 200, resp.text
        data = resp.json()["data"]
        assert data["outcome"] == "recommended"
        assert fake.options == [{"max_retries": 0, "reasoning_effort": "low"}]
        assert (data["analyzed"], data["picked"]) == (eligible, eligible)
        assert data["usage"] == {"used": 1, "limit": 100, "remaining": 99}
        got = data["plan"]
        assert got["version"] == plan["version"] + 1
        design = _row(got, cards)["design"]
        assert design["layout"] == "common-cards"
        assert design["locked"] is False
        assert design["ai"]["reason"] == "short_items"
        assert design["ai"]["message"]
        assert got["manual_choices"]["ai"][cards] == {
            "layout": "common-cards",
            "reason": "short_items",
        }
        # 실제 블록 id · 글은 보내지 않는다
        human = fake.calls[0][1].content
        assert cards not in human and ITEMS[0]["title"] not in human
        assert await _usage_rows(tid) == 1

        audit = await _sql(
            "SELECT after_value FROM audit_logs WHERE tenant_id = :t AND action = :a",
            {"t": tid, "a": transition_ai.AUDIT_ACTION},
        )
        logged = audit[0]["after_value"]
        assert {
            "section_id": cards,
            "layout": "common-cards",
            "reason": "short_items",
        } in logged["picks"]
        assert "제품" not in json.dumps(logged, ensure_ascii=False)

        # 같은 입력은 다시 부르지 않는다 — 사용량 그대로
        again = await _recommend(client, auth_headers, got)
        assert again.status_code == 200, again.text
        assert again.json()["data"]["outcome"] == "cached"
        assert len(fake.calls) == 1
        assert await _usage_rows(tid) == 1

        # 적용하면 AI 가 고른 디자인 그대로 — 다시 부르지 않는다
        current = again.json()["data"]["plan"]
        await _apply_plan(client, auth_headers, current)
        assert len(fake.calls) == 1
        layouts = await _sql(
            "SELECT ss.field_value FROM sections s JOIN section_settings ss"
            " ON ss.section_id = s.id WHERE s.tenant_id = :t"
            " AND s.source_section_id = :src AND s.deleted_at IS NULL"
            " AND ss.field_key = 'layout'",
            {"t": tid, "src": cards},
        )
        made = {r["field_value"] for r in layouts}
        assert "common-cards" in made and "common-list" not in made

    async def test_manual_choice_wins_and_is_locked(
        self, client: AsyncClient, auth_headers, ai_on, templates, monkeypatch
    ):
        tid = ai_on["id"]
        cards, plan = await _prepare(client, auth_headers, tid, templates)
        monkeypatch.setattr(ai_service, "_call_model", FakeModel(AUTO))
        got = (await _recommend(client, auth_headers, plan)).json()["data"]["plan"]
        eligible = plan["ai"]["eligible"]

        # 기본으로 되돌리면 AI 추천은 버리고 그 블록을 잠근다
        resp = await _patch(client, auth_headers, got, layouts={cards: None})
        assert resp.status_code == 200, resp.text
        back = resp.json()["data"]
        design = _row(back, cards)["design"]
        assert design["layout"] == "common-list"
        assert design["locked"] is True and design["ai"] is None
        assert cards not in back["manual_choices"].get("ai", {})
        assert back["ai"]["eligible"] == eligible - 1

        # 다시 추천받아도 잠근 블록은 보내지 않는다
        resp = await _recommend(client, auth_headers, back)
        data = resp.json()["data"]
        assert data["analyzed"] == eligible - 1
        assert _row(data["plan"], cards)["design"]["layout"] == "common-list"

    @pytest.mark.parametrize(
        "fake",
        [
            FakeModel(error=TimeoutError()),
            FakeModel(error=RuntimeError("모델 장애")),
            FakeModel("카드가 좋아요"),
            FakeModel(_answer(choice="common-timeline")),
            FakeModel(_answer(reason="run_this_code")),
        ],
        ids=["timeout", "error", "not-json", "bad-choice", "bad-reason"],
    )
    async def test_failures_keep_default(
        self, client: AsyncClient, auth_headers, ai_on, templates, monkeypatch, fake
    ):
        tid = ai_on["id"]
        cards, plan = await _prepare(client, auth_headers, tid, templates)
        monkeypatch.setattr(ai_service, "_call_model", fake)
        resp = await _recommend(client, auth_headers, plan)
        assert resp.status_code == 200, resp.text
        data = resp.json()["data"]
        assert data["outcome"] == "failed"
        assert data["message"] == "기본 배치로 준비했어요. 그대로 적용할 수 있어요."
        got = data["plan"]
        assert got["version"] == plan["version"]
        assert _row(got, cards)["design"]["layout"] == "common-list"
        assert "ai" not in got["manual_choices"]
        # 모델이 답했으면 비용이 들었으니 사용량에 넣고, 못 답했으면 넣지 않는다
        assert await _usage_rows(tid) == (0 if fake.error else 1)

    async def test_slow_model_times_out(
        self, client: AsyncClient, auth_headers, ai_on, templates, monkeypatch
    ):
        tid = ai_on["id"]
        _, plan = await _prepare(client, auth_headers, tid, templates)

        async def slow(_messages, **_options):
            await asyncio.sleep(1)
            return _answer(), 1

        monkeypatch.setattr(ai_service, "_call_model", slow)
        monkeypatch.setattr(settings, "ai_layout_timeout_seconds", 0.05)
        resp = await _recommend(client, auth_headers, plan)
        assert resp.json()["data"]["outcome"] == "failed"

    async def test_limit_keeps_default(
        self, client: AsyncClient, auth_headers, ai_on, templates, monkeypatch
    ):
        tid = ai_on["id"]
        cards, plan = await _prepare(client, auth_headers, tid, templates)
        await _sql("UPDATE tenants SET plan_type = 'FREE' WHERE id = :t", {"t": tid})
        await _fill_usage(tid, 5)
        fake = FakeModel(_answer())
        monkeypatch.setattr(ai_service, "_call_model", fake)
        resp = await _recommend(client, auth_headers, plan)
        assert resp.status_code == 200, resp.text
        data = resp.json()["data"]
        assert data["outcome"] == "limit"
        assert data["usage"]["remaining"] == 0
        assert fake.calls == []
        assert _row(data["plan"], cards)["design"]["layout"] == "common-list"

    async def test_stale_and_late_answers_do_not_overwrite(
        self, client: AsyncClient, auth_headers, ai_on, templates, monkeypatch
    ):
        tid = ai_on["id"]
        cards, plan = await _prepare(client, auth_headers, tid, templates)
        monkeypatch.setattr(ai_service, "_call_model", FakeModel(_answer()))
        stale = {**plan, "version": plan["version"] - 1}
        assert (await _recommend(client, auth_headers, stale)).status_code == 409

        # AI 를 기다리는 사이 관리자가 직접 골랐다 — 늦게 온 추천은 버린다
        async def late(_messages, **_options):
            await _sql(
                "UPDATE template_transition_plans SET version = version + 1,"
                " manual_choices = CAST(:c AS jsonb) WHERE id = :id",
                {
                    "id": plan["id"],
                    "c": json.dumps({"layouts": {cards: "common-list"}}),
                },
            )
            return _answer(), 5

        monkeypatch.setattr(ai_service, "_call_model", late)
        resp = await _recommend(client, auth_headers, plan)
        assert resp.status_code == 409, resp.text
        rows = await _sql(
            "SELECT manual_choices FROM template_transition_plans WHERE id = :id",
            {"id": plan["id"]},
        )
        assert rows[0]["manual_choices"] == {"layouts": {cards: "common-list"}}

    async def test_feature_off_viewer_and_other_tenant(
        self,
        client: AsyncClient,
        auth_headers,
        viewer_headers,
        tenant_b_headers,
        contents_on,
        templates,
        monkeypatch,
    ):
        tid = contents_on["id"]
        await _sql(
            "DELETE FROM tenant_features WHERE tenant_id = :t AND feature_id ="
            " (SELECT id FROM features WHERE key = 'AI_SITE_ASSIST')",
            {"t": tid},
        )
        _, plan = await _prepare(client, auth_headers, tid, templates)
        assert plan["ai"]["available"] is False
        fake = FakeModel(_answer())
        monkeypatch.setattr(ai_service, "_call_model", fake)
        assert (await _recommend(client, auth_headers, plan)).status_code == 403
        await _enable(tid)
        try:
            assert (await _recommend(client, viewer_headers, plan)).status_code == 403
            resp = await _recommend(client, tenant_b_headers, plan)
            assert resp.status_code in (403, 404)
            assert fake.calls == []
        finally:
            await _sql(
                "DELETE FROM tenant_features WHERE tenant_id = :t AND feature_id ="
                " (SELECT id FROM features WHERE key = 'AI_SITE_ASSIST')",
                {"t": tid},
            )


async def _apply_plan(client: AsyncClient, headers: dict, plan: dict) -> None:
    from tests.publish_helper import publish_all

    await publish_all(client, headers)
    resp = await client.post(
        f"/api/v1/transition-plans/{plan['id']}/apply",
        json={"version": plan["version"], "idempotency_key": "ai-apply-key-1"},
        headers=headers,
    )
    if resp.status_code == 409:
        # 발행하면서 원본 시각이 바뀌어 다시 계산됐다 — 최신 버전으로
        fresh = (
            await client.get(f"/api/v1/transition-plans/{plan['id']}", headers=headers)
        ).json()["data"]
        resp = await client.post(
            f"/api/v1/transition-plans/{plan['id']}/apply",
            json={"version": fresh["version"], "idempotency_key": "ai-apply-key-2"},
            headers=headers,
        )
    assert resp.status_code == 200, resp.text
