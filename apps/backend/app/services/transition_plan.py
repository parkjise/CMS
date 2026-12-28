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
import secrets
import uuid
from collections.abc import Awaitable, Callable
from datetime import UTC, datetime, timedelta
from typing import Any

from fastapi import HTTPException, status
from sqlalchemy import func, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.redis import get_redis
from app.db.session import set_rls_context
from app.models.page import Page
from app.models.section import Section, SectionSetting
from app.models.site import SiteSetting
from app.models.template import (
    PLAN_APPLIED,
    PLAN_DRAFT,
    PLAN_STALE,
    Template,
    TemplateTransitionPlan,
)
from app.models.tenant import Tenant
from app.schemas.public_site import PublicPageResponse, PublicSiteResponse
from app.schemas.site import PublicMenuNode
from app.schemas.template import TemplateSwitchDetail
from app.services import code_layout, template_impact
from app.services import template as template_service

PLAN_TTL = timedelta(hours=24)
# 만료 뒤 이만큼 지나면 실제로 지운다 (2026-12-22 사용자 승인)
PURGE_AFTER = timedelta(days=7)
# 응답에만 쓰는 상태 — 만료 시각이 지난 검토 중 전환안
PLAN_EXPIRED = "EXPIRED"

# 내 홈페이지로 미리보기 (T-361) — 저장 전 미리보기처럼 10분짜리 주소
PREVIEW_TTL_SECONDS = 600

ERR_NOT_FOUND = "전환안을 찾을 수 없습니다."
ERR_NOT_PREVIEWABLE = (
    "검토 중인 전환안만 미리볼 수 있어요. 바뀌는 내용을 다시 열어 주세요."
)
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


# 직접 고른 배치 (T-362) — manual_choices 모양
# {"layouts": {원본 블록 id: 공통 목록}, "orders": {페이지: [블록 id]},
#  "add_pages": [새 예시 페이지],
#  "ai": {원본 블록 id: {"layout": 공통 목록, "reason": 사유 코드}}}
# ai 는 AI 배치 추천(T-364) — 직접 고른 layouts 가 언제나 먼저다
CHOICE_LAYOUTS = "layouts"
CHOICE_ORDERS = "orders"
CHOICE_ADD_PAGES = "add_pages"
CHOICE_AI = "ai"
# 내가 정한 블록 디자인도 옮기기 (T-373)
CHOICE_KEEP_STYLE = "keep_style"
# 위치를 바꿀 수 있는 블록 — 내 블록이 그대로 남거나 공통 블록으로 바뀌는 것
MOVABLE = (template_impact.KEPT, template_impact.COMMON)

ERR_STALE_VERSION = (
    "그 사이 다른 관리자가 바꿔 전환안을 다시 계산했어요. "
    "최신 내용으로 다시 골라 주세요."
)
ERR_BAD_LAYOUT = "고를 수 없는 디자인이에요."
ERR_BAD_ORDER = "같은 페이지의 블록만 순서를 바꿀 수 있어요."
ERR_BAD_PAGE = "추가할 수 있는 메뉴가 아니에요."


# AI 배치 추천 사유 코드 → 화면 문구 (T-364, 기획서 5장) — 이 밖의 코드는 버린다
AI_REASONS: dict[str, str] = {
    "long_descriptions": "설명이 길어 사진과 글을 나란히 놓는 배치가 읽기 편해요.",
    "short_items": "항목이 짧아 한눈에 보이는 카드가 잘 맞아요.",
    "photo_compare": "사진을 나란히 비교해 보기 좋은 배치예요.",
    "time_flow": "날짜 순서가 중요해 보여 시간 흐름대로 놓았어요.",
    "question_answer": "질문과 답이라 펼쳐 보는 목록이 잘 맞아요.",
    "people": "사람 소개라 사진과 이름이 잘 보이는 배치예요.",
    "many_items": "항목이 많아 간단한 목록이 훑어보기 편해요.",
    "keep_default": "지금 기본 배치가 내용에 가장 잘 맞아요.",
}


def _manual_layouts(choices: dict | None) -> dict[str, str]:
    """관리자가 직접 고른 디자인 — 잠긴 블록"""
    return dict((choices or {}).get(CHOICE_LAYOUTS) or {})


def ai_picks(choices: dict | None) -> dict[str, dict[str, str]]:
    return dict((choices or {}).get(CHOICE_AI) or {})


def keeps_style(choices: dict | None) -> bool:
    return bool((choices or {}).get(CHOICE_KEEP_STYLE))


def _layouts(choices: dict | None) -> dict[str, str]:
    """실제로 쓸 디자인 — AI 추천 위에 직접 고른 것"""
    picked = {k: v["layout"] for k, v in ai_picks(choices).items() if v.get("layout")}
    return {**picked, **_manual_layouts(choices)}


def _mark_choices(result: dict, choices: dict | None) -> dict:
    """블록 디자인에 잠김(직접 고름) · AI 추천 표시를 단다"""
    manual = _manual_layouts(choices)
    picks = ai_picks(choices)
    for page in result.get("pages", []):
        for row in page.get("sections", []):
            design = row.get("design")
            if not design:
                continue
            key = str(row["id"])
            design["locked"] = key in manual
            pick = picks.get(key)
            design["ai"] = (
                {
                    "layout": pick["layout"],
                    "reason": pick["reason"],
                    "message": AI_REASONS.get(pick["reason"], ""),
                }
                if pick and key not in manual
                else None
            )
    return result


def _follow_new_pages(result: dict, choices: dict | None) -> dict:
    """고르지 않은 새 예시 페이지는 적용하면 비공개 · 메뉴 밖이다 (`_place_new_pages`) —
    바꾸기 전 안내의 새 메뉴 · 남는 예시도 그에 맞춘다 (T-374)"""
    hidden = _new_pages(result) - set((choices or {}).get(CHOICE_ADD_PAGES) or [])
    if not hidden:
        return result
    result["menu"] = [
        m
        for m in result.get("menu", [])
        if not (
            m["result"] == template_impact.MENU_NEW
            and m["type"] == "page"
            and m["target"] in hidden
        )
    ]
    result["samples_left"] = [
        s for s in result.get("samples_left", []) if s["page_key"] not in hidden
    ]
    summary = result["summary"]
    summary["menu_new"] = sum(
        1 for m in result["menu"] if m["result"] == template_impact.MENU_NEW
    )
    summary["samples_left"] = len(result["samples_left"])
    return result


async def _compute(
    db: AsyncSession,
    tenant_id: uuid.UUID,
    template: Template,
    choices: dict | None = None,
) -> tuple[dict[str, Any], dict[str, Any]]:
    """(배치 결과, 검증 내역) — 전환 상세와 같은 계산 (저장점에서 바꿔 보고 되돌림)"""
    detail = await template_impact.switch_detail(
        db,
        tenant_id,
        template.id,
        _layouts(choices) or None,
        keep_style=keeps_style(choices),
    )
    result = _follow_new_pages(
        _mark_choices(
            TemplateSwitchDetail.model_validate(detail).model_dump(mode="json"),
            choices,
        ),
        choices,
    )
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
    # 예전에 이 템플릿에서 직접 고른 디자인을 되살린다 (T-363, 기획서 6.1 A → B → A)
    choices: dict[str, Any] = {}
    previous = await _previous_layouts(db, tenant_id, result)
    if previous:
        choices = {CHOICE_LAYOUTS: previous}
        result, validation = await _compute(db, tenant_id, template, choices)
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
        manual_choices=choices,
        validation=validation,
        changed={},
        expires_at=datetime.now(UTC) + PLAN_TTL,
    )
    db.add(plan)
    await db.commit()
    await db.refresh(plan)
    return plan


async def _previous_layouts(
    db: AsyncSession, tenant_id: uuid.UUID, result: dict
) -> dict[str, str]:
    """블록마다 가장 최근 공통 사본의 디자인 — 기본값이 아니고 아직 고를 수 있을 때만.

    사본은 원래 템플릿으로 돌아가면 보관되므로 지운(보관한) 사본까지 본다.
    """
    designs = {
        str(row["id"]): row["design"]
        for page in result.get("pages", [])
        for row in page.get("sections", [])
        if row.get("design")
    }
    if not designs:
        return {}
    rows = (
        await db.execute(
            select(Section.source_section_id, SectionSetting.field_value)
            .join(SectionSetting, SectionSetting.section_id == Section.id)
            .where(
                Section.tenant_id == tenant_id,
                Section.source_section_id.in_([uuid.UUID(i) for i in designs]),
                Section.template_code == code_layout.COMMON_CODE,
                SectionSetting.field_key == "layout",
            )
            .order_by(Section.updated_at.desc())
        )
    ).all()
    # 블록마다 후보 디자인인 가장 최근 사본 하나 (제목 · 본문 사본은 건너뛴다)
    found: dict[str, str] = {}
    for source_id, layout in rows:
        key = str(source_id)
        if key not in found and layout in designs[key]["candidates"]:
            found[key] = layout
    return {k: v for k, v in found.items() if v != designs[k]["default"]}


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
    result, validation = await _compute(db, tenant_id, template, plan.manual_choices)
    choices, dropped = clean_choices(plan.manual_choices or {}, result)
    plan.changed = {
        "sections": _diff(old.get("sections", {}), versions["sections"]),
        "pages": _diff(old.get("pages", {}), versions["pages"]),
        "menu": old.get("menu", "") != versions["menu"],
        "template": old.get("template", "") != versions["template"],
        "design": plan.design_version != design_version,
        # 더는 고를 수 없게 된 선택 — 다시 골라 달라고 알린다 (T-362)
        "dropped": dropped,
    }
    # 직접 고른 배치는 남아 있는 블록 · 아직 고를 수 있는 것만 유지
    plan.manual_choices = choices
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


# ── 블록별 다른 디자인 · 위치 · 새 메뉴 고르기 (T-362) ────────────────────


def _rows(result: dict) -> dict[str, tuple[str, dict]]:
    """{블록 id: (페이지, 행)}"""
    return {
        str(row["id"]): (page["page_key"], row)
        for page in result.get("pages", [])
        for row in page.get("sections", [])
    }


def _movable(result: dict) -> dict[str, list[str]]:
    """페이지마다 위치를 바꿀 수 있는 블록 (지금 순서)"""
    out: dict[str, list[str]] = {}
    for page in result.get("pages", []):
        ids = [str(r["id"]) for r in page["sections"] if r["result"] in MOVABLE]
        if len(ids) > 1:
            out[page["page_key"]] = ids
    return out


def _new_pages(result: dict) -> set[str]:
    return {p["page_key"] for p in result.get("new_pages", [])}


def clean_choices(choices: dict, result: dict) -> tuple[dict, list[str]]:
    """다시 계산한 결과에 맞지 않는 선택은 뺀다 — (남은 선택, 뺀 블록 · 페이지)"""
    rows = _rows(result)
    movable = _movable(result)
    dropped: list[str] = []
    layouts: dict[str, str] = {}
    for section_id, layout in _manual_layouts(choices).items():
        design = rows.get(section_id, ("", {}))[1].get("design")
        if design and layout in design["candidates"]:
            layouts[section_id] = layout
        else:
            dropped.append(section_id)
    # AI 추천은 관리자가 고른 것이 아니다 — 맞지 않으면 조용히 뺀다
    picks = {
        section_id: pick
        for section_id, pick in ai_picks(choices).items()
        if (design := rows.get(section_id, ("", {}))[1].get("design"))
        and pick.get("layout") in design["candidates"]
        and section_id not in layouts
    }
    orders: dict[str, list[str]] = {}
    for page_key, ids in (choices.get(CHOICE_ORDERS) or {}).items():
        if sorted(ids) == sorted(movable.get(page_key, [])):
            orders[page_key] = list(ids)
        else:
            dropped.append(page_key)
    pages = _new_pages(result)
    added = [k for k in choices.get(CHOICE_ADD_PAGES) or [] if k in pages]
    dropped += [k for k in choices.get(CHOICE_ADD_PAGES) or [] if k not in pages]
    cleaned: dict[str, Any] = {}
    if layouts:
        cleaned[CHOICE_LAYOUTS] = layouts
    if orders:
        cleaned[CHOICE_ORDERS] = orders
    if added:
        cleaned[CHOICE_ADD_PAGES] = added
    if picks:
        cleaned[CHOICE_AI] = picks
    if keeps_style(choices):
        cleaned[CHOICE_KEEP_STYLE] = True
    return cleaned, dropped


def _bad(detail: str) -> HTTPException:
    return HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=detail)


def merge_choices(
    choices: dict,
    result: dict,
    layouts: dict[str, str | None] | None,
    orders: dict[str, list[str]] | None,
    add_pages: list[str] | None,
    keep_style: bool | None = None,
) -> dict:
    """요청한 선택을 검사해 합친다 — 고를 수 없는 것은 400"""
    rows = _rows(result)
    movable = _movable(result)
    merged_layouts = _manual_layouts(choices)
    picks = ai_picks(choices)
    for section_id, layout in (layouts or {}).items():
        design = rows.get(section_id, ("", {}))[1].get("design")
        if not design:
            raise _bad(ERR_BAD_LAYOUT)
        if layout is not None and layout not in design["candidates"]:
            raise _bad(ERR_BAD_LAYOUT)
        # 직접 고르면 AI 추천은 버리고 잠근다 (T-364)
        had_pick = picks.pop(section_id, None) is not None
        if had_pick:
            merged_layouts[section_id] = layout or design["default"]
        elif layout is None or layout == design["default"]:
            # 기본 배치로 복원
            merged_layouts.pop(section_id, None)
        elif layout in design["candidates"]:
            merged_layouts[section_id] = layout
        else:
            raise _bad(ERR_BAD_LAYOUT)
    merged_orders = dict(choices.get(CHOICE_ORDERS) or {})
    for page_key, ids in (orders or {}).items():
        now = movable.get(page_key)
        if not now or sorted(ids) != sorted(now) or len(ids) != len(set(ids)):
            raise _bad(ERR_BAD_ORDER)
        if list(ids) == now:
            # 기본 순서로 복원
            merged_orders.pop(page_key, None)
        else:
            merged_orders[page_key] = list(ids)
    added = list(choices.get(CHOICE_ADD_PAGES) or [])
    if add_pages is not None:
        if not set(add_pages) <= _new_pages(result):
            raise _bad(ERR_BAD_PAGE)
        added = sorted(set(add_pages))
    merged: dict[str, Any] = {}
    if merged_layouts:
        merged[CHOICE_LAYOUTS] = merged_layouts
    if merged_orders:
        merged[CHOICE_ORDERS] = merged_orders
    if added:
        merged[CHOICE_ADD_PAGES] = added
    if picks:
        merged[CHOICE_AI] = picks
    if keeps_style(choices) if keep_style is None else keep_style:
        merged[CHOICE_KEEP_STYLE] = True
    return merged


async def update_plan(
    db: AsyncSession,
    tenant_id: uuid.UUID,
    plan_id: uuid.UUID,
    version: int,
    layouts: dict[str, str | None] | None = None,
    orders: dict[str, list[str]] | None = None,
    add_pages: list[str] | None = None,
    keep_style: bool | None = None,
) -> TemplateTransitionPlan:
    """블록별 디자인 · 위치 · 새 메뉴를 고른다 — 다시 검증하고 전환안 버전을 올린다.

    검토 중이 아니면 409, 보낸 버전이 지금 버전과 다르면(그 사이 다시 계산) 409.
    직접 고른 디자인은 잠겨 AI 다시 추천(T-364)에서 빠진다.
    """
    plan = await get_plan(db, tenant_id, plan_id)
    if plan_status(plan) != PLAN_DRAFT:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT, detail=ERR_NOT_PREVIEWABLE
        )
    if version != plan.version:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT, detail=ERR_STALE_VERSION
        )
    choices = merge_choices(
        plan.manual_choices or {}, plan.result, layouts, orders, add_pages, keep_style
    )
    template = await _code_template(db, plan.template_id)
    result, validation = await _compute(db, tenant_id, template, choices)
    plan.manual_choices = choices
    plan.result = result
    plan.validation = validation
    # 내가 고른 것은 '다른 관리자가 바꾼 것'이 아니다
    plan.changed = {}
    plan.version += 1
    await db.commit()
    await db.refresh(plan)
    return plan


async def _apply_orders(
    db: AsyncSession, orders: dict[str, list[str]], converted: dict[uuid.UUID, list]
) -> None:
    """고른 순서대로 — 내 블록끼리 자리만 바꾼다 (예시 블록 자리는 그대로)"""
    for ids in orders.values():
        groups: list[list[uuid.UUID]] = []
        for raw in ids:
            source = uuid.UUID(raw)
            groups.append(list(converted.get(source) or [source]))
        flat = [i for group in groups for i in group]
        rows = {
            s.id: s
            for s in (
                await db.execute(select(Section).where(Section.id.in_(flat)))
            ).scalars()
        }
        slots = sorted(rows[i].display_order for i in flat if i in rows)
        for section_id, slot in zip([i for i in flat if i in rows], slots, strict=True):
            rows[section_id].display_order = slot
    await db.flush()


# ── 내 홈페이지로 미리보기 (T-361) ────────────────────────────────────────


def _preview_key(token: str) -> str:
    return f"transition-preview:{token}"


async def create_preview(
    db: AsyncSession, tenant_id: uuid.UUID, plan_id: uuid.UUID
) -> tuple[str, TemplateTransitionPlan]:
    """미리보기 주소용 토큰 (10분) — 그 사이 바뀐 게 있으면 전환안부터 다시 계산"""
    plan = await get_plan(db, tenant_id, plan_id)
    if plan_status(plan) != PLAN_DRAFT:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT, detail=ERR_NOT_PREVIEWABLE
        )
    token = secrets.token_urlsafe(24)
    redis = await get_redis()
    await redis.setex(
        _preview_key(token),
        PREVIEW_TTL_SECONDS,
        json.dumps({"tenant_id": str(tenant_id), "plan_id": str(plan.id)}),
    )
    return token, plan


def preview_link(slug: str, token: str, version: int) -> str:
    base = settings.client_base_url.rstrip("/")
    return f"{base}/{slug}/preview?plan={token}&v={version}"


def _without_pages(nodes: list[PublicMenuNode], keys: set[str]) -> list[PublicMenuNode]:
    out: list[PublicMenuNode] = []
    for node in nodes:
        if node.type == "page" and node.target in keys:
            continue
        out.append(
            node.model_copy(update={"children": _without_pages(node.children, keys)})
        )
    return out


def hide_new_pages(site: PublicSiteResponse, keys: set[str]) -> PublicSiteResponse:
    """새 템플릿 예시 페이지는 '추가 가능한 메뉴' — 고르기 전까지 비공개 (T-361)"""
    if not keys:
        return site
    pages: list[PublicPageResponse] = []
    for page in site.pages:
        if page.page_key in keys:
            page = page.model_copy(update={"is_public": False, "show_in_menu": False})
        pages.append(page)
    known = {p.page_key for p in pages}
    pages += [
        PublicPageResponse(
            page_key=key,
            title=key,
            origin="TEMPLATE",
            is_public=False,
            show_in_menu=False,
        )
        for key in sorted(keys - known)
    ]
    update: dict[str, Any] = {
        "pages": pages,
        "sections": [s for s in site.sections if s.page_key not in keys],
    }
    if site.site_settings is not None:
        menu = site.site_settings
        update["site_settings"] = menu.model_copy(
            update={
                "menu_tree": (
                    _without_pages(menu.menu_tree, keys)
                    if menu.menu_tree is not None
                    else None
                ),
                "menu_hidden": sorted(set(menu.menu_hidden) | keys),
            }
        )
    return site.model_copy(update=update)


async def preview_site(
    db: AsyncSession,
    tenant_id: uuid.UUID,
    token: str,
    build: Callable[[], Awaitable[PublicSiteResponse]],
) -> PublicSiteResponse | None:
    """전환안대로 바꾼 홈페이지 — 적용과 같은 함수로 바꿔 그리고 저장점째 되돌린다.

    토큰이 없거나 · 다른 사업체거나 · 전환안이 검토 중이 아니면 None.
    적용처럼 지금 초안을 그린다 — 적용하면 모든 페이지를 발행하기 때문 (T-275).
    """
    raw = await (await get_redis()).get(_preview_key(token))
    if not raw:
        return None
    payload = json.loads(raw)
    if payload.get("tenant_id") != str(tenant_id):
        return None
    # 공개 요청은 RLS 를 우회한 채 들어온다 — 전환 계산은 이 사업체 것만 보게
    await set_rls_context(db, tenant_id)
    plan = (
        await db.execute(
            select(TemplateTransitionPlan).where(
                TemplateTransitionPlan.id == uuid.UUID(payload["plan_id"]),
                TemplateTransitionPlan.tenant_id == tenant_id,
            )
        )
    ).scalar_one_or_none()
    if plan is None or plan_status(plan) != PLAN_DRAFT:
        return None
    template = await db.get(Template, plan.template_id)
    if template is None or template.renderer != "code":
        return None

    before = set(
        (
            await db.execute(
                select(Section.page_key)
                .where(Section.tenant_id == tenant_id, Section.deleted_at.is_(None))
                .distinct()
            )
        ).scalars()
    )
    savepoint = await db.begin_nested()
    try:
        choices = plan.manual_choices or {}
        switched = await template_service.switch_changes(
            db,
            tenant_id,
            template,
            _layouts(choices) or None,
            keep_style=keeps_style(choices),
        )
        await _apply_orders(
            db, choices.get(CHOICE_ORDERS) or {}, switched.kept.converted
        )
        created = set(switched.created_ids)
        new_pages = {
            key
            for section_id, key in (
                await db.execute(
                    select(Section.id, Section.page_key).where(
                        Section.tenant_id == tenant_id, Section.deleted_at.is_(None)
                    )
                )
            ).all()
            if section_id in created
        } - before
        # 저장점을 되돌리면 ORM 객체가 만료된다 — 값으로 떼어 둔다
        site = PublicSiteResponse.model_validate((await build()).model_dump())
    finally:
        await savepoint.rollback()
    # 추가하기로 고른 예시 페이지만 보인다 (T-362)
    return hide_new_pages(site, new_pages - set(choices.get(CHOICE_ADD_PAGES) or []))


# ── 적용 (T-363, 전환 기획서 6.3) ───────────────────────────────────────────

ERR_APPLIED = (
    "이미 적용한 전환안이에요. 다른 디자인으로 바꾸려면 전환안을 새로 만들어 주세요."
)
ERR_BLOCKING = "새 템플릿에서 그대로 보여 줄 수 없는 블록이 있어 적용할 수 없어요."


def _conflict(message: str, details: list[dict] | None = None) -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_409_CONFLICT,
        detail={"code": "CONFLICT", "message": message, "details": details or []},
    )


async def _place_new_pages(
    db: AsyncSession, tenant_id: uuid.UUID, keys: set[str], hidden: set[str]
) -> None:
    """새 예시 페이지 행을 만든다 — 고르지 않은 것(hidden)은 비공개 · 메뉴 밖
    (나중에 페이지 관리에서 켤 수 있다)"""
    if not keys:
        return
    from app.services import page as page_service

    rows = {
        row.page_key: row
        for row in (
            await db.execute(
                select(Page).where(Page.tenant_id == tenant_id, Page.page_key.in_(keys))
            )
        ).scalars()
    }
    wanted = await page_service.current_template_pages(db, tenant_id)
    for order, page in enumerate(wanted):
        if page["key"] not in keys:
            continue
        row = rows.get(page["key"])
        if row is None:
            row = Page(
                tenant_id=tenant_id,
                page_key=page["key"],
                title=page["title"][:30],
                origin=page_service.ORIGIN_TEMPLATE,
                parent_key=page.get("parent"),
                display_order=order,
                is_public=True,
                show_in_menu=True,
            )
            db.add(row)
        row.deleted_at = None
        if page["key"] in hidden:
            row.is_public = False
            row.show_in_menu = False
    await db.flush()


async def apply_plan(
    db: AsyncSession,
    tenant_id: uuid.UUID,
    plan_id: uuid.UUID,
    version: int,
    key: str,
    user_id: uuid.UUID | None,
) -> TemplateTransitionPlan:
    """검토한 전환안 그대로 적용한다 — 한 트랜잭션, 같은 키로 다시 보내면 앞 결과.

    - 검토 중이 아니거나 만료 · 다시 계산돼 버전이 다르면 409 (+ 바뀐 것)
    - 막는 블록 · 발행 안 한 수정 · 주소 충돌이면 409
    - 고른 디자인 · 순서 · 메뉴 그대로, 고르지 않은 예시 페이지는 비공개 · 메뉴 밖
    """
    plan = await _get(db, tenant_id, plan_id)
    if plan.status == PLAN_APPLIED:
        if plan.apply_key == key:
            return plan
        raise _conflict(ERR_APPLIED)
    plan = await get_plan(db, tenant_id, plan_id)
    if plan_status(plan) != PLAN_DRAFT:
        raise _conflict(ERR_NOT_PREVIEWABLE)
    if version != plan.version:
        raise _conflict(ERR_STALE_VERSION, [plan.changed or {}])
    if (plan.validation or {}).get("blocking"):
        raise _conflict(ERR_BLOCKING, (plan.validation or {}).get("blocked") or [])

    # 같은 전환안을 동시에 적용하지 않게 — 행을 잠그고 다시 본다
    plan = (
        await db.execute(
            select(TemplateTransitionPlan)
            .where(TemplateTransitionPlan.id == plan_id)
            .with_for_update()
            .execution_options(populate_existing=True)
        )
    ).scalar_one()
    if plan.status == PLAN_APPLIED:
        if plan.apply_key == key:
            return plan
        raise _conflict(ERR_APPLIED)

    template = await _code_template(db, plan.template_id)
    choices = plan.manual_choices or {}
    applied = await template_service.apply_changes(
        db,
        tenant_id,
        template,
        user_id,
        layouts=_layouts(choices) or None,
        keep_style=keeps_style(choices),
    )
    await _apply_orders(
        db, choices.get(CHOICE_ORDERS) or {}, applied.switched.kept.converted
    )
    new_pages = _new_pages(plan.result)
    hidden = new_pages - set(choices.get(CHOICE_ADD_PAGES) or [])
    await _place_new_pages(db, tenant_id, new_pages, hidden)
    plan.status = PLAN_APPLIED
    plan.apply_key = key
    plan.applied_at = datetime.now(UTC)
    plan.history_id = applied.history.id if applied.history is not None else None
    await db.commit()
    await db.refresh(plan)
    await template_service.publish_after_switch(
        tenant_id, applied.publish, user_id, skip=hidden
    )
    await template_service.purge_site_cache(db, tenant_id)
    return plan
