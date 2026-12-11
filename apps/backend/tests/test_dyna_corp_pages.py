"""T-314b 다이나 기업형 회사 페이지 — 샘플 구성 · 블록 이름표 (DB 없이)."""

from app.data.template_samples import load_menu, load_sample
from app.services.link_settings import is_url_field, validate_link_url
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
        "corp-faq",
        "corp-jobs",
        "corp-inquiry",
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


def test_support_group_and_consult_out_of_menu():
    """고객지원 3쪽은 메뉴에, 상담 · 예약은 메뉴 밖 페이지로 남는다 (T-314e)."""
    pages = load_sample(CODE)["pages"]
    menu = {m["key"]: m.get("parent") for m in load_menu(CODE)}
    assert menu["inquiry"] is None
    assert menu["faq"] == menu["recruit"] == "inquiry"
    assert "consult" not in menu and "reservation" not in menu
    assert {"consult", "reservation"} <= set(pages)
    assert "BAZZAR" not in str(pages)


def test_every_sample_link_passes_link_check():
    """샘플의 모든 *_url 값은 저장 검사(validate_link_url)를 통과해야 한다.

    통과하지 못하면 고객이 그 블록을 편집 모드에서 저장할 때 실패한다
    (T-314e 에서 페이지 이름 링크로 겪음).
    """

    def walk(value, where):
        if isinstance(value, list):
            for i, item in enumerate(value):
                yield from walk(item, f"{where}[{i}]")
        elif isinstance(value, dict):
            for key, val in value.items():
                if isinstance(val, str) and is_url_field(key):
                    yield f"{where}.{key}", val
                else:
                    yield from walk(val, f"{where}.{key}")

    for where, url in walk(load_sample(CODE), CODE):
        validate_link_url(where, url)


def test_page_link_format_is_allowed_but_strict():
    """page:{페이지 키} 는 저장할 수 있고(T-314e), 이상한 값은 거절한다."""
    import pytest

    from app.services.link_settings import LinkUrlError

    assert validate_link_url("link_url", "page:inquiry") == "page:inquiry"
    assert validate_link_url("link_url", "page:b/news") == "page:b/news"
    for bad in ("page:", "page:../x", "page:Inquiry", "page:a b", "page:javascript:x"):
        with pytest.raises(LinkUrlError):
            validate_link_url("link_url", bad)
