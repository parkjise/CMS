"""콘텐츠 성과 이벤트 수집 · 일별 집계 (T-290, V3-26 · 원본 CM-09 ①) — 개인정보 최소."""

# ruff: noqa: F811 (픽스처 인자)

import json
import uuid
from datetime import UTC, datetime

from httpx import AsyncClient
from sqlalchemy import text

from app.core.redis import get_redis
from app.services import content_metrics
from app.workers import analytics as analytics_worker
from tests.conftest import _TestSession
from tests.test_content_history import _item, _type
from tests.test_content_types import contents_on  # noqa: F401 (픽스처)

BROWSER = (
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/605.1.15"
    " (KHTML, like Gecko) Version/17.0 Safari/605.1.15"
)
DAILY = "/api/v1/analytics/content-metrics/daily"


def _events_url(slug: str) -> str:
    return f"/api/public/analytics/site/{slug}/events"


async def _send(client, slug, events, *, ua=BROWSER, ip="203.0.113.7", **headers):
    return await client.post(
        _events_url(slug),
        json={"events": events, "referrer": "https://search.naver.com/x?q=치과"},
        headers={"User-Agent": ua, "X-Real-IP": ip, **headers},
    )


class TestClean:
    def test_shape(self):
        item = str(uuid.uuid4())
        events = content_metrics.clean_events(
            [
                {"type": "view", "kind": "page", "key": "/About/"},
                {"type": "view", "kind": "page", "key": "about"},  # 같은 것
                {"type": "view", "kind": "page", "key": "../etc"},
                {"type": "view", "kind": "content_item", "key": "not-uuid"},
                {"type": "conversion", "kind": "content_item", "key": item},
                {"type": "click", "kind": "content_item", "key": item},
                {"type": "hover", "kind": "page", "key": "home"},
            ]
        )
        assert events == [
            {"type": "view", "kind": "page", "key": "about"},
            {"type": "click", "kind": "content_item", "key": item},
        ]

    def test_privacy_helpers(self):
        assert content_metrics.opted_out({"dnt": "1"})
        assert content_metrics.opted_out({"sec-gpc": "1"})
        assert not content_metrics.opted_out({})
        assert content_metrics.is_bot("Googlebot/2.1") and content_metrics.is_bot("")
        assert not content_metrics.is_bot(BROWSER)
        a = content_metrics.visitor_hash("salt-1", "1.2.3.4", BROWSER)
        assert a == content_metrics.visitor_hash("salt-1", "1.2.3.4", BROWSER)
        assert a != content_metrics.visitor_hash("salt-2", "1.2.3.4", BROWSER)
        assert "1.2.3.4" not in a


class TestCollect:
    async def test_events_to_daily(
        self, client: AsyncClient, auth_headers: dict, contents_on: dict
    ):
        slug, tenant_id = contents_on["slug"], contents_on["id"]
        t = await _type(client, auth_headers)
        public = await _item(client, auth_headers, t["id"], title="공개")
        draft = await _item(client, auth_headers, t["id"], title="초안", status="DRAFT")

        resp = await _send(
            client,
            slug,
            [
                {"type": "view", "kind": "page", "key": "home"},
                {"type": "view", "kind": "page", "key": "no-such-page"},
                {"type": "view", "kind": "content_item", "key": public["id"]},
                {"type": "view", "kind": "content_item", "key": draft["id"]},
                {"type": "click", "kind": "page", "key": "home"},
            ],
        )
        assert resp.status_code == 204
        # 다른 방문자 · 같은 방문자 다시 · 문의 전환
        await _send(
            client,
            slug,
            [{"type": "view", "kind": "page", "key": "home"}],
            ip="1.1.1.1",
        )
        await _send(client, slug, [{"type": "view", "kind": "page", "key": "home"}])
        await _send(
            client, slug, [{"type": "conversion", "kind": "page", "key": "home"}]
        )
        # 세지 않음 — 추적 거부 · 로봇 · 없는 사업체
        await _send(
            client, slug, [{"type": "view", "kind": "page", "key": "home"}], DNT="1"
        )
        await _send(
            client,
            slug,
            [{"type": "view", "kind": "page", "key": "home"}],
            **{"Sec-GPC": "1"},
        )
        await _send(
            client,
            slug,
            [{"type": "view", "kind": "page", "key": "home"}],
            ua="Googlebot/2.1",
        )
        missing = await _send(
            client, "no-such-tenant", [{"type": "view", "kind": "page", "key": "home"}]
        )
        assert missing.status_code == 204
        bad = await client.post(_events_url(slug), json={"events": []})
        assert bad.status_code in (400, 422)

        await analytics_worker._flush()
        async with _TestSession() as session:
            await session.execute(
                text("SELECT set_config('app.is_super_admin', 'true', true)")
            )
            rows = (
                await session.execute(
                    text(
                        "SELECT target_kind, target_key, views, visitors, clicks,"
                        " conversions, referrers FROM content_metrics_daily"
                        " WHERE tenant_id = :t ORDER BY target_kind"
                    ),
                    {"t": tenant_id},
                )
            ).all()
        by_target = {(r[0], r[1]): r for r in rows}
        assert set(by_target) == {
            ("page", "home"),
            ("content_item", public["id"]),
        }
        home = by_target[("page", "home")]
        assert home[2:6] == (3, 2, 1, 1)
        assert home[6] == {"naver": 3}
        # 숫자만 — IP · 브라우저 · 주소 원문이 어디에도 없다
        dumped = json.dumps([list(map(str, r)) for r in rows])
        assert "203.0.113.7" not in dumped and "Safari" not in dumped
        assert "search.naver.com" not in dumped

        # 다시 모아도 같은 값 (덮어쓰기)
        await analytics_worker._flush()
        daily = (
            await client.get(DAILY, headers=auth_headers, params={"days": 7})
        ).json()["data"]
        today = datetime.now(UTC).date().isoformat()
        assert daily == [
            {
                "date": today,
                "views": 4,
                "visitors": 3,
                "clicks": 1,
                "conversions": 1,
            }
        ]
        only = (
            await client.get(
                DAILY,
                headers=auth_headers,
                params={"target_kind": "content_item", "target_key": public["id"]},
            )
        ).json()["data"]
        assert only[0]["views"] == 1 and only[0]["clicks"] == 0
        need_kind = await client.get(
            DAILY, headers=auth_headers, params={"target_key": "home"}
        )
        assert need_kind.status_code == 400

    async def test_rate_limit(self, client: AsyncClient, contents_on: dict):
        redis = await get_redis()
        minute = datetime.now(UTC).strftime("%Y%m%d%H%M")
        ip = f"198.51.100.{uuid.uuid4().int % 200}"
        import hashlib

        key = f"cm:rate:{hashlib.sha256(ip.encode()).hexdigest()[:16]}:{minute}"
        await redis.set(key, content_metrics.RATE_PER_MINUTE, ex=90)
        await _send(
            client,
            contents_on["slug"],
            [{"type": "view", "kind": "page", "key": "home"}],
            ip=ip,
        )
        today = datetime.now(UTC).date().isoformat()
        counted = await redis.hget(f"cm:{contents_on['id']}:{today}:view", "page|home")
        assert counted is None
