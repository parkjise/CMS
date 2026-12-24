# ruff: noqa: F811 — 픽스처를 다른 테스트 파일에서 가져와 쓴다
"""T-374 전환 영향 안내와 실제 결과 맞추기 (QA P2-01).

- 디자인 초기화: 정한 디자인을 잃는 블록 — 바꾸기 전 안내 = 적용 결과
- 예시 추가: 적용 뒤 예시가 남는 블록 — 바꾸기 전 안내 = 적용 응답 (T-372)
- 메뉴 변경: 같은 메뉴라도 이름 · 위치 · 보이기가 바뀌면 '바뀜'
"""

import uuid
from types import SimpleNamespace

from httpx import AsyncClient

from app.db.session import set_rls_context
from app.schemas.site import MenuNode
from app.services import template as template_service
from app.services import template_impact, template_style
from tests.publish_helper import publish_all
from tests.test_board_categories import _app_session
from tests.test_code_data_binding import (
    _block,
    templates,  # noqa: F401 (픽스처)
)
from tests.test_content_types import contents_on  # noqa: F401 (픽스처)
from tests.test_template_carry import two_code_templates  # noqa: F401 (픽스처)
from tests.test_template_style import (
    HERO_STYLE,
    _apply_keep,
    _set_style,
    _style,
    _styled_a,
)
from tests.test_transition_apply import CHILD, _apply_plan, _patch, _plan, _prepare


def _node(
    id_: str,
    label: str,
    type_: str = "page",
    target: str | None = None,
    visible: bool = True,
    children: list[MenuNode] | None = None,
) -> MenuNode:
    return MenuNode(
        id=id_,
        label=label,
        type=type_,  # type: ignore[arg-type]
        target=target,
        visible=visible,
        children=children or [],
    )


async def _detail(
    client: AsyncClient, headers: dict, template_id: str, keep_style: bool = False
) -> dict:
    resp = await client.get(
        f"/api/v1/templates/{template_id}/switch-detail",
        params={"keep_style": str(keep_style).lower()},
        headers=headers,
    )
    assert resp.status_code == 200, resp.text
    return resp.json()["data"]


def _resets(rows: list[dict]) -> dict[str, tuple[int, int, str]]:
    return {r["section_id"]: (r["total"], r["lost"], r["reason"]) for r in rows}


class TestDesignResetRule:
    def test_reasons(self):
        a, b, c, d = (uuid.uuid4() for _ in range(4))
        styles = {
            a: {"pc": {"titleSize": 52, "textColor": "#111111"}},
            b: {"pc": {"paddingTop": 80}},
            c: {"pc": {"titleSize": 40}},
            d: {},
        }
        moves = [
            template_style.StyleMove(
                uuid.uuid4(),
                a,
                {"pc": {"titleSize": 52}},
                [{"device": "pc", "key": "textColor"}],
            ),
            template_style.StyleMove(uuid.uuid4(), b, {"pc": {"paddingTop": 80}}),
        ]
        archived = {a, b, d}
        # 유지를 안 고르면 정한 칸을 모두 잃는다 · 남는 블록(c)은 그대로
        off = _resets(template_style.design_resets(styles, archived, moves, False))
        assert off == {a: (2, 2, "not_kept"), b: (1, 1, "not_kept")}
        # 유지를 고르면 못 옮기는 칸만
        on = _resets(template_style.design_resets(styles, archived, moves, True))
        assert on == {a: (2, 1, "dropped")}

    def test_no_pair_keeps_design_in_archive(self):
        a = uuid.uuid4()
        rows = template_style.design_resets(
            {a: {"pc": {"titleSize": 40}, "mobile": {"titleSize": 28}}}, {a}, [], True
        )
        assert _resets(rows) == {a: (2, 2, "no_pair")}
        assert rows[0]["message"]

    def test_value_count(self):
        assert template_style.value_count(None) == 0
        assert template_style.value_count({"pc": {"a": 1, "b": 2}, "x": {"c": 1}}) == 2


class TestMenuChanges:
    def test_label_parent_visible(self):
        before = [
            _node(
                "g1", "회사", "group", children=[_node("p1", "소개", target="about")]
            ),
            _node("p2", "제품", target="products"),
            _node("p3", "공지", target="notice"),
            _node("p4", "오시는 길", target="location"),
        ]
        after = [
            # 묶음 id 가 달라도 이름이 같으면 같은 자리
            _node(
                "g9",
                "회사",
                "group",
                children=[_node("p1", "회사 소개", target="about")],
            ),
            _node(
                "g8", "메뉴", "group", children=[_node("p2", "제품", target="products")]
            ),
            _node("p3", "공지", target="notice", visible=False),
            _node("p4", "오시는 길", target="location"),
        ]
        rows = {
            r["target"]: r
            for r in template_impact._menu_rows(before, after)
            if r["type"] == "page"
        }
        assert rows["about"]["result"] == "changed"
        assert "회사 소개" in rows["about"]["reason"]
        assert rows["products"]["result"] == "changed"
        assert "'메뉴' 아래로" in rows["products"]["reason"]
        assert rows["notice"]["result"] == "changed"
        assert "숨겨져요" in rows["notice"]["reason"]
        assert rows["location"]["result"] == "kept"
        assert rows["location"]["reason"] == ""

    def test_to_top(self):
        before = [
            _node("g1", "회사", "group", children=[_node("p1", "소개", target="a")])
        ]
        after = [_node("p1", "소개", target="a")]
        rows = [
            r for r in template_impact._menu_rows(before, after) if r["target"] == "a"
        ]
        assert rows[0]["result"] == "changed"
        assert "맨 위" in rows[0]["reason"]


class TestDesignResetPreviewMatchesApply:
    async def test_default_lists_all_styled_blocks(
        self, client: AsyncClient, auth_headers, two_code_templates
    ):
        """유지를 안 고르면 정한 디자인 전부 — 적용 응답과 같은 블록 · 칸 수"""
        before = await _styled_a(client, auth_headers, two_code_templates)
        detail = await _detail(client, auth_headers, two_code_templates["b"])
        preview = _resets(detail["design_reset"])
        assert preview == {
            before["hero"]: (5, 5, "not_kept"),
            before["intro"]: (3, 3, "not_kept"),
        }
        assert detail["summary"]["design_reset"] == 2
        hero = next(
            r for r in detail["design_reset"] if r["section_id"] == before["hero"]
        )
        assert hero["page_key"] == "home" and hero["label"] and hero["message"]

        applied = await _apply_keep(
            client, auth_headers, two_code_templates["b"], False
        )
        assert _resets(applied["design_reset"]) == preview

    async def test_keep_lists_only_dropped(
        self, client: AsyncClient, auth_headers, two_code_templates
    ):
        before = await _styled_a(client, auth_headers, two_code_templates)
        detail = await _detail(client, auth_headers, two_code_templates["b"], True)
        preview = _resets(detail["design_reset"])
        # 메인 비주얼은 배경 없는 글자색, 소개는 버튼 색만 못 옮긴다
        assert preview == {
            before["hero"]: (5, 1, "dropped"),
            before["intro"]: (3, 1, "dropped"),
        }
        applied = await _apply_keep(client, auth_headers, two_code_templates["b"], True)
        assert _resets(applied["design_reset"]) == preview

    async def test_nothing_styled(
        self, client: AsyncClient, auth_headers, two_code_templates
    ):
        await _apply_keep(client, auth_headers, two_code_templates["a"], False)
        detail = await _detail(client, auth_headers, two_code_templates["b"])
        assert detail["design_reset"] == []
        assert detail["summary"]["design_reset"] == 0


class TestSamplesLeft:
    async def test_preview_matches_apply_response(
        self, client: AsyncClient, auth_headers, two_code_templates
    ):
        """바꾸기 전 안내의 남는 예시 = 적용 응답의 sample_blocks (T-372)"""
        await _styled_a(client, auth_headers, two_code_templates)
        detail = await _detail(client, auth_headers, two_code_templates["b"])
        applied = await _apply_keep(
            client, auth_headers, two_code_templates["b"], False
        )

        def shape(rows: list[dict]) -> list[tuple]:
            return [(r["page_key"], r["label"], r["sample_count"]) for r in rows]

        assert shape(detail["samples_left"]) == shape(applied["sample_blocks"])
        assert detail["summary"]["samples_left"] == len(applied["sample_blocks"])


class TestDynaToOliva:
    async def test_plan_lists_reset_and_follows_keep(
        self, client: AsyncClient, auth_headers, contents_on, templates
    ):
        """QA P1-02 — 바꾸기 전 '디자인 초기화'에 나오고, 유지를 고르면 빠진다"""
        tid = contents_on["id"]
        await _prepare(client, auth_headers, tid, templates)
        top = await _block(tid, CHILD, "SUB_HERO", None)
        await _set_style(
            client,
            auth_headers,
            top,
            {"pc": {"titleSize": 52, "titleWeight": 800}, "mobile": {"titleSize": 32}},
        )
        await publish_all(client, auth_headers)

        plan = await _plan(client, auth_headers, templates["oliva"])
        assert _resets(plan["detail"]["design_reset"])[top] == (3, 3, "not_kept")
        assert plan["detail"]["summary"]["design_reset"] >= 1

        plan = await _patch(client, auth_headers, plan, keep_style=True)
        assert top not in _resets(plan["detail"]["design_reset"])
        resp = await _apply_plan(client, auth_headers, plan)
        assert resp.status_code == 200, resp.text
        assert top not in _resets(resp.json()["data"]["design_reset"])

    async def test_apply_without_keep_reports_reset(
        self, client: AsyncClient, auth_headers, contents_on, templates
    ):
        tid = contents_on["id"]
        await _prepare(client, auth_headers, tid, templates)
        top = await _block(tid, CHILD, "SUB_HERO", None)
        await _set_style(client, auth_headers, top, {"pc": {"titleSize": 52}})
        await publish_all(client, auth_headers)
        plan = await _plan(client, auth_headers, templates["oliva"])
        resp = await _apply_plan(client, auth_headers, plan)
        assert resp.status_code == 200, resp.text
        assert _resets(resp.json()["data"]["design_reset"])[top] == (1, 1, "not_kept")


class TestPlanNewPages:
    """고르지 않은 새 예시 페이지는 비공개 · 메뉴 밖으로 적용된다 — 안내도 따른다"""

    async def test_unpicked_pages_are_not_in_notices(
        self, client: AsyncClient, auth_headers, contents_on, templates
    ):
        tid = contents_on["id"]
        await _prepare(client, auth_headers, tid, templates)
        plan = await _plan(client, auth_headers, templates["oliva"])
        detail = plan["detail"]
        fresh = {p["page_key"] for p in detail["new_pages"]}
        assert fresh
        assert not any(s["page_key"] in fresh for s in detail["samples_left"])
        assert not any(
            m["result"] == "new" and m["target"] in fresh for m in detail["menu"]
        )
        assert detail["summary"]["samples_left"] == len(detail["samples_left"])

        resp = await _apply_plan(client, auth_headers, plan)
        assert resp.status_code == 200, resp.text

        def shape(rows: list[dict]) -> list[tuple]:
            return sorted((r["page_key"], r["label"], r["sample_count"]) for r in rows)

        assert shape(detail["samples_left"]) == shape(
            resp.json()["data"]["sample_blocks"]
        )

    async def test_picked_page_shows_as_new_menu(
        self, client: AsyncClient, auth_headers, contents_on, templates
    ):
        tid = contents_on["id"]
        await _prepare(client, auth_headers, tid, templates)
        plan = await _plan(client, auth_headers, templates["oliva"])
        page = sorted(p["page_key"] for p in plan["detail"]["new_pages"])[0]
        plan = await _patch(client, auth_headers, plan, add_pages=[page])
        detail = plan["detail"]
        assert any(m["result"] == "new" and m["target"] == page for m in detail["menu"])
        assert any(s["page_key"] == page for s in detail["samples_left"])


class TestTenantIsolation:
    async def test_other_tenant_blocks_are_not_read(
        self, client: AsyncClient, auth_headers, two_code_templates
    ):
        before = await _styled_a(client, auth_headers, two_code_templates)
        other = uuid.uuid4()
        switched = SimpleNamespace(
            archived_ids=[uuid.UUID(before["hero"])], style_moves=[], style_kept=False
        )
        async with _app_session() as db:
            await set_rls_context(db, other)
            rows = await template_service.design_reset_rows(db, other, switched)  # type: ignore[arg-type]
            assert rows == []
            await db.commit()
        # 원본 디자인도 그대로
        assert (await _style(before["hero"])) == HERO_STYLE
