# ruff: noqa: F811 — 픽스처를 다른 테스트 파일에서 가져와 쓴다
"""T-384b 섹션 위에 얹은 요소가 템플릿 전환 때 섹션을 따라간다 (2026-12-26 사용자 결정).

- 섹션이 보관되면 함께 보관, 그 템플릿으로 돌아와 섹션이 되살아나면 함께 되살린다
- 섹션이 공통 블록 사본으로 남으면 사본 위로 옮기고, 되돌리면 원래 섹션 위로
- 자리(style.place)가 없는 하위 블록은 지금처럼 그대로
"""

import json
import uuid

from httpx import AsyncClient

from app.db.session import set_rls_context
from app.services import code_layout
from tests.test_board_categories import _app_session
from tests.test_code_layout import _sql
from tests.test_template_carry import (
    _apply,
    _home,
    two_code_templates,  # noqa: F401 (픽스처)
)
from tests.test_template_style import _apply_keep
from tests.test_templates_code import _sections

PLACE = {"place": {"pc": {"x": 600, "y": 40, "w": 240}}}


async def _child(parent_id: str, style: dict | None = PLACE) -> str:
    """parent 위에 공통 제목 블록 하나 — 관리자 화면 대신 바로 넣는다"""
    cid = str(uuid.uuid4())
    await _sql(
        "INSERT INTO sections (id, tenant_id, section_type, label, display_order,"
        " is_active, page_key, template_code, parent_section_id, style,"
        " schema_version, created_at, updated_at)"
        " SELECT :c, tenant_id, 'CONTENT_BLOCK', '얹은 제목', display_order, true,"
        " page_key, 'COMMON', id, CAST(:st AS jsonb), 1, now(), now()"
        " FROM sections WHERE id = :p",
        {"c": cid, "p": parent_id, "st": json.dumps(style or {})},
    )
    return cid


async def _row(section_id: str) -> dict:
    rows = await _sql(
        "SELECT parent_section_id, page_key, archived, deleted_at FROM sections"
        " WHERE id = :s",
        {"s": section_id},
    )
    return dict(rows[0])


async def _hero(client: AsyncClient, headers: dict, templates: dict) -> str:
    await _apply(client, headers, templates["a"], "replace_with_sample")
    return _home(await _sections(client, headers), "HERO_SLIDER")["id"]


class TestFollowSection:
    async def test_archived_and_restored_with_section(
        self, client: AsyncClient, auth_headers, two_code_templates
    ):
        hero = await _hero(client, auth_headers, two_code_templates)
        placed, plain = await _child(hero), await _child(hero, None)
        await _apply_keep(client, auth_headers, two_code_templates["b"], False)
        # 얹은 요소는 섹션과 함께 보관 — 자리 없는 하위 블록은 공통 블록이라 그대로
        row = await _row(placed)
        assert row["archived"] is True and row["deleted_at"] is not None
        assert (await _row(plain))["deleted_at"] is None

        await _apply_keep(client, auth_headers, two_code_templates["a"], False)
        row = await _row(placed)
        assert row["archived"] is False and row["deleted_at"] is None
        assert str(row["parent_section_id"]) == hero

    async def test_rollback_brings_it_back(
        self, client: AsyncClient, auth_headers, two_code_templates
    ):
        hero = await _hero(client, auth_headers, two_code_templates)
        placed = await _child(hero)
        await _apply_keep(client, auth_headers, two_code_templates["b"], False)
        resp = await client.post("/api/v1/templates/rollback", headers=auth_headers)
        assert resp.status_code == 200, resp.text
        row = await _row(placed)
        assert row["deleted_at"] is None and str(row["parent_section_id"]) == hero


class TestFollowCopy:
    async def test_moves_onto_common_copy_and_back(
        self, client: AsyncClient, auth_headers, two_code_templates
    ):
        """섹션이 공통 블록 사본으로 남으면 사본 위로, 되돌리면 원래 섹션 위로"""
        hero = await _hero(client, auth_headers, two_code_templates)
        intro = _home(await _sections(client, auth_headers), "INTRO")["id"]
        placed = await _child(hero)
        tenant = (
            await _sql("SELECT tenant_id FROM sections WHERE id = :s", {"s": hero})
        )[0]["tenant_id"]
        async with _app_session() as db:
            await set_rls_context(db, tenant)
            archived, restored, before = await code_layout.follow_parents(
                db,
                tenant,
                [uuid.UUID(hero)],
                [],
                {uuid.UUID(hero): [uuid.UUID(intro)]},
            )
            await db.commit()
        assert archived == [] and restored == []
        assert before == {placed: {"parent": hero, "page_key": "home"}}
        assert str((await _row(placed))["parent_section_id"]) == intro

        async with _app_session() as db:
            await set_rls_context(db, tenant)
            await code_layout.restore_parents(db, tenant, before)
            await db.commit()
        assert str((await _row(placed))["parent_section_id"]) == hero

    async def test_other_tenant_untouched(
        self, client: AsyncClient, auth_headers, two_code_templates
    ):
        """다른 사업체 섹션 id 로는 얹은 요소를 찾지 못한다 (RLS)"""
        hero = await _hero(client, auth_headers, two_code_templates)
        placed = await _child(hero)
        other = uuid.uuid4()
        async with _app_session() as db:
            await set_rls_context(db, other)
            result = await code_layout.follow_parents(
                db, other, [uuid.UUID(hero)], [], {}
            )
            await db.commit()
        assert result == ([], [], {})
        assert (await _row(placed))["deleted_at"] is None
