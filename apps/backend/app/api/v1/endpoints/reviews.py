"""발행 · 승인 (T-287, 계획서 V3-23 · 원본 CM-07 ②).

검토 요청 · 의견 · 승인 · 반려 · 발행 · 취소.
"""

from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import get_current_user, get_db_with_rls, get_tenant_id
from app.models.user import User
from app.schemas.common import ApiResponse
from app.schemas.review import (
    ReviewComment,
    ReviewCreate,
    ReviewDecision,
    ReviewDetail,
    ReviewList,
)
from app.services import review as review_service

router = APIRouter(prefix="/reviews", tags=["reviews"])


@router.get("", response_model=ApiResponse[ReviewList])
async def list_reviews(
    state: Literal["open", "pending", "approved", "rejected", "published", "cancelled"]
    | None = None,
    target_kind: Literal["content_item", "page"] | None = None,
    target_key: str | None = Query(default=None, max_length=200),
    db: AsyncSession = Depends(get_db_with_rls),
    tenant_id: UUID = Depends(get_tenant_id),
):
    """목록(최근 바뀐 순) · 상태별 수 — 대상으로 좁히면 그 콘텐츠 · 페이지의 요청."""
    found = await review_service.list_requests(
        db, tenant_id, state=state, target_kind=target_kind, target_key=target_key
    )
    return ApiResponse.ok(ReviewList.model_validate(found))


@router.post(
    "",
    response_model=ApiResponse[ReviewDetail],
    status_code=status.HTTP_201_CREATED,
)
async def create_review(
    body: ReviewCreate,
    db: AsyncSession = Depends(get_db_with_rls),
    tenant_id: UUID = Depends(get_tenant_id),
    user: User = Depends(get_current_user),
):
    """검토 요청 — 공개본과 바뀐 것이 없으면 409, 이미 열린 요청이 있으면 409."""
    found = await review_service.create(
        db, user, tenant_id, body.target_kind, body.target_key, body.memo
    )
    return ApiResponse.ok(ReviewDetail.model_validate(found))


@router.get("/{request_id}", response_model=ApiResponse[ReviewDetail])
async def get_review(
    request_id: UUID,
    db: AsyncSession = Depends(get_db_with_rls),
    tenant_id: UUID = Depends(get_tenant_id),
    user: User = Depends(get_current_user),
):
    """요청 · 이력 · 공개본 → 새 초안 변경 비교 · 내가 할 수 있는 일."""
    found = await review_service.detail(db, user, tenant_id, request_id)
    return ApiResponse.ok(ReviewDetail.model_validate(found))


@router.post("/{request_id}/comments", response_model=ApiResponse[ReviewDetail])
async def comment_review(
    request_id: UUID,
    body: ReviewComment,
    db: AsyncSession = Depends(get_db_with_rls),
    tenant_id: UUID = Depends(get_tenant_id),
    user: User = Depends(get_current_user),
):
    found = await review_service.comment(db, user, tenant_id, request_id, body.body)
    return ApiResponse.ok(ReviewDetail.model_validate(found))


@router.post("/{request_id}/approve", response_model=ApiResponse[ReviewDetail])
async def approve_review(
    request_id: UUID,
    body: ReviewDecision,
    db: AsyncSession = Depends(get_db_with_rls),
    tenant_id: UUID = Depends(get_tenant_id),
    user: User = Depends(get_current_user),
):
    """승인 — 검토자 · 발행자 · 관리자(자기 요청은 관리자만). publish 면 이어서 발행."""
    found = await review_service.approve(
        db, user, tenant_id, request_id, body.comment, body.publish
    )
    return ApiResponse.ok(ReviewDetail.model_validate(found))


@router.post("/{request_id}/reject", response_model=ApiResponse[ReviewDetail])
async def reject_review(
    request_id: UUID,
    body: ReviewDecision,
    db: AsyncSession = Depends(get_db_with_rls),
    tenant_id: UUID = Depends(get_tenant_id),
    user: User = Depends(get_current_user),
):
    """반려 — 사유 필수. 초안은 그대로 남아 고쳐서 다시 요청한다."""
    found = await review_service.reject(db, user, tenant_id, request_id, body.comment)
    return ApiResponse.ok(ReviewDetail.model_validate(found))


@router.post("/{request_id}/publish", response_model=ApiResponse[ReviewDetail])
async def publish_review(
    request_id: UUID,
    db: AsyncSession = Depends(get_db_with_rls),
    tenant_id: UUID = Depends(get_tenant_id),
    user: User = Depends(get_current_user),
):
    """승인된 요청 발행 — 발행 권한(승인 흐름이면 발행자 · 관리자)."""
    found = await review_service.publish_request(db, user, tenant_id, request_id)
    return ApiResponse.ok(ReviewDetail.model_validate(found))


@router.post("/{request_id}/cancel", response_model=ApiResponse[ReviewDetail])
async def cancel_review(
    request_id: UUID,
    db: AsyncSession = Depends(get_db_with_rls),
    tenant_id: UUID = Depends(get_tenant_id),
    user: User = Depends(get_current_user),
):
    found = await review_service.cancel(db, user, tenant_id, request_id)
    return ApiResponse.ok(ReviewDetail.model_validate(found))
