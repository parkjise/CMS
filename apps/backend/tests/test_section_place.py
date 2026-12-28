# ruff: noqa: F811 — 픽스처를 다른 테스트 파일에서 가져와 쓴다
"""T-384b 섹션 위에 얹은 요소가 템플릿 전환 때 섹션을 따라간다 (2026-12-26 사용자 결정).

- 섹션이 보관되면 함께 보관, 그 템플릿으로 돌아와 섹션이 되살아나면 함께 되살린다
- 섹션이 공통 블록 사본으로 남으면 사본 위로 옮기고, 되돌리면 원래 섹션 위로
- 자리(style.place)가 없는 하위 블록은 지금처럼 그대로
"""

import json
import uuid

import pytest
from httpx import AsyncClient

from app.db.session import set_rls_context
from app.services import code_layout, section_manage
from tests.test_board_categories import _app_session
from tests.test_code_layout import _sql
from tests.test_rls import tenant_b, tenant_b_headers  # noqa: F401 (픽스처)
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
    hero = _home(await _sections(client, headers), "HERO_SLIDER")["id"]
    # 섹션 추가 · 얹기는 STANDARD 부터 (요금제 한도)
    await _sql(
        "UPDATE tenants SET plan_type = 'STANDARD'"
        " WHERE id = (SELECT tenant_id FROM sections WHERE id = :h)",
        {"h": hero},
    )
    return hero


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


async def _placed(client: AsyncClient, headers: dict, parent: str, body: dict):
    return await client.post(
        f"/api/v1/sections/{parent}/placed", json=body, headers=headers
    )


GOOD = {"layout": "common-heading", "place": {"pc": {"x": 560, "y": 40, "w": 480}}}


class TestAddPlaced:
    async def test_adds_child_with_place(
        self, client: AsyncClient, auth_headers, two_code_templates
    ):
        """얹은 요소 = 상위 섹션 바로 뒤 순서의 공통 하위 블록, 자리는 style.place"""
        hero = await _hero(client, auth_headers, two_code_templates)
        resp = await _placed(client, auth_headers, hero, GOOD)
        assert resp.status_code == 201, resp.text
        child = resp.json()["data"]["id"]
        rows = await _sql(
            "SELECT s.parent_section_id, s.style, s.template_code, s.display_order,"
            " p.display_order AS parent_order, l.field_value AS layout"
            " FROM sections s JOIN sections p ON p.id = s.parent_section_id"
            " LEFT JOIN section_settings l ON l.section_id = s.id"
            " AND l.field_key = 'layout' WHERE s.id = :c",
            {"c": child},
        )
        row = dict(rows[0])
        style = (
            row["style"] if isinstance(row["style"], dict) else json.loads(row["style"])
        )
        assert str(row["parent_section_id"]) == hero
        assert style == {"place": {"pc": {"x": 560, "y": 40, "w": 480}}}
        assert row["template_code"] == code_layout.COMMON_CODE
        assert row["layout"] == "common-heading"
        assert row["display_order"] == row["parent_order"] + 1
        # 홈페이지 공개 응답에도 상위 · 자리가 그대로 (발행 전 초안은 편집기에서)
        sections = await _sections(client, auth_headers)
        found = next(s for s in sections if s["id"] == child)
        assert found["label"] == "제목"

    @pytest.mark.parametrize(
        "body",
        [
            {"layout": "common-cards", "place": {"pc": {"x": 0, "y": 0}}},
            {"layout": "common-heading", "place": {"mobile": {"x": 0, "y": 0}}},
            {"layout": "common-heading", "place": {"pc": {"x": 2000, "y": 0}}},
            {"layout": "common-heading", "place": {"pc": {"x": 0, "y": 0, "q": 1}}},
        ],
    )
    async def test_rejects_bad_body(
        self, client: AsyncClient, auth_headers, two_code_templates, body: dict
    ):
        hero = await _hero(client, auth_headers, two_code_templates)
        resp = await _placed(client, auth_headers, hero, body)
        assert resp.status_code == 400, resp.text
        assert resp.json()["error"]["code"] == "VALIDATION_ERROR"

    async def test_no_nesting_and_limit(
        self, client: AsyncClient, auth_headers, two_code_templates, monkeypatch
    ):
        hero = await _hero(client, auth_headers, two_code_templates)
        child = (await _placed(client, auth_headers, hero, GOOD)).json()["data"]["id"]
        # 얹은 요소 위에는 다시 얹지 않는다
        resp = await _placed(client, auth_headers, child, GOOD)
        assert resp.status_code == 400, resp.text
        monkeypatch.setattr(section_manage, "PLACED_MAX", 1)
        resp = await _placed(client, auth_headers, hero, GOOD)
        assert resp.status_code == 422, resp.text

    async def test_auth_and_other_tenant(
        self,
        client: AsyncClient,
        auth_headers,
        two_code_templates,
        tenant_b_headers: dict,
    ):
        hero = await _hero(client, auth_headers, two_code_templates)
        resp = await client.post(f"/api/v1/sections/{hero}/placed", json=GOOD)
        assert resp.status_code == 401
        # 다른 사업체 섹션 위에는 얹지 못한다 (RLS — 없는 섹션처럼)
        resp = await _placed(client, tenant_b_headers, hero, GOOD)
        assert resp.status_code in (400, 404), resp.text
        assert (
            await _sql(
                "SELECT count(*) AS n FROM sections WHERE parent_section_id = :p",
                {"p": hero},
            )
        )[0]["n"] == 0


class TestSpacer:
    async def test_spacer_is_a_basic_block(
        self, client: AsyncClient, auth_headers, two_code_templates
    ):
        """빈 섹션 (T-384b) — 코드형 페이지 어디에나 넣는 기본 블록, 처음 높이 보통"""
        await _hero(client, auth_headers, two_code_templates)
        limits = (
            await client.get(
                "/api/v1/sections/limits?page_key=home", headers=auth_headers
            )
        ).json()["data"]
        assert any(k.get("variant") == "common-spacer" for k in limits["addable_types"])
        resp = await client.post(
            "/api/v1/sections",
            json={
                "section_type": "CONTENT_BLOCK",
                "page_key": "home",
                "variant": "common-spacer",
            },
            headers=auth_headers,
        )
        assert resp.status_code == 201, resp.text
        values = {
            s["field_key"]: s["field_value"] for s in resp.json()["data"]["settings"]
        }
        assert values == {"layout": "common-spacer", "spacer_height": "md"}
