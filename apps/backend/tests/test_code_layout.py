"""T-307 코드형 템플릿 자유 구성 · 템플릿별 구성 보관 (관리자 기획서 11.12).

- 기본 페이지에 그 템플릿 블록 더하기 · 복제 · 지우기 (상단 띠 · 게시판 · 예약 막음)
- [기본 구성으로 되돌리기]
- 템플릿을 바꾸면 다른 템플릿 블록은 보관, 돌아오면 그대로 · 되돌리기(롤백)
- 기존 사업체 정리(`fill_missing_slots`) — 예전 홈페이지 모양 그대로
- 버전 되돌리기가 다른 템플릿 섹션을 되살리지 않음
"""

import json
import uuid

import pytest
from httpx import AsyncClient
from sqlalchemy import text

from app.data.template_samples import load_sample
from app.services import code_layout, page_version
from tests.conftest import _TestSession  # type: ignore
from tests.publish_helper import publish_all

OLIVA = "TPL_OLIVA"
HOSPITAL = "TPL_DYNA"
_URL = "/api/v1/sections"


async def _sql(sql: str, params: dict | None = None) -> list:
    async with _TestSession() as session:
        await session.execute(
            text("SELECT set_config('app.is_super_admin', 'true', true)")
        )
        result = await session.execute(text(sql), params or {})
        rows = list(result.mappings().all()) if result.returns_rows else []
        await session.commit()
        return rows


async def _insert_template(code: str | None, renderer: str) -> str:
    tid = str(uuid.uuid4())
    await _sql(
        "INSERT INTO templates (id, template_type, name, css_variables,"
        " section_layouts, is_active, min_plan, code, renderer, styling, version,"
        " sample_content, created_at, updated_at) VALUES (:id, 'GENERAL', :name,"
        " '{}'::jsonb, '[]'::jsonb, true, 'FREE', :code, :renderer, :styling,"
        " '1.0.0', CAST(:sample AS jsonb), now(), now())",
        {
            "id": tid,
            "name": f"{code or 'theme'} 테스트",
            "code": code,
            "renderer": renderer,
            "styling": "scss" if renderer == "code" else "tailwind",
            "sample": json.dumps(load_sample(code) if code else {}),
        },
    )
    return tid


@pytest.fixture
async def templates(test_tenant: dict):
    await _sql(
        "UPDATE tenants SET plan_type = 'PREMIUM' WHERE id = :t",
        {"t": test_tenant["id"]},
    )
    ids = {
        "oliva": await _insert_template(OLIVA, "code"),
        "hospital": await _insert_template(HOSPITAL, "code"),
        "theme": await _insert_template(None, "theme"),
    }
    yield ids
    for sql in (
        "DELETE FROM template_change_history WHERE tenant_id = :t",
        "DELETE FROM tenant_template_overrides WHERE tenant_id = :t",
    ):
        await _sql(sql, {"t": test_tenant["id"]})
    for tid in ids.values():
        await _sql("DELETE FROM templates WHERE id = :id", {"id": tid})


async def _apply(client: AsyncClient, headers: dict, template_id: str, mode=None):
    body: dict = {"template_id": template_id}
    if mode:
        body["content_mode"] = mode
    await publish_all(client, headers)
    resp = await client.post("/api/v1/templates/apply", json=body, headers=headers)
    assert resp.status_code == 200, resp.text
    return resp


async def _sections(client: AsyncClient, headers: dict, page: str | None = None):
    resp = await client.get(_URL, headers=headers)
    assert resp.status_code == 200
    data = resp.json()["data"]
    data = data if isinstance(data, list) else data["sections"]
    rows = [s for s in data if page is None or s["page_key"] == page]
    return sorted(rows, key=lambda s: s["display_order"])


def _sample_types(code: str, page: str) -> list[str]:
    return [s["section_type"] for s in load_sample(code)["pages"][page]]


def _layout(section: dict) -> str | None:
    for item in section["settings"]:
        if item["field_key"] == "layout":
            return item["field_value"]
    return None


async def _codes(tenant_id: str) -> dict[str, tuple[str | None, bool]]:
    rows = await _sql(
        "SELECT id, template_code, archived FROM sections WHERE tenant_id = :t",
        {"t": tenant_id},
    )
    return {str(r["id"]): (r["template_code"], r["archived"]) for r in rows}


class TestApply:
    async def test_first_apply_copies_sample_with_template_code(
        self, client: AsyncClient, auth_headers, test_tenant, templates
    ):
        await _apply(client, auth_headers, templates["oliva"])
        home = await _sections(client, auth_headers, "home")
        assert [s["section_type"] for s in home] == _sample_types(OLIVA, "home")
        codes = await _codes(test_tenant["id"])
        assert {codes[s["id"]][0] for s in home} == {OLIVA}

    async def test_switch_archives_and_switch_back_restores(
        self, client: AsyncClient, auth_headers, test_tenant, templates
    ):
        await _apply(client, auth_headers, templates["oliva"])
        home = await _sections(client, auth_headers, "home")
        # 올리바에서 고친 구성 — 블록 하나 지우고 하나 숨김
        removed, hidden = home[1]["id"], home[2]["id"]
        assert (
            await client.delete(f"{_URL}/{removed}", headers=auth_headers)
        ).status_code == 200
        await _sql(
            "UPDATE sections SET is_active = false WHERE id = :id", {"id": hidden}
        )
        before = await _sections(client, auth_headers)

        impact = await client.get(
            f"/api/v1/templates/{templates['hospital']}/switch-impact",
            headers=auth_headers,
        )
        assert impact.status_code == 200
        assert impact.json()["data"] == {
            "archived_count": len(before),
            "restored_count": 0,
            "fresh_page_count": len(load_sample(HOSPITAL)["pages"]),
            # 지금 섹션이 모두 예시 그대로라 옮길 글이 없다 (T-327)
            "carried_count": 0,
            # 메뉴를 고친 적 없어 옮길 메뉴도 없다 (T-329)
            "menu_carried": False,
        }

        await _apply(client, auth_headers, templates["hospital"])
        hospital_home = await _sections(client, auth_headers, "home")
        assert [s["section_type"] for s in hospital_home] == _sample_types(
            HOSPITAL, "home"
        )
        # 올리바 값이 섞여 들어가지 않는다 — 전부 새 섹션
        assert not {s["id"] for s in hospital_home} & {s["id"] for s in before}

        back_impact = await client.get(
            f"/api/v1/templates/{templates['oliva']}/switch-impact",
            headers=auth_headers,
        )
        assert back_impact.json()["data"]["restored_count"] == len(before)
        assert back_impact.json()["data"]["fresh_page_count"] == 0

        await _apply(client, auth_headers, templates["oliva"])
        after = await _sections(client, auth_headers)
        assert sorted(s["id"] for s in after) == sorted(s["id"] for s in before)
        assert removed not in {s["id"] for s in after}  # 지운 블록은 되살리지 않음
        assert next(s for s in after if s["id"] == hidden)["is_active"] is False

    async def test_rollback_undoes_archive(
        self, client: AsyncClient, auth_headers, templates
    ):
        await _apply(client, auth_headers, templates["oliva"])
        before = sorted(s["id"] for s in await _sections(client, auth_headers))
        await _apply(client, auth_headers, templates["hospital"])
        await publish_all(client, auth_headers)
        resp = await client.post("/api/v1/templates/rollback", headers=auth_headers)
        assert resp.status_code == 200, resp.text
        after = sorted(s["id"] for s in await _sections(client, auth_headers))
        assert after == before

    async def test_replace_with_sample_keeps_archive_for_later(
        self, client: AsyncClient, auth_headers, test_tenant, templates
    ):
        await _apply(client, auth_headers, templates["oliva"])
        oliva_ids = {s["id"] for s in await _sections(client, auth_headers)}
        await _apply(client, auth_headers, templates["hospital"])
        await _apply(client, auth_headers, templates["oliva"], "replace_with_sample")
        fresh = await _sections(client, auth_headers)
        assert not {s["id"] for s in fresh} & oliva_ids
        codes = await _codes(test_tenant["id"])
        # 올리바 옛 구성은 보관된 채로 남는다 (지금 다시 되돌리기로 복원 가능)
        assert all(codes[i] == (OLIVA, True) for i in oliva_ids)

    async def test_linked_sections_survive_switch(
        self, client: AsyncClient, auth_headers, test_tenant, templates
    ):
        await _apply(client, auth_headers, templates["oliva"])
        resp = await client.post(
            _URL, headers=auth_headers, json={"section_type": "BOARD_LATEST"}
        )
        assert resp.status_code == 201, resp.text
        linked = resp.json()["data"]["id"]
        await _apply(client, auth_headers, templates["hospital"])
        home = await _sections(client, auth_headers, "home")
        assert linked in {s["id"] for s in home}
        assert (await _codes(test_tenant["id"]))[linked] == (None, False)


class TestDefaultPageBlocks:
    async def test_home_limits_offer_template_blocks(
        self, client: AsyncClient, auth_headers, templates
    ):
        await _apply(client, auth_headers, templates["oliva"])
        resp = await client.get(f"{_URL}/limits?page_key=home", headers=auth_headers)
        data = resp.json()["data"]
        kinds = {(t["section_type"], t["variant"]) for t in data["addable_types"]}
        assert ("HERO_SLIDER", None) in kinds
        assert ("CONTENT_BLOCK", "visit-faq") in kinds  # 서브 페이지 블록도 홈에
        assert ("BOARD_LATEST", None) in kinds
        assert not {t for t, _ in kinds} & {"SUB_HERO", "BOARD", "RESERVATION"}
        assert data["can_reset"] is True
        assert "SUB_HERO" not in data["deletable_types"]
        assert "HERO_SLIDER" in data["deletable_types"]

    async def test_sub_page_limits_skip_home_only_blocks(
        self, client: AsyncClient, auth_headers, templates
    ):
        await _apply(client, auth_headers, templates["oliva"])
        resp = await client.get(f"{_URL}/limits?page_key=story", headers=auth_headers)
        kinds = {t["section_type"] for t in resp.json()["data"]["addable_types"]}
        assert "CONTENT_BLOCK" in kinds
        assert not kinds & {"HERO_SLIDER", "SUB_HERO", "BOARD"}
        bad = await client.post(
            _URL,
            headers=auth_headers,
            json={"section_type": "HERO_SLIDER", "page_key": "story"},
        )
        assert bad.status_code == 400

    async def test_add_block_with_sample_values(
        self, client: AsyncClient, auth_headers, test_tenant, templates
    ):
        await _apply(client, auth_headers, templates["oliva"])
        resp = await client.post(
            _URL,
            headers=auth_headers,
            json={
                "section_type": "CONTENT_BLOCK",
                "variant": "visit-faq",
                "page_key": "home",
            },
        )
        assert resp.status_code == 201, resp.text
        added = resp.json()["data"]
        values = {s["field_key"]: s for s in added["settings"]}
        assert values["layout"]["field_value"] == "visit-faq"
        assert json.loads(values["faqs"]["field_value"])
        assert values["faqs"]["is_sample"] is True
        home = await _sections(client, auth_headers, "home")
        assert home[-1]["id"] == added["id"]
        assert (await _codes(test_tenant["id"]))[added["id"]] == (OLIVA, False)

    async def test_delete_rules(self, client: AsyncClient, auth_headers, templates):
        await _apply(client, auth_headers, templates["oliva"])
        story = await _sections(client, auth_headers, "story")
        sub_hero = next(s for s in story if s["section_type"] == "SUB_HERO")
        blocked = await client.delete(f"{_URL}/{sub_hero['id']}", headers=auth_headers)
        assert blocked.status_code == 422
        reservation = await _sections(client, auth_headers, "reservation")
        board = next(s for s in reservation if s["section_type"] == "BOARD")
        assert (
            await client.delete(f"{_URL}/{board['id']}", headers=auth_headers)
        ).status_code == 422
        block = next(s for s in story if s["section_type"] == "CONTENT_BLOCK")
        ok = await client.delete(f"{_URL}/{block['id']}", headers=auth_headers)
        assert ok.status_code == 200

    async def test_duplicate_block_keeps_template_code(
        self, client: AsyncClient, auth_headers, test_tenant, templates
    ):
        await _apply(client, auth_headers, templates["oliva"])
        home = await _sections(client, auth_headers, "home")
        block = next(s for s in home if s["section_type"] == "CONTENT_BLOCK")
        resp = await client.post(
            f"{_URL}/{block['id']}/duplicate", headers=auth_headers
        )
        assert resp.status_code in (200, 201), resp.text
        copy_id = resp.json()["data"]["id"]
        assert (await _codes(test_tenant["id"]))[copy_id] == (OLIVA, False)
        copy = next(
            s for s in await _sections(client, auth_headers) if s["id"] == copy_id
        )
        assert _layout(copy) == _layout(block)

    async def test_fixed_plan_cannot_add(
        self, client: AsyncClient, auth_headers, test_tenant, templates
    ):
        await _apply(client, auth_headers, templates["oliva"])
        await _sql(
            "UPDATE tenants SET plan_type = 'BASIC' WHERE id = :t",
            {"t": test_tenant["id"]},
        )
        resp = await client.post(
            _URL, headers=auth_headers, json={"section_type": "HERO_SLIDER"}
        )
        assert resp.status_code == 422
        reset = await client.post(
            f"{_URL}/reset", headers=auth_headers, json={"page_key": "home"}
        )
        assert reset.status_code == 422


class TestReset:
    async def test_requires_auth(self, client: AsyncClient):
        resp = await client.post(f"{_URL}/reset", json={"page_key": "home"})
        assert resp.status_code == 401

    async def test_reset_restores_sample_layout_and_keeps_linked(
        self, client: AsyncClient, auth_headers, templates
    ):
        await _apply(client, auth_headers, templates["oliva"])
        home = await _sections(client, auth_headers, "home")
        await client.delete(f"{_URL}/{home[0]['id']}", headers=auth_headers)
        linked = (
            await client.post(
                _URL, headers=auth_headers, json={"section_type": "BOARD_LATEST"}
            )
        ).json()["data"]["id"]
        resp = await client.post(
            f"{_URL}/reset", headers=auth_headers, json={"page_key": "home"}
        )
        assert resp.status_code == 200, resp.text
        after = sorted(resp.json()["data"], key=lambda s: s["display_order"])
        assert [s["section_type"] for s in after] == [
            *_sample_types(OLIVA, "home"),
            "BOARD_LATEST",
        ]
        assert after[-1]["id"] == linked
        assert not {s["id"] for s in after[:-1]} & {s["id"] for s in home}

    async def test_reset_keeps_data_connected_block(
        self, client: AsyncClient, auth_headers, templates
    ):
        """T-311: 콘텐츠 데이터를 연결한 블록은 휴지통으로 보내지 않고 뒤로 남긴다"""
        await _apply(client, auth_headers, templates["oliva"])
        home = await _sections(client, auth_headers, "home")
        bound = home[1]["id"]
        await _sql(
            "UPDATE sections SET data_source = CAST(:ds AS jsonb) WHERE id = :id",
            {"ds": json.dumps({"mode": "content"}), "id": bound},
        )
        resp = await client.post(
            f"{_URL}/reset", headers=auth_headers, json={"page_key": "home"}
        )
        assert resp.status_code == 200, resp.text
        after = sorted(resp.json()["data"], key=lambda s: s["display_order"])
        assert [s["section_type"] for s in after][:-1] == _sample_types(OLIVA, "home")
        assert after[-1]["id"] == bound
        others = {s["id"] for s in home} - {bound}
        assert not {s["id"] for s in after} & others

    def test_mode_matches_data_binding(self):
        from app.services import data_binding

        assert code_layout._MODE_CONTENT == data_binding.MODE_CONTENT

    async def test_reset_unavailable_on_theme(
        self, client: AsyncClient, auth_headers, templates
    ):
        await _apply(client, auth_headers, templates["theme"])
        resp = await client.post(
            f"{_URL}/reset", headers=auth_headers, json={"page_key": "home"}
        )
        assert resp.status_code == 400


async def _seed_section(
    tenant_id: str,
    stype: str,
    order: int,
    settings: dict[str, str],
    page: str = "home",
    code: str | None = OLIVA,
) -> str:
    sid = str(uuid.uuid4())
    await _sql(
        "INSERT INTO sections (id, tenant_id, section_type, label, display_order,"
        " is_active, page_key, template_code, created_at, updated_at) VALUES"
        " (:id, :t, :st, :st, :o, true, :p, :c, now(), now())",
        {"id": sid, "t": tenant_id, "st": stype, "o": order, "p": page, "c": code},
    )
    for key, value in settings.items():
        await _sql(
            "INSERT INTO section_settings (id, tenant_id, section_id, field_key,"
            " field_value, value_type, is_sample, created_at, updated_at) VALUES"
            " (:id, :t, :s, :k, :v, 'STRING', false, now(), now())",
            {"id": str(uuid.uuid4()), "t": tenant_id, "s": sid, "k": key, "v": value},
        )
    return sid


async def _point_override(tenant_id: str, template_id: str) -> None:
    await _sql(
        "INSERT INTO tenant_template_overrides (id, tenant_id, template_id,"
        " css_overrides, applied_at, created_at, updated_at) VALUES"
        " (:id, :t, :tpl, '{}'::jsonb, now(), now(), now())",
        {"id": str(uuid.uuid4()), "t": tenant_id, "tpl": template_id},
    )


class TestFillMissingSlots:
    async def test_fills_like_old_homepage(
        self, client: AsyncClient, auth_headers, test_tenant, templates
    ):
        tid = test_tenant["id"]
        await _point_override(tid, templates["oliva"])
        # 예전 사업체: 메인 비주얼(빈 칸) + 연결 섹션 + 사진+글 + 테마형 남은 것
        hero = await _seed_section(tid, "HERO_SLIDER", 0, {"hero_photos": " "})
        linked = await _seed_section(tid, "BOARD_LATEST", 1, {}, code=None)
        block = await _seed_section(
            tid, "CONTENT_BLOCK", 2, {"title": "우리 이야기", "layout": "story-x"}
        )
        theme = await _seed_section(tid, "HERO_BANNER", 3, {}, code=None)

        async with _TestSession() as db:
            await page_version.set_rls_context(db, uuid.UUID(tid))
            result = await code_layout.fill_tenant(db, uuid.UUID(tid))
        assert result["archived"] == 1
        assert result["created"] > 0

        home = await _sections(client, auth_headers, "home")
        types = [s["section_type"] for s in home]
        sample = _sample_types(OLIVA, "home")
        # 자리 순서 그대로 + 연결 섹션은 다음 자리(사진+글) 앞
        assert types[0] == "HERO_SLIDER" and home[0]["id"] == hero
        assert types[1] == "BOARD_LATEST" and home[1]["id"] == linked
        assert home[2]["id"] == block
        assert [t for t in types if t != "BOARD_LATEST"] == sample
        hero_values = {s["field_key"]: s for s in home[0]["settings"]}
        assert json.loads(hero_values["hero_photos"]["field_value"])
        assert hero_values["hero_photos"]["is_sample"] is True
        block_values = {s["field_key"]: s["field_value"] for s in home[2]["settings"]}
        assert block_values["title"] == "우리 이야기"  # 고객 값은 그대로
        assert (await _codes(tid))[theme] == (None, True)  # 보관
        story = await _sections(client, auth_headers, "story")
        assert [s["section_type"] for s in story] == _sample_types(OLIVA, "story")

    async def test_extra_same_type_sections_become_hidden(
        self, client: AsyncClient, auth_headers, test_tenant, templates
    ):
        tid = test_tenant["id"]
        await _point_override(tid, templates["oliva"])
        count = _sample_types(OLIVA, "home").count("HERO_SLIDER")
        ids = [await _seed_section(tid, "HERO_SLIDER", i, {}) for i in range(count + 1)]
        async with _TestSession() as db:
            await page_version.set_rls_context(db, uuid.UUID(tid))
            await code_layout.fill_tenant(db, uuid.UUID(tid))
        home = await _sections(client, auth_headers, "home")
        extra = next(s for s in home if s["id"] == ids[-1])
        assert extra["is_active"] is False
        assert home[-1]["id"] == ids[-1]

    async def test_theme_tenant_untouched(self, test_tenant, templates):
        tid = test_tenant["id"]
        await _point_override(tid, templates["theme"])
        await _seed_section(tid, "HERO_BANNER", 0, {}, code=None)
        async with _TestSession() as db:
            await page_version.set_rls_context(db, uuid.UUID(tid))
            result = await code_layout.fill_tenant(db, uuid.UUID(tid))
        assert result == {
            "archived": 0,
            "created": 0,
            "filled": 0,
            "published": 0,
            "drafts": 0,
        }


class TestVersionRestore:
    async def test_restore_refuses_other_template_version(
        self, client: AsyncClient, auth_headers, test_tenant, templates
    ):
        tid = uuid.UUID(test_tenant["id"])
        await _apply(client, auth_headers, templates["oliva"])
        async with _TestSession() as db:
            await page_version.set_rls_context(db, tid)
            oliva_home = (await page_version.live_layouts(db, tid))["home"]
        await _apply(client, auth_headers, templates["hospital"])
        hospital = sorted(
            s["id"] for s in await _sections(client, auth_headers, "home")
        )
        async with _TestSession() as db:
            await page_version.set_rls_context(db, tid)
            with pytest.raises(page_version.ForeignLayoutError):
                await page_version.restore_layout(db, tid, "home", oliva_home)
            await db.rollback()
        # 지금 페이지는 그대로, 올리바 섹션은 보관된 채로
        after = sorted(s["id"] for s in await _sections(client, auth_headers, "home"))
        assert after == hospital

    async def test_rollback_api_returns_409(
        self, client: AsyncClient, auth_headers, templates
    ):
        await _apply(client, auth_headers, templates["oliva"])
        pages = (await client.get("/api/v1/pages", headers=auth_headers)).json()["data"]
        items = pages["pages"] if isinstance(pages, dict) else pages
        home = next(p for p in items if p["page_key"] == "home")
        versions = await client.get(
            f"/api/v1/pages/{home['id']}/versions", headers=auth_headers
        )
        assert versions.status_code == 200, versions.text
        data = versions.json()["data"]
        listed = data["versions"] if isinstance(data, dict) else data
        number = listed[-1]["version"]
        await _apply(client, auth_headers, templates["hospital"])
        resp = await client.post(
            f"/api/v1/pages/{home['id']}/rollback",
            headers=auth_headers,
            json={"version": number, "publish": False},
        )
        assert resp.status_code == 409, resp.text
        assert "다른 템플릿" in resp.json()["error"]["message"]


class TestPreview:
    """템플릿 미리보기 — 코드형은 바꾸면 보일 모습 (T-308)"""

    async def _preview(self, client: AsyncClient, slug: str, template_id: str):
        resp = await client.get(
            f"/api/public/preview/{slug}", params={"tpl": template_id}
        )
        assert resp.status_code == 200, resp.text
        return resp.json()["data"]["sections"]

    async def test_code_preview_uses_that_template_sections_only(
        self, client: AsyncClient, auth_headers, test_tenant, templates
    ):
        await _apply(client, auth_headers, templates["oliva"])
        linked = (
            await client.post(
                _URL, headers=auth_headers, json={"section_type": "BOARD_LATEST"}
            )
        ).json()["data"]["id"]
        oliva_ids = {s["id"] for s in await _sections(client, auth_headers)}
        # 처음 보는 템플릿 — 올리바 섹션 없이 연결 섹션만 (페이지는 샘플로 그린다)
        first = await self._preview(client, test_tenant["slug"], templates["hospital"])
        assert [s["id"] for s in first] == [linked]

        await _apply(client, auth_headers, templates["hospital"])
        hospital_ids = {s["id"] for s in await _sections(client, auth_headers)} - {
            linked
        }
        await _apply(client, auth_headers, templates["oliva"])
        # 다시 보면 그때 보관한 dyna 구성 + 연결 섹션
        again = await self._preview(client, test_tenant["slug"], templates["hospital"])
        assert {s["id"] for s in again} == hospital_ids | {linked}
        # 지금 템플릿 미리보기는 지금 섹션 그대로
        same = await self._preview(client, test_tenant["slug"], templates["oliva"])
        assert {s["id"] for s in same} == oliva_ids

    async def test_theme_preview_unchanged(
        self, client: AsyncClient, auth_headers, templates, test_tenant
    ):
        await _apply(client, auth_headers, templates["oliva"])
        live = {s["id"] for s in await _sections(client, auth_headers)}
        data = await self._preview(client, test_tenant["slug"], templates["theme"])
        assert {s["id"] for s in data} == live
