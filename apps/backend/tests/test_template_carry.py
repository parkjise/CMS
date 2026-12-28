"""T-327 템플릿을 바꿀 때 같은 종류 블록의 글 · 이미지를 옮긴다 (기획서 11.12).

- 내 콘텐츠 유지로 코드형 템플릿을 처음 쓰면, 지금 템플릿에서 고친 칸만 옮긴다
- 예시 그대로인 칸 · 링크 주소 · 목록 칸 · 다른 배치 블록은 옮기지 않는다
- 메인 비주얼: 한 장 칸 ↔ 첫 슬라이드
- 확인 창 숫자 · 되돌리기
"""

import json
import uuid

import pytest
from httpx import AsyncClient

from app.services.template_carry import plan
from tests.publish_helper import publish_all
from tests.test_code_layout import _sql
from tests.test_templates_code import _cleanup, _insert_template, _sections

A_SAMPLE = {
    "pages": {
        "home": [
            {
                "section_type": "HERO_SLIDER",
                "label": "메인 비주얼",
                "settings": {
                    "title": "A 예시 제목",
                    "description": "A 예시 설명",
                    "image_url": "/a-hero.jpg",
                    "button_url": "#a",
                },
            },
            {
                "section_type": "INTRO",
                "label": "소개",
                "settings": {
                    "title": "A 소개 제목",
                    "description": "A 소개 설명",
                    "button_url": "/a-about",
                },
            },
            {
                "section_type": "CONTENT_BLOCK",
                "label": "A 전용",
                "settings": {"layout": "a-only", "title": "A 전용 블록"},
            },
        ],
        "story": [
            {
                "section_type": "SUB_HERO",
                "label": "상단",
                "settings": {"title": "A 이야기"},
            }
        ],
    }
}

B_SAMPLE = {
    "pages": {
        "home": [
            {
                "section_type": "HERO_SLIDER",
                "label": "메인 비주얼",
                "settings": {
                    "slides": [
                        {
                            "title": "B 슬라이드1",
                            "copy_primary": "B1",
                            "image_url": "/b1.jpg",
                        },
                        {
                            "title": "B 슬라이드2",
                            "copy_primary": "B2",
                            "image_url": "/b2.jpg",
                        },
                    ]
                },
            },
            {
                "section_type": "INTRO",
                "label": "소개",
                "settings": {
                    "title": "B 소개 제목",
                    "description": "B 소개 설명",
                    "button_url": "/b-about",
                    "features": [{"title": "B 특징"}],
                },
            },
            {
                "section_type": "CONTENT_BLOCK",
                "label": "B 전용",
                "settings": {"layout": "b-only", "title": "B 전용 블록"},
            },
        ],
        "about": [
            {
                "section_type": "SUB_HERO",
                "label": "상단",
                "settings": {"title": "B 소개"},
            }
        ],
    }
}


@pytest.fixture
async def two_code_templates(test_tenant: dict):
    a = await _insert_template(
        code=f"TPL_A_{uuid.uuid4().hex[:6].upper()}", renderer="code", sample=A_SAMPLE
    )
    b = await _insert_template(
        code=f"TPL_B_{uuid.uuid4().hex[:6].upper()}", renderer="code", sample=B_SAMPLE
    )
    yield {"a": a, "b": b}
    await _cleanup(test_tenant["id"], [a, b])


async def _apply(client: AsyncClient, headers: dict, template_id: str, mode: str):
    await publish_all(client, headers)
    resp = await client.post(
        "/api/v1/templates/apply",
        json={"template_id": template_id, "content_mode": mode},
        headers=headers,
    )
    assert resp.status_code == 200, resp.text
    return resp.json()["data"]


def _settings(section: dict) -> dict[str, str]:
    return {s["field_key"]: s["field_value"] for s in section["settings"]}


def _home(sections: list[dict], section_type: str) -> dict:
    return next(
        s
        for s in sections
        if s["page_key"] == "home" and s["section_type"] == section_type
    )


async def _edit(client: AsyncClient, headers: dict, section: dict, **values: str):
    resp = await client.patch(
        f"/api/v1/sections/{section['id']}",
        json={
            "settings": [
                {"field_key": k, "field_value": v, "value_type": "STRING"}
                for k, v in values.items()
            ]
        },
        headers=headers,
    )
    assert resp.status_code == 200, resp.text


class TestCarryOver:
    async def test_edited_fields_move_to_same_blocks(
        self, client: AsyncClient, auth_headers, two_code_templates
    ):
        await _apply(
            client, auth_headers, two_code_templates["a"], "replace_with_sample"
        )
        sections = await _sections(client, auth_headers)
        await _edit(
            client,
            auth_headers,
            _home(sections, "HERO_SLIDER"),
            title="우리 가게 첫 화면",
            image_url="/uploads/hero.webp",
        )
        await _edit(
            client,
            auth_headers,
            _home(sections, "INTRO"),
            title="우리 가게 소개",
            button_url="/my-link",
        )

        impact = await client.get(
            f"/api/v1/templates/{two_code_templates['b']}/switch-impact",
            headers=auth_headers,
        )
        assert impact.json()["data"]["carried_count"] == 2

        result = await _apply(client, auth_headers, two_code_templates["b"], "keep")
        assert result["carried_count"] == 2

        sections = await _sections(client, auth_headers)
        hero = _settings(_home(sections, "HERO_SLIDER"))
        slides = json.loads(hero["slides"])
        assert slides[0]["title"] == "우리 가게 첫 화면"
        assert slides[0]["image_url"] == "/uploads/hero.webp"
        assert slides[0]["copy_primary"] == "B1"  # 설명은 고치지 않아 예시 그대로
        assert slides[1]["title"] == "B 슬라이드2"

        intro_section = _home(sections, "INTRO")
        intro = _settings(intro_section)
        assert intro["title"] == "우리 가게 소개"
        assert intro["description"] == "B 소개 설명"  # 예시 칸은 옮기지 않음
        assert intro["button_url"] == "/b-about"  # 링크 주소는 템플릿마다 달라 그대로
        flags = {s["field_key"]: s["is_sample"] for s in intro_section["settings"]}
        assert flags["title"] is False
        assert flags["description"] is True

        block = _settings(_home(sections, "CONTENT_BLOCK"))
        assert block["title"] == "B 전용 블록"  # 배치가 다르면 옮기지 않음

    async def test_nothing_moves_when_only_samples(
        self, client: AsyncClient, auth_headers, two_code_templates
    ):
        await _apply(
            client, auth_headers, two_code_templates["a"], "replace_with_sample"
        )
        result = await _apply(client, auth_headers, two_code_templates["b"], "keep")
        assert result["carried_count"] == 0
        intro = _settings(_home(await _sections(client, auth_headers), "INTRO"))
        assert intro["title"] == "B 소개 제목"

    async def test_returning_template_takes_latest_edits(
        self, client: AsyncClient, auth_headers, two_code_templates
    ):
        """예전에 쓰던 템플릿으로 돌아가도 방금 템플릿에서 고친 글이 따라온다 (T-329)"""
        await _apply(
            client, auth_headers, two_code_templates["a"], "replace_with_sample"
        )
        a_intro = _home(await _sections(client, auth_headers), "INTRO")
        await _apply(client, auth_headers, two_code_templates["b"], "keep")
        b_intro = _home(await _sections(client, auth_headers), "INTRO")
        await _edit(client, auth_headers, b_intro, title="B 에서 고친 소개")

        impact = await client.get(
            f"/api/v1/templates/{two_code_templates['a']}/switch-impact",
            headers=auth_headers,
        )
        assert impact.json()["data"]["carried_count"] == 1
        result = await _apply(client, auth_headers, two_code_templates["a"], "keep")
        assert result["carried_count"] == 1
        intro = _home(await _sections(client, auth_headers), "INTRO")
        # 보관했던 A 블록 그대로 되살리고, 글만 최근 것으로
        assert intro["id"] == a_intro["id"]
        assert _settings(intro)["title"] == "B 에서 고친 소개"
        assert _settings(intro)["description"] == "A 소개 설명"

        # 되돌리면 (B 로) A 블록 글도 원래대로 — 보관 중인 칸을 직접 본다
        await publish_all(client, auth_headers)
        resp = await client.post("/api/v1/templates/rollback", headers=auth_headers)
        assert resp.status_code == 200
        rows = await _sql(
            "SELECT field_value, is_sample FROM section_settings "
            "WHERE section_id = :s AND field_key = 'title'",
            {"s": a_intro["id"]},
        )
        assert rows[0]["field_value"] == "A 소개 제목"
        assert rows[0]["is_sample"] is True

    async def test_returning_keeps_target_edit_made_later(
        self, client: AsyncClient, auth_headers, two_code_templates
    ):
        """같은 칸이면 더 나중에 고친 쪽 — 되살린 블록에서 그 뒤 고친 칸은 그대로"""
        await _apply(
            client, auth_headers, two_code_templates["a"], "replace_with_sample"
        )
        a_intro = _home(await _sections(client, auth_headers), "INTRO")
        await _edit(client, auth_headers, a_intro, title="A 에서 고친 소개")
        await _apply(client, auth_headers, two_code_templates["b"], "keep")
        b_intro = _home(await _sections(client, auth_headers), "INTRO")
        await _edit(client, auth_headers, b_intro, description="B 에서 고친 설명")
        # A 의 제목 칸을 B 보다 나중에 고친 것으로 (보관 중이라 화면으로는 못 고친다)
        await _sql(
            "UPDATE section_settings SET updated_at = now() + interval '1 hour' "
            "WHERE section_id = :s AND field_key = 'title'",
            {"s": a_intro["id"]},
        )

        await _apply(client, auth_headers, two_code_templates["a"], "keep")
        intro = _settings(_home(await _sections(client, auth_headers), "INTRO"))
        assert intro["title"] == "A 에서 고친 소개"
        assert intro["description"] == "B 에서 고친 설명"

    async def test_rollback_removes_carried_blocks(
        self, client: AsyncClient, auth_headers, two_code_templates
    ):
        await _apply(
            client, auth_headers, two_code_templates["a"], "replace_with_sample"
        )
        a_intro = _home(await _sections(client, auth_headers), "INTRO")
        await _edit(client, auth_headers, a_intro, title="우리 가게 소개")
        await _apply(client, auth_headers, two_code_templates["b"], "keep")

        await publish_all(client, auth_headers)
        resp = await client.post("/api/v1/templates/rollback", headers=auth_headers)
        assert resp.status_code == 200
        sections = await _sections(client, auth_headers)
        intro = _home(sections, "INTRO")
        assert intro["id"] == a_intro["id"]
        assert _settings(intro)["title"] == "우리 가게 소개"
        assert not any(s["page_key"] == "about" for s in sections)

    async def test_round_trip_with_same_text_makes_no_common_copies(
        self, client: AsyncClient, auth_headers, two_code_templates, test_tenant
    ):
        """A 에서 고친 글 → B → A → B — 되살린 블록에 이미 같은 글이 있어도 짝이다.
        짝을 못 지으면 같은 글이 공통 블록으로 한 번 더 생기고, 공통 블록으로 못
        옮기는 슬라이드는 적용을 막았다 (T-368)"""
        await _apply(
            client, auth_headers, two_code_templates["a"], "replace_with_sample"
        )
        sections = await _sections(client, auth_headers)
        await _edit(
            client,
            auth_headers,
            _home(sections, "HERO_SLIDER"),
            title="겨울을 담은 식탁",
            description="매일 뽑은 생면",
        )
        await _edit(client, auth_headers, _home(sections, "INTRO"), title="소개 글")
        b = two_code_templates["b"]
        a = two_code_templates["a"]
        for template_id in (b, a, b, a):
            await _apply(client, auth_headers, template_id, "keep")
            sections = await _sections(client, auth_headers)
            common = await _sql(
                "SELECT label FROM sections WHERE tenant_id = :t AND page_key = 'home'"
                " AND template_code = 'COMMON' AND deleted_at IS NULL",
                {"t": test_tenant["id"]},
            )
            assert common == [], common
            hero = _settings(_home(sections, "HERO_SLIDER"))
            if template_id == b:
                assert json.loads(hero["slides"])[0]["title"] == "겨울을 담은 식탁"
            else:
                assert hero["title"] == "겨울을 담은 식탁"
            assert _settings(_home(sections, "INTRO"))["title"] == "소개 글"


class TestPlan:
    """옮길 칸 고르기 — DB 없이"""

    def test_first_slide_moves_to_single_hero(self):
        slides = json.dumps(
            [{"title": "슬라이드 제목", "copy_primary": "설명", "image_url": "/s.jpg"}]
        )
        sources = {("home", "HERO_SLIDER", ""): [{"slides": (slides, "JSON")}]}
        samples = A_SAMPLE["pages"]
        result = plan(sources, samples, ["home"])
        assert result[("home", 0)] == {
            "title": ("슬라이드 제목", "STRING"),
            "description": ("설명", "STRING"),
            "image_url": ("/s.jpg", "STRING"),
        }

    def test_skips_lists_links_and_layout(self):
        sources = {
            ("home", "INTRO", ""): [
                {
                    "features": ('[{"title": "x"}]', "JSON"),
                    "button_url": ("/x", "STRING"),
                    "layout": ("x", "STRING"),
                    "description": ("고친 설명", "STRING"),
                }
            ]
        }
        result = plan(sources, B_SAMPLE["pages"], ["home"])
        assert result == {("home", 1): {"description": ("고친 설명", "STRING")}}

    def test_only_fresh_pages(self):
        sources = {("home", "INTRO", ""): [{"title": ("고친 제목", "STRING")}]}
        assert plan(sources, B_SAMPLE["pages"], ["about"]) == {}
