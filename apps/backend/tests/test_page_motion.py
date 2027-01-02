"""스크롤 장면 · 페이지 전체 움직임 (T-415, 스튜디오 기획 16.5)."""

# ruff: noqa: F811 (픽스처 인자)

from httpx import AsyncClient

from app.schemas.section_style import SectionStyle
from app.services import template_style
from app.services.studio_command import STYLE_LOCKED
from tests.test_pages import (
    PUBLISH,
    _add_section,
    _create,
    pages_on,  # noqa: F401 (픽스처)
)
from tests.test_rls import tenant_b, tenant_b_headers  # noqa: F401 (픽스처)
from tests.test_tenant_viewer import viewer_headers  # noqa: F401 (픽스처)

MOTION = {
    "smooth": True,
    "smoothAmt": 70,
    "snap": True,
    "progress": True,
    "pcolor": "#FF0000",
    "trans": "stack",
}


def _url(page_id: str) -> str:
    return f"/api/v1/pages/{page_id}/motion"


async def _about(client: AsyncClient, headers: dict, tenant_id: str) -> dict:
    page = (await _create(client, headers, "about")).json()["data"]
    await _add_section(tenant_id, "about")
    first = await client.post(PUBLISH, headers=headers, json={"page_keys": ["about"]})
    assert first.status_code == 200, first.text
    return page


async def _public_motion(client: AsyncClient, slug: str) -> dict:
    data = (await client.get(f"/api/public/site/{slug}")).json()["data"]
    return next(p for p in data["pages"] if p["page_key"] == "about")["motion"]


class TestPageMotion:
    async def test_draft_until_page_publish(
        self, client: AsyncClient, auth_headers: dict, pages_on: dict
    ):
        page = await _about(client, auth_headers, pages_on["id"])
        view = (await client.get(_url(page["id"]), headers=auth_headers)).json()
        assert view["data"] == {"motion": {}, "published": {}, "has_draft": False}

        resp = await client.put(
            _url(page["id"]), json={"motion": MOTION}, headers=auth_headers
        )
        assert resp.status_code == 200, resp.text
        view = resp.json()["data"]
        assert view["has_draft"] is True
        assert view["motion"]["pcolor"] == "#FF0000"
        assert view["published"] == {}
        # 초안은 홈페이지에 안 나오고, 페이지 목록에는 '바뀜'
        assert await _public_motion(client, pages_on["slug"]) == {}
        listed = (await client.get("/api/v1/pages", headers=auth_headers)).json()
        about = next(p for p in listed["data"]["pages"] if p["page_key"] == "about")
        assert about["publish_status"] == "changed"

        # 섹션은 그대로여도 그 페이지 [발행] 으로 움직임이 공개된다
        done = await client.post(
            PUBLISH, headers=auth_headers, json={"page_keys": ["about"]}
        )
        assert done.json()["data"]["published"] == ["about"]
        assert await _public_motion(client, pages_on["slug"]) == MOTION
        view = (await client.get(_url(page["id"]), headers=auth_headers)).json()
        assert view["data"]["has_draft"] is False
        listed = (await client.get("/api/v1/pages", headers=auth_headers)).json()
        about = next(p for p in listed["data"]["pages"] if p["page_key"] == "about")
        assert about["publish_status"] == "published"

        # 공개본과 같은 값을 저장하면 초안 없음
        same = await client.put(
            _url(page["id"]), json={"motion": MOTION}, headers=auth_headers
        )
        assert same.json()["data"]["has_draft"] is False

    async def test_stored_drops_unused_and_discard(
        self, client: AsyncClient, auth_headers: dict, pages_on: dict
    ):
        page = await _about(client, auth_headers, pages_on["id"])
        resp = await client.put(
            _url(page["id"]),
            json={"motion": {"smooth": True, "progress": False, "pcolor": "#000000"}},
            headers=auth_headers,
        )
        # 꺼진 막대 색은 버리고, 세기는 처음 값
        assert resp.json()["data"]["motion"] == {"smooth": True, "smoothAmt": 50}
        resp = await client.put(
            _url(page["id"]),
            json={"motion": {"trans": "none"}},
            headers=auth_headers,
        )
        assert resp.json()["data"]["motion"] == {}
        resp = await client.delete(f"{_url(page['id'])}/draft", headers=auth_headers)
        assert resp.json()["data"]["has_draft"] is False

    async def test_preview_reads_draft(
        self, client: AsyncClient, auth_headers: dict, pages_on: dict
    ):
        page = await _about(client, auth_headers, pages_on["id"])
        await client.put(
            _url(page["id"]), json={"motion": MOTION}, headers=auth_headers
        )
        resp = await client.post(
            f"/api/v1/pages/{page['id']}/preview", json={}, headers=auth_headers
        )
        assert resp.status_code == 200, resp.text
        token = resp.json()["data"]["token"]
        site = (
            await client.get(f"/api/public/site/{pages_on['slug']}/draft/{token}")
        ).json()["data"]
        about = next(p for p in site["pages"] if p["page_key"] == "about")
        assert about["motion"]["trans"] == "stack"

    async def test_validation(
        self, client: AsyncClient, auth_headers: dict, pages_on: dict
    ):
        page = await _about(client, auth_headers, pages_on["id"])
        for bad in (
            {"smoothAmt": 5},
            {"smoothAmt": 101},
            {"pcolor": "red"},
            {"pcolor": "#fff;x"},
            {"trans": "spin"},
            {"shake": True},
        ):
            resp = await client.put(
                _url(page["id"]), json={"motion": bad}, headers=auth_headers
            )
            assert resp.status_code in (400, 422), (bad, resp.text)

    async def test_viewer_and_other_tenant(
        self,
        client: AsyncClient,
        auth_headers: dict,
        pages_on: dict,
        viewer_headers: dict,
        tenant_b_headers: dict,
    ):
        page = await _about(client, auth_headers, pages_on["id"])
        resp = await client.put(
            _url(page["id"]), json={"motion": MOTION}, headers=viewer_headers
        )
        assert resp.status_code == 403
        resp = await client.put(
            _url(page["id"]), json={"motion": MOTION}, headers=tenant_b_headers
        )
        assert resp.status_code == 404
        resp = await client.get(_url(page["id"]))
        assert resp.status_code == 401


class TestSectionScene:
    def test_scene_stored(self):
        cases = [
            ({"kind": "pin"}, {"kind": "pin", "len": 2}),
            (
                {"kind": "horizontal", "len": 4, "to": "#000000"},
                {"kind": "horizontal", "len": 4},
            ),
            ({"kind": "bgchange", "len": 3}, {"kind": "bgchange", "to": "#0f172a"}),
            (
                {"kind": "bgchange", "to": "#112233"},
                {"kind": "bgchange", "to": "#112233"},
            ),
            ({"kind": "reveal", "mobile": False}, {"kind": "reveal"}),
            (
                {"kind": "zoomout", "mobile": True},
                {"kind": "zoomout", "len": 2, "mobile": True},
            ),
            ({"kind": "count"}, {"kind": "count"}),
        ]
        for scene, stored in cases:
            got = SectionStyle.model_validate({"scene": scene}).stored()
            assert got == {"scene": stored}, scene

    async def test_scene_saved_in_draft(
        self, client: AsyncClient, auth_headers: dict, pages_on: dict
    ):
        page = await _about(client, auth_headers, pages_on["id"])
        draft = (
            await client.get(f"/api/v1/pages/{page['id']}/draft", headers=auth_headers)
        ).json()["data"]
        sid = draft["sections"][0]["id"]
        resp = await client.put(
            f"/api/v1/sections/{sid}/style",
            json={"style": {"scene": {"kind": "pin", "len": 4}}},
            headers=auth_headers,
        )
        assert resp.status_code == 200, resp.text
        draft = (
            await client.get(f"/api/v1/pages/{page['id']}/draft", headers=auth_headers)
        ).json()["data"]
        assert draft["sections"][0]["style"]["scene"] == {"kind": "pin", "len": 4}

    async def test_bad_scene(
        self, client: AsyncClient, auth_headers: dict, test_section: dict
    ):
        url = f"/api/v1/sections/{test_section['id']}/style"
        for scene in (
            {"kind": "spin"},
            {"kind": "pin", "len": 0},
            {"kind": "pin", "len": 6},
            {"kind": "bgchange", "to": "blue"},
            {"len": 2},
            {"kind": "pin", "extra": 1},
        ):
            resp = await client.put(
                url, json={"style": {"scene": scene}}, headers=auth_headers
            )
            assert resp.status_code in (400, 422), (scene, resp.text)

    def test_ai_cannot_change_scene(self):
        assert "scene" in STYLE_LOCKED

    def test_template_switch_carries_scene(self):
        pin = {"scene": {"kind": "pin", "len": 3}}
        out, dropped = template_style.compute(pin, "INTRO", "GALLERY")
        assert out["scene"] == {"kind": "pin", "len": 3}
        assert template_style.value_count(pin) == 1
        # 가로로 흘러가기는 같은 종류 블록끼리만
        side = {"scene": {"kind": "horizontal", "len": 2}}
        out, dropped = template_style.compute(side, "INTRO", "GALLERY")
        assert "scene" not in out
        assert dropped[0]["reason"] == template_style.REASON_SCENE
        out, _ = template_style.compute(side, "GALLERY", "GALLERY")
        assert out["scene"]["kind"] == "horizontal"
        # 저장 모양 검사를 그대로 거친다
        assert SectionStyle.model_validate(side).stored() == side
