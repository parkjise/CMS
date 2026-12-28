"""템플릿 전환안 읽기 (T-360) — 만들기는 POST /templates/{id}/transition-plans"""

import uuid

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import (
    get_current_user,
    get_db_with_rls,
    get_tenant_id,
    require_feature,
)
from app.models.template import TemplateTransitionPlan
from app.models.tenant import Tenant
from app.models.user import User
from app.schemas.common import ApiResponse
from app.schemas.template import (
    SampleBlock,
    SwitchDesignReset,
    TemplateSwitchDetail,
    TransitionPlanApply,
    TransitionPlanChanged,
    TransitionPlanResponse,
    TransitionPlanUpdate,
    TransitionPreviewResponse,
    TransitionRecommend,
    TransitionRecommendResponse,
)
from app.services import template as template_service
from app.services import transition_ai, transition_metrics
from app.services import transition_plan as plan_service

router = APIRouter(prefix="/transition-plans", tags=["templates"])


async def plan_response(
    db: AsyncSession, tenant_id: uuid.UUID, plan: TemplateTransitionPlan
) -> TransitionPlanResponse:
    return TransitionPlanResponse(
        id=plan.id,
        template_id=plan.template_id,
        from_template_id=plan.from_template_id,
        status=plan_service.plan_status(plan),
        version=plan.version,
        source_version=plan.source_version,
        design_version=plan.design_version,
        expires_at=plan.expires_at,
        created_at=plan.created_at,
        updated_at=plan.updated_at,
        preview_url=await plan_service.preview_url(db, tenant_id, plan),
        detail=TemplateSwitchDetail.model_validate(plan.result),
        manual_choices=plan.manual_choices or {},
        validation=plan.validation or {},
        changed=TransitionPlanChanged.model_validate(plan.changed or {}),
        applied_at=plan.applied_at,
        ai=await transition_ai.ai_info(db, tenant_id, plan),
    )


@router.get(
    "/{plan_id}",
    response_model=ApiResponse[TransitionPlanResponse],
    dependencies=[Depends(require_feature("TEMPLATE_SELECT"))],
)
async def get_transition_plan(
    plan_id: uuid.UUID,
    db: AsyncSession = Depends(get_db_with_rls),
    current_user: User = Depends(get_current_user),
    tenant_id: uuid.UUID = Depends(get_tenant_id),
):
    """전환안 — 그 사이 원본이 바뀌었으면 다시 계산하고 바뀐 것을 알려 준다"""
    plan = await plan_service.get_plan(db, tenant_id, plan_id)
    return ApiResponse.ok(await plan_response(db, tenant_id, plan))


@router.patch(
    "/{plan_id}",
    response_model=ApiResponse[TransitionPlanResponse],
    dependencies=[Depends(require_feature("TEMPLATE_SELECT"))],
)
async def update_transition_plan(
    plan_id: uuid.UUID,
    body: TransitionPlanUpdate,
    db: AsyncSession = Depends(get_db_with_rls),
    current_user: User = Depends(get_current_user),
    tenant_id: uuid.UUID = Depends(get_tenant_id),
):
    """블록별 디자인 · 위치 · 새 메뉴 고르기 — 다시 검증하고 버전을 올린다 (T-362)"""
    plan = await plan_service.update_plan(
        db,
        tenant_id,
        plan_id,
        body.version,
        layouts=body.layouts,
        orders=body.orders,
        add_pages=body.add_pages,
        keep_style=body.keep_style,
    )
    return ApiResponse.ok(await plan_response(db, tenant_id, plan))


@router.post(
    "/{plan_id}/apply",
    response_model=ApiResponse[TransitionPlanResponse],
    dependencies=[Depends(require_feature("TEMPLATE_SELECT"))],
)
async def apply_transition_plan(
    plan_id: uuid.UUID,
    body: TransitionPlanApply,
    db: AsyncSession = Depends(get_db_with_rls),
    current_user: User = Depends(get_current_user),
    tenant_id: uuid.UUID = Depends(get_tenant_id),
):
    """검토한 전환안 적용 — 버전이 다르면 409 + 바뀐 것, 같은 키면 앞 결과 (T-363)"""
    plan = await plan_service.apply_plan(
        db,
        tenant_id,
        plan_id,
        body.version,
        body.idempotency_key,
        current_user.id,
    )
    # 출시 지표 — 블록 · 직접 고름 · AI 추천 유지 · AI 토큰 (T-365b)
    await transition_metrics.record_applied(db, current_user, tenant_id, plan)
    response = await plan_response(db, tenant_id, plan)
    # 고칠 곳 안내 — 아직 예시 내용이 남은 블록 (T-372)
    response.sample_blocks = [
        SampleBlock.model_validate(b)
        for b in await template_service.remaining_samples(db, tenant_id)
    ]
    # 디자인이 바뀐 블록 — 적용한 전환안 계산 그대로 (T-374)
    response.design_reset = [
        SwitchDesignReset.model_validate(r)
        for r in (plan.result or {}).get("design_reset", [])
    ]
    return ApiResponse.ok(response)


@router.post(
    "/{plan_id}/preview",
    response_model=ApiResponse[TransitionPreviewResponse],
    dependencies=[Depends(require_feature("TEMPLATE_SELECT"))],
)
async def create_transition_preview(
    plan_id: uuid.UUID,
    db: AsyncSession = Depends(get_db_with_rls),
    current_user: User = Depends(get_current_user),
    tenant_id: uuid.UUID = Depends(get_tenant_id),
):
    """내 홈페이지로 미리보기 — 전환안대로 바꾼 홈페이지를 10분 여는 주소 (T-361)"""
    token, plan = await plan_service.create_preview(db, tenant_id, plan_id)
    tenant = await db.get(Tenant, tenant_id)
    return ApiResponse.ok(
        TransitionPreviewResponse(
            token=token,
            preview_url=plan_service.preview_link(
                tenant.slug if tenant else "", token, plan.version
            ),
            expires_in=plan_service.PREVIEW_TTL_SECONDS,
            version=plan.version,
        )
    )


@router.post(
    "/{plan_id}/recommendations",
    response_model=ApiResponse[TransitionRecommendResponse],
    dependencies=[Depends(require_feature("TEMPLATE_SELECT"))],
)
async def recommend_transition_layouts(
    plan_id: uuid.UUID,
    body: TransitionRecommend,
    db: AsyncSession = Depends(get_db_with_rls),
    current_user: User = Depends(get_current_user),
    tenant_id: uuid.UUID = Depends(get_tenant_id),
):
    """AI 배치 추천 (T-364) — 후보가 여럿인 블록만, 실패 · 한도 초과면 기본 배치"""
    plan, outcome = await transition_ai.recommend(
        db, tenant_id, current_user, plan_id, body.version
    )
    return ApiResponse.ok(
        TransitionRecommendResponse(
            outcome=outcome.outcome,
            message=transition_ai.MESSAGES[outcome.outcome],
            analyzed=outcome.analyzed,
            picked=outcome.picked,
            usage=outcome.usage,
            plan=await plan_response(db, tenant_id, plan),
        )
    )
