# ruff: noqa: F811 — 픽스처를 다른 테스트 파일에서 가져와 쓴다
"""T-365b 템플릿 전환 출시 지표.

- 전환안 만들기 · 적용 · 되돌리기를 변경 기록에 — 같은 키로 다시 적용해도 기록 하나
- 적용 기록: 블록 수 · 직접 고른 블록 · AI 추천 · 적용 때 남은 AI 추천 · AI 토큰
- 되돌리기 사유는 고르지 않아도 되고, 틀린 사유는 400
- 슈퍼 어드민 지표: 완료율 · 직접 바꾼 비율 · AI 유지율 · 전환당 AI 비용 · 사유별 수
- 슈퍼 어드민만 본다
"""

import pytest
from httpx import AsyncClient

from app.services import ai as ai_service
from app.services import transition_metrics as metrics
from tests.test_code_data_binding import (
    no_purge,  # noqa: F401 (픽스처)
    templates,  # noqa: F401 (픽스처)
)
from tests.test_code_layout import _sql
from tests.test_content_types import contents_on  # noqa: F401 (픽스처)
from tests.test_super_monitoring import super_headers  # noqa: F401 (픽스처)
from tests.test_transition_ai import (
    AUTO,
    FakeModel,
    _recommend,
    ai_on,  # noqa: F401 (픽스처)
)
from tests.test_transition_apply import _apply_plan, _patch, _plan, _prepare

URL = "/api/super/v1/monitoring/transition-metrics"
ACTIONS = (metrics.ACTION_CREATED, metrics.ACTION_APPLIED, metrics.ACTION_ROLLBACK)


async def _logs(tid: str, action: str) -> list[dict]:
    rows = await _sql(
        "SELECT target_id, after_value FROM audit_logs"
        " WHERE tenant_id = :t AND action = :a ORDER BY created_at",
        {"t": tid, "a": action},
    )
    return rows


@pytest.fixture
async def clean_logs(ai_on: dict):
    yield ai_on
    for action in ACTIONS:
        await _sql(
            "DELETE FROM audit_logs WHERE tenant_id = :t AND action = :a",
            {"t": ai_on["id"], "a": action},
        )


async def _summary(client: AsyncClient, headers: dict) -> dict:
    resp = await client.get(URL, headers=headers)
    assert resp.status_code == 200, resp.text
    return resp.json()["data"]


def _reasons(summary: dict) -> dict[str, int]:
    return {r["reason"]: r["count"] for r in summary["rollback_reasons"]}


class TestRecords:
    async def test_create_apply_rollback_are_recorded(
        self,
        client: AsyncClient,
        auth_headers,
        super_headers,
        clean_logs,
        templates,
        monkeypatch,
    ):
        tid = clean_logs["id"]
        cards = await _prepare(client, auth_headers, tid, templates)
        before = await _summary(client, super_headers)

        plan = await _plan(client, auth_headers, templates["luma"])
        created = await _logs(tid, metrics.ACTION_CREATED)
        assert [r["target_id"] for r in created] == [plan["id"]]
        assert created[0]["after_value"]["template_id"] == templates["luma"]

        # AI 가 후보 있는 블록마다 추천 → 카드 블록은 관리자가 직접 바꾼다
        fake = FakeModel(AUTO)
        monkeypatch.setattr(ai_service, "_call_model", fake)
        resp = await _recommend(client, auth_headers, plan)
        data = resp.json()["data"]
        assert data["outcome"] == "recommended", data
        recommended = data["picked"]
        assert recommended >= 1
        # 기본 배치로 되돌려도 직접 고른 것 — AI 추천은 빠지고 잠긴다
        plan = await _patch(
            client, auth_headers, data["plan"], layouts={cards: "common-list"}
        )

        key = "metrics-key-1"
        assert (await _apply_plan(client, auth_headers, plan, key)).status_code == 200
        assert (await _apply_plan(client, auth_headers, plan, key)).status_code == 200
        applied = await _logs(tid, metrics.ACTION_APPLIED)
        assert len(applied) == 1  # 같은 키로 다시 보내도 기록 하나
        snap = applied[0]["after_value"]
        blocks = sum(len(p["sections"]) for p in plan["detail"]["pages"])
        assert snap["blocks"] == blocks
        assert snap["manual_blocks"] == 1
        assert snap["ai_recommended"] == recommended
        assert snap["ai_kept"] == recommended - 1
        assert snap["ai_tokens"] == 42
        assert snap["template_id"] == templates["luma"]
        # 글 · 블록 내용은 남기지 않는다
        assert "제품" not in str(snap)

        rb = await client.post(
            "/api/v1/templates/rollback",
            json={"reason": "layout", "note": "카드가 목록으로 바뀌었어요"},
            headers=auth_headers,
        )
        assert rb.status_code == 200, rb.text
        rolled = await _logs(tid, metrics.ACTION_ROLLBACK)
        assert rolled[-1]["after_value"] == {
            "reason": "layout",
            "note": "카드가 목록으로 바뀌었어요",
        }

        after = await _summary(client, super_headers)
        assert after["plans_created"] - before["plans_created"] == 1
        assert after["applied"] - before["applied"] == 1
        assert after["manual_blocks"] - before["manual_blocks"] == 1
        assert after["blocks"] - before["blocks"] == blocks
        assert after["ai_recommended"] - before["ai_recommended"] == recommended
        assert after["ai_kept"] - before["ai_kept"] == recommended - 1
        assert after["ai_tokens"] - before["ai_tokens"] == 42
        assert after["rollbacks"] - before["rollbacks"] == 1
        assert _reasons(after)["layout"] - _reasons(before)["layout"] == 1
        assert "카드가 목록으로 바뀌었어요" in after["rollback_notes"]
        assert after["completion_rate"] is not None
        assert after["ai_cost_per_transition_usd"] is not None

    async def test_rollback_reason_is_optional_and_checked(
        self, client: AsyncClient, auth_headers, clean_logs, templates
    ):
        tid = clean_logs["id"]
        await _prepare(client, auth_headers, tid, templates)
        bad = await client.post(
            "/api/v1/templates/rollback",
            json={"reason": "drop_table"},
            headers=auth_headers,
        )
        assert bad.status_code == 400
        assert await _logs(tid, metrics.ACTION_ROLLBACK) == []
        long_note = await client.post(
            "/api/v1/templates/rollback",
            json={"reason": "other", "note": "가" * 201},
            headers=auth_headers,
        )
        assert long_note.status_code == 400

        rb = await client.post("/api/v1/templates/rollback", headers=auth_headers)
        assert rb.status_code == 200, rb.text
        rolled = await _logs(tid, metrics.ACTION_ROLLBACK)
        assert [r["after_value"] for r in rolled] == [{"reason": "none", "note": None}]


class TestSummary:
    def test_ratios_and_reason_labels(self):
        assert metrics._ratio(1, 4) == 0.25
        assert metrics._ratio(1, 0) is None
        assert list(metrics.ROLLBACK_REASONS) == [
            "design",
            "content",
            "layout",
            "other",
        ]

    async def test_only_super_admin(self, client: AsyncClient, auth_headers):
        resp = await client.get(URL, headers=auth_headers)
        assert resp.status_code in (401, 403)
        assert (await client.get(URL)).status_code == 401

    async def test_days_range(self, client: AsyncClient, super_headers):
        bad = await client.get(f"{URL}?days=3", headers=super_headers)
        assert bad.status_code == 400
        ok = await client.get(f"{URL}?days=90", headers=super_headers)
        assert ok.status_code == 200
        assert ok.json()["data"]["days"] == 90
