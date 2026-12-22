# ruff: noqa: F811 — 픽스처를 다른 테스트 파일에서 가져와 쓴다
"""T-361 전환안 미리보기 — 내 홈페이지를 전환안대로 바꿔 그리고 되돌린다.

- 미리보기 주소(10분) · 공개 미리보기 응답은 새 템플릿 · 내 블록, 실제 데이터는 그대로
- 실제 적용 결과와 같은 페이지 · 블록 (새 예시 페이지는 '추가 가능한 메뉴'라 비공개)
- 잘못된 토큰 · 다른 사업체 · 만료 · 낡은 전환안은 404 / 409, 보기 전용 403
"""

from collections import Counter

from httpx import AsyncClient

from tests.test_code_layout import _sections, _sql, templates  # noqa: F401
from tests.test_rls import tenant_b, tenant_b_headers  # noqa: F401
from tests.test_template_carry import _apply, _edit, _home
from tests.test_template_switch_detail import _state
from tests.test_tenant_viewer import viewer_headers  # noqa: F401
from tests.test_transition_plans import _create

PUBLIC = "/api/public/site/{slug}/transition/{token}"


async def _preview(client: AsyncClient, headers: dict, plan_id: str) -> dict:
    resp = await client.post(
        f"/api/v1/transition-plans/{plan_id}/preview", headers=headers
    )
    assert resp.status_code == 200, resp.text
    return resp.json()["data"]


async def _public(client: AsyncClient, slug: str, token: str):
    return await client.get(PUBLIC.format(slug=slug, token=token))


def _layout(site: dict, skip: set[str]) -> Counter:
    return Counter(
        (s["page_key"], s["section_type"])
        for s in site["sections"]
        if s["page_key"] not in skip
    )


def _values(site: dict, skip: set[str]) -> list:
    return sorted(
        (
            s["page_key"],
            s["section_type"],
            sorted((v["field_key"], v["field_value"] or "") for v in s["settings"]),
        )
        for s in site["sections"]
        if s["page_key"] not in skip
    )


def _menu_targets(nodes: list[dict] | None) -> set[str]:
    out: set[str] = set()
    for node in nodes or []:
        if node["type"] == "page":
            out.add(node["target"])
        out |= _menu_targets(node.get("children"))
    return out


class TestTransitionPreview:
    async def test_preview_matches_apply_and_changes_nothing(
        self, client: AsyncClient, auth_headers, templates, test_tenant
    ):
        slug = test_tenant["slug"]
        await _apply(client, auth_headers, templates["oliva"], "replace_with_sample")
        hero = _home(await _sections(client, auth_headers), "HERO_SLIDER")
        await _edit(client, auth_headers, hero, title="우리 가게 첫 화면")
        plan = await _create(client, auth_headers, templates["hospital"])
        new_pages = {p["page_key"] for p in plan["detail"]["new_pages"]}
        assert new_pages, "새 템플릿에만 있는 예시 페이지가 있어야 한다"

        link = await _preview(client, auth_headers, plan["id"])
        assert link["expires_in"] == 600
        assert link["version"] == plan["version"]
        assert link["preview_url"].endswith(
            f"/{slug}/preview?plan={link['token']}&v={plan['version']}"
        )

        before = await _state(client, auth_headers)
        resp = await _public(client, slug, link["token"])
        assert resp.status_code == 200, resp.text
        site = resp.json()["data"]
        # 미리보기는 아무것도 바꾸지 않는다
        assert await _state(client, auth_headers) == before
        live = (await client.get(f"/api/public/site/{slug}")).json()["data"]
        assert live["template"]["code"] == "TPL_OLIVA"

        assert site["template"]["code"] == "TPL_DYNA"
        # 새 예시 페이지는 '추가 가능한 메뉴' — 비공개 · 메뉴에 없음 · 섹션 없음
        hidden = {p["page_key"]: p for p in site["pages"] if p["page_key"] in new_pages}
        assert set(hidden) == new_pages
        assert all(
            not p["is_public"] and not p["show_in_menu"] for p in hidden.values()
        )
        assert not {s["page_key"] for s in site["sections"]} & new_pages
        menu = (site.get("site_settings") or {}).get("menu_tree")
        assert not _menu_targets(menu) & new_pages

        # 실제로 적용한 결과와 같은 페이지 · 블록 (새 예시 페이지 빼고)
        await _apply(client, auth_headers, templates["hospital"], "keep")
        applied = (await client.get(f"/api/public/site/{slug}")).json()["data"]
        assert applied["template"]["code"] == "TPL_DYNA"
        assert _layout(site, new_pages) == _layout(applied, new_pages)
        # 칸 값까지 같다 — 고친 글이 옮겨진 곳도 적용 결과와 같다
        assert _values(site, new_pages) == _values(applied, new_pages)
        assert "우리 가게 첫 화면" in str(_values(applied, new_pages))

    async def test_errors_and_permissions(
        self,
        client: AsyncClient,
        auth_headers,
        viewer_headers,
        tenant_b,
        templates,
        test_tenant,
    ):
        slug = test_tenant["slug"]
        await _apply(client, auth_headers, templates["oliva"], "replace_with_sample")
        plan = await _create(client, auth_headers, templates["hospital"])

        resp = await client.post(
            f"/api/v1/transition-plans/{plan['id']}/preview", headers=viewer_headers
        )
        assert resp.status_code == 403
        assert (await _public(client, slug, "없는토큰")).status_code == 404

        link = await _preview(client, auth_headers, plan["id"])
        # 다른 사업체 주소로는 열리지 않는다
        other = await _public(client, tenant_b["slug"], link["token"])
        assert other.status_code == 404

        # 같은 템플릿으로 새 전환안을 만들면 예전 주소는 닫히고, 새로 받을 수 없다
        await _create(client, auth_headers, templates["hospital"])
        assert (await _public(client, slug, link["token"])).status_code == 404
        resp = await client.post(
            f"/api/v1/transition-plans/{plan['id']}/preview", headers=auth_headers
        )
        assert resp.status_code == 409

    async def test_expired_plan_closes_preview(
        self, client: AsyncClient, auth_headers, templates, test_tenant
    ):
        await _apply(client, auth_headers, templates["oliva"], "replace_with_sample")
        plan = await _create(client, auth_headers, templates["hospital"])
        link = await _preview(client, auth_headers, plan["id"])
        await _sql(
            "UPDATE template_transition_plans "
            "SET expires_at = now() - interval '1 minute' WHERE id = :id",
            {"id": plan["id"]},
        )
        resp = await _public(client, test_tenant["slug"], link["token"])
        assert resp.status_code == 404
