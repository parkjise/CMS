"""저장한 스타일 (T-414, 스튜디오 기획 16.3) — 초안 · 발행 · 쓰는 곳 수 · 연결 검사."""

# ruff: noqa: F811 (픽스처 인자)

import copy

from httpx import AsyncClient

from app.services.saved_styles import count_usage, entry_links
from tests.test_content_types import contents_on  # noqa: F401 (픽스처)
from tests.test_rls import tenant_b, tenant_b_headers  # noqa: F401 (픽스처)
from tests.test_team_roles import _member

URL = "/api/v1/site-settings/saved-styles"
FLOATING = "/api/v1/site-settings/floating"

STYLES = {
    "colors": [
        {"id": "c1", "name": "주 색", "value": "#1D4ED8"},
        {"id": "c2", "name": "보조 색", "value": "#0f172a"},
        {"id": "c3", "name": "바탕", "value": "#ffffff"},
        {"id": "c4", "name": "강조", "value": "#f59e0b"},
    ],
    "texts": [
        {
            "id": "title",
            "name": "큰 제목",
            "font": "sans",
            "size": 56,
            "mobileSize": 32,
            "weight": 700,
            "lineHeight": 68,
            "letterSpacing": -1,
            "color": "@c2",
        },
        {
            "id": "heading",
            "name": "중간 제목",
            "font": "sans",
            "size": 36,
            "mobileSize": 24,
            "weight": 700,
            "lineHeight": 46,
            "letterSpacing": -0.5,
            "color": "#111111",
        },
        {
            "id": "body",
            "name": "본문",
            "font": "sans",
            "size": 16,
            "mobileSize": 15,
            "weight": 400,
            "lineHeight": 26,
            "letterSpacing": 0,
            "color": "#333333",
        },
        {
            "id": "small",
            "name": "작은 글",
            "font": "sans",
            "size": 13,
            "mobileSize": 12,
            "weight": 400,
            "lineHeight": 20,
            "letterSpacing": 0,
            "color": "#666666",
        },
    ],
}


async def _save(client: AsyncClient, headers: dict, styles: dict) -> dict:
    resp = await client.put(URL, json={"styles": styles}, headers=headers)
    assert resp.status_code == 200, resp.text
    return resp.json()["data"]


async def _public(client: AsyncClient, slug: str) -> dict:
    resp = await client.get(f"/api/public/site/{slug}")
    assert resp.status_code == 200, resp.text
    return resp.json()["data"]["site_settings"]


class TestSavedStylesDraft:
    async def test_empty_then_draft_then_publish(
        self, client: AsyncClient, auth_headers: dict, test_tenant: dict
    ):
        view = (await client.get(URL, headers=auth_headers)).json()["data"]
        assert view["styles"] is None
        assert view["published"] is None
        assert view["has_draft"] is False
        assert view["usage"] == dict.fromkeys(
            ("c1", "c2", "c3", "c4", "title", "heading", "body", "small"), 0
        )

        view = await _save(client, auth_headers, STYLES)
        assert view["styles"]["colors"][0]["value"] == "#1d4ed8"  # 소문자로
        assert view["published"] is None
        assert view["has_draft"] is True
        # 초안은 홈페이지에 안 나온다 — 떠 있는 요소 [발행] 확인 창에도 초안으로 잡힌다
        floating = (await client.get(FLOATING, headers=auth_headers)).json()["data"]
        assert floating["has_draft"] is True

        site = await _public(client, test_tenant["slug"])
        assert site.get("saved_styles") is None

        done = await client.post(f"{FLOATING}/publish", headers=auth_headers)
        assert done.json()["data"] == {"changed": True}
        view = (await client.get(URL, headers=auth_headers)).json()["data"]
        assert view["has_draft"] is False
        assert view["published"]["texts"][1]["size"] == 36
        site = await _public(client, test_tenant["slug"])
        assert site["saved_styles"]["colors"][3]["value"] == "#f59e0b"

        # 같은 값을 다시 발행하면 바뀐 것 없음
        await _save(client, auth_headers, STYLES)
        again = await client.post(f"{FLOATING}/publish", headers=auth_headers)
        assert again.json()["data"] == {"changed": False}

    async def test_discard_with_floating(self, client: AsyncClient, auth_headers: dict):
        await _save(client, auth_headers, STYLES)
        resp = await client.delete(f"{FLOATING}/draft", headers=auth_headers)
        assert resp.status_code == 200
        view = (await client.get(URL, headers=auth_headers)).json()["data"]
        assert view["styles"] is None
        assert view["has_draft"] is False

    async def test_draft_preview_reads_draft(
        self,
        client: AsyncClient,
        auth_headers: dict,
        test_tenant: dict,
        test_section: dict,
    ):
        await _save(client, auth_headers, STYLES)
        resp = await client.post(
            f"/api/v1/sections/{test_section['id']}/preview",
            json={"settings": []},
            headers=auth_headers,
        )
        token = resp.json()["data"]["token"]
        site = (
            await client.get(f"/api/public/site/{test_tenant['slug']}/draft/{token}")
        ).json()["data"]
        assert site["site_settings"]["saved_styles"]["texts"][0]["color"] == "@c2"

    async def test_validation(self, client: AsyncClient, auth_headers: dict):
        def bad(change) -> dict:
            s = copy.deepcopy(STYLES)
            change(s)
            return s

        cases = [
            bad(lambda s: s["colors"].pop()),  # 색 3개
            bad(lambda s: s["colors"].reverse()),  # 순서
            bad(lambda s: s["colors"][0].update(value="#12345678")),  # 투명도
            bad(lambda s: s["colors"][0].update(value="red")),
            bad(lambda s: s["colors"][0].update(name="")),
            bad(lambda s: s["colors"][0].update(name="가" * 21)),
            bad(lambda s: s["texts"][0].update(size=200)),
            bad(lambda s: s["texts"][0].update(weight=450)),
            bad(lambda s: s["texts"][0].update(font="comic")),
            bad(lambda s: s["texts"][0].update(color="@c9")),
            bad(lambda s: s["texts"][0].update(color="var(--x)")),
            bad(lambda s: s["texts"][0].pop("mobileSize")),  # 모든 칸 필수
            bad(lambda s: s["texts"][0].update(shadow=1)),  # 모르는 칸
            bad(lambda s: s["texts"].append(s["texts"][0])),
        ]
        for styles in cases:
            resp = await client.put(URL, json={"styles": styles}, headers=auth_headers)
            assert resp.status_code in (400, 422), (styles, resp.text)


class TestSectionLinks:
    async def test_links_saved_and_counted(
        self, client: AsyncClient, auth_headers: dict, test_section: dict
    ):
        style = {
            "text": {
                "title": {"pc": {"preset": "heading", "color": "@c1"}},
                "description": {"pc": {"bg": "@c1", "color": "@c4"}},
                "button_text": {"pc": {"preset": "body"}},
            }
        }
        resp = await client.put(
            f"/api/v1/sections/{test_section['id']}/style",
            json={"style": style},
            headers=auth_headers,
        )
        assert resp.status_code == 200, resp.text
        view = (await client.get(URL, headers=auth_headers)).json()["data"]
        # 한 칸이 색 · 배경 둘 다 @c1 이어도 한 번
        assert view["usage"]["c1"] == 2
        assert view["usage"]["c4"] == 1
        assert view["usage"]["heading"] == 1
        assert view["usage"]["body"] == 1
        assert view["usage"]["title"] == 0

    async def test_bad_links_rejected(
        self, client: AsyncClient, auth_headers: dict, test_section: dict
    ):
        for pc in (
            {"color": "@c5"},
            {"bg": "@title"},
            {"preset": "huge"},
            {"color": "@c1;color:red"},
        ):
            resp = await client.put(
                f"/api/v1/sections/{test_section['id']}/style",
                json={"style": {"text": {"title": {"pc": pc}}}},
                headers=auth_headers,
            )
            assert resp.status_code in (400, 422), (pc, resp.text)


def test_count_usage_ignores_odd_values():
    styles = [
        None,
        {"text": "x"},
        {"text": {"a": {"pc": {"color": "@c2", "preset": "small"}}, "b": None}},
        {"text": {"a": {"pc": {"color": "#fff", "preset": "nope"}}, "b": {"pc": 3}}},
    ]
    usage = count_usage(styles)
    assert usage["c2"] == 1
    assert usage["small"] == 1
    assert sum(usage.values()) == 2
    assert entry_links({"pc": {"bg": "@c3"}}) == {"c3"}


class TestSavedStylesAccess:
    async def test_unauthenticated(self, client: AsyncClient):
        assert (await client.get(URL)).status_code == 401
        assert (await client.put(URL, json={"styles": STYLES})).status_code == 401

    async def test_other_tenant_isolated(
        self, client: AsyncClient, auth_headers: dict, tenant_b_headers: dict
    ):
        await _save(client, auth_headers, STYLES)
        others = (await client.get(URL, headers=tenant_b_headers)).json()["data"]
        assert others["styles"] is None
        await client.post(f"{FLOATING}/publish", headers=tenant_b_headers)
        mine = (await client.get(URL, headers=auth_headers)).json()["data"]
        assert mine["has_draft"] is True

    async def test_content_roles_cannot_change(
        self, client: AsyncClient, auth_headers: dict, contents_on: dict
    ):
        """사이트 설정과 같이 관리자만."""
        member = await _member(client, auth_headers, contents_on, "TENANT_EDITOR")
        resp = await client.put(URL, json={"styles": STYLES}, headers=member["headers"])
        assert resp.status_code == 403
