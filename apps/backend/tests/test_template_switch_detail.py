# ruff: noqa: F811 — 픽스처를 다른 테스트 파일에서 가져와 쓴다
"""T-354 템플릿 전환 영향 상세 — 저장 없이 계산, 실제 적용과 같은 결과.

- 블록마다 그대로 · 새 템플릿 블록 · 예시 교체 · 공통 디자인 예정 · 확인 필요
- 메뉴: 그대로 · 빠짐 · 새로 생김 (고친 이름 · 직접 추가한 링크 포함)
- 숨김 · 검색 제외 · 이동 · 미발행 초안
- 미리보기는 아무것도 바꾸지 않는다
"""

import json
import uuid

from httpx import AsyncClient

from tests.test_code_layout import _sections, _sql, templates  # noqa: F401
from tests.test_rls import tenant_b, tenant_b_headers  # noqa: F401
from tests.test_template_carry import (  # noqa: F401
    _apply,
    _edit,
    _home,
    two_code_templates,
)
from tests.test_template_menu_reset import MENU, _flat, _menu


async def _detail(client: AsyncClient, headers: dict, template_id: str) -> dict:
    resp = await client.get(
        f"/api/v1/templates/{template_id}/switch-detail", headers=headers
    )
    assert resp.status_code == 200, resp.text
    return resp.json()["data"]


def _rows(detail: dict) -> dict[str, dict]:
    return {s["id"]: s for p in detail["pages"] for s in p["sections"]}


async def _state(client: AsyncClient, headers: dict) -> tuple:
    sections = await _sections(client, headers)
    menu = await _menu(client, headers)
    return (
        sorted((s["id"], json.dumps(s["settings"], sort_keys=True)) for s in sections),
        json.dumps(menu["nodes"], sort_keys=True),
    )


class TestSwitchDetail:
    async def test_matches_apply_and_changes_nothing(
        self, client: AsyncClient, auth_headers, templates
    ):
        await _apply(client, auth_headers, templates["oliva"], "replace_with_sample")
        menu = await _menu(client, auth_headers)
        nodes = menu["nodes"]
        notice = next(n for n in nodes if n["target"] == "notice")
        notice["label"] = "가게 소식"
        nodes.append(
            {
                "id": "u-blog",
                "label": "블로그",
                "type": "url",
                "target": "https://blog.example.com",
                "new_window": True,
                "visible": True,
                "children": [],
            }
        )
        resp = await client.put(MENU, json={"nodes": nodes}, headers=auth_headers)
        assert resp.status_code == 200, resp.text
        hero = _home(await _sections(client, auth_headers), "HERO_SLIDER")
        await _edit(client, auth_headers, hero, title="우리 가게 첫 화면")

        before = await _state(client, auth_headers)
        detail = await _detail(client, auth_headers, templates["hospital"])
        # 미리보기는 저장하지 않는다
        assert await _state(client, auth_headers) == before

        assert detail["menu_saved"] is True
        assert detail["menu_carried"] is True
        menu_rows = {(m["type"], m["target"]): m for m in detail["menu"]}
        assert menu_rows[("page", "notice")]["result"] == "kept"
        assert menu_rows[("page", "notice")]["label"] == "가게 소식"
        assert menu_rows[("url", "https://blog.example.com")]["result"] == "kept"
        assert menu_rows[("page", "story")]["result"] == "dropped"
        assert menu_rows[("page", "about")]["result"] == "new"

        rows = _rows(detail)
        assert rows[hero["id"]]["result"] == "new_block"
        assert rows[hero["id"]]["edited_count"] >= 1
        summary = detail["summary"]
        assert summary["blocking"] == 0

        result = await _apply(client, auth_headers, templates["hospital"], "keep")
        # 글이 옮겨지는 블록 수가 실제와 같다
        assert summary["new_block"] == result["carried_count"]
        after = await _menu(client, auth_headers)
        after_targets = {(n["type"], n["target"]) for n in _flat(after["nodes"])}
        planned = {
            (m["type"], m["target"])
            for m in detail["menu"]
            if m["result"] in ("kept", "changed", "new")
        }
        assert after_targets == planned
        live = {s["id"] for s in await _sections(client, auth_headers)}
        for section_id, row in rows.items():
            # 그대로인 블록만 남고 나머지는 보관된다 — 게시판 블록은 글이 그대로라
            # 그대로로 보이지만 블록은 새 템플릿 게시판 화면으로 바뀐다
            if row["section_type"] == "BOARD":
                assert section_id not in live
                continue
            assert (section_id in live) == (row["result"] == "kept"), row

    async def test_missing_page_bound_block_and_flags(
        self, client: AsyncClient, auth_headers, test_tenant, two_code_templates
    ):
        a, b = two_code_templates["a"], two_code_templates["b"]
        await _apply(client, auth_headers, a, "replace_with_sample")
        sections = await _sections(client, auth_headers)
        story = next(s for s in sections if s["page_key"] == "story")
        await _edit(client, auth_headers, story, title="우리 이야기")
        only_a = _home(sections, "CONTENT_BLOCK")
        await _edit(client, auth_headers, only_a, title="A 전용 고친 글")
        intro = _home(sections, "INTRO")
        await _sql(
            "UPDATE sections SET data_source = CAST(:d AS jsonb) WHERE id = :s",
            {"d": json.dumps({"mode": "content"}), "s": intro["id"]},
        )
        tid = test_tenant["id"]
        await _sql(
            "INSERT INTO pages (id, tenant_id, page_key, title, origin, show_in_menu,"
            " is_public, display_order, noindex, access_level, locale,"
            " created_at, updated_at) VALUES (:id, :t, 'story', '이야기', 'TEMPLATE',"
            " true, false, 0, true, 'PUBLIC', 'ko', now(), now())",
            {"id": str(uuid.uuid4()), "t": tid},
        )
        await _sql(
            "INSERT INTO page_redirects (id, tenant_id, from_key, to_key,"
            " created_at, updated_at) VALUES (:id, :t, 'old-story', 'story',"
            " now(), now())",
            {"id": str(uuid.uuid4()), "t": tid},
        )

        detail = await _detail(client, auth_headers, b)
        pages = {p["page_key"]: p for p in detail["pages"]}
        # 새 템플릿에 없는 페이지는 같은 주소의 공통 페이지로 (T-359)
        assert pages["story"]["result"] == "common_planned"
        assert "공통 페이지" in pages["story"]["reason"]
        rows = _rows(detail)
        # 상단 제목 띠는 새 템플릿에도 있어 그 템플릿 블록으로
        assert rows[story["id"]]["result"] == "new_block"
        assert "같은 기능 블록" in rows[story["id"]]["reason"]
        assert rows[only_a["id"]]["result"] == "common_planned"
        assert "공통 블록으로" in rows[only_a["id"]]["reason"]
        # 연결을 다시 잇지 못한 블록은 확인 필요
        assert rows[intro["id"]]["result"] == "review"
        assert rows[intro["id"]]["bound"] is True
        assert "다시 잇지 못해요" in rows[intro["id"]]["reason"]
        # 고치지 않은 블록은 새 템플릿 예시로
        sub_untouched = [
            r for r in rows.values() if r["edited_count"] == 0 and not r["bound"]
        ]
        assert sub_untouched
        assert all(r["result"] == "sample" for r in sub_untouched)
        # 새 템플릿에만 있는 페이지
        assert {p["page_key"] for p in detail["new_pages"]} == {"about"}

        flags = {(f["page_key"], f["kind"]) for f in detail["flags"]}
        assert {("story", "hidden"), ("story", "noindex"), ("story", "redirect")} <= (
            flags
        )
        # 페이지가 남아 숨김 · 검색 제외 · 이동도 그대로 (T-359)
        assert all(f["kept"] for f in detail["flags"] if f["page_key"] == "story")
        summary = detail["summary"]
        assert summary["review"] == 1
        assert summary["pages_new"] == 1

    async def test_no_saved_menu(self, client: AsyncClient, auth_headers, templates):
        await _apply(client, auth_headers, templates["oliva"], "replace_with_sample")
        detail = await _detail(client, auth_headers, templates["hospital"])
        assert detail["menu_saved"] is False
        assert detail["menu_carried"] is False
        await _apply(client, auth_headers, templates["hospital"], "keep")
        after = await _menu(client, auth_headers)
        after_targets = {(n["type"], n["target"]) for n in _flat(after["nodes"])}
        planned = {
            (m["type"], m["target"])
            for m in detail["menu"]
            if m["result"] in ("kept", "changed", "new")
        }
        assert after_targets == planned

    async def test_unknown_template_and_auth(self, client: AsyncClient, auth_headers):
        resp = await client.get(
            f"/api/v1/templates/{uuid.uuid4()}/switch-detail", headers=auth_headers
        )
        assert resp.status_code == 404
        resp = await client.get(f"/api/v1/templates/{uuid.uuid4()}/switch-detail")
        assert resp.status_code == 401

    async def test_other_tenant_sees_only_own_blocks(
        self, client: AsyncClient, auth_headers, tenant_b_headers, two_code_templates
    ):
        a, b = two_code_templates["a"], two_code_templates["b"]
        await _apply(client, auth_headers, a, "replace_with_sample")
        mine = {s["id"] for s in await _sections(client, auth_headers)}
        resp = await client.get(
            f"/api/v1/templates/{b}/switch-detail", headers=tenant_b_headers
        )
        if resp.status_code == 200:
            assert not mine & set(_rows(resp.json()["data"]))
        else:
            assert resp.status_code == 403
