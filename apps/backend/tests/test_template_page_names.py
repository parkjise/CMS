"""코드형 템플릿 페이지 이름 · 메뉴 파일 (T-322).

메뉴 파일이 없으면 메뉴 관리가 테마형 섹션 메뉴로 바뀌고,
페이지 관리 이름이 주소로 보였다.
"""

import pytest

from app.data.template_samples import load_menu, load_sample, template_pages

CODES = ["TPL_DYNA", "TPL_LUMA", "TPL_OLIVA"]


@pytest.mark.parametrize("code", CODES)
def test_code_template_has_menu(code: str):
    menu = load_menu(code)
    assert menu, f"{code}.menu.json 이 없다"
    assert any("parent" not in p for p in menu)


@pytest.mark.parametrize("code", CODES)
def test_every_sample_page_has_a_name(code: str):
    pages = template_pages(code)
    unnamed = [p["key"] for p in pages if p["key"] != "home" and p["title"] == p["key"]]
    assert unnamed == []
    keys = {p["key"] for p in pages}
    assert set(load_sample(code).get("pages") or {}) <= keys
