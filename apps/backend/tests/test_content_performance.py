"""콘텐츠 성과 화면 · 기간 비교 · 인기 TOP · AI 개선 제안 (T-291, V3-27 · CM-09 ②)."""

# ruff: noqa: F811 (픽스처 인자)

import json
from datetime import timedelta

from httpx import AsyncClient

from app.services import ai as ai_service
from app.services import content_metrics
from app.services import feature as feature_service
from tests.test_ai_assist import _enable, _sql
from tests.test_content_history import _item, _type
from tests.test_content_types import contents_on  # noqa: F401 (픽스처)

OVERVIEW = "/api/v1/analytics/content-metrics/overview"
SUGGEST = "/api/v1/analytics/content-metrics/suggestions"


async def _metric(
    tenant_id, day, kind, key, views, visitors=0, clicks=0, conv=0, refs=None
):
    await _sql(
        "INSERT INTO content_metrics_daily (tenant_id, date, target_kind, target_key,"
        " views, visitors, clicks, conversions, referrers)"
        " VALUES (:t, :d, :k, :key, :v, :u, :c, :cv, CAST(:r AS jsonb))",
        {
            "t": tenant_id,
            "d": day,
            "k": kind,
            "key": key,
            "v": views,
            "u": visitors,
            "c": clicks,
            "cv": conv,
            "r": json.dumps(refs or {}),
        },
    )


async def _plan(tenant_id: str, plan: str) -> None:
    await _sql(
        "UPDATE tenants SET plan_type = :p WHERE id = :t", {"p": plan, "t": tenant_id}
    )


class TestOverview:
    def test_rates(self):
        assert content_metrics._rate(1, 4) == 25.0
        assert content_metrics._rate(1, 0) is None
        assert content_metrics._change(150, 100) == 50.0
        assert content_metrics._change(5, 0) is None

    async def test_overview(
        self, client: AsyncClient, auth_headers: dict, contents_on: dict
    ):
        tid = contents_on["id"]
        await _plan(tid, "STANDARD")
        t = await _type(client, auth_headers)
        item = await _item(client, auth_headers, t["id"], title="가을 행사")
        today = content_metrics._today()
        await _metric(
            tid, today, "page", "home", 100, 40, 10, 2, {"naver": 60, "direct": 40}
        )
        await _metric(
            tid, today - timedelta(days=1), "page", "home", 50, 20, 5, 0, {"naver": 10}
        )
        await _metric(tid, today, "content_item", item["id"], 30, 12, 6)
        # 앞 기간 (7일 전보다 이전)
        await _metric(tid, today - timedelta(days=8), "page", "home", 100, 30, 3, 1)
        # 기간 밖
        await _metric(tid, today - timedelta(days=20), "page", "home", 999)

        data = (
            await client.get(OVERVIEW, headers=auth_headers, params={"days": 7})
        ).json()["data"]
        assert data["range"]["days"] == 7 and len(data["daily"]) == 7
        assert data["totals"]["views"] == 150 and data["totals"]["ctr"] == 10.0
        assert data["totals"]["conversion_rate"] == round(2 / 60 * 100, 1)
        assert data["previous"]["views"] == 100
        assert data["change"]["views"] == 50.0
        assert data["daily"][-1]["views"] == 100 and data["daily"][0]["views"] == 0
        assert data["top_contents"][0]["title"] == "가을 행사"
        assert data["top_contents"][0]["ctr"] == 20.0
        assert data["top_pages"][0]["title"] == "홈"
        assert data["referrers"] == {"naver": 70, "direct": 40}
        assert data["search"]["sample"] is True and "예시" in data["search"]["note"]
        assert data["has_data"] is True and data["max_days"] == 90

        # BASIC 은 7일까지만
        await _plan(tid, "BASIC")
        capped = (
            await client.get(OVERVIEW, headers=auth_headers, params={"days": 90})
        ).json()["data"]
        assert capped["range"]["days"] == 7 and capped["max_days"] == 7

    async def test_empty(
        self, client: AsyncClient, auth_headers: dict, contents_on: dict
    ):
        data = (await client.get(OVERVIEW, headers=auth_headers)).json()["data"]
        assert data["has_data"] is False and data["top_contents"] == []
        assert data["totals"]["ctr"] is None


class TestSuggestions:
    async def test_ai(
        self, client: AsyncClient, auth_headers: dict, contents_on: dict, monkeypatch
    ):
        tid = contents_on["id"]
        assert (await client.post(SUGGEST, headers=auth_headers)).status_code == 403
        await _enable(tid)
        await feature_service.invalidate_cache(tid)
        empty = await client.post(SUGGEST, headers=auth_headers)
        assert empty.status_code == 400

        await _metric(
            tid, content_metrics._today(), "page", "home", 80, 30, 2, 0, {"naver": 80}
        )
        seen: list = []
        answers = [
            "엉뚱",
            json.dumps(
                {
                    "suggestions": [
                        {
                            "target": "홈",
                            "reason": "클릭률 2.5%",
                            "action": "CTA 문구를 바꿔 보세요",
                        },
                        {"target": "x", "reason": "y"},
                    ]
                },
                ensure_ascii=False,
            ),
        ]

        async def fake_call(messages):
            seen.append(messages)
            return answers.pop(0), 500

        monkeypatch.setattr(ai_service, "_call_model", fake_call)
        resp = await client.post(SUGGEST, headers=auth_headers, params={"days": 7})
        assert resp.status_code == 200, resp.text
        assert resp.json()["data"]["suggestions"] == [
            {
                "target": "홈",
                "reason": "클릭률 2.5%",
                "action": "CTA 문구를 바꿔 보세요",
            }
        ]
        human = seen[0][1].content
        assert '"views": 80' in human and "예시" in seen[0][0].content

        async def down(_messages):
            raise RuntimeError("down")

        monkeypatch.setattr(ai_service, "_call_model", down)
        failed = await client.post(SUGGEST, headers=auth_headers)
        assert failed.status_code == 502
