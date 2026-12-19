"""T-356 공통 블록 배치 — 홈페이지 layouts.ts 와 같은 목록 · 관리자 이름."""

import re
from pathlib import Path

from app.services import section_manage

LAYOUTS_TS = (
    Path(__file__).resolve().parents[2]
    / "client"
    / "templates"
    / "shared"
    / "common"
    / "layouts.ts"
)


def test_same_as_homepage_list():
    source = LAYOUTS_TS.read_text(encoding="utf-8")
    listed = re.search(r"COMMON_LAYOUTS = \[(.*?)\]", source, re.S)
    assert listed is not None
    names = tuple(re.findall(r"'(common-[\w-]+)'", listed.group(1)))
    assert names == section_manage.COMMON_LAYOUTS


def test_every_common_layout_has_label():
    for layout in section_manage.COMMON_LAYOUTS:
        assert section_manage.LAYOUT_LABELS[layout]
        assert section_manage.is_common_layout(layout)
    assert not section_manage.is_common_layout("corp-cards")
    assert not section_manage.is_common_layout(None)
