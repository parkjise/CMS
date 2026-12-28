"""새 템플릿에 없는 페이지 · 블록 유지 (T-359, 전환 기획서 4.2)

- 변환 규칙(template_convert) — 연혁 · 문답 · 표 · 의료진 · 갤러리 · 막힘 ·
  되돌려 옮기기
- 다이나 → 루마: 손댄 다이나 전용 페이지는 같은 id · 주소의 공통 페이지, 상위도
  함께, 예시 그대로인 페이지는 제외 후보. 상단 제목 띠는 루마 블록으로, 나머지는
  공통 블록 사본
- 루마 → 다이나: 원본을 되살리고 사본에서 고친 글을 원본에, 사본은 보관 (중복 없음)
- 되돌리기 · 메뉴 후보 · 페이지 한도 · 직접 만든 페이지 · 재현 못 하는 블록은 409
"""

# ruff: noqa: F811

import json
import uuid

from httpx import AsyncClient

from app.services import code_layout, section_manage
from app.services import template_convert as rules
from app.services.template_convert import Value
from tests.publish_helper import publish_all
from tests.test_code_data_binding import (
    _apply,
    _block,
    _rows,
    no_purge,  # noqa: F401 (픽스처)
    templates,  # noqa: F401 (픽스처)
)
from tests.test_code_layout import _sql
from tests.test_content_types import contents_on  # noqa: F401 (픽스처)

PAGES = "/api/v1/pages"
MENU = "/api/v1/site-settings/menu"


def _v(value, sample: bool = False) -> Value:
    return Value(value, sample)


class TestRules:
    def test_history_years_become_timeline_events_in_order(self):
        years = [
            {
                "year": 2024,
                "months": [
                    {"month": 5, "events": [{"text": "본사 이전", "highlight": True}]},
                    {"month": 0, "events": [{"text": "인증 획득"}]},
                ],
            },
            {"year": 2020, "months": [{"month": 3, "events": [{"text": "설립"}]}]},
        ]
        conv = rules.convert(
            "HISTORY_TIMELINE",
            {
                "title": _v("연혁"),
                "years": _v(years),
                "ranges": _v([{"from": 2020, "to": 2024}], True),
            },
        )
        assert [b.layout for b in conv.blocks] == ["common-timeline"]
        events = conv.blocks[0].settings["events"][0]
        assert [e["event"] for e in events] == ["본사 이전", "인증 획득", "설립"]
        assert events[0] == {
            "year": "2024",
            "month": "5",
            "event": "본사 이전",
            "highlight": "true",
        }
        assert "month" not in events[1]
        assert conv.blocks[0].settings["title"] == ("연혁", False)
        assert conv.problems == []

    def test_faq_keeps_items_and_is_invertible(self):
        faqs = [{"id": "q1", "question": "주차?", "answer": "가능"}]
        conv = rules.convert(
            "CONTENT_BLOCK",
            {
                "layout": _v("corp-faq", True),
                "open_first": _v("true", True),
                "eyebrow": _v("FAQ", True),
                "title": _v("자주 묻는 질문"),
                "faqs": _v(faqs),
            },
        )
        block = conv.blocks[0]
        assert block.layout == "common-faq"
        assert block.settings["faqs"] == (faqs, False)
        assert block.settings["eyebrow"] == ("FAQ", True)
        assert block.items == (
            "faqs",
            "faqs",
            {"question": "question", "answer": "answer"},
        )
        assert block.scalars["title"] == "title"

    def test_menu_and_spec_tables(self):
        carte = [
            {
                "group": "파스타",
                "name": "알리오",
                "price": "18,000",
                "description": "마늘",
            },
            {"group": "파스타", "name": "카르보", "price": "19,000"},
        ]
        conv = rules.convert(
            "CONTENT_BLOCK",
            {"layout": _v("menu-carte", True), "carte_items": _v(carte)},
        )
        table = conv.blocks[-1]
        assert table.layout == "common-table"
        assert [c["label"] for c in table.settings["columns"][0]] == [
            "분류",
            "이름",
            "가격",
            "설명",
        ]
        assert table.settings["rows"][0][1] == {
            "c1": "파스타",
            "c2": "카르보",
            "c3": "19,000",
        }

        spec = rules.convert(
            "CONTENT_BLOCK",
            {
                "layout": _v("corp-table", True),
                "columns": _v(["장비", "모델"]),
                "rows": _v([{"title": "5축", "c1": "DMU 65"}]),
            },
        )
        block = spec.blocks[0]
        assert block.layout == "common-table"
        assert [c["label"] for c in block.settings["columns"][0]] == ["장비", "모델"]
        assert block.settings["rows"][0] == [{"c1": "5축", "c2": "DMU 65"}]

    def test_team_gallery_cards_keep_alt_and_links(self):
        doctors = rules.convert(
            "CONTENT_BLOCK",
            {
                "doctors": _v(
                    [{"name": "김원장", "role": "대표원장", "image_url": "/d.jpg"}]
                )
            },
        )
        assert doctors.blocks[0].layout == "common-team"
        photos = rules.convert(
            "CONTENT_BLOCK",
            {"photos": _v([{"image_url": "/p.jpg", "alt": "입구 사진"}])},
        )
        assert photos.blocks[0].layout == "common-gallery"
        assert photos.blocks[0].settings["photos"][0] == [
            {"image_url": "/p.jpg", "alt": "입구 사진"}
        ]
        files = rules.convert(
            "CONTENT_BLOCK",
            {
                "files": _v(
                    [
                        {
                            "title": "카탈로그",
                            "text": "PDF",
                            "file_url": "https://x/a.pdf",
                        }
                    ]
                )
            },
        )
        assert files.blocks[0].layout == "common-list"
        assert files.blocks[0].settings["items"][0][0]["link_url"] == "https://x/a.pdf"

    def test_media_with_buttons_and_leftover_paragraphs(self):
        conv = rules.convert(
            "CONTENT_BLOCK",
            {
                "layout": _v("corp-statements", True),
                "title": _v("미션"),
                "image_url": _v("/m.jpg"),
                "mission_text": _v("고객 성공"),
                "button_label": _v("문의"),
                "button_url": _v("/inquiry"),
                "search_label": _v("검색"),
            },
        )
        block = conv.blocks[0]
        assert block.layout == "common-media"
        assert block.settings["body"] == ("고객 성공", False)
        assert block.settings["button_url"] == ("/inquiry", False)
        # 화면 이름표 칸은 옮기지 않는다
        assert all("검색" not in str(v) for v in block.settings.values())

    def test_video_is_a_problem_only_when_edited(self):
        videos = [{"video_id": "abc123", "title": "소개 영상"}]
        edited = rules.convert(
            "VIDEO_PLAYLIST", {"title": _v("영상", True), "videos": _v(videos)}
        )
        assert edited.edited_problems == ["videos"]
        sample = rules.convert(
            "VIDEO_PLAYLIST", {"title": _v("영상", True), "videos": _v(videos, True)}
        )
        assert sample.problems == ["videos"]
        assert sample.edited_problems == []

    def test_invert_moves_copy_edits_back(self):
        source = {
            "title": _v("문답"),
            "faqs": _v([{"id": "a", "question": "Q1", "answer": "A1", "x": "keep"}]),
        }
        block = rules.convert("CONTENT_BLOCK", source).blocks[0]
        copy = {
            "title": _v("고친 제목"),
            "faqs": _v(
                [
                    {"id": "a", "question": "Q1 고침", "answer": "A1"},
                    {"question": "Q2", "answer": "A2"},
                ]
            ),
        }
        out = rules.invert(block, copy, source)
        assert out["title"] == ("고친 제목", "STRING")
        rows, kind = out["faqs"]
        assert kind == "JSON"
        # 원본 항목의 다른 칸(x)은 지키고, 새 항목은 더한다
        assert rows[0] == {
            "id": "a",
            "question": "Q1 고침",
            "answer": "A1",
            "x": "keep",
        }
        assert rows[1] == {"question": "Q2", "answer": "A2"}
        # 예시 그대로인 사본 칸은 옮기지 않는다
        assert rules.invert(block, {"title": _v("다른 글", True)}, source) == {}

    def test_common_code_rules(self):
        assert all(
            layout.startswith(code_layout.COMMON_PREFIX)
            for layout in section_manage.COMMON_LAYOUTS
        )
        common = code_layout.COMMON_CODE
        assert code_layout.drawable("CONTENT_BLOCK", common, "TPL_LUMA")
        assert not code_layout.drawable("CONTENT_BLOCK", common, None)
        assert code_layout.section_code("CONTENT_BLOCK", "TPL_LUMA", "common-faq") == (
            common
        )
        assert (
            code_layout.section_code("CONTENT_BLOCK", "TPL_LUMA", "faq") == "TPL_LUMA"
        )
        assert code_layout.section_code("CONTENT_BLOCK", None, "common-faq") is None


# ── 실제 템플릿으로 바꾸기 ──────────────────────────────────────────────────


async def _setting_sql(section_id: str, key: str, value, value_type: str) -> None:
    raw = value if isinstance(value, str) else json.dumps(value, ensure_ascii=False)
    await _sql(
        "UPDATE section_settings SET field_value = :v, value_type = :vt,"
        " is_sample = false, updated_at = now()"
        " WHERE section_id = :s AND field_key = :k",
        {"v": raw, "vt": value_type, "s": section_id, "k": key},
    )


async def _page(tenant_id: str, key: str) -> dict | None:
    rows = await _rows(
        "SELECT id, origin, deleted_at, parent_key FROM pages"
        " WHERE tenant_id = :t AND page_key = :k",
        {"t": tenant_id, "k": key},
    )
    return dict(rows[0]) if rows else None


async def _live(tenant_id: str, page: str) -> list[dict]:
    rows = await _rows(
        "SELECT s.id, s.section_type, s.template_code, s.source_section_id,"
        " s.display_order, l.field_value AS layout FROM sections s"
        " LEFT JOIN section_settings l"
        " ON l.section_id = s.id AND l.field_key = 'layout'"
        " WHERE s.tenant_id = :t AND s.page_key = :p AND s.deleted_at IS NULL"
        " ORDER BY s.display_order",
        {"t": tenant_id, "p": page},
    )
    return [dict(r) for r in rows]


async def _values(section_id) -> dict[str, str]:
    rows = await _rows(
        "SELECT field_key, field_value FROM section_settings WHERE section_id = :s",
        {"s": str(section_id)},
    )
    return {r["field_key"]: r["field_value"] for r in rows}


async def _pages_api(client: AsyncClient, headers: dict) -> None:
    """페이지 목록 — 페이지 맞추기(sync)를 부른다"""
    resp = await client.get(PAGES, headers=headers)
    assert resp.status_code == 200, resp.text
    return resp.json()["data"]


class TestKeepPages:
    async def test_dyna_page_kept_as_common_and_back(
        self, client: AsyncClient, auth_headers, contents_on, templates
    ):
        tid = contents_on["id"]
        await _apply(client, auth_headers, templates["hospital"])
        data = await _pages_api(client, auth_headers)
        used_before = data["limits"]["used"]
        history = await _block(tid, "about-history", "HISTORY_TIMELINE", None)
        hero = await _block(tid, "about-history", "SUB_HERO", None)
        await _setting_sql(hero, "title", "우리 걸어온 길", "STRING")
        # 루마에 없는 상위(business) 아래 손댄 하위 페이지
        tech = await _block(tid, "business-tech", "CONTENT_BLOCK", "corp-table")
        await _setting_sql(tech, "title", "우리 장비", "STRING")
        original = await _values(history)
        years = json.loads(original["years"])
        page_before = await _page(tid, "about-history")

        # 바꾸기 전 영향 — 남는 페이지 · 제외 후보
        resp = await client.get(
            f"/api/v1/templates/{templates['luma']}/switch-detail",
            headers=auth_headers,
        )
        assert resp.status_code == 200, resp.text
        detail = resp.json()["data"]
        result = {p["page_key"]: p["result"] for p in detail["pages"]}
        assert result["about-history"] == "common_planned"
        # 손대지 않은 다이나 전용 페이지는 제외 후보
        excluded = {p["page_key"] for p in detail["excluded_pages"]}
        assert "recruit" in excluded and "about-history" not in excluded
        assert result["recruit"] == "excluded"
        assert detail["summary"]["blocking"] == 0

        await _apply(client, auth_headers, templates["luma"])
        data = await _pages_api(client, auth_headers)
        page = await _page(tid, "about-history")
        # 같은 id · 주소의 공통 페이지 — 상위(about)는 루마에도 있어 그대로
        assert page["id"] == page_before["id"]
        assert page["origin"] == "COMMON" and page["deleted_at"] is None
        assert page["parent_key"] == "about"
        assert (await _page(tid, "about"))["origin"] == "TEMPLATE"
        # 루마에 없는 상위는 손대지 않았어도 하위를 위해 공통 페이지로
        assert (await _page(tid, "business-tech"))["origin"] == "COMMON"
        assert (await _page(tid, "business"))["origin"] == "COMMON"
        assert (await _page(tid, "business"))["deleted_at"] is None
        # 예시 그대로인 페이지는 지금처럼 빠진다
        assert (await _page(tid, "recruit"))["deleted_at"] is not None
        # 공통 페이지는 직접 만든 페이지 한도에 세지 않는다
        assert data["limits"]["used"] == used_before

        live = await _live(tid, "about-history")
        sub = next(s for s in live if s["section_type"] == "SUB_HERO")
        assert sub["template_code"] == "TPL_LUMA"
        assert str(sub["source_section_id"]) == hero
        sub_values = await _values(sub["id"])
        assert sub_values["title"] == "우리 걸어온 길"
        # 루마에 연혁 페이지가 없어 다른 페이지 예시 설명은 붙이지 않는다 (T-359b)
        assert sub_values.get("description", "") == ""
        timeline = next(s for s in live if s["layout"] == "common-timeline")
        assert timeline["template_code"] == code_layout.COMMON_CODE
        assert str(timeline["source_section_id"]) == history
        events = json.loads((await _values(timeline["id"]))["events"])
        total = sum(len(m["events"]) for y in years for m in y["months"])
        assert len(events) == total
        # 원래 순서 그대로 — 상단 띠가 먼저
        assert live.index(sub) < live.index(timeline)

        # 메뉴 후보에 공통 페이지
        menu = (await client.get(MENU, headers=auth_headers)).json()["data"]
        assert "about-history" in {p["key"] for p in menu["pages"]}

        # 공통 블록 제목을 고치고 다이나로 돌아가면 원본에 옮겨지고 사본은 보관
        await _setting_sql(str(timeline["id"]), "title", "새 연혁 제목", "STRING")
        await _apply(client, auth_headers, templates["hospital"])
        assert (await _page(tid, "about-history"))["origin"] == "TEMPLATE"
        live = await _live(tid, "about-history")
        assert [s["section_type"] for s in live].count("HISTORY_TIMELINE") == 1
        assert all(s["layout"] != "common-timeline" for s in live)
        assert (await _values(history))["title"] == "새 연혁 제목"
        assert (await _values(history))["years"] == original["years"]

    async def test_rollback_restores_pages_and_blocks(
        self, client: AsyncClient, auth_headers, contents_on, templates
    ):
        tid = contents_on["id"]
        await _apply(client, auth_headers, templates["hospital"])
        await _pages_api(client, auth_headers)
        history = await _block(tid, "about-history", "HISTORY_TIMELINE", None)
        await _setting_sql(history, "title", "고친 연혁", "STRING")
        await _apply(client, auth_headers, templates["luma"])
        assert (await _page(tid, "about-history"))["origin"] == "COMMON"

        await publish_all(client, auth_headers)
        resp = await client.post("/api/v1/templates/rollback", headers=auth_headers)
        assert resp.status_code == 200, resp.text
        assert (await _page(tid, "about-history"))["origin"] == "TEMPLATE"
        live = await _live(tid, "about-history")
        assert [str(s["id"]) for s in live if s["section_type"] == "HISTORY_TIMELINE"]
        assert all(s["template_code"] != code_layout.COMMON_CODE for s in live)

    async def test_switch_again_after_rollback(
        self, client: AsyncClient, auth_headers, contents_on, templates
    ):
        """되돌리기는 새로 만든 공통 페이지를 휴지통으로 — 다시 바꾸면 같은 주소를
        새로 만들려다 500(uq_pages_tenant_key)이었다. 휴지통 행을 되살린다 (T-370)"""
        tid = contents_on["id"]
        await _apply(client, auth_headers, templates["hospital"])
        # 페이지 목록을 열지 않아 페이지 행이 없는 상태 — 공통 페이지를 새로 만든다
        tech = await _block(tid, "business-tech", "CONTENT_BLOCK", "corp-table")
        await _setting_sql(tech, "title", "우리 장비", "STRING")
        assert await _page(tid, "business-tech") is None

        for _ in range(2):
            await _apply(client, auth_headers, templates["luma"])
            page = await _page(tid, "business-tech")
            assert page["origin"] == "COMMON" and page["deleted_at"] is None
            live = await _live(tid, "business-tech")
            assert any(s["template_code"] == code_layout.COMMON_CODE for s in live)

            await publish_all(client, auth_headers)
            resp = await client.post("/api/v1/templates/rollback", headers=auth_headers)
            assert resp.status_code == 200, resp.text
            assert (await _page(tid, "business-tech"))["deleted_at"] is not None
        rows = await _rows(
            "SELECT count(*) AS n FROM pages WHERE tenant_id = :t AND page_key = :k",
            {"t": tid, "k": "business-tech"},
        )
        assert rows[0]["n"] == 1

    async def test_shared_page_appends_unmatched_customer_block(
        self, client: AsyncClient, auth_headers, contents_on, templates
    ):
        tid = contents_on["id"]
        await _apply(client, auth_headers, templates["hospital"])
        faq = await _block(tid, "faq", "CONTENT_BLOCK", "corp-faq")
        mine = [{"question": "우리 질문", "answer": "우리 답"}]
        await _setting_sql(faq, "faqs", mine, "JSON")
        await _apply(client, auth_headers, templates["luma"])
        live = await _live(tid, "faq")
        # 루마 문답 블록이 먼저, 짝 없는 고객 블록은 공통 블록으로 끝에
        assert live[-1]["layout"] == "common-faq"
        assert str(live[-1]["source_section_id"]) == faq
        assert json.loads((await _values(live[-1]["id"]))["faqs"]) == mine
        assert any(s["layout"] == "faq-search" for s in live)

    async def test_custom_page_blocks_become_common(
        self, client: AsyncClient, auth_headers, contents_on, templates
    ):
        tid = contents_on["id"]
        await _apply(client, auth_headers, templates["hospital"])
        page_id, section_id = str(uuid.uuid4()), str(uuid.uuid4())
        await _sql(
            "INSERT INTO pages (id, tenant_id, page_key, title, origin, show_in_menu,"
            " is_public, display_order, noindex, access_level, locale, created_at,"
            " updated_at) VALUES (:id, :t, 'my-page', '내 페이지', 'CUSTOM', true,"
            " true, 0, false, 'PUBLIC', 'ko', now(), now())",
            {"id": page_id, "t": tid},
        )
        await _sql(
            "INSERT INTO sections (id, tenant_id, section_type, label, display_order,"
            " is_active, page_key, template_code, created_at, updated_at) VALUES"
            " (:id, :t, 'CONTENT_BLOCK', '내 문답', 0, true, 'my-page', 'TPL_DYNA',"
            " now(), now())",
            {"id": section_id, "t": tid},
        )
        for key, value, vt in (
            ("layout", "corp-faq", "STRING"),
            ("faqs", json.dumps([{"question": "Q", "answer": "A"}]), "JSON"),
        ):
            await _sql(
                "INSERT INTO section_settings (id, tenant_id, section_id, field_key,"
                " field_value, value_type, is_sample, created_at, updated_at) VALUES"
                " (:id, :t, :s, :k, :v, :vt, true, now(), now())",
                {
                    "id": str(uuid.uuid4()),
                    "t": tid,
                    "s": section_id,
                    "k": key,
                    "v": value,
                    "vt": vt,
                },
            )
        await _apply(client, auth_headers, templates["luma"])
        live = await _live(tid, "my-page")
        # 예시 그대로여도 직접 만든 페이지는 비지 않는다
        assert [s["layout"] for s in live] == ["common-faq"]
        assert (await _page(tid, "my-page"))["origin"] == "CUSTOM"

    async def test_unreproducible_video_blocks_apply(
        self, client: AsyncClient, auth_headers, contents_on, templates
    ):
        tid = contents_on["id"]
        await _apply(client, auth_headers, templates["hospital"])
        video = await _block(tid, "home", "VIDEO_PLAYLIST", None)
        await _setting_sql(
            video, "videos", [{"video_id": "abcdef12", "title": "우리 영상"}], "JSON"
        )
        resp = await client.get(
            f"/api/v1/templates/{templates['luma']}/switch-detail",
            headers=auth_headers,
        )
        detail = resp.json()["data"]
        assert [b["section_id"] for b in detail["blocked"]] == [video]
        assert detail["blocked"][0]["fields"] == ["videos"]
        assert detail["summary"]["blocking"] == 1

        await publish_all(client, auth_headers)
        resp = await client.post(
            "/api/v1/templates/apply",
            json={"template_id": templates["luma"]},
            headers=auth_headers,
        )
        assert resp.status_code == 409, resp.text
        error = resp.json()["error"]
        assert "영상" in error["message"] or "/home" in error["message"]
        # 아무것도 바뀌지 않았다 — 지금 템플릿 그대로, 영상 블록도 그대로
        rows = await _rows(
            "SELECT t.code FROM tenant_template_overrides o JOIN templates t"
            " ON t.id = o.template_id WHERE o.tenant_id = :t",
            {"t": tid},
        )
        assert rows[0]["code"] == "TPL_DYNA"
        assert any(str(s["id"]) == video for s in await _live(tid, "home"))


class TestCommonPageEditing:
    """공통 페이지 블록 넣기 · 지우기 (T-359c)"""

    async def _common_page(self, client: AsyncClient, headers, tid, templates) -> None:
        await _apply(client, headers, templates["hospital"])
        await _pages_api(client, headers)
        history = await _block(tid, "about-history", "HISTORY_TIMELINE", None)
        await _setting_sql(history, "title", "고친 연혁", "STRING")
        await _apply(client, headers, templates["luma"])
        assert (await _page(tid, "about-history"))["origin"] == "COMMON"

    async def test_limits_offer_common_blocks_and_add(
        self, client: AsyncClient, auth_headers, contents_on, templates
    ):
        tid = contents_on["id"]
        await self._common_page(client, auth_headers, tid, templates)
        resp = await client.get(
            "/api/v1/sections/limits?page_key=about-history", headers=auth_headers
        )
        assert resp.status_code == 200, resp.text
        limits = resp.json()["data"]
        variants = {
            t["variant"]
            for t in limits["addable_types"]
            if t["section_type"] == "CONTENT_BLOCK"
        }
        # 공통 블록 14종 — 새 템플릿 전용 블록은 아직 고르지 않는다 (T-362)
        assert variants == set(section_manage.COMMON_LAYOUTS)
        assert limits["deletable_types"] is None
        assert limits["can_reset"] is False

        resp = await client.post(
            "/api/v1/sections",
            json={
                "section_type": "CONTENT_BLOCK",
                "variant": "common-faq",
                "page_key": "about-history",
            },
            headers=auth_headers,
        )
        assert resp.status_code == 201, resp.text
        new_id = resp.json()["data"]["id"]
        live = await _live(tid, "about-history")
        added = next(s for s in live if str(s["id"]) == new_id)
        assert added["template_code"] == code_layout.COMMON_CODE
        assert added["layout"] == "common-faq"
        faqs = json.loads((await _values(new_id))["faqs"])
        assert len(faqs) == 2 and faqs[0]["question"]

        # 옮긴 상단 제목 띠도 지울 수 있다 (기본 페이지와 달리)
        sub = next(s for s in live if s["section_type"] == "SUB_HERO")
        resp = await client.delete(
            f"/api/v1/sections/{sub['id']}", headers=auth_headers
        )
        assert resp.status_code == 200, resp.text

    def test_every_common_layout_has_starter(self):
        assert set(section_manage.COMMON_STARTERS) == set(section_manage.COMMON_LAYOUTS)
        kinds = section_manage.common_kinds()
        assert all(k["settings"]["layout"] == k["variant"] for k in kinds)
        assert all(k["label"] != k["variant"] for k in kinds)
