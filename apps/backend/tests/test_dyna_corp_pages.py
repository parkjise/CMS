"""T-314b 다이나 기업형 회사 페이지 — 샘플 구성 · 블록 이름표 (DB 없이)."""

from app.data.template_samples import load_menu, load_sample
from app.services.section_manage import LAYOUT_LABELS, code_page_kinds

CODE = "TPL_DYNA"
ABOUT = [
    "about",
    "about-greeting",
    "about-history",
    "about-vision",
    "about-organization",
    "about-location",
]


def test_about_group_has_six_pages_in_sample_and_menu():
    pages = load_sample(CODE)["pages"]
    assert set(ABOUT) <= set(pages)
    menu = {m["key"]: m.get("parent") for m in load_menu(CODE)}
    assert menu["about"] is None
    assert all(menu[key] == "about" for key in ABOUT[1:])


def test_corp_blocks_are_offered_with_readable_labels():
    kinds = code_page_kinds(CODE)
    corp = {
        k["variant"]: k["label"]
        for k in kinds
        if (k["variant"] or "").startswith("corp-")
    }
    assert set(corp) == {
        "corp-stats",
        "corp-profile",
        "corp-cards",
        "corp-cta",
        "corp-greeting",
        "corp-values",
        "corp-statements",
        "corp-org",
        "corp-location",
        "corp-table",
        "corp-badges",
        "corp-mix",
        "corp-partners",
        "corp-downloads",
    }
    for variant, label in corp.items():
        assert label == LAYOUT_LABELS[variant]


def test_sample_text_has_no_old_brand_in_about_pages():
    pages = load_sample(CODE)["pages"]
    for key in ABOUT:
        assert "BAZZAR" not in str(pages[key]), key


BUSINESS = ["business", "business-products", "business-tech", "business-cert"]


def test_business_group_has_four_pages_in_sample_and_menu():
    pages = load_sample(CODE)["pages"]
    assert set(BUSINESS) <= set(pages)
    menu = {m["key"]: m.get("parent") for m in load_menu(CODE)}
    assert menu["business"] is None
    assert all(menu[key] == "business" for key in BUSINESS[1:])
    for key in BUSINESS:
        assert "BAZZAR" not in str(pages[key]), key


PORTFOLIO_PR = {
    "portfolio": None,
    "portfolio-projects": "portfolio",
    "portfolio-partners": "portfolio",
    "notice": None,
    "news": "notice",
    "downloads": "notice",
}


def test_portfolio_and_pr_groups_in_sample_and_menu():
    pages = load_sample(CODE)["pages"]
    menu = {m["key"]: m.get("parent") for m in load_menu(CODE)}
    for key, parent in PORTFOLIO_PR.items():
        assert key in pages
        assert menu[key] == parent
        assert "BAZZAR" not in str(pages[key]), key
