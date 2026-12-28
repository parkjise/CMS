"""T-309 코드형 템플릿 블록 데이터 연결 (페이지 · 콘텐츠 기획서 PM-05 · G-10).

- 템플릿 + 섹션 종류 + 배치(layout)로 연결 블록을 찾는다
- 연결 결과는 그 블록의 목록 칸(JSON)으로 — 템플릿 화면은 그대로
- 블록마다 개수 상한, 출력 방식 없음, 등록 안 된 블록은 연결 불가
- 발행 전 검사 · 연결 해제(복사) · 템플릿 전환
"""

# ruff: noqa: F811 (픽스처 인자)

import json
import uuid

import pytest
from httpx import AsyncClient
from sqlalchemy import select, text
from sqlalchemy.orm import selectinload

from app.data.template_samples import load_sample
from app.models.section import Section
from app.models.tenant import Tenant
from app.schemas.public_site import PublicSectionResponse
from app.services import data_binding, site_cache
from tests.conftest import _TestSession  # type: ignore
from tests.publish_helper import publish_all
from tests.test_content_history import _item
from tests.test_content_types import _URL, _sql, contents_on  # noqa: F401 (픽스처)
from tests.test_section_manage import other_tenant_headers  # noqa: F401 (픽스처)

SECTIONS = "/api/v1/sections"
OLIVA = "TPL_OLIVA"
HOSPITAL = "TPL_DYNA"


@pytest.fixture(autouse=True)
def no_purge(monkeypatch) -> None:
    async def fake_purge(_db, _tenant_id):
        return True

    monkeypatch.setattr(site_cache, "purge_site", fake_purge)


async def _rows(sql: str, params: dict) -> list:
    async with _TestSession() as session:
        await session.execute(
            text("SELECT set_config('app.is_super_admin', 'true', true)")
        )
        return list((await session.execute(text(sql), params)).mappings().all())


async def _insert_template(code: str) -> str:
    tid = str(uuid.uuid4())
    await _sql(
        "INSERT INTO templates (id, template_type, name, css_variables,"
        " section_layouts, is_active, min_plan, code, renderer, styling, version,"
        " sample_content, created_at, updated_at) VALUES (:id, 'GENERAL', :name,"
        " '{}'::jsonb, '[]'::jsonb, true, 'FREE', :code, 'code', 'scss',"
        " '1.0.0', CAST(:sample AS jsonb), now(), now())",
        {
            "id": tid,
            "name": f"{code} 테스트",
            "code": code,
            "sample": json.dumps(load_sample(code)),
        },
    )
    return tid


@pytest.fixture
async def templates(contents_on: dict):
    ids = {"oliva": await _insert_template(OLIVA)}
    ids["hospital"] = await _insert_template(HOSPITAL)
    ids["luma"] = await _insert_template("TPL_LUMA")
    yield ids
    for sql in (
        "DELETE FROM template_change_history WHERE tenant_id = :t",
        "DELETE FROM tenant_template_overrides WHERE tenant_id = :t",
    ):
        await _sql(sql, {"t": contents_on["id"]})
    for tid in ids.values():
        await _sql("DELETE FROM templates WHERE id = :id", {"id": tid})


async def _apply(client: AsyncClient, headers: dict, template_id: str) -> None:
    await publish_all(client, headers)
    resp = await client.post(
        "/api/v1/templates/apply", json={"template_id": template_id}, headers=headers
    )
    assert resp.status_code == 200, resp.text


async def _block(tenant_id: str, page: str, stype: str, layout: str | None) -> str:
    rows = await _rows(
        "SELECT s.id FROM sections s LEFT JOIN section_settings l"
        " ON l.section_id = s.id AND l.field_key = 'layout'"
        " WHERE s.tenant_id = :t AND s.page_key = :p AND s.section_type = :st"
        " AND s.deleted_at IS NULL"
        " AND (CAST(:layout AS text) IS NULL OR l.field_value = CAST(:layout AS text))"
        " ORDER BY s.display_order LIMIT 1",
        {"t": tenant_id, "p": page, "st": stype, "layout": layout},
    )
    return str(rows[0]["id"])


async def _menu_type(client: AsyncClient, headers: dict) -> dict:
    resp = await client.post(
        _URL, headers=headers, json={"name": "메뉴", "type_key": "menu"}
    )
    assert resp.status_code == 201, resp.text
    t = resp.json()["data"]
    resp = await client.put(
        f"{_URL}/{t['id']}/fields",
        headers=headers,
        json={
            "fields": [
                {"label": "가격", "field_key": "price", "field_type": "TEXT"},
                {
                    "label": "이탈리아어 이름",
                    "field_key": "name_it",
                    "field_type": "TEXT",
                },
            ]
        },
    )
    assert resp.status_code == 200, resp.text
    # 제목 순 정렬이 DB 정렬 규칙(collation)에 따라 달라지지 않게 숫자로 시작
    for title, price, italian in (
        ("1 부라타", "24,000", "Burrata"),
        ("2 라구 파스타", "29,000", "Ragù"),
    ):
        await _item(
            client,
            headers,
            t["id"],
            title=title,
            summary=f"{title} 설명",
            thumbnail_url=f"https://cdn.example.com/{italian}.webp",
            data={"price": price, "name_it": italian},
        )
    return t


def _menu_source(type_id: str, **over) -> dict:
    return {
        "mode": "content",
        "source": {"kind": "content_type", "id": type_id},
        "sort": "title",
        "limit": 3,
        "mapping": {
            "name": "title",
            "name_it": "field:name_it",
            "price": "field:price",
            "description": "summary",
            "image_url": "thumbnail",
        },
        **over,
    }


async def _put(client: AsyncClient, headers: dict, section_id: str, data: dict):
    return await client.put(
        f"{SECTIONS}/{section_id}/data-source",
        headers=headers,
        json={"data_source": data},
    )


async def _public(tenant_id: str) -> dict[str, PublicSectionResponse]:
    async with _TestSession() as session:
        await session.execute(
            text("SELECT set_config('app.is_super_admin', 'true', true)")
        )
        tenant = await session.get(Tenant, uuid.UUID(tenant_id))
        rows = (
            await session.execute(
                select(Section)
                .where(
                    Section.tenant_id == uuid.UUID(tenant_id),
                    Section.deleted_at.is_(None),
                )
                .options(selectinload(Section.settings))
            )
        ).scalars()
        sections = [PublicSectionResponse.model_validate(s) for s in rows]
        assert tenant is not None
        applied = await data_binding.apply_to_sections(session, tenant, sections)
        return {str(s.id): s for s in applied}


def _setting(section: PublicSectionResponse, key: str) -> str | None:
    return next((s.field_value for s in section.settings if s.field_key == key), None)


class TestRegistry:
    def test_code_blocks_with_template_list_keys(self):
        # 다이나 기업형 블록 4개 더함, 옛 블록 3개는 이미 넣은 사업체용 (T-314e)
        # 목록 안 목록 블록 2개 — 연혁 · 고객사 (T-347)
        # 인증 · 실적 레퍼런스 · 영상 · 사업장 4개 (T-348)
        # 루마 의료진 2 · 진료 과목 · 문답 2 (T-349)
        # 다이나 대표 인사말 — 한 항목 (T-367)
        assert len(data_binding.CODE_WIDGETS) == 30
        for (code, stype, layout), widget in data_binding.CODE_WIDGETS.items():
            if (code, stype, layout) in data_binding.LEGACY_CODE_LAYOUTS:
                continue
            sample = load_sample(code)["pages"]
            found = [
                s["settings"]
                for sections in sample.values()
                for s in sections
                if s["section_type"] == stype
                and (s["settings"].get("layout") if stype == "CONTENT_BLOCK" else None)
                == layout
            ]
            assert found, (code, stype, layout)
            if not widget.repeat:
                # 한 항목 블록 — 자리 key 가 블록 칸 그대로 (T-367)
                assert {s.key for s in widget.slots} <= set(found[0]), layout
                assert any(s.required for s in widget.slots)
                continue
            items = found[0][widget.setting_key]
            # 자리 key 는 템플릿 목록 칸 그대로 — 화면이 그 칸을 읽는다.
            # 목록 안 목록(T-347)은 묶는 함수가 그 칸 모양을 만든다
            # 루마 진료 과목 링크(url)는 샘플엔 없고 화면이 page 다음으로 읽는다 (T-349)
            if widget.shape is None:
                extra = {s.key for s in widget.slots} - set(items[0])
                assert extra <= {"url"}, (code, layout, extra)
            assert widget.displays == ()
            assert any(s.required for s in widget.slots)


class TestConnect:
    async def test_view_for_code_block(
        self, client: AsyncClient, auth_headers: dict, contents_on: dict, templates
    ):
        await _apply(client, auth_headers, templates["oliva"])
        sid = await _block(contents_on["id"], "home", "CONTENT_BLOCK", "menu-showcase")
        resp = await client.get(f"{SECTIONS}/{sid}/data-source", headers=auth_headers)
        assert resp.status_code == 200, resp.text
        view = resp.json()["data"]
        assert view["supported"] is True
        assert view["widget"]["label"] == "대표 메뉴"
        assert view["widget"]["max_limit"] == 6
        assert view["widget"]["displays"] == []
        assert [s["key"] for s in view["widget"]["slots"]] == [
            "image_url",
            "name_it",
            "name",
            "price",
            "description",
        ]

    async def test_connected_menu_fills_template_list(
        self, client: AsyncClient, auth_headers: dict, contents_on: dict, templates
    ):
        await _apply(client, auth_headers, templates["oliva"])
        t = await _menu_type(client, auth_headers)
        sid = await _block(contents_on["id"], "home", "CONTENT_BLOCK", "menu-showcase")
        saved = await _put(client, auth_headers, sid, _menu_source(t["id"]))
        assert saved.status_code == 200, saved.text
        assert "display" not in saved.json()["data"]["data_source"]

        section = (await _public(contents_on["id"]))[sid]
        dishes = json.loads(_setting(section, "dishes") or "[]")
        assert dishes == [
            {
                "image_url": "https://cdn.example.com/Burrata.webp",
                "name_it": "Burrata",
                "name": "1 부라타",
                "price": "24,000",
                "description": "1 부라타 설명",
            },
            {
                "image_url": "https://cdn.example.com/Ragù.webp",
                "name_it": "Ragù",
                "name": "2 라구 파스타",
                "price": "29,000",
                "description": "2 라구 파스타 설명",
            },
        ]
        # 다른 칸(배치 · 제목 · 덧붙임 메뉴)은 그대로
        assert _setting(section, "layout") == "menu-showcase"
        assert _setting(section, "title")
        assert json.loads(_setting(section, "extras") or "[]")

    async def test_limit_over_block_max_is_400(
        self, client: AsyncClient, auth_headers: dict, contents_on: dict, templates
    ):
        await _apply(client, auth_headers, templates["oliva"])
        t = await _menu_type(client, auth_headers)
        sid = await _block(contents_on["id"], "home", "CONTENT_BLOCK", "menu-showcase")
        resp = await _put(client, auth_headers, sid, _menu_source(t["id"], limit=7))
        assert resp.status_code == 400
        assert "1~6" in resp.json()["error"]["message"]

    async def test_required_slot(
        self, client: AsyncClient, auth_headers: dict, contents_on: dict, templates
    ):
        await _apply(client, auth_headers, templates["oliva"])
        t = await _menu_type(client, auth_headers)
        sid = await _block(contents_on["id"], "home", "CONTENT_BLOCK", "menu-showcase")
        data = _menu_source(t["id"])
        del data["mapping"]["name"]
        resp = await _put(client, auth_headers, sid, data)
        assert resp.status_code == 400
        assert "'이름'" in resp.json()["error"]["message"]

    async def test_unregistered_block_cannot_connect(
        self, client: AsyncClient, auth_headers: dict, contents_on: dict, templates
    ):
        await _apply(client, auth_headers, templates["oliva"])
        t = await _menu_type(client, auth_headers)
        sid = await _block(contents_on["id"], "story", "SUB_HERO", None)
        view = await client.get(f"{SECTIONS}/{sid}/data-source", headers=auth_headers)
        assert view.json()["data"]["supported"] is False
        resp = await _put(client, auth_headers, sid, _menu_source(t["id"]))
        assert resp.status_code == 400

    async def test_hospital_service_cards(
        self, client: AsyncClient, auth_headers: dict, contents_on: dict, templates
    ):
        await _apply(client, auth_headers, templates["hospital"])
        t = await _menu_type(client, auth_headers)
        sid = await _block(contents_on["id"], "home", "SERVICES", None)
        data = {
            "mode": "content",
            "source": {"kind": "content_type", "id": t["id"]},
            "sort": "title",
            "limit": 8,
            "mapping": {"title": "title", "eyebrow": "field:name_it"},
        }
        assert (await _put(client, auth_headers, sid, data)).status_code == 200
        cards = json.loads(_setting((await _public(contents_on["id"]))[sid], "cards"))
        assert [(c["title"], c["eyebrow"]) for c in cards] == [
            ("1 부라타", "Burrata"),
            ("2 라구 파스타", "Ragù"),
        ]

    async def test_detach_copies_into_list(
        self, client: AsyncClient, auth_headers: dict, contents_on: dict, templates
    ):
        await _apply(client, auth_headers, templates["oliva"])
        t = await _menu_type(client, auth_headers)
        sid = await _block(contents_on["id"], "home", "CONTENT_BLOCK", "menu-showcase")
        await _put(client, auth_headers, sid, _menu_source(t["id"]))
        resp = await client.post(
            f"{SECTIONS}/{sid}/data-source/detach", headers=auth_headers
        )
        assert resp.status_code == 200, resp.text
        assert resp.json()["data"]["data_source"]["mode"] == "manual"
        rows = await _rows(
            "SELECT field_value FROM section_settings"
            " WHERE section_id = :s AND field_key = 'dishes'",
            {"s": sid},
        )
        assert [d["name"] for d in json.loads(rows[0]["field_value"])] == [
            "1 부라타",
            "2 라구 파스타",
        ]


class TestTemplateSwitch:
    async def test_connection_survives_switch_back(
        self, client: AsyncClient, auth_headers: dict, contents_on: dict, templates
    ):
        await _apply(client, auth_headers, templates["oliva"])
        t = await _menu_type(client, auth_headers)
        sid = await _block(contents_on["id"], "home", "CONTENT_BLOCK", "menu-showcase")
        await _put(client, auth_headers, sid, _menu_source(t["id"]))
        await _apply(client, auth_headers, templates["hospital"])
        assert sid not in await _public(contents_on["id"])  # 보관
        await _apply(client, auth_headers, templates["oliva"])
        dishes = json.loads(_setting((await _public(contents_on["id"]))[sid], "dishes"))
        assert [d["name"] for d in dishes] == ["1 부라타", "2 라구 파스타"]

    async def test_other_template_section_keeps_manual_values(
        self, client: AsyncClient, auth_headers: dict, contents_on: dict, templates
    ):
        """지금 템플릿이 그 블록을 연결 블록으로 모르면 연결은 남기고 직접 입력 값."""
        await _apply(client, auth_headers, templates["oliva"])
        t = await _menu_type(client, auth_headers)
        sid = await _block(contents_on["id"], "home", "CONTENT_BLOCK", "menu-showcase")
        await _put(client, auth_headers, sid, _menu_source(t["id"]))
        before = json.loads(
            (
                await _rows(
                    "SELECT field_value FROM section_settings"
                    " WHERE section_id = :s AND field_key = 'dishes'",
                    {"s": sid},
                )
            )[0]["field_value"]
        )
        # dyna 로 바꾼 뒤에도 남아 있는 것처럼 — 보관을 풀어 지금 섹션에 둔다
        await _apply(client, auth_headers, templates["hospital"])
        await _sql(
            "UPDATE sections SET deleted_at = NULL, archived = false WHERE id = :s",
            {"s": sid},
        )
        section = (await _public(contents_on["id"]))[sid]
        assert json.loads(_setting(section, "dishes") or "[]") == before


class TestPageCheck:
    async def test_publish_check_reports_missing_required(
        self, client: AsyncClient, auth_headers: dict, contents_on: dict, templates
    ):
        await _apply(client, auth_headers, templates["oliva"])
        t = await _menu_type(client, auth_headers)
        sid = await _block(contents_on["id"], "home", "CONTENT_BLOCK", "menu-showcase")
        await _put(client, auth_headers, sid, _menu_source(t["id"]))
        broken = _menu_source(t["id"])
        del broken["mapping"]["name"]
        await _sql(
            "UPDATE sections SET data_source = CAST(:d AS jsonb) WHERE id = :s",
            {"d": json.dumps(broken), "s": sid},
        )
        view = await client.get(f"{SECTIONS}/{sid}/data-source", headers=auth_headers)
        problems = view.json()["data"]["problems"]
        assert any(
            p["level"] == "error" and p["field"] == "mapping.name" for p in problems
        )


async def _clear_list_cache(tenant_id: str) -> None:
    from app.api.v1.endpoints.sections import _cache_key
    from app.core.redis import get_redis

    await (await get_redis()).delete(_cache_key(uuid.UUID(tenant_id)))


class TestBoundKeys:
    """연결로 채우는 칸 — 관리자 폼 · 편집 모드 잠금 (T-310)"""

    async def test_admin_list_and_public_mark_bound_list(
        self, client: AsyncClient, auth_headers: dict, contents_on: dict, templates
    ):
        await _apply(client, auth_headers, templates["oliva"])
        t = await _menu_type(client, auth_headers)
        sid = await _block(contents_on["id"], "home", "CONTENT_BLOCK", "menu-showcase")
        listed = (await client.get(SECTIONS, headers=auth_headers)).json()["data"]
        assert next(s for s in listed if s["id"] == sid)["bound_keys"] == []

        await _put(client, auth_headers, sid, _menu_source(t["id"]))
        await _clear_list_cache(contents_on["id"])  # 실제로는 저장 뒤 purge_site
        listed = (await client.get(SECTIONS, headers=auth_headers)).json()["data"]
        assert next(s for s in listed if s["id"] == sid)["bound_keys"] == ["dishes"]
        one = await client.get(f"{SECTIONS}/{sid}", headers=auth_headers)
        assert one.json()["data"]["bound_keys"] == ["dishes"]
        public = await _public(contents_on["id"])
        assert public[sid].bound_keys == ["dishes"]
        others = [s for k, s in public.items() if k != sid]
        assert all(s.bound_keys == [] for s in others)

    async def test_manual_mode_unlocks(
        self, client: AsyncClient, auth_headers: dict, contents_on: dict, templates
    ):
        await _apply(client, auth_headers, templates["oliva"])
        t = await _menu_type(client, auth_headers)
        sid = await _block(contents_on["id"], "home", "CONTENT_BLOCK", "menu-showcase")
        await _put(client, auth_headers, sid, _menu_source(t["id"]))
        await _put(client, auth_headers, sid, _menu_source(t["id"], mode="manual"))
        await _clear_list_cache(contents_on["id"])
        listed = (await client.get(SECTIONS, headers=auth_headers)).json()["data"]
        assert next(s for s in listed if s["id"] == sid)["bound_keys"] == []


class TestBoundItem:
    """T-378d — 스튜디오에서 연결된 메뉴 칸을 누르면 그 항목이 어느 콘텐츠인지."""

    async def test_item_points_to_content_and_fields(
        self, client: AsyncClient, auth_headers: dict, contents_on: dict, templates
    ):
        await _apply(client, auth_headers, templates["oliva"])
        t = await _menu_type(client, auth_headers)
        sid = await _block(contents_on["id"], "home", "CONTENT_BLOCK", "menu-showcase")
        await _put(client, auth_headers, sid, _menu_source(t["id"]))
        resp = await client.get(
            f"{SECTIONS}/{sid}/data-source/items/1", headers=auth_headers
        )
        assert resp.status_code == 200, resp.text
        item = resp.json()["data"]
        assert item["source_kind"] == "content_type"
        assert item["source_name"] == "메뉴"
        assert item["title"] == "2 라구 파스타"
        assert item["status"] == "PUBLISHED"
        assert item["editable"] is True
        fields = {f["slot"]: f for f in item["fields"]}
        assert fields["name"]["field"] == "title"
        assert fields["name"]["editable"] is True
        assert fields["price"] == {
            "slot": "price",
            "label": "가격",
            "field": "field:price",
            "kind": "text",
            "value": "29,000",
            "editable": True,
        }
        # 사진은 콘텐츠 화면에서
        assert fields["image_url"]["editable"] is False

        # 고친 값이 홈페이지 블록에 그대로
        patched = await client.patch(
            f"/api/v1/contents/items/{item['item_id']}",
            headers=auth_headers,
            json={"data": {"price": "31,000"}},
        )
        assert patched.status_code == 200, patched.text
        dishes = json.loads(
            _setting((await _public(contents_on["id"]))[sid], "dishes") or "[]"
        )
        assert dishes[1]["price"] == "31,000"

    async def test_missing_index_is_404(
        self, client: AsyncClient, auth_headers: dict, contents_on: dict, templates
    ):
        await _apply(client, auth_headers, templates["oliva"])
        t = await _menu_type(client, auth_headers)
        sid = await _block(contents_on["id"], "home", "CONTENT_BLOCK", "menu-showcase")
        await _put(client, auth_headers, sid, _menu_source(t["id"]))
        resp = await client.get(
            f"{SECTIONS}/{sid}/data-source/items/5", headers=auth_headers
        )
        assert resp.status_code == 404

    async def test_not_connected_is_400(
        self, client: AsyncClient, auth_headers: dict, contents_on: dict, templates
    ):
        await _apply(client, auth_headers, templates["oliva"])
        sid = await _block(contents_on["id"], "home", "CONTENT_BLOCK", "menu-showcase")
        resp = await client.get(
            f"{SECTIONS}/{sid}/data-source/items/0", headers=auth_headers
        )
        assert resp.status_code == 400
        assert resp.json()["error"]["message"] == data_binding.MSG_NOT_CONNECTED

    async def test_needs_login_and_own_tenant(
        self,
        client: AsyncClient,
        auth_headers: dict,
        other_tenant_headers: dict,
        contents_on: dict,
        templates,
    ):
        await _apply(client, auth_headers, templates["oliva"])
        sid = await _block(contents_on["id"], "home", "CONTENT_BLOCK", "menu-showcase")
        url = f"{SECTIONS}/{sid}/data-source/items/0"
        assert (await client.get(url)).status_code == 401
        other = await client.get(url, headers=other_tenant_headers)
        assert other.status_code == 404

    async def test_card_shape_keeps_order_but_grouped_block_is_400(self):
        # 다이나 카드는 한 항목 = 한 카드, 연혁은 연도로 묶어 항목 순서가 없다
        assert data_binding.card_shape in data_binding.ORDERED_SHAPES
        assert data_binding.history_shape not in data_binding.ORDERED_SHAPES
        assert data_binding.reference_shape not in data_binding.ORDERED_SHAPES
