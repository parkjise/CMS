# ruff: noqa: F811 — 픽스처를 다른 테스트 파일에서 가져와 쓴다
"""T-362 블록별 다른 디자인 · 위치 · 새 메뉴 고르기.

- 후보: 항목을 하나도 잃지 않는 공통 목록만 (사진이 있으면 목록 디자인 없음 등)
- PATCH: 저장 · 버전 +1 · 잠금 표시, 기본 복원, 후보 밖 · 다른 블록 · 잘못된 순서 ·
  없는 메뉴 400, 낡은 버전 409, 보기 전용 403, 다른 사업체 404
- 미리보기: 고른 디자인 · 순서 · 추가한 메뉴 그대로, 실제 데이터는 그대로
- 다시 계산: 고를 수 없게 된 선택은 빼고 알린다
"""

import json

from httpx import AsyncClient

from app.services import template_convert as rules
from tests.test_code_data_binding import (
    _apply,
    _block,
    no_purge,  # noqa: F401 (픽스처)
    templates,  # noqa: F401 (픽스처)
)
from tests.test_code_layout import _sql
from tests.test_content_types import contents_on  # noqa: F401 (픽스처)
from tests.test_rls import tenant_b, tenant_b_headers  # noqa: F401
from tests.test_template_keep import _setting_sql
from tests.test_tenant_viewer import viewer_headers  # noqa: F401

PARENT, CHILD = "business", "business-products"
# 사진 없는 제품 8개 — 기본은 목록, 카드로도 그릴 수 있다
ITEMS = [
    {"title": f"제품 {n}", "description": f"설명 {n}", "link_url": f"/products/{n}"}
    for n in range(1, 9)
]


def _value(fields: dict) -> dict[str, rules.Value]:
    return {k: rules.Value(v, False) for k, v in fields.items()}


class TestCandidates:
    def test_only_lossless_layouts(self):
        photos = [
            {"image_url": f"/p/{n}.webp", "title": f"제품 {n}", "link_url": f"/p/{n}"}
            for n in range(3)
        ]
        # 사진이 있으면 목록(사진 없음)은 후보가 아니다
        conv = rules.convert("X", _value({"items": photos}))
        assert conv.choice is None and conv.default_layout is None

        conv = rules.convert("X", _value({"items": ITEMS}))
        assert conv.choice is not None
        assert conv.choice.candidates == [rules.LIST, rules.CARDS]
        assert conv.default_layout == rules.LIST

        gallery = [
            {"image_url": f"/g/{n}.webp", "image_alt": f"사진 {n}"} for n in range(4)
        ]
        conv = rules.convert("X", _value({"photos": gallery}))
        assert conv.choice is not None
        assert conv.choice.candidates[0] == rules.GALLERY
        assert rules.CARDS in conv.choice.candidates
        assert rules.LIST not in conv.choice.candidates

        # 한 장이라도 사진이 없으면 갤러리는 후보가 아니다
        mixed = [{"image_url": "/g/1.webp", "caption": "a"}, {"caption": "b"}]
        keys = {"image_url", "caption"}
        assert rules.GALLERY not in rules.list_candidates(rules.CARDS, keys, mixed)

        faq = [{"question": "q1", "answer": "a1"}, {"question": "q2", "answer": "a2"}]
        conv = rules.convert("X", _value({"faqs": faq}))
        assert conv.choice is not None and conv.choice.candidates[0] == rules.FAQ

    def test_chosen_layout_keeps_every_item(self):
        conv = rules.convert("X", _value({"items": ITEMS}), rules.CARDS)
        assert conv.choice is not None and conv.choice.layout == rules.CARDS
        rows = conv.choice.settings["items"][0]
        assert [r["title"] for r in rows] == [i["title"] for i in ITEMS]
        assert [r["link_url"] for r in rows] == [i["link_url"] for i in ITEMS]
        # 후보에 없는 디자인은 무시하고 기본값
        conv = rules.convert("X", _value({"items": ITEMS}), rules.TIMELINE)
        assert conv.choice is not None and conv.choice.layout == rules.LIST


async def _prepare(client: AsyncClient, headers: dict, tid: str, templates: dict):
    await _apply(client, headers, templates["hospital"])
    cards = await _block(tid, CHILD, "CONTENT_BLOCK", "corp-cards")
    await _setting_sql(cards, "cards", ITEMS, "JSON")
    resp = await client.post(
        f"/api/v1/templates/{templates['luma']}/transition-plans", headers=headers
    )
    assert resp.status_code == 201, resp.text
    return str(cards), resp.json()["data"]


async def _patch(client: AsyncClient, headers: dict, plan: dict, **body):
    return await client.patch(
        f"/api/v1/transition-plans/{plan['id']}",
        json={"version": plan["version"], **body},
        headers=headers,
    )


def _row(plan: dict, section_id: str) -> dict:
    return next(
        s
        for p in plan["detail"]["pages"]
        for s in p["sections"]
        if s["id"] == section_id
    )


def _movable(plan: dict, page_key: str) -> list[str]:
    page = next(p for p in plan["detail"]["pages"] if p["page_key"] == page_key)
    return [
        s["id"] for s in page["sections"] if s["result"] in ("kept", "common_planned")
    ]


async def _preview_site(client: AsyncClient, headers: dict, plan: dict, slug: str):
    link = await client.post(
        f"/api/v1/transition-plans/{plan['id']}/preview", headers=headers
    )
    assert link.status_code == 200, link.text
    token = link.json()["data"]["token"]
    resp = await client.get(f"/api/public/site/{slug}/transition/{token}")
    assert resp.status_code == 200, resp.text
    return resp.json()["data"]


def _layout_of(section: dict) -> str | None:
    return next(
        (v["field_value"] for v in section["settings"] if v["field_key"] == "layout"),
        None,
    )


async def _snapshot(tid: str) -> list:
    return [
        tuple(r.values())
        for r in await _sql(
            "SELECT s.id, s.display_order, ss.field_key, ss.field_value"
            " FROM sections s JOIN section_settings ss ON ss.section_id = s.id"
            " WHERE s.tenant_id = :t AND s.deleted_at IS NULL"
            " ORDER BY s.id, ss.field_key",
            {"t": tid},
        )
    ]


class TestChooseLayout:
    async def test_choose_preview_and_reset(
        self, client: AsyncClient, auth_headers, contents_on, templates
    ):
        tid, slug = contents_on["id"], contents_on["slug"]
        cards, plan = await _prepare(client, auth_headers, tid, templates)
        design = _row(plan, cards)["design"]
        assert design["candidates"] == ["common-list", "common-cards"]
        assert design["default"] == design["layout"] == "common-list"
        assert design["locked"] is False

        resp = await _patch(client, auth_headers, plan, layouts={cards: "common-cards"})
        assert resp.status_code == 200, resp.text
        chosen = resp.json()["data"]
        assert chosen["version"] == plan["version"] + 1
        assert chosen["manual_choices"] == {"layouts": {cards: "common-cards"}}
        assert _row(chosen, cards)["design"]["layout"] == "common-cards"
        assert _row(chosen, cards)["design"]["locked"] is True
        assert chosen["changed"]["sections"] == []

        before = await _snapshot(tid)
        site = await _preview_site(client, auth_headers, chosen, slug)
        assert await _snapshot(tid) == before
        blocks = [s for s in site["sections"] if s["page_key"] == CHILD]
        made = [s for s in blocks if _layout_of(s) == "common-cards"]
        assert len(made) == 1
        items = next(
            json.loads(v["field_value"])
            for v in made[0]["settings"]
            if v["field_key"] == "items"
        )
        assert [i["title"] for i in items] == [i["title"] for i in ITEMS]

        # 기본 배치로 복원
        resp = await _patch(client, auth_headers, chosen, layouts={cards: None})
        assert resp.status_code == 200, resp.text
        back = resp.json()["data"]
        assert back["manual_choices"] == {}
        assert _row(back, cards)["design"]["layout"] == "common-list"
        assert _row(back, cards)["design"]["locked"] is False

    async def test_order_and_add_pages(
        self, client: AsyncClient, auth_headers, contents_on, templates
    ):
        tid, slug = contents_on["id"], contents_on["slug"]
        _, plan = await _prepare(client, auth_headers, tid, templates)
        ids = _movable(plan, PARENT)
        assert len(ids) >= 2
        new_page = plan["detail"]["new_pages"][0]["page_key"]
        before = await _preview_site(client, auth_headers, plan, slug)

        order = list(reversed(ids))
        resp = await _patch(
            client, auth_headers, plan, orders={PARENT: order}, add_pages=[new_page]
        )
        assert resp.status_code == 200, resp.text
        chosen = resp.json()["data"]
        assert chosen["manual_choices"]["orders"] == {PARENT: order}
        assert chosen["manual_choices"]["add_pages"] == [new_page]

        after = await _preview_site(client, auth_headers, chosen, slug)

        page = next(p for p in plan["detail"]["pages"] if p["page_key"] == PARENT)
        mine = {s["label"] for s in page["sections"] if s["id"] in ids}

        def labels(site: dict) -> list[str]:
            rows = [s for s in site["sections"] if s["page_key"] == PARENT]
            rows.sort(key=lambda s: s["display_order"])
            return [s["label"] for s in rows]

        # 내 블록끼리만 자리가 바뀌고 예시 블록 자리는 그대로
        assert [x for x in labels(after) if x in mine] == list(
            reversed([x for x in labels(before) if x in mine])
        )
        assert [x for x in labels(after) if x not in mine] == [
            x for x in labels(before) if x not in mine
        ]
        hidden = {p["page_key"]: p for p in after["pages"]}
        # 고른 예시 페이지는 공개, 나머지는 비공개 그대로
        assert hidden.get(new_page, {}).get("is_public", True) is True
        others = [p["page_key"] for p in chosen["detail"]["new_pages"][1:]]
        assert all(not hidden[k]["is_public"] for k in others if k in hidden)

    async def test_rejects_bad_choices(
        self,
        client: AsyncClient,
        auth_headers,
        viewer_headers,
        tenant_b_headers,
        contents_on,
        templates,
    ):
        tid = contents_on["id"]
        cards, plan = await _prepare(client, auth_headers, tid, templates)
        ids = _movable(plan, PARENT)
        for body in (
            {"layouts": {cards: "common-timeline"}},
            {"layouts": {"00000000-0000-0000-0000-000000000000": "common-cards"}},
            {"orders": {PARENT: ids[:1]}},
            {"orders": {CHILD: [cards, cards]}},
            {"add_pages": ["no-such-page"]},
        ):
            resp = await _patch(client, auth_headers, plan, **body)
            assert resp.status_code == 400, (body, resp.text)

        stale = {**plan, "version": plan["version"] - 1}
        resp = await _patch(client, auth_headers, stale, layouts={cards: None})
        assert resp.status_code == 409
        resp = await _patch(client, viewer_headers, plan, layouts={cards: None})
        assert resp.status_code == 403
        resp = await _patch(client, tenant_b_headers, plan, layouts={cards: None})
        assert resp.status_code in (403, 404)

    async def test_recompute_drops_choices_that_no_longer_fit(
        self, client: AsyncClient, auth_headers, contents_on, templates
    ):
        tid = contents_on["id"]
        cards, plan = await _prepare(client, auth_headers, tid, templates)
        resp = await _patch(client, auth_headers, plan, layouts={cards: "common-cards"})
        chosen = resp.json()["data"]
        # 다른 관리자가 항목에 사진을 넣었다 — 이제 목록 디자인 후보가 없다
        photos = [{**i, "image_url": f"/uploads/{n}.webp"} for n, i in enumerate(ITEMS)]
        await _setting_sql(cards, "cards", photos, "JSON")
        await _sql(
            "UPDATE sections SET updated_at = now() WHERE id = :id", {"id": cards}
        )
        again = (
            await client.get(
                f"/api/v1/transition-plans/{chosen['id']}", headers=auth_headers
            )
        ).json()["data"]
        assert again["version"] == chosen["version"] + 1
        assert again["manual_choices"] == {}
        assert again["changed"]["dropped"] == [cards]
