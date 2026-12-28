"""템플릿 전환 인수 테스트 (T-359d, 전환 기획서 7장 '필수 인수 테스트')

- 새 템플릿에 없는 부모와 자식 페이지 — 기존 주소, 메뉴 위치, 검색 설정이 그대로
- 원본 8장, 대상 3칸 — 8장 모두 한 번씩, 순서 · 대체 텍스트 · 링크 일치

다이나 → 루마 '내 콘텐츠 유지'. 사업 소개(business) · 제품(business-products)은
다이나에만 있다. 화면(직접 접속 · 모바일 메뉴)은 홈페이지 테스트 · E2E 에서 본다.
"""

# ruff: noqa: F811

import json

from httpx import AsyncClient

from app.services import code_layout
from tests.test_code_data_binding import (
    _apply,
    _block,
    no_purge,  # noqa: F401 (픽스처)
    templates,  # noqa: F401 (픽스처)
)
from tests.test_code_layout import _sql
from tests.test_content_types import contents_on  # noqa: F401 (픽스처)
from tests.test_template_keep import _live, _page, _pages_api, _setting_sql, _values

MENU = "/api/v1/site-settings/menu"
PARENT, CHILD = "business", "business-products"

# 원본 8장 — 사진 · 대체 텍스트 · 링크가 모두 다르다
CARDS = [
    {
        "image_url": f"/uploads/card-{n}.webp",
        "image_alt": f"제품 {n} 사진",
        "tag": f"분류 {n}",
        "title": f"제품 {n}",
        "description": f"제품 {n} 설명",
        "link_url": f"/products/{n}",
    }
    for n in range(1, 9)
]


def _find(nodes: list[dict], target: str) -> tuple[dict, list[dict]] | None:
    """(노드, 상위 노드들)"""
    for node in nodes:
        if node.get("target") == target:
            return node, []
        found = _find(node.get("children") or [], target)
        if found:
            return found[0], [node, *found[1]]
    return None


async def _page_id(client: AsyncClient, headers: dict, key: str) -> str:
    data = await _pages_api(client, headers)
    return next(p["id"] for p in data["pages"] if p["page_key"] == key)


async def _prepare(client: AsyncClient, headers: dict, tid: str, templates: dict):
    """다이나 — 자식 페이지 카드 8장 · 검색 설정 · 메뉴 이름을 고쳐 둔다"""
    await _apply(client, headers, templates["hospital"])
    cards = await _block(tid, CHILD, "CONTENT_BLOCK", "corp-cards")
    await _setting_sql(cards, "cards", CARDS, "JSON")
    child_id = await _page_id(client, headers, CHILD)
    # 페이지 관리 스위치와 상관없이 남는지 보려고 값만 넣는다
    await _sql(
        "UPDATE pages SET seo_title = :t, seo_description = :d, noindex = true"
        " WHERE id = :id",
        {"t": "제품 소개 | 검색 제목", "d": "검색 설명", "id": child_id},
    )
    menu = (await client.get(MENU, headers=headers)).json()["data"]
    found = _find(menu["nodes"], CHILD)
    assert found, "다이나 기본 메뉴에 제품 페이지가 있어야 한다"
    found[0]["label"] = "우리 제품"
    resp = await client.put(MENU, json={"nodes": menu["nodes"]}, headers=headers)
    assert resp.status_code == 200, resp.text
    return cards, child_id


class TestMissingParentAndChild:
    async def test_pages_menu_and_search_settings_kept(
        self, client: AsyncClient, auth_headers, contents_on, templates
    ):
        tid = contents_on["id"]
        _, child_id = await _prepare(client, auth_headers, tid, templates)
        parent_before = await _page(tid, PARENT)

        await _apply(client, auth_headers, templates["luma"])
        await _pages_api(client, auth_headers)

        # 같은 id · 주소 · 상위
        child = await _page(tid, CHILD)
        parent = await _page(tid, PARENT)
        assert str(child["id"]) == child_id and child["origin"] == "COMMON"
        assert child["parent_key"] == PARENT and child["deleted_at"] is None
        assert parent["id"] == parent_before["id"] and parent["origin"] == "COMMON"

        # 메뉴 위치 — 고친 이름 그대로 부모 아래
        menu = (await client.get(MENU, headers=auth_headers)).json()["data"]
        found = _find(menu["nodes"], CHILD)
        assert found, "공통 페이지 메뉴가 빠지면 안 된다"
        node, ancestors = found
        assert node["label"] == "우리 제품"
        assert ancestors and ancestors[-1]["target"] == PARENT

        # 공개 응답 — 메뉴 트리 · 페이지 · 검색 설정
        site = (await client.get(f"/api/public/site/{contents_on['slug']}")).json()[
            "data"
        ]
        tree = (site.get("site_settings") or {}).get("menu_tree") or []
        public = _find(tree, CHILD)
        assert public and public[0]["label"] == "우리 제품"
        assert public[1][-1]["target"] == PARENT
        pages = {p["page_key"]: p for p in site["pages"]}
        assert pages[CHILD]["origin"] == "COMMON"
        assert pages[CHILD]["parent_key"] == PARENT
        assert pages[CHILD]["seo_title"] == "제품 소개 | 검색 제목"
        assert pages[CHILD]["seo_description"] == "검색 설명"
        assert pages[CHILD]["noindex"] is True
        assert pages[PARENT]["origin"] == "COMMON"
        # 두 페이지 섹션이 공개 응답에 있다 (부모는 손대지 않았어도 빈 페이지가 아님)
        keys = {s["page_key"] for s in site["sections"]}
        assert {PARENT, CHILD} <= keys


class TestEightIntoThree:
    async def test_all_eight_cards_kept_in_order(
        self, client: AsyncClient, auth_headers, contents_on, templates
    ):
        tid = contents_on["id"]
        cards_id, _ = await _prepare(client, auth_headers, tid, templates)

        await _apply(client, auth_headers, templates["luma"])
        live = await _live(tid, CHILD)
        copies = [s for s in live if s["layout"] == "common-cards"]
        assert len(copies) == 1
        copy = copies[0]
        assert copy["template_code"] == code_layout.COMMON_CODE
        assert str(copy["source_section_id"]) == cards_id
        items = json.loads((await _values(copy["id"]))["items"])
        # 8장 모두 한 번씩 · 순서 · 대체 텍스트 · 링크
        assert [i["image_url"] for i in items] == [c["image_url"] for c in CARDS]
        assert [i["image_alt"] for i in items] == [c["image_alt"] for c in CARDS]
        assert [i["link_url"] for i in items] == [c["link_url"] for c in CARDS]
        assert [i["title"] for i in items] == [c["title"] for c in CARDS]

        # 공개 응답도 같은 8장
        site = (await client.get(f"/api/public/site/{contents_on['slug']}")).json()[
            "data"
        ]
        public = next(s for s in site["sections"] if s["id"] == str(copy["id"]))
        values = {v["field_key"]: v["field_value"] for v in public["settings"]}
        assert len(json.loads(values["items"])) == 8

        # 다이나로 돌아가면 원본 8장 그대로 · 사본은 남지 않는다 (중복 0)
        await _apply(client, auth_headers, templates["hospital"])
        live = await _live(tid, CHILD)
        assert not [s for s in live if s["layout"] == "common-cards"]
        assert json.loads((await _values(cards_id))["cards"]) == CARDS
        rows = await _sql(
            "SELECT count(*) AS n FROM sections WHERE tenant_id = :t"
            " AND page_key = :p AND deleted_at IS NULL",
            {"t": tid, "p": CHILD},
        )
        assert rows[0]["n"] == len(live)
