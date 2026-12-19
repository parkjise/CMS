"""T-366 콘텐츠 관리 스위치 — STANDARD 이상은 처음부터 켜짐 (2026-12-19 사용자 결정).

슈퍼 어드민이 정한 값(tenant_features)이 없으면 기본값 · 요금제로 판정한다.
"""

import pytest
from httpx import AsyncClient

from app.models.feature import Feature
from app.models.tenant import Tenant
from app.services import feature as feature_service
from tests.test_content_types import _URL, _create, _list, _sql


async def _plan(tenant_id: str, plan: str) -> None:
    await _sql(
        "UPDATE tenants SET plan_type = :p WHERE id = :t", {"p": plan, "t": tenant_id}
    )
    await feature_service.invalidate_cache(tenant_id)


async def _set_switch(tenant_id: str, on: bool) -> None:
    await _sql(
        "INSERT INTO tenant_features (id, tenant_id, feature_id, is_enabled,"
        " created_at, updated_at) SELECT gen_random_uuid(), :t, id, :on, now(), now()"
        " FROM features WHERE key = 'CONTENT_MANAGE'"
        " ON CONFLICT ON CONSTRAINT uq_tenant_features_pair"
        " DO UPDATE SET is_enabled = :on",
        {"t": tenant_id, "on": on},
    )
    await feature_service.invalidate_cache(tenant_id)


@pytest.fixture
async def clean_switch(test_tenant: dict):
    yield test_tenant
    await _sql(
        "DELETE FROM tenant_features WHERE tenant_id = :t", {"t": test_tenant["id"]}
    )
    await feature_service.invalidate_cache(test_tenant["id"])


@pytest.mark.asyncio
class TestContentManageDefault:
    async def test_feature_row_is_standard_default_on(self):
        rows = await _sql(
            "SELECT default_enabled, required_plan FROM features"
            " WHERE key = 'CONTENT_MANAGE'"
        )
        assert rows[0][0] is True
        assert rows[0][1] == "STANDARD"

    @pytest.mark.parametrize(
        ("plan", "on"),
        [("FREE", False), ("BASIC", False), ("STANDARD", True), ("PREMIUM", True)],
    )
    async def test_on_by_plan_without_override(
        self,
        client: AsyncClient,
        auth_headers: dict,
        clean_switch: dict,
        plan: str,
        on: bool,
    ):
        await _plan(clean_switch["id"], plan)
        data = await _list(client, auth_headers)
        assert data["enabled"] is on
        resp = await client.get("/api/v1/tenant/features", headers=auth_headers)
        assert resp.status_code == 200, resp.text
        assert resp.json()["data"]["flags"].get("CONTENT_MANAGE", False) is on
        created = await _create(client, auth_headers, preset_key="faq")
        assert created.status_code == (201 if on else 403), created.text

    async def test_super_admin_off_wins_over_plan(
        self, client: AsyncClient, auth_headers: dict, clean_switch: dict
    ):
        await _plan(clean_switch["id"], "STANDARD")
        await _set_switch(clean_switch["id"], False)
        assert (await _list(client, auth_headers))["enabled"] is False
        assert (
            await _create(client, auth_headers, preset_key="faq")
        ).status_code == 403

    async def test_upgrade_turns_on_downgrade_turns_off(
        self, client: AsyncClient, auth_headers: dict, clean_switch: dict
    ):
        await _plan(clean_switch["id"], "BASIC")
        assert (await _list(client, auth_headers))["enabled"] is False
        await _plan(clean_switch["id"], "STANDARD")
        assert (await _list(client, auth_headers))["enabled"] is True
        await _plan(clean_switch["id"], "BASIC")
        assert (await _list(client, auth_headers))["enabled"] is False

    async def test_requires_auth(self, client: AsyncClient):
        assert (await client.get(_URL)).status_code == 401


def _feature(**kw) -> Feature:
    return Feature(key="CONTENT_MANAGE", default_enabled=True, **kw)


def test_default_enabled_by_plan():
    feature = _feature(required_plan="STANDARD")
    for plan, on in (("FREE", False), ("BASIC", False), ("STANDARD", True)):
        tenant = Tenant(plan_type=plan, template_type="GENERAL")
        assert feature_service.default_enabled(feature, tenant) is on
