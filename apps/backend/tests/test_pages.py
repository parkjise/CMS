"""페이지 관리 (T-237, 페이지 관리 기획서 PM-01 · PM-02 · PART C)."""

import json
import uuid

import pytest
from httpx import AsyncClient
from sqlalchemy import text

from app.core.security import create_access_token
from app.services import feature as feature_service
from app.services import page as page_service
from app.services import section_manage
from tests.conftest import (
    _TestSession,  # type: ignore
    publish_all,
)
from tests.test_rls import tenant_b, tenant_b_headers  # noqa: F401 (픽스처)
from tests.test_tenant_viewer import viewer_headers  # noqa: F401 (픽스처)

_URL = "/api/v1/pages"
_CODE = "TPL_TEST_PAGES"
_TEMPLATE_PAGES = [
    {"key": "home", "title": "홈"},
    {"key": "about", "title": "회사소개"},
    {"key": "about-history", "title": "연혁", "parent": "about"},
]


async def _sql(sql: str, params: dict | None = None) -> list:
    async with _TestSession() as session:
        await session.execute(
            text("SELECT set_config('app.is_super_admin', 'true', true)")
        )
        result = await session.execute(text(sql), params or {})
        rows = result.all() if result.returns_rows else []
        await session.commit()
        return rows


async def _enable(tenant_id: str) -> None:
    await _sql(
        "INSERT INTO tenant_features (id, tenant_id, feature_id, is_enabled,"
        " enabled_at, created_at, updated_at) SELECT gen_random_uuid(), :t, id,"
        " true, now(), now(), now() FROM features WHERE key = 'CUSTOM_PAGES'"
        " ON CONFLICT ON CONSTRAINT uq_tenant_features_pair DO NOTHING",
        {"t": tenant_id},
    )
    await feature_service.invalidate_cache(tenant_id)


async def _add_section(tenant_id: str, page_key: str, label: str = "본문") -> str:
    sid = str(uuid.uuid4())
    await _sql(
        "INSERT INTO sections (id, tenant_id, section_type, label, display_order,"
        " is_active, page_key, created_at, updated_at)"
        " VALUES (:id, :t, 'INTRO', :l, 1, true, :p, now(), now())",
        {"id": sid, "t": tenant_id, "l": label, "p": page_key},
    )
    await _sql(
        "INSERT INTO section_settings (id, tenant_id, section_id, field_key,"
        " field_value, value_type, is_sample, created_at, updated_at)"
        " VALUES (gen_random_uuid(), :t, :s, 'main_title', '안녕하세요', 'STRING',"
        " false, now(), now())",
        {"t": tenant_id, "s": sid},
    )
    return sid


@pytest.fixture
async def pages_on(test_tenant: dict):
    """스위치 켜짐 + STANDARD (페이지 10개)"""
    await _sql(
        "UPDATE tenants SET plan_type = 'STANDARD' WHERE id = :t",
        {"t": test_tenant["id"]},
    )
    await _enable(test_tenant["id"])
    yield test_tenant
    for table in ("tenant_features", "site_settings"):
        await _sql(
            f"DELETE FROM {table} WHERE tenant_id = :t",  # noqa: S608
            {"t": test_tenant["id"]},
        )
    await feature_service.invalidate_cache(test_tenant["id"])


@pytest.fixture
async def code_template(test_tenant: dict, monkeypatch):
    template_id = str(uuid.uuid4())
    await _sql(
        "INSERT INTO templates (id, template_type, name, css_variables,"
        " section_layouts, is_active, min_plan, renderer, code, created_at, updated_at)"
        " VALUES (:id, 'HOSPITAL', '페이지 테스트', '{}'::jsonb, '[]'::jsonb, true,"
        " 'BASIC', 'code', :code, now(), now())",
        {"id": template_id, "code": f"{_CODE}_{template_id[:8]}"},
    )
    await _sql(
        "INSERT INTO tenant_template_overrides (id, tenant_id, template_id,"
        " css_overrides, applied_at, created_at, updated_at)"
        " VALUES (:id, :t, :tpl, '{}'::jsonb, now(), now(), now())",
        {"id": str(uuid.uuid4()), "t": test_tenant["id"], "tpl": template_id},
    )
    monkeypatch.setattr(
        page_service,
        "template_pages",
        lambda code: _TEMPLATE_PAGES if code.startswith(_CODE) else [],
    )
    yield template_id
    await _sql(
        "DELETE FROM tenant_template_overrides WHERE template_id = :t",
        {"t": template_id},
    )
    await _sql("DELETE FROM templates WHERE id = :t", {"t": template_id})


async def _create(client: AsyncClient, headers: dict, key: str, **kw):
    return await client.post(
        _URL,
        headers=headers,
        json={"title": kw.pop("title", key[:30]), "page_key": key, **kw},
    )


async def _list(client: AsyncClient, headers: dict) -> dict:
    resp = await client.get(_URL, headers=headers)
    assert resp.status_code == 200, resp.text
    return resp.json()["data"]


def _error(resp) -> dict:
    return resp.json()["error"]


class TestAccess:
    async def test_requires_auth(self, client: AsyncClient):
        assert (await client.get(_URL)).status_code == 401

    async def test_switch_off_lists_home_only_and_blocks_writes(
        self, client: AsyncClient, auth_headers: dict, test_tenant: dict
    ):
        data = await _list(client, auth_headers)
        assert data["enabled"] is False
        assert [p["page_key"] for p in data["pages"]] == ["home"]
        assert data["pages"][0]["origin"] == "TEMPLATE"
        assert data["limits"]["limit"] == 0
        resp = await _create(client, auth_headers, "event")
        assert resp.status_code == 403
        resp = await client.get(f"{_URL}/check-key?key=event", headers=auth_headers)
        assert resp.status_code == 403

    async def test_free_plan_is_422(
        self, client: AsyncClient, auth_headers: dict, test_tenant: dict
    ):
        await _enable(test_tenant["id"])
        resp = await _create(client, auth_headers, "event")
        assert resp.status_code == 422
        assert _error(resp)["code"] == "PLAN_LIMIT_EXCEEDED"
        assert "STANDARD" in _error(resp)["message"]
        await _sql(
            "DELETE FROM tenant_features WHERE tenant_id = :t", {"t": test_tenant["id"]}
        )
        await feature_service.invalidate_cache(test_tenant["id"])

    async def test_viewer_cannot_write(
        self, client: AsyncClient, test_user: dict, pages_on: dict
    ):
        await _sql(
            "UPDATE users SET role = 'TENANT_VIEWER' WHERE id = :i",
            {"i": test_user["id"]},
        )
        token = create_access_token(
            user_id=uuid.UUID(test_user["id"]),
            tenant_id=uuid.UUID(pages_on["id"]),
            role="TENANT_VIEWER",
        )
        headers = {"Authorization": f"Bearer {token}"}
        assert (await client.get(_URL, headers=headers)).status_code == 200
        assert (await _create(client, headers, "event")).status_code == 403

    async def test_other_tenant_page_is_404(
        self,
        client: AsyncClient,
        auth_headers: dict,
        pages_on: dict,
        tenant_b_headers: dict,  # noqa: F811
        tenant_b: dict,  # noqa: F811
    ):
        page = (await _create(client, auth_headers, "event")).json()["data"]
        await _enable(tenant_b["tenant_id"])
        resp = await client.patch(
            f"{_URL}/{page['id']}", headers=tenant_b_headers, json={"title": "해킹"}
        )
        assert resp.status_code == 404
        resp = await client.delete(f"{_URL}/{page['id']}", headers=tenant_b_headers)
        assert resp.status_code == 404
        listed = await _list(client, tenant_b_headers)
        assert "event" not in [p["page_key"] for p in listed["pages"]]
        await _sql(
            "DELETE FROM tenant_features WHERE tenant_id = :t",
            {"t": tenant_b["tenant_id"]},
        )


class TestCreate:
    async def test_create_and_list(
        self, client: AsyncClient, auth_headers: dict, pages_on: dict
    ):
        resp = await _create(
            client,
            auth_headers,
            "event",
            title="  겨울 이벤트 ",
            is_public=False,
            seo_title="겨울 이벤트 | 하나치과",
        )
        assert resp.status_code == 201, resp.text
        page = resp.json()["data"]
        assert page["title"] == "겨울 이벤트"
        assert page["origin"] == "CUSTOM"
        assert page["is_public"] is False
        assert page["section_count"] == 0
        data = await _list(client, auth_headers)
        assert [p["page_key"] for p in data["pages"]] == ["home", "event"]
        assert data["limits"] == {
            "plan": "STANDARD",
            "limit": 10,
            "used": 1,
            "can_create": True,
            "reason": None,
        }

    @pytest.mark.parametrize(
        ("key", "status", "message"),
        [
            ("A", 400, "영문 소문자"),
            ("bad key", 400, "영문 소문자"),
            ("-event", 400, "영문 소문자"),
            ("x" * 41, 400, "영문 소문자"),
            ("home", 409, "홈 페이지"),
            ("login", 409, "다른 화면"),
            ("b", 400, "영문 소문자"),
            ("member", 409, "다른 화면"),
            ("notice", 409, "공지사항"),
            ("terms", 409, "이용약관"),
            ("privacy", 409, "개인정보처리방침"),
        ],
    )
    async def test_key_rules(
        self,
        client: AsyncClient,
        auth_headers: dict,
        pages_on: dict,
        key: str,
        status: int,
        message: str,
    ):
        resp = await _create(client, auth_headers, key)
        assert resp.status_code == status
        assert message in _error(resp)["message"]
        assert _error(resp)["field"] == "page_key"

    async def test_duplicate_and_trash_keys(
        self, client: AsyncClient, auth_headers: dict, pages_on: dict
    ):
        page = (await _create(client, auth_headers, "event")).json()["data"]
        resp = await _create(client, auth_headers, "event")
        assert resp.status_code == 409
        assert "이미 다른 페이지" in _error(resp)["message"]
        await client.delete(f"{_URL}/{page['id']}", headers=auth_headers)
        resp = await client.get(f"{_URL}/check-key?key=event", headers=auth_headers)
        assert resp.json()["data"] == {
            "available": False,
            "reason": page_service.MSG_KEY_TRASH,
        }
        resp = await client.get(f"{_URL}/check-key?key=sale", headers=auth_headers)
        assert resp.json()["data"] == {"available": True, "reason": None}

    async def test_code_template_pages_and_key_clash(
        self,
        client: AsyncClient,
        auth_headers: dict,
        pages_on: dict,
        code_template: str,
    ):
        data = await _list(client, auth_headers)
        assert [
            (p["page_key"], p["origin"], p["parent_key"]) for p in data["pages"]
        ] == [
            ("home", "TEMPLATE", None),
            ("about", "TEMPLATE", None),
            ("about-history", "TEMPLATE", "about"),
        ]
        resp = await _create(client, auth_headers, "about")
        assert resp.status_code == 409
        assert _error(resp)["message"] == page_service.MSG_KEY_TEMPLATE
        # 여러 단계 트리 (T-267) — 템플릿 (하위) 페이지 아래도, 주소는 상위 경로 + slug
        resp = await _create(client, auth_headers, "team", parent_key="about-history")
        assert resp.status_code == 201, resp.text
        assert resp.json()["data"]["page_key"] == "about-history/team"
        resp = await _create(client, auth_headers, "team", parent_key="about")
        assert resp.status_code == 201
        data = resp.json()["data"]
        assert (data["page_key"], data["parent_key"], data["slug"], data["depth"]) == (
            "about/team",
            "about",
            "team",
            1,
        )
        # 같은 상위 안에서만 slug 가 겹치면 안 된다
        resp = await _create(client, auth_headers, "team", parent_key="about")
        assert resp.status_code == 409

    async def test_template_switch_hides_then_revives_template_pages(
        self,
        client: AsyncClient,
        auth_headers: dict,
        pages_on: dict,
        code_template: str,
    ):
        data = await _list(client, auth_headers)
        about = next(p for p in data["pages"] if p["page_key"] == "about")
        await client.patch(
            f"{_URL}/{about['id']}", headers=auth_headers, json={"seo_title": "소개"}
        )
        await _sql(
            "DELETE FROM tenant_template_overrides WHERE tenant_id = :t",
            {"t": pages_on["id"]},
        )
        data = await _list(client, auth_headers)
        assert [p["page_key"] for p in data["pages"]] == ["home"]
        assert data["trash"] == []  # 템플릿 페이지는 휴지통에 안 보인다
        await _sql(
            "INSERT INTO tenant_template_overrides (id, tenant_id, template_id,"
            " css_overrides, applied_at, created_at, updated_at)"
            " VALUES (gen_random_uuid(), :t, :tpl, '{}'::jsonb, now(), now(), now())",
            {"t": pages_on["id"], "tpl": code_template},
        )
        data = await _list(client, auth_headers)
        about = next(p for p in data["pages"] if p["page_key"] == "about")
        assert about["seo_title"] == "소개"

    async def test_auto_named_template_pages_get_names(
        self,
        client: AsyncClient,
        auth_headers: dict,
        pages_on: dict,
        code_template: str,
    ):
        """이름 파일이 없던 때 주소로 만든 행은 템플릿 이름 · 상위로 (T-322)."""
        await _list(client, auth_headers)
        await _sql(
            "UPDATE pages SET title = page_key, parent_key = NULL"
            " WHERE tenant_id = :t AND page_key <> 'home'",
            {"t": pages_on["id"]},
        )
        # 고객이 이름을 바꾼 페이지는 그대로
        await _sql(
            "UPDATE pages SET title = '우리 소개' WHERE tenant_id = :t"
            " AND page_key = 'about'",
            {"t": pages_on["id"]},
        )
        data = await _list(client, auth_headers)
        assert [(p["page_key"], p["title"], p["parent_key"]) for p in data["pages"]][
            1:
        ] == [
            ("about", "우리 소개", None),
            ("about-history", "연혁", "about"),
        ]

    async def test_limit(
        self, client: AsyncClient, auth_headers: dict, pages_on: dict, monkeypatch
    ):
        monkeypatch.setitem(page_service.PAGE_LIMITS, "STANDARD", 1)
        assert (await _create(client, auth_headers, "event")).status_code == 201
        resp = await _create(client, auth_headers, "sale")
        assert resp.status_code == 422
        assert "1개까지" in _error(resp)["message"]


class TestUpdate:
    async def test_fields_and_clear(
        self, client: AsyncClient, auth_headers: dict, pages_on: dict
    ):
        page = (
            await _create(client, auth_headers, "event", seo_description="설명")
        ).json()["data"]
        resp = await client.patch(
            f"{_URL}/{page['id']}",
            headers=auth_headers,
            json={
                "title": "새 이름",
                "seo_description": "",
                "noindex": True,
                "show_in_menu": False,
            },
        )
        assert resp.status_code == 200
        data = resp.json()["data"]
        assert (data["title"], data["seo_description"], data["noindex"]) == (
            "새 이름",
            None,
            True,
        )
        assert data["show_in_menu"] is False

    async def test_rename_moves_sections_menu_and_redirects(
        self, client: AsyncClient, auth_headers: dict, pages_on: dict
    ):
        tid = pages_on["id"]
        page = (await _create(client, auth_headers, "event")).json()["data"]
        child = (
            await _create(client, auth_headers, "event-faq", parent_key="event")
        ).json()["data"]
        await _add_section(tid, "event")
        await _sql(
            "INSERT INTO site_settings (id, tenant_id, menu_items, created_at,"
            " updated_at) VALUES (gen_random_uuid(), :t, CAST(:m AS jsonb), now(),"
            " now())",
            {
                "t": tid,
                "m": json.dumps(
                    [
                        {
                            "scope": "theme",
                            "nodes": [
                                {
                                    "id": "p-event",
                                    "label": "이벤트",
                                    "type": "page",
                                    "target": "event",
                                    "children": [],
                                }
                            ],
                            "known": ["event"],
                        }
                    ]
                ),
            },
        )
        url = f"{_URL}/{page['id']}"
        resp = await client.patch(url, headers=auth_headers, json={"page_key": "sale"})
        assert resp.status_code == 200, resp.text
        assert resp.json()["data"]["section_count"] == 1
        resp = await client.patch(url, headers=auth_headers, json={"page_key": "promo"})
        assert resp.status_code == 200

        redirects = await _sql(
            "SELECT from_key, to_key FROM page_redirects WHERE tenant_id = :t"
            " ORDER BY from_key",
            {"t": tid},
        )
        # 하위 페이지 주소도 상위를 따라 옮기고, 지난 주소마다 이동 기록 (T-267)
        assert [tuple(r) for r in redirects] == [
            ("event", "promo"),
            ("event/event-faq", "promo/event-faq"),
            ("sale", "promo"),
            ("sale/event-faq", "promo/event-faq"),
        ]
        moved = await _sql(
            "SELECT page_key, parent_key FROM pages WHERE id = :i", {"i": child["id"]}
        )
        assert tuple(moved[0]) == ("promo/event-faq", "promo")
        sections = await _sql(
            "SELECT page_key FROM sections WHERE tenant_id = :t", {"t": tid}
        )
        assert [r[0] for r in sections] == ["promo"]
        menu = await _sql(
            "SELECT menu_items FROM site_settings WHERE tenant_id = :t", {"t": tid}
        )
        entry = menu[0][0][0]
        assert entry["nodes"][0]["target"] == "promo"
        assert entry["known"] == ["promo"]
        data = await _list(client, auth_headers)
        assert (
            next(p for p in data["pages"] if p["id"] == child["id"])["parent_key"]
            == "promo"
        )
        # 예전 주소로 되돌리면 그 주소의 이동 기록은 지운다
        resp = await client.patch(url, headers=auth_headers, json={"page_key": "event"})
        assert resp.status_code == 200
        redirects = await _sql(
            "SELECT from_key, to_key FROM page_redirects WHERE tenant_id = :t"
            " ORDER BY from_key",
            {"t": tid},
        )
        assert [tuple(r) for r in redirects] == [
            ("promo", "event"),
            ("promo/event-faq", "event/event-faq"),
            ("sale", "event"),
            ("sale/event-faq", "event/event-faq"),
        ]

    async def test_template_page_rules(
        self,
        client: AsyncClient,
        auth_headers: dict,
        pages_on: dict,
        code_template: str,
    ):
        pages = {p["page_key"]: p for p in (await _list(client, auth_headers))["pages"]}
        about = f"{_URL}/{pages['about']['id']}"
        home = f"{_URL}/{pages['home']['id']}"
        resp = await client.patch(about, headers=auth_headers, json={"page_key": "x1"})
        assert resp.status_code == 400
        resp = await client.patch(
            about, headers=auth_headers, json={"parent_key": "about-history"}
        )
        assert resp.status_code == 400
        resp = await client.patch(
            about, headers=auth_headers, json={"is_public": False}
        )
        assert resp.status_code == 200
        resp = await client.patch(home, headers=auth_headers, json={"is_public": False})
        assert resp.status_code == 400
        assert (await client.delete(about, headers=auth_headers)).status_code == 403
        assert (await client.delete(home, headers=auth_headers)).status_code == 403

    async def test_parent_rules(
        self, client: AsyncClient, auth_headers: dict, pages_on: dict
    ):
        """여러 단계 트리 (T-267) — 없는 · 자기 · 하위 페이지는 상위가 될 수 없다."""
        parent = (await _create(client, auth_headers, "event")).json()["data"]
        child = (await _create(client, auth_headers, "faq", parent_key="event")).json()[
            "data"
        ]
        resp = await _create(client, auth_headers, "x-missing", parent_key="nope")
        assert _error(resp)["message"] == page_service.MSG_PARENT_MISSING
        deep = await _create(client, auth_headers, "deep", parent_key="event/faq")
        assert deep.status_code == 201, deep.text
        assert deep.json()["data"]["page_key"] == "event/faq/deep"
        assert deep.json()["data"]["depth"] == 2
        # 홈을 상위로 고르면 맨 위
        top = await _create(client, auth_headers, "under-home", parent_key="home")
        assert top.json()["data"]["page_key"] == "under-home"
        assert top.json()["data"]["parent_key"] is None
        resp = await client.patch(
            f"{_URL}/{parent['id']}", headers=auth_headers, json={"parent_key": "event"}
        )
        assert _error(resp)["message"] == page_service.MSG_PARENT_SELF
        resp = await client.patch(
            f"{_URL}/{parent['id']}",
            headers=auth_headers,
            json={"parent_key": "event/faq/deep"},
        )
        assert _error(resp)["message"] == page_service.MSG_PARENT_CYCLE
        # 하위가 있는 페이지도 옮길 수 있다 — 하위 주소가 함께 바뀐다
        sale = (await _create(client, auth_headers, "sale")).json()["data"]
        resp = await client.patch(
            f"{_URL}/{parent['id']}", headers=auth_headers, json={"parent_key": "sale"}
        )
        assert resp.status_code == 200, resp.text
        assert resp.json()["data"]["page_key"] == "sale/event"
        keys = {
            p["id"]: p["page_key"] for p in (await _list(client, auth_headers))["pages"]
        }
        assert keys[child["id"]] == "sale/event/faq"
        assert keys[deep.json()["data"]["id"]] == "sale/event/faq/deep"
        resp = await client.patch(
            f"{_URL}/{parent['id']}", headers=auth_headers, json={"parent_key": ""}
        )
        assert resp.json()["data"]["page_key"] == "event"
        assert sale["parent_key"] is None

    async def test_reorder(
        self, client: AsyncClient, auth_headers: dict, pages_on: dict
    ):
        a = (await _create(client, auth_headers, "aa")).json()["data"]
        b = (await _create(client, auth_headers, "bb")).json()["data"]
        home = (await _list(client, auth_headers))["pages"][0]
        resp = await client.patch(
            f"{_URL}/order", headers=auth_headers, json={"ids": [b["id"], a["id"]]}
        )
        assert resp.status_code == 400  # 홈이 빠졌다
        resp = await client.patch(
            f"{_URL}/order",
            headers=auth_headers,
            json={"ids": [home["id"], b["id"], a["id"]]},
        )
        assert resp.status_code == 200
        keys = [p["page_key"] for p in (await _list(client, auth_headers))["pages"]]
        assert keys == ["home", "bb", "aa"]


class TestTrashAndCopy:
    async def test_delete_and_restore_with_sections(
        self, client: AsyncClient, auth_headers: dict, pages_on: dict, monkeypatch
    ):
        tid = pages_on["id"]
        page = (await _create(client, auth_headers, "event")).json()["data"]
        child = (
            await _create(client, auth_headers, "event-faq", parent_key="event")
        ).json()["data"]
        await _add_section(tid, "event")
        old = await _add_section(tid, "event", "먼저 지운 섹션")
        await _sql(
            "UPDATE sections SET deleted_at = now() - interval '1 day' WHERE id = :i",
            {"i": old},
        )

        assert (
            await client.delete(f"{_URL}/{page['id']}", headers=auth_headers)
        ).status_code == 200
        data = await _list(client, auth_headers)
        # 하위 페이지도 함께 휴지통으로 (T-267)
        assert sorted(p["page_key"] for p in data["trash"]) == [
            "event",
            "event/event-faq",
        ]
        assert child["id"] not in {p["id"] for p in data["pages"]}
        # 상위가 휴지통이면 하위만 복구할 수 없다
        resp = await client.post(f"{_URL}/{child['id']}/restore", headers=auth_headers)
        assert resp.status_code == 409
        live = await _sql(
            "SELECT count(*) FROM sections WHERE tenant_id = :t AND deleted_at IS NULL",
            {"t": tid},
        )
        assert live[0][0] == 0

        # 한도가 차면 복구도 막는다 — 함께 복구되는 하위 페이지까지 센다 (T-267)
        monkeypatch.setitem(page_service.PAGE_LIMITS, "STANDARD", 1)
        resp = await client.post(f"{_URL}/{page['id']}/restore", headers=auth_headers)
        assert resp.status_code == 422
        monkeypatch.setitem(page_service.PAGE_LIMITS, "STANDARD", 10)
        resp = await client.post(f"{_URL}/{page['id']}/restore", headers=auth_headers)
        assert resp.status_code == 200
        assert resp.json()["data"]["section_count"] == 1  # 먼저 지운 섹션은 그대로
        keys = [p["page_key"] for p in (await _list(client, auth_headers))["pages"]]
        assert "event/event-faq" in keys  # 함께 지운 하위도 함께 복구
        resp = await client.post(f"{_URL}/{page['id']}/restore", headers=auth_headers)
        assert resp.status_code == 404

    async def test_duplicate_copies_sections_hidden(
        self, client: AsyncClient, auth_headers: dict, pages_on: dict
    ):
        tid = pages_on["id"]
        page = (
            await _create(client, auth_headers, "event", seo_title="이벤트")
        ).json()["data"]
        await _add_section(tid, "event")
        resp = await client.post(
            f"{_URL}/{page['id']}/duplicate",
            headers=auth_headers,
            json={"title": "이벤트 복사", "page_key": "event-copy"},
        )
        assert resp.status_code == 201, resp.text
        copy = resp.json()["data"]
        assert (copy["is_public"], copy["show_in_menu"], copy["seo_title"]) == (
            False,
            False,
            "이벤트",
        )
        assert copy["section_count"] == 1
        values = await _sql(
            "SELECT ss.field_value FROM section_settings ss JOIN sections s"
            " ON s.id = ss.section_id"
            " WHERE s.tenant_id = :t AND s.page_key = 'event-copy'",
            {"t": tid},
        )
        assert [r[0] for r in values] == ["안녕하세요"]
        resp = await client.post(
            f"{_URL}/{page['id']}/duplicate",
            headers=auth_headers,
            json={"title": "또", "page_key": "event"},
        )
        assert resp.status_code == 409


class TestMenu:
    async def test_custom_pages_in_menu_options(
        self, client: AsyncClient, auth_headers: dict, pages_on: dict
    ):
        await _create(client, auth_headers, "event", title="이벤트")
        await _create(
            client, auth_headers, "event-faq", title="FAQ", parent_key="event"
        )
        await _create(client, auth_headers, "hidden", is_public=False)
        await _create(client, auth_headers, "quiet", show_in_menu=False)
        resp = await client.get("/api/v1/site-settings/menu", headers=auth_headers)
        menu = resp.json()["data"]
        options = {p["key"]: p for p in menu["pages"] if p["custom"]}
        # 하위 페이지는 상위 경로를 포함한 주소 (T-267), 메뉴 id 는 '/' 없이
        assert set(options) == {"event", "event/event-faq", "quiet"}
        assert options["event/event-faq"]["parent"] == "event"
        tops = [
            n for n in menu["nodes"] if n["type"] == "page" and n["target"] in options
        ]
        assert [(n["id"], n["target"]) for n in tops] == [("p-event", "event")]
        child = tops[0]["children"][0]
        assert (child["id"], child["target"]) == (
            "p-event_event-faq",
            "event/event-faq",
        )
        # 메뉴를 그대로 저장할 수 있다 (id 형식 검사 통과)
        resp = await client.put(
            "/api/v1/site-settings/menu",
            headers=auth_headers,
            json={"nodes": menu["nodes"]},
        )
        assert resp.status_code == 200, resp.text

    async def test_switch_off_hides_custom_pages_from_menu(
        self, client: AsyncClient, auth_headers: dict, pages_on: dict
    ):
        await _create(client, auth_headers, "event")
        await _sql(
            "DELETE FROM tenant_features WHERE tenant_id = :t", {"t": pages_on["id"]}
        )
        await feature_service.invalidate_cache(pages_on["id"])
        resp = await client.get("/api/v1/site-settings/menu", headers=auth_headers)
        assert not [p for p in resp.json()["data"]["pages"] if p["custom"]]


class TestPublicSite:
    """홈페이지 공개 사이트 응답의 pages (T-239)"""

    async def _pages(self, client: AsyncClient, slug: str) -> dict:
        resp = await client.get(f"/api/public/site/{slug}")
        assert resp.status_code == 200, resp.text
        return {p["page_key"]: p for p in resp.json()["data"]["pages"]}

    async def test_public_custom_pages_and_template_seo(
        self,
        client: AsyncClient,
        auth_headers: dict,
        pages_on: dict,
        code_template: str,
    ):
        await _create(client, auth_headers, "event", seo_title="이벤트 | 하나")
        await _create(client, auth_headers, "secret", is_public=False)
        listed = await _list(client, auth_headers)
        about = next(p for p in listed["pages"] if p["page_key"] == "about")
        await client.patch(
            f"{_URL}/{about['id']}",
            headers=auth_headers,
            json={"is_public": False, "noindex": True},
        )
        pages = await self._pages(client, pages_on["slug"])
        assert set(pages) == {"home", "about", "about-history", "event"}
        assert pages["event"]["seo_title"] == "이벤트 | 하나"
        assert pages["event"]["origin"] == "CUSTOM"
        assert (pages["about"]["is_public"], pages["about"]["noindex"]) == (False, True)
        # 숨긴 템플릿 페이지는 메뉴 후보에서도 빠진다
        resp = await client.get("/api/v1/site-settings/menu", headers=auth_headers)
        keys = [p["key"] for p in resp.json()["data"]["pages"]]
        assert "about" not in keys
        assert "event" in keys

    async def test_switch_off_hides_custom_pages(
        self, client: AsyncClient, auth_headers: dict, pages_on: dict
    ):
        await _create(client, auth_headers, "event")
        await _sql(
            "DELETE FROM tenant_features WHERE tenant_id = :t", {"t": pages_on["id"]}
        )
        await feature_service.invalidate_cache(pages_on["id"])
        from app.services import site_cache

        await site_cache.purge_slugs([pages_on["slug"]], [uuid.UUID(pages_on["id"])])
        pages = await self._pages(client, pages_on["slug"])
        assert "event" not in pages


class TestPagePreview:
    """페이지 미리보기 (T-244, PM-06) — 숨김 페이지도 관리자 미리보기 주소로만"""

    async def _draft_pages(self, client: AsyncClient, slug: str, token: str) -> dict:
        resp = await client.get(f"/api/public/site/{slug}/draft/{token}")
        assert resp.status_code == 200, resp.text
        return {p["page_key"]: p for p in resp.json()["data"]["pages"]}

    async def test_hidden_page_only_in_its_preview(
        self, client: AsyncClient, auth_headers: dict, pages_on: dict
    ):
        hidden = (
            await _create(client, auth_headers, "secret", is_public=False)
        ).json()["data"]
        await _create(client, auth_headers, "draft2", is_public=False)
        resp = await client.post(f"{_URL}/{hidden['id']}/preview", headers=auth_headers)
        assert resp.status_code == 200, resp.text
        data = resp.json()["data"]
        assert (data["page_key"], data["expires_in"]) == ("secret", 600)

        pages = await self._draft_pages(client, pages_on["slug"], data["token"])
        # 미리보는 페이지만 숨김 표시 그대로 — 다른 숨김 페이지는 없다
        assert pages["secret"]["is_public"] is False
        assert "draft2" not in pages
        # 실제 홈페이지에는 없다
        public = (await client.get(f"/api/public/site/{pages_on['slug']}")).json()
        assert "secret" not in {p["page_key"] for p in public["data"]["pages"]}

    async def test_section_preview_includes_hidden_page(
        self, client: AsyncClient, auth_headers: dict, pages_on: dict
    ):
        """숨김 페이지 섹션의 [미리보기]도 그 페이지를 함께 보낸다"""
        await _create(client, auth_headers, "secret", is_public=False)
        sid = await _add_section(pages_on["id"], "secret")
        resp = await client.post(
            f"/api/v1/sections/{sid}/preview",
            headers=auth_headers,
            json={"settings": [{"field_key": "main_title", "field_value": "새"}]},
        )
        assert resp.status_code == 200, resp.text
        token = resp.json()["data"]["token"]
        pages = await self._draft_pages(client, pages_on["slug"], token)
        assert "secret" in pages

    async def test_trashed_and_other_tenant_404(
        self,
        client: AsyncClient,
        auth_headers: dict,
        pages_on: dict,
        tenant_b_headers: dict,  # noqa: F811
    ):
        page = (await _create(client, auth_headers, "gone")).json()["data"]
        resp = await client.post(
            f"{_URL}/{page['id']}/preview", headers=tenant_b_headers
        )
        assert resp.status_code == 404
        await client.delete(f"{_URL}/{page['id']}", headers=auth_headers)
        resp = await client.post(f"{_URL}/{page['id']}/preview", headers=auth_headers)
        assert resp.status_code == 404

    async def test_requires_login(self, client: AsyncClient):
        resp = await client.post(f"{_URL}/{uuid.uuid4()}/preview")
        assert resp.status_code == 401


class TestPageDraft:
    """디자인 편집기 초안 (T-269, PM-03) — 페이지 · 섹션 · 위젯 칸 한 번에"""

    async def test_page_sections_with_widget_fields(
        self, client: AsyncClient, auth_headers: dict, pages_on: dict
    ):
        page = (await _create(client, auth_headers, "about")).json()["data"]
        first = await _add_section(pages_on["id"], "about", "첫째")
        second = await _add_section(pages_on["id"], "about", "둘째")
        other = await _add_section(pages_on["id"], "home", "홈 섹션")
        await _sql(
            "UPDATE sections SET display_order = 2, is_active = false,"
            " style = CAST(:st AS jsonb), parent_section_id = :p WHERE id = :id",
            {"st": '{"mobile": {"padding": 8}}', "p": first, "id": second},
        )
        resp = await client.get(f"{_URL}/{page['id']}/draft", headers=auth_headers)
        assert resp.status_code == 200, resp.text
        data = resp.json()["data"]
        assert data["page"]["page_key"] == "about"
        sections = data["sections"]
        # 이 페이지 섹션만, 화면 순서대로, 숨긴 섹션도 함께
        assert [s["id"] for s in sections] == [first, second]
        assert other not in {s["id"] for s in sections}
        assert sections[1]["is_active"] is False
        assert sections[1]["style"] == {"mobile": {"padding": 8}}
        assert sections[1]["parent_section_id"] == first
        assert sections[0]["schema_version"] == 1
        assert sections[0]["settings"][0]["field_key"] == "main_title"
        assert data["version"] is None or isinstance(data["version"], int)

    async def test_home_without_switch(
        self, client: AsyncClient, auth_headers: dict, test_tenant: dict
    ):
        """페이지 추가 스위치가 꺼져도 기본 페이지(홈)는 편집기로 연다"""
        pages = (await _list(client, auth_headers))["pages"]
        home = next(p for p in pages if p["page_key"] == "home")
        resp = await client.get(f"{_URL}/{home['id']}/draft", headers=auth_headers)
        assert resp.status_code == 200, resp.text
        assert resp.json()["data"]["page"]["page_key"] == "home"

    async def test_trashed_and_other_tenant_404(
        self,
        client: AsyncClient,
        auth_headers: dict,
        pages_on: dict,
        tenant_b_headers: dict,  # noqa: F811
    ):
        page = (await _create(client, auth_headers, "gone")).json()["data"]
        url = f"{_URL}/{page['id']}/draft"
        assert (await client.get(url, headers=tenant_b_headers)).status_code == 404
        await client.delete(f"{_URL}/{page['id']}", headers=auth_headers)
        assert (await client.get(url, headers=auth_headers)).status_code == 404

    async def test_requires_login(self, client: AsyncClient):
        resp = await client.get(f"{_URL}/{uuid.uuid4()}/draft")
        assert resp.status_code == 401


class TestPageSections:
    """직접 만든 페이지에 섹션 추가 (T-241)"""

    _SAMPLE = {
        "pages": {
            "home": [{"section_type": "HERO_SLIDER", "label": "메인", "settings": {}}],
            "about": [
                {
                    "section_type": "SUB_HERO",
                    "label": "상단",
                    "settings": {"title": "소개"},
                },
                {
                    "section_type": "CONTENT_BLOCK",
                    "label": "브랜드 이야기",
                    "settings": {"layout": "media-row", "items": [{"title": "하나"}]},
                },
            ],
            "notice": [{"section_type": "BOARD", "label": "공지", "settings": {}}],
        }
    }

    async def _limits(self, client: AsyncClient, headers: dict, page_key: str):
        return await client.get(
            "/api/v1/sections/limits", params={"page_key": page_key}, headers=headers
        )

    async def _add(self, client: AsyncClient, headers: dict, **body):
        return await client.post("/api/v1/sections", json=body, headers=headers)

    async def test_theme_custom_page(
        self, client: AsyncClient, auth_headers: dict, pages_on: dict, monkeypatch
    ):
        await _create(client, auth_headers, "event")
        limits = (await self._limits(client, auth_headers, "event")).json()["data"]
        assert (limits["can_add"], limits["count"]) == (True, 0)
        assert "INTRO" in [t["section_type"] for t in limits["addable_types"]]
        resp = await self._add(
            client, auth_headers, section_type="INTRO", page_key="event"
        )
        assert resp.status_code == 201, resp.text
        section = resp.json()["data"]
        assert (section["page_key"], section["label"]) == ("event", "소개")
        assert section["settings"][0]["is_sample"] is True
        # 페이지마다 한도
        monkeypatch.setitem(section_manage.SECTION_LIMITS, "STANDARD", 1)
        resp = await self._add(
            client, auth_headers, section_type="INTRO", page_key="event"
        )
        assert resp.status_code == 422
        # 직접 페이지 섹션은 지울 수 있다
        resp = await client.delete(
            f"/api/v1/sections/{section['id']}", headers=auth_headers
        )
        assert resp.status_code == 200

    async def test_code_custom_page_uses_sample_kinds(
        self,
        client: AsyncClient,
        auth_headers: dict,
        pages_on: dict,
        code_template: str,
        monkeypatch,
    ):
        monkeypatch.setattr(section_manage, "load_sample", lambda code: self._SAMPLE)
        await _create(client, auth_headers, "event")
        limits = (await self._limits(client, auth_headers, "event")).json()["data"]
        assert [
            (t["section_type"], t["variant"], t["label"])
            for t in limits["addable_types"]
        ] == [
            ("SUB_HERO", None, "상단"),
            ("CONTENT_BLOCK", "media-row", "사진 + 글"),
            # 기본 블록 (T-378c) — 코드형 모든 페이지에
            ("CONTENT_BLOCK", "common-button", "버튼"),
            ("CONTENT_BLOCK", "common-divider", "구분선"),
            ("CONTENT_BLOCK", "common-image", "이미지"),
            ("CONTENT_BLOCK", "common-spacer", "빈 섹션"),
            # 연결 섹션은 어느 페이지에나 (T-262) — 콘텐츠 연결은 스위치가 켜졌을 때만
            # (STANDARD 는 기본 켜짐 — T-366)
            ("BOARD_LATEST", None, "게시판 연결"),
            ("CONTENT_LIST", None, "콘텐츠 연결"),
        ]
        resp = await self._add(
            client,
            auth_headers,
            section_type="CONTENT_BLOCK",
            variant="media-row",
            page_key="event",
            label="우리 이야기",
        )
        assert resp.status_code == 201, resp.text
        settings = {s["field_key"]: s for s in resp.json()["data"]["settings"]}
        assert settings["layout"]["field_value"] == "media-row"
        assert json.loads(settings["items"]["field_value"]) == [{"title": "하나"}]
        assert settings["items"]["value_type"] == "JSON"
        assert all(s["is_sample"] for s in settings.values())
        # 없는 배치 · 메인 전용 종류는 400
        for body in (
            {"section_type": "CONTENT_BLOCK", "variant": "nope"},
            {"section_type": "HERO_SLIDER"},
            {"section_type": "INTRO"},
        ):
            resp = await self._add(client, auth_headers, page_key="event", **body)
            assert resp.status_code == 400, body
        # 템플릿 기본 페이지도 그 템플릿 블록을 더한다 — 상단 제목 띠는 빼고 (T-307)
        about = (await self._limits(client, auth_headers, "about")).json()["data"]
        assert [(t["section_type"], t["variant"]) for t in about["addable_types"]] == [
            ("CONTENT_BLOCK", "media-row"),
            # 기본 블록 (T-378c)
            ("CONTENT_BLOCK", "common-button"),
            ("CONTENT_BLOCK", "common-divider"),
            ("CONTENT_BLOCK", "common-image"),
            ("CONTENT_BLOCK", "common-spacer"),
            ("BOARD_LATEST", None),
            ("CONTENT_LIST", None),
        ]
        resp = await self._add(
            client, auth_headers, section_type="SUB_HERO", page_key="about"
        )
        assert resp.status_code == 400
        resp = await self._add(
            client, auth_headers, section_type="BOARD_LATEST", page_key="about"
        )
        assert resp.status_code == 201, resp.text

    async def test_missing_page_or_switch_off_is_404(
        self, client: AsyncClient, auth_headers: dict, pages_on: dict
    ):
        assert (await self._limits(client, auth_headers, "nope")).status_code == 404
        resp = await self._add(
            client, auth_headers, section_type="INTRO", page_key="nope"
        )
        assert resp.status_code == 404
        await _create(client, auth_headers, "event")
        await _sql(
            "DELETE FROM tenant_features WHERE tenant_id = :t", {"t": pages_on["id"]}
        )
        await feature_service.invalidate_cache(pages_on["id"])
        assert (await self._limits(client, auth_headers, "event")).status_code == 404
        # 홈은 그대로
        assert (await self._limits(client, auth_headers, "home")).status_code == 200


class TestPageRecipes:
    """페이지 추가의 '추천 구성' (기획서 PM-02, T-247)"""

    async def _recipes(self, client: AsyncClient, headers: dict) -> list[dict]:
        resp = await client.get(f"{_URL}/recipes", headers=headers)
        assert resp.status_code == 200, resp.text
        return resp.json()["data"]

    async def _sections(self, tenant_id: str, page_key: str) -> list:
        return await _sql(
            "SELECT s.section_type, s.label, s.display_order,"
            " bool_and(ss.is_sample) AS sample"
            " FROM sections s JOIN section_settings ss ON ss.section_id = s.id"
            " WHERE s.tenant_id = :t AND s.page_key = :p AND s.deleted_at IS NULL"
            " GROUP BY s.id ORDER BY s.display_order",
            {"t": tenant_id, "p": page_key},
        )

    async def test_theme_recipes(
        self, client: AsyncClient, auth_headers: dict, pages_on: dict, monkeypatch
    ):
        recipes = await self._recipes(client, auth_headers)
        assert [r["key"] for r in recipes] == ["intro", "services", "location"]
        assert recipes[0]["sections"] == ["소개", "갤러리", "문의하기"]
        # 갤러리는 스위치가 꺼져 있으면 빠진다
        enabled = feature_service.is_enabled

        async def no_gallery(db, tenant_id, key):
            return key != "GALLERY_SECTION" and await enabled(db, tenant_id, key)

        monkeypatch.setattr(feature_service, "is_enabled", no_gallery)
        recipes = await self._recipes(client, auth_headers)
        assert recipes[0]["sections"] == ["소개", "문의하기"]
        resp = await _create(client, auth_headers, "svc", recipe="services")
        assert resp.status_code == 201, resp.text
        page = resp.json()["data"]
        assert (page["is_public"], page["section_count"]) == (True, 3)
        rows = await self._sections(pages_on["id"], "svc")
        assert [(r.section_type, r.label, r.display_order) for r in rows] == [
            ("INTRO", "소개", 0),
            ("SERVICES", "서비스", 1),
            ("CONTACT", "문의하기", 2),
        ]
        assert all(r.sample for r in rows)

    async def test_code_recipes_use_sample_pages(
        self,
        client: AsyncClient,
        auth_headers: dict,
        pages_on: dict,
        code_template: str,
        monkeypatch,
    ):
        monkeypatch.setattr(
            section_manage, "load_sample", lambda code: TestPageSections._SAMPLE
        )
        # 게시판 페이지(notice)는 넣을 섹션이 없어 빠진다
        assert await self._recipes(client, auth_headers) == [
            {"key": "about", "label": "회사소개", "sections": ["상단", "사진 + 글"]}
        ]
        resp = await _create(client, auth_headers, "story", recipe="about")
        assert resp.status_code == 201, resp.text
        rows = await _sql(
            "SELECT ss.field_key, ss.field_value FROM sections s"
            " JOIN section_settings ss ON ss.section_id = s.id"
            " WHERE s.tenant_id = :t AND s.page_key = 'story'"
            " AND s.section_type = 'CONTENT_BLOCK'",
            {"t": pages_on["id"]},
        )
        values = {r.field_key: r.field_value for r in rows}
        assert values["layout"] == "media-row"
        assert json.loads(values["items"]) == [{"title": "하나"}]

    async def test_unknown_recipe_and_section_limit(
        self, client: AsyncClient, auth_headers: dict, pages_on: dict, monkeypatch
    ):
        resp = await _create(client, auth_headers, "bad", recipe="nope")
        assert resp.status_code == 400
        assert _error(resp)["field"] == "recipe"
        assert all(
            p["page_key"] != "bad" for p in (await _list(client, auth_headers))["pages"]
        )
        # 페이지 섹션 한도까지만 넣는다
        monkeypatch.setitem(section_manage.SECTION_LIMITS, "STANDARD", 2)
        resp = await _create(client, auth_headers, "loc", recipe="location")
        assert resp.json()["data"]["section_count"] == 2

    async def test_switch_off_and_login(
        self, client: AsyncClient, auth_headers: dict, test_tenant: dict
    ):
        assert (await client.get(f"{_URL}/recipes")).status_code == 401
        resp = await client.get(f"{_URL}/recipes", headers=auth_headers)
        assert resp.status_code == 403


class TestSafety:
    """변경 안전장치 — 주소 이동 · 휴지통 비우기 · 영향 안내 · 템플릿 충돌 (T-242)"""

    async def _site(self, client: AsyncClient, slug: str) -> dict:
        resp = await client.get(f"/api/public/site/{slug}")
        assert resp.status_code == 200, resp.text
        return resp.json()["data"]

    async def _purge_cache(self, tenant: dict) -> None:
        from app.services import site_cache

        await site_cache.purge_slugs([tenant["slug"]], [uuid.UUID(tenant["id"])])

    async def test_public_redirects(
        self, client: AsyncClient, auth_headers: dict, pages_on: dict
    ):
        page = (await _create(client, auth_headers, "event")).json()["data"]
        url = f"{_URL}/{page['id']}"
        await client.patch(url, headers=auth_headers, json={"page_key": "sale"})
        # 숨긴 페이지로 가는 이동은 내보내지 않는다 (새로 만든 페이지는 숨김이 아님)
        assert (await self._site(client, pages_on["slug"]))["page_redirects"] == {
            "event": "sale"
        }
        await self._purge_cache(pages_on)
        resp = await client.get(f"/api/public/site/{pages_on['slug']}/template")
        assert resp.json()["data"]["page_redirects"] == {"event": "sale"}
        await client.patch(url, headers=auth_headers, json={"is_public": False})
        assert (await self._site(client, pages_on["slug"]))["page_redirects"] == {}
        # 예전 주소로 새 페이지를 만들면 그 이동 기록은 지운다
        await client.patch(url, headers=auth_headers, json={"is_public": True})
        await _create(client, auth_headers, "event")
        rows = await _sql(
            "SELECT from_key FROM page_redirects WHERE tenant_id = :t",
            {"t": pages_on["id"]},
        )
        assert rows == []

    async def test_purge_expired_trash(
        self, client: AsyncClient, auth_headers: dict, pages_on: dict
    ):
        tid = pages_on["id"]
        old = (await _create(client, auth_headers, "old")).json()["data"]
        recent = (await _create(client, auth_headers, "recent")).json()["data"]
        await _add_section(tid, "old")
        await _add_section(tid, "recent")
        for p in (old, recent):
            await client.delete(f"{_URL}/{p['id']}", headers=auth_headers)
        await _sql(
            "UPDATE pages SET deleted_at = deleted_at - interval '31 days'"
            " WHERE id = :i",
            {"i": old["id"]},
        )
        await _sql(
            "UPDATE sections SET deleted_at = deleted_at - interval '31 days'"
            " WHERE tenant_id = :t AND page_key = 'old'",
            {"t": tid},
        )
        async with _TestSession() as session:
            await session.execute(
                text("SELECT set_config('app.is_super_admin', 'true', true)")
            )
            assert await page_service.purge_expired(session) >= 1
        keys = await _sql(
            "SELECT page_key FROM pages WHERE tenant_id = :t AND origin = 'CUSTOM'",
            {"t": tid},
        )
        assert [r[0] for r in keys] == ["recent"]
        sections = await _sql(
            "SELECT page_key FROM sections WHERE tenant_id = :t", {"t": tid}
        )
        assert [r[0] for r in sections] == ["recent"]

    async def test_usage_lists_menu_and_links(
        self, client: AsyncClient, auth_headers: dict, pages_on: dict
    ):
        tid = pages_on["id"]
        page = (await _create(client, auth_headers, "event")).json()["data"]
        linking = await _add_section(tid, "home", "배너")
        await _sql(
            "UPDATE section_settings SET field_value = :v WHERE section_id = :s",
            {"v": f"/{pages_on['slug']}/event?from=banner", "s": linking},
        )
        other = await _add_section(tid, "home", "다른 링크")
        await _sql(
            "UPDATE section_settings SET field_value = '/events' WHERE section_id = :s",
            {"s": other},
        )
        await _sql(
            "INSERT INTO site_settings (id, tenant_id, menu_items, created_at,"
            " updated_at) VALUES (gen_random_uuid(), :t, CAST(:m AS jsonb), now(),"
            " now())",
            {
                "t": tid,
                "m": json.dumps(
                    [
                        {
                            "scope": "theme",
                            "nodes": [
                                {
                                    "id": "g",
                                    "label": "소식",
                                    "type": "group",
                                    "children": [
                                        {
                                            "id": "p-event",
                                            "label": "이벤트",
                                            "type": "page",
                                            "target": "event",
                                        }
                                    ],
                                }
                            ],
                        }
                    ]
                ),
            },
        )
        resp = await client.get(f"{_URL}/{page['id']}/usage", headers=auth_headers)
        assert resp.status_code == 200, resp.text
        data = resp.json()["data"]
        assert data["menu"] == ["이벤트"]
        assert [(s["label"], s["page_key"]) for s in data["sections"]] == [
            ("배너", "home")
        ]

    async def test_template_apply_blocked_by_page_key(
        self,
        client: AsyncClient,
        auth_headers: dict,
        pages_on: dict,
        monkeypatch,
    ):
        from app.data import template_samples

        await _create(client, auth_headers, "contact", title="문의 안내")
        template_id = str(uuid.uuid4())
        await _sql(
            "INSERT INTO templates (id, template_type, name, css_variables,"
            " section_layouts, is_active, min_plan, renderer, code, created_at,"
            " updated_at) VALUES (:id, 'HOSPITAL', '충돌 테스트', '{}'::jsonb,"
            " '[]'::jsonb, true, 'BASIC', 'code', :code, now(), now())",
            {"id": template_id, "code": f"TPL_CLASH_{template_id[:8]}"},
        )
        monkeypatch.setattr(
            template_samples,
            "template_pages",
            lambda code: [
                {"key": "home", "title": "홈"},
                {"key": "contact", "title": "문의"},
            ],
        )
        try:
            resp = await client.post(
                "/api/v1/templates/apply",
                json={"template_id": template_id},
                headers=auth_headers,
            )
            assert resp.status_code == 409, resp.text
            message = resp.json()["error"]["message"]
            assert "'문의 안내'(/contact)" in message
        finally:
            await _sql("DELETE FROM templates WHERE id = :t", {"t": template_id})


class TestTreeListFields:
    """페이지 목록 트리 칸 · 수정자 · 발행 상태 · 주소 확인 (T-267, 원본 PM-01)."""

    async def test_slug_depth_editor_and_publish_status(
        self, client: AsyncClient, auth_headers: dict, pages_on: dict, test_user: dict
    ):
        from app.services import page_version

        tid = pages_on["id"]
        event = (await _create(client, auth_headers, "event")).json()["data"]
        faq = (await _create(client, auth_headers, "faq", parent_key="event")).json()[
            "data"
        ]
        assert (faq["slug"], faq["depth"]) == ("faq", 1)
        assert faq["updated_by_email"] == test_user["email"]
        # 섹션이 생기면 자동 발행 기록이 남아 발행 상태가 된다 (발행 버튼 V3-11 전)
        await _add_section(tid, "event")
        await page_version.record_changes_isolated(uuid.UUID(tid))
        pages = {p["id"]: p for p in (await _list(client, auth_headers))["pages"]}
        assert pages[event["id"]]["publish_status"] == "published"
        assert pages[faq["id"]]["publish_status"] == "none"
        # 발행 뒤 섹션이 바뀌면 '변경 있음'
        await _sql(
            "UPDATE section_settings SET field_value = '바뀜' WHERE tenant_id = :t",
            {"t": tid},
        )
        pages = {p["id"]: p for p in (await _list(client, auth_headers))["pages"]}
        assert pages[event["id"]]["publish_status"] == "changed"

    async def test_check_key_under_parent(
        self, client: AsyncClient, auth_headers: dict, pages_on: dict
    ):
        await _create(client, auth_headers, "event")
        await _create(client, auth_headers, "faq", parent_key="event")

        async def check(**params) -> dict:
            resp = await client.get(
                f"{_URL}/check-key", headers=auth_headers, params=params
            )
            assert resp.status_code == 200, resp.text
            return resp.json()["data"]

        assert (await check(key="faq", parent_key="event"))["available"] is False
        # 다른 상위 아래 · 맨 위에서는 같은 slug 를 쓸 수 있다
        assert (await check(key="faq"))["available"] is True
        # 예약 주소는 맨 위에서만 막는다
        assert (await check(key="notice"))["available"] is False
        assert (await check(key="notice", parent_key="event"))["available"] is True

    async def test_duplicate_under_same_parent(
        self, client: AsyncClient, auth_headers: dict, pages_on: dict
    ):
        await _create(client, auth_headers, "event")
        faq = (await _create(client, auth_headers, "faq", parent_key="event")).json()[
            "data"
        ]
        resp = await client.post(
            f"{_URL}/{faq['id']}/duplicate",
            headers=auth_headers,
            json={"title": "FAQ 복사", "page_key": "faq-copy"},
        )
        assert resp.status_code == 201, resp.text
        copy = resp.json()["data"]
        assert (copy["page_key"], copy["parent_key"]) == ("event/faq-copy", "event")

    async def test_path_too_long(
        self, client: AsyncClient, auth_headers: dict, pages_on: dict
    ):
        parent = None
        for i in range(4):
            resp = await _create(
                client, auth_headers, f"{'a' * 38}{i:02d}", parent_key=parent
            )
            assert resp.status_code == 201, resp.text
            parent = resp.json()["data"]["page_key"]
        resp = await _create(client, auth_headers, "b" * 40, parent_key=parent)
        assert resp.status_code == 400
        assert _error(resp)["message"] == page_service.MSG_PATH_TOO_LONG


class TestAdvancedSettings:
    """고급 탭 — 대표 주소 canonical (T-268, 원본 PM-02)"""

    async def test_create_update_and_clear(
        self, client: AsyncClient, auth_headers: dict, pages_on: dict
    ):
        url = "https://hana.example.com/event"
        resp = await _create(client, auth_headers, "event", canonical_url=f" {url} ")
        assert resp.status_code == 201, resp.text
        page = resp.json()["data"]
        assert page["canonical_url"] == url
        resp = await client.patch(
            f"{_URL}/{page['id']}", headers=auth_headers, json={"canonical_url": ""}
        )
        assert resp.status_code == 200
        assert resp.json()["data"]["canonical_url"] is None

    @pytest.mark.parametrize(
        "bad", ["hana.example.com", "ftp://hana.example.com", "https://", "https://a b"]
    )
    async def test_rejects_bad_url(
        self, client: AsyncClient, auth_headers: dict, pages_on: dict, bad: str
    ):
        resp = await _create(client, auth_headers, "event", canonical_url=bad)
        assert resp.status_code == 400
        assert _error(resp)["code"] == "VALIDATION_ERROR"

    async def test_duplicate_copies_and_overrides(
        self, client: AsyncClient, auth_headers: dict, pages_on: dict
    ):
        page = (
            await _create(
                client,
                auth_headers,
                "event",
                canonical_url="https://hana.example.com/event",
                seo_title="이벤트",
            )
        ).json()["data"]
        resp = await client.post(
            f"{_URL}/{page['id']}/duplicate",
            headers=auth_headers,
            json={"title": "복사", "page_key": "event-copy"},
        )
        assert resp.json()["data"]["canonical_url"] == "https://hana.example.com/event"
        resp = await client.post(
            f"{_URL}/{page['id']}/duplicate",
            headers=auth_headers,
            json={
                "title": "복사2",
                "page_key": "event-two",
                "seo_title": "두 번째",
                "canonical_url": "",
                "show_in_menu": True,
            },
        )
        copy = resp.json()["data"]
        assert (copy["seo_title"], copy["canonical_url"], copy["show_in_menu"]) == (
            "두 번째",
            None,
            True,
        )
        assert copy["is_public"] is False

    async def test_public_site_has_canonical(
        self,
        client: AsyncClient,
        auth_headers: dict,
        pages_on: dict,
        code_template: str,
    ):
        await _create(
            client,
            auth_headers,
            "event",
            is_public=True,
            canonical_url="https://hana.example.com/event",
        )
        resp = await client.get(f"/api/public/site/{pages_on['slug']}")
        pages = {p["page_key"]: p for p in resp.json()["data"]["pages"]}
        assert pages["event"]["canonical_url"] == "https://hana.example.com/event"
        assert pages["about"]["canonical_url"] is None


async def _orders(page_key: str, tenant_id: str) -> list[tuple[str, str | None, int]]:
    rows = await _sql(
        "SELECT label, parent_section_id::text, display_order FROM sections"
        " WHERE tenant_id = :t AND page_key = :p AND deleted_at IS NULL"
        " ORDER BY display_order",
        {"t": tenant_id, "p": page_key},
    )
    return [tuple(r) for r in rows]


class TestDesignEditing:
    """디자인 편집기 ② 복제 · 끌기 · 계층 이동 (T-270, PM-03)"""

    async def _page_with(self, client, headers, tenant_id: str, labels: list[str]):
        page = (await _create(client, headers, "about")).json()["data"]
        ids = []
        for order, label in enumerate(labels):
            sid = await _add_section(tenant_id, "about", label)
            await _sql(
                "UPDATE sections SET display_order = :o WHERE id = :id",
                {"o": order, "id": sid},
            )
            ids.append(sid)
        return page, ids

    async def test_duplicate_below_with_content_and_design(
        self, client: AsyncClient, auth_headers: dict, pages_on: dict
    ):
        tid = pages_on["id"]
        _, (a, b, c) = await self._page_with(
            client, auth_headers, tid, ["가", "나", "다"]
        )
        await _sql(
            "UPDATE sections SET style = CAST(:s AS jsonb), is_active = false,"
            " data_source = CAST(:d AS jsonb) WHERE id = :id",
            {"s": '{"pc": {"align": "center"}}', "d": '{"mode": "manual"}', "id": a},
        )
        # 가 아래에 하위 섹션 나 — 복제본은 나 다음에
        await _sql(
            "UPDATE sections SET parent_section_id = :p WHERE id = :id",
            {"p": a, "id": b},
        )
        resp = await client.post(
            f"/api/v1/sections/{a}/duplicate", headers=auth_headers
        )
        assert resp.status_code == 201, resp.text
        copy = resp.json()["data"]
        assert copy["label"] == "가 (복사)"
        assert copy["is_active"] is False
        assert [s["field_value"] for s in copy["settings"]] == ["안녕하세요"]
        assert [r[0] for r in await _orders("about", tid)] == [
            "가",
            "나",
            "가 (복사)",
            "다",
        ]
        row = await _sql(
            "SELECT style, data_source, parent_section_id FROM sections WHERE id = :id",
            {"id": copy["id"]},
        )
        assert row[0][0] == {"pc": {"align": "center"}}
        assert row[0][1] == {"mode": "manual"}
        assert row[0][2] is None
        assert b and c

    async def test_duplicate_limit_and_errors(
        self,
        client: AsyncClient,
        auth_headers: dict,
        pages_on: dict,
        tenant_b_headers: dict,  # noqa: F811
    ):
        tid = pages_on["id"]
        _, ids = await self._page_with(
            client, auth_headers, tid, [f"섹션{i}" for i in range(10)]
        )
        url = f"/api/v1/sections/{ids[0]}/duplicate"
        resp = await client.post(url, headers=auth_headers)
        assert resp.status_code == 422
        assert resp.json()["error"]["code"] == "PLAN_LIMIT_EXCEEDED"
        assert (await client.post(url, headers=tenant_b_headers)).status_code == 404
        assert (await client.post(url)).status_code == 401
        missing = f"/api/v1/sections/{uuid.uuid4()}/duplicate"
        assert (await client.post(missing, headers=auth_headers)).status_code == 404

    async def test_structure_order_and_parents(
        self, client: AsyncClient, auth_headers: dict, pages_on: dict
    ):
        tid = pages_on["id"]
        page, (a, b, c) = await self._page_with(
            client, auth_headers, tid, ["가", "나", "다"]
        )
        items = [
            {"id": c, "parent_section_id": None},
            {"id": a, "parent_section_id": None},
            {"id": b, "parent_section_id": a},
        ]
        resp = await client.put(
            f"{_URL}/{page['id']}/structure",
            headers=auth_headers,
            json={"items": items},
        )
        assert resp.status_code == 200, resp.text
        assert [s["id"] for s in resp.json()["data"]["sections"]] == [c, a, b]
        assert await _orders("about", tid) == [
            ("다", None, 0),
            ("가", None, 1),
            ("나", a, 2),
        ]

    async def test_structure_rejects_bad_trees(
        self,
        client: AsyncClient,
        auth_headers: dict,
        pages_on: dict,
        tenant_b_headers: dict,  # noqa: F811
    ):
        tid = pages_on["id"]
        page, (a, b) = await self._page_with(client, auth_headers, tid, ["가", "나"])
        other = await _add_section(tid, "home", "홈")
        url = f"{_URL}/{page['id']}/structure"

        async def put(items: list, headers: dict = auth_headers):
            return await client.put(url, headers=headers, json={"items": items})

        cycle = [{"id": a, "parent_section_id": b}, {"id": b, "parent_section_id": a}]
        resp = await put(cycle)
        assert resp.status_code == 400
        assert "하위 섹션 안으로" in resp.json()["error"]["message"]
        # 빠진 섹션 · 다른 페이지 섹션 · 중복 · 다른 페이지 상위
        for bad in (
            [{"id": a}],
            [{"id": a}, {"id": b}, {"id": other}],
            [{"id": a}, {"id": a}, {"id": b}],
            [{"id": a, "parent_section_id": other}, {"id": b}],
        ):
            assert (await put(bad)).status_code == 400
        assert (await put([{"id": a}, {"id": b}], tenant_b_headers)).status_code == 404
        assert (await client.put(url, json={"items": []})).status_code == 401
        assert [r[0] for r in await _orders("about", tid)] == ["가", "나"]

    async def test_delete_moves_children_up(
        self, client: AsyncClient, auth_headers: dict, pages_on: dict
    ):
        tid = pages_on["id"]
        _, (a, b, c) = await self._page_with(
            client, auth_headers, tid, ["가", "나", "다"]
        )
        await _sql(
            "UPDATE sections SET parent_section_id = :p WHERE id = :id",
            {"p": a, "id": b},
        )
        await _sql(
            "UPDATE sections SET parent_section_id = :p WHERE id = :id",
            {"p": b, "id": c},
        )
        resp = await client.delete(f"/api/v1/sections/{b}", headers=auth_headers)
        assert resp.status_code == 200, resp.text
        assert [(r[0], r[1]) for r in await _orders("about", tid)] == [
            ("가", None),
            ("다", a),
        ]


class TestDraftVersion:
    """상태 줄 초안 버전 (T-271) — 저장하면 페이지 버전이 올라 초안 조회에 보인다"""

    async def test_version_grows_after_publish(
        self, client: AsyncClient, auth_headers: dict, pages_on: dict
    ):
        """T-275: 저장은 초안 — 버전은 발행할 때 오른다"""
        page = (await _create(client, auth_headers, "about")).json()["data"]
        sid = await _add_section(pages_on["id"], "about")
        url = f"{_URL}/{page['id']}/draft"
        await client.post(
            f"{_URL}/publish", headers=auth_headers, json={"page_keys": ["about"]}
        )
        first = (await client.get(url, headers=auth_headers)).json()["data"]["version"]
        resp = await client.post(
            "/api/v1/edit/batch-save",
            headers=auth_headers,
            json={
                "changes": [{"section_id": sid, "field": "main_title", "value": "새"}]
            },
        )
        assert resp.status_code == 200, resp.text
        saved = (await client.get(url, headers=auth_headers)).json()["data"]["version"]
        assert saved == first
        await client.post(
            f"{_URL}/publish", headers=auth_headers, json={"page_keys": ["about"]}
        )
        published = (await client.get(url, headers=auth_headers)).json()["data"]
        assert published["version"] == first + 1


class TestSectionStyle:
    """섹션 디자인 저장 (T-272, PM-04) — 기기별 · 엄격한 검사"""

    async def test_save_and_draft_shows(
        self, client: AsyncClient, auth_headers: dict, pages_on: dict
    ):
        page = (await _create(client, auth_headers, "about")).json()["data"]
        sid = await _add_section(pages_on["id"], "about")
        style = {
            "pc": {
                "paddingTop": 40,
                "bgColor": "#112233",
                "textAlign": "center",
                "titleWeight": 700,
                "lineHeight": 1.6,
                "bgImage": "/media/a.png",
                "titleSize": None,
            },
            "tablet": {},
            "mobile": {"hidden": True, "columns": 1},
        }
        resp = await client.put(
            f"/api/v1/sections/{sid}/style", headers=auth_headers, json={"style": style}
        )
        assert resp.status_code == 200, resp.text
        draft = (
            await client.get(f"{_URL}/{page['id']}/draft", headers=auth_headers)
        ).json()["data"]
        # 빈 칸 · 빈 기기는 빼고 저장
        assert draft["sections"][0]["style"] == {
            "pc": {
                "paddingTop": 40,
                "bgColor": "#112233",
                "textAlign": "center",
                "titleWeight": 700,
                "lineHeight": 1.6,
                "bgImage": "/media/a.png",
            },
            "mobile": {"hidden": True, "columns": 1},
        }
        # 저장은 초안 — 발행해야 공개 API 에 보인다 (T-275)
        await publish_all(pages_on["id"])
        public = (await client.get(f"/api/public/site/{pages_on['slug']}")).json()
        found = next(s for s in public["data"]["sections"] if s["id"] == sid)
        assert found["style"]["mobile"] == {"hidden": True, "columns": 1}

    @pytest.mark.parametrize(
        "bad",
        [
            {"pc": {"paddingTop": 999}},
            {"pc": {"bgColor": "red"}},
            {"pc": {"bgColor": "#12345"}},
            {"pc": {"bgImage": 'x"); background: url(evil'}},
            {"pc": {"bgImage": "javascript:alert(1)"}},
            {"pc": {"bgImage": "/a;b"}},
            {"pc": {"bgImage": "/a\\b"}},
            {"pc": {"textAlign": "justify"}},
            {"pc": {"position": "fixed"}},
            {"desktop": {"paddingTop": 1}},
            {"pc": {"titleWeight": 650}},
            {"mobile": {"columns": 9}},
            # 글자 스타일 (T-378b) — 칸 경로 · 글꼴 · 크기 · 색 · 모르는 칸
            {"text": {'a"]{x}': {"pc": {"bold": True}}}},
            {"text": {"Title": {"pc": {"bold": True}}}},
            {"text": {"title": {"pc": {"font": "comic"}}}},
            {"text": {"title": {"pc": {"size": 300}}}},
            {"text": {"title": {"pc": {"color": "red"}}}},
            {"text": {"title": {"mobile": {"color": "#ffffff"}}}},
            {"text": {"title": {"tablet": {"size": 20}}}},
            {"text": {f"f{i}": {"pc": {"bold": True}} for i in range(61)}},
            # 옮긴 거리 (T-384a) — 칸 경로 · 범위 · 정수 · 모르는 칸 · 기기
            {"move": {'a"]{x}': {"pc": {"x": 1}}}},
            {"move": {"title": {"pc": {"x": 1441}}}},
            {"move": {"title": {"mobile": {"y": -1441}}}},
            {"move": {"title": {"pc": {"x": 1.5}}}},
            {"move": {"title": {"pc": {"z": 1}}}},
            {"move": {"title": {"tablet": {"x": 1}}}},
            {"move": {f"f{i}": {"pc": {"x": 1}} for i in range(61)}},
            # 얹은 자리 (T-384b) — 범위 · 정수 · 크기 · 모르는 칸 · 기기
            {"place": {"pc": {"x": 1441, "y": 0}}},
            {"place": {"pc": {"x": 0, "y": 4001}}},
            {"place": {"pc": {"x": 0, "y": 0, "w": 15}}},
            {"place": {"mobile": {"x": 0, "y": 0, "h": 4001}}},
            {"place": {"pc": {"x": 1.5, "y": 0}}},
            {"place": {"pc": {"x": 0, "y": 0, "z": 1}}},
            {"place": {"tablet": {"x": 0, "y": 0}}},
        ],
    )
    async def test_rejects_bad_values(
        self, client: AsyncClient, auth_headers: dict, pages_on: dict, bad: dict
    ):
        sid = await _add_section(pages_on["id"], "home")
        resp = await client.put(
            f"/api/v1/sections/{sid}/style", headers=auth_headers, json={"style": bad}
        )
        assert resp.status_code == 400, resp.text
        assert resp.json()["error"]["code"] == "VALIDATION_ERROR"
        rows = await _sql("SELECT style FROM sections WHERE id = :id", {"id": sid})
        assert rows[0][0] == {}

    async def test_text_style_saved_and_public(
        self, client: AsyncClient, auth_headers: dict, pages_on: dict
    ):
        """글자 스타일 (T-378b) — 칸마다 PC 글꼴 · 크기 · 색 · 굵게 · 기울임,
        휴대폰은 크기만"""
        page = (await _create(client, auth_headers, "about")).json()["data"]
        sid = await _add_section(pages_on["id"], "about")
        style = {
            "pc": {"paddingTop": 40},
            "text": {
                "main_title": {
                    "pc": {
                        "font": "serif",
                        "size": 48,
                        "color": "#112233",
                        "bold": False,
                    },
                    "mobile": {"size": 30},
                },
                "slides.0.title": {"pc": {"italic": True}},
                # 비운 칸은 빼고 저장
                "sub_copy": {"pc": {"size": None}, "mobile": {}},
            },
        }
        resp = await client.put(
            f"/api/v1/sections/{sid}/style", headers=auth_headers, json={"style": style}
        )
        assert resp.status_code == 200, resp.text
        draft = (
            await client.get(f"{_URL}/{page['id']}/draft", headers=auth_headers)
        ).json()["data"]
        assert draft["sections"][0]["style"] == {
            "pc": {"paddingTop": 40},
            "text": {
                "main_title": {
                    "pc": {
                        "font": "serif",
                        "size": 48,
                        "color": "#112233",
                        "bold": False,
                    },
                    "mobile": {"size": 30},
                },
                "slides.0.title": {"pc": {"italic": True}},
            },
        }
        await publish_all(pages_on["id"])
        public = (await client.get(f"/api/public/site/{pages_on['slug']}")).json()
        found = next(s for s in public["data"]["sections"] if s["id"] == sid)
        assert found["style"]["text"]["main_title"]["mobile"] == {"size": 30}

    async def test_element_design_saved(
        self, client: AsyncClient, auth_headers: dict, pages_on: dict
    ):
        """요소 디자인 (T-406) — 굵기 · 줄 높이 · 글자 사이 · 정렬 · 투명 색 ·
        글 뒤 배경 · 둥글기 · 테두리 · 사진 채우기 · 비율 고정,
        기기마다 여백 · 너비 · 높이"""
        page = (await _create(client, auth_headers, "about")).json()["data"]
        sid = await _add_section(pages_on["id"], "about")
        entry = {
            "pc": {
                "weight": 600,
                "lineHeight": 40,
                "letterSpacing": -0.5,
                "align": "center",
                "color": "#11223380",
                "bg": "#fff",
                "radius": 12,
                "border": True,
                "opacity": 80,
                "margin": {"t": 8, "b": 16},
                "padding": {"t": 4, "r": 12, "b": 4, "l": 12},
                "w": 320,
            },
            "mobile": {"size": 18, "margin": {"t": 4}, "w": 200, "h": 120},
        }
        style = {
            "text": {
                "main_title": entry,
                "image_url": {"pc": {"fit": "contain", "ratioLock": True, "h": 240}},
                # 비운 여백 묶음은 빼고 저장
                "sub_copy": {"pc": {"margin": {}, "padding": {"t": None}}},
            }
        }
        resp = await client.put(
            f"/api/v1/sections/{sid}/style", headers=auth_headers, json={"style": style}
        )
        assert resp.status_code == 200, resp.text
        draft = (
            await client.get(f"{_URL}/{page['id']}/draft", headers=auth_headers)
        ).json()["data"]
        assert draft["sections"][0]["style"] == {
            "text": {
                "main_title": entry,
                "image_url": {"pc": {"fit": "contain", "ratioLock": True, "h": 240}},
            }
        }

    @pytest.mark.parametrize(
        "pc",
        [
            {"weight": 450},
            {"weight": 1000},
            {"color": "#12"},
            {"bg": "red"},
            {"margin": {"t": 300}},
            {"padding": {"x": 4}},
            {"letterSpacing": 50},
            {"lineHeight": 4},
            {"w": 8},
            {"h": 5000},
            {"opacity": 120},
            {"fit": "fill"},
            {"align": "justify"},
        ],
    )
    async def test_element_design_out_of_range(
        self, client: AsyncClient, auth_headers: dict, pages_on: dict, pc: dict
    ):
        """요소 디자인 범위 밖 · 모르는 값은 400 (홈페이지 CSS 로 그대로 들어가서)"""
        await _create(client, auth_headers, "about")
        sid = await _add_section(pages_on["id"], "about")
        resp = await client.put(
            f"/api/v1/sections/{sid}/style",
            headers=auth_headers,
            json={"style": {"text": {"main_title": {"pc": pc}}}},
        )
        assert resp.status_code == 400, resp.text
        assert resp.json()["error"]["code"] == "VALIDATION_ERROR"

    async def test_element_link_saved(
        self, client: AsyncClient, auth_headers: dict, pages_on: dict
    ):
        """요소 링크 (T-417) — 종류에 쓰는 값만 저장, 공개 화면에도 나간다"""
        page = (await _create(client, auth_headers, "about")).json()["data"]
        sid = await _add_section(pages_on["id"], "about")
        post = str(uuid.uuid4())
        links = {
            "main_title": {"kind": "page", "page": "about", "url": "https://x.test"},
            "image_url": {"kind": "url", "url": "https://e.test/a?b=1", "newTab": True},
            "sub_copy": {"kind": "tel", "tel": ""},
            "slides.0.title": {"kind": "tel", "tel": "02-123-4567"},
            "slides.1.title": {"kind": "email", "email": "hi@shop.test"},
            "slides.2.title": {"kind": "consult", "page": "about"},
            "slides.3.title": {"kind": "file", "url": "https://cdn.test/a.pdf"},
            "slides.4.title": {"kind": "post", "board": "news", "post": post},
            "slides.5.title": {"kind": "anchor", "section": sid},
        }
        resp = await client.put(
            f"/api/v1/sections/{sid}/style",
            headers=auth_headers,
            json={"style": {"link": links}},
        )
        assert resp.status_code == 200, resp.text
        draft = (
            await client.get(f"{_URL}/{page['id']}/draft", headers=auth_headers)
        ).json()["data"]
        assert draft["sections"][0]["style"]["link"] == {
            "main_title": {"kind": "page", "page": "about"},
            "image_url": {"kind": "url", "url": "https://e.test/a?b=1", "newTab": True},
            "sub_copy": {"kind": "tel"},
            "slides.0.title": {"kind": "tel", "tel": "02-123-4567"},
            "slides.1.title": {"kind": "email", "email": "hi@shop.test"},
            "slides.2.title": {"kind": "consult"},
            "slides.3.title": {"kind": "file", "url": "https://cdn.test/a.pdf"},
            "slides.4.title": {"kind": "post", "board": "news", "post": post},
            "slides.5.title": {"kind": "anchor", "section": sid},
        }
        await publish_all(pages_on["id"])
        public = (await client.get(f"/api/public/site/{pages_on['slug']}")).json()
        found = next(s for s in public["data"]["sections"] if s["id"] == sid)
        assert found["style"]["link"]["main_title"] == {"kind": "page", "page": "about"}

    @pytest.mark.parametrize(
        "link",
        [
            {"kind": "page"},
            {"kind": "page", "page": "../x"},
            {"kind": "url", "url": "javascript:alert(1)"},
            {"kind": "url", "url": "//evil.test"},
            {"kind": "url"},
            {"kind": "file", "url": "data:text/html,x"},
            {"kind": "tel", "tel": "call-me"},
            {"kind": "email", "email": "nope"},
            {"kind": "post", "board": "news"},
            {"kind": "anchor", "section": "x"},
            {"kind": "zip"},
            {"kind": "url", "url": "https://e.test", "target": "_top"},
        ],
    )
    async def test_element_link_invalid(
        self, client: AsyncClient, auth_headers: dict, pages_on: dict, link: dict
    ):
        """요소 링크 — 모르는 종류 · 위험한 주소 · 빠진 값은 400"""
        await _create(client, auth_headers, "about")
        sid = await _add_section(pages_on["id"], "about")
        resp = await client.put(
            f"/api/v1/sections/{sid}/style",
            headers=auth_headers,
            json={"style": {"link": {"main_title": link}}},
        )
        assert resp.status_code == 400, resp.text
        assert resp.json()["error"]["code"] == "VALIDATION_ERROR"

    async def test_field_move_saved_and_public(
        self, client: AsyncClient, auth_headers: dict, pages_on: dict
    ):
        """옮긴 거리 (T-384a) — 칸마다 PC · 휴대폰 따로, PC 0 · 0 은 원래 자리라 뺀다"""
        page = (await _create(client, auth_headers, "about")).json()["data"]
        sid = await _add_section(pages_on["id"], "about")
        style = {
            "move": {
                "main_title": {"pc": {"x": 24, "y": -12}},
                "slides.0.button_text": {"pc": {"x": -8}, "mobile": {"x": 0, "y": 0}},
                "sub_copy": {"pc": {"x": 0, "y": 0}},
            }
        }
        resp = await client.put(
            f"/api/v1/sections/{sid}/style", headers=auth_headers, json={"style": style}
        )
        assert resp.status_code == 200, resp.text
        draft = (
            await client.get(f"{_URL}/{page['id']}/draft", headers=auth_headers)
        ).json()["data"]
        assert draft["sections"][0]["style"] == {
            "move": {
                "main_title": {"pc": {"x": 24, "y": -12}},
                # 휴대폰 0 · 0 은 "휴대폰에선 그대로" 라 남긴다
                "slides.0.button_text": {
                    "pc": {"x": -8, "y": 0},
                    "mobile": {"x": 0, "y": 0},
                },
            }
        }
        await publish_all(pages_on["id"])
        public = (await client.get(f"/api/public/site/{pages_on['slug']}")).json()
        found = next(s for s in public["data"]["sections"] if s["id"] == sid)
        assert found["style"]["move"]["main_title"]["pc"] == {"x": 24, "y": -12}

    async def test_field_groups_saved_and_checked(
        self, client: AsyncClient, auth_headers: dict, pages_on: dict
    ):
        """자동 간격 묶음 (T-408b) — 저장 · 공개, 칸 하나는 묶음 하나에만, 간격 0~400"""
        page = (await _create(client, auth_headers, "about")).json()["data"]
        sid = await _add_section(pages_on["id"], "about")
        groups = [
            {"id": "g1", "dir": "v", "gap": 24, "fields": ["main_title", "sub_copy"]},
            {"id": "g2", "dir": "h", "gap": 0, "fields": ["items.0.title", "cta"]},
        ]
        url = f"/api/v1/sections/{sid}/style"
        resp = await client.put(
            url, headers=auth_headers, json={"style": {"groups": groups}}
        )
        assert resp.status_code == 200, resp.text
        draft = (
            await client.get(f"{_URL}/{page['id']}/draft", headers=auth_headers)
        ).json()["data"]
        assert draft["sections"][0]["style"] == {"groups": groups}
        await publish_all(pages_on["id"])
        public = (await client.get(f"/api/public/site/{pages_on['slug']}")).json()
        found = next(s for s in public["data"]["sections"] if s["id"] == sid)
        assert found["style"]["groups"] == groups

        bad = [
            # 칸 하나가 두 묶음에
            [groups[0], {**groups[1], "fields": ["main_title", "cta"]}],
            # 같은 이름
            [groups[0], {**groups[1], "id": "g1"}],
            # 칸 하나뿐 · 같은 칸 두 번 · 간격 너무 큼 · 방향 · 이름 · 칸 이름 형식
            [{**groups[0], "fields": ["main_title"]}],
            [{**groups[0], "fields": ["main_title", "main_title"]}],
            [{**groups[0], "gap": 401}],
            [{**groups[0], "dir": "d"}],
            [{**groups[0], "id": "G-1"}],
            [{**groups[0], "fields": ["main_title", 'x"]{}']}],
        ]
        for value in bad:
            resp = await client.put(
                url, headers=auth_headers, json={"style": {"groups": value}}
            )
            assert resp.status_code in (400, 422), value

    async def test_field_anim_saved_and_checked(
        self, client: AsyncClient, auth_headers: dict, pages_on: dict
    ):
        """애니메이션 (T-409) — 블록 전체("*") · 칸마다, 종류에 쓰는 값만 저장 · 공개"""
        page = (await _create(client, auth_headers, "about")).json()["data"]
        sid = await _add_section(pages_on["id"], "about")
        url = f"/api/v1/sections/{sid}/style"
        sent = {
            "*": {"kind": "enter", "fx": "fade", "trigger": "load", "sfx": "grow"},
            "main_title": {
                "kind": "enter",
                "fx": "type",
                "dur": 1200,
                "delay": 300,
                "ease": "bounce",
                "dist": "long",
                "repeat": "every",
            },
            "items.0.image": {
                "kind": "scroll",
                "sfx": "parallax",
                "amt": 70,
                "sdir": "left",
                "smooth": False,
                "fx": "up",
            },
        }
        resp = await client.put(
            url, headers=auth_headers, json={"style": {"anim": sent}}
        )
        assert resp.status_code == 200, resp.text
        want = {
            "*": {
                "kind": "enter",
                "fx": "fade",
                "trigger": "load",
                "dur": 700,
                "delay": 0,
                "ease": "out",
                "dist": "mid",
                "repeat": "once",
            },
            "main_title": {
                "kind": "enter",
                "fx": "type",
                "trigger": "view",
                "dur": 1200,
                "delay": 300,
                "ease": "bounce",
                "dist": "long",
                "repeat": "every",
            },
            "items.0.image": {
                "kind": "scroll",
                "sfx": "parallax",
                "amt": 70,
                "sdir": "left",
                "smooth": False,
            },
        }
        draft = (
            await client.get(f"{_URL}/{page['id']}/draft", headers=auth_headers)
        ).json()["data"]
        assert draft["sections"][0]["style"] == {"anim": want}
        await publish_all(pages_on["id"])
        public = (await client.get(f"/api/public/site/{pages_on['slug']}")).json()
        found = next(s for s in public["data"]["sections"] if s["id"] == sid)
        assert found["style"]["anim"] == want

        bad = [
            {"main_title": {"kind": "enter"}},  # 효과 없음
            {"main_title": {"kind": "scroll", "fx": "up"}},  # 스크롤인데 sfx 없음
            {"main_title": {"kind": "enter", "fx": "spin"}},
            {"main_title": {"kind": "enter", "fx": "up", "dur": 100}},
            {"main_title": {"kind": "enter", "fx": "up", "delay": 2100}},
            {"main_title": {"kind": "scroll", "sfx": "grow", "amt": 5}},
            {
                "main_title": {
                    "kind": "enter",
                    "fx": "up",
                    "ease": "cubic-bezier(0,0,1,1)",
                }
            },
            {"main_title": {"kind": "jump", "fx": "up"}},
            {'x"]{}': {"kind": "enter", "fx": "up"}},
            {"main_title": {"kind": "enter", "fx": "up", "css": "x"}},
        ]
        for value in bad:
            resp = await client.put(
                url, headers=auth_headers, json={"style": {"anim": value}}
            )
            assert resp.status_code in (400, 422), value

    async def test_cards_saved_and_checked(
        self, client: AsyncClient, auth_headers: dict, pages_on: dict
    ):
        """카드 묶음 (T-411) — 배치 · 간격 · 채우기, 묶음 효과, 카드 하나"""
        page = (await _create(client, auth_headers, "about")).json()["data"]
        sid = await _add_section(pages_on["id"], "about")
        url = f"/api/v1/sections/{sid}/style"
        sent = {
            "pc": {"columns": 3, "gapY": 24, "cardPad": 16, "cardBg": "#ffffff80"},
            "mobile": {"listMode": "list"},
            "cards": {
                "hover": {"lift": 6},
                "anim": {"kind": "enter", "fx": "up"},
                "gap": 200,
            },
            "card": {"0": {"bg": "#f1f5f9", "radius": 12}, "3": {"hidden": True}},
        }
        resp = await client.put(url, headers=auth_headers, json={"style": sent})
        assert resp.status_code == 200, resp.text
        draft = (
            await client.get(f"{_URL}/{page['id']}/draft", headers=auth_headers)
        ).json()["data"]
        got = draft["sections"][0]["style"]
        assert got["pc"] == sent["pc"]
        assert got["mobile"] == {"listMode": "list"}
        assert got["cards"]["hover"] == {
            "lift": 6,
            "scale": 100,
            "shadow": False,
            "darken": 0,
        }
        assert got["cards"]["anim"]["fx"] == "up"
        assert got["cards"]["stagger"] is True and got["cards"]["gap"] == 200
        assert got["card"] == sent["card"]
        # 효과 없는 묶음 · 빈 카드는 저장하지 않는다
        resp = await client.put(
            url,
            headers=auth_headers,
            json={"style": {"cards": {"gap": 200}, "card": {"1": {}}}},
        )
        assert resp.status_code == 200
        draft = (
            await client.get(f"{_URL}/{page['id']}/draft", headers=auth_headers)
        ).json()["data"]
        assert draft["sections"][0]["style"] == {}
        # 슬라이드 (T-411c) — 기기마다 배치, 넘기기는 묶음 값
        resp = await client.put(
            url,
            headers=auth_headers,
            json={
                "style": {
                    "mobile": {"listMode": "slide", "columns": 1},
                    "cards": {"slide": {"fx": "fade", "auto": 5, "dots": False}},
                }
            },
        )
        assert resp.status_code == 200, resp.text
        draft = (
            await client.get(f"{_URL}/{page['id']}/draft", headers=auth_headers)
        ).json()["data"]
        got = draft["sections"][0]["style"]
        assert got["mobile"] == {"listMode": "slide", "columns": 1}
        assert got["cards"] == {
            "slide": {
                "fx": "fade",
                "auto": 5,
                "arrows": True,
                "dots": False,
                "loop": True,
                "drag": True,
            }
        }
        bad = [
            {"pc": {"gapY": 81}},
            {"pc": {"cardPad": 65}},
            {"pc": {"cardBg": "red"}},
            {"pc": {"listMode": "carousel"}},
            {"cards": {"slide": {"fx": "zoom"}}},
            {"cards": {"slide": {"auto": 16}}},
            {"cards": {"slide": {"speed": 3}}},
            {"cards": {"anim": {"kind": "scroll", "sfx": "grow"}}},
            {"cards": {"gap": 10}},
            {"card": {"50": {"hidden": True}}},
            {"card": {"01": {"hidden": True}}},
            {"card": {"x": {"hidden": True}}},
            {"card": {"0": {"radius": 99}}},
        ]
        for value in bad:
            resp = await client.put(url, headers=auth_headers, json={"style": value})
            assert resp.status_code in (400, 422), value

    async def test_slideshow_saved_and_checked(
        self, client: AsyncClient, auth_headers: dict, pages_on: dict
    ):
        """슬라이드 설정 (T-412) — 비운 값은 템플릿 처음 값, 높이 0 은 화면 가득"""
        page = (await _create(client, auth_headers, "about")).json()["data"]
        sid = await _add_section(pages_on["id"], "about")
        url = f"/api/v1/sections/{sid}/style"
        sent = {
            "pc": {"slideHeight": 0},
            "mobile": {"slideHeight": 480},
            "slideshow": {
                "fx": "kenburns",
                "speed": 900,
                "auto": 6,
                "pause": False,
                "arrows": "side",
                "pager": "bar",
                "play": False,
                "text": {"kind": "enter", "fx": "up"},
                "textGap": 200,
            },
        }
        resp = await client.put(url, headers=auth_headers, json={"style": sent})
        assert resp.status_code == 200, resp.text
        draft = (
            await client.get(f"{_URL}/{page['id']}/draft", headers=auth_headers)
        ).json()["data"]
        got = draft["sections"][0]["style"]
        assert got["pc"] == {"slideHeight": 0}
        assert got["mobile"] == {"slideHeight": 480}
        show = got["slideshow"]
        assert show["fx"] == "kenburns" and show["textGap"] == 200
        assert show["text"]["fx"] == "up"
        assert "loop" not in show and "drag" not in show
        # 빈 설정은 저장하지 않는다
        resp = await client.put(
            url, headers=auth_headers, json={"style": {"slideshow": {}}}
        )
        assert resp.status_code == 200
        draft = (
            await client.get(f"{_URL}/{page['id']}/draft", headers=auth_headers)
        ).json()["data"]
        assert draft["sections"][0]["style"] == {}
        bad = [
            {"pc": {"slideHeight": 100}},
            {"pc": {"slideHeight": 1300}},
            {"slideshow": {"fx": "cube"}},
            {"slideshow": {"speed": 100}},
            {"slideshow": {"auto": 16}},
            {"slideshow": {"arrows": "top"}},
            {"slideshow": {"pager": "thumbs"}},
            {"slideshow": {"text": {"kind": "scroll", "sfx": "grow"}}},
            {"slideshow": {"textGap": 900}},
            {"slideshow": {"color": "red"}},
        ]
        for value in bad:
            resp = await client.put(url, headers=auth_headers, json={"style": value})
            assert resp.status_code in (400, 422), value

    async def test_field_hover_saved_and_checked(
        self, client: AsyncClient, auth_headers: dict, pages_on: dict
    ):
        """마우스 올렸을 때 (T-410) — 4가지, 빈 값은 기본"""
        page = (await _create(client, auth_headers, "about")).json()["data"]
        sid = await _add_section(pages_on["id"], "about")
        url = f"/api/v1/sections/{sid}/style"
        sent = {"main_title": {"lift": 6, "scale": 102, "shadow": True, "darken": 8}}
        sent["items.0.image"] = {"scale": 110}
        resp = await client.put(
            url, headers=auth_headers, json={"style": {"hover": sent}}
        )
        assert resp.status_code == 200, resp.text
        want = {
            "main_title": {"lift": 6, "scale": 102, "shadow": True, "darken": 8},
            "items.0.image": {"lift": 0, "scale": 110, "shadow": False, "darken": 0},
        }
        draft = (
            await client.get(f"{_URL}/{page['id']}/draft", headers=auth_headers)
        ).json()["data"]
        assert draft["sections"][0]["style"] == {"hover": want}
        await publish_all(pages_on["id"])
        public = (await client.get(f"/api/public/site/{pages_on['slug']}")).json()
        found = next(s for s in public["data"]["sections"] if s["id"] == sid)
        assert found["style"]["hover"] == want
        bad = [
            {"main_title": {"lift": 41}},
            {"main_title": {"lift": -1}},
            {"main_title": {"scale": 99}},
            {"main_title": {"scale": 121}},
            {"main_title": {"darken": 50}},
            {"main_title": {"rotate": 5}},
            {'x"]{}': {"lift": 6}},
        ]
        for value in bad:
            resp = await client.put(
                url, headers=auth_headers, json={"style": {"hover": value}}
            )
            assert resp.status_code in (400, 422), value

    async def test_place_saved_and_public(
        self, client: AsyncClient, auth_headers: dict, pages_on: dict
    ):
        """얹은 자리 (T-384b) — PC · 휴대폰 따로, 폭 · 높이는 없으면 내용만큼"""
        page = (await _create(client, auth_headers, "about")).json()["data"]
        sid = await _add_section(pages_on["id"], "about")
        style = {
            "place": {
                "pc": {"x": 640, "y": 120, "w": 320},
                "mobile": {"x": 16, "y": 80, "w": 200, "h": 48},
            }
        }
        resp = await client.put(
            f"/api/v1/sections/{sid}/style", headers=auth_headers, json={"style": style}
        )
        assert resp.status_code == 200, resp.text
        draft = (
            await client.get(f"{_URL}/{page['id']}/draft", headers=auth_headers)
        ).json()["data"]
        assert draft["sections"][0]["style"] == style
        await publish_all(pages_on["id"])
        public = (await client.get(f"/api/public/site/{pages_on['slug']}")).json()
        found = next(s for s in public["data"]["sections"] if s["id"] == sid)
        assert found["style"]["place"]["pc"] == {"x": 640, "y": 120, "w": 320}

    async def test_other_tenant_and_login(
        self,
        client: AsyncClient,
        auth_headers: dict,
        pages_on: dict,
        tenant_b_headers: dict,  # noqa: F811
    ):
        sid = await _add_section(pages_on["id"], "home")
        url = f"/api/v1/sections/{sid}/style"
        body = {"style": {"pc": {"gap": 8}}}
        assert (
            await client.put(url, headers=tenant_b_headers, json=body)
        ).status_code == 404
        assert (await client.put(url, json=body)).status_code == 401
        missing = f"/api/v1/sections/{uuid.uuid4()}/style"
        assert (
            await client.put(missing, headers=auth_headers, json=body)
        ).status_code == 404


class TestNewWidgets:
    """새 위젯 텍스트 · 카드 그리드 · CTA · FAQ (T-273, PM-04)"""

    async def test_addable_with_starter_content(
        self, client: AsyncClient, auth_headers: dict, pages_on: dict
    ):
        limits = (
            await client.get("/api/v1/sections/limits", headers=auth_headers)
        ).json()["data"]
        types = {t["section_type"]: t["label"] for t in limits["addable_types"]}
        assert types["TEXT"] == "텍스트"
        assert types["CARD_GRID"] == "카드 그리드"
        assert types["CTA"] == "행동 유도 (CTA)"
        assert types["FAQ"] == "자주 묻는 질문"

        made = {}
        for kind in ("TEXT", "CARD_GRID", "CTA", "FAQ"):
            resp = await client.post(
                "/api/v1/sections", headers=auth_headers, json={"section_type": kind}
            )
            assert resp.status_code == 201, resp.text
            made[kind] = {
                s["field_key"]: (s["field_value"], s["value_type"])
                for s in resp.json()["data"]["settings"]
            }
        assert made["TEXT"]["body"][1] == "STRING"
        cards, kind = made["CARD_GRID"]["cards"]
        assert kind == "JSON"
        assert json.loads(cards)[0].keys() == {
            "title",
            "description",
            "image_url",
            "image_alt",
            "link_url",
        }
        assert made["CTA"]["cta_url"] == ("/", "STRING")
        faq = json.loads(made["FAQ"]["faq_items"][0])
        assert faq[0].keys() == {"question", "answer"}

    async def test_faq_accordion_style(
        self, client: AsyncClient, auth_headers: dict, pages_on: dict
    ):
        sid = (
            await client.post(
                "/api/v1/sections", headers=auth_headers, json={"section_type": "FAQ"}
            )
        ).json()["data"]["id"]
        resp = await client.put(
            f"/api/v1/sections/{sid}/style",
            headers=auth_headers,
            json={"style": {"pc": {"faqSingle": True, "faqFirstOpen": False}}},
        )
        assert resp.status_code == 200, resp.text
        # 저장은 초안 — 발행해야 공개 API 에 보인다 (T-275)
        await publish_all(pages_on["id"])
        public = (await client.get(f"/api/public/site/{pages_on['slug']}")).json()
        found = next(s for s in public["data"]["sections"] if s["id"] == sid)
        assert found["style"] == {"pc": {"faqSingle": True, "faqFirstOpen": False}}
        bad = await client.put(
            f"/api/v1/sections/{sid}/style",
            headers=auth_headers,
            json={"style": {"pc": {"faqSingle": "yes please"}}},
        )
        assert bad.status_code == 400


# ── 발행 · 발행 취소 · 발행 이력 (T-275, PM-06 · V3-11) ──────────────────────
# 섹션 저장은 초안만 바꾸고 공개 화면은 발행본만. 시스템 쓰기는 그 페이지를 바로 발행.

PUBLISH = f"{_URL}/publish"


async def _public_title(client: AsyncClient, slug: str, sid: str) -> str | None:
    data = (await client.get(f"/api/public/site/{slug}")).json()["data"]
    for s in data["sections"]:
        if s["id"] == sid:
            return next(
                (
                    x["field_value"]
                    for x in s["settings"]
                    if x["field_key"] == "main_title"
                ),
                None,
            )
    return None


async def _save_title(client: AsyncClient, headers: dict, sid: str, value: str) -> None:
    resp = await client.post(
        "/api/v1/edit/batch-save",
        headers=headers,
        json={"changes": [{"section_id": sid, "field": "main_title", "value": value}]},
    )
    assert resp.json()["data"]["saved_count"] == 1


async def _page_with_section(client: AsyncClient, headers: dict, tenant_id: str):
    page = (await _create(client, headers, "about")).json()["data"]
    sid = await _add_section(tenant_id, "about")
    first = await client.post(PUBLISH, headers=headers, json={"page_keys": ["about"]})
    assert first.status_code == 200, first.text
    return page, sid


class TestPublish:
    async def test_save_is_draft_until_publish(
        self, client: AsyncClient, auth_headers: dict, pages_on: dict
    ):
        slug = pages_on["slug"]
        _, sid = await _page_with_section(client, auth_headers, pages_on["id"])
        assert await _public_title(client, slug, sid) == "안녕하세요"

        await _save_title(client, auth_headers, sid, "초안 제목")
        # 저장해도 공개 화면은 그대로
        assert await _public_title(client, slug, sid) == "안녕하세요"
        listed = (await client.get(_URL, headers=auth_headers)).json()["data"]["pages"]
        about = next(p for p in listed if p["page_key"] == "about")
        assert about["publish_status"] == "changed"

        resp = await client.post(
            PUBLISH, headers=auth_headers, json={"page_keys": ["about"]}
        )
        assert resp.json()["data"]["published"] == ["about"]
        assert await _public_title(client, slug, sid) == "초안 제목"
        # 바뀐 것 없이 다시 발행하면 아무것도 하지 않는다
        again = await client.post(
            PUBLISH, headers=auth_headers, json={"page_keys": ["about"]}
        )
        assert again.json()["data"]["published"] == []

    async def test_home_without_page_row(
        self, client: AsyncClient, auth_headers: dict, test_tenant: dict
    ):
        """테마형 사업체는 홈 페이지 행이 없을 수 있다 — 그래도 홈 발행 (E2E 발견)"""
        sid = await _add_section(test_tenant["id"], "home")
        await _sql("DELETE FROM pages WHERE tenant_id = :t", {"t": test_tenant["id"]})
        resp = await client.post(
            PUBLISH, headers=auth_headers, json={"page_keys": ["home"]}
        )
        assert resp.status_code == 200, resp.text
        assert resp.json()["data"]["published"] == ["home"]
        by_section = await client.post(
            PUBLISH, headers=auth_headers, json={"section_ids": [sid]}
        )
        assert by_section.status_code == 200, by_section.text

    async def test_publish_by_section_ids(
        self, client: AsyncClient, auth_headers: dict, pages_on: dict
    ):
        """인라인 편집 [저장 후 발행] — 고친 섹션의 페이지"""
        _, sid = await _page_with_section(client, auth_headers, pages_on["id"])
        await _save_title(client, auth_headers, sid, "인라인")
        resp = await client.post(
            PUBLISH, headers=auth_headers, json={"section_ids": [sid]}
        )
        assert resp.json()["data"]["published"] == ["about"]
        assert await _public_title(client, pages_on["slug"], sid) == "인라인"

    async def test_draft_preview_shows_draft(
        self, client: AsyncClient, auth_headers: dict, pages_on: dict
    ):
        page, sid = await _page_with_section(client, auth_headers, pages_on["id"])
        await _save_title(client, auth_headers, sid, "미리보기 초안")
        token = (
            await client.post(f"{_URL}/{page['id']}/preview", headers=auth_headers)
        ).json()["data"]["token"]
        draft = (
            await client.get(f"/api/public/site/{pages_on['slug']}/draft/{token}")
        ).json()["data"]
        found = next(s for s in draft["sections"] if s["id"] == sid)
        assert found["settings"][0]["field_value"] == "미리보기 초안"

    async def test_bad_requests(
        self,
        client: AsyncClient,
        auth_headers: dict,
        pages_on: dict,
        viewer_headers: dict,  # noqa: F811
    ):
        assert (
            await client.post(
                PUBLISH, headers=auth_headers, json={"page_keys": ["nope"]}
            )
        ).status_code == 400
        assert (
            await client.post(PUBLISH, headers=auth_headers, json={})
        ).status_code == 400
        assert (
            await client.post(PUBLISH, json={"page_keys": ["home"]})
        ).status_code == 401
        viewer = await client.post(
            PUBLISH, headers=viewer_headers, json={"page_keys": ["home"]}
        )
        assert viewer.status_code == 403


class TestUnpublishAndHistory:
    async def test_previous_hide_and_history(
        self,
        client: AsyncClient,
        auth_headers: dict,
        pages_on: dict,
        tenant_b_headers: dict,  # noqa: F811
    ):
        slug = pages_on["slug"]
        page, sid = await _page_with_section(client, auth_headers, pages_on["id"])
        await _save_title(client, auth_headers, sid, "두 번째")
        await client.post(PUBLISH, headers=auth_headers, json={"page_keys": ["about"]})
        assert await _public_title(client, slug, sid) == "두 번째"

        url = f"{_URL}/{page['id']}/unpublish"
        resp = await client.post(url, headers=auth_headers, json={"mode": "previous"})
        assert resp.status_code == 200, resp.text
        assert await _public_title(client, slug, sid) == "안녕하세요"

        resp = await client.post(url, headers=auth_headers, json={"mode": "hide"})
        assert resp.status_code == 200
        assert await _public_title(client, slug, sid) is None
        # 이미 비공개면 할 것이 없다
        resp = await client.post(url, headers=auth_headers, json={"mode": "hide"})
        assert resp.status_code == 409

        history = (
            await client.get(f"{_URL}/{page['id']}/publications", headers=auth_headers)
        ).json()["data"]
        assert [(h["status"], h["version"]) for h in history] == [
            ("UNPUBLISHED", None),
            ("PUBLISHED", 1),
            ("PUBLISHED", 2),
            ("PUBLISHED", 1),
        ]
        assert history[1]["published_by_email"]
        listed = (await client.get(_URL, headers=auth_headers)).json()["data"]["pages"]
        assert next(p for p in listed if p["page_key"] == "about")[
            "publish_status"
        ] == ("unpublished")
        # 다시 발행하면 초안(두 번째)으로
        await client.post(PUBLISH, headers=auth_headers, json={"page_keys": ["about"]})
        assert await _public_title(client, slug, sid) == "두 번째"

        assert (
            await client.post(url, headers=tenant_b_headers, json={"mode": "hide"})
        ).status_code == 404
        assert (
            await client.get(
                f"{_URL}/{page['id']}/publications", headers=tenant_b_headers
            )
        ).status_code == 404
        missing = f"{_URL}/{uuid.uuid4()}/unpublish"
        assert (
            await client.post(missing, headers=auth_headers, json={"mode": "hide"})
        ).status_code == 404


class TestSystemWritesPublish:
    async def test_new_page_with_recipe_and_duplicate_are_live(
        self, client: AsyncClient, auth_headers: dict, pages_on: dict
    ):
        """페이지 만들기 · 복제는 바로 발행 — 공개 화면에 섹션이 있다"""
        page, sid = await _page_with_section(client, auth_headers, pages_on["id"])
        dup = await client.post(
            f"{_URL}/{page['id']}/duplicate",
            headers=auth_headers,
            json={"page_key": "about-copy", "title": "복사"},
        )
        assert dup.status_code in (200, 201), dup.text
        public = (await client.get(f"/api/public/site/{pages_on['slug']}")).json()[
            "data"
        ]
        keys = {s["page_key"] for s in public["sections"]}
        # 복제본은 숨김 페이지 — 공개 데이터에 섹션을 내보내지 않는다 (T-365)
        assert "about" in keys and "about-copy" not in keys
        shown = await client.patch(
            f"{_URL}/{dup.json()['data']['id']}",
            headers=auth_headers,
            json={"is_public": True},
        )
        assert shown.status_code == 200, shown.text
        public = (await client.get(f"/api/public/site/{pages_on['slug']}")).json()[
            "data"
        ]
        # 공개로 바꾸면 따로 발행하지 않아도 바로 보인다 — 복제할 때 발행해 두었다
        assert "about-copy" in {s["page_key"] for s in public["sections"]}
        assert sid
