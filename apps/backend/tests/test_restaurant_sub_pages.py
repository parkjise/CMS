"""T-304 레스토랑(restaurant-oliva) 서브 페이지 — 직접 페이지에 넣을 섹션 · 추천 구성.

DB 없이 샘플(app/data/templates/TPL_RESTAURANT_OLIVA.json)과
section_manage 의 이름표만 검증한다.
"""

from app.data.template_samples import load_sample
from app.services.section_manage import (
    CODE_PAGE_EXCLUDED,
    LAYOUT_LABELS,
    _code_sample_pages,
    code_page_kinds,
)

CODE = "TPL_RESTAURANT_OLIVA"


def test_sample_has_five_sub_pages_and_notice():
    pages = load_sample(CODE)["pages"]
    assert set(pages) == {
        "home",
        "story",
        "menu",
        "space",
        "location",
        "reservation",
        "notice",
    }
    boards = {
        s["settings"]["board"]
        for sections in pages.values()
        for s in sections
        if s["section_type"] == "BOARD"
    }
    assert boards == {"notice", "reservation"}


def test_every_sub_page_layout_has_readable_label():
    """직접 페이지 '섹션 추가'에 배치 이름(LAYOUT_LABELS)이 보인다 — 영문 값 대신."""
    kinds = code_page_kinds(CODE)
    layouts = [k["variant"] for k in kinds if k["section_type"] == "CONTENT_BLOCK"]
    assert layouts, "서브 페이지 블록이 있어야 한다"
    for kind in kinds:
        if kind["variant"]:
            assert kind["label"] == LAYOUT_LABELS[kind["variant"]]
    assert {"reservation-cta", "menu-carte", "map-detail"} <= set(layouts)


def test_board_and_main_only_sections_are_not_offered():
    """예약 폼 · 소식(BOARD) 과 메인 전용 섹션은 직접 페이지에 넣지 않는다."""
    types = {k["section_type"] for k in code_page_kinds(CODE)}
    assert not types & CODE_PAGE_EXCLUDED
    assert {"SUB_HERO", "CONTENT_BLOCK", "MAP"} <= types


def test_recipes_skip_notice_page():
    """추천 구성은 넣을 섹션이 2개 이상인 페이지만 — 소식(상단 + 게시판)은 빠진다."""
    recipes = {key for key, kinds in _code_sample_pages(CODE) if len(kinds) >= 2}
    assert recipes == {"story", "menu", "space", "location", "reservation"}
