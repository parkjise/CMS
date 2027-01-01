# ruff: noqa: F811 — 픽스처를 다른 테스트 파일에서 가져와 쓴다
"""T-387 블록 · 헤더 · 푸터 모양 고르기 (스튜디오 기획 13장).

- 같은 템플릿에 있는 모양만, 모양을 바꾸면 옮긴 글 거리는 지운다
- 새 모양의 빈 사진 칸에는 템플릿 예시 사진 (고객 사진은 그대로)
- 디자인 저장(PUT style)은 모양을 바꾸지 않는다
- 템플릿을 바꾸면 고른 모양 · 헤더 · 푸터 모양은 지우고, 되돌리면 돌아온다
"""

import json
import uuid

import pytest
from httpx import AsyncClient
from sqlalchemy import text

from app.core.security import create_access_token
from app.services import section_look
from tests.conftest import _TestSession  # type: ignore
from tests.test_code_layout import _sql
from tests.test_rls import tenant_b, tenant_b_headers  # noqa: F401 (픽스처)
from tests.test_template_carry import (
    _apply,
    _home,
    two_code_templates,  # noqa: F401 (픽스처)
)
from tests.test_template_style import _apply_keep
from tests.test_templates_code import _sections

FLOATING = "/api/v1/site-settings/floating"
SAMPLE = "/templates/test/intro.webp"
LOOKS = {
    "blocks": {
        "INTRO": {
            "default": "center",
            "looks": [
                {"key": "center", "label": "가운데", "tags": {}},
                {
                    "key": "split",
                    "label": "글 · 사진",
                    "tags": {},
                    "fill": {"image_url": SAMPLE},
                },
                {
                    "key": "grid",
                    "label": "사진 격자",
                    "tags": {},
                    "fill": {"photos": [{"image_url": SAMPLE, "caption": "홀"}]},
                },
            ],
        },
        # 모양이 하나뿐인 종류는 고를 수 없다
        "HERO_SLIDER": {"default": "basic", "looks": [{"key": "basic"}]},
    },
    "header": {"default": "basic", "looks": [{"key": "basic"}, {"key": "center"}]},
    "footer": {"default": "basic", "looks": [{"key": "basic"}, {"key": "simple"}]},
}


@pytest.fixture(autouse=True)
def _looks(monkeypatch):
    # 시험 템플릿 코드는 매번 달라 파일 대신 이 목록을 쓴다
    monkeypatch.setattr(section_look, "load_looks", lambda code: LOOKS)


def _url(section_id: str) -> str:
    return f"/api/v1/sections/{section_id}/look"


async def _intro(client: AsyncClient, headers: dict, templates: dict) -> str:
    await _apply(client, headers, templates["a"], "replace_with_sample")
    return _home(await _sections(client, headers), "INTRO")["id"]


async def _style(section_id: str) -> dict:
    rows = await _sql("SELECT style FROM sections WHERE id = :s", {"s": section_id})
    return rows[0]["style"] or {}


async def _setting(section_id: str, key: str) -> str | None:
    rows = await _sql(
        "SELECT field_value FROM section_settings WHERE section_id = :s"
        " AND field_key = :k",
        {"s": section_id, "k": key},
    )
    return rows[0]["field_value"] if rows else None


async def _look(client: AsyncClient, headers: dict, sid: str, look: str | None):
    return await client.put(_url(sid), json={"look": look}, headers=headers)


class TestChangeLook:
    async def test_change_clears_move_and_fills_sample(
        self, client: AsyncClient, auth_headers, two_code_templates
    ):
        intro = await _intro(client, auth_headers, two_code_templates)
        moved = {
            "move": {"title": {"pc": {"x": 40, "y": 0}}},
            "groups": [{"id": "g1", "dir": "h", "gap": 0, "fields": ["title", "desc"]}],
            "pc": {"gap": 8},
        }
        resp = await client.put(
            f"/api/v1/sections/{intro}/style",
            json={"style": moved},
            headers=auth_headers,
        )
        assert resp.status_code == 200, resp.text

        resp = await _look(client, auth_headers, intro, "split")
        assert resp.status_code == 200, resp.text
        style = await _style(intro)
        assert style["look"] == "split"
        # 칸 자리가 달라져 옮긴 거리는 지우고, 다른 디자인 값은 그대로
        assert "move" not in style and "groups" not in style
        assert style["pc"] == {"gap": 8}
        assert await _setting(intro, "image_url") == SAMPLE

    async def test_list_sample_is_json(
        self, client: AsyncClient, auth_headers, two_code_templates
    ):
        intro = await _intro(client, auth_headers, two_code_templates)
        assert (await _look(client, auth_headers, intro, "grid")).status_code == 200
        photos = json.loads(await _setting(intro, "photos") or "[]")
        assert photos == [{"image_url": SAMPLE, "caption": "홀"}]

    async def test_customer_photo_kept(
        self, client: AsyncClient, auth_headers, two_code_templates
    ):
        intro = await _intro(client, auth_headers, two_code_templates)
        await _sql(
            "INSERT INTO section_settings (id, tenant_id, section_id, field_key,"
            " field_value, value_type, is_sample, created_at, updated_at)"
            " SELECT :id, tenant_id, id, 'image_url', '/my.jpg', 'STRING', false,"
            " now(), now() FROM sections WHERE id = :s",
            {"id": str(uuid.uuid4()), "s": intro},
        )
        assert (await _look(client, auth_headers, intro, "split")).status_code == 200
        assert await _setting(intro, "image_url") == "/my.jpg"

    async def test_default_or_null_resets(
        self, client: AsyncClient, auth_headers, two_code_templates
    ):
        intro = await _intro(client, auth_headers, two_code_templates)
        await _look(client, auth_headers, intro, "split")
        assert (await _look(client, auth_headers, intro, "center")).status_code == 200
        assert "look" not in await _style(intro)
        await _look(client, auth_headers, intro, "split")
        assert (await _look(client, auth_headers, intro, None)).status_code == 200
        assert "look" not in await _style(intro)
        # 되돌려도 넣어 둔 사진은 지우지 않는다
        assert await _setting(intro, "image_url") == SAMPLE

    async def test_unknown_look(
        self, client: AsyncClient, auth_headers, two_code_templates
    ):
        intro = await _intro(client, auth_headers, two_code_templates)
        assert (await _look(client, auth_headers, intro, "zigzag")).status_code == 400
        # 형식이 틀린 이름 (CSS 클래스에 들어간다)
        resp = await _look(client, auth_headers, intro, "Bad Look")
        assert resp.status_code in (400, 422)

    async def test_block_without_looks(
        self, client: AsyncClient, auth_headers, two_code_templates
    ):
        await _intro(client, auth_headers, two_code_templates)
        hero = _home(await _sections(client, auth_headers), "HERO_SLIDER")["id"]
        assert (await _look(client, auth_headers, hero, "basic")).status_code == 400

    async def test_not_found_and_auth(
        self,
        client: AsyncClient,
        auth_headers,
        two_code_templates,
        tenant_b_headers,
    ):
        intro = await _intro(client, auth_headers, two_code_templates)
        missing = str(uuid.uuid4())
        assert (await _look(client, auth_headers, missing, "split")).status_code == 404
        assert (
            await client.put(_url(intro), json={"look": "split"})
        ).status_code == 401
        # 다른 사업체의 블록은 보이지 않는다 (RLS)
        resp = await _look(client, tenant_b_headers, intro, "split")
        assert resp.status_code == 404

    async def test_viewer_cannot_change(
        self, client: AsyncClient, test_user: dict, auth_headers, two_code_templates
    ):
        intro = await _intro(client, auth_headers, two_code_templates)
        token = create_access_token(
            user_id=uuid.UUID(test_user["id"]),
            tenant_id=uuid.UUID(test_user["tenant_id"]),
            role="TENANT_VIEWER",
        )
        async with _TestSession() as session:
            await session.execute(
                text("SELECT set_config('app.is_super_admin', 'true', true)")
            )
            await session.execute(
                text("UPDATE users SET role = 'TENANT_VIEWER' WHERE id = :i"),
                {"i": test_user["id"]},
            )
            await session.commit()
        viewer = {"Authorization": f"Bearer {token}"}
        assert (await _look(client, viewer, intro, "split")).status_code == 403


class TestStyleSaveKeepsLook:
    async def test_put_style_does_not_change_look(
        self, client: AsyncClient, auth_headers, two_code_templates
    ):
        intro = await _intro(client, auth_headers, two_code_templates)
        await _look(client, auth_headers, intro, "split")
        resp = await client.put(
            f"/api/v1/sections/{intro}/style",
            json={"style": {"pc": {"columns": 2, "limit": 6}, "look": "grid"}},
            headers=auth_headers,
        )
        assert resp.status_code == 200, resp.text
        style = await _style(intro)
        assert style["look"] == "split"
        assert style["pc"] == {"columns": 2, "limit": 6}

    async def test_limit_range(
        self, client: AsyncClient, auth_headers, two_code_templates
    ):
        intro = await _intro(client, auth_headers, two_code_templates)
        resp = await client.put(
            f"/api/v1/sections/{intro}/style",
            json={"style": {"mobile": {"limit": 30}}},
            headers=auth_headers,
        )
        assert resp.status_code in (400, 422)


class TestTemplateSwitch:
    async def test_look_cleared_when_coming_back(
        self, client: AsyncClient, auth_headers, two_code_templates
    ):
        intro = await _intro(client, auth_headers, two_code_templates)
        await _look(client, auth_headers, intro, "split")
        await _apply_keep(client, auth_headers, two_code_templates["b"], True)
        b_intro = _home(await _sections(client, auth_headers), "INTRO")["id"]
        # 새 템플릿 블록은 기본 모양 (유지를 골라도 모양은 옮기지 않는다)
        assert "look" not in await _style(b_intro)
        await _apply_keep(client, auth_headers, two_code_templates["a"], False)
        assert "look" not in await _style(intro)

    async def test_chrome_cleared_and_rollback_restores(
        self, client: AsyncClient, auth_headers, two_code_templates
    ):
        await _apply(client, auth_headers, two_code_templates["a"], "keep")
        body = {
            "layout": {
                "chrome": {"header": "center", "footer": "simple"},
                "header": {"bg": "#123456", "hiddenPages": ["about"]},
                "footer": {"bg": "#222222"},
                "dock": {"gap": 20},
            }
        }
        resp = await client.put(FLOATING, json=body, headers=auth_headers)
        assert resp.status_code == 200, resp.text
        assert (
            await client.post(f"{FLOATING}/publish", headers=auth_headers)
        ).status_code == 200

        await _apply_keep(client, auth_headers, two_code_templates["b"], False)
        view = (await client.get(FLOATING, headers=auth_headers)).json()["data"]
        assert view["layout"]["chrome"] is None
        # 헤더 디자인(T-413a)은 사이트에 남는다
        assert view["layout"]["header"]["bg"] == "#123456"
        assert view["layout"]["header"]["hiddenPages"] == ["about"]
        assert view["layout"]["footer"]["bg"] == "#222222"
        assert view["layout"]["dock"]["gap"] == 20

        resp = await client.post("/api/v1/templates/rollback", headers=auth_headers)
        assert resp.status_code == 200, resp.text
        view = (await client.get(FLOATING, headers=auth_headers)).json()["data"]
        assert view["layout"]["chrome"] == {"header": "center", "footer": "simple"}


class TestChrome:
    async def test_unknown_chrome(
        self, client: AsyncClient, auth_headers, two_code_templates
    ):
        await _apply(client, auth_headers, two_code_templates["a"], "keep")
        body = {"layout": {"chrome": {"header": "zigzag"}}}
        resp = await client.put(FLOATING, json=body, headers=auth_headers)
        assert resp.status_code == 400

    async def test_public_site_gets_published_chrome(
        self, client: AsyncClient, auth_headers, test_tenant, two_code_templates
    ):
        await _apply(client, auth_headers, two_code_templates["a"], "keep")
        body = {"layout": {"chrome": {"header": "center"}}}
        await client.put(FLOATING, json=body, headers=auth_headers)
        public = f"/api/public/site/{test_tenant['slug']}"
        site = (await client.get(public)).json()["data"]
        # 초안은 공개 사이트에 안 나온다
        layout = (site["site_settings"] or {}).get("floating_layout") or {}
        assert layout.get("chrome") is None
        await client.post(f"{FLOATING}/publish", headers=auth_headers)
        site = (await client.get(public)).json()["data"]
        chrome = site["site_settings"]["floating_layout"]["chrome"]
        assert chrome["header"] == "center"


def _layout(section: dict) -> str | None:
    return (section.get("settings") or {}).get("layout")


@pytest.mark.parametrize("code", ["TPL_OLIVA", "TPL_DYNA", "TPL_LUMA"])
def test_real_looks_files_are_valid(code):
    """실제 모양 파일 (T-387a · b) — 이름 형식 · 기본 모양 · 메인에 있는 종류"""
    from app.data.template_samples import load_looks, load_sample
    from app.schemas.section_style import LOOK_KEY

    looks = load_looks(code)
    kinds = {
        section_look.kind_key(s["section_type"], _layout(s))
        for s in load_sample(code)["pages"]["home"]
    }
    groups = [*looks["blocks"].values(), looks["header"], looks["footer"]]
    for group in groups:
        keys = [look["key"] for look in group["looks"]]
        assert len(keys) >= 2 and len(set(keys)) == len(keys)
        assert group["default"] in keys
        assert all(LOOK_KEY.match(key) for key in keys)
        # 예시 사진은 기본 모양에 두지 않는다 — 기본 모양은 지금 화면 그대로
        default = next(x for x in group["looks"] if x["key"] == group["default"])
        assert "fill" not in default
    for kind in looks["blocks"]:
        assert kind in kinds, kind


class TestAvailableLooks:
    """GET /sections/looks — 스튜디오 [디자인 교체] 목록 (T-388)"""

    async def test_lists_current_template_without_fill(
        self, client: AsyncClient, auth_headers, two_code_templates
    ):
        templates = two_code_templates
        await _apply(client, auth_headers, templates["a"], "replace_with_sample")
        resp = await client.get("/api/v1/sections/looks", headers=auth_headers)
        assert resp.status_code == 200, resp.text
        data = resp.json()["data"]
        assert data["code"]
        # 모양이 하나뿐인 종류는 빼고, 예시 값(fill)은 보내지 않는다
        assert list(data["blocks"]) == ["INTRO"]
        intro = data["blocks"]["INTRO"]
        assert intro["default"] == "center"
        assert [look["key"] for look in intro["looks"]] == ["center", "split", "grid"]
        assert all("fill" not in look for look in intro["looks"])
        assert [look["key"] for look in data["footer"]["looks"]] == ["basic", "simple"]

    async def test_no_code_template(self, client: AsyncClient, auth_headers):
        resp = await client.get("/api/v1/sections/looks", headers=auth_headers)
        assert resp.status_code == 200, resp.text
        data = resp.json()["data"]
        assert data["blocks"] == {} and data["header"] is None

    async def test_unauthorized(self, client: AsyncClient):
        resp = await client.get("/api/v1/sections/looks")
        assert resp.status_code == 401
