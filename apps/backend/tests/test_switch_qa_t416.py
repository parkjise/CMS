# ruff: noqa: F811 — 픽스처를 다른 테스트 파일에서 가져와 쓴다
"""T-416 QA 에서 찾은 템플릿 전환 문제 (T-416a).

- H1 섹션 위에 얹은 요소 하나 때문에 새 템플릿 블록이 생기지 않던 것
- L1 얹은 요소가 부모를 따라 보관되는데 '그대로예요'라고 알리던 것
- M1 디자인 유지 때 한 블록 디자인이 짝 블록과 공통 블록 사본 모두에 들어가던 것
- M2 예시 그대로인 블록에 정한 디자인이 안내 없이 사라지던 것
"""

import json

from httpx import AsyncClient

from app.services import template_impact
from tests.test_code_layout import _sql
from tests.test_section_place import _child, _hero
from tests.test_switch_notices import _detail
from tests.test_template_carry import (
    _apply,
    _home,
    two_code_templates,  # noqa: F401 (픽스처)
)
from tests.test_template_style import _apply_keep, _set_style, _style
from tests.test_templates_code import _sections

SCENE_STYLE = {"pc": {"paddingTop": 80}, "scene": {"kind": "pin"}}


def _row(detail: dict, section_id: str) -> dict:
    return next(
        s for p in detail["pages"] for s in p["sections"] if s["id"] == section_id
    )


async def _live_home(tenant_section: str) -> list[dict]:
    rows = await _sql(
        "SELECT id, section_type, label, style, parent_section_id FROM sections"
        " WHERE tenant_id = (SELECT tenant_id FROM sections WHERE id = :s)"
        " AND page_key = 'home' AND deleted_at IS NULL",
        {"s": tenant_section},
    )
    return [dict(r) for r in rows]


class TestPlacedChildDoesNotBlock:
    async def test_new_template_blocks_are_made(
        self, client: AsyncClient, auth_headers, two_code_templates
    ):
        """홈 메인 비주얼 위에 버튼을 얹어 두어도 새 템플릿 홈 블록이 생긴다 (H1)"""
        hero = await _hero(client, auth_headers, two_code_templates)
        await _child(hero)
        await _apply_keep(client, auth_headers, two_code_templates["b"], False)
        labels = {r["label"] for r in await _live_home(hero)}
        assert "B 전용" in labels
        types = {r["section_type"] for r in await _live_home(hero)}
        assert {"HERO_SLIDER", "INTRO"} <= types

    async def test_detail_says_it_follows_parent(
        self, client: AsyncClient, auth_headers, two_code_templates
    ):
        """전환 확인 창 — 얹은 요소는 '그대로' 가 아니라 부모 따라 보관 (L1)"""
        hero = await _hero(client, auth_headers, two_code_templates)
        placed = await _child(hero)
        row = _row(await _detail(client, auth_headers, two_code_templates["b"]), placed)
        assert row["result"] == template_impact.REVIEW
        assert row["reason"] == template_impact.REASON_PLACED


class TestSampleDesignNotice:
    async def test_sample_block_with_design_says_so(
        self, client: AsyncClient, auth_headers, two_code_templates
    ):
        """글은 예시 그대로지만 디자인을 정한 블록 — 디자인도 없어진다고 알린다 (M2)"""
        await _apply(
            client, auth_headers, two_code_templates["a"], "replace_with_sample"
        )
        sections = await _sections(client, auth_headers)
        only_a = next(s for s in sections if s["label"] == "A 전용")
        plain = _home(sections, "INTRO")
        await _set_style(client, auth_headers, only_a["id"], {"pc": {"paddingTop": 80}})
        detail = await _detail(client, auth_headers, two_code_templates["b"])
        assert _row(detail, only_a["id"])["reason"] == (
            template_impact.REASON_SAMPLE_DESIGN
        )
        # 디자인을 안 정한 예시 블록은 그대로 짧게
        assert _row(detail, plain["id"])["reason"] != (
            template_impact.REASON_SAMPLE_DESIGN
        )


class TestOneDesignOneBlock:
    async def test_paired_block_only(
        self, client: AsyncClient, auth_headers, two_code_templates
    ):
        """짝 블록이 있으면 공통 블록 사본에는 디자인을 넣지 않는다 (M1)"""
        await _apply(
            client, auth_headers, two_code_templates["a"], "replace_with_sample"
        )
        intro = _home(await _sections(client, auth_headers), "INTRO")
        # 목록 칸을 고쳐 글은 새 소개로, 목록은 공통 블록 사본으로 남게
        resp = await client.patch(
            f"/api/v1/sections/{intro['id']}",
            json={
                "settings": [
                    {
                        "field_key": "title",
                        "field_value": "고친 소개",
                        "value_type": "STRING",
                    },
                    {
                        "field_key": "features",
                        "field_value": json.dumps([{"title": "고친 특징"}]),
                        "value_type": "JSON",
                    },
                ]
            },
            headers=auth_headers,
        )
        assert resp.status_code == 200, resp.text
        await _set_style(client, auth_headers, intro["id"], SCENE_STYLE)
        await _apply_keep(client, auth_headers, two_code_templates["b"], True)
        styled = [
            r
            for r in await _live_home(intro["id"])
            if (json.loads(r["style"]) if isinstance(r["style"], str) else r["style"])
            and "scene"
            in (json.loads(r["style"]) if isinstance(r["style"], str) else r["style"])
        ]
        assert len(styled) == 1
        assert styled[0]["section_type"] == "INTRO"
        assert (await _style(str(styled[0]["id"])))["scene"]["kind"] == "pin"
