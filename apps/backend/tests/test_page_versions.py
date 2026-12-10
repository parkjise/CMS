"""페이지 버전 · 발행 (T-265, 계획서 v2.0 V3-01 · 원본 PM-06)."""

import importlib.util
import uuid
from pathlib import Path

from httpx import AsyncClient
from sqlalchemy import select, text

from app.models.page import PagePublication, PageVersion
from app.services import page_version, site_cache
from tests.conftest import _TestSession  # type: ignore

_VERSIONS = Path(__file__).resolve().parents[1] / "alembic/versions"


def _migration(name: str = "0066_page_versions.py"):
    spec = importlib.util.spec_from_file_location(f"m{name[:4]}", _VERSIONS / name)
    assert spec and spec.loader
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


async def _sql(sql: str, params: dict | None = None) -> None:
    async with _TestSession() as session:
        await session.execute(
            text("SELECT set_config('app.is_super_admin', 'true', true)")
        )
        await session.execute(text(sql), params or {})
        await session.commit()


async def _section(tenant_id: str, page_key: str, order: int, **settings: str) -> str:
    section_id = str(uuid.uuid4())
    await _sql(
        "INSERT INTO sections (id, tenant_id, section_type, label, display_order,"
        " page_key, is_active, created_at, updated_at)"
        " VALUES (:id, :t, 'INTRO', :label, :o, :p, true, now(), now())",
        {
            "id": section_id,
            "t": tenant_id,
            "label": f"소개 {order}",
            "o": order,
            "p": page_key,
        },
    )
    for key, value in settings.items():
        await _sql(
            "INSERT INTO section_settings (id, tenant_id, section_id, field_key,"
            " field_value, value_type, is_sample, created_at, updated_at)"
            " VALUES (gen_random_uuid(), :t, :s, :k, :v, 'STRING', false,"
            " now(), now())",
            {"t": tenant_id, "s": section_id, "k": key, "v": value},
        )
    return section_id


async def _record(tenant_id: str) -> list[str]:
    async with _TestSession() as session:
        await session.execute(
            text("SELECT set_config('app.is_super_admin', 'true', true)")
        )
        changed = await page_version.record_changes(session, uuid.UUID(tenant_id))
        await session.commit()
        return changed


async def _versions(tenant_id: str) -> list[PageVersion]:
    async with _TestSession() as session:
        await session.execute(
            text("SELECT set_config('app.is_super_admin', 'true', true)")
        )
        return list(
            (
                await session.execute(
                    select(PageVersion)
                    .where(PageVersion.tenant_id == uuid.UUID(tenant_id))
                    .order_by(PageVersion.page_key, PageVersion.version)
                )
            ).scalars()
        )


async def _published(tenant_id: str) -> dict[str, list[dict]]:
    async with _TestSession() as session:
        await session.execute(
            text("SELECT set_config('app.is_super_admin', 'true', true)")
        )
        return await page_version.published_layouts(session, uuid.UUID(tenant_id))


class TestMigrationBackfill:
    async def test_backfill_shape_equals_service_snapshot(self, test_tenant: dict):
        """마이그레이션 버전 1 = 서비스 스냅샷 — 첫 자동 기록이 헛버전을 안 만든다."""
        tid = test_tenant["id"]
        await _section(tid, "home", 1, title="두 번째", body="본문")
        await _section(tid, "home", 0, title="첫 번째")
        await _section(tid, "about", 0)
        async with _TestSession() as session:
            await session.execute(
                text("SELECT set_config('app.is_super_admin', 'true', true)")
            )
            # 0066 이 옮긴 버전 1 → 0067 이 위젯 키를 더한 모양 = 서비스 스냅샷
            await session.execute(
                text(
                    "INSERT INTO page_versions (tenant_id, page_key, version, layout,"
                    " source) SELECT tenant_id, page_key, 1, layout, 'migration'"
                    f" FROM ({_migration().LAYOUT_SELECT}) l WHERE tenant_id = :t"
                ),
                {"t": tid},
            )
            await session.execute(
                text(_migration("0067_widgets_content_versions.py").LAYOUT_ADD_KEYS)
            )
            rows = (
                await session.execute(
                    text(
                        "SELECT page_key, layout FROM page_versions"
                        " WHERE tenant_id = :t"
                    ),
                    {"t": tid},
                )
            ).all()
            live = await page_version.live_layouts(session, uuid.UUID(tid))
            await session.rollback()
        assert {r.page_key: r.layout for r in rows} == live
        assert [s["label"] for s in live["home"]] == ["소개 0", "소개 1"]
        assert [s["field_key"] for s in live["home"][1]["settings"]] == [
            "body",
            "title",
        ]


class TestRecordChanges:
    async def test_first_record_then_only_changed_pages(self, test_tenant: dict):
        tid = test_tenant["id"]
        home = await _section(tid, "home", 0, title="처음")
        await _section(tid, "about", 0, title="소개")
        assert await _record(tid) == ["about", "home"]
        # 바뀐 것이 없으면 새 버전 없음
        assert await _record(tid) == []
        await _sql(
            "UPDATE section_settings SET field_value = '바뀜' WHERE section_id = :s",
            {"s": home},
        )
        assert await _record(tid) == ["home"]
        versions = await _versions(tid)
        assert [(v.page_key, v.version, v.source) for v in versions] == [
            ("about", 1, "auto"),
            ("home", 1, "auto"),
            ("home", 2, "auto"),
        ]
        published = await _published(tid)
        assert published["home"][0]["settings"][0]["field_value"] == "바뀜"
        assert published["about"][0]["label"] == "소개 0"

    async def test_deleted_page_sections_leave_empty_version(self, test_tenant: dict):
        tid = test_tenant["id"]
        section = await _section(tid, "event", 0)
        await _record(tid)
        await _sql(
            "UPDATE sections SET deleted_at = now() WHERE id = :s", {"s": section}
        )
        assert await _record(tid) == ["event"]
        assert (await _published(tid))["event"] == []

    async def test_unpublished_page_is_not_in_published(self, test_tenant: dict):
        tid = test_tenant["id"]
        await _section(tid, "home", 0)
        await _section(tid, "event", 0)
        await _record(tid)
        async with _TestSession() as session:
            await session.execute(
                text("SELECT set_config('app.is_super_admin', 'true', true)")
            )
            session.add(
                PagePublication(
                    tenant_id=uuid.UUID(tid),
                    page_key="event",
                    version_id=None,
                    status=page_version.STATUS_UNPUBLISHED,
                    created_at=page_version.datetime.now(page_version.UTC),
                )
            )
            await session.commit()
        assert set(await _published(tid)) == {"home"}

    async def test_publish_order_within_one_transaction(self, test_tenant: dict):
        """한 트랜잭션에서 두 번 발행하면 나중 것이 공개 (now() 동률 방지)."""
        tid = test_tenant["id"]
        async with _TestSession() as session:
            await session.execute(
                text("SELECT set_config('app.is_super_admin', 'true', true)")
            )
            first = await page_version.create_version(
                session, uuid.UUID(tid), "home", [{"label": "하나"}], source="publish"
            )
            await page_version.publish_version(session, first)
            second = await page_version.create_version(
                session,
                uuid.UUID(tid),
                "home",
                [{"label": "둘"}],
                source="publish",
                previous=first,
            )
            await page_version.publish_version(session, second)
            await session.commit()
        assert (await _published(tid))["home"] == [{"label": "둘"}]


class TestPurgeHook:
    async def test_purge_site_no_longer_publishes(self, test_tenant: dict, monkeypatch):
        """T-275: 저장(캐시 비우기)은 초안만 — 버전은 [발행] · 시스템 쓰기에서."""
        tid = test_tenant["id"]
        await _section(tid, "home", 0, title="처음")

        async def no_client(_slugs):
            return True

        monkeypatch.setattr(site_cache, "revalidate_client", no_client)
        async with _TestSession() as session:
            await site_cache.purge_site(session, uuid.UUID(tid))
        assert await _versions(tid) == []
        # 시스템 쓰기용 자동 발행은 버전 = 발행본
        assert await page_version.publish_isolated(uuid.UUID(tid)) == ["home"]
        assert [(v.page_key, v.version) for v in await _versions(tid)] == [("home", 1)]
        assert await page_version.publish_isolated(uuid.UUID(tid)) == []

    async def test_record_failure_does_not_break_purge(
        self, test_tenant: dict, monkeypatch
    ):
        async def boom(*_a, **_k):
            raise RuntimeError("db down")

        async def no_client(_slugs):
            return True

        monkeypatch.setattr(page_version, "record_changes", boom)
        monkeypatch.setattr(site_cache, "revalidate_client", no_client)
        async with _TestSession() as session:
            assert await site_cache.purge_site(session, uuid.UUID(test_tenant["id"]))


class TestPublishedMatchesLiveSite:
    async def test_published_layout_equals_public_api_sections(
        self, client: AsyncClient, test_tenant: dict
    ):
        """V3-11 에서 공개 API 를 발행본으로 바꿔도 화면이 같게 — 공개 섹션과 비교."""
        tid = test_tenant["id"]
        await _section(tid, "home", 0, title="홈 제목")
        await _section(tid, "about", 0, title="소개 제목", desc="설명")
        await _record(tid)
        resp = await client.get(f"/api/public/site/{test_tenant['slug']}")
        assert resp.status_code == 200, resp.text
        public = resp.json()["data"]["sections"]
        published = await _published(tid)
        flat = [s for layout in published.values() for s in layout]
        strip = lambda s: {k: v for k, v in s.items() if k != "block_id"}  # noqa: E731
        key = lambda s: (s["page_key"], s["display_order"])  # noqa: E731
        assert sorted(map(strip, flat), key=key) == sorted(
            [
                # bound_keys 는 연결 결과로 붙이는 표시 (T-310) — 발행본 칸이 아니다
                {
                    **{k: v for k, v in s.items() if k != "bound_keys"},
                    "settings": sorted(s["settings"], key=lambda x: x["field_key"]),
                }
                for s in public
            ],
            key=key,
        )


class TestIsolation:
    async def test_other_tenant_cannot_read_versions(self, test_tenant: dict):
        tid = test_tenant["id"]
        await _section(tid, "home", 0)
        await _record(tid)
        from app.db.session import AsyncSessionLocal, set_rls_context

        async with AsyncSessionLocal() as session:
            await set_rls_context(session, uuid.uuid4())
            rows = (
                await session.execute(
                    select(PageVersion).where(PageVersion.tenant_id == uuid.UUID(tid))
                )
            ).all()
            assert rows == []
            assert await page_version.published_layouts(session, uuid.UUID(tid)) == {}
