"""데이터 연결 (T-282, 계획서 V3-18 · 원본 PM-05 콘텐츠 연결 패널)."""

# ruff: noqa: F811 (픽스처 인자)

import json
import uuid

import pytest
from httpx import AsyncClient
from sqlalchemy import select, text
from sqlalchemy.orm import selectinload

from app.models.section import Section
from app.models.tenant import Tenant
from app.schemas.public_site import PublicSectionResponse
from app.services import content_reference, data_binding, site_cache
from tests.conftest import _TestSession  # type: ignore
from tests.test_content_history import _body, _item
from tests.test_content_types import _URL, _sql, contents_on  # noqa: F401 (픽스처)
from tests.test_rls import tenant_b, tenant_b_headers  # noqa: F401 (픽스처)

SECTIONS = "/api/v1/sections"
BOARDS = "/api/v1/boards"


@pytest.fixture(autouse=True)
def no_purge(monkeypatch) -> None:
    async def fake_purge(_db, _tenant_id):
        return True

    monkeypatch.setattr(site_cache, "purge_site", fake_purge)


async def _widget(tenant_id: str, section_type: str = "CARD_GRID", **values) -> str:
    section_id = str(uuid.uuid4())
    await _sql(
        "INSERT INTO sections (id, tenant_id, section_type, label, display_order,"
        " page_key, is_active, created_at, updated_at)"
        " VALUES (:id, :t, :type, '위젯', 0, 'home', true, now(), now())",
        {"id": section_id, "t": tenant_id, "type": section_type},
    )
    for key, value in values.items():
        await _sql(
            "INSERT INTO section_settings (id, tenant_id, section_id, field_key,"
            " field_value, value_type, is_sample, created_at, updated_at)"
            " VALUES (gen_random_uuid(), :t, :s, :k, :v, 'JSON', false, now(), now())",
            {"t": tenant_id, "s": section_id, "k": key, "v": value},
        )
    return section_id


async def _service_type(client: AsyncClient, headers: dict) -> dict:
    resp = await client.post(
        _URL, headers=headers, json={"name": "서비스", "type_key": "service"}
    )
    assert resp.status_code == 201, resp.text
    t = resp.json()["data"]
    resp = await client.put(
        f"{_URL}/{t['id']}/fields",
        headers=headers,
        json={
            "fields": [
                {"label": "카드 제목", "field_key": "card_title", "field_type": "TEXT"},
                {"label": "상세 주소", "field_key": "detail", "field_type": "URL"},
                {"label": "사진", "field_key": "photo", "field_type": "IMAGE"},
                {
                    "label": "선택",
                    "field_key": "pick",
                    "field_type": "MULTI_SELECT",
                    "options": [{"value": "a", "label": "가"}],
                },
            ]
        },
    )
    assert resp.status_code == 200, resp.text
    return t


async def _view(client: AsyncClient, headers: dict, section_id: str) -> dict:
    resp = await client.get(f"{SECTIONS}/{section_id}/data-source", headers=headers)
    assert resp.status_code == 200, resp.text
    return resp.json()["data"]


async def _put(client: AsyncClient, headers: dict, section_id: str, data: dict):
    return await client.put(
        f"{SECTIONS}/{section_id}/data-source",
        headers=headers,
        json={"data_source": data},
    )


async def _public_sections(tenant_id: str) -> list[PublicSectionResponse]:
    """홈페이지가 받는 섹션 (초안 표) — 연결 결과를 덮은 것."""
    async with _TestSession() as session:
        await session.execute(
            text("SELECT set_config('app.is_super_admin', 'true', true)")
        )
        tenant = await session.get(Tenant, uuid.UUID(tenant_id))
        rows = (
            await session.execute(
                select(Section)
                .where(
                    Section.tenant_id == uuid.UUID(tenant_id),
                    Section.deleted_at.is_(None),
                )
                .options(selectinload(Section.settings))
            )
        ).scalars()
        sections = [PublicSectionResponse.model_validate(s) for s in rows]
        assert tenant is not None
        return await data_binding.apply_to_sections(session, tenant, sections)


def _setting(section: PublicSectionResponse, key: str) -> str | None:
    return next((s.field_value for s in section.settings if s.field_key == key), None)


class TestMapping:
    def test_kinds_reasons_and_suggestion(self):
        widget = data_binding.WIDGETS["CARD_GRID"]
        fields = [
            *data_binding._CONTENT_BUILTINS,
            data_binding.custom_field("card_title", "카드 제목", "TEXT"),
            data_binding.custom_field("detail", "상세", "URL"),
            data_binding.custom_field("pick", "선택", "MULTI_SELECT"),
        ]
        slots = {s.key: s for s in widget.slots}
        image = next(f for f in fields if f.key == "thumbnail")
        assert data_binding.mismatch_reason(slots["title"], image) == (
            "글자 자리에는 사진 칸을 넣을 수 없어요."
        )
        link = fields[-2]
        assert data_binding.mismatch_reason(slots["title"], link) is None
        assert data_binding.mismatch_reason(slots["link_url"], link) is None
        assert "여러 값" in (
            data_binding.mismatch_reason(slots["title"], fields[-1]) or ""
        )
        assert data_binding.suggest_mapping(widget, fields) == {
            # 이름이 같은 칸이 기본 칸보다 먼저
            "title": "field:card_title",
            "description": "summary",
            "image_url": "thumbnail",
            "image_alt": "title",
            # 링크 칸이 하나면 그것
            "link_url": "field:detail",
        }
        faq = data_binding.suggest_mapping(data_binding.WIDGETS["FAQ"], fields)
        assert faq == {"question": "title", "answer": "body"}

    def test_suggests_field_starting_with_slot_name(self):
        """T-311: '가격' 자리 ← '가격 안내' 칸 (그런 칸이 하나일 때만)"""
        widget = data_binding.CODE_WIDGETS[
            (data_binding.OLIVA, "CONTENT_BLOCK", "menu-carte")
        ]
        price = data_binding.custom_field("price_note", "가격 안내", "TEXT")
        fields = [*data_binding._CONTENT_BUILTINS, price]
        assert (
            data_binding.suggest_mapping(widget, fields)["price"] == "field:price_note"
        )
        two = [
            *fields,
            data_binding.custom_field("price_kids", "가격 (어린이)", "TEXT"),
        ]
        assert "price" not in data_binding.suggest_mapping(widget, two)


class TestPanel:
    async def test_unsupported_and_block_widgets(
        self, client: AsyncClient, auth_headers: dict, contents_on: dict
    ):
        section_id = await _widget(contents_on["id"], "HERO_BANNER")
        view = await _view(client, auth_headers, section_id)
        assert view["supported"] is False and view["sources"] == []
        resp = await _put(client, auth_headers, section_id, {"mode": "manual"})
        assert resp.status_code == 400

        missing = await client.get(
            f"{SECTIONS}/{uuid.uuid4()}/data-source", headers=auth_headers
        )
        assert missing.status_code == 404

    async def test_sources_fields_and_suggestion(
        self, client: AsyncClient, auth_headers: dict, contents_on: dict
    ):
        t = await _service_type(client, auth_headers)
        board = await client.post(
            BOARDS, json={"name": "소식", "slug": "news"}, headers=auth_headers
        )
        assert board.status_code == 201, board.text
        section_id = await _widget(contents_on["id"])
        view = await _view(client, auth_headers, section_id)
        assert view["supported"] is True
        assert [s["key"] for s in view["widget"]["slots"]] == [
            "title",
            "description",
            "image_url",
            "image_alt",
            "link_url",
        ]
        kinds = {(s["kind"], s["name"]) for s in view["sources"]}
        assert ("content_type", "서비스") in kinds and ("board", "소식") in kinds
        service = next(s for s in view["sources"] if s["id"] == t["id"])
        pick = next(f for f in service["fields"] if f["key"] == "field:pick")
        assert pick["kind"] is None and pick["reason"]
        assert service["suggested_mapping"]["title"] == "field:card_title"
        news = next(s for s in view["sources"] if s["kind"] == "board")
        assert news["suggested_mapping"]["link_url"] == "url"
        assert news["sorts"] == ["latest", "oldest", "board"]

    async def test_validation(
        self, client: AsyncClient, auth_headers: dict, contents_on: dict
    ):
        t = await _service_type(client, auth_headers)
        section_id = await _widget(contents_on["id"])
        base = {"mode": "content", "source": {"kind": "content_type", "id": t["id"]}}

        async def field_of(data: dict) -> str:
            resp = await _put(client, auth_headers, section_id, data)
            assert resp.status_code == 400, resp.text
            return resp.json()["error"]["field"]

        assert await field_of({"mode": "x"}) == "mode"
        assert await field_of({"mode": "content"}) == "source"
        assert (
            await field_of({**base, "source": {"kind": "board", "id": t["id"]}})
            == "source"
        )
        assert await field_of({**base, "mapping": {}}) == "mapping.title"
        assert (
            await field_of({**base, "mapping": {"title": "thumbnail"}})
            == "mapping.title"
        )
        assert await field_of({**base, "mapping": {"nope": "title"}}) == "mapping.nope"
        assert (
            await field_of({**base, "mapping": {"title": "field:gone"}})
            == "mapping.title"
        )
        ok = {"title": "title"}
        assert await field_of({**base, "mapping": ok, "limit": 99}) == "limit"
        assert await field_of({**base, "mapping": ok, "sort": "oldest"}) == "sort"
        assert (
            await field_of({**base, "mapping": ok, "category_id": str(uuid.uuid4())})
            == "category_id"
        )
        assert (
            await field_of({**base, "mapping": ok, "empty_text": "가" * 101})
            == "empty_text"
        )
        # 출력 방식 (T-296) — 카드 그리드는 CARD · LIST · GALLERY 만
        assert await field_of({**base, "mapping": ok, "display": "TABLE"}) == "display"
        # 꺼 둔 유형
        await client.patch(
            f"{_URL}/{t['id']}", headers=auth_headers, json={"is_active": False}
        )
        assert await field_of({**base, "mapping": ok}) == "source"


class TestConnectAndRender:
    async def test_content_cards_replace_manual_and_switch_back(
        self, client: AsyncClient, auth_headers: dict, contents_on: dict
    ):
        t = await _service_type(client, auth_headers)
        await _item(
            client,
            auth_headers,
            t["id"],
            title="임플란트",
            summary="오래 쓰는 치아",
            thumbnail_url="https://cdn.example.com/a.webp",
            data={"card_title": "임플란트 상담", "detail": "https://ex.com/i"},
        )
        await _item(
            client, auth_headers, t["id"], title="미백", body=_body("하얀 치아")
        )
        await _item(client, auth_headers, t["id"], title="초안", status="DRAFT")
        manual = json.dumps([{"title": "직접 쓴 카드"}], ensure_ascii=False)
        section_id = await _widget(contents_on["id"], cards=manual)

        data = {
            "mode": "content",
            "source": {"kind": "content_type", "id": t["id"]},
            "sort": "title",
            "limit": 6,
            "mapping": {
                "title": "title",
                "description": "summary",
                "image_url": "thumbnail",
                "link_url": "field:detail",
            },
            "empty_text": " 아직  없어요 ",
        }
        preview = await client.post(
            f"{SECTIONS}/{section_id}/data-source/preview",
            headers=auth_headers,
            json={"data_source": data},
        )
        assert preview.status_code == 200, preview.text
        got = preview.json()["data"]
        assert got["available"] is True and got["empty_text"] == "아직 없어요"
        assert [i["title"] for i in got["items"]] == ["미백", "임플란트"]
        # 미리보기는 저장하지 않는다
        assert (await _view(client, auth_headers, section_id))["data_source"] is None

        saved = await _put(client, auth_headers, section_id, data)
        assert saved.status_code == 200, saved.text
        stored = saved.json()["data"]["data_source"]
        assert stored["mapping"]["link_url"] == "field:detail"
        # 출력 방식을 안 보내면 카드형 (T-296)
        assert stored["display"] == "CARD"
        assert stored["empty_text"] == "아직 없어요"

        [section] = await _public_sections(contents_on["id"])
        cards = json.loads(_setting(section, "cards") or "[]")
        assert cards == [
            {
                "title": "미백",
                "description": "",
                "image_url": "",
                "image_alt": "",
                "link_url": "",
            },
            {
                "title": "임플란트",
                "description": "오래 쓰는 치아",
                "image_url": "https://cdn.example.com/a.webp",
                "image_alt": "",
                "link_url": "https://ex.com/i",
            },
        ]

        # 참조 표에 연결이 남는다 (사용 위치 · 영향)
        async with _TestSession() as session:
            await session.execute(
                text("SELECT set_config('app.is_super_admin', 'true', true)")
            )
            keys = await content_reference.desired(
                session, uuid.UUID(contents_on["id"])
            )
        assert (
            "section",
            uuid.UUID(section_id),
            "content_type",
            uuid.UUID(t["id"]),
        ) in keys

        # 직접 입력으로 — 연결 설정은 남기고, 홈페이지는 예전 직접 입력 값
        back = await _put(
            client, auth_headers, section_id, {**stored, "mode": "manual"}
        )
        assert back.status_code == 200, back.text
        assert back.json()["data"]["data_source"]["source"]["id"] == t["id"]
        [section] = await _public_sections(contents_on["id"])
        assert _setting(section, "cards") == manual

    async def test_display_saved_and_sent_to_site(
        self, client: AsyncClient, auth_headers: dict, contents_on: dict
    ):
        """출력 방식 (T-296, PM-05) — 고른 값을 저장하고 홈페이지 data_source 로."""
        t = await _service_type(client, auth_headers)
        await _item(client, auth_headers, t["id"], title="임플란트")
        section_id = await _widget(contents_on["id"])
        view = await _view(client, auth_headers, section_id)
        assert view["widget"]["displays"] == ["CARD", "LIST", "GALLERY"]

        data = {
            "mode": "content",
            "source": {"kind": "content_type", "id": t["id"]},
            "mapping": {"title": "title"},
            "display": "GALLERY",
        }
        saved = await _put(client, auth_headers, section_id, data)
        assert saved.status_code == 200, saved.text
        assert saved.json()["data"]["data_source"]["display"] == "GALLERY"
        [section] = await _public_sections(contents_on["id"])
        assert (section.data_source or {})["display"] == "GALLERY"

        # 직접 입력으로 돌려도 고른 방식은 남는다 — 다시 연결하면 그대로
        stored = saved.json()["data"]["data_source"]
        back = await _put(
            client, auth_headers, section_id, {**stored, "mode": "manual"}
        )
        assert back.status_code == 200, back.text
        assert back.json()["data"]["data_source"]["display"] == "GALLERY"

        listed = await _put(
            client, auth_headers, section_id, {**data, "display": "LIST"}
        )
        assert listed.json()["data"]["data_source"]["display"] == "LIST"

    async def test_missing_source_falls_back_and_text_uses_first(
        self, client: AsyncClient, auth_headers: dict, contents_on: dict
    ):
        t = await _service_type(client, auth_headers)
        await _item(client, auth_headers, t["id"], title="소개", body=_body("본문 글"))
        section_id = await _widget(contents_on["id"], "TEXT")
        resp = await _put(
            client,
            auth_headers,
            section_id,
            {
                "mode": "content",
                "source": {"kind": "content_type", "id": t["id"]},
                "mapping": {"section_title": "title", "body": "body"},
            },
        )
        assert resp.status_code == 200, resp.text
        # 하나만 보여 주는 텍스트 위젯은 출력 방식이 없다 (T-296)
        assert "display" not in resp.json()["data"]["data_source"]
        view = await _view(client, auth_headers, section_id)
        assert view["widget"]["displays"] == []
        [section] = await _public_sections(contents_on["id"])
        assert _setting(section, "section_title") == "소개"
        assert _setting(section, "body") == "본문 글"

        # 유형을 지우면 직접 입력 값(없음)으로
        await _sql(
            "UPDATE content_types SET deleted_at = now() WHERE id = :id",
            {"id": t["id"]},
        )
        [section] = await _public_sections(contents_on["id"])
        assert _setting(section, "section_title") is None

    async def test_board_posts_with_post_links(
        self, client: AsyncClient, auth_headers: dict, contents_on: dict
    ):
        board = (
            await client.post(
                BOARDS, json={"name": "소식", "slug": "news"}, headers=auth_headers
            )
        ).json()["data"]
        post = await client.post(
            f"{BOARDS}/{board['id']}/posts",
            json={
                "title": "가을 행사",
                "body": [{"type": "p", "text": "10월에 해요"}],
                "status": "PUBLISHED",
            },
            headers=auth_headers,
        )
        assert post.status_code == 201, post.text
        post_id = post.json()["data"]["id"]
        section_id = await _widget(contents_on["id"], "FAQ")
        base = {"mode": "content", "source": {"kind": "board", "id": board["id"]}}
        # 글 주소는 링크 자리에만
        wrong = await _put(
            client,
            auth_headers,
            section_id,
            {**base, "mapping": {"question": "title", "answer": "url"}},
        )
        assert wrong.status_code == 400
        assert wrong.json()["error"]["field"] == "mapping.answer"
        resp = await _put(
            client,
            auth_headers,
            section_id,
            {
                **base,
                "sort": "latest",
                "limit": 3,
                "mapping": {"question": "title", "answer": "summary"},
            },
        )
        assert resp.status_code == 200, resp.text
        cards_id = await _widget(contents_on["id"], "CARD_GRID")
        resp = await _put(
            client,
            auth_headers,
            cards_id,
            {**base, "mapping": {"title": "title", "link_url": "url"}},
        )
        assert resp.status_code == 200, resp.text
        sections = {
            s.section_type: s for s in await _public_sections(contents_on["id"])
        }
        items = json.loads(_setting(sections["FAQ"], "faq_items") or "[]")
        assert items == [{"question": "가을 행사", "answer": "10월에 해요"}]
        cards = json.loads(_setting(sections["CARD_GRID"], "cards") or "[]")
        assert cards[0]["link_url"] == f"post:news:{post_id}"

    async def test_other_tenant_cannot_use_or_see(
        self,
        client: AsyncClient,
        auth_headers: dict,
        contents_on: dict,
        tenant_b_headers: dict,
    ):
        t = await _service_type(client, auth_headers)
        section_id = await _widget(contents_on["id"])
        other = await client.get(
            f"{SECTIONS}/{section_id}/data-source", headers=tenant_b_headers
        )
        assert other.status_code == 404
        unauthorized = await client.get(f"{SECTIONS}/{section_id}/data-source")
        assert unauthorized.status_code == 401
        assert t["id"]
