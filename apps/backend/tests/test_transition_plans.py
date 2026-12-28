# ruff: noqa: F811 — 픽스처를 다른 테스트 파일에서 가져와 쓴다
"""T-360 템플릿 전환안 — 바꾸면 생기는 일을 번호 붙여 저장.

- 만들기: 전환 상세와 같은 결과 · 미리보기 주소 · 24시간 만료, 실제 데이터는 그대로
- 다시 읽기: 그대로면 버전 그대로, 다른 관리자가 고치면 다시 계산 ·
  바뀐 블록만 `changed` · 수동 선택은 남은 블록 것만
- 같은 템플릿으로 새로 만들면 예전 것은 STALE, 만료되면 EXPIRED
- 테마형 400 · 없는 템플릿 404 · 로그인 없음 401 · 보기 전용 403 · 다른 사업체 404
- 만료 7일 지난 전환안은 정기 작업이 실제로 지운다
"""

import json
import uuid
from datetime import UTC, datetime, timedelta

from httpx import AsyncClient

from app.workers import scheduled as worker
from tests.test_code_layout import _sections, _sql, templates  # noqa: F401
from tests.test_rls import tenant_b, tenant_b_headers  # noqa: F401
from tests.test_template_carry import _apply, _edit, _home
from tests.test_template_switch_detail import _detail, _state
from tests.test_tenant_viewer import viewer_headers  # noqa: F401


def _url(template_id: str) -> str:
    return f"/api/v1/templates/{template_id}/transition-plans"


async def _create(client: AsyncClient, headers: dict, template_id: str) -> dict:
    resp = await client.post(_url(template_id), headers=headers)
    assert resp.status_code == 201, resp.text
    return resp.json()["data"]


async def _get(client: AsyncClient, headers: dict, plan_id: str) -> dict:
    resp = await client.get(f"/api/v1/transition-plans/{plan_id}", headers=headers)
    assert resp.status_code == 200, resp.text
    return resp.json()["data"]


def _results(detail: dict) -> dict:
    return {
        p["page_key"]: (
            p["result"],
            sorted((s["id"], s["result"]) for s in p["sections"]),
        )
        for p in detail["pages"]
    }


class TestCreatePlan:
    async def test_same_as_detail_and_changes_nothing(
        self, client: AsyncClient, auth_headers, templates, test_tenant
    ):
        await _apply(client, auth_headers, templates["oliva"], "replace_with_sample")
        before = await _state(client, auth_headers)
        plan = await _create(client, auth_headers, templates["hospital"])
        # 계산만 하고 실제 블록 · 메뉴는 그대로
        assert await _state(client, auth_headers) == before

        assert plan["status"] == "DRAFT"
        assert plan["version"] == 1
        assert plan["template_id"] == templates["hospital"]
        assert plan["from_template_id"] == templates["oliva"]
        assert plan["manual_choices"] == {}
        assert plan["changed"]["sections"] == []
        detail = await _detail(client, auth_headers, templates["hospital"])
        assert _results(plan["detail"]) == _results(detail)
        # 고르지 않은 새 예시 페이지는 메뉴 밖 — 새 메뉴 · 남는 예시만 다르다 (T-374)
        follows = {"menu_new", "samples_left"}
        assert {
            k: v for k, v in plan["detail"]["summary"].items() if k not in follows
        } == {k: v for k, v in detail["summary"].items() if k not in follows}
        assert plan["detail"]["summary"]["menu_new"] <= detail["summary"]["menu_new"]
        assert plan["validation"]["blocking"] == detail["summary"]["blocking"]
        assert plan["preview_url"].endswith(
            f"/{test_tenant['slug']}/preview?tpl={templates['hospital']}"
            f"&content=mine&plan={plan['id']}"
        )
        expires = datetime.fromisoformat(plan["expires_at"])
        left = expires - datetime.now(UTC)
        assert timedelta(hours=23) < left <= timedelta(hours=24)

    async def test_new_plan_makes_old_stale(
        self, client: AsyncClient, auth_headers, templates
    ):
        await _apply(client, auth_headers, templates["oliva"], "replace_with_sample")
        old = await _create(client, auth_headers, templates["hospital"])
        new = await _create(client, auth_headers, templates["hospital"])
        assert (await _get(client, auth_headers, old["id"]))["status"] == "STALE"
        assert (await _get(client, auth_headers, new["id"]))["status"] == "DRAFT"

    async def test_errors_and_permissions(
        self,
        client: AsyncClient,
        auth_headers,
        viewer_headers,
        tenant_b_headers,
        templates,
    ):
        resp = await client.post(_url(templates["theme"]), headers=auth_headers)
        assert resp.status_code == 400
        resp = await client.post(_url(str(uuid.uuid4())), headers=auth_headers)
        assert resp.status_code == 404
        resp = await client.post(_url(templates["hospital"]))
        assert resp.status_code == 401
        resp = await client.post(_url(templates["hospital"]), headers=viewer_headers)
        assert resp.status_code == 403

        await _apply(client, auth_headers, templates["oliva"], "replace_with_sample")
        plan = await _create(client, auth_headers, templates["hospital"])
        # 다른 사업체 전환안은 없는 것처럼
        resp = await client.get(
            f"/api/v1/transition-plans/{plan['id']}", headers=tenant_b_headers
        )
        assert resp.status_code in (403, 404)
        resp = await client.get(
            f"/api/v1/transition-plans/{uuid.uuid4()}", headers=auth_headers
        )
        assert resp.status_code == 404


class TestRefreshPlan:
    async def test_unchanged_keeps_version(
        self, client: AsyncClient, auth_headers, templates
    ):
        await _apply(client, auth_headers, templates["oliva"], "replace_with_sample")
        plan = await _create(client, auth_headers, templates["hospital"])
        again = await _get(client, auth_headers, plan["id"])
        assert again["version"] == 1
        assert again["source_version"] == plan["source_version"]

    async def test_edit_by_other_admin_recomputes_only_that_block(
        self, client: AsyncClient, auth_headers, templates
    ):
        await _apply(client, auth_headers, templates["oliva"], "replace_with_sample")
        hero = _home(await _sections(client, auth_headers), "HERO_SLIDER")
        plan = await _create(client, auth_headers, templates["hospital"])
        rows = {s["id"]: s for p in plan["detail"]["pages"] for s in p["sections"]}
        assert rows[hero["id"]]["result"] == "sample"
        # 수동 선택 — 아직 고를 수 있는 것만 유지 (사라진 블록 · 메뉴는 빠진다, T-362)
        gone = str(uuid.uuid4())
        new_page = plan["detail"]["new_pages"][0]["page_key"]
        await _sql(
            "UPDATE template_transition_plans SET manual_choices = "
            "CAST(:c AS jsonb) WHERE id = :id",
            {
                "id": plan["id"],
                "c": json.dumps(
                    {
                        "layouts": {gone: "common-cards"},
                        "add_pages": [new_page, "gone-page"],
                    }
                ),
            },
        )

        await _edit(client, auth_headers, hero, title="우리 가게 첫 화면")
        again = await _get(client, auth_headers, plan["id"])
        assert again["version"] == 2
        assert again["source_version"] != plan["source_version"]
        assert again["changed"]["sections"] == [hero["id"]]
        assert again["changed"]["menu"] is False
        assert again["changed"]["design"] is False
        assert again["manual_choices"] == {"add_pages": [new_page]}
        assert sorted(again["changed"]["dropped"]) == sorted([gone, "gone-page"])
        rows = {s["id"]: s for p in again["detail"]["pages"] for s in p["sections"]}
        # 고친 블록은 이제 예시가 아니라 새 템플릿 블록으로 옮겨진다
        assert rows[hero["id"]]["result"] == "new_block"

        # 다시 읽어도 더 바뀐 게 없으면 버전 그대로
        third = await _get(client, auth_headers, plan["id"])
        assert third["version"] == 2

    async def test_expired_plan_is_not_recomputed(
        self, client: AsyncClient, auth_headers, templates
    ):
        await _apply(client, auth_headers, templates["oliva"], "replace_with_sample")
        hero = _home(await _sections(client, auth_headers), "HERO_SLIDER")
        plan = await _create(client, auth_headers, templates["hospital"])
        await _sql(
            "UPDATE template_transition_plans "
            "SET expires_at = now() - interval '1 minute' WHERE id = :id",
            {"id": plan["id"]},
        )
        await _edit(client, auth_headers, hero, title="만료 뒤 수정")
        again = await _get(client, auth_headers, plan["id"])
        assert again["status"] == "EXPIRED"
        assert again["version"] == 1


class TestCleanupPlans:
    async def test_deletes_only_7_days_after_expiry(
        self, client: AsyncClient, auth_headers, templates
    ):
        await _apply(client, auth_headers, templates["oliva"], "replace_with_sample")
        old = await _create(client, auth_headers, templates["hospital"])
        recent = await _create(client, auth_headers, templates["hospital"])
        await _sql(
            "UPDATE template_transition_plans SET expires_at = now() - "
            "interval '8 days' WHERE id = :id",
            {"id": old["id"]},
        )
        await _sql(
            "UPDATE template_transition_plans SET expires_at = now() - "
            "interval '6 days' WHERE id = :id",
            {"id": recent["id"]},
        )
        assert await worker._cleanup_expired_transition_plans() >= 1
        left = {
            str(r["id"])
            for r in await _sql(
                "SELECT id FROM template_transition_plans WHERE id IN (:a, :b)",
                {"a": old["id"], "b": recent["id"]},
            )
        }
        assert left == {recent["id"]}
