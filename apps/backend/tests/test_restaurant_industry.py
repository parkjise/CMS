"""음식점(RESTAURANT) 업종 (T-301) — DB 값 제약 · AI 문구 가이드 · 업종 이름."""

import pytest
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError

from app.schemas.super_tenant import TemplateType
from app.services.ai_prompts import INDUSTRY_GUIDANCE
from app.services.ai_template import INDUSTRY_LABELS
from tests.conftest import _TestSession


async def _set_template_type(tenant_id: str, template_type: str) -> None:
    async with _TestSession() as session:
        await session.execute(
            text("SELECT set_config('app.is_super_admin', 'true', true)")
        )
        await session.execute(
            text("UPDATE tenants SET template_type = :t WHERE id = :id"),
            {"t": template_type, "id": tenant_id},
        )
        await session.commit()


async def test_db_accepts_restaurant_rejects_unknown(test_tenant: dict):
    await _set_template_type(test_tenant["id"], "RESTAURANT")
    with pytest.raises(IntegrityError):
        await _set_template_type(test_tenant["id"], "CAFE")


def test_restaurant_in_every_industry_list():
    assert "RESTAURANT" in TemplateType.__args__
    assert INDUSTRY_LABELS["RESTAURANT"] == "음식점·카페"
    assert "RESTAURANT" in INDUSTRY_GUIDANCE
