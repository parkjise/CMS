# ruff: noqa: F811 — templates 픽스처를 다른 테스트 파일에서 가져와 쓴다
"""T-329 템플릿을 바꿀 때 고친 메뉴 옮기기 · 초기화면으로 되돌리기 (기획서 11.12).

실제 코드형 템플릿(올리바 · 다이나)의 메뉴 파일을 쓴다.
"""

from datetime import UTC, datetime, timedelta

import pytest
from httpx import AsyncClient

from app.schemas.site import MenuNode
from app.services.site_settings import carried_tree
from tests.test_code_layout import _sections, _sql, templates  # noqa: F401

MENU = "/api/v1/site-settings/menu"


async def _menu(client: AsyncClient, headers: dict) -> dict:
    resp = await client.get(MENU, headers=headers)
    assert resp.status_code == 200, resp.text
    return resp.json()["data"]


def _flat(nodes: list[dict]) -> list[dict]:
    out = []
    for node in nodes:
        out.append(node)
        out.extend(_flat(node.get("children") or []))
    return out


async def _apply_mode(client, headers, template_id: str, mode: str) -> dict:
    resp = await client.post(
        "/api/v1/templates/apply",
        json={"template_id": template_id, "content_mode": mode},
        headers=headers,
    )
    assert resp.status_code == 200, resp.text
    return resp.json()["data"]


@pytest.mark.asyncio
class TestMenuCarry:
    async def test_edited_menu_moves_to_new_template(
        self,
        client: AsyncClient,
        auth_headers,
        templates,
    ):
        await _apply_mode(
            client, auth_headers, templates["oliva"], "replace_with_sample"
        )
        menu = await _menu(client, auth_headers)
        nodes = menu["nodes"]
        notice = next(n for n in nodes if n["target"] == "notice")
        notice["label"] = "가게 소식"
        # 소식을 맨 앞으로, 바깥 링크 추가
        nodes = [notice, *[n for n in nodes if n is not notice]]
        nodes.append(
            {
                "id": "u-blog",
                "label": "블로그",
                "type": "url",
                "target": "https://blog.example.com",
                "new_window": True,
                "visible": True,
                "children": [],
            }
        )
        resp = await client.put(MENU, json={"nodes": nodes}, headers=auth_headers)
        assert resp.status_code == 200, resp.text
        impact = await client.get(
            f"/api/v1/templates/{templates['hospital']}/switch-impact",
            headers=auth_headers,
        )
        assert impact.json()["data"]["menu_carried"] is True

        await _apply_mode(client, auth_headers, templates["hospital"], "keep")
        moved = await _menu(client, auth_headers)
        assert moved["saved"] is True
        top = moved["nodes"]
        # 함께 있는 페이지(소식 = notice)는 고친 이름 · 순서, 바깥 링크도 따라온다
        assert top[0]["target"] == "notice"
        assert top[0]["label"] == "가게 소식"
        assert any(n["type"] == "url" and n["label"] == "블로그" for n in top)
        targets = {n["target"] for n in _flat(top)}
        # 올리바에만 있던 페이지는 빠지고, 다이나 페이지는 기본 메뉴로 끝에
        assert "story" not in targets
        assert {"about", "business", "inquiry"} <= targets
        # 다이나 하위 메뉴도 함께
        about = next(n for n in top if n["target"] == "about")
        assert about["children"]

        # 되돌리면 메뉴도 바꾸기 전으로 — 올리바에서 고친 메뉴 그대로
        resp = await client.post("/api/v1/templates/rollback", headers=auth_headers)
        assert resp.status_code == 200
        back = await _menu(client, auth_headers)
        assert back["nodes"][0]["label"] == "가게 소식"
        assert back["nodes"][0]["target"] == "notice"

    async def test_untouched_menu_stays_template_default(
        self,
        client: AsyncClient,
        auth_headers,
        templates,
    ):
        await _apply_mode(
            client, auth_headers, templates["oliva"], "replace_with_sample"
        )
        await _apply_mode(client, auth_headers, templates["hospital"], "keep")
        menu = await _menu(client, auth_headers)
        assert menu["saved"] is False

    async def test_replace_with_sample_starts_fresh_menu(
        self,
        client: AsyncClient,
        auth_headers,
        templates,
    ):
        await _apply_mode(
            client, auth_headers, templates["oliva"], "replace_with_sample"
        )
        menu = await _menu(client, auth_headers)
        menu["nodes"][0]["label"] = "바꾼 이름"
        await client.put(MENU, json={"nodes": menu["nodes"]}, headers=auth_headers)
        await _apply_mode(
            client, auth_headers, templates["hospital"], "replace_with_sample"
        )
        assert (await _menu(client, auth_headers))["saved"] is False


class TestCarriedTree:
    """메뉴 맞추기 — DB 없이"""

    @staticmethod
    def _node(id_: str, label: str, type_: str, target: str | None, children=None):
        return MenuNode(
            id=id_, label=label, type=type_, target=target, children=children or []
        )

    def test_missing_page_promotes_children_and_defaults_fill_in(self):
        n = self._node
        source = [
            n("p-old", "옛 페이지", "page", "old", [n("p-a", "가", "page", "a")]),
            n("g-1", "묶음", "group", None, [n("b-1", "게시판", "board", "B1")]),
            n("b-2", "없는 게시판", "board", "B2"),
        ]
        default = [
            n("p-a", "A 기본", "page", "a", [n("p-a1", "A 하위", "page", "a1")]),
            n("p-c", "C 기본", "page", "c"),
        ]
        tree = carried_tree(source, default, {"a", "a1", "c"}, {"B1"})
        assert [x.id for x in tree] == ["p-a", "g-1", "p-c"]
        assert tree[0].label == "가"  # 고객이 정한 이름
        assert [c.id for c in tree[0].children] == ["p-a1"]  # 기본 하위 메뉴
        assert [c.id for c in tree[1].children] == ["b-1"]


@pytest.mark.asyncio
class TestReset:
    async def test_reset_to_initial_and_undo_within_7_days(
        self,
        client: AsyncClient,
        auth_headers,
        templates,
    ):
        await _apply_mode(
            client, auth_headers, templates["oliva"], "replace_with_sample"
        )
        home = await _sections(client, auth_headers, "home")
        first = home[0]
        resp = await client.patch(
            f"/api/v1/sections/{first['id']}",
            json={"settings": [{"field_key": "title", "field_value": "내가 쓴 제목"}]},
            headers=auth_headers,
        )
        assert resp.status_code == 200, resp.text
        menu = await _menu(client, auth_headers)
        menu["nodes"][0]["label"] = "바꾼 메뉴"
        await client.put(MENU, json={"nodes": menu["nodes"]}, headers=auth_headers)

        resp = await client.post("/api/v1/templates/reset", headers=auth_headers)
        assert resp.status_code == 200, resp.text
        after = await _sections(client, auth_headers, "home")
        assert first["id"] not in {s["id"] for s in after}
        assert len(after) == len(home)
        assert all(all(x["is_sample"] for x in s["settings"]) for s in after), (
            "모두 예시 그대로"
        )
        assert (await _menu(client, auth_headers))["saved"] is False

        # 7일 안 — 되돌리면 고친 블록 · 메뉴 그대로
        resp = await client.post("/api/v1/templates/rollback", headers=auth_headers)
        assert resp.status_code == 200, resp.text
        back = await _sections(client, auth_headers, "home")
        assert first["id"] in {s["id"] for s in back}
        assert (await _menu(client, auth_headers))["nodes"][0]["label"] == "바꾼 메뉴"

    async def test_reset_undo_blocked_after_7_days(
        self,
        client: AsyncClient,
        auth_headers,
        templates,
        test_tenant,
    ):
        await _apply_mode(
            client, auth_headers, templates["oliva"], "replace_with_sample"
        )
        resp = await client.post("/api/v1/templates/reset", headers=auth_headers)
        assert resp.status_code == 200
        # 초기화 기록은 8일 전, 그 앞 적용 기록은 9일 전 — 초기화가 여전히 최근
        await _sql(
            "UPDATE template_change_history SET changed_at = CASE "
            "WHEN content_snapshot ->> 'reset' = 'true' "
            "THEN CAST(:reset AS timestamptz) ELSE CAST(:older AS timestamptz) END "
            "WHERE tenant_id = :t",
            {
                "reset": datetime.now(UTC) - timedelta(days=8),
                "older": datetime.now(UTC) - timedelta(days=9),
                "t": test_tenant["id"],
            },
        )
        resp = await client.post("/api/v1/templates/rollback", headers=auth_headers)
        assert resp.status_code == 400
        assert "7일" in resp.json()["error"]["message"]

    async def test_reset_requires_template(self, client: AsyncClient, auth_headers):
        resp = await client.post("/api/v1/templates/reset", headers=auth_headers)
        assert resp.status_code == 400

    async def test_reset_requires_login(self, client: AsyncClient):
        resp = await client.post("/api/v1/templates/reset")
        assert resp.status_code == 401
