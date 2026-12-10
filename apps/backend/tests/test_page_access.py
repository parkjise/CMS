"""페이지 접근 권한 (T-305, Phase 27 — 와이어프레임 PM-02 '공개 및 접근 권한')."""

import uuid

import pytest
from httpx import AsyncClient

from app.core.security import create_member_access_token
from app.services import page as page_service
from app.services import page_access
from tests.conftest import publish_all
from tests.test_board_permissions import _set_member_feature
from tests.test_pages import (
    _CODE,
    _add_section,
    _create,
    _list,
    _sql,
    code_template,  # noqa: F401 (픽스처)
    pages_on,  # noqa: F401 (픽스처)
)
from tests.test_rls import tenant_b, tenant_b_headers  # noqa: F401 (픽스처)

_URL = "/api/v1/pages"
_BOARD_PAGES = [
    {"key": "home", "title": "홈"},
    {"key": "about", "title": "회사소개"},
    {"key": "notice", "title": "공지사항"},
]


def _site(slug: str) -> str:
    return f"/api/public/site/{slug}"


async def _page(client: AsyncClient, headers: dict, key: str) -> dict:
    return next(
        p for p in (await _list(client, headers))["pages"] if p["page_key"] == key
    )


async def _lock(client: AsyncClient, headers: dict, page_id: str, **body):
    return await client.patch(f"{_URL}/{page_id}", headers=headers, json=body)


async def _member_headers(tenant_id: str) -> dict:
    member_id = str(uuid.uuid4())
    await _sql(
        "INSERT INTO site_members (id, tenant_id, email, name, phone)"
        " VALUES (:id, :t, :e, '회원', '010-1111-2222')",
        {"id": member_id, "t": tenant_id, "e": f"{member_id[:8]}@example.com"},
    )
    token = create_member_access_token(uuid.UUID(member_id), uuid.UUID(tenant_id))
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture
async def event(client: AsyncClient, auth_headers: dict, pages_on: dict):  # noqa: F811
    """섹션 하나를 발행한 공개 페이지 'event'"""
    page = (await _create(client, auth_headers, "event")).json()["data"]
    await _add_section(pages_on["id"], "event", "비밀 본문")
    await publish_all(pages_on["id"])
    yield {**page, "slug": pages_on["slug"], "tenant_id": pages_on["id"]}
    await _sql("DELETE FROM site_members WHERE tenant_id = :t", {"t": pages_on["id"]})
    await _sql("DELETE FROM audit_logs WHERE tenant_id = :t", {"t": pages_on["id"]})


@pytest.fixture
def board_template(code_template, monkeypatch):  # noqa: F811
    """공지(게시판) 페이지가 있는 코드형 템플릿"""
    monkeypatch.setattr(
        page_service,
        "template_pages",
        lambda code: _BOARD_PAGES if code.startswith(_CODE) else [],
    )
    monkeypatch.setattr(
        page_access,
        "load_sample",
        lambda code: {
            "pages": {
                "about": {"sections": [{"section_type": "SUB_HERO"}]},
                "notice": {"sections": [{"section_type": "BOARD"}]},
            }
        },
    )
    return code_template


class TestSettings:
    async def test_default_public(self, client, auth_headers, event):
        assert event["access_level"] == "PUBLIC"
        assert event["has_access_password"] is False
        assert event["access_lock_problem"] is None
        home = await _page(client, auth_headers, "home")
        assert home["access_lock_problem"]
        await _set_member_feature(event["tenant_id"], False)
        assert (await _list(client, auth_headers))["member_enabled"] is False
        await _set_member_feature(event["tenant_id"], True)
        assert (await _list(client, auth_headers))["member_enabled"] is True

    async def test_password_saved_hashed_and_audited(self, client, auth_headers, event):
        resp = await _lock(
            client,
            auth_headers,
            event["id"],
            access_level="PASSWORD",
            access_password="vip2026",
        )
        assert resp.status_code == 200, resp.text
        data = resp.json()["data"]
        assert data["access_level"] == "PASSWORD"
        assert data["has_access_password"] is True
        assert "access_password" not in data
        rows = await _sql(
            "SELECT access_password_hash FROM pages WHERE id = :i", {"i": event["id"]}
        )
        assert rows[0][0] and rows[0][0] != "vip2026"
        logs = await _sql(
            "SELECT before_value, after_value FROM audit_logs"
            " WHERE tenant_id = :t AND action = 'PAGE_ACCESS_CHANGED'",
            {"t": event["tenant_id"]},
        )
        assert len(logs) == 1
        assert logs[0][0]["access_level"] == "PUBLIC"
        assert logs[0][1] == {
            "page_key": "event",
            "access_level": "PASSWORD",
            "has_password": True,
        }
        assert "vip2026" not in str(logs)

    async def test_password_required_and_length(self, client, auth_headers, event):
        resp = await _lock(client, auth_headers, event["id"], access_level="PASSWORD")
        assert resp.status_code == 400
        assert resp.json()["error"]["code"] == "VALIDATION_ERROR"
        assert resp.json()["error"]["field"] == "access_password"
        for bad in ("abc", "a" * 21):
            resp = await _lock(
                client,
                auth_headers,
                event["id"],
                access_level="PASSWORD",
                access_password=bad,
            )
            assert resp.status_code == 400

    async def test_keep_password_and_clear_when_public(
        self, client, auth_headers, event
    ):
        await _lock(
            client,
            auth_headers,
            event["id"],
            access_level="PASSWORD",
            access_password="vip2026",
        )
        # 이미 비밀번호가 있으면 다시 안 넣어도 된다
        resp = await _lock(
            client, auth_headers, event["id"], access_level="PASSWORD", title="행사"
        )
        assert resp.status_code == 200, resp.text
        assert resp.json()["data"]["has_access_password"] is True
        resp = await _lock(client, auth_headers, event["id"], access_level="PUBLIC")
        assert resp.json()["data"]["has_access_password"] is False

    async def test_home_cannot_be_locked(self, client, auth_headers, event):
        home = await _page(client, auth_headers, "home")
        resp = await _lock(client, auth_headers, home["id"], access_level="MEMBERS")
        assert resp.status_code == 400
        assert resp.json()["error"]["field"] == "access_level"

    async def test_members_needs_member_feature(self, client, auth_headers, event):
        await _set_member_feature(event["tenant_id"], False)
        resp = await _lock(client, auth_headers, event["id"], access_level="MEMBERS")
        assert resp.status_code == 400
        assert "회원 기능" in resp.json()["error"]["message"]
        await _set_member_feature(event["tenant_id"], True)
        resp = await _lock(client, auth_headers, event["id"], access_level="MEMBERS")
        assert resp.status_code == 200, resp.text

    async def test_invalid_level_is_rejected(self, client, auth_headers, event):
        resp = await _lock(client, auth_headers, event["id"], access_level="VIP")
        assert resp.status_code in (400, 422)

    async def test_board_template_page_cannot_be_locked(
        self,
        client,
        auth_headers,
        pages_on,  # noqa: F811
        board_template,
    ):
        notice = await _page(client, auth_headers, "notice")
        assert notice["access_lock_problem"]
        resp = await _lock(
            client,
            auth_headers,
            notice["id"],
            access_level="PASSWORD",
            access_password="vip2026",
        )
        assert resp.status_code == 400
        about = await _page(client, auth_headers, "about")
        assert about["access_lock_problem"] is None
        resp = await _lock(
            client,
            auth_headers,
            about["id"],
            access_level="PASSWORD",
            access_password="vip2026",
        )
        assert resp.status_code == 200, resp.text

    async def test_other_tenant_cannot_change(
        self,
        client,
        event,
        tenant_b,  # noqa: F811
        tenant_b_headers,  # noqa: F811
    ):
        from tests.test_pages import _enable

        await _enable(tenant_b["tenant_id"])
        resp = await _lock(client, tenant_b_headers, event["id"], access_level="PUBLIC")
        assert resp.status_code == 404
        await _sql(
            "DELETE FROM tenant_features WHERE tenant_id = :t",
            {"t": tenant_b["tenant_id"]},
        )

    async def test_requires_auth(self, client, event):
        resp = await client.patch(
            f"{_URL}/{event['id']}", json={"access_level": "MEMBERS"}
        )
        assert resp.status_code == 401


class TestPublicSite:
    async def _site_data(self, client: AsyncClient, slug: str) -> dict:
        resp = await client.get(_site(slug))
        assert resp.status_code == 200, resp.text
        return resp.json()["data"]

    async def test_locked_sections_left_out(self, client, auth_headers, event):
        before = await self._site_data(client, event["slug"])
        assert [s for s in before["sections"] if s["page_key"] == "event"]
        await _lock(
            client,
            auth_headers,
            event["id"],
            access_level="PASSWORD",
            access_password="vip2026",
        )
        data = await self._site_data(client, event["slug"])
        assert not [s for s in data["sections"] if s["page_key"] == "event"]
        assert "비밀 본문" not in str(data)
        page = next(p for p in data["pages"] if p["page_key"] == "event")
        assert page["access_level"] == "PASSWORD"
        assert page["noindex"] is True
        sections = await client.get(f"{_site(event['slug'])}/sections")
        assert not [s for s in sections.json()["data"] if s["page_key"] == "event"]


class TestPasswordUnlock:
    async def _locked(self, client, auth_headers, event) -> None:
        resp = await _lock(
            client,
            auth_headers,
            event["id"],
            access_level="PASSWORD",
            access_password="vip2026",
        )
        assert resp.status_code == 200, resp.text

    async def test_wrong_password_401(self, client, auth_headers, event):
        await self._locked(client, auth_headers, event)
        resp = await client.post(
            f"{_site(event['slug'])}/pages/unlock",
            json={"page_key": "event", "password": "nope"},
        )
        assert resp.status_code == 401
        assert resp.json()["error"]["code"] == "UNAUTHORIZED"

    async def test_unlock_then_sections(self, client, auth_headers, event):
        await self._locked(client, auth_headers, event)
        url = f"{_site(event['slug'])}/page-sections?page_key=event"
        assert (await client.get(url)).status_code == 401
        resp = await client.post(
            f"{_site(event['slug'])}/pages/unlock",
            json={"page_key": "event", "password": "vip2026"},
        )
        assert resp.status_code == 200, resp.text
        token = resp.json()["data"]["token"]
        assert resp.json()["data"]["expires_in"] == 7200
        resp = await client.get(url, headers={"X-Page-Access": token})
        assert resp.status_code == 200, resp.text
        assert "no-store" in resp.headers["cache-control"]
        assert [s["label"] for s in resp.json()["data"]] == ["비밀 본문"]

    async def test_token_dies_when_password_changes(self, client, auth_headers, event):
        await self._locked(client, auth_headers, event)
        token = (
            await client.post(
                f"{_site(event['slug'])}/pages/unlock",
                json={"page_key": "event", "password": "vip2026"},
            )
        ).json()["data"]["token"]
        await _lock(
            client,
            auth_headers,
            event["id"],
            access_level="PASSWORD",
            access_password="new-pass",
        )
        resp = await client.get(
            f"{_site(event['slug'])}/page-sections?page_key=event",
            headers={"X-Page-Access": token},
        )
        assert resp.status_code == 401

    async def test_token_for_other_page_rejected(self, client, auth_headers, event):
        await self._locked(client, auth_headers, event)
        other = (await _create(client, auth_headers, "secret")).json()["data"]
        await _lock(
            client,
            auth_headers,
            other["id"],
            access_level="PASSWORD",
            access_password="other-pw",
        )
        token = (
            await client.post(
                f"{_site(event['slug'])}/pages/unlock",
                json={"page_key": "event", "password": "vip2026"},
            )
        ).json()["data"]["token"]
        resp = await client.get(
            f"{_site(event['slug'])}/page-sections?page_key=secret",
            headers={"X-Page-Access": token},
        )
        assert resp.status_code == 401

    async def test_public_page_unlock_is_400_and_unknown_404(
        self, client, auth_headers, event
    ):
        resp = await client.post(
            f"{_site(event['slug'])}/pages/unlock",
            json={"page_key": "event", "password": "x"},
        )
        assert resp.status_code == 400
        resp = await client.post(
            f"{_site(event['slug'])}/pages/unlock",
            json={"page_key": "nowhere", "password": "x"},
        )
        assert resp.status_code == 404


class TestMembersOnly:
    async def test_member_sees_sections(self, client, auth_headers, event):
        await _set_member_feature(event["tenant_id"], True)
        resp = await _lock(client, auth_headers, event["id"], access_level="MEMBERS")
        assert resp.status_code == 200, resp.text
        url = f"{_site(event['slug'])}/page-sections?page_key=event"
        assert (await client.get(url)).status_code == 401
        resp = await client.get(url, headers=await _member_headers(event["tenant_id"]))
        assert resp.status_code == 200, resp.text
        assert [s["label"] for s in resp.json()["data"]] == ["비밀 본문"]

    async def test_admin_token_and_other_tenant_member_forbidden(
        self,
        client,
        auth_headers,
        event,
        tenant_b,  # noqa: F811
    ):
        await _set_member_feature(event["tenant_id"], True)
        await _lock(client, auth_headers, event["id"], access_level="MEMBERS")
        url = f"{_site(event['slug'])}/page-sections?page_key=event"
        assert (await client.get(url, headers=auth_headers)).status_code == 403
        other = await _member_headers(tenant_b["tenant_id"])
        assert (await client.get(url, headers=other)).status_code == 403
        await _sql(
            "DELETE FROM site_members WHERE tenant_id = :t",
            {"t": tenant_b["tenant_id"]},
        )

    async def test_member_feature_off_blocks_everyone(
        self, client, auth_headers, event
    ):
        await _set_member_feature(event["tenant_id"], True)
        await _lock(client, auth_headers, event["id"], access_level="MEMBERS")
        headers = await _member_headers(event["tenant_id"])
        await _set_member_feature(event["tenant_id"], False)
        url = f"{_site(event['slug'])}/page-sections?page_key=event"
        assert (await client.get(url, headers=headers)).status_code == 403


class TestPublicPage:
    async def test_public_page_sections_open(self, client, event):
        resp = await client.get(f"{_site(event['slug'])}/page-sections?page_key=event")
        assert resp.status_code == 200
        assert [s["label"] for s in resp.json()["data"]] == ["비밀 본문"]

    async def test_hidden_page_is_404(self, client, auth_headers, event):
        await _lock(client, auth_headers, event["id"], is_public=False)
        resp = await client.get(f"{_site(event['slug'])}/page-sections?page_key=event")
        assert resp.status_code == 404
