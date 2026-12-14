"""T-316 구글 서치 콘솔 연결 · 검색 데이터 (계획서 v2.0 G-5 · 원본 CM-09).

- test 모드: 연결 → 콜백 → 사이트 자동 선택 · 고르기 · 받기 · 성과 숫자 · 끊기
- 콜백 실패: state 없음 · 만료 · 고객 취소
- 권한 다시 필요 (refresh token 거둠) · 다른 사업체 격리 · 로그인 없음
- live 모드: 실제 구글 응답 형태(MockTransport) — 코드 교환 · 사이트 · 요청 모양
"""

import json
import uuid
from datetime import timedelta
from urllib.parse import parse_qs, urlparse

import httpx
import pytest
from httpx import AsyncClient

from app.core.crypto import encrypt_secret
from app.models.tenant import Tenant
from app.services import content_metrics
from app.services import search_console as svc
from tests.test_board_trash import _sql, other_tenant  # noqa: F401 (픽스처)

BASE = "/api/v1/search-console"


def _tenant(slug: str, custom_domain: str | None = None) -> Tenant:
    return Tenant(id=uuid.uuid4(), slug=slug, name=slug, custom_domain=custom_domain)


async def _connect(client: AsyncClient, headers: dict) -> httpx.Response:
    """연결 → (test 모드) 콜백으로 바로 돌아옴."""
    res = await client.post(f"{BASE}/connect", headers=headers)
    assert res.status_code == 200, res.text
    url = urlparse(res.json()["data"]["auth_url"])
    return await client.get(f"{url.path}?{url.query}")


async def _status(client: AsyncClient, headers: dict) -> dict:
    res = await client.get(BASE, headers=headers)
    assert res.status_code == 200, res.text
    return res.json()["data"]


class TestHelpers:
    def test_site_covers(self, monkeypatch):
        monkeypatch.setattr(svc.settings, "client_base_url", "https://site.test")
        home = svc.homepage_url(_tenant("cafe"))
        assert home == "https://site.test/cafe/"
        assert svc.site_covers("https://site.test/", home)
        assert svc.site_covers("https://site.test/cafe/", home)
        assert svc.site_covers("sc-domain:site.test", home)
        assert not svc.site_covers("https://site.test/cafe-2/", home)
        assert not svc.site_covers("sc-domain:other.test", home)

    def test_custom_domain_home(self):
        tenant = _tenant("cafe", "WWW.Cafe.co.kr")
        assert svc.homepage_url(tenant) == "https://www.cafe.co.kr/"
        assert svc.site_covers("sc-domain:cafe.co.kr", svc.homepage_url(tenant))
        assert svc.page_filter("sc-domain:cafe.co.kr", tenant) is None

    def test_shared_domain_filters_tenant_pages(self, monkeypatch):
        monkeypatch.setattr(svc.settings, "client_base_url", "https://site.test")
        tenant = _tenant("cafe")
        # 사업체 주소 사이트는 거르지 않고, 공용 주소 · 도메인 사이트는 그 사업체만
        assert svc.page_filter("https://site.test/cafe/", tenant) is None
        regex = svc.page_filter("https://site.test/", tenant)
        assert regex == "^https?://[^/]+/cafe(/|\\?|#|$)"
        assert svc.page_filter("sc-domain:site.test", tenant) == regex


class TestConnect:
    async def test_not_connected(self, client: AsyncClient, auth_headers: dict):
        data = await _status(client, auth_headers)
        assert data["connected"] is False
        assert data["configured"] is True
        assert data["test_mode"] is True

    async def test_connect_picks_matching_site(
        self, client: AsyncClient, auth_headers: dict, test_tenant: dict
    ):
        res = await _connect(client, auth_headers)
        assert res.status_code == 302
        assert res.headers["location"].endswith(
            "/admin/site/seo?search_console=connected"
        )
        data = await _status(client, auth_headers)
        assert data["connected"] is True
        assert data["status"] == "CONNECTED"
        assert data["google_email"] == svc.TEST_EMAIL
        # 홈페이지를 포함하는 사이트가 하나라 바로 골랐다
        assert data["site_url"].endswith(f"/{test_tenant['slug']}/")
        # 토큰은 암호화해 저장하고 응답에는 없다
        assert "refresh_token" not in data
        rows = await _sql(
            "SELECT refresh_token FROM search_console_connections"
            " WHERE tenant_id = :t AND deleted_at IS NULL",
            t=test_tenant["id"],
        )
        assert rows[0][0].startswith("enc:v1:")
        audit = await _sql(
            "SELECT action FROM audit_logs WHERE tenant_id = :t"
            " AND target_type = 'search_console'",
            t=test_tenant["id"],
        )
        assert ("SEARCH_CONSOLE_CONNECTED",) in [tuple(r) for r in audit]

    async def test_state_is_single_use(self, client: AsyncClient, auth_headers: dict):
        res = await client.post(f"{BASE}/connect", headers=auth_headers)
        url = urlparse(res.json()["data"]["auth_url"])
        first = await client.get(f"{url.path}?{url.query}")
        assert "connected" in first.headers["location"]
        again = await client.get(f"{url.path}?{url.query}")
        assert again.headers["location"].endswith("search_console=error&reason=state")

    async def test_unknown_state(self, client: AsyncClient):
        res = await client.get(f"{BASE}/callback?code=x&state=nope")
        assert res.status_code == 302
        assert res.headers["location"].endswith("search_console=error&reason=state")

    async def test_customer_cancelled(
        self, client: AsyncClient, auth_headers: dict, test_tenant: dict
    ):
        res = await client.post(f"{BASE}/connect", headers=auth_headers)
        state = parse_qs(urlparse(res.json()["data"]["auth_url"]).query)["state"][0]
        back = await client.get(f"{BASE}/callback?error=access_denied&state={state}")
        assert back.headers["location"].endswith("search_console=error&reason=denied")
        assert (await _status(client, auth_headers))["connected"] is False

    async def test_requires_login(self, client: AsyncClient):
        assert (await client.get(BASE)).status_code == 401
        assert (await client.post(f"{BASE}/connect")).status_code == 401

    async def test_not_configured_live(
        self, client: AsyncClient, auth_headers: dict, monkeypatch
    ):
        monkeypatch.setattr(svc.settings, "search_console_mode", "live")
        monkeypatch.setattr(svc.settings, "google_sc_client_id", "")
        res = await client.post(f"{BASE}/connect", headers=auth_headers)
        assert res.status_code == 503
        assert res.json()["error"]["code"] == "NOT_CONFIGURED"
        assert (await _status(client, auth_headers))["configured"] is False

    async def test_other_tenant_isolated(
        self,
        client: AsyncClient,
        auth_headers: dict,
        other_tenant: dict,  # noqa: F811
    ):
        await _connect(client, auth_headers)
        other = other_tenant["headers"]
        assert (await _status(client, other))["connected"] is False
        res = await client.get(f"{BASE}/sites", headers=other)
        assert res.status_code == 404
        assert res.json()["error"]["code"] == "NOT_FOUND"


class TestSites:
    async def test_list_and_choose(
        self, client: AsyncClient, auth_headers: dict, test_tenant: dict
    ):
        await _connect(client, auth_headers)
        res = await client.get(f"{BASE}/sites", headers=auth_headers)
        assert res.status_code == 200
        data = res.json()["data"]
        sites = data["sites"]
        assert sites[0]["recommended"] is True
        assert sites[0]["site_url"] == data["homepage_url"]
        assert [s["site_url"] for s in sites][1] == "sc-domain:example.com"

        await client.post(f"{BASE}/sync", headers=auth_headers)
        chosen = await client.put(
            f"{BASE}/site",
            json={"site_url": "sc-domain:example.com"},
            headers=auth_headers,
        )
        assert chosen.status_code == 200
        assert chosen.json()["data"]["site_url"] == "sc-domain:example.com"
        # 다른 사이트 숫자가 섞이지 않게 받은 데이터를 비웠다
        rows = await _sql(
            "SELECT count(*) FROM search_console_daily WHERE tenant_id = :t",
            t=test_tenant["id"],
        )
        assert rows[0][0] == 0
        assert chosen.json()["data"]["last_synced_at"] is None

    async def test_choose_unknown_site(self, client: AsyncClient, auth_headers: dict):
        await _connect(client, auth_headers)
        res = await client.put(
            f"{BASE}/site",
            json={"site_url": "https://evil.test/"},
            headers=auth_headers,
        )
        assert res.status_code == 400
        assert res.json()["error"]["code"] == "VALIDATION_ERROR"

    async def test_choose_empty_site(self, client: AsyncClient, auth_headers: dict):
        await _connect(client, auth_headers)
        res = await client.put(
            f"{BASE}/site", json={"site_url": ""}, headers=auth_headers
        )
        assert res.status_code in (400, 422)


class TestSync:
    async def test_sync_and_overview(
        self, client: AsyncClient, auth_headers: dict, test_tenant: dict
    ):
        await _connect(client, auth_headers)
        res = await client.post(f"{BASE}/sync", headers=auth_headers)
        assert res.status_code == 200, res.text
        # 처음은 지난 90일 — 날짜마다 합계 1 · 검색어 2 · 페이지 1
        assert res.json()["data"]["saved"] == svc.FIRST_SYNC_DAYS * 4
        data = await _status(client, auth_headers)
        assert data["last_synced_at"] is not None
        assert data["last_error"] is None

        tid = uuid.UUID(test_tenant["id"])
        # 동기화와 같은 '오늘'(UTC) — 한국 0~9시엔 하루 달라 7일 중 하루가 빠졌다
        end = svc._today() - timedelta(days=1)
        start = end - timedelta(days=6)
        from tests.conftest import _TestSession  # type: ignore

        async with _TestSession() as db:
            from app.db.session import set_super_admin_context

            await set_super_admin_context(db)
            summary = await svc.summary(db, tid, start, end)
        assert summary is not None
        assert summary["sample"] is False
        assert summary["impressions"] == 40 * 7
        assert summary["clicks"] == 2 * 7
        assert summary["ctr"] == 5.0
        assert summary["position"] == 8.5
        assert summary["queries"][0]["query"] == "테스트 검색어"
        assert summary["queries"][0]["impressions"] == 25 * 7

    async def test_resync_overwrites_recent_days(
        self, client: AsyncClient, auth_headers: dict, test_tenant: dict
    ):
        await _connect(client, auth_headers)
        await client.post(f"{BASE}/sync", headers=auth_headers)
        again = await client.post(f"{BASE}/sync", headers=auth_headers)
        # 마지막 날 앞 4일부터 다시 — 겹친 날은 덮어써 줄이 늘지 않는다
        assert again.json()["data"]["saved"] == (svc.RESYNC_OVERLAP_DAYS + 1) * 4
        rows = await _sql(
            "SELECT count(*) FROM search_console_daily WHERE tenant_id = :t",
            t=test_tenant["id"],
        )
        assert rows[0][0] == svc.FIRST_SYNC_DAYS * 4

    async def test_sync_requires_connection(
        self, client: AsyncClient, auth_headers: dict
    ):
        res = await client.post(f"{BASE}/sync", headers=auth_headers)
        assert res.status_code == 404

    async def test_reauth_required(
        self, client: AsyncClient, auth_headers: dict, test_tenant: dict
    ):
        await _connect(client, auth_headers)
        await _sql(
            "UPDATE search_console_connections SET refresh_token = :r"
            " WHERE tenant_id = :t",
            r=encrypt_secret("revoked"),
            t=test_tenant["id"],
        )
        res = await client.post(f"{BASE}/sync", headers=auth_headers)
        assert res.status_code == 409
        assert res.json()["error"]["code"] == "REAUTH_REQUIRED"
        data = await _status(client, auth_headers)
        assert data["status"] == "REAUTH_REQUIRED"
        assert data["last_error"] == svc.MSG_REAUTH

    async def test_sync_all_skips_failures(
        self, client: AsyncClient, auth_headers: dict, test_tenant: dict
    ):
        await _connect(client, auth_headers)
        from app.workers import search_console as worker

        result = await worker._sync()
        assert result["synced"] >= 1


class TestOverview:
    async def test_sample_until_data(
        self, client: AsyncClient, auth_headers: dict, test_tenant: dict
    ):
        from tests.conftest import _TestSession  # type: ignore

        tid = uuid.UUID(test_tenant["id"])
        today = content_metrics._today()
        async with _TestSession() as db:
            from app.db.session import set_super_admin_context

            await set_super_admin_context(db)
            before = await content_metrics._search(db, tid, today, today)
        assert before["sample"] is True
        assert before["note"] == content_metrics.SEARCH_SAMPLE["note"]

        await _connect(client, auth_headers)
        async with _TestSession() as db:
            await set_super_admin_context(db)
            waiting = await content_metrics._search(db, tid, today, today)
        assert waiting["sample"] is True
        assert waiting["note"] == content_metrics.SEARCH_WAITING_NOTE


class TestDisconnect:
    async def test_disconnect_clears_token_and_data(
        self, client: AsyncClient, auth_headers: dict, test_tenant: dict
    ):
        await _connect(client, auth_headers)
        await client.post(f"{BASE}/sync", headers=auth_headers)
        res = await client.delete(BASE, headers=auth_headers)
        assert res.status_code == 200
        assert res.json()["data"]["connected"] is False
        rows = await _sql(
            "SELECT refresh_token, deleted_at FROM search_console_connections"
            " WHERE tenant_id = :t",
            t=test_tenant["id"],
        )
        assert rows[0][0] is None and rows[0][1] is not None
        daily = await _sql(
            "SELECT count(*) FROM search_console_daily WHERE tenant_id = :t",
            t=test_tenant["id"],
        )
        assert daily[0][0] == 0
        # 다시 연결할 수 있다 (끊은 연결은 유일 조건에서 빠진다)
        again = await _connect(client, auth_headers)
        assert "connected" in again.headers["location"]

    async def test_disconnect_when_not_connected(
        self, client: AsyncClient, auth_headers: dict
    ):
        res = await client.delete(BASE, headers=auth_headers)
        assert res.status_code == 200
        assert res.json()["data"]["connected"] is False


# ── live 모드 — 실제 구글 응답 형태 ─────────────────────────────────────────


@pytest.fixture
def google(monkeypatch):
    """실제 구글 API 형태로 동작 (HTTP 는 MockTransport) — 받은 요청을 calls 에."""
    calls: list[httpx.Request] = []
    state = {"refresh_error": False}
    monkeypatch.setattr(svc.settings, "search_console_mode", "live")
    monkeypatch.setattr(svc.settings, "google_sc_client_id", "sc-client")
    monkeypatch.setattr(svc.settings, "google_sc_client_secret", "sc-secret")
    monkeypatch.setattr(svc.settings, "client_base_url", "https://site.test")

    def handler(request: httpx.Request) -> httpx.Response:
        calls.append(request)
        url = str(request.url)
        if url == svc.TOKEN_URL:
            form = parse_qs(request.content.decode())
            if form["grant_type"] == ["authorization_code"]:
                return httpx.Response(
                    200,
                    json={
                        "access_token": "a1",
                        "refresh_token": "r1",
                        "expires_in": 3599,
                    },
                )
            if state["refresh_error"]:
                return httpx.Response(400, json={"error": "invalid_grant"})
            return httpx.Response(200, json={"access_token": "a2", "expires_in": 3599})
        if url == svc.USERINFO_URL:
            return httpx.Response(200, json={"email": "owner@gmail.test"})
        if url == svc.SITES_URL:
            return httpx.Response(
                200,
                json={
                    "siteEntry": [
                        {
                            "siteUrl": "https://site.test/",
                            "permissionLevel": "siteOwner",
                        },
                        {
                            "siteUrl": "https://other.test/",
                            "permissionLevel": "siteOwner",
                        },
                        {
                            "siteUrl": "https://site.test/x/",
                            "permissionLevel": "siteUnverifiedUser",
                        },
                    ]
                },
            )
        if "/searchAnalytics/query" in url:
            body = json.loads(request.content)
            d = body["startDate"]
            if body["dimensions"] == ["date"]:
                rows = [{"keys": [d], "clicks": 3, "impressions": 30, "position": 4.0}]
            else:
                rows = [
                    {"keys": [d, "k"], "clicks": 1, "impressions": 10, "position": 2.0}
                ]
            return httpx.Response(200, json={"rows": rows})
        if url.startswith(svc.REVOKE_URL):
            return httpx.Response(200)
        return httpx.Response(404)

    monkeypatch.setattr(svc, "transport", httpx.MockTransport(handler))
    return {"calls": calls, "state": state}


class TestLive:
    async def test_full_flow(
        self, client: AsyncClient, auth_headers: dict, test_tenant: dict, google
    ):
        res = await client.post(f"{BASE}/connect", headers=auth_headers)
        auth = urlparse(res.json()["data"]["auth_url"])
        query = parse_qs(auth.query)
        assert f"{auth.scheme}://{auth.netloc}{auth.path}" == svc.AUTH_URL
        assert query["access_type"] == ["offline"]
        assert (
            "https://www.googleapis.com/auth/webmasters.readonly" in query["scope"][0]
        )
        assert query["redirect_uri"] == [svc.settings.google_sc_redirect_uri]

        back = await client.get(f"{BASE}/callback?code=c1&state={query['state'][0]}")
        assert back.headers["location"].endswith("search_console=connected")
        data = await _status(client, auth_headers)
        assert data["google_email"] == "owner@gmail.test"
        # 공용 주소 사이트 하나만 홈페이지를 포함 → 바로 골랐다
        assert data["site_url"] == "https://site.test/"

        sites = (await client.get(f"{BASE}/sites", headers=auth_headers)).json()
        # 확인 안 된 사용자(siteUnverifiedUser)는 뺀다
        assert [s["site_url"] for s in sites["data"]["sites"]] == [
            "https://site.test/",
            "https://other.test/",
        ]

        google["calls"].clear()
        synced = await client.post(f"{BASE}/sync", headers=auth_headers)
        assert synced.status_code == 200, synced.text
        queries = [c for c in google["calls"] if "/searchAnalytics/query" in str(c.url)]
        assert len(queries) == 3
        first = queries[0]
        assert first.headers["Authorization"] == "Bearer a2"
        assert "https%3A%2F%2Fsite.test%2F" in str(first.url)
        body = json.loads(first.content)
        # 공용 주소 사이트 — 이 사업체 페이지만
        expr = body["dimensionFilterGroups"][0]["filters"][0]["expression"]
        assert expr == f"^https?://[^/]+/{test_tenant['slug']}(/|\\?|#|$)"
        # 컴퓨터 시간대가 아니라 동기화와 같은 UTC 날짜로
        assert body["endDate"] == (svc._today() - timedelta(days=1)).isoformat()

        await client.delete(BASE, headers=auth_headers)
        assert any(str(c.url).startswith(svc.REVOKE_URL) for c in google["calls"])

    async def test_invalid_grant_marks_reauth(
        self, client: AsyncClient, auth_headers: dict, google
    ):
        res = await client.post(f"{BASE}/connect", headers=auth_headers)
        state = parse_qs(urlparse(res.json()["data"]["auth_url"]).query)["state"][0]
        await client.get(f"{BASE}/callback?code=c1&state={state}")
        google["state"]["refresh_error"] = True
        res = await client.post(f"{BASE}/sync", headers=auth_headers)
        assert res.status_code == 409
        assert (await _status(client, auth_headers))["status"] == "REAUTH_REQUIRED"

    async def test_token_exchange_failure(
        self, client: AsyncClient, auth_headers: dict, google, monkeypatch
    ):
        def fail(request: httpx.Request) -> httpx.Response:
            return httpx.Response(500)

        monkeypatch.setattr(svc, "transport", httpx.MockTransport(fail))
        res = await client.post(f"{BASE}/connect", headers=auth_headers)
        state = parse_qs(urlparse(res.json()["data"]["auth_url"]).query)["state"][0]
        back = await client.get(f"{BASE}/callback?code=c1&state={state}")
        assert back.headers["location"].endswith("search_console=error&reason=google")
        assert (await _status(client, auth_headers))["connected"] is False
