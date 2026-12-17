"""T-331 SNS 설정 — 등록 가능 채널 수 · 주소 형식 (SNS 기획서 v1.0 4.1 · 4.3)"""

import pytest
from httpx import AsyncClient

from tests.test_code_layout import _sql

_URL = "/api/v1/sns-settings"


async def _plan(tenant_id: str, plan: str) -> None:
    await _sql(
        "UPDATE tenants SET plan_type = :p WHERE id = :t", {"p": plan, "t": tenant_id}
    )


@pytest.mark.asyncio
class TestChannelLimit:
    async def test_basic_limit(
        self, client: AsyncClient, auth_headers: dict, test_tenant: dict
    ):
        await _plan(test_tenant["id"], "BASIC")
        resp = await client.get(f"{_URL}/limit", headers=auth_headers)
        assert resp.status_code == 200
        assert resp.json()["data"] == {"plan": "BASIC", "channel_limit": 2}

    async def test_premium_is_all_six(
        self, client: AsyncClient, auth_headers: dict, test_tenant: dict
    ):
        await _plan(test_tenant["id"], "PREMIUM")
        resp = await client.get(f"{_URL}/limit", headers=auth_headers)
        assert resp.json()["data"] == {"plan": "PREMIUM", "channel_limit": 6}

    async def test_limit_requires_login(self, client: AsyncClient):
        resp = await client.get(f"{_URL}/limit")
        assert resp.status_code == 401

    async def test_over_limit_message_says_how_many_to_remove(
        self, client: AsyncClient, auth_headers: dict, test_tenant: dict
    ):
        await _plan(test_tenant["id"], "BASIC")
        resp = await client.put(
            _URL,
            json={
                "kakao_url": "https://pf.kakao.com/_a",
                "instagram_url": "https://www.instagram.com/a",
                "youtube_url": "https://www.youtube.com/@a",
            },
            headers=auth_headers,
        )
        assert resp.status_code == 400
        assert resp.json()["error"]["message"] == (
            "BASIC에서는 최대 2개까지 등록할 수 있습니다. 주소 1개를 지워 주세요."
        )


@pytest.mark.asyncio
class TestUrlFormat:
    @pytest.mark.parametrize(
        "url", ["https://", "http:// example.com", "ftp://example.com", "example.com"]
    )
    async def test_rejects_without_host_or_scheme(
        self, client: AsyncClient, auth_headers: dict, url: str
    ):
        resp = await client.put(_URL, json={"kakao_url": url}, headers=auth_headers)
        assert resp.status_code == 400
        assert "https://를 포함한 전체 주소" in resp.json()["error"]["message"]

    async def test_trims_spaces_and_blank_means_delete(
        self, client: AsyncClient, auth_headers: dict
    ):
        resp = await client.put(
            _URL,
            json={"kakao_url": "  https://pf.kakao.com/_a  "},
            headers=auth_headers,
        )
        assert resp.json()["data"]["kakao_url"] == "https://pf.kakao.com/_a"
        resp = await client.put(_URL, json={"kakao_url": "   "}, headers=auth_headers)
        assert resp.status_code == 200
        assert resp.json()["data"]["kakao_url"] is None

    async def test_test_url_rejects_without_host(
        self, client: AsyncClient, auth_headers: dict
    ):
        resp = await client.post(
            f"{_URL}/test-url", json={"url": "https://"}, headers=auth_headers
        )
        assert resp.status_code == 400


@pytest.mark.asyncio
class TestViewerReadOnly:
    """T-343 (SNS-08) — 보기 전용은 조회만, 저장 · 연결 테스트는 서버가 막는다"""

    async def _viewer_headers(self, test_user: dict, test_tenant: dict) -> dict:
        import uuid

        from app.core.security import create_access_token

        await _sql(
            "UPDATE users SET role = 'TENANT_VIEWER' WHERE id = :i",
            {"i": test_user["id"]},
        )
        token = create_access_token(
            user_id=uuid.UUID(test_user["id"]),
            tenant_id=uuid.UUID(test_tenant["id"]),
            role="TENANT_VIEWER",
        )
        return {"Authorization": f"Bearer {token}"}

    async def test_viewer_can_read(
        self, client: AsyncClient, test_user: dict, test_tenant: dict
    ):
        headers = await self._viewer_headers(test_user, test_tenant)
        resp = await client.get(_URL, headers=headers)
        assert resp.status_code == 200

    async def test_viewer_cannot_save(
        self, client: AsyncClient, test_user: dict, test_tenant: dict
    ):
        headers = await self._viewer_headers(test_user, test_tenant)
        resp = await client.put(
            _URL, headers=headers, json={"instagram_url": "https://instagram.com/x"}
        )
        assert resp.status_code == 403

    async def test_viewer_cannot_test_url(
        self, client: AsyncClient, test_user: dict, test_tenant: dict
    ):
        headers = await self._viewer_headers(test_user, test_tenant)
        resp = await client.post(
            f"{_URL}/test-url", headers=headers, json={"url": "https://example.com"}
        )
        assert resp.status_code == 403
