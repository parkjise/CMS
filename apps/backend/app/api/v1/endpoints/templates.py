import uuid

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1.endpoints.transition_plans import plan_response
from app.core.deps import (
    get_current_user,
    get_db,
    get_db_with_rls,
    get_tenant_id,
    require_feature,
)
from app.models.user import User
from app.schemas.common import ApiResponse
from app.schemas.public_site import PublicSiteResponse
from app.schemas.template import (
    SampleBlock,
    SwitchDesignReset,
    TemplateApplyRequest,
    TemplateCssOverrideUpdate,
    TemplateListItem,
    TemplateListResponse,
    TemplateResponse,
    TemplateRollbackRequest,
    TemplateSwitchDetail,
    TemplateSwitchImpact,
    TenantTemplateOverrideResponse,
    TransitionPlanResponse,
)
from app.services import template as template_service
from app.services import template_impact, transition_metrics
from app.services import transition_plan as plan_service

router = APIRouter(prefix="/templates", tags=["templates"])


@router.get("", response_model=ApiResponse[TemplateListResponse])
async def list_templates(
    industry: str | None = Query(default=None),
    db: AsyncSession = Depends(get_db_with_rls),
    current_user: User = Depends(get_current_user),
    tenant_id: uuid.UUID = Depends(get_tenant_id),
):
    items, current_id = await template_service.list_templates(db, tenant_id, industry)
    override = await template_service.get_current_override(db, tenant_id)
    templates = [
        TemplateListItem(
            **TemplateResponse.model_validate(t).model_dump(),
            locked=locked,
        )
        for t, locked in items
    ]
    return ApiResponse.ok(
        TemplateListResponse(
            templates=templates,
            current_template_id=current_id,
            current_css_overrides={
                str(k): str(v) for k, v in ((override.css_overrides or {}).items())
            }
            if override
            else {},
        )
    )


@router.post(
    "/apply",
    response_model=ApiResponse[TenantTemplateOverrideResponse],
    dependencies=[Depends(require_feature("TEMPLATE_SELECT"))],
)
async def apply_template(
    body: TemplateApplyRequest,
    db: AsyncSession = Depends(get_db_with_rls),
    current_user: User = Depends(get_current_user),
    tenant_id: uuid.UUID = Depends(get_tenant_id),
):
    override, added, carried, resets = await template_service.apply_template(
        db,
        tenant_id,
        body.template_id,
        current_user.id,
        content_mode=body.content_mode,
        keep_style=body.keep_style,
    )
    response = TenantTemplateOverrideResponse.model_validate(override)
    response.added_section_count = added
    response.carried_count = carried
    response.sample_blocks = [
        SampleBlock.model_validate(b)
        for b in await template_service.remaining_samples(db, tenant_id)
    ]
    response.design_reset = [SwitchDesignReset.model_validate(r) for r in resets]
    return ApiResponse.ok(response)


@router.get(
    "/{template_id}/switch-impact",
    response_model=ApiResponse[TemplateSwitchImpact],
    dependencies=[Depends(require_feature("TEMPLATE_SELECT"))],
)
async def template_switch_impact(
    template_id: uuid.UUID,
    db: AsyncSession = Depends(get_db_with_rls),
    current_user: User = Depends(get_current_user),
    tenant_id: uuid.UUID = Depends(get_tenant_id),
):
    """바꾸기 전 확인 창 — 보관 · 되살림 · 처음 구성으로 시작하는 페이지 (T-307)"""
    impact = await template_service.switch_impact(db, tenant_id, template_id)
    return ApiResponse.ok(TemplateSwitchImpact.model_validate(impact))


@router.get(
    "/{template_id}/switch-detail",
    response_model=ApiResponse[TemplateSwitchDetail],
    dependencies=[Depends(require_feature("TEMPLATE_SELECT"))],
)
async def template_switch_detail(
    template_id: uuid.UUID,
    keep_style: bool = False,
    db: AsyncSession = Depends(get_db_with_rls),
    current_user: User = Depends(get_current_user),
    tenant_id: uuid.UUID = Depends(get_tenant_id),
):
    """바꾸기 전 확인 창 펼쳐 보기 — 페이지 · 블록 · 메뉴 · 페이지 설정 (T-354).

    keep_style: 내가 정한 디자인 유지를 골랐나 — 디자인 초기화 안내가 따른다 (T-374)
    """
    detail = await template_impact.switch_detail(
        db, tenant_id, template_id, keep_style=keep_style
    )
    return ApiResponse.ok(TemplateSwitchDetail.model_validate(detail))


@router.post(
    "/{template_id}/transition-plans",
    response_model=ApiResponse[TransitionPlanResponse],
    status_code=201,
    dependencies=[Depends(require_feature("TEMPLATE_SELECT"))],
)
async def create_transition_plan(
    template_id: uuid.UUID,
    db: AsyncSession = Depends(get_db_with_rls),
    current_user: User = Depends(get_current_user),
    tenant_id: uuid.UUID = Depends(get_tenant_id),
):
    """규칙으로 전환안을 만들어 저장 — 페이지별 결과 · 막힌 이유 · 미리보기 (T-360)"""
    plan = await plan_service.create_plan(db, tenant_id, template_id, current_user.id)
    # 출시 지표 — 전환 완료율의 분모 (T-365b)
    await transition_metrics.record_created(db, current_user, tenant_id, plan)
    return ApiResponse.ok(await plan_response(db, tenant_id, plan))


@router.post(
    "/rollback",
    response_model=ApiResponse[TenantTemplateOverrideResponse | None],
    dependencies=[Depends(require_feature("TEMPLATE_SELECT"))],
)
async def rollback_template(
    body: TemplateRollbackRequest | None = None,
    db: AsyncSession = Depends(get_db_with_rls),
    current_user: User = Depends(get_current_user),
    tenant_id: uuid.UUID = Depends(get_tenant_id),
):
    override = await template_service.rollback_template(db, tenant_id)
    # 출시 지표 — 되돌리기 사유 (T-365b, 고르지 않아도 된다)
    await transition_metrics.record_rollback(
        db,
        current_user,
        tenant_id,
        body.reason if body else None,
        body.note if body else None,
    )
    # 첫 적용을 되돌리면 템플릿 선택이 없어져 data 는 null (T-326)
    if override is None:
        return ApiResponse.ok(None)
    return ApiResponse.ok(TenantTemplateOverrideResponse.model_validate(override))


@router.post(
    "/reset",
    response_model=ApiResponse[TenantTemplateOverrideResponse],
    dependencies=[Depends(require_feature("TEMPLATE_SELECT"))],
)
async def reset_template(
    db: AsyncSession = Depends(get_db_with_rls),
    current_user: User = Depends(get_current_user),
    tenant_id: uuid.UUID = Depends(get_tenant_id),
):
    """초기화면으로 되돌리기 (T-329) — 지금 템플릿의 처음 상태로, 7일 안 롤백 가능"""
    override = await template_service.reset_template(db, tenant_id, current_user.id)
    return ApiResponse.ok(TenantTemplateOverrideResponse.model_validate(override))


@router.patch(
    "/customize",
    response_model=ApiResponse[TenantTemplateOverrideResponse],
    dependencies=[Depends(require_feature("TEMPLATE_SELECT"))],
)
async def customize_template(
    body: TemplateCssOverrideUpdate,
    db: AsyncSession = Depends(get_db_with_rls),
    current_user: User = Depends(get_current_user),
    tenant_id: uuid.UUID = Depends(get_tenant_id),
):
    override = await template_service.customize_template(
        db, tenant_id, body.css_overrides, current_user.id
    )
    return ApiResponse.ok(TenantTemplateOverrideResponse.model_validate(override))


# ── 공개 미리보기 (인증 불필요, /api/public 에 마운트) ──
public_router = APIRouter(tags=["public"])


@public_router.get(
    "/preview/{tenant_slug}", response_model=ApiResponse[PublicSiteResponse]
)
async def preview_template(
    tenant_slug: str,
    tpl: uuid.UUID = Query(..., description="미리볼 템플릿 ID"),
    db: AsyncSession = Depends(get_db),
):
    data = await template_service.build_preview(db, tenant_slug, tpl)
    return ApiResponse.ok(data)
