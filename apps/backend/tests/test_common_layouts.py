"""T-356 · T-357 · T-358 공통 블록.

홈페이지 layouts.ts 와 같은 목록 · 이름 · 콘텐츠 연결.
"""

import json
import re
from pathlib import Path

import pytest
from httpx import AsyncClient

from app.services import data_binding, section_manage
from tests.test_code_data_binding import (
    _apply,
    _block,
    _public,
    _put,
    _setting,
    no_purge,  # noqa: F401 (픽스처)
    templates,  # noqa: F401 (픽스처)
)
from tests.test_code_layout import _sql
from tests.test_content_types import contents_on  # noqa: F401 (픽스처)
from tests.test_template_relink import _faq_type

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


# ── 공통 반복 블록 콘텐츠 연결 (T-357) ────────────────────────────────────────

REPEAT_LAYOUTS = (
    "common-cards",
    "common-list",
    "common-gallery",
    "common-timeline",
    "common-faq",
    # 표 · 조직도 부서 · 직원 소개 (T-358) — 지도 · 문의 폼은 연결 대상이 아니다
    "common-table",
    "common-org",
    "common-team",
)


class TestCommonWidgets:
    def test_every_repeat_layout_has_widget_and_kind(self):
        # 사진과 글은 한 항목 위젯 (T-367)
        widgets = set(REPEAT_LAYOUTS) | {"common-media"}
        assert set(data_binding.COMMON_WIDGETS) == widgets
        assert set(data_binding.COMMON_WIDGET_KINDS) == widgets
        assert not data_binding.COMMON_WIDGETS["common-media"].repeat
        for layout in REPEAT_LAYOUTS:
            assert layout in section_manage.COMMON_LAYOUTS
            widget = data_binding.COMMON_WIDGETS[layout]
            assert widget.repeat
            # 템플릿 블록처럼 디자인 상한을 두지 않는다 — 연결 최대치까지
            assert widget.max_limit == data_binding.LIMIT_MAX

    def test_same_widget_in_every_code_template(self):
        for code in (data_binding.DYNA, data_binding.OLIVA, data_binding.LUMA):
            widget = data_binding.widget_for("CONTENT_BLOCK", code, "common-faq")
            assert widget is data_binding.COMMON_WIDGETS["common-faq"]
            kind = data_binding.widget_kind("CONTENT_BLOCK", code, "common-faq")
            assert kind == data_binding.KIND_FAQ
        # 테마형 · 머리말 블록은 공통 위젯이 아니다
        assert data_binding.widget_for("CONTENT_BLOCK", None, "common-faq") is None
        assert data_binding.widget_kind("CONTENT_BLOCK", None, "common-faq") is None
        assert (
            data_binding.widget_for(
                "CONTENT_BLOCK", data_binding.DYNA, "common-heading"
            )
            is None
        )

    def test_table_org_team_shapes(self):
        """T-358 — 표는 6열(첫 칸 필수), 직원 소개는 루마 의료진과 같은 종류"""
        table = data_binding.COMMON_WIDGETS["common-table"]
        assert [s.key for s in table.slots] == [f"c{i}" for i in range(1, 7)]
        assert [s.key for s in table.slots if s.required] == ["c1"]
        assert table.setting_key == "rows"
        assert data_binding.COMMON_WIDGETS["common-org"].setting_key == "branches"
        kind = data_binding.widget_kind
        assert kind("CONTENT_BLOCK", data_binding.DYNA, "common-team") == kind(
            "CONTENT_BLOCK", data_binding.LUMA, "doctors"
        )
        team = data_binding.COMMON_WIDGETS["common-team"]
        luma = data_binding.CODE_WIDGETS[
            (data_binding.LUMA, "CONTENT_BLOCK", "doctors")
        ]
        assert {s.key for s in team.slots if s.required} == {
            s.key for s in luma.slots if s.required
        }
        for layout in ("common-map", "common-form"):
            assert layout not in data_binding.COMMON_WIDGETS
            assert (
                data_binding.widget_for("CONTENT_BLOCK", data_binding.DYNA, layout)
                is None
            )

    def test_slot_names_match_template_widgets(self):
        """다시 잇기(T-355)가 통하게 — 같은 종류 템플릿 위젯과 필수 자리가 같다"""
        pairs = {
            "common-faq": (data_binding.DYNA, "CONTENT_BLOCK", "corp-faq"),
            "common-gallery": (data_binding.DYNA, "CONTENT_BLOCK", "photo-gallery"),
            "common-timeline": (data_binding.DYNA, "HISTORY_TIMELINE", None),
        }
        for layout, key in pairs.items():
            common = {
                s.key for s in data_binding.COMMON_WIDGETS[layout].slots if s.required
            }
            template = {
                s.key for s in data_binding.CODE_WIDGETS[key].slots if s.required
            }
            assert common == template, layout


@pytest.mark.asyncio
async def test_common_faq_takes_all_items_past_template_limit(  # noqa: F811
    client: AsyncClient,
    auth_headers: dict,
    contents_on: dict,  # noqa: F811
    templates,  # noqa: F811
):
    """다이나 문답 블록은 20개까지지만 공통 문답은 연결 최대치(24)까지 전부"""
    tid = contents_on["id"]
    await _apply(client, auth_headers, templates["hospital"])
    t, _items = await _faq_type(client, auth_headers, 24)
    sid = await _block(tid, "faq", "CONTENT_BLOCK", "corp-faq")
    await _sql(
        "UPDATE section_settings SET field_value = 'common-faq'"
        " WHERE section_id = :s AND field_key = 'layout'",
        {"s": sid},
    )
    body = {
        "mode": "content",
        "source": {"kind": "content_type", "id": t["id"]},
        "sort": "order",
        "limit": 24,
        "mapping": {"question": "title", "answer": "summary"},
    }
    resp = await _put(client, auth_headers, sid, body)
    assert resp.status_code == 200, resp.text

    public = await _public(tid)
    faqs = json.loads(_setting(public[sid], "faqs") or "[]")
    assert [f["question"] for f in faqs] == [f"질문 {i}" for i in range(24)]


@pytest.mark.asyncio
async def test_common_table_rows_from_content(  # noqa: F811
    client: AsyncClient,
    auth_headers: dict,
    contents_on: dict,  # noqa: F811
    templates,  # noqa: F811
):
    """공통 표 (T-358) — 콘텐츠 항목마다 한 행, 순서 그대로, 칸은 c1 · c2"""
    tid = contents_on["id"]
    await _apply(client, auth_headers, templates["hospital"])
    t, _items = await _faq_type(client, auth_headers, 3)
    sid = await _block(tid, "faq", "CONTENT_BLOCK", "corp-faq")
    await _sql(
        "UPDATE section_settings SET field_value = 'common-table'"
        " WHERE section_id = :s AND field_key = 'layout'",
        {"s": sid},
    )
    body = {
        "mode": "content",
        "source": {"kind": "content_type", "id": t["id"]},
        "sort": "order",
        "limit": 24,
        "mapping": {"c1": "title", "c2": "summary"},
    }
    resp = await _put(client, auth_headers, sid, body)
    assert resp.status_code == 200, resp.text
    rows = json.loads(_setting((await _public(tid))[sid], "rows") or "[]")
    assert [r["c1"] for r in rows] == [f"질문 {i}" for i in range(3)]
    assert all(r["c2"] for r in rows)
