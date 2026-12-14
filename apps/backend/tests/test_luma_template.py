"""T-318a · b 병원형 코드 템플릿(luma) — 시드 · 샘플 · 배치 이름 · 병원 소개 6쪽.

DB 없이 seed.py 상수와 샘플(app/data/templates/TPL_LUMA.json)만 검증한다.
"""

import importlib.util
import json
from pathlib import Path

from app.data.template_samples import load_sample
from app.services.section_manage import (
    CODE_PAGE_EXCLUDED,
    LAYOUT_LABELS,
    code_page_kinds,
)

CODE = "TPL_LUMA"
_ROOT = Path(__file__).resolve().parents[3]
_SEED_PATH = Path(__file__).resolve().parent.parent / "scripts" / "seed.py"
_spec = importlib.util.spec_from_file_location("_seed_luma", _SEED_PATH)
assert _spec and _spec.loader
_seed = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(_seed)


def _seed_entry() -> dict:
    return next(t for t in _seed.CODE_TEMPLATES if t["code"] == CODE)


def test_seed_registers_luma_as_hospital_code_template():
    entry = _seed_entry()
    assert entry["template_type"] == "HOSPITAL"
    assert entry["renderer"] == "code"
    assert entry["name"] == "루마"
    assert entry["thumbnail_url"].startswith("/templates/luma/1.0.0/")
    assert entry["sample_content"] == load_sample(CODE)


def test_sample_matches_client_copy():
    client = _ROOT / "apps" / "client" / "templates" / "luma" / "sample-content.json"
    assert json.loads(client.read_text(encoding="utf-8")) == load_sample(CODE)


def test_home_order_matches_section_layouts():
    home = load_sample(CODE)["pages"]["home"]
    assert [s["section_type"] for s in home] == _seed_entry()["section_layouts"]


def test_every_home_layout_has_readable_label():
    """관리자 섹션 목록 · 섹션 추가에 영문 값 대신 배치 이름이 보인다."""
    layouts = [
        s["settings"]["layout"]
        for s in load_sample(CODE)["pages"]["home"]
        if s["section_type"] == "CONTENT_BLOCK"
    ]
    assert layouts == [
        "quick-info",
        "treatments",
        "doctors",
        "clinic-tour",
        "media",
        "faq",
    ]
    for layout in layouts:
        assert LAYOUT_LABELS[layout]


def test_sample_images_exist_in_client_public():
    public = _ROOT / "apps" / "client" / "public"
    text = json.dumps(load_sample(CODE), ensure_ascii=False)
    urls = {u for u in text.split('"') if u.startswith("/templates/luma/")}
    assert urls
    for url in urls:
        assert (public / url.lstrip("/")).is_file(), url


# ── 병원 소개 묶음 6쪽 (T-318b) ─────────────────────────────────


def test_sample_has_about_group_pages():
    pages = load_sample(CODE)["pages"]
    assert {"about", "doctors", "equipment", "visit", "tour", "press"} <= set(pages)
    # 쪽마다 끝은 예약 안내 띠
    for key in ("about", "doctors", "equipment", "visit", "tour", "press"):
        assert pages[key][-1]["settings"]["layout"] == "sub-cta"


def test_sub_page_kinds_have_readable_labels():
    """직접 페이지 '섹션 추가'에 배치 이름이 보이고, 메인 전용 섹션은 빠진다."""
    kinds = code_page_kinds(CODE)
    layouts = {k["variant"] for k in kinds if k["section_type"] == "CONTENT_BLOCK"}
    assert {
        "sub-story",
        "sub-values",
        "sub-process",
        "sub-cta",
        "doctor-profiles",
        "equipment",
        "visit-info",
        "visit-map",
        "tour-gallery",
        "detail-list",
    } <= layouts
    for kind in kinds:
        if kind["variant"]:
            assert kind["label"] == LAYOUT_LABELS[kind["variant"]]
    types = {k["section_type"] for k in kinds}
    assert "SUB_HERO" in types
    assert not types & CODE_PAGE_EXCLUDED


def test_about_link_points_to_existing_page():
    pages = load_sample(CODE)["pages"]
    process = next(
        s for s in pages["about"] if s["settings"].get("layout") == "sub-process"
    )
    assert process["settings"]["link_page"] in pages


# ── 진료 19쪽 (T-318c) ───────────────────────────────────────────

TREATMENT_GROUPS = {
    "cosmetic": ["veneer", "same-day-veneer", "gum-contouring", "whitening"],
    "implant": ["immediate-implant", "implant-tech"],
    "ortho": ["braces", "partial-ortho", "aligners"],
    "general": [
        "scaling",
        "prosthetic",
        "caries",
        "root-canal",
        "sedation",
        "wisdom-tooth",
    ],
}


def _layouts(sections: list[dict]) -> list[str]:
    return [s["settings"].get("layout") or s["section_type"] for s in sections]


def test_treatment_pages_share_one_frame():
    pages = load_sample(CODE)["pages"]
    for hub, subs in TREATMENT_GROUPS.items():
        assert _layouts(pages[hub]) == [
            "SUB_HERO",
            "treatment-guide",
            "treatment-options",
            "treatment-process",
            "sub-cta",
        ]
        for sub in subs:
            assert _layouts(pages[sub]) == [
                "SUB_HERO",
                "treatment-guide",
                "treatment-process",
                "sub-cta",
            ]


def test_treatment_options_point_to_their_sub_pages():
    pages = load_sample(CODE)["pages"]
    for hub, subs in TREATMENT_GROUPS.items():
        options = next(
            s for s in pages[hub] if s["settings"].get("layout") == "treatment-options"
        )["settings"]["options"]
        assert [o["page"] for o in options] == subs


def test_home_treatment_cards_link_to_pages():
    home = load_sample(CODE)["pages"]["home"]
    cards = next(s for s in home if s["settings"].get("layout") == "treatments")
    pages = load_sample(CODE)["pages"]
    for card in cards["settings"]["treatments"]:
        assert card["page"] in pages


def test_treatment_layouts_have_labels():
    for layout in ("treatment-guide", "treatment-options", "treatment-process"):
        assert LAYOUT_LABELS[layout]


# ── 치료사례 · 커뮤니티 (T-318d) ─────────────────────────────────

COMMUNITY_PAGES = {
    "cases": ["SUB_HERO", "story-board", "sub-cta"],
    "notice": ["SUB_HERO", "BOARD", "sub-cta"],
    "faq": ["SUB_HERO", "faq-search", "sub-cta"],
    "media": ["SUB_HERO", "story-board", "sub-cta"],
    "reservation": ["SUB_HERO", "reservation-form"],
    "review": ["SUB_HERO", "story-board", "sub-cta"],
    "interview": ["SUB_HERO", "detail-list", "sub-cta"],
    "articles": ["SUB_HERO", "detail-list", "sub-cta"],
    "fees": ["SUB_HERO", "detail-list", "sub-cta"],
}


def test_community_pages_layouts():
    pages = load_sample(CODE)["pages"]
    for key, layouts in COMMUNITY_PAGES.items():
        assert _layouts(pages[key]) == layouts, key


def test_story_posts_have_unique_ids_and_existing_images():
    pages = load_sample(CODE)["pages"]
    public = Path(__file__).resolve().parents[2] / "client" / "public"
    for key in ("cases", "media", "review"):
        board = next(
            s for s in pages[key] if s["settings"].get("layout") == "story-board"
        )
        posts = board["settings"]["posts"]
        assert len({p["id"] for p in posts}) == len(posts)
        for post in posts:
            assert post["title"] and post["date"] and post["body"]
            assert (public / post["image_url"].lstrip("/")).is_file()


def test_notice_board_sample_items():
    board = next(
        s for s in load_sample(CODE)["pages"]["notice"] if s["section_type"] == "BOARD"
    )
    assert board["settings"]["board"] == "notice"
    assert len(board["settings"]["items"]) == 12


def test_community_layouts_have_labels():
    for layout in ("story-board", "faq-search", "reservation-form"):
        assert LAYOUT_LABELS[layout]
