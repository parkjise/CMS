"""T-355 템플릿을 바꿀 때 콘텐츠 연결을 새 템플릿의 같은 종류 블록에 다시 잇는다.

- 다이나 ↔ 루마 · 올리바 왕복에서 항목 누락 · 중복 0, 지운 항목 부활 0
- 자리 이름이 다르면 같은 성격 자리끼리 (제목 ↔ 이름, 설명 ↔ desc)
- 사진 카드처럼 범용 종류는 같은 페이지끼리만, 개수는 새 블록 상한으로
- 되돌리면 이은 연결도 원래대로
"""

# ruff: noqa: F811 (픽스처 인자)

import json

from httpx import AsyncClient

from app.services import data_binding
from tests.publish_helper import publish_all
from tests.test_code_data_binding import (
    _apply,
    _block,
    _public,
    _put,
    _setting,
    no_purge,  # noqa: F401 (픽스처)
    templates,  # noqa: F401 (픽스처)
)
from tests.test_code_layout import _sql
from tests.test_content_history import ITEMS, _item
from tests.test_content_types import _URL, contents_on  # noqa: F401 (픽스처)


async def _faq_type(client: AsyncClient, headers: dict, count: int) -> tuple:
    resp = await client.post(_URL, headers=headers, json={"preset_key": "faq"})
    assert resp.status_code == 201, resp.text
    t = resp.json()["data"]
    items = [
        await _item(client, headers, t["id"], title=f"질문 {i}", summary=f"답 {i}")
        for i in range(count)
    ]
    return t, items


async def _connect_faq(
    client: AsyncClient, headers: dict, tenant_id: str, type_id: str, limit: int = 20
) -> str:
    sid = await _block(tenant_id, "faq", "CONTENT_BLOCK", "corp-faq")
    resp = await _put(
        client,
        headers,
        sid,
        {
            "mode": "content",
            "source": {"kind": "content_type", "id": type_id},
            "sort": "order",
            "limit": limit,
            "mapping": {"question": "title", "answer": "summary"},
        },
    )
    assert resp.status_code == 200, resp.text
    return sid


async def _data_source(section_id: str) -> dict | None:
    rows = await _sql(
        "SELECT data_source FROM sections WHERE id = :s", {"s": section_id}
    )
    return rows[0]["data_source"]


async def _bound(tenant_id: str) -> dict[str, dict]:
    """지금 보이는 블록 중 연결된 것 {id: data_source}"""
    rows = await _sql(
        "SELECT id, data_source FROM sections WHERE tenant_id = :t"
        " AND deleted_at IS NULL AND data_source->>'mode' = 'content'",
        {"t": tenant_id},
    )
    return {str(r["id"]): r["data_source"] for r in rows}


def _questions(public: dict, section_id: str) -> list[str]:
    faqs = json.loads(_setting(public[section_id], "faqs") or "[]")
    return [f["question"] for f in faqs]


class TestRegistry:
    def test_every_code_block_has_a_kind(self):
        assert set(data_binding.CODE_WIDGET_KINDS) == set(data_binding.CODE_WIDGETS)


class TestRelink:
    async def test_faq_round_trip_dyna_luma(
        self, client: AsyncClient, auth_headers: dict, contents_on: dict, templates
    ):
        tid = contents_on["id"]
        await _apply(client, auth_headers, templates["hospital"])
        t, items = await _faq_type(client, auth_headers, 5)
        dyna_faq = await _connect_faq(client, auth_headers, tid, t["id"])

        await _apply(client, auth_headers, templates["luma"])
        bound = await _bound(tid)
        # 같은 페이지(faq)의 문답 검색 하나에만 — 홈 문답에는 잇지 않는다
        luma_faq = await _block(tid, "faq", "CONTENT_BLOCK", "faq-search")
        assert list(bound) == [luma_faq]
        link = bound[luma_faq]
        assert link["source"] == {"kind": "content_type", "id": t["id"]}
        assert link["mapping"] == {"question": "title", "answer": "summary"}
        assert link["limit"] == 20
        public = await _public(tid)
        assert _questions(public, luma_faq) == [f"질문 {i}" for i in range(5)]

        # 지운 항목은 어디서도 돌아오지 않는다
        resp = await client.delete(f"{ITEMS}/{items[0]['id']}", headers=auth_headers)
        assert resp.status_code in (200, 204), resp.text
        await _apply(client, auth_headers, templates["hospital"])
        assert list(await _bound(tid)) == [dyna_faq]
        public = await _public(tid)
        assert _questions(public, dyna_faq) == [f"질문 {i}" for i in range(1, 5)]

        # 다시 루마로 — 되살린 문답 검색은 이미 이어져 있어 그대로, 중복 없음
        await _apply(client, auth_headers, templates["luma"])
        assert list(await _bound(tid)) == [luma_faq]
        public = await _public(tid)
        assert _questions(public, luma_faq) == [f"질문 {i}" for i in range(1, 5)]

    async def test_oliva_takes_faq_on_other_page_with_its_limit(
        self, client: AsyncClient, auth_headers: dict, contents_on: dict, templates
    ):
        tid = contents_on["id"]
        await _apply(client, auth_headers, templates["hospital"])
        t, _items = await _faq_type(client, auth_headers, 3)
        await _connect_faq(client, auth_headers, tid, t["id"], limit=20)
        await _apply(client, auth_headers, templates["oliva"])
        visit = await _block(tid, "reservation", "CONTENT_BLOCK", "visit-faq")
        bound = await _bound(tid)
        assert list(bound) == [visit]
        # 올리바 방문 문답은 12개까지
        assert bound[visit]["limit"] == 12
        public = await _public(tid)
        assert _questions(public, visit) == ["질문 0", "질문 1", "질문 2"]

    async def test_cards_only_on_same_page_with_slot_aliases(
        self, client: AsyncClient, auth_headers: dict, contents_on: dict, templates
    ):
        tid = contents_on["id"]
        await _apply(client, auth_headers, templates["hospital"])
        resp = await client.post(
            _URL, headers=auth_headers, json={"preset_key": "service"}
        )
        t = resp.json()["data"]
        await _item(client, auth_headers, t["id"], title="임플란트", summary="설명")
        source = {"kind": "content_type", "id": t["id"]}
        services = await _block(tid, "home", "SERVICES", None)
        resp = await _put(
            client,
            auth_headers,
            services,
            {
                "mode": "content",
                "source": source,
                "sort": "order",
                "limit": 8,
                "mapping": {"title": "title", "description": "summary"},
            },
        )
        assert resp.status_code == 200, resp.text
        news = await _block(tid, "news", "CONTENT_BLOCK", "corp-cards")
        resp = await _put(
            client,
            auth_headers,
            news,
            {
                "mode": "content",
                "source": source,
                "sort": "order",
                "limit": 6,
                "mapping": {"title": "title"},
            },
        )
        assert resp.status_code == 200, resp.text

        detail = await client.get(
            f"/api/v1/templates/{templates['luma']}/switch-detail",
            headers=auth_headers,
        )
        rows = {
            s["id"]: s for p in detail.json()["data"]["pages"] for s in p["sections"]
        }
        assert rows[services]["result"] == "new_block"
        assert rows[news]["result"] == "review"

        await _apply(client, auth_headers, templates["luma"])
        treatments = await _block(tid, "home", "CONTENT_BLOCK", "treatments")
        bound = await _bound(tid)
        # 홈 서비스 카드 → 홈 진료 과목 (제목 → 이름, 설명 → desc)
        # 소식 카드는 잇지 않음
        assert list(bound) == [treatments]
        assert bound[treatments]["mapping"] == {"name": "title", "desc": "summary"}
        assert bound[treatments]["limit"] == 8

    async def test_rollback_restores_links_on_revived_block(
        self, client: AsyncClient, auth_headers: dict, contents_on: dict, templates
    ):
        tid = contents_on["id"]
        await _apply(client, auth_headers, templates["luma"])
        luma_faq = await _block(tid, "faq", "CONTENT_BLOCK", "faq-search")
        await _apply(client, auth_headers, templates["hospital"])
        t, _items = await _faq_type(client, auth_headers, 2)
        await _connect_faq(client, auth_headers, tid, t["id"])

        # 예전 루마 구성이 되살아나며 문답 검색에 잇는다
        await _apply(client, auth_headers, templates["luma"])
        assert await _block(tid, "faq", "CONTENT_BLOCK", "faq-search") == luma_faq
        assert (await _data_source(luma_faq) or {}).get("mode") == "content"

        await publish_all(client, auth_headers)
        resp = await client.post("/api/v1/templates/rollback", headers=auth_headers)
        assert resp.status_code == 200, resp.text
        assert (await _data_source(luma_faq) or {}).get("mode") != "content"
