# ruff: noqa: F811 — 픽스처를 다른 테스트 파일에서 가져와 쓴다
"""예시 상호를 내 사업체 이름으로 (T-372, QA P1-03)

전환 · 처음 적용 · 초기화로 넣은 예시 문장의 가상 상호(올리바 카사 · DYNATECH · ALBA)를
사업체 이름으로 바꾼다. 문장 · 연락처 · 사진은 예시 그대로, 고객이 쓴 글은 그대로.
"""

import json

import pytest
from httpx import AsyncClient

from app.data.template_samples import load_sample
from app.services.sample_brand import BRAND_ALIASES, rebrand_text, rebrand_value
from tests.publish_helper import publish_all
from tests.test_code_data_binding import (
    _block,
    no_purge,  # noqa: F401 (픽스처)
    templates,  # noqa: F401 (픽스처)
)
from tests.test_code_layout import _sql
from tests.test_content_types import contents_on  # noqa: F401 (픽스처)
from tests.test_template_keep import _setting_sql
from tests.test_transition_apply import _apply_plan, _plan, _prepare

OLIVA = BRAND_ALIASES["TPL_OLIVA"]


class TestRebrandText:
    def test_josa_follows_new_name(self):
        # 받침 있는 이름 — 는 → 은, 의는 그대로
        assert rebrand_text("올리바 카사는 집을 뜻합니다", OLIVA, "해담") == (
            "해담은 집을 뜻합니다"
        )
        # 받침 없는 이름 — 이 → 가
        assert rebrand_text("다이나텍이 열어 갑니다", ("다이나텍",), "해담테크") == (
            "해담테크가 열어 갑니다"
        )
        assert rebrand_text("올리바 카사의 새 소식", OLIVA, "해담") == "해담의 새 소식"

    def test_parenthesized_alias_collapses(self):
        aliases = BRAND_ALIASES["TPL_DYNA"]
        assert rebrand_text("다이나텍(DYNATECH)은 1998년", aliases, "해담테크") == (
            "해담테크는 1998년"
        )

    def test_latin_name_keeps_josa(self):
        assert rebrand_text("ALBA와 편하게", ("ALBA",), "Haedam") == "Haedam와 편하게"

    def test_longest_alias_first_and_word_bounds(self):
        aliases = BRAND_ALIASES["TPL_LUMA"]
        assert rebrand_text("ALBA DENTAL 소개", aliases, "해담") == "해담 소개"
        # 다른 영단어 안은 그대로
        assert rebrand_text("ALBANY 지점", aliases, "해담") == "ALBANY 지점"

    def test_links_and_json(self):
        assert rebrand_value("/templates/oliva/1.jpg", "STRING", OLIVA, "해담") == (
            "/templates/oliva/1.jpg"
        )
        raw = json.dumps(
            [{"title": "OLIVA CASA 메뉴", "src": "https://x.com/OLIVA CASA.jpg"}],
            ensure_ascii=False,
        )
        out = json.loads(rebrand_value(raw, "JSON", OLIVA, '해담 "테크"') or "")
        assert out == [
            {"title": '해담 "테크" 메뉴', "src": "https://x.com/OLIVA CASA.jpg"}
        ]

    @pytest.mark.parametrize("code", sorted(BRAND_ALIASES))
    def test_aliases_are_in_sample(self, code: str):
        """예시 콘텐츠를 고쳐 상호가 바뀌면 목록도 함께"""
        sample = json.dumps(load_sample(code), ensure_ascii=False)
        for alias in BRAND_ALIASES[code]:
            assert alias in sample, (code, alias)


class TestSwitch:
    async def test_switch_rebrands_new_samples_only(
        self, client: AsyncClient, auth_headers, contents_on, templates
    ):
        """다이나 → 올리바: 새 예시 문장의 올리바 상호는 사업체 이름으로,
        고객이 직접 쓴 같은 상호와 예시 연락처는 그대로"""
        tid = contents_on["id"]
        name = (await _sql("SELECT name FROM tenants WHERE id = :t", {"t": tid}))[0][
            "name"
        ]
        await _prepare(client, auth_headers, tid, templates)
        mine = await _block(tid, "notice", "BOARD", None)
        await _setting_sql(mine, "title", "올리바 카사와 협업합니다", "STRING")
        await publish_all(client, auth_headers)

        plan = await _plan(client, auth_headers, templates["oliva"])
        resp = await _apply_plan(client, auth_headers, plan)
        assert resp.status_code == 200, resp.text
        # 고칠 곳 안내 — 예시가 남은 블록 (공개 페이지 · 보이는 블록만)
        blocks = resp.json()["data"]["sample_blocks"]
        assert blocks and all(b["sample_count"] > 0 for b in blocks)
        assert {"home", "reservation"} <= {b["page_key"] for b in blocks}
        assert str(mine) not in {b["section_id"] for b in blocks}

        rows = await _sql(
            "SELECT ss.field_key, ss.field_value, ss.is_sample FROM section_settings ss"
            " JOIN sections s ON s.id = ss.section_id"
            " WHERE s.tenant_id = :t AND s.deleted_at IS NULL",
            {"t": tid},
        )
        samples = [r for r in rows if r["is_sample"]]
        leaked = [
            r for r in samples if any(a in (r["field_value"] or "") for a in OLIVA)
        ]
        assert leaked == []
        assert any(name in (r["field_value"] or "") for r in samples)
        # 예시 연락처는 그대로 — 디자인을 보여 주는 예시
        assert any(r["field_value"] == "02-000-0000" for r in samples)
        # 고객이 쓴 글은 그대로 (옮겨졌든 보관됐든)
        mine_rows = await _sql(
            "SELECT field_value FROM section_settings"
            " WHERE tenant_id = :t AND field_key = 'title' AND NOT is_sample",
            {"t": tid},
        )
        assert {r["field_value"] for r in mine_rows} == {"올리바 카사와 협업합니다"}
