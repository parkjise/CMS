"""섹션 추가 · 삭제 + 요금제 섹션 수 한도.

기획서 AD-02 · 3.2 · 오픈 이슈 #6, T-037-A.
"""

import json
import uuid

import pytest
from httpx import AsyncClient
from sqlalchemy import text

from app.core.security import create_access_token
from tests.conftest import _TestSession  # type: ignore
from tests.test_content_types import _disable, _enable, _switch_off

_URL = "/api/v1/sections"


async def _sql(sql: str, params: dict | None = None) -> None:
    async with _TestSession() as session:
        await session.execute(
            text("SELECT set_config('app.is_super_admin', 'true', true)")
        )
        await session.execute(text(sql), params or {})
        await session.commit()


async def _rows(sql: str, params: dict) -> list[tuple]:
    async with _TestSession() as session:
        await session.execute(
            text("SELECT set_config('app.is_super_admin', 'true', true)")
        )
        return [tuple(r) for r in (await session.execute(text(sql), params)).all()]


async def _set_plan(tenant_id: str, plan: str) -> None:
    await _sql(
        "UPDATE tenants SET plan_type = :p WHERE id = :t", {"p": plan, "t": tenant_id}
    )


async def _add_sections(tenant_id: str, count: int, start: int = 0) -> None:
    for i in range(count):
        await _sql(
            "INSERT INTO sections (id, tenant_id, section_type, label, display_order,"
            " is_active, page_key, created_at, updated_at) VALUES (:id, :t, 'INTRO',"
            " :label, :o, true, 'home', now(), now())",
            {
                "id": str(uuid.uuid4()),
                "t": tenant_id,
                "label": f"소개 {i}",
                "o": start + i,
            },
        )


@pytest.fixture
async def code_template(test_tenant: dict):
    """테넌트에 코드형 템플릿 적용 상태"""
    template_id = str(uuid.uuid4())
    await _sql(
        "INSERT INTO templates (id, template_type, name, css_variables,"
        " section_layouts, is_active, min_plan, renderer, created_at, updated_at)"
        " VALUES (:id, 'HOSPITAL', '코드형', CAST(:css AS jsonb),"
        " CAST(:layouts AS jsonb), true, 'BASIC', 'code', now(), now())",
        {
            "id": template_id,
            "css": json.dumps({}),
            "layouts": json.dumps(["HERO_SLIDER"]),
        },
    )
    await _sql(
        "INSERT INTO tenant_template_overrides (id, tenant_id, template_id,"
        " css_overrides, applied_at, created_at, updated_at)"
        " VALUES (:id, :t, :tpl, '{}'::jsonb, now(), now(), now())",
        {"id": str(uuid.uuid4()), "t": test_tenant["id"], "tpl": template_id},
    )
    yield template_id
    await _sql(
        "DELETE FROM tenant_template_overrides WHERE template_id = :t",
        {"t": template_id},
    )
    await _sql("DELETE FROM templates WHERE id = :t", {"t": template_id})


@pytest.fixture
async def other_tenant_headers():
    """다른 사업체 관리자 토큰 (STANDARD)"""
    tenant_id = str(uuid.uuid4())
    await _sql(
        "INSERT INTO tenants (id, name, slug, plan_type, is_active, created_at,"
        " updated_at) VALUES (:id, '다른 곳', :slug, 'STANDARD', true, now(), now())",
        {"id": tenant_id, "slug": f"other-{tenant_id[:8]}"},
    )
    user_id = uuid.uuid4()
    await _sql(
        "INSERT INTO users (id, tenant_id, email, password_hash, role, is_active,"
        " created_at, updated_at) VALUES (:id, :t, :email, 'x', 'TENANT_ADMIN', true,"
        " now(), now())",
        {"id": str(user_id), "t": tenant_id, "email": f"a@{tenant_id[:8]}.com"},
    )
    token = create_access_token(
        user_id=user_id, tenant_id=uuid.UUID(tenant_id), role="TENANT_ADMIN"
    )
    yield {"Authorization": f"Bearer {token}"}
    await _sql("DELETE FROM users WHERE tenant_id = :id", {"id": tenant_id})
    await _sql("DELETE FROM tenants WHERE id = :id", {"id": tenant_id})


# 코드형 모든 페이지에 넣을 수 있는 기본 블록 (T-378c)
_BASIC = [
    ("CONTENT_BLOCK", "common-button"),
    ("CONTENT_BLOCK", "common-divider"),
    ("CONTENT_BLOCK", "common-image"),
    # 빈 섹션 (T-384b)
    ("CONTENT_BLOCK", "common-spacer"),
]


async def _list(client: AsyncClient, headers: dict) -> list[dict]:
    resp = await client.get(_URL, headers=headers)
    return resp.json()["data"]


class TestLimits:
    async def test_requires_auth(self, client: AsyncClient):
        assert (await client.get(f"{_URL}/limits")).status_code == 401

    @pytest.mark.parametrize("plan", ["FREE", "BASIC"])
    async def test_fixed_plans(
        self, client: AsyncClient, auth_headers: dict, test_tenant: dict, plan: str
    ):
        await _set_plan(test_tenant["id"], plan)
        data = (await client.get(f"{_URL}/limits", headers=auth_headers)).json()["data"]
        assert data["can_add"] is False
        assert data["can_delete"] is False
        assert "STANDARD" in data["reason"]
        assert data["addable_types"] == []

    async def test_standard_limit_10(
        self, client: AsyncClient, auth_headers: dict, test_tenant: dict
    ):
        await _set_plan(test_tenant["id"], "STANDARD")
        await _add_sections(test_tenant["id"], 3)
        data = (await client.get(f"{_URL}/limits", headers=auth_headers)).json()["data"]
        assert data == {
            **data,
            "plan_type": "STANDARD",
            "count": 3,
            "limit": 10,
            "can_add": True,
            "can_delete": True,
            "reason": None,
        }
        types = {t["section_type"] for t in data["addable_types"]}
        assert types == {
            "HERO_BANNER",
            "INTRO",
            "SERVICES",
            "GALLERY",
            "CONTACT",
            "MAP",
            "BOARD_LATEST",
            # STANDARD 는 콘텐츠 관리가 기본 켜짐 (T-366)
            "CONTENT_LIST",
            # 새 위젯 (T-273)
            "TEXT",
            "CARD_GRID",
            "CTA",
            "FAQ",
        }

    async def test_premium_unlimited(
        self, client: AsyncClient, auth_headers: dict, test_tenant: dict
    ):
        await _set_plan(test_tenant["id"], "PREMIUM")
        await _add_sections(test_tenant["id"], 12)
        data = (await client.get(f"{_URL}/limits", headers=auth_headers)).json()["data"]
        assert data["limit"] is None
        assert data["can_add"] is True

    async def test_code_template_page_adds_linked_sections_only(
        self,
        client: AsyncClient,
        auth_headers: dict,
        test_tenant: dict,
        code_template: str,
    ):
        """코드형 기본 페이지 — 정해진 구성 그대로, 기본 블록(T-378c) · 연결 섹션만
        더하고 지운다 (T-262)"""
        await _set_plan(test_tenant["id"], "PREMIUM")
        await _switch_off(test_tenant["id"])
        data = (await client.get(f"{_URL}/limits", headers=auth_headers)).json()["data"]
        assert data["can_add"] is True
        assert data["can_delete"] is True
        # 기본 블록 셋 + 콘텐츠 관리 스위치가 꺼져 있으면 게시판 연결만
        assert [
            (t["section_type"], t["variant"]) for t in data["addable_types"]
        ] == _BASIC + [("BOARD_LATEST", None)]
        assert [t["label"] for t in data["addable_types"][:4]] == [
            "버튼",
            "구분선",
            "이미지",
            "빈 섹션",
        ]
        assert data["deletable_types"] == [
            "CONTENT_BLOCK",
            "BOARD_LATEST",
            "CONTENT_LIST",
        ]
        await _enable(test_tenant["id"])
        try:
            data = (await client.get(f"{_URL}/limits", headers=auth_headers)).json()[
                "data"
            ]
            assert [t["section_type"] for t in data["addable_types"]][4:] == [
                "BOARD_LATEST",
                "CONTENT_LIST",
            ]
        finally:
            await _disable(test_tenant["id"])

    async def test_code_template_fixed_plan(
        self,
        client: AsyncClient,
        auth_headers: dict,
        test_tenant: dict,
        code_template: str,
    ):
        await _set_plan(test_tenant["id"], "BASIC")
        data = (await client.get(f"{_URL}/limits", headers=auth_headers)).json()["data"]
        assert data["can_add"] is False
        assert data["can_delete"] is False
        assert "STANDARD" in data["reason"]

    async def test_theme_template_deletes_any_type(
        self, client: AsyncClient, auth_headers: dict, test_tenant: dict
    ):
        await _set_plan(test_tenant["id"], "STANDARD")
        data = (await client.get(f"{_URL}/limits", headers=auth_headers)).json()["data"]
        assert data["deletable_types"] is None


class TestCreate:
    async def test_requires_auth(self, client: AsyncClient):
        resp = await client.post(_URL, json={"section_type": "INTRO"})
        assert resp.status_code == 401

    async def test_adds_at_end_with_starter_content(
        self, client: AsyncClient, auth_headers: dict, test_tenant: dict
    ):
        await _set_plan(test_tenant["id"], "STANDARD")
        await _add_sections(test_tenant["id"], 2)
        resp = await client.post(
            _URL, headers=auth_headers, json={"section_type": "HERO_BANNER"}
        )
        assert resp.status_code == 201
        section = resp.json()["data"]
        assert section["label"] == "메인 배너"
        assert section["display_order"] == 2
        assert section["page_key"] == "home"
        settings = {s["field_key"]: s for s in section["settings"]}
        assert settings["main_title"]["is_sample"] is True
        assert settings["main_title"]["field_value"]

        ids = [s["id"] for s in await _list(client, auth_headers)]
        assert ids[-1] == section["id"]

    async def test_custom_label(
        self, client: AsyncClient, auth_headers: dict, test_tenant: dict
    ):
        await _set_plan(test_tenant["id"], "STANDARD")
        resp = await client.post(
            _URL,
            headers=auth_headers,
            json={"section_type": "GALLERY", "label": "  두 번째 갤러리 "},
        )
        assert resp.json()["data"]["label"] == "두 번째 갤러리"

    async def test_unknown_type_400(
        self, client: AsyncClient, auth_headers: dict, test_tenant: dict
    ):
        await _set_plan(test_tenant["id"], "STANDARD")
        resp = await client.post(
            _URL, headers=auth_headers, json={"section_type": "HERO_SLIDER"}
        )
        assert resp.status_code == 400
        assert resp.json()["error"]["code"] == "VALIDATION_ERROR"

    async def test_basic_plan_limit_422(
        self, client: AsyncClient, auth_headers: dict, test_tenant: dict
    ):
        await _set_plan(test_tenant["id"], "BASIC")
        resp = await client.post(
            _URL, headers=auth_headers, json={"section_type": "INTRO"}
        )
        assert resp.status_code == 422
        assert resp.json()["error"]["code"] == "PLAN_LIMIT_EXCEEDED"
        assert await _list(client, auth_headers) == []

    async def test_standard_11th_section_422(
        self, client: AsyncClient, auth_headers: dict, test_tenant: dict
    ):
        await _set_plan(test_tenant["id"], "STANDARD")
        await _add_sections(test_tenant["id"], 9)
        ok = await client.post(_URL, headers=auth_headers, json={"section_type": "MAP"})
        assert ok.status_code == 201
        over = await client.post(
            _URL, headers=auth_headers, json={"section_type": "MAP"}
        )
        assert over.status_code == 422
        assert over.json()["error"]["code"] == "PLAN_LIMIT_EXCEEDED"
        assert "10개" in over.json()["error"]["message"]

    async def test_code_template_422(
        self,
        client: AsyncClient,
        auth_headers: dict,
        test_tenant: dict,
        code_template: str,
    ):
        """코드형 기본 페이지에 템플릿 섹션은 더할 수 없다 — 연결 섹션만 (T-262)"""
        await _set_plan(test_tenant["id"], "PREMIUM")
        # 콘텐츠 관리를 끈 사업체 — 콘텐츠 연결도 막힌다
        await _switch_off(test_tenant["id"])
        resp = await client.post(
            _URL, headers=auth_headers, json={"section_type": "INTRO"}
        )
        assert resp.status_code == 400
        resp = await client.post(
            _URL, headers=auth_headers, json={"section_type": "CONTENT_LIST"}
        )
        assert resp.status_code == 400

    async def test_code_template_linked_section_add_and_delete(
        self,
        client: AsyncClient,
        auth_headers: dict,
        test_tenant: dict,
        test_section: dict,
        code_template: str,
    ):
        """연결 섹션은 맨 뒤에 붙고 지울 수 있다 · 템플릿이 그리지 않는 종류는 못 지운다"""
        await _set_plan(test_tenant["id"], "PREMIUM")
        resp = await client.post(
            _URL, headers=auth_headers, json={"section_type": "BOARD_LATEST"}
        )
        assert resp.status_code == 201, resp.text
        added = resp.json()["data"]["id"]
        sections = await _list(client, auth_headers)
        assert sections[-1]["id"] == added
        assert sections[-1]["section_type"] == "BOARD_LATEST"
        # 테마형 시작 문구 그대로 (코드형 샘플 값이 없는 종류)
        values = {s["field_key"]: s["field_value"] for s in sections[-1]["settings"]}
        assert values.get("section_title") == "최신 글"

        blocked = await client.delete(
            f"{_URL}/{test_section['id']}", headers=auth_headers
        )
        assert blocked.status_code == 422
        assert "지울 수 없" in blocked.json()["error"]["message"]
        ok = await client.delete(f"{_URL}/{added}", headers=auth_headers)
        assert ok.status_code == 200, ok.text

    async def test_code_template_basic_blocks(
        self,
        client: AsyncClient,
        auth_headers: dict,
        test_tenant: dict,
        code_template: str,
    ):
        """기본 블록(T-378c) — 처음 값으로 맨 뒤에, 공통 블록이라 지울 수 있다"""
        await _set_plan(test_tenant["id"], "PREMIUM")
        # 실제 템플릿 코드 — 공통 블록 표시(COMMON)는 코드가 있을 때 붙는다
        await _sql(
            "UPDATE templates SET code = 'TPL_DYNA' WHERE id = :t", {"t": code_template}
        )
        added: dict[str, str] = {}
        for _, variant in _BASIC:
            resp = await client.post(
                _URL,
                headers=auth_headers,
                json={"section_type": "CONTENT_BLOCK", "variant": variant},
            )
            assert resp.status_code == 201, resp.text
            added[variant] = resp.json()["data"]["id"]
        sections = {s["id"]: s for s in await _list(client, auth_headers)}

        def values(variant: str) -> dict:
            return {
                x["field_key"]: x["field_value"]
                for x in sections[added[variant]]["settings"]
            }

        assert values("common-button") == {
            "layout": "common-button",
            "button_label": "자세히 보기",
            "button_url": "/",
            "button_size": "md",
            "button_width": "auto",
            "button_shape": "fill",
        }
        assert values("common-divider") == {
            "layout": "common-divider",
            "divider_weight": "thin",
            "divider_length": "full",
        }
        image = values("common-image")
        assert image["photo_ratio"] == "4:3"
        assert image["photo_width"] == "full"
        assert image["image_url"] == ""
        assert sections[added["common-image"]]["label"] == "이미지"
        # 공통 블록 — 템플릿을 바꿔도 남는다 (T-359)
        rows = await _rows(
            "SELECT template_code FROM sections WHERE id = :i",
            {"i": added["common-image"]},
        )
        assert rows == [("COMMON",)]
        for section_id in added.values():
            resp = await client.delete(f"{_URL}/{section_id}", headers=auth_headers)
            assert resp.status_code == 200, resp.text

    async def test_other_page_sections_not_counted(
        self, client: AsyncClient, auth_headers: dict, test_tenant: dict
    ):
        await _set_plan(test_tenant["id"], "STANDARD")
        await _add_sections(test_tenant["id"], 9)
        await _sql(
            "INSERT INTO sections (id, tenant_id, section_type, label, display_order,"
            " is_active, page_key, created_at, updated_at) VALUES (:id, :t, 'INTRO',"
            " '소개', 0, true, 'about', now(), now())",
            {"id": str(uuid.uuid4()), "t": test_tenant["id"]},
        )
        resp = await client.post(
            _URL, headers=auth_headers, json={"section_type": "INTRO"}
        )
        assert resp.status_code == 201


class TestDelete:
    async def test_requires_auth(self, client: AsyncClient, test_section: dict):
        resp = await client.delete(f"{_URL}/{test_section['id']}")
        assert resp.status_code == 401

    async def test_soft_delete_and_reorder(
        self, client: AsyncClient, auth_headers: dict, test_tenant: dict
    ):
        await _set_plan(test_tenant["id"], "STANDARD")
        await _add_sections(test_tenant["id"], 3)
        before = await _list(client, auth_headers)

        resp = await client.delete(f"{_URL}/{before[0]['id']}", headers=auth_headers)
        assert resp.status_code == 200

        after = await _list(client, auth_headers)
        assert [s["id"] for s in after] == [s["id"] for s in before[1:]]
        assert [s["display_order"] for s in after] == [0, 1]
        # 실제로 지우지 않는다 (소프트 삭제)
        async with _TestSession() as session:
            await session.execute(
                text("SELECT set_config('app.is_super_admin', 'true', true)")
            )
            row = await session.execute(
                text("SELECT deleted_at FROM sections WHERE id = :id"),
                {"id": before[0]["id"]},
            )
            assert row.scalar_one() is not None
        detail = await client.get(f"{_URL}/{before[0]['id']}", headers=auth_headers)
        assert detail.status_code == 404

    async def test_delete_frees_a_slot(
        self, client: AsyncClient, auth_headers: dict, test_tenant: dict
    ):
        await _set_plan(test_tenant["id"], "STANDARD")
        await _add_sections(test_tenant["id"], 10)
        sections = await _list(client, auth_headers)
        blocked = await client.post(
            _URL, headers=auth_headers, json={"section_type": "MAP"}
        )
        assert blocked.status_code == 422
        await client.delete(f"{_URL}/{sections[0]['id']}", headers=auth_headers)
        ok = await client.post(_URL, headers=auth_headers, json={"section_type": "MAP"})
        assert ok.status_code == 201

    async def test_basic_plan_422(
        self,
        client: AsyncClient,
        auth_headers: dict,
        test_section: dict,
        test_tenant: dict,
    ):
        await _set_plan(test_tenant["id"], "BASIC")
        resp = await client.delete(f"{_URL}/{test_section['id']}", headers=auth_headers)
        assert resp.status_code == 422
        assert resp.json()["error"]["code"] == "PLAN_LIMIT_EXCEEDED"

    async def test_not_found_404(
        self, client: AsyncClient, auth_headers: dict, test_tenant: dict
    ):
        await _set_plan(test_tenant["id"], "STANDARD")
        resp = await client.delete(f"{_URL}/{uuid.uuid4()}", headers=auth_headers)
        assert resp.status_code == 404

    async def test_other_tenant_cannot_delete(
        self,
        client: AsyncClient,
        auth_headers: dict,
        other_tenant_headers: dict,
        test_section: dict,
    ):
        """RLS 격리 — 다른 사업체 섹션은 없는 것처럼 404, 원래 섹션은 그대로"""
        resp = await client.delete(
            f"{_URL}/{test_section['id']}", headers=other_tenant_headers
        )
        assert resp.status_code == 404
        still = await client.get(f"{_URL}/{test_section['id']}", headers=auth_headers)
        assert still.status_code == 200
