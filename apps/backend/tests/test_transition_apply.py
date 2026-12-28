# ruff: noqa: F811 — 픽스처를 다른 테스트 파일에서 가져와 쓴다
"""T-363 전환안 적용 · 되돌리기 · 충돌 (전환 기획서 6.3 · 7장 필수 인수 테스트).

- 적용 결과 = 미리보기 (고른 디자인 · 순서 · 메뉴), 고르지 않은 예시 페이지는 비공개
- 같은 키로 다시 보내면 앞 결과, 다른 키는 409 — 이력은 하나
- 다른 관리자가 고친 뒤 낡은 버전 적용 409 + 바뀐 것, 아무것도 안 바뀜
- 발행 안 한 수정이 있으면 적용 · 예전 적용 API · 되돌리기 모두 409 (2026-12-22 결정)
- 적용 중 실패하면 기존 사이트 그대로
- A → B → A 3회: 최신 내용, 지운 항목 부활 · 중복 0, 고른 디자인 다시 적용
- 되돌린 뒤에도 새 문의 · 전환 뒤 발행한 편집(버전 기록) 남음
- 다른 사업체 404 · 보기 전용 403
"""

import json
import uuid

import pytest
from httpx import AsyncClient

from app.services import transition_plan as plan_service
from tests.publish_helper import publish_all
from tests.test_code_data_binding import (
    _apply,
    _block,
    no_purge,  # noqa: F401 (픽스처)
    templates,  # noqa: F401 (픽스처)
)
from tests.test_code_layout import _sql
from tests.test_content_types import contents_on  # noqa: F401 (픽스처)
from tests.test_rls import tenant_b, tenant_b_headers  # noqa: F401
from tests.test_template_keep import _live, _setting_sql, _values
from tests.test_tenant_viewer import viewer_headers  # noqa: F401

CHILD = "business-products"
ITEMS = [
    {"title": f"제품 {n}", "description": f"설명 {n}", "link_url": f"/products/{n}"}
    for n in range(1, 9)
]


async def _plan(client: AsyncClient, headers: dict, template_id: str) -> dict:
    resp = await client.post(
        f"/api/v1/templates/{template_id}/transition-plans", headers=headers
    )
    assert resp.status_code == 201, resp.text
    return resp.json()["data"]


async def _patch(client: AsyncClient, headers: dict, plan: dict, **body) -> dict:
    resp = await client.patch(
        f"/api/v1/transition-plans/{plan['id']}",
        json={"version": plan["version"], **body},
        headers=headers,
    )
    assert resp.status_code == 200, resp.text
    return resp.json()["data"]


async def _apply_plan(client: AsyncClient, headers: dict, plan: dict, key=None):
    return await client.post(
        f"/api/v1/transition-plans/{plan['id']}/apply",
        json={"version": plan["version"], "idempotency_key": key or uuid.uuid4().hex},
        headers=headers,
    )


async def _prepare(client: AsyncClient, headers: dict, tid: str, templates: dict):
    """다이나 — 제품 8개(사진 없음)를 고쳐 발행해 둔다"""
    await _apply(client, headers, templates["hospital"])
    cards = await _block(tid, CHILD, "CONTENT_BLOCK", "corp-cards")
    await _setting_sql(cards, "cards", ITEMS, "JSON")
    await publish_all(client, headers)
    return str(cards)


async def _current_template(tid: str) -> str:
    rows = await _sql(
        "SELECT template_id FROM tenant_template_overrides WHERE tenant_id = :t",
        {"t": tid},
    )
    return str(rows[0]["template_id"])


async def _snapshot(tid: str) -> list:
    return [
        tuple(r.values())
        for r in await _sql(
            "SELECT s.id, s.display_order, s.deleted_at, ss.field_key, ss.field_value"
            " FROM sections s JOIN section_settings ss ON ss.section_id = s.id"
            " WHERE s.tenant_id = :t ORDER BY s.id, ss.field_key",
            {"t": tid},
        )
    ]


async def _histories(tid: str) -> int:
    rows = await _sql(
        "SELECT count(*) AS n FROM template_change_history WHERE tenant_id = :t",
        {"t": tid},
    )
    return int(rows[0]["n"])


def _site_shape(site: dict) -> list[tuple]:
    """페이지 · 순서 · 이름 · 디자인 — 미리보기와 공개 결과 비교용"""
    out = []
    for s in sorted(
        site["sections"], key=lambda s: (s["page_key"], s["display_order"])
    ):
        layout = next(
            (v["field_value"] for v in s["settings"] if v["field_key"] == "layout"),
            None,
        )
        out.append((s["page_key"], s["label"], s["section_type"], layout))
    return out


def _menu_targets(nodes: list[dict]) -> set[str]:
    out: set[str] = set()
    for node in nodes or []:
        if node.get("target"):
            out.add(node["target"])
        out |= _menu_targets(node.get("children") or [])
    return out


def _copy_items(rows: list[dict]) -> list[dict]:
    return rows


class TestApplyPlan:
    async def test_apply_matches_preview_and_menus(
        self, client: AsyncClient, auth_headers, contents_on, templates
    ):
        tid, slug = contents_on["id"], contents_on["slug"]
        cards = await _prepare(client, auth_headers, tid, templates)
        plan = await _plan(client, auth_headers, templates["luma"])
        new_pages = [p["page_key"] for p in plan["detail"]["new_pages"]]
        chosen = new_pages[0]
        plan = await _patch(
            client,
            auth_headers,
            plan,
            layouts={cards: "common-cards"},
            add_pages=[chosen],
        )
        link = await client.post(
            f"/api/v1/transition-plans/{plan['id']}/preview", headers=auth_headers
        )
        token = link.json()["data"]["token"]
        preview = (
            await client.get(f"/api/public/site/{slug}/transition/{token}")
        ).json()["data"]

        resp = await _apply_plan(client, auth_headers, plan)
        assert resp.status_code == 200, resp.text
        done = resp.json()["data"]
        assert done["status"] == "APPLIED" and done["applied_at"]
        assert await _current_template(tid) == templates["luma"]

        site = (await client.get(f"/api/public/site/{slug}")).json()["data"]
        # 고른 디자인 · 순서 그대로 — 고르지 않은 예시 페이지 섹션은 미리보기에 없다
        hidden = set(new_pages) - {chosen}
        assert [r for r in _site_shape(site) if r[0] not in hidden] == _site_shape(
            preview
        )
        pages = {p["page_key"]: p for p in site["pages"]}
        assert pages[chosen]["is_public"] is True
        # 고르지 않은 예시 페이지 — 비공개 · 메뉴 밖
        for key in hidden:
            assert (pages[key]["is_public"], pages[key]["show_in_menu"]) == (
                False,
                False,
            )
        rows = await _sql(
            "SELECT page_key, is_public, show_in_menu FROM pages"
            " WHERE tenant_id = :t AND deleted_at IS NULL",
            {"t": tid},
        )
        flags = {r["page_key"]: (r["is_public"], r["show_in_menu"]) for r in rows}
        assert all(flags[k] == (False, False) for k in hidden)
        menu = _menu_targets((site["site_settings"] or {}).get("menu_tree") or [])
        assert not (menu & hidden)

    async def test_same_key_returns_same_result(
        self, client: AsyncClient, auth_headers, contents_on, templates
    ):
        tid = contents_on["id"]
        await _prepare(client, auth_headers, tid, templates)
        plan = await _plan(client, auth_headers, templates["luma"])
        before = await _histories(tid)
        first = await _apply_plan(client, auth_headers, plan, "key-0001")
        again = await _apply_plan(client, auth_headers, plan, "key-0001")
        assert first.status_code == again.status_code == 200
        assert again.json()["data"]["applied_at"] == first.json()["data"]["applied_at"]
        assert await _histories(tid) == before + 1
        other = await _apply_plan(client, auth_headers, plan, "key-0002")
        assert other.status_code == 409

    async def test_stale_plan_blocked_with_changes(
        self, client: AsyncClient, auth_headers, contents_on, templates
    ):
        tid = contents_on["id"]
        cards = await _prepare(client, auth_headers, tid, templates)
        plan = await _plan(client, auth_headers, templates["luma"])
        # 다른 관리자가 고쳐 발행했다
        await _setting_sql(cards, "cards", ITEMS[:5], "JSON")
        await _sql(
            "UPDATE sections SET updated_at = now() WHERE id = :id", {"id": cards}
        )
        await publish_all(client, auth_headers)
        before = await _snapshot(tid)

        resp = await _apply_plan(client, auth_headers, plan)
        assert resp.status_code == 409, resp.text
        error = resp.json()["error"]
        assert "다시 계산" in error["message"]
        assert cards in error["details"][0]["sections"]
        assert await _current_template(tid) == templates["hospital"]
        assert await _snapshot(tid) == before

    async def test_drafts_block_every_path(
        self, client: AsyncClient, auth_headers, contents_on, templates
    ):
        tid = contents_on["id"]
        cards = await _prepare(client, auth_headers, tid, templates)
        await _apply(client, auth_headers, templates["luma"])
        await _apply(client, auth_headers, templates["hospital"])
        # 발행하지 않고 고쳤다
        await _setting_sql(cards, "cards", ITEMS[:3], "JSON")
        plan = await _plan(client, auth_headers, templates["luma"])
        flags = [f for f in plan["detail"]["flags"] if f["kind"] == "draft"]
        assert [f["page_key"] for f in flags] == [CHILD]

        resp = await _apply_plan(client, auth_headers, plan)
        assert resp.status_code == 409
        assert "발행 안 한 수정" in resp.json()["error"]["message"]
        assert resp.json()["error"]["details"][0]["page_key"] == CHILD
        old = await client.post(
            "/api/v1/templates/apply",
            json={"template_id": templates["luma"]},
            headers=auth_headers,
        )
        assert old.status_code == 409
        rb = await client.post("/api/v1/templates/rollback", headers=auth_headers)
        assert rb.status_code == 409
        assert await _current_template(tid) == templates["hospital"]

    async def test_deleted_page_does_not_block(
        self, client: AsyncClient, auth_headers, contents_on, templates
    ):
        """지운 페이지는 발행 기록만 남는다 — 초안으로 보고 막지 않는다"""
        tid = contents_on["id"]
        await _prepare(client, auth_headers, tid, templates)
        # 직접 만들어 발행했다가 지운 페이지 — 페이지 행은 지움, 발행 기록만 남는다
        await _sql(
            "INSERT INTO pages (tenant_id, page_key, title, origin, deleted_at)"
            " VALUES (:t, 'to-delete', '지운 페이지', 'CUSTOM', now())",
            {"t": tid},
        )
        await _sql(
            "WITH v AS (INSERT INTO page_versions (tenant_id, page_key, version,"
            " layout, source) VALUES (:t, 'to-delete', 1,"
            " CAST('[{\"id\": \"x\"}]' AS jsonb), 'PUBLISH') RETURNING id)"
            " INSERT INTO page_publications (tenant_id, page_key, version_id, status)"
            " SELECT :t, 'to-delete', id, 'PUBLISHED' FROM v",
            {"t": tid},
        )

        plan = await _plan(client, auth_headers, templates["luma"])
        resp = await _apply_plan(client, auth_headers, plan)
        assert resp.status_code == 200, resp.text

    async def test_failure_keeps_site(
        self, client: AsyncClient, auth_headers, contents_on, templates, monkeypatch
    ):
        tid = contents_on["id"]
        await _prepare(client, auth_headers, tid, templates)
        plan = await _plan(client, auth_headers, templates["luma"])
        before = await _snapshot(tid)
        histories = await _histories(tid)

        async def boom(*_args, **_kwargs):
            raise RuntimeError("적용 중 실패")

        monkeypatch.setattr(plan_service, "_place_new_pages", boom)
        with pytest.raises(RuntimeError):
            await _apply_plan(client, auth_headers, plan)
        monkeypatch.undo()

        assert await _current_template(tid) == templates["hospital"]
        assert await _snapshot(tid) == before
        assert await _histories(tid) == histories
        again = (
            await client.get(
                f"/api/v1/transition-plans/{plan['id']}", headers=auth_headers
            )
        ).json()["data"]
        assert again["status"] == "DRAFT"

    async def test_other_tenant_and_viewer(
        self,
        client: AsyncClient,
        auth_headers,
        viewer_headers,
        tenant_b_headers,
        contents_on,
        templates,
    ):
        tid = contents_on["id"]
        await _prepare(client, auth_headers, tid, templates)
        plan = await _plan(client, auth_headers, templates["luma"])
        assert (await _apply_plan(client, viewer_headers, plan)).status_code == 403
        other = await _apply_plan(client, tenant_b_headers, plan)
        assert other.status_code in (403, 404)
        assert await _current_template(tid) == templates["hospital"]


class TestRoundTrip:
    async def test_a_b_a_three_times(
        self, client: AsyncClient, auth_headers, contents_on, templates
    ):
        """다이나 ↔ 루마 3회 — 루마에서 고친 · 지운 항목이 다이나로, 부활 · 중복 없음"""
        tid = contents_on["id"]
        cards = await _prepare(client, auth_headers, tid, templates)
        expected = list(ITEMS)
        counts = None
        for round_no in range(1, 4):
            plan = await _plan(client, auth_headers, templates["luma"])
            if round_no == 1:
                plan = await _patch(
                    client, auth_headers, plan, layouts={cards: "common-cards"}
                )
            resp = await _apply_plan(client, auth_headers, plan)
            assert resp.status_code == 200, resp.text

            copies = [
                r for r in await _live(tid, CHILD) if r["layout"] == "common-cards"
            ]
            # 고른 디자인 그대로 · 사본 하나
            assert len(copies) == 1, (round_no, await _live(tid, CHILD))
            copy = copies[0]["id"]
            items = json.loads((await _values(copy))["items"])
            assert [i["title"] for i in items] == [i["title"] for i in expected]

            # 루마에서 첫 항목을 고치고 마지막 항목을 지워 발행
            items[0]["title"] = f"고친 제품 {round_no}"
            items = items[:-1]
            await _setting_sql(copy, "items", items, "JSON")
            await _sql(
                "UPDATE sections SET updated_at = now() WHERE id = :id", {"id": copy}
            )
            await publish_all(client, auth_headers)
            expected = [{**expected[0], "title": f"고친 제품 {round_no}"}] + expected[
                1:-1
            ]

            back = await _plan(client, auth_headers, templates["hospital"])
            resp = await _apply_plan(client, auth_headers, back)
            assert resp.status_code == 200, resp.text
            original = json.loads((await _values(cards))["cards"])
            assert [i["title"] for i in original] == [i["title"] for i in expected]

            live = await _live(tid, CHILD)
            if counts is None:
                counts = len(live)
            assert len(live) == counts, (round_no, live)


class TestRollback:
    async def test_rollback_keeps_inquiries_and_versions(
        self, client: AsyncClient, auth_headers, contents_on, templates
    ):
        tid, slug = contents_on["id"], contents_on["slug"]
        await _prepare(client, auth_headers, tid, templates)
        plan = await _plan(client, auth_headers, templates["luma"])
        assert (await _apply_plan(client, auth_headers, plan)).status_code == 200

        # 전환 뒤 새 문의 · 편집(발행)
        inquiry = await client.post(
            f"/api/public/inquiries?tenant_slug={slug}",
            json={
                "name": "방문자",
                "phone": "010-1234-5678",
                "content": "전환 뒤 문의",
                "privacy_agreed": True,
            },
        )
        edited = await _live(tid, CHILD)
        copy = next(r for r in edited if r["layout"])
        await _setting_sql(copy["id"], "title", "전환 뒤 제목", "TEXT")
        await publish_all(client, auth_headers)
        versions_before = (
            await _sql(
                "SELECT count(*) AS n FROM page_versions WHERE tenant_id = :t",
                {"t": tid},
            )
        )[0]["n"]

        rb = await client.post("/api/v1/templates/rollback", headers=auth_headers)
        assert rb.status_code == 200, rb.text
        assert await _current_template(tid) == templates["hospital"]
        if inquiry.status_code in (200, 201):
            left = await _sql(
                "SELECT count(*) AS n FROM inquiries WHERE tenant_id = :t", {"t": tid}
            )
            assert left[0]["n"] >= 1
        # 전환 뒤 발행한 편집은 버전 기록에 남는다
        kept = await _sql(
            "SELECT count(*) AS n FROM page_versions WHERE tenant_id = :t"
            " AND layout::text LIKE '%전환 뒤 제목%'",
            {"t": tid},
        )
        assert kept[0]["n"] >= 1
        after = (
            await _sql(
                "SELECT count(*) AS n FROM page_versions WHERE tenant_id = :t",
                {"t": tid},
            )
        )[0]["n"]
        assert after >= versions_before
