"""템플릿 전환안 — 바꾸면 생기는 일을 저장한다 (T-360, 전환 기획서 6.1 · 6.2).

전환 상세(`template_impact.switch_detail`)와 같은 계산을 번호를 붙여 저장해 둔다.
미리보기(T-361) · 블록별 배치 고르기(T-362) · 검토한 그대로 적용(T-363)이 이 전환안을
바탕으로 한다.

- 원본 버전: 살아 있는 블록 · 칸 · 페이지 · 메뉴 · 지금 템플릿의 고친 시각을 모은 지문.
  다른 관리자가 고치면 바뀐다. 블록 · 페이지마다 시각도 따로 둬 무엇이 바뀌었는지 안다
- 다시 읽을 때 원본 · 대상 디자인 버전이 다르면 다시 계산하고,
  바뀐 블록 · 페이지 · 메뉴만 `changed` 로 알려 주며 전환안 버전을 올린다.
  수동 선택은 남아 있는 블록 것만 유지
- 같은 템플릿으로 새 전환안을 만들면 예전 것은 STALE
- 24시간 뒤 만료(EXPIRED 로 보임), 만료 7일 뒤 정기 작업이 실제로 지운다
"""

import hashlib
import json
import uuid
from datetime import UTC, datetime, timedelta
from typing import Any

from fastapi import HTTPException, status
from sqlalchemy import func, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.models.page import Page
from app.models.section import Section, SectionSetting
from app.models.site import SiteSetting
from app.models.template import (
    PLAN_DRAFT,
    PLAN_STALE,
    Template,
    TemplateTransitionPlan,
)
from app.models.tenant import Tenant
from app.schemas.template import TemplateSwitchDetail
from app.services import template as template_service
from app.services import template_impact

PLAN_TTL = timedelta(hours=24)
# 만료 뒤 이만큼 지나면 실제로 지운다 (2026-12-22 사용자 승인)
PURGE_AFTER = timedelta(days=7)
# 응답에만 쓰는 상태 — 만료 시각이 지난 검토 중 전환안
PLAN_EXPIRED = "EXPIRED"

ERR_NOT_FOUND = "전환안을 찾을 수 없습니다."
ERR_THEME = "코드형 템플릿만 전환안을 만들 수 있어요."


def _iso(value: datetime | None) -> str:
    return value.isoformat() if value else ""


async def _fingerprint(
    db: AsyncSession, tenant_id: uuid.UUID
) -> tuple[str, dict[str, Any]]:
    """원본 버전 — (지문, 블록 · 페이지마다 고친 시각)"""
    setting_times: dict[uuid.UUID, datetime] = {
        section_id: latest
        for section_id, latest in (
            await db.execute(
                select(SectionSetting.section_id, func.max(SectionSetting.updated_at))
                .join(Section, Section.id == SectionSetting.section_id)
                .where(Section.tenant_id == tenant_id, Section.deleted_at.is_(None))
                .group_by(SectionSetting.section_id)
            )
        ).all()
    }
    sections: dict[str, str] = {}
    for section_id, updated_at in (
        await db.execute(
            select(Section.id, Section.updated_at).where(
                Section.tenant_id == tenant_id, Section.deleted_at.is_(None)
            )
        )
    ).all():
        latest = max(t for t in (updated_at, setting_times.get(section_id)) if t)
        sections[str(section_id)] = _iso(latest)
    pages = {
        key: _iso(updated_at)
        for key, updated_at in (
            await db.execute(
                select(Page.page_key, Page.updated_at).where(
                    Page.tenant_id == tenant_id, Page.deleted_at.is_(None)
                )
            )
        ).all()
    }
    menu = _iso(
        (
            await db.execute(
                select(SiteSetting.updated_at).where(SiteSetting.tenant_id == tenant_id)
            )
        ).scalar_one_or_none()
    )
    override = await template_service.get_current_override(db, tenant_id)
    current = f"{override.template_id}@{_iso(override.updated_at)}" if override else ""
    versions: dict[str, Any] = {
        "sections": sections,
        "pages": pages,
        "menu": menu,
        "template": current,
    }
    digest = hashlib.sha256(json.dumps(versions, sort_keys=True).encode()).hexdigest()
    return digest, versions


def _design_version(template: Template) -> str:
    return f"{template.version}@{_iso(template.updated_at)}"


def _diff(old: dict[str, str], new: dict[str, str]) -> list[str]:
    """더해지거나 · 빠지거나 · 고친 키"""
    return sorted(k for k in old.keys() | new.keys() if old.get(k) != new.get(k))


async def _compute(
    db: AsyncSession, tenant_id: uuid.UUID, template: Template
) -> tuple[dict[str, Any], dict[str, Any]]:
    """(배치 결과, 검증 내역) — 전환 상세와 같은 계산 (저장점에서 바꿔 보고 되돌림)"""
    detail = await template_impact.switch_detail(db, tenant_id, template.id)
    result = TemplateSwitchDetail.model_validate(detail).model_dump(mode="json")
    validation = {
        "blocking": result["summary"]["blocking"],
        "blocked": result["blocked"],
        "conflicts": [
            {"page_key": p["page_key"], "title": p["title"], "reason": p["reason"]}
            for p in result["pages"]
            if p["result"] == template_impact.REVIEW
            and p["reason"] == template_impact.REASON_CONFLICT
        ],
    }
    return result, validation


async def _code_template(db: AsyncSession, template_id: uuid.UUID) -> Template:
    template = await template_service.get_template_or_404(db, template_id)
    if template.renderer != "code":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=ERR_THEME)
    return template


async def create_plan(
    db: AsyncSession,
    tenant_id: uuid.UUID,
    template_id: uuid.UUID,
    user_id: uuid.UUID | None,
) -> TemplateTransitionPlan:
    """규칙으로 전환안을 만들어 저장 — 같은 템플릿의 예전 전환안은 STALE"""
    template = await _code_template(db, template_id)
    source_version, versions = await _fingerprint(db, tenant_id)
    result, validation = await _compute(db, tenant_id, template)
    override = await template_service.get_current_override(db, tenant_id)

    await db.execute(
        update(TemplateTransitionPlan)
        .where(
            TemplateTransitionPlan.tenant_id == tenant_id,
            TemplateTransitionPlan.template_id == template.id,
            TemplateTransitionPlan.status == PLAN_DRAFT,
        )
        .values(status=PLAN_STALE)
    )
    plan = TemplateTransitionPlan(
        tenant_id=tenant_id,
        template_id=template.id,
        from_template_id=override.template_id if override else None,
        created_by=user_id,
        status=PLAN_DRAFT,
        version=1,
        source_version=source_version,
        design_version=_design_version(template),
        source_versions=versions,
        result=result,
        manual_choices={},
        validation=validation,
        changed={},
        expires_at=datetime.now(UTC) + PLAN_TTL,
    )
    db.add(plan)
    await db.commit()
    await db.refresh(plan)
    return plan


async def _get(
    db: AsyncSession, tenant_id: uuid.UUID, plan_id: uuid.UUID
) -> TemplateTransitionPlan:
    plan = (
        await db.execute(
            select(TemplateTransitionPlan).where(
                TemplateTransitionPlan.id == plan_id,
                TemplateTransitionPlan.tenant_id == tenant_id,
            )
        )
    ).scalar_one_or_none()
    if plan is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=ERR_NOT_FOUND)
    return plan


def is_expired(plan: TemplateTransitionPlan) -> bool:
    return plan.expires_at <= datetime.now(UTC)


def plan_status(plan: TemplateTransitionPlan) -> str:
    if plan.status == PLAN_DRAFT and is_expired(plan):
        return PLAN_EXPIRED
    return plan.status


async def get_plan(
    db: AsyncSession, tenant_id: uuid.UUID, plan_id: uuid.UUID
) -> TemplateTransitionPlan:
    """전환안 읽기 — 검토 중이고 원본 · 대상 디자인이 바뀌었으면 다시 계산한다"""
    plan = await _get(db, tenant_id, plan_id)
    if plan_status(plan) != PLAN_DRAFT:
        return plan
    template = await _code_template(db, plan.template_id)
    source_version, versions = await _fingerprint(db, tenant_id)
    design_version = _design_version(template)
    if source_version == plan.source_version and design_version == plan.design_version:
        return plan

    old = plan.source_versions or {}
    result, validation = await _compute(db, tenant_id, template)
    live = set(versions["sections"])
    plan.changed = {
        "sections": _diff(old.get("sections", {}), versions["sections"]),
        "pages": _diff(old.get("pages", {}), versions["pages"]),
        "menu": old.get("menu", "") != versions["menu"],
        "template": old.get("template", "") != versions["template"],
        "design": plan.design_version != design_version,
    }
    # 직접 고른 배치는 남아 있는 블록 것만 유지
    plan.manual_choices = {
        k: v for k, v in (plan.manual_choices or {}).items() if k in live
    }
    plan.result = result
    plan.validation = validation
    plan.source_version = source_version
    plan.source_versions = versions
    plan.design_version = design_version
    plan.version += 1
    await db.commit()
    await db.refresh(plan)
    return plan


async def preview_url(db: AsyncSession, tenant_id: uuid.UUID, plan: Any) -> str:
    """내 홈페이지로 미리보기 — 전환안 결과대로 그리는 화면은 T-361"""
    tenant = await db.get(Tenant, tenant_id)
    slug = tenant.slug if tenant else ""
    base = settings.client_base_url.rstrip("/")
    return f"{base}/{slug}/preview?tpl={plan.template_id}&content=mine&plan={plan.id}"
