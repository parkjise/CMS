"""T-096 테넌트 결제 API. 쓰기 API는 Rate Limit(분당 5회, T-106)."""

from uuid import UUID

from fastapi import APIRouter, Depends, Query, Request
from slowapi import Limiter
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.client_info import rate_limit_key
from app.core.deps import get_current_user, get_db_with_rls, get_tenant_id
from app.models.user import User
from app.schemas.billing import (
    CancelSubscriptionRequest,
    ChangePlanRequest,
    PaymentHistoryItem,
    PaymentHistoryListResponse,
    RegisterCardRequest,
    StorageUsageResponse,
    SubscriptionResponse,
    TrialStatusResponse,
)
from app.schemas.common import ApiResponse
from app.services import image as image_service
from app.services import payment as svc

router = APIRouter(prefix="/billing", tags=["billing"])

# 결제 쓰기 API 전용 rate limiter (분당 5회). 테스트는 conftest에서 비활성화.
_limiter = Limiter(key_func=rate_limit_key)


@router.post("/register-card", response_model=ApiResponse[SubscriptionResponse])
@_limiter.limit("5/minute")
async def register_card(
    request: Request,
    body: RegisterCardRequest,
    db: AsyncSession = Depends(get_db_with_rls),
    current_user: User = Depends(get_current_user),
    tenant_id: UUID = Depends(get_tenant_id),
):
    sub = await svc.register_card(
        db,
        tenant_id,
        auth_key=body.auth_key,
        customer_key=body.customer_key,
        billing_email=body.billing_email,
        billing_name=body.billing_name,
    )
    return ApiResponse.ok(SubscriptionResponse.model_validate(sub))


@router.delete("/card", response_model=ApiResponse[SubscriptionResponse])
@_limiter.limit("5/minute")
async def delete_card(
    request: Request,
    db: AsyncSession = Depends(get_db_with_rls),
    current_user: User = Depends(get_current_user),
    tenant_id: UUID = Depends(get_tenant_id),
):
    """결제 수단 삭제 (T-207, AD-08) — 자동 결제 중이면 409."""
    sub = await svc.delete_card(db, tenant_id)
    return ApiResponse.ok(SubscriptionResponse.model_validate(sub))


@router.get("/subscription", response_model=ApiResponse[SubscriptionResponse | None])
async def get_subscription(
    db: AsyncSession = Depends(get_db_with_rls),
    current_user: User = Depends(get_current_user),
    tenant_id: UUID = Depends(get_tenant_id),
):
    # 구독이 없으면 오류(404)가 아니라 빈 값 — 화면마다 콘솔 오류가 쌓이던 것 (T-319b)
    sub = await svc.find_subscription(db, tenant_id)
    if sub is None:
        return ApiResponse.ok(None)
    return ApiResponse.ok(SubscriptionResponse.model_validate(sub))


@router.get("/storage", response_model=ApiResponse[StorageUsageResponse])
async def get_storage_usage(
    db: AsyncSession = Depends(get_db_with_rls),
    current_user: User = Depends(get_current_user),
    tenant_id: UUID = Depends(get_tenant_id),
):
    """이미지 저장 공간 사용량 · 요금제 한도 (T-037-C)"""
    usage = await image_service.get_storage_usage(db, tenant_id)
    return ApiResponse.ok(StorageUsageResponse(**usage))


@router.get("/trial-status", response_model=ApiResponse[TrialStatusResponse | None])
async def get_trial_status(
    db: AsyncSession = Depends(get_db_with_rls),
    current_user: User = Depends(get_current_user),
    tenant_id: UUID = Depends(get_tenant_id),
):
    from datetime import UTC, datetime

    sub = await svc.find_subscription(db, tenant_id)
    if sub is None:
        return ApiResponse.ok(None)
    is_trial = sub.status == "TRIAL"
    days_left = 0
    if is_trial and sub.trial_ends_at:
        days_left = max(0, (sub.trial_ends_at - datetime.now(UTC)).days)
    return ApiResponse.ok(
        TrialStatusResponse(
            is_trial=is_trial,
            status=sub.status,
            days_left=days_left,
            trial_ends_at=sub.trial_ends_at,
        )
    )


@router.get("/history", response_model=ApiResponse[PaymentHistoryListResponse])
async def get_history(
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    db: AsyncSession = Depends(get_db_with_rls),
    current_user: User = Depends(get_current_user),
    tenant_id: UUID = Depends(get_tenant_id),
):
    items, total = await svc.list_payments(db, tenant_id, page=page, limit=limit)
    return ApiResponse.ok(
        PaymentHistoryListResponse(
            items=[PaymentHistoryItem.model_validate(p) for p in items],
            total=total,
        )
    )


@router.post("/cancel", response_model=ApiResponse[SubscriptionResponse])
@_limiter.limit("5/minute")
async def cancel_subscription(
    request: Request,
    body: CancelSubscriptionRequest,
    db: AsyncSession = Depends(get_db_with_rls),
    current_user: User = Depends(get_current_user),
    tenant_id: UUID = Depends(get_tenant_id),
):
    sub = await svc.cancel_subscription(db, tenant_id, body.reason)
    return ApiResponse.ok(SubscriptionResponse.model_validate(sub))


@router.post("/change-plan", response_model=ApiResponse[SubscriptionResponse])
@_limiter.limit("5/minute")
async def change_plan(
    request: Request,
    body: ChangePlanRequest,
    db: AsyncSession = Depends(get_db_with_rls),
    current_user: User = Depends(get_current_user),
    tenant_id: UUID = Depends(get_tenant_id),
):
    sub = await svc.change_plan(
        db,
        tenant_id,
        body.to_plan,
        reason=body.reason,
        changed_by=current_user.id,
    )
    return ApiResponse.ok(SubscriptionResponse.model_validate(sub))
