"""팀 역할 · 승인 흐름 (T-286, V3-22 · 원본 CM-07 ① · G-3)."""

# ruff: noqa: F811 (픽스처 인자)

import uuid

import pytest
from httpx import AsyncClient

from app.core.security import create_access_token
from app.services import site_cache
from tests.test_content_history import ITEMS, _item, _type
from tests.test_content_types import _sql, contents_on  # noqa: F401 (픽스처)

TEAM = "/api/v1/team"


@pytest.fixture(autouse=True)
def no_purge(monkeypatch) -> None:
    async def fake_purge(_db, _tenant_id):
        return True

    monkeypatch.setattr(site_cache, "purge_site", fake_purge)


async def _member(client: AsyncClient, headers: dict, tenant: dict, role: str) -> dict:
    """그 역할 팀원을 만들고 그 사람 토큰을 돌려준다."""
    resp = await client.post(
        f"{TEAM}/members",
        headers=headers,
        json={
            "email": f"{role.lower()}-{uuid.uuid4().hex[:6]}@example.com",
            "role": role,
        },
    )
    assert resp.status_code == 201, resp.text
    data = resp.json()["data"]
    token = create_access_token(
        user_id=uuid.UUID(data["member"]["id"]),
        tenant_id=uuid.UUID(tenant["id"]),
        role=role,
    )
    return {
        **data["member"],
        "temp_password": data["temp_password"],
        "headers": {"Authorization": f"Bearer {token}"},
    }


async def _approval(client: AsyncClient, headers: dict, enabled: bool) -> dict:
    resp = await client.put(
        f"{TEAM}/approval", headers=headers, json={"enabled": enabled}
    )
    assert resp.status_code == 200, resp.text
    return resp.json()["data"]


class TestMembers:
    async def test_admin_adds_changes_and_removes(
        self, client: AsyncClient, auth_headers: dict, test_tenant: dict
    ):
        editor = await _member(client, auth_headers, test_tenant, "TENANT_EDITOR")
        assert editor["role_label"] == "작성자" and len(editor["temp_password"]) >= 8
        dup = await client.post(
            f"{TEAM}/members",
            headers=auth_headers,
            json={"email": editor["email"].upper(), "role": "TENANT_VIEWER"},
        )
        assert dup.status_code == 409
        bad = await client.post(
            f"{TEAM}/members",
            headers=auth_headers,
            json={"email": "x@example.com", "role": "SUPER_ADMIN"},
        )
        assert bad.status_code == 400

        changed = await client.patch(
            f"{TEAM}/members/{editor['id']}",
            headers=auth_headers,
            json={"role": "TENANT_PUBLISHER"},
        )
        assert changed.json()["data"]["role_label"] == "발행자"
        listed = (await client.get(f"{TEAM}/members", headers=auth_headers)).json()[
            "data"
        ]
        assert {m["role"] for m in listed} >= {"TENANT_ADMIN", "TENANT_PUBLISHER"}

        me = next(m for m in listed if m["role"] == "TENANT_ADMIN")
        self_change = await client.patch(
            f"{TEAM}/members/{me['id']}",
            headers=auth_headers,
            json={"role": "TENANT_EDITOR"},
        )
        assert self_change.status_code == 403
        removed = await client.delete(
            f"{TEAM}/members/{editor['id']}", headers=auth_headers
        )
        assert removed.status_code == 200
        listed = (await client.get(f"{TEAM}/members", headers=auth_headers)).json()[
            "data"
        ]
        assert editor["id"] not in {m["id"] for m in listed}

    async def test_only_admin_manages_team(
        self, client: AsyncClient, auth_headers: dict, test_tenant: dict
    ):
        editor = await _member(client, auth_headers, test_tenant, "TENANT_EDITOR")
        viewer = await _member(client, auth_headers, test_tenant, "TENANT_VIEWER")
        for who in (editor, viewer):
            assert (
                await client.get(f"{TEAM}/members", headers=who["headers"])
            ).status_code == 403
            assert (
                await client.put(
                    f"{TEAM}/approval", headers=who["headers"], json={"enabled": True}
                )
            ).status_code == 403
        # 승인 흐름 · 내 권한은 모두 본다
        mine = (await client.get(f"{TEAM}/approval", headers=editor["headers"])).json()[
            "data"
        ]
        assert mine == {
            "enabled": False,
            "role": "TENANT_EDITOR",
            "can_publish": True,
            "can_review": False,
            "is_admin": False,
        }


class TestScope:
    async def test_content_roles_only_change_content(
        self, client: AsyncClient, auth_headers: dict, contents_on: dict
    ):
        editor = await _member(client, auth_headers, contents_on, "TENANT_EDITOR")
        h = editor["headers"]
        # 설정 · 결제는 관리자만
        settings = await client.put(
            "/api/v1/site-settings", headers=h, json={"site_name": "바꾸기"}
        )
        assert settings.status_code == 403
        assert "관리자만" in settings.json()["error"]["message"]
        assert (
            await client.get("/api/v1/billing/subscription", headers=h)
        ).status_code == 403
        assert (await client.get("/api/v1/site-settings", headers=h)).status_code == 200
        # 콘텐츠는 작성한다
        t = await _type(client, h)
        item = await _item(client, h, t["id"], title="작성자 글", status="DRAFT")
        assert item["status"] == "DRAFT"


class TestApprovalFlow:
    async def test_publishing_needs_publisher_when_flow_on(
        self, client: AsyncClient, auth_headers: dict, contents_on: dict
    ):
        editor = await _member(client, auth_headers, contents_on, "TENANT_EDITOR")
        publisher = await _member(client, auth_headers, contents_on, "TENANT_PUBLISHER")
        t = await _type(client, auth_headers)
        live = await _item(client, auth_headers, t["id"], title="공개 글")

        # 꺼져 있으면 작성자도 바로 공개
        direct = await _item(client, editor["headers"], t["id"], title="바로 공개")
        assert direct["status"] == "PUBLISHED"

        view = await _approval(client, auth_headers, True)
        assert view["enabled"] is True
        mine = (await client.get(f"{TEAM}/approval", headers=editor["headers"])).json()[
            "data"
        ]
        assert mine["can_publish"] is False

        blocked = await client.post(
            ITEMS,
            headers=editor["headers"],
            json={"type_id": t["id"], "title": "공개 시도", "status": "PUBLISHED"},
        )
        assert blocked.status_code == 403
        assert blocked.json()["error"]["code"] == "PUBLISH_FORBIDDEN"
        draft = await _item(
            client, editor["headers"], t["id"], title="초안", status="DRAFT"
        )
        # 공개 중인 글을 고치면 새 초안으로만 (T-287 공개본 · 새 초안 분리)
        edit_live = await client.patch(
            f"{ITEMS}/{live['id']}", headers=editor["headers"], json={"title": "몰래"}
        )
        assert edit_live.status_code == 200, edit_live.text
        assert edit_live.json()["data"]["has_draft"] is True
        unpublish = await client.patch(
            f"{ITEMS}/{live['id']}",
            headers=editor["headers"],
            json={"status": "DRAFT"},
        )
        assert unpublish.status_code == 403
        bulk = await client.post(
            f"{ITEMS}/bulk",
            headers=editor["headers"],
            json={"ids": [draft["id"]], "action": "publish"},
        )
        assert bulk.status_code == 403
        page_publish = await client.post(
            "/api/v1/pages/publish",
            headers=editor["headers"],
            json={"page_keys": ["home"]},
        )
        assert page_publish.status_code == 403

        # 발행자 · 관리자는 공개한다
        ok = await client.patch(
            f"{ITEMS}/{draft['id']}",
            headers=publisher["headers"],
            json={"status": "PUBLISHED"},
        )
        assert ok.status_code == 200, ok.text
        assert ok.json()["data"]["status"] == "PUBLISHED"
        page_ok = await client.post(
            "/api/v1/pages/publish",
            headers=publisher["headers"],
            json={"page_keys": ["home"]},
        )
        assert page_ok.status_code != 403

        await _approval(client, auth_headers, False)
        again = await client.patch(
            f"{ITEMS}/{live['id']}", headers=editor["headers"], json={"title": "고침"}
        )
        assert again.status_code == 200, again.text
