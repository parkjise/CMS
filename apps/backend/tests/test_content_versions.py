"""콘텐츠 버전 · 참조 · 위젯 칸 (T-266, 계획서 v2.0 V3-02)."""

import importlib.util
import uuid
from pathlib import Path

from httpx import AsyncClient
from sqlalchemy import select, text

from app.models.content import ContentItem, ContentReference, ContentVersion
from app.services import content_reference, content_version, site_cache
from tests.conftest import (
    _TestSession,  # type: ignore
    publish_all,
)
from tests.test_content_section import (
    _save,
    _section,
    contents_on,  # noqa: F401 - fixture
)
from tests.test_content_section import _type as _make_type
from tests.test_content_types import _sql

CONTENTS = "/api/v1/contents"
_MIGRATION = (
    Path(__file__).resolve().parents[1]
    / "alembic/versions/0067_widgets_content_versions.py"
)


def _migration():
    spec = importlib.util.spec_from_file_location("m0067", _MIGRATION)
    assert spec and spec.loader
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


async def _owner():
    session = _TestSession()
    await session.execute(text("SELECT set_config('app.is_super_admin', 'true', true)"))
    return session


async def _item_row(item_id: str) -> ContentItem:
    async with await _owner() as session:
        return await session.get(ContentItem, uuid.UUID(item_id))


async def _versions(item_id: str) -> list[ContentVersion]:
    async with await _owner() as session:
        return list(
            (
                await session.execute(
                    select(ContentVersion)
                    .where(ContentVersion.item_id == uuid.UUID(item_id))
                    .order_by(ContentVersion.version)
                )
            ).scalars()
        )


async def _create(client: AsyncClient, headers: dict, type_id: str, **body) -> dict:
    resp = await client.post(
        f"{CONTENTS}/items", headers=headers, json={"type_id": type_id, **body}
    )
    assert resp.status_code == 201, resp.text
    return resp.json()["data"]


async def _patch(client: AsyncClient, headers: dict, item_id: str, **body) -> None:
    resp = await client.patch(f"{CONTENTS}/items/{item_id}", headers=headers, json=body)
    assert resp.status_code == 200, resp.text


class TestContentVersions:
    async def test_save_creates_version_only_when_changed(
        self,
        client: AsyncClient,
        auth_headers: dict,
        contents_on: dict,  # noqa: F811
    ):
        t = await _make_type(client, auth_headers, "faq")
        item = await _create(client, auth_headers, t["id"], title="질문", tags=["주차"])
        first = await _versions(item["id"])
        assert [(v.version, v.source) for v in first] == [(1, "save")]
        assert first[0].data["title"] == "질문"
        assert len(first[0].data["tag_ids"]) == 1
        row = await _item_row(item["id"])
        assert row.current_version_id == first[0].id
        assert row.published_version_id is None
        # 같은 값으로 저장하면 새 버전 없음
        await _patch(client, auth_headers, item["id"], title="질문")
        assert len(await _versions(item["id"])) == 1
        await _patch(client, auth_headers, item["id"], title="주차 되나요?")
        versions = await _versions(item["id"])
        assert [v.data["title"] for v in versions] == ["질문", "주차 되나요?"]

    async def test_published_pointer_follows_status(
        self,
        client: AsyncClient,
        auth_headers: dict,
        contents_on: dict,  # noqa: F811
    ):
        t = await _make_type(client, auth_headers, "faq")
        item = await _create(client, auth_headers, t["id"], title="질문")
        await _patch(client, auth_headers, item["id"], status="PUBLISHED")
        row = await _item_row(item["id"])
        # 내용은 같아 새 버전은 없고 공개본만 생긴다
        assert len(await _versions(item["id"])) == 1
        assert row.published_version_id == row.current_version_id
        await _patch(client, auth_headers, item["id"], status="DRAFT")
        assert (await _item_row(item["id"])).published_version_id is None
        resp = await client.post(
            f"{CONTENTS}/items/bulk",
            headers=auth_headers,
            json={"ids": [item["id"]], "action": "publish"},
        )
        assert resp.status_code == 200, resp.text
        row = await _item_row(item["id"])
        assert row.published_version_id == row.current_version_id

    async def test_duplicate_gets_own_first_version(
        self,
        client: AsyncClient,
        auth_headers: dict,
        contents_on: dict,  # noqa: F811
    ):
        t = await _make_type(client, auth_headers, "faq")
        item = await _create(client, auth_headers, t["id"], title="원본")
        resp = await client.post(
            f"{CONTENTS}/items/{item['id']}/duplicate", headers=auth_headers
        )
        assert resp.status_code == 201, resp.text
        copy = resp.json()["data"]
        assert [(v.version, v.data["title"]) for v in await _versions(copy["id"])] == [
            (1, copy["title"])
        ]

    async def test_migration_snapshot_equals_service_snapshot(
        self,
        client: AsyncClient,
        auth_headers: dict,
        contents_on: dict,  # noqa: F811
    ):
        """0067 이 옮긴 버전 1 = 서비스 스냅샷 — 첫 저장이 헛버전을 안 만든다."""
        t = await _make_type(client, auth_headers, "team")
        item = await _create(
            client,
            auth_headers,
            t["id"],
            title="김원장",
            summary="요약",
            data={"role": "대표원장"},
            tags=["원장", "치과"],
        )
        async with await _owner() as session:
            row = await session.get(ContentItem, uuid.UUID(item["id"]))
            sql = _migration().ITEM_SNAPSHOT
            migrated = (
                await session.execute(
                    text(f"SELECT {sql} FROM content_items i WHERE i.id = :id"),
                    {"id": item["id"]},
                )
            ).scalar_one()
            assert migrated == await content_version.snapshot(session, row)


class TestContentReferences:
    async def _refs(self, tenant_id: str) -> set[tuple[str, str, str]]:
        async with await _owner() as session:
            await content_reference.sync(session, uuid.UUID(tenant_id))
            await session.commit()
            rows = (
                await session.execute(
                    select(ContentReference).where(
                        ContentReference.tenant_id == uuid.UUID(tenant_id),
                        ContentReference.deleted_at.is_(None),
                    )
                )
            ).scalars()
            return {(r.source_kind, r.target_kind, str(r.target_id)) for r in rows}

    async def test_sync_follows_section_settings(
        self,
        client: AsyncClient,
        auth_headers: dict,
        contents_on: dict,  # noqa: F811
        monkeypatch,
    ):
        async def no_purge(_db, _tenant_id):
            return True

        monkeypatch.setattr(site_cache, "purge_site", no_purge)
        tid = contents_on["id"]
        team = await _make_type(client, auth_headers, "team")
        faq = await _make_type(client, auth_headers, "faq")
        section_id = await _section(tid)
        resp = await _save(client, auth_headers, section_id, content_type=team["id"])
        assert resp.status_code == 200, resp.text
        assert await self._refs(tid) == {("section", "content_type", team["id"])}
        await _save(client, auth_headers, section_id, content_type=faq["id"])
        assert await self._refs(tid) == {("section", "content_type", faq["id"])}
        # 예전 참조는 지우지 않고 휴지통으로
        async with await _owner() as session:
            old = (
                await session.execute(
                    select(ContentReference).where(
                        ContentReference.target_id == uuid.UUID(team["id"])
                    )
                )
            ).scalar_one()
            assert old.deleted_at is not None
        await _sql(
            "UPDATE sections SET deleted_at = now() WHERE id = :s", {"s": section_id}
        )
        assert await self._refs(tid) == set()

    async def test_blocks_and_bad_values(self, contents_on: dict):  # noqa: F811
        tid = contents_on["id"]
        board_id = str(uuid.uuid4())
        await _sql(
            "INSERT INTO content_blocks (id, tenant_id, name, section_type, settings)"
            " VALUES (gen_random_uuid(), :t, '소식', 'BOARD_LATEST',"
            " CAST(:s AS jsonb))",
            {
                "t": tid,
                "s": f'[{{"field_key": "latest_board", "field_value": "{board_id}",'
                ' "value_type": "STRING"}]',
            },
        )
        await _sql(
            "INSERT INTO content_blocks (id, tenant_id, name, section_type, settings)"
            " VALUES (gen_random_uuid(), :t, '빈값', 'CONTENT_LIST',"
            ' CAST(\'[{"field_key": "content_type", "field_value": "nope"}]\''
            " AS jsonb))",
            {"t": tid},
        )
        assert await self._refs(tid) == {("block", "board", board_id)}


class TestPageVersionWidgetKeys:
    async def test_public_sections_carry_widget_fields(
        self, client: AsyncClient, test_tenant: dict
    ):
        section_id = str(uuid.uuid4())
        await _sql(
            "INSERT INTO sections (id, tenant_id, section_type, label, display_order,"
            " page_key, is_active, style, data_source, created_at, updated_at)"
            " VALUES (:id, :t, 'INTRO', '소개', 0, 'home', true,"
            " CAST(:style AS jsonb), CAST(:ds AS jsonb), now(), now())",
            {
                "id": section_id,
                "t": test_tenant["id"],
                "style": '{"pc": {"padding_top": 40}}',
                "ds": '{"mode": "direct"}',
            },
        )
        # 저장은 초안 — 발행해야 공개 API 에 보인다 (T-275)
        await publish_all(test_tenant["id"])
        resp = await client.get(f"/api/public/site/{test_tenant['slug']}")
        section = next(
            s for s in resp.json()["data"]["sections"] if s["id"] == section_id
        )
        assert section["style"] == {"pc": {"padding_top": 40}}
        assert section["data_source"] == {"mode": "direct"}
        assert section["schema_version"] == 1
        assert section["parent_section_id"] is None


class TestIsolation:
    async def test_other_tenant_cannot_read_content_versions(
        self,
        client: AsyncClient,
        auth_headers: dict,
        contents_on: dict,  # noqa: F811
    ):
        t = await _make_type(client, auth_headers, "faq")
        item = await _create(client, auth_headers, t["id"], title="질문")
        from app.db.session import AsyncSessionLocal, set_rls_context

        async with AsyncSessionLocal() as session:
            await set_rls_context(session, uuid.uuid4())
            rows = (
                await session.execute(
                    select(ContentVersion).where(
                        ContentVersion.item_id == uuid.UUID(item["id"])
                    )
                )
            ).all()
            assert rows == []
