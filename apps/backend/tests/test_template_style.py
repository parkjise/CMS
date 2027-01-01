# ruff: noqa: F811 — 픽스처를 다른 테스트 파일에서 가져와 쓴다
"""T-373 템플릿을 바꿀 때 내가 정한 블록 디자인 유지 (QA P1-02).

- 규칙: 같은 종류만 목록 · 카드 · 사진 칸, 코드형이 안 쓰는 칸, 배경 없는 글자색
- 유지를 고르면 짝지은 새 블록 · 공통 블록에 옮기고, 기본은 새 템플릿 디자인
- 전환 확인 창의 못 옮기는 칸 = 적용 결과에서 빠진 칸
- 되돌리면 고른 것과 상관없이 원래 디자인
"""

import json
import uuid

from httpx import AsyncClient

from app.db.session import set_rls_context
from app.services import template_style
from tests.publish_helper import publish_all
from tests.test_board_categories import _app_session
from tests.test_code_data_binding import (
    _block,
    templates,  # noqa: F401 (픽스처)
)
from tests.test_code_layout import _sql
from tests.test_content_types import contents_on  # noqa: F401 (픽스처)
from tests.test_template_carry import (
    _apply,
    _edit,
    _home,
    two_code_templates,  # noqa: F401 (픽스처)
)
from tests.test_template_keep import _live
from tests.test_templates_code import _sections
from tests.test_transition_apply import CHILD, _apply_plan, _patch, _plan, _prepare

HERO_STYLE = {
    "pc": {
        "titleSize": 52,
        "titleWeight": 700,
        "paddingTop": 120,
        "textColor": "#111111",
    },
    "mobile": {"titleSize": 30},
}
INTRO_STYLE = {"pc": {"columns": 3, "accent": "#ff0000", "bgColor": "#f5f5f5"}}


async def _style(section_id: str) -> dict:
    rows = await _sql("SELECT style FROM sections WHERE id = :s", {"s": section_id})
    value = rows[0]["style"]
    return json.loads(value) if isinstance(value, str) else (value or {})


async def _set_style(client: AsyncClient, headers: dict, section_id: str, style: dict):
    resp = await client.put(
        f"/api/v1/sections/{section_id}/style", json={"style": style}, headers=headers
    )
    assert resp.status_code == 200, resp.text


async def _apply_keep(
    client: AsyncClient, headers: dict, template_id: str, keep_style: bool
) -> dict:
    await publish_all(client, headers)
    resp = await client.post(
        "/api/v1/templates/apply",
        json={
            "template_id": template_id,
            "content_mode": "keep",
            "keep_style": keep_style,
        },
        headers=headers,
    )
    assert resp.status_code == 200, resp.text
    return resp.json()["data"]


class TestRules:
    def test_same_type_keeps_everything_but_code_only_keys(self):
        style, dropped = template_style.compute(
            {"pc": {"columns": 3, "gap": 24, "accent": "#ff0000", "titleSize": 40}},
            "INTRO",
            "INTRO",
        )
        assert style == {"pc": {"columns": 3, "gap": 24, "titleSize": 40}}
        assert [(d["key"], d["reason"]) for d in dropped] == [("accent", "code")]

    def test_other_type_drops_shape_keys(self):
        style, dropped = template_style.compute(
            {"pc": {"columns": 3, "mediaRatio": "4:3", "paddingTop": 80}},
            "CONTENT_BLOCK",
            "INTRO",
        )
        assert style == {"pc": {"paddingTop": 80}}
        assert {d["key"] for d in dropped} == {"columns", "mediaRatio"}
        assert all(d["reason"] == "shape" for d in dropped)

    def test_text_color_needs_own_background(self):
        _, dropped = template_style.compute(
            {"pc": {"textColor": "#ffffff"}}, "SUB_HERO", "SUB_HERO"
        )
        assert [(d["key"], d["reason"]) for d in dropped] == [("textColor", "contrast")]
        assert dropped[0]["message"]
        style, dropped = template_style.compute(
            {"pc": {"textColor": "#ffffff", "bgColor": "#000000"}},
            "SUB_HERO",
            "SUB_HERO",
        )
        assert style["pc"]["textColor"] == "#ffffff" and not dropped

    def test_mobile_text_color_uses_pc_background(self):
        """휴대폰은 PC 배경을 따른다 — PC 에 배경이 있으면 휴대폰 글자색도 옮긴다"""
        style, dropped = template_style.compute(
            {"pc": {"bgImage": "/uploads/a.webp"}, "mobile": {"textColor": "#ffffff"}},
            "SUB_HERO",
            "SUB_HERO",
        )
        assert style["mobile"] == {"textColor": "#ffffff"} and not dropped

    def test_invalid_style_moves_nothing(self):
        """CSS 로 그대로 들어가는 값 — 검사를 통과하지 못하면 하나도 옮기지 않는다"""
        style, dropped = template_style.compute(
            {"pc": {"bgColor": "red;}body{display:none"}}, "INTRO", "INTRO"
        )
        assert style == {}
        assert [(d["key"], d["reason"]) for d in dropped] == [("bgColor", "invalid")]

    def test_text_styles_are_not_carried(self):
        """글자 스타일 (T-378b) — 칸 경로가 템플릿마다 달라 옮기지 않고,
        못 옮기는 칸으로 알린다"""
        style, dropped = template_style.compute(
            {
                "pc": {"paddingTop": 80},
                "text": {
                    "main_title": {"pc": {"bold": True}},
                    "slides.0.title": {"mobile": {"size": 20}},
                },
            },
            "HERO_BANNER",
            "HERO_BANNER",
        )
        assert style == {"pc": {"paddingTop": 80}}
        assert [(d["device"], d["key"], d["reason"]) for d in dropped] == [
            ("text", "main_title", "text"),
            ("text", "slides.0.title", "text"),
        ]
        assert (
            template_style.value_count(
                {
                    "pc": {"paddingTop": 80},
                    "text": {"main_title": {"pc": {"bold": True}}},
                }
            )
            == 2
        )

    def test_moves_are_not_carried(self):
        """옮긴 거리 (T-384a) — 새 템플릿 원래 자리로, 못 옮기는 칸으로 알린다"""
        style, dropped = template_style.compute(
            {"pc": {"paddingTop": 80}, "move": {"main_title": {"pc": {"x": 10}}}},
            "HERO_BANNER",
            "HERO_BANNER",
        )
        assert style == {"pc": {"paddingTop": 80}}
        assert [(d["device"], d["key"], d["reason"]) for d in dropped] == [
            ("move", "main_title", "move")
        ]
        assert (
            template_style.value_count(
                {"pc": {"paddingTop": 80}, "move": {"main_title": {"pc": {"x": 1}}}}
            )
            == 2
        )

    def test_groups_are_not_carried(self):
        """자동 간격 묶음 (T-408b) — 칸 자리가 템플릿마다 달라 옮긴 거리처럼 풀린다"""
        group = {"id": "g1", "dir": "v", "gap": 24, "fields": ["title", "desc"]}
        style, dropped = template_style.compute(
            {"pc": {"paddingTop": 80}, "groups": [group]}, "HERO_BANNER", "HERO_BANNER"
        )
        assert style == {"pc": {"paddingTop": 80}}
        assert [(d["device"], d["key"], d["reason"]) for d in dropped] == [
            ("groups", "g1", "groups")
        ]
        assert dropped[0]["message"] == "자동 간격 묶음은 새 템플릿에서 풀려요"
        assert template_style.value_count({"groups": [group]}) == 1

    def test_anim_carried_for_same_block(self):
        """애니메이션 (T-409) — 같은 블록이면 옮긴다 (16.9), 블록 전체는 늘"""
        anim = {
            "*": {"kind": "scroll", "sfx": "parallax", "amt": 40, "sdir": "up"},
            "main_title": {"kind": "enter", "fx": "up", "dur": 900},
        }
        stored = {
            "*": {
                "kind": "scroll",
                "sfx": "parallax",
                "amt": 40,
                "sdir": "up",
                "smooth": True,
            },
            "main_title": {
                "kind": "enter",
                "fx": "up",
                "trigger": "view",
                "dur": 900,
                "delay": 0,
                "ease": "out",
                "dist": "mid",
                "repeat": "once",
            },
        }
        style, dropped = template_style.compute(
            {"anim": anim}, "HERO_BANNER", "HERO_BANNER"
        )
        assert style == {"anim": stored}
        assert dropped == []
        assert template_style.value_count({"anim": anim}) == 2

        # 다른 종류 블록 — 칸 이름이 달라 글 · 사진 칸은 빼고, 블록 전체는 옮긴다
        style, dropped = template_style.compute(
            {"anim": anim}, "HERO_BANNER", "INTRO_TEXT"
        )
        assert style == {"anim": {"*": stored["*"]}}
        assert [(d["device"], d["key"], d["reason"]) for d in dropped] == [
            ("anim", "main_title", "anim")
        ]

    def test_cards_carried_for_same_block(self):
        """카드 묶음 (T-411) — 같은 종류 블록이면 옮기고, 아니면 안내"""
        style = {
            "pc": {"columns": 3, "gapY": 24, "cardPad": 16, "listMode": "grid"},
            # 슬라이드 (T-411c) 도 같은 블록이면 옮긴다
            "mobile": {"listMode": "slide"},
            "cards": {
                "hover": {"lift": 6, "scale": 102, "shadow": True, "darken": 8},
                "slide": {
                    "fx": "slide",
                    "auto": 4,
                    "arrows": True,
                    "dots": True,
                    "loop": True,
                    "drag": False,
                },
            },
            "card": {"1": {"hidden": True}},
        }
        out, dropped = template_style.compute(style, "SERVICES", "SERVICES")
        assert out == style
        assert dropped == []
        assert template_style.value_count(style) == 8
        out, dropped = template_style.compute(style, "SERVICES", "INTRO_TEXT")
        assert out == {}
        assert {(d["device"], d["reason"]) for d in dropped} == {
            ("pc", "shape"),
            ("mobile", "shape"),
            ("cards", "cards"),
            ("card", "cards"),
        }

    def test_slideshow_carried_for_same_block(self):
        """슬라이드 설정 (T-412) — 같은 종류 블록이면 옮기고, 아니면 안내"""
        style = {
            "pc": {"slideHeight": 0},
            "mobile": {"slideHeight": 520},
            "slideshow": {"fx": "fade", "auto": 4, "pager": "number"},
        }
        out, dropped = template_style.compute(style, "HERO_BANNER", "HERO_BANNER")
        assert out == style
        assert dropped == []
        assert template_style.value_count(style) == 5
        out, dropped = template_style.compute(style, "HERO_BANNER", "INTRO_TEXT")
        assert out == {}
        assert {(d["device"], d["reason"]) for d in dropped} == {
            ("pc", "shape"),
            ("mobile", "shape"),
            ("slideshow", "slideshow"),
        }

    def test_hover_carried_for_same_block(self):
        """마우스 올렸을 때 (T-410) — 같은 종류 블록이면 옮기고, 아니면 안내"""
        hover = {"main_title": {"lift": 6, "scale": 102, "shadow": True, "darken": 8}}
        style, dropped = template_style.compute(
            {"hover": hover}, "HERO_BANNER", "HERO_BANNER"
        )
        assert style == {"hover": hover}
        assert dropped == []
        assert template_style.value_count({"hover": hover}) == 1
        style, dropped = template_style.compute(
            {"hover": hover}, "HERO_BANNER", "INTRO_TEXT"
        )
        assert style == {}
        assert [(d["device"], d["key"], d["reason"]) for d in dropped] == [
            ("hover", "main_title", "hover")
        ]

    def test_links_are_not_carried(self):
        """요소 링크 (T-417) — 칸 이름이 템플릿마다 달라 새 템플릿에서 다시 단다"""
        link = {"main_title": {"kind": "page", "page": "about"}}
        style, dropped = template_style.compute(
            {"pc": {"paddingTop": 80}, "link": link}, "HERO_BANNER", "HERO_BANNER"
        )
        assert style == {"pc": {"paddingTop": 80}}
        assert [(d["device"], d["key"], d["reason"]) for d in dropped] == [
            ("link", "main_title", "link")
        ]
        assert template_style.value_count({"link": link}) == 1

    def test_empty_style(self):
        assert template_style.compute(None, "INTRO", "INTRO") == ({}, [])
        assert template_style.compute({}, "INTRO", "INTRO") == ({}, [])


async def _styled_a(client: AsyncClient, headers: dict, templates: dict) -> dict:
    """A 를 쓰며 메인 비주얼 · 소개 디자인을 고쳐 둔다"""
    await _apply(client, headers, templates["a"], "replace_with_sample")
    sections = await _sections(client, headers)
    hero, intro = _home(sections, "HERO_SLIDER"), _home(sections, "INTRO")
    await _set_style(client, headers, hero["id"], HERO_STYLE)
    await _set_style(client, headers, intro["id"], INTRO_STYLE)
    return {"hero": hero["id"], "intro": intro["id"]}


class TestApply:
    async def test_default_uses_new_template_design(
        self, client: AsyncClient, auth_headers, two_code_templates
    ):
        await _styled_a(client, auth_headers, two_code_templates)
        await _apply_keep(client, auth_headers, two_code_templates["b"], False)
        hero = _home(await _sections(client, auth_headers), "HERO_SLIDER")
        assert await _style(hero["id"]) == {}

    async def test_keep_moves_compatible_values(
        self, client: AsyncClient, auth_headers, two_code_templates
    ):
        before = await _styled_a(client, auth_headers, two_code_templates)
        await _apply_keep(client, auth_headers, two_code_templates["b"], True)
        sections = await _sections(client, auth_headers)
        hero, intro = _home(sections, "HERO_SLIDER"), _home(sections, "INTRO")
        assert hero["id"] != before["hero"]
        # 글자색은 배경 없이 정해서 빠지고, 나머지는 기기별로 그대로
        assert await _style(hero["id"]) == {
            "pc": {"titleSize": 52, "titleWeight": 700, "paddingTop": 120},
            "mobile": {"titleSize": 30},
        }
        # 같은 종류(소개 → 소개)라 열 수도 옮기고, 버튼 색은 코드형이 안 쓴다
        assert await _style(intro["id"]) == {"pc": {"columns": 3, "bgColor": "#f5f5f5"}}

    async def test_preview_matches_result(
        self, client: AsyncClient, auth_headers, two_code_templates
    ):
        """확인 창의 못 옮기는 칸 = 적용 뒤 빠진 칸 (QA 완료 기준)"""
        before = await _styled_a(client, auth_headers, two_code_templates)
        resp = await client.get(
            f"/api/v1/templates/{two_code_templates['b']}/switch-detail",
            headers=auth_headers,
        )
        assert resp.status_code == 200, resp.text
        styles = {s["section_id"]: s for s in resp.json()["data"]["styles"]}
        hero = styles[before["hero"]]
        intro = styles[before["intro"]]
        assert hero["kept_count"] == 4 and hero["page_key"] == "home"
        assert [(d["device"], d["key"]) for d in hero["dropped"]] == [
            ("pc", "textColor")
        ]
        assert intro["kept_count"] == 2
        assert [d["key"] for d in intro["dropped"]] == ["accent"]
        # 미리보기는 저장하지 않는다
        assert await _style(before["hero"]) == HERO_STYLE

        await _apply_keep(client, auth_headers, two_code_templates["b"], True)
        new_hero = _home(await _sections(client, auth_headers), "HERO_SLIDER")
        moved = await _style(new_hero["id"])
        assert sum(len(v) for v in moved.values()) == hero["kept_count"]
        for d in hero["dropped"]:
            assert d["key"] not in moved.get(d["device"], {})

    async def test_rollback_returns_original_design(
        self, client: AsyncClient, auth_headers, two_code_templates
    ):
        for keep in (True, False):
            before = await _styled_a(client, auth_headers, two_code_templates)
            await _apply_keep(client, auth_headers, two_code_templates["b"], keep)
            resp = await client.post("/api/v1/templates/rollback", headers=auth_headers)
            assert resp.status_code == 200, resp.text
            hero = _home(await _sections(client, auth_headers), "HERO_SLIDER")
            assert hero["id"] == before["hero"]
            assert await _style(hero["id"]) == HERO_STYLE

    async def test_moves_reset_when_returning_but_kept_on_rollback(
        self, client: AsyncClient, auth_headers, two_code_templates
    ):
        """옮긴 거리 (T-384a, 2026-12-26 사용자 결정) — 다른 템플릿에 갔다가 돌아오면
        원래 자리, 방금 전환을 되돌리기는 그대로"""
        moved = {
            **HERO_STYLE,
            "move": {"main_title": {"pc": {"x": 30, "y": 0}}},
            # 자동 간격 묶음 (T-408b) 도 같이 — 돌아오면 풀리고, 되돌리기는 그대로
            "groups": [
                {
                    "id": "g1",
                    "dir": "v",
                    "gap": 24,
                    "fields": ["main_title", "sub_copy"],
                }
            ],
        }
        before = await _styled_a(client, auth_headers, two_code_templates)
        await _set_style(client, auth_headers, before["hero"], moved)
        await _apply_keep(client, auth_headers, two_code_templates["b"], True)
        new_hero = _home(await _sections(client, auth_headers), "HERO_SLIDER")
        # 새 템플릿 블록에는 옮기지 않는다
        assert "move" not in await _style(new_hero["id"])
        assert "groups" not in await _style(new_hero["id"])
        resp = await client.post("/api/v1/templates/rollback", headers=auth_headers)
        assert resp.status_code == 200, resp.text
        assert await _style(before["hero"]) == moved

        await _apply_keep(client, auth_headers, two_code_templates["b"], False)
        await _apply_keep(client, auth_headers, two_code_templates["a"], False)
        hero = _home(await _sections(client, auth_headers), "HERO_SLIDER")
        assert hero["id"] == before["hero"]
        assert await _style(hero["id"]) == HERO_STYLE

    async def test_style_only_edit_is_paired(
        self, client: AsyncClient, auth_headers, two_code_templates
    ):
        """글은 그대로 두고 디자인만 바꾼 블록도 옮긴다"""
        await _styled_a(client, auth_headers, two_code_templates)
        await _apply_keep(client, auth_headers, two_code_templates["b"], True)
        hero = _home(await _sections(client, auth_headers), "HERO_SLIDER")
        assert (await _style(hero["id"]))["pc"]["titleSize"] == 52

    async def test_edited_text_and_style_both_move(
        self, client: AsyncClient, auth_headers, two_code_templates
    ):
        before = await _styled_a(client, auth_headers, two_code_templates)
        sections = await _sections(client, auth_headers)
        await _edit(
            client, auth_headers, _home(sections, "INTRO"), title="우리 가게 소개"
        )
        assert before["intro"]
        await _apply_keep(client, auth_headers, two_code_templates["b"], True)
        intro = _home(await _sections(client, auth_headers), "INTRO")
        values = {s["field_key"]: s["field_value"] for s in intro["settings"]}
        assert values["title"] == "우리 가게 소개"
        assert (await _style(intro["id"]))["pc"]["columns"] == 3


class TestTenantIsolation:
    async def test_other_tenant_blocks_are_not_read(
        self, client: AsyncClient, auth_headers, two_code_templates
    ):
        """다른 사업체 블록 id 를 짝으로 넘겨도 읽거나 바꾸지 않는다 (RLS)"""
        before = await _styled_a(client, auth_headers, two_code_templates)
        hero = uuid.UUID(before["hero"])
        pair = {hero: uuid.UUID(before["intro"])}
        other = uuid.uuid4()
        async with _app_session() as db:
            await set_rls_context(db, other)
            moves = await template_style.plan_moves(db, other, pair)
            assert moves == []
            fake = template_style.StyleMove(hero, hero, {"pc": {"titleSize": 12}})
            assert await template_style.apply_moves(db, other, [fake]) == 0
            await db.commit()
        assert await _style(before["hero"]) == HERO_STYLE


class TestDynaToOliva:
    async def test_common_page_top_keeps_title_size(
        self, client: AsyncClient, auth_headers, contents_on, templates
    ):
        """QA P1-02 — 다이나 제품 페이지 상단 제목 52px 이 올리바 공통 페이지에서도"""
        tid = contents_on["id"]
        await _prepare(client, auth_headers, tid, templates)
        top = await _block(tid, CHILD, "SUB_HERO", None)
        notice_top = await _block(tid, "notice", "SUB_HERO", None)
        style = {
            "pc": {"titleSize": 52, "titleWeight": 800},
            "mobile": {"titleSize": 32},
        }
        await _set_style(client, auth_headers, top, style)
        await _set_style(client, auth_headers, notice_top, style)
        await publish_all(client, auth_headers)

        plan = await _plan(client, auth_headers, templates["oliva"])
        listed = {s["section_id"] for s in plan["detail"]["styles"]}
        assert {top, notice_top} <= listed
        # 전환안에 고른 것으로 저장 — 미리보기 · 적용이 함께 따른다
        plan = await _patch(client, auth_headers, plan, keep_style=True)
        assert plan["manual_choices"]["keep_style"] is True
        resp = await _apply_plan(client, auth_headers, plan)
        assert resp.status_code == 200, resp.text

        for page in (CHILD, "notice"):
            tops = [
                s for s in await _live(tid, page) if s["section_type"] == "SUB_HERO"
            ]
            assert len(tops) == 1, page
            assert str(tops[0]["id"]) not in (top, notice_top)
            assert await _style(str(tops[0]["id"])) == style, page

    async def test_without_keep_top_style_is_empty(
        self, client: AsyncClient, auth_headers, contents_on, templates
    ):
        tid = contents_on["id"]
        await _prepare(client, auth_headers, tid, templates)
        top = await _block(tid, CHILD, "SUB_HERO", None)
        await _set_style(client, auth_headers, top, {"pc": {"titleSize": 52}})
        await publish_all(client, auth_headers)
        plan = await _plan(client, auth_headers, templates["oliva"])
        resp = await _apply_plan(client, auth_headers, plan)
        assert resp.status_code == 200, resp.text
        tops = [s for s in await _live(tid, CHILD) if s["section_type"] == "SUB_HERO"]
        assert await _style(str(tops[0]["id"])) == {}


class TestPlanChoice:
    async def test_keep_style_choice_can_be_turned_off(
        self, client: AsyncClient, auth_headers, contents_on, templates
    ):
        tid = contents_on["id"]
        await _prepare(client, auth_headers, tid, templates)
        plan = await _plan(client, auth_headers, templates["oliva"])
        plan = await _patch(client, auth_headers, plan, keep_style=True)
        # 다른 선택을 바꿔도 남는다
        plan = await _patch(client, auth_headers, plan, add_pages=[])
        assert plan["manual_choices"].get("keep_style") is True
        plan = await _patch(client, auth_headers, plan, keep_style=False)
        assert "keep_style" not in plan["manual_choices"]


class TestStyleOnlyPage:
    async def test_style_only_page_is_kept(
        self, client: AsyncClient, auth_headers, contents_on, templates
    ):
        """다이나에만 있는 페이지에서 글은 그대로, 디자인만 바꿨다 — 빠지지 않고
        공통 페이지로 남아 디자인도 옮긴다"""
        tid = contents_on["id"]
        await _prepare(client, auth_headers, tid, templates)
        page = "about-vision"
        top = await _block(tid, page, "SUB_HERO", None)
        await _set_style(client, auth_headers, top, {"pc": {"titleSize": 52}})
        await publish_all(client, auth_headers)
        plan = await _plan(client, auth_headers, templates["oliva"])
        excluded = {p["page_key"] for p in plan["detail"]["excluded_pages"]}
        assert page not in excluded
        plan = await _patch(client, auth_headers, plan, keep_style=True)
        resp = await _apply_plan(client, auth_headers, plan)
        assert resp.status_code == 200, resp.text
        tops = [s for s in await _live(tid, page) if s["section_type"] == "SUB_HERO"]
        assert len(tops) == 1
        assert await _style(str(tops[0]["id"])) == {"pc": {"titleSize": 52}}
