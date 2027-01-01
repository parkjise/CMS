"""떠 있는 요소 위치 (T-379, 스튜디오 기획 5장 · 7장) — 초안 · 공개 · 공개 API."""

# ruff: noqa: F811 (픽스처 인자)

import uuid

from httpx import AsyncClient
from sqlalchemy import text

from app.core.security import create_access_token
from tests.conftest import _TestSession  # type: ignore
from tests.test_content_types import contents_on  # noqa: F401 (픽스처)
from tests.test_rls import tenant_b, tenant_b_headers  # noqa: F401 (픽스처)
from tests.test_team_roles import _approval, _member

URL = "/api/v1/site-settings/floating"
POPUPS = "/api/v1/site-settings/popups"

QUICK = {"x_edge": "right", "x": 24, "y_edge": "top", "y": 40, "y_unit": "%"}
PHONE = {"x_edge": "right", "x": 12, "y_edge": "bottom", "y": 16}


def _layout(**items) -> dict:
    return {"grouped": True, "items": items}


async def _popup(client: AsyncClient, headers: dict, title: str = "겨울") -> dict:
    resp = await client.post(
        POPUPS,
        json={"title": title, "image_url": "https://cdn.example.com/p.webp"},
        headers=headers,
    )
    assert resp.status_code == 201, resp.text
    return resp.json()["data"]


async def _public(client: AsyncClient, slug: str) -> dict:
    resp = await client.get(f"/api/public/site/{slug}")
    assert resp.status_code == 200, resp.text
    return resp.json()["data"]


async def _save(client: AsyncClient, headers: dict, body: dict) -> dict:
    resp = await client.put(URL, json=body, headers=headers)
    assert resp.status_code == 200, resp.text
    return resp.json()["data"]


class TestFloatingDraft:
    async def test_empty_view_is_template_default(
        self, client: AsyncClient, auth_headers: dict
    ):
        view = (await client.get(URL, headers=auth_headers)).json()["data"]
        assert view == {
            "layout": {
                "grouped": True,
                "items": {},
                "consult_link": None,
                "quick_menu": None,
                "chrome": None,
                "header": None,
                "footer": None,
                "dock": None,
            },
            "published": None,
            "has_draft": False,
            "popups": [],
        }

    async def test_draft_stays_off_public_until_publish(
        self, client: AsyncClient, auth_headers: dict, test_tenant: dict
    ):
        slug = test_tenant["slug"]
        popup = await _popup(client, auth_headers)
        await _public(client, slug)  # 캐시에 넣어 둔다

        view = await _save(
            client,
            auth_headers,
            {
                "layout": _layout(
                    quick_menu={"pc": QUICK, "mobile": PHONE},
                    buttons={"hidden_pages": ["about", "about"]},
                ),
                "popups": {
                    popup["id"]: {
                        "pc": {"x_edge": "left", "x": 40, "y_edge": "top", "y": 80},
                        "size": "large",
                        "mobile": "sheet",
                    }
                },
            },
        )
        assert view["has_draft"] is True
        assert view["published"] is None
        quick = view["layout"]["items"]["quick_menu"]
        assert quick["pc"] == {**QUICK, "x_unit": "px"}
        assert quick["mobile"]["y"] == 16
        # 같은 페이지는 한 번만
        assert view["layout"]["items"]["buttons"]["hidden_pages"] == ["about"]
        assert view["popups"][0]["layout"]["size"] == "large"
        assert view["popups"][0]["published"] is None

        # 공개 사이트는 그대로 — 템플릿 기본 자리 (초안 저장은 캐시도 그대로)
        site = await _public(client, slug)
        assert (site["site_settings"] or {}).get("floating_layout") is None
        assert site["popups"][0]["layout"] is None

        resp = await client.post(f"{URL}/publish", headers=auth_headers)
        assert resp.status_code == 200, resp.text
        assert resp.json()["data"] == {"changed": True}

        # 공개하면 캐시를 비워 바로 보인다
        site = await _public(client, slug)
        floating = site["site_settings"]["floating_layout"]
        assert floating["items"]["quick_menu"]["pc"]["x"] == 24
        assert site["popups"][0]["layout"] == {
            "pc": {
                "x_edge": "left",
                "x": 40,
                "x_unit": "px",
                "y_edge": "top",
                "y": 80,
                "y_unit": "px",
            },
            "size": "large",
            "mobile": "sheet",
        }
        view = (await client.get(URL, headers=auth_headers)).json()["data"]
        assert view["has_draft"] is False
        assert view["published"] == view["layout"]

        # 바뀐 게 없으면 changed False
        await _save(client, auth_headers, {"layout": view["published"]})
        again = await client.post(f"{URL}/publish", headers=auth_headers)
        assert again.json()["data"] == {"changed": False}

    async def test_discard_draft(self, client: AsyncClient, auth_headers: dict):
        popup = await _popup(client, auth_headers)
        await _save(client, auth_headers, {"layout": _layout(kakao={"pc": QUICK})})
        await client.post(f"{URL}/publish", headers=auth_headers)
        await _save(
            client,
            auth_headers,
            {"layout": _layout(), "popups": {popup["id"]: {"size": "small"}}},
        )
        resp = await client.delete(f"{URL}/draft", headers=auth_headers)
        assert resp.status_code == 200, resp.text
        view = resp.json()["data"]
        # 공개본으로 돌아간다
        assert view["has_draft"] is False
        assert view["layout"]["items"]["kakao"]["pc"]["x"] == 24
        assert view["popups"][0]["layout"]["size"] == "medium"

    async def test_draft_preview_draws_draft(
        self,
        client: AsyncClient,
        auth_headers: dict,
        test_tenant: dict,
        test_section: dict,
    ):
        popup = await _popup(client, auth_headers)
        await _save(
            client,
            auth_headers,
            {
                "layout": _layout(top={"mobile": PHONE}),
                "popups": {popup["id"]: {"mobile": "sheet"}},
            },
        )
        resp = await client.post(
            f"/api/v1/sections/{test_section['id']}/preview",
            json={"settings": []},
            headers=auth_headers,
        )
        assert resp.status_code == 200, resp.text
        token = resp.json()["data"]["token"]
        site = (
            await client.get(f"/api/public/site/{test_tenant['slug']}/draft/{token}")
        ).json()["data"]
        floating = site["site_settings"]["floating_layout"]
        assert floating["items"]["top"]["mobile"]["x"] == 12
        assert site["popups"][0]["layout"]["mobile"] == "sheet"

    async def test_validation(self, client: AsyncClient, auth_headers: dict):
        bad = [
            {"layout": _layout(quick_menu={"pc": {**QUICK, "y": 140}})},  # % > 100
            {"layout": _layout(quick_menu={"pc": {**QUICK, "x": -1}})},
            {"layout": _layout(quick_menu={"pc": {**QUICK, "x": 5000}})},
            {"layout": _layout(quick_menu={"pc": {**QUICK, "x_edge": "up"}})},
            {"layout": _layout(sidebar={})},  # 모르는 요소
            {"layout": _layout(kakao={"hidden_pages": ["../x"]})},
            {"layout": {"items": {}, "color": "red"}},
            {"layout": _layout(), "popups": {str(uuid.uuid4()): {"size": "huge"}}},
        ]
        for body in bad:
            resp = await client.put(URL, json=body, headers=auth_headers)
            assert resp.status_code in (400, 422), (body, resp.text)
        # 없는 팝업
        resp = await client.put(
            URL,
            json={"layout": _layout(), "popups": {str(uuid.uuid4()): {}}},
            headers=auth_headers,
        )
        assert resp.status_code == 404


class TestFloatingAccess:
    async def test_unauthenticated(self, client: AsyncClient):
        assert (await client.get(URL)).status_code == 401
        assert (await client.post(f"{URL}/publish")).status_code == 401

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
        assert (await client.get(URL, headers=viewer)).status_code == 200
        resp = await client.put(URL, json={"layout": _layout()}, headers=viewer)
        assert resp.status_code == 403

    async def test_other_tenant_isolated(
        self,
        client: AsyncClient,
        auth_headers: dict,
        tenant_b_headers: dict,
    ):
        popup = await _popup(client, auth_headers)
        await _save(client, auth_headers, {"layout": _layout(kakao={"pc": QUICK})})
        others = (await client.get(URL, headers=tenant_b_headers)).json()["data"]
        assert others["has_draft"] is False
        assert others["popups"] == []
        # 다른 사업체 팝업 id 로는 저장하지 못한다
        resp = await client.put(
            URL,
            json={"layout": _layout(), "popups": {popup["id"]: {"size": "small"}}},
            headers=tenant_b_headers,
        )
        assert resp.status_code == 404
        # 다른 사업체가 공개해도 내 초안은 그대로
        await client.post(f"{URL}/publish", headers=tenant_b_headers)
        mine = (await client.get(URL, headers=auth_headers)).json()["data"]
        assert mine["has_draft"] is True
        assert mine["published"] is None

    async def test_content_roles_cannot_move(
        self, client: AsyncClient, auth_headers: dict, contents_on: dict
    ):
        """사이트 설정과 같이 관리자만 — 작성자 · 발행자는 보기만."""
        for role in ("TENANT_EDITOR", "TENANT_PUBLISHER"):
            member = await _member(client, auth_headers, contents_on, role)
            resp = await client.put(
                URL,
                json={"layout": _layout(top={"pc": QUICK})},
                headers=member["headers"],
            )
            assert resp.status_code == 403
            assert resp.json()["error"]["code"] == "FORBIDDEN"
            resp = await client.post(f"{URL}/publish", headers=member["headers"])
            assert resp.status_code == 403
        # 승인 흐름을 켜도 관리자는 공개한다
        await _approval(client, auth_headers, True)
        await _save(client, auth_headers, {"layout": _layout(top={"pc": QUICK})})
        done = await client.post(f"{URL}/publish", headers=auth_headers)
        assert done.json()["data"] == {"changed": True}


class TestFloatingButtons:
    """전화 · 상담 버튼 켜기와 상담 링크 (T-380a)."""

    async def test_enabled_and_consult_link(
        self, client: AsyncClient, auth_headers: dict, test_tenant: dict
    ):
        body = {
            "layout": {
                **_layout(call={"enabled": True}, top={"enabled": False}),
                "consult_link": " page:consult ",
            }
        }
        view = await _save(client, auth_headers, body)
        assert view["layout"]["consult_link"] == "page:consult"
        assert view["layout"]["items"]["call"]["enabled"] is True
        assert view["layout"]["items"]["top"]["enabled"] is False
        await client.post(f"{URL}/publish", headers=auth_headers)
        site = await _public(client, test_tenant["slug"])
        floating = site["site_settings"]["floating_layout"]
        assert floating["consult_link"] == "page:consult"
        assert floating["items"]["call"]["enabled"] is True

    async def test_consult_link_rejects_scripts(
        self, client: AsyncClient, auth_headers: dict
    ):
        for link in ("javascript:alert(1)", "//evil.example.com", "page:../x"):
            resp = await client.put(
                URL,
                json={"layout": {**_layout(), "consult_link": link}},
                headers=auth_headers,
            )
            assert resp.status_code in (400, 422), (link, resp.text)
        # 비우면 버튼 없음
        view = await _save(
            client, auth_headers, {"layout": {**_layout(), "consult_link": "  "}}
        )
        assert view["layout"]["consult_link"] is None


class TestQuickMenuButtons:
    """퀵메뉴 버튼 고르기 · 순서 · 방향 (T-380b)."""

    def _body(self, **quick) -> dict:
        return {"layout": {**_layout(), "quick_menu": quick}}

    async def test_save_and_public(
        self, client: AsyncClient, auth_headers: dict, test_tenant: dict
    ):
        quick = {
            "direction": "horizontal",
            "buttons": [
                {"key": "consult", "label": " 상담 "},
                {"key": "reserve", "href": "page:reservation"},
                {"key": "link", "label": "블로그", "href": "https://blog.example.com"},
                {"key": "top"},
            ],
        }
        view = await _save(client, auth_headers, self._body(**quick))
        saved = view["layout"]["quick_menu"]
        assert saved["direction"] == "horizontal"
        assert [b["key"] for b in saved["buttons"]] == [
            "consult",
            "reserve",
            "link",
            "top",
        ]
        assert saved["buttons"][0]["label"] == "상담"
        await client.post(f"{URL}/publish", headers=auth_headers)
        site = await _public(client, test_tenant["slug"])
        public = site["site_settings"]["floating_layout"]["quick_menu"]
        assert public["buttons"][1]["href"] == "page:reservation"

    async def test_validation(self, client: AsyncClient, auth_headers: dict):
        bad = [
            {"buttons": []},
            {"buttons": [{"key": "top"}] * 2},  # 같은 버튼 두 번
            {"buttons": [{"key": "reserve"}]},  # 열 곳 없음
            {"buttons": [{"key": "link", "href": "/x"}]},  # 이름 없음
            {"buttons": [{"key": "link", "label": "x", "href": "javascript:1"}]},
            {"buttons": [{"key": "chat"}]},
            {"buttons": [{"key": "call", "label": "열한글자가넘는긴이름이에요"}]},
            {"buttons": [{"key": "call"}], "direction": "diagonal"},
            {
                "buttons": [
                    {"key": "link", "label": str(i), "href": "/x"} for i in range(9)
                ]
            },
        ]
        for quick in bad:
            resp = await client.put(URL, json=self._body(**quick), headers=auth_headers)
            assert resp.status_code in (400, 422), (quick, resp.text)
        # 직접 링크는 여러 개 된다
        links = [{"key": "link", "label": str(i), "href": "/x"} for i in range(3)]
        await _save(client, auth_headers, self._body(buttons=links))


class TestHeaderStyle:
    """헤더 디자인 (T-413a) — 초안 · 발행, 값 검사, 템플릿을 바꿔도 남기"""

    async def test_header_saved_drafted_and_published(
        self, client: AsyncClient, auth_headers: dict, test_tenant: dict
    ):
        header = {
            "place": "above",
            "sticky": False,
            "scrolledBg": "#ffffffee",
            "scrolledShadow": True,
            "shape": "full",
            "height": 72,
            "mobileHeight": 56,
            "margin": 0,
            "bg": "#112233",
            "color": "#ffffff",
            "menuColor": "#ffcc00",
            "line": True,
            "shadow": "sm",
            "logoHeight": 40,
            "menuAlign": "center",
            "notice": {
                "text": "  1월  휴무   안내 ",
                "bg": "#000",
                "href": "page:notice",
            },
            "mobileMenu": "full",
            "anim": "down",
            "hiddenPages": ["about", "about", "company/history"],
        }
        view = await _save(
            client, auth_headers, {"layout": {**_layout(), "header": header}}
        )
        got = view["layout"]["header"]
        assert got["notice"]["text"] == "1월 휴무 안내"
        assert got["hiddenPages"] == ["about", "company/history"]
        assert got["menuAlign"] == "center"
        site = await _public(client, test_tenant["slug"])
        assert (site["site_settings"] or {}).get("floating_layout") is None
        resp = await client.post(f"{URL}/publish", headers=auth_headers)
        assert resp.json()["data"] == {"changed": True}
        site = await _public(client, test_tenant["slug"])
        assert site["site_settings"]["floating_layout"]["header"]["bg"] == "#112233"

    async def test_header_validation(self, client: AsyncClient, auth_headers: dict):
        bad = [
            {"place": "float"},
            {"height": 20},
            {"mobileHeight": 200},
            {"margin": 100},
            {"bg": "red"},
            {"menuColor": "#12"},
            {"shape": "circle"},
            {"logoHeight": 500},
            {"notice": {"text": "가" * 81}},
            {"notice": {"text": "a", "href": "javascript:alert(1)"}},
            {"mobileMenu": "drop"},
            {"hiddenPages": ["../x"]},
            {"unknown": 1},
        ]
        for value in bad:
            resp = await client.put(
                URL,
                json={"layout": {**_layout(), "header": value}},
                headers=auth_headers,
            )
            assert resp.status_code in (400, 422), value


class TestFooterDock:
    """푸터 · 떠 있는 버튼 묶음 디자인 (T-413b)"""

    async def test_saved_and_published(
        self, client: AsyncClient, auth_headers: dict, test_tenant: dict
    ):
        body = {
            "layout": {
                **_layout(),
                "footer": {
                    "bg": "#101010",
                    "color": "#eeeeee",
                    "show": {"terms": False, "sns": True},
                },
                "dock": {"gap": 12, "mobileBar": False},
            }
        }
        view = await _save(client, auth_headers, body)
        assert view["layout"]["footer"]["show"]["terms"] is False
        assert view["layout"]["footer"]["show"]["company"] is None
        assert view["layout"]["dock"] == {"gap": 12, "mobileBar": False}
        resp = await client.post(f"{URL}/publish", headers=auth_headers)
        assert resp.json()["data"] == {"changed": True}
        site = await _public(client, test_tenant["slug"])
        floating = site["site_settings"]["floating_layout"]
        assert floating["footer"]["bg"] == "#101010"
        assert floating["dock"]["gap"] == 12

    async def test_validation(self, client: AsyncClient, auth_headers: dict):
        bad = [
            {"footer": {"bg": "black"}},
            {"footer": {"show": {"map": False}}},
            {"footer": {"shape": "line"}},
            {"dock": {"gap": 41}},
            {"dock": {"gap": -1}},
            {"dock": {"side": "left"}},
        ]
        for value in bad:
            resp = await client.put(
                URL, json={"layout": {**_layout(), **value}}, headers=auth_headers
            )
            assert resp.status_code in (400, 422), value
