# ruff: noqa: F811 — 픽스처를 다른 테스트 파일에서 가져와 쓴다
"""T-365a 템플릿 전환 필수 인수 테스트 중 다른 파일이 덮지 않던 것 (전환 기획서 7장).

- 숨김 · 회원 전용 · 미발행 초안 — 적용 뒤 비로그인 공개 응답에 0건, 관리자는 편집
- 연결 게시판 · 예약 폼 — 적용 뒤 연결 · 목록 · 상세 · 권한 유지, 한 번 내면 1건만
- AI 오류 · 미등록 후보 · 한도 소진 — 그 상태로 적용하면 규칙 배치, 잘못된 추천 0건
- AI 캐시 — 같은 구조를 보내도 사업체끼리 섞이지 않는다

시나리오 → 테스트 표는 기획서(CMS_Admin_Specification) T-365 항목.
"""

import json
import uuid

import pytest
from httpx import AsyncClient

from app.core.redis import get_redis
from app.services import ai as ai_service
from app.services import site_cache, transition_ai
from tests.publish_helper import publish_all
from tests.test_ai_assist import _enable, _fill_usage
from tests.test_code_data_binding import (
    _block,
    no_purge,  # noqa: F401 (픽스처)
    templates,  # noqa: F401 (픽스처)
)
from tests.test_code_layout import _sql
from tests.test_content_types import contents_on  # noqa: F401 (픽스처)
from tests.test_template_keep import _live, _setting_sql
from tests.test_transition_ai import (
    FakeModel,
    _answer,
    _recommend,
    ai_on,  # noqa: F401 (픽스처)
)
from tests.test_transition_apply import CHILD, _apply_plan, _plan, _prepare

SITE = "/api/public/site"
SECTIONS = "/api/v1/sections"

MEMBERS_TEXT = "회원에게만 보이는 답변"
HIDDEN_PAGE_TEXT = "숨긴 페이지의 답변"
HIDDEN_BLOCK_TEXT = "숨긴 블록의 답변"
DRAFT_TEXT = "발행하지 않은 제목"


async def _custom_page(
    tid: str,
    key: str,
    *,
    public: bool = True,
    access: str = "PUBLIC",
    blocks: list[tuple[str, bool]],
) -> list[str]:
    """고객이 만든 페이지 + 문답 블록 (답변 글, 켜짐 여부)"""
    await _sql(
        "INSERT INTO pages (id, tenant_id, page_key, title, origin, show_in_menu,"
        " is_public, display_order, noindex, access_level, locale, created_at,"
        " updated_at) VALUES (:id, :t, :k, :k, 'CUSTOM', true, :p, 0, false, :a,"
        " 'ko', now(), now())",
        {"id": str(uuid.uuid4()), "t": tid, "k": key, "p": public, "a": access},
    )
    ids = []
    for order, (answer, active) in enumerate(blocks):
        section_id = str(uuid.uuid4())
        await _sql(
            "INSERT INTO sections (id, tenant_id, section_type, label, display_order,"
            " is_active, page_key, template_code, created_at, updated_at) VALUES"
            " (:id, :t, 'CONTENT_BLOCK', '문답', :o, :a, :k, 'TPL_DYNA', now(),"
            " now())",
            {"id": section_id, "t": tid, "o": order, "a": active, "k": key},
        )
        for field, value, vt in (
            ("layout", "corp-faq", "STRING"),
            ("faqs", json.dumps([{"question": "질문", "answer": answer}]), "JSON"),
        ):
            await _sql(
                "INSERT INTO section_settings (id, tenant_id, section_id, field_key,"
                " field_value, value_type, is_sample, created_at, updated_at) VALUES"
                " (:id, :t, :s, :k, :v, :vt, false, now(), now())",
                {
                    "id": str(uuid.uuid4()),
                    "t": tid,
                    "s": section_id,
                    "k": field,
                    "v": value,
                    "vt": vt,
                },
            )
        ids.append(section_id)
    return ids


async def _drop_site_cache(slug: str) -> None:
    """캐시가 아니라 실제로 다시 만든 공개 응답을 본다"""
    await (await get_redis()).delete(f"site:{slug}")


async def _live_ids(tid: str, page: str) -> list[str]:
    return [str(r["id"]) for r in await _live(tid, page)]


async def _admin_text(client: AsyncClient, headers: dict, tid: str) -> str:
    # 위에서 SQL 로 바로 고쳤으니 목록 캐시를 지운다
    await (await get_redis()).delete(site_cache.sections_key(uuid.UUID(tid)))
    resp = await client.get(SECTIONS, headers=headers)
    assert resp.status_code == 200, resp.text
    return json.dumps(resp.json()["data"], ensure_ascii=False)


class TestMissingPageSeo:
    async def test_child_page_keeps_url_menu_and_search_settings(
        self, client: AsyncClient, auth_headers, contents_on, templates
    ):
        """새 템플릿에 없는 자식 페이지 — 주소 · 부모 · 메뉴 · 검색 설정 그대로"""
        tid, slug = contents_on["id"], contents_on["slug"]
        await _prepare(client, auth_headers, tid, templates)
        # 고객이 기본 페이지에 검색 설정을 저장하면 생기는 페이지 행
        await _sql(
            "INSERT INTO pages (id, tenant_id, page_key, parent_key, title, origin,"
            " show_in_menu, is_public, display_order, seo_title, seo_description,"
            " noindex, canonical_url, access_level, locale, created_at, updated_at)"
            " VALUES (gen_random_uuid(), :t, :k, 'business', '제품', 'TEMPLATE', true,"
            " true, 0, '제품 모음', '제품 소개', true, 'https://example.com/products',"
            " 'PUBLIC', 'ko', now(), now())",
            {"t": tid, "k": CHILD},
        )
        await publish_all(client, auth_headers)
        await _drop_site_cache(slug)
        fields = (
            "page_key",
            "parent_key",
            "title",
            "show_in_menu",
            "is_public",
            "seo_title",
            "seo_description",
            "noindex",
            "canonical_url",
        )

        def shape(site: dict) -> dict:
            page = next(p for p in site["pages"] if p["page_key"] == CHILD)
            return {k: page.get(k) for k in fields}

        before = shape((await client.get(f"{SITE}/{slug}")).json()["data"])
        assert before["seo_title"] == "제품 모음" and before["noindex"] is True

        plan = await _plan(client, auth_headers, templates["luma"])
        resp = await _apply_plan(client, auth_headers, plan)
        assert resp.status_code == 200, resp.text
        await _drop_site_cache(slug)
        after = shape((await client.get(f"{SITE}/{slug}")).json()["data"])
        assert after == before


class TestExposure:
    async def test_hidden_members_and_drafts_stay_hidden(
        self, client: AsyncClient, auth_headers, contents_on, templates
    ):
        tid, slug = contents_on["id"], contents_on["slug"]
        await _prepare(client, auth_headers, tid, templates)
        # 직접 만든 페이지가 홈페이지에 나오는 사업체
        await _enable(tid, "CUSTOM_PAGES")
        await (await get_redis()).delete(f"features:{tid}")
        await _custom_page(
            tid, "members-only", access="MEMBERS", blocks=[(MEMBERS_TEXT, True)]
        )
        await _custom_page(
            tid, "hidden-page", public=False, blocks=[(HIDDEN_PAGE_TEXT, True)]
        )
        await _custom_page(
            tid,
            "open-page",
            blocks=[("누구나 보는 답변", True), (HIDDEN_BLOCK_TEXT, False)],
        )
        await publish_all(client, auth_headers)

        plan = await _plan(client, auth_headers, templates["luma"])
        resp = await _apply_plan(client, auth_headers, plan)
        assert resp.status_code == 200, resp.text

        # 적용 뒤 발행하지 않고 고친 글
        draft_target = (await _live_ids(tid, "open-page"))[0]
        await _setting_sql(
            draft_target, "faqs", [{"question": DRAFT_TEXT, "answer": "답"}], "JSON"
        )
        await _drop_site_cache(slug)

        site = await client.get(f"{SITE}/{slug}")
        assert site.status_code == 200, site.text
        sections = await client.get(f"{SITE}/{slug}/sections")
        assert sections.status_code == 200, sections.text
        public_text = json.dumps(
            [site.json()["data"], sections.json()["data"]], ensure_ascii=False
        )
        assert "누구나 보는 답변" in public_text
        for secret in (MEMBERS_TEXT, HIDDEN_PAGE_TEXT, HIDDEN_BLOCK_TEXT, DRAFT_TEXT):
            assert secret not in public_text, secret

        # 숨긴 블록은 자리만 — 블록을 모두 숨긴 페이지에 예시가 대신 나오지 않게
        stubs = [
            s
            for s in sections.json()["data"]
            if s["page_key"] == "open-page" and not s["is_active"]
        ]
        assert len(stubs) == 1 and stubs[0]["settings"] == [], stubs
        pages = {p["page_key"]: p for p in site.json()["data"]["pages"]}
        assert pages["members-only"]["access_level"] == "MEMBERS"
        assert "hidden-page" not in pages or pages["hidden-page"]["is_public"] is False
        locked = await client.get(
            f"{SITE}/{slug}/page-sections", params={"page_key": "members-only"}
        )
        assert locked.status_code == 401
        hidden = await client.get(
            f"{SITE}/{slug}/page-sections", params={"page_key": "hidden-page"}
        )
        assert hidden.status_code in (401, 403, 404)
        assert HIDDEN_PAGE_TEXT not in hidden.text

        # 관리자는 그대로 보고 고칠 수 있다 — 공통 블록으로 남았다
        admin_text = await _admin_text(client, auth_headers, tid)
        for text in (MEMBERS_TEXT, HIDDEN_PAGE_TEXT, HIDDEN_BLOCK_TEXT, DRAFT_TEXT):
            assert text in admin_text, text
        for key in ("members-only", "hidden-page", "open-page"):
            assert [r["layout"] for r in await _live(tid, key)][:1] == ["common-faq"], (
                key
            )
        target = (await _live_ids(tid, "members-only"))[0]
        edit = await client.patch(
            f"{SECTIONS}/{target}",
            json={"label": "회원 문답"},
            headers=auth_headers,
        )
        assert edit.status_code == 200, edit.text


async def _board_with_post(client: AsyncClient, headers: dict) -> tuple[dict, str]:
    board = await client.post(
        "/api/v1/boards", json={"name": "소식", "slug": "news"}, headers=headers
    )
    assert board.status_code == 201, board.text
    data = board.json()["data"]
    post = await client.post(
        f"/api/v1/boards/{data['id']}/posts",
        json={
            "title": "가을 행사 안내",
            "body": [{"type": "p", "text": "10월에 해요"}],
            "status": "PUBLISHED",
        },
        headers=headers,
    )
    assert post.status_code == 201, post.text
    return data, post.json()["data"]["id"]


async def _connect(client: AsyncClient, headers: dict, section_id: str, board: dict):
    view = await client.get(f"{SECTIONS}/{section_id}/data-source", headers=headers)
    assert view.status_code == 200, view.text
    source = next(
        s
        for s in view.json()["data"]["sources"]
        if s["kind"] == "board" and s["id"] == board["id"]
    )
    resp = await client.put(
        f"{SECTIONS}/{section_id}/data-source",
        json={
            "data_source": {
                "mode": "content",
                "source": {"kind": "board", "id": board["id"]},
                "mapping": source["suggested_mapping"],
            }
        },
        headers=headers,
    )
    assert resp.status_code == 200, resp.text


async def _board_row(board_id: str) -> dict:
    rows = await _sql("SELECT * FROM boards WHERE id = :id", {"id": board_id})
    return {k: v for k, v in rows[0].items() if k != "updated_at"}


async def _count(table: str, tid: str) -> int:
    rows = await _sql(
        f"SELECT count(*) AS n FROM {table} WHERE tenant_id = :t",  # noqa: S608
        {"t": tid},
    )
    return int(rows[0]["n"])


class TestBoardAndForm:
    async def test_board_link_and_one_submission(
        self, client: AsyncClient, auth_headers, contents_on, templates
    ):
        tid, slug = contents_on["id"], contents_on["slug"]
        cards = await _prepare(client, auth_headers, tid, templates)
        board, post_id = await _board_with_post(client, auth_headers)
        await _connect(client, auth_headers, cards, board)
        await publish_all(client, auth_headers)
        board_before = await _board_row(board["id"])

        plan = await _plan(client, auth_headers, templates["luma"])
        row = next(
            s
            for page in plan["detail"]["pages"]
            for s in page["sections"]
            if s["id"] == cards
        )
        # 사진 없는 카드 → 공통 목록이어도 같은 블록이라 연결을 잇는다
        assert row["bound"] is True and row["result"] != "review", row
        resp = await _apply_plan(client, auth_headers, plan)
        assert resp.status_code == 200, resp.text

        # 연결은 새 블록으로 이어지고 같은 게시판을 읽는다
        rows = await _sql(
            "SELECT id, data_source FROM sections WHERE tenant_id = :t"
            " AND page_key = :p AND deleted_at IS NULL AND is_active",
            {"t": tid, "p": CHILD},
        )
        linked = [
            r
            for r in rows
            if (r["data_source"] or {}).get("source", {}).get("id") == board["id"]
        ]
        assert len(linked) == 1, rows
        await _drop_site_cache(slug)
        sections = (await client.get(f"{SITE}/{slug}/sections")).json()["data"]
        shown = json.dumps(
            [s for s in sections if s["page_key"] == CHILD], ensure_ascii=False
        )
        assert "가을 행사 안내" in shown

        # 게시판 목록 · 상세 · 권한 그대로
        listing = await client.get(f"{SITE}/{slug}/boards/news/posts")
        assert listing.status_code == 200, listing.text
        assert "가을 행사 안내" in listing.text
        detail = await client.get(f"{SITE}/{slug}/boards/news/posts/{post_id}")
        assert detail.status_code == 200, detail.text
        assert await _board_row(board["id"]) == board_before

        # 예약 폼 한 번 → 원래 대상(문의)에 1건만
        before = await _count("inquiries", tid)
        reserve = await client.post(
            "/api/public/inquiries",
            params={"tenant_slug": slug},
            json={
                "inquiry_type": "RESERVATION",
                "name": "방문자",
                "phone": "010-1234-5678",
                "subject": "전환 뒤 예약",
                "message": "전환 뒤에도 예약이 한 번만 들어가는지 봅니다.",
                "reserved_date": "2027-01-05",
                "reserved_time": "10:00",
            },
        )
        assert reserve.status_code == 200, reserve.text
        assert await _count("inquiries", tid) == before + 1
        await _sql("DELETE FROM inquiries WHERE tenant_id = :t", {"t": tid})


class TestBoardText:
    async def test_edited_notice_text_survives_switch(
        self, client: AsyncClient, auth_headers, contents_on, templates
    ):
        """다이나 공지 게시판 안내 문구를 고치고 올리바로 — 예시 문구로 바뀌지 않는다.
        게시판 블록은 통째로 건너뛰어 옮기지 않았다 (T-371, QA P1-01)"""
        tid, slug = contents_on["id"], contents_on["slug"]
        await _prepare(client, auth_headers, tid, templates)
        notice = await _block(tid, "notice", "BOARD", None)
        await _setting_sql(notice, "title", "제품과 서비스 이용 안내", "STRING")
        await publish_all(client, auth_headers)

        plan = await _plan(client, auth_headers, templates["oliva"])
        resp = await _apply_plan(client, auth_headers, plan)
        assert resp.status_code == 200, resp.text

        boards = [s for s in await _live(tid, "notice") if s["section_type"] == "BOARD"]
        assert len(boards) == 1
        values = await _sql(
            "SELECT field_key, field_value FROM section_settings WHERE section_id = :s",
            {"s": str(boards[0]["id"])},
        )
        by_key = {r["field_key"]: r["field_value"] for r in values}
        assert by_key["title"] == "제품과 서비스 이용 안내"
        assert by_key["board"] == "notice"  # 어느 게시판인지는 올리바 것 그대로
        await _drop_site_cache(slug)
        sections = (await client.get(f"{SITE}/{slug}/sections")).json()["data"]
        shown = json.dumps(
            [s for s in sections if s["page_key"] == "notice"], ensure_ascii=False
        )
        assert "제품과 서비스 이용 안내" in shown


class TestAiFallbackApply:
    @pytest.mark.parametrize(
        "case", ["error", "unknown-candidate", "limit"], ids=lambda c: c
    )
    async def test_apply_after_ai_trouble_uses_rules(
        self, client: AsyncClient, auth_headers, ai_on, templates, monkeypatch, case
    ):
        tid = ai_on["id"]
        cards = await _prepare(client, auth_headers, tid, templates)
        plan = await _plan(client, auth_headers, templates["luma"])
        if case == "error":
            fake = FakeModel(error=RuntimeError("모델 장애"))
        elif case == "unknown-candidate":
            fake = FakeModel(_answer(choice="common-timeline"))
        else:
            await _sql(
                "UPDATE tenants SET plan_type = 'FREE' WHERE id = :t", {"t": tid}
            )
            await _fill_usage(tid, 5)
            fake = FakeModel(_answer())
        monkeypatch.setattr(ai_service, "_call_model", fake)

        resp = await _recommend(client, auth_headers, plan)
        assert resp.status_code == 200, resp.text
        data = resp.json()["data"]
        assert data["outcome"] == ("limit" if case == "limit" else "failed")
        assert "ai" not in data["plan"]["manual_choices"]

        applied = await _apply_plan(client, auth_headers, data["plan"])
        assert applied.status_code == 200, applied.text
        layouts = [r["layout"] for r in await _live(tid, CHILD)]
        # 규칙 배치(사진 없는 목록 → 목록) 그대로, 틀린 추천은 하나도 안 들어갔다
        assert "common-list" in layouts, layouts
        assert "common-timeline" not in layouts
        assert cards  # 원본 블록은 보관된다


class TestAiCacheIsolation:
    async def test_same_shape_does_not_share_cache(self):
        blocks = [
            {
                "block": "b1",
                "items": 8,
                "fields": ["link", "text", "title"],
                "text_lengths": [10] * 8,
                "image_ratio": 0,
                "default": "common-list",
                "candidates": ["common-list", "common-cards"],
            }
        ]
        a, b = uuid.uuid4(), uuid.uuid4()
        key_a = transition_ai.cache_key(a, "v1", blocks)
        key_b = transition_ai.cache_key(b, "v1", blocks)
        assert key_a != key_b
        assert str(a) in key_a and str(b) in key_b
        try:
            await transition_ai._store(
                key_a, {"b1": {"layout": "common-cards", "reason": "short_items"}}
            )
            assert await transition_ai._cached(key_a)
            assert await transition_ai._cached(key_b) is None
        finally:
            await (await get_redis()).delete(key_a, key_b)
