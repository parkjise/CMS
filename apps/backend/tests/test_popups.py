"""홈페이지 팝업 (T-299) — 관리 API · 공개 사이트 · 파기 · 미사용 파일 정리."""

import uuid
from datetime import UTC, datetime, timedelta

from httpx import AsyncClient
from sqlalchemy import text

from app.core.security import create_access_token
from app.services import tenant_purge
from tests.conftest import _TestSession  # type: ignore
from tests.test_rls import tenant_b, tenant_b_headers  # noqa: F401 (픽스처)

_URL = "/api/v1/site-settings/popups"


def _body(**extra) -> dict:
    return {
        "title": "겨울 이벤트",
        "image_url": "https://cdn.example.com/popup.webp",
        "link_url": "/notice",
        **extra,
    }


def _iso(delta: timedelta) -> str:
    return (datetime.now(UTC) + delta).isoformat()


async def _public(client: AsyncClient, slug: str) -> list[dict]:
    resp = await client.get(f"/api/public/site/{slug}")
    assert resp.status_code == 200, resp.text
    return resp.json()["data"]["popups"]


class TestPopupApi:
    async def test_create_list_update_delete(
        self, client: AsyncClient, auth_headers: dict
    ):
        resp = await client.post(
            _URL, json=_body(new_window=True), headers=auth_headers
        )
        assert resp.status_code == 201, resp.text
        popup = resp.json()["data"]
        assert popup["title"] == "겨울 이벤트"
        assert popup["new_window"] is True
        assert popup["is_active"] is True
        assert popup["display_order"] == 0

        second = await client.post(
            _URL, json=_body(title="두 번째"), headers=auth_headers
        )
        assert second.json()["data"]["display_order"] == 1

        listed = (await client.get(_URL, headers=auth_headers)).json()["data"]
        assert [p["title"] for p in listed] == ["겨울 이벤트", "두 번째"]

        resp = await client.put(
            f"{_URL}/{popup['id']}",
            json=_body(title="  봄 이벤트 ", link_url="", is_active=False),
            headers=auth_headers,
        )
        assert resp.status_code == 200, resp.text
        updated = resp.json()["data"]
        assert updated["title"] == "봄 이벤트"
        assert updated["link_url"] is None
        assert updated["is_active"] is False

        resp = await client.delete(f"{_URL}/{popup['id']}", headers=auth_headers)
        assert resp.status_code == 200
        listed = (await client.get(_URL, headers=auth_headers)).json()["data"]
        assert [p["title"] for p in listed] == ["두 번째"]
        # 소프트 삭제 — 행은 남는다
        async with _TestSession() as session:
            await session.execute(
                text("SELECT set_config('app.is_super_admin', 'true', true)")
            )
            deleted_at = (
                await session.execute(
                    text("SELECT deleted_at FROM popups WHERE id = :i"),
                    {"i": popup["id"]},
                )
            ).scalar_one()
        assert deleted_at is not None
        # 지운 팝업은 다시 고치거나 지울 수 없다
        resp = await client.delete(f"{_URL}/{popup['id']}", headers=auth_headers)
        assert resp.status_code == 404

    async def test_reorder(self, client: AsyncClient, auth_headers: dict):
        ids = [
            (await client.post(_URL, json=_body(title=t), headers=auth_headers)).json()[
                "data"
            ]["id"]
            for t in ("하나", "둘", "셋")
        ]
        resp = await client.put(
            f"{_URL}/order", json={"ids": ids[::-1]}, headers=auth_headers
        )
        assert resp.status_code == 200, resp.text
        assert [p["title"] for p in resp.json()["data"]] == ["셋", "둘", "하나"]
        # 목록이 다르면(빠진 팝업) 거절
        resp = await client.put(
            f"{_URL}/order", json={"ids": ids[:2]}, headers=auth_headers
        )
        assert resp.status_code == 400

    async def test_validation(self, client: AsyncClient, auth_headers: dict):
        cases = [
            _body(title="  "),
            _body(image_url="javascript:alert(1)"),
            _body(image_url="//evil.example.com/a.webp"),
            _body(link_url="javascript:alert(1)"),
            _body(starts_at=_iso(timedelta(days=2)), ends_at=_iso(timedelta(days=1))),
            # 시간대 없는 시각은 받지 않는다 (한국 시각 혼동 방지)
            _body(starts_at="2026-12-24T09:00:00"),
            _body(title="가" * 101),
            {**_body(), "unknown": 1},
        ]
        for payload in cases:
            resp = await client.post(_URL, json=payload, headers=auth_headers)
            assert resp.status_code in (400, 422), (payload, resp.text)
            assert resp.json()["error"]["code"] == "VALIDATION_ERROR", payload
        for link in (
            "https://example.com/event",
            "/notice",
            "#events",
            "tel:0212345678",
        ):
            resp = await client.post(
                _URL, json=_body(link_url=link), headers=auth_headers
            )
            assert resp.status_code == 201, (link, resp.text)

    async def test_limit(self, client: AsyncClient, auth_headers: dict, test_tenant):
        async with _TestSession() as session:
            await session.execute(
                text("SELECT set_config('app.is_super_admin', 'true', true)")
            )
            for i in range(20):
                await session.execute(
                    text(
                        "INSERT INTO popups"
                        " (tenant_id, title, image_url, display_order)"
                        " VALUES (:t, :n, '/a.webp', :i)"
                    ),
                    {"t": test_tenant["id"], "n": f"p{i}", "i": i},
                )
            await session.commit()
        resp = await client.post(_URL, json=_body(), headers=auth_headers)
        assert resp.status_code == 422
        assert "20개" in resp.json()["error"]["message"]

    async def test_unauthenticated(self, client: AsyncClient):
        assert (await client.get(_URL)).status_code == 401
        assert (await client.post(_URL, json=_body())).status_code == 401

    async def test_viewer_read_only(
        self, client: AsyncClient, test_user: dict, auth_headers: dict
    ):
        token = create_access_token(
            user_id=uuid.UUID(test_user["id"]),
            tenant_id=uuid.UUID(test_user["tenant_id"]),
            role="TENANT_VIEWER",
        )
        viewer = {"Authorization": f"Bearer {token}"}
        async with _TestSession() as session:
            await session.execute(
                text("SELECT set_config('app.is_super_admin', 'true', true)")
            )
            await session.execute(
                text("UPDATE users SET role = 'TENANT_VIEWER' WHERE id = :i"),
                {"i": test_user["id"]},
            )
            await session.commit()
        assert (await client.get(_URL, headers=viewer)).status_code == 200
        assert (
            await client.post(_URL, json=_body(), headers=viewer)
        ).status_code == 403

    async def test_other_tenant_isolated(
        self,
        client: AsyncClient,
        auth_headers: dict,
        tenant_b_headers: dict,  # noqa: F811
    ):
        popup = (await client.post(_URL, json=_body(), headers=auth_headers)).json()[
            "data"
        ]
        others = (await client.get(_URL, headers=tenant_b_headers)).json()["data"]
        assert others == []
        resp = await client.put(
            f"{_URL}/{popup['id']}", json=_body(title="해킹"), headers=tenant_b_headers
        )
        assert resp.status_code == 404
        resp = await client.delete(f"{_URL}/{popup['id']}", headers=tenant_b_headers)
        assert resp.status_code == 404
        mine = (await client.get(_URL, headers=auth_headers)).json()["data"]
        assert mine[0]["title"] == "겨울 이벤트"


class TestPublicPopups:
    async def test_public_site_shows_live_popups(
        self, client: AsyncClient, auth_headers: dict, test_tenant: dict
    ):
        slug = test_tenant["slug"]
        assert await _public(client, slug) == []  # 캐시에 빈 목록이 들어간다

        await client.post(_URL, json=_body(title="지금"), headers=auth_headers)
        await client.post(
            _URL,
            json=_body(title="곧", starts_at=_iso(timedelta(days=1))),
            headers=auth_headers,
        )
        await client.post(
            _URL,
            json=_body(
                title="끝남",
                starts_at=_iso(timedelta(days=-3)),
                ends_at=_iso(timedelta(days=-1)),
            ),
            headers=auth_headers,
        )
        await client.post(
            _URL, json=_body(title="꺼짐", is_active=False), headers=auth_headers
        )
        # 저장하면 사이트 캐시를 비운다 — 바로 새 팝업
        popups = await _public(client, slug)
        # 꺼진 · 끝난 팝업은 빼고, 시작 전 팝업은 시각과 함께 (홈페이지가 거른다)
        assert [p["title"] for p in popups] == ["지금", "곧"]
        assert popups[1]["starts_at"] is not None
        assert set(popups[0]) == {
            "id",
            "title",
            "image_url",
            "link_url",
            "new_window",
            "starts_at",
            "ends_at",
            "layout",
        }

        popup_id = popups[0]["id"]
        await client.delete(f"{_URL}/{popup_id}", headers=auth_headers)
        assert [p["title"] for p in await _public(client, slug)] == ["곧"]


class TestPopupCleanup:
    def test_purge_table_listed(self):
        assert "popups" in tenant_purge.PURGE_TABLES

    async def test_orphan_cleanup_keeps_popup_image(self, test_tenant: dict):
        from app.workers.image import _cleanup_orphan_files

        used_url = f"https://cdn.example.com/{test_tenant['id']}/site/used.webp"
        gone_url = f"https://cdn.example.com/{test_tenant['id']}/site/gone.webp"
        async with _TestSession() as session:
            await session.execute(
                text("SELECT set_config('app.is_super_admin', 'true', true)")
            )
            for url in (used_url, gone_url):
                await session.execute(
                    text(
                        "INSERT INTO uploaded_files (id, tenant_id, file_name,"
                        " file_url, file_size, mime_type, created_at, updated_at)"
                        " VALUES (gen_random_uuid(), :t, 'p.webp', :u, 10,"
                        " 'image/webp', now() - interval '40 days', now())"
                    ),
                    {"t": test_tenant["id"], "u": url},
                )
            await session.execute(
                text(
                    "INSERT INTO popups (tenant_id, title, image_url)"
                    " VALUES (:t, '쓰는 중', :u)"
                ),
                {"t": test_tenant["id"], "u": used_url},
            )
            # 지운 팝업의 사진은 정리 대상
            await session.execute(
                text(
                    "INSERT INTO popups (tenant_id, title, image_url, deleted_at)"
                    " VALUES (:t, '지움', :u, now())"
                ),
                {"t": test_tenant["id"], "u": gone_url},
            )
            await session.commit()

        await _cleanup_orphan_files()

        async with _TestSession() as session:
            await session.execute(
                text("SELECT set_config('app.is_super_admin', 'true', true)")
            )
            left = (
                (
                    await session.execute(
                        text(
                            "SELECT file_url FROM uploaded_files WHERE tenant_id = :t"
                        ),
                        {"t": test_tenant["id"]},
                    )
                )
                .scalars()
                .all()
            )
            # 사업체 정리(픽스처) 전에 남은 파일 행을 지운다
            await session.execute(
                text("DELETE FROM uploaded_files WHERE tenant_id = :t"),
                {"t": test_tenant["id"]},
            )
            await session.commit()
        assert used_url in left
        assert gone_url not in left
