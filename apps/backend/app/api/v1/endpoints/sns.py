from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import get_current_user, get_db_with_rls, get_tenant_id
from app.models.user import User
from app.schemas.common import ApiResponse
from app.schemas.sns import (
    SnsLimitResponse,
    SnsSettingsResponse,
    SnsSettingsUpdate,
    TestUrlRequest,
    TestUrlResponse,
)
from app.services import sns as sns_service

router = APIRouter(prefix="/sns-settings", tags=["sns"])


@router.get("", response_model=ApiResponse[SnsSettingsResponse | None])
async def get_sns_settings(
    db: AsyncSession = Depends(get_db_with_rls),
    current_user: User = Depends(get_current_user),
):
    setting = await sns_service.get_sns_settings(db)
    return ApiResponse.ok(
        SnsSettingsResponse.model_validate(setting) if setting else None
    )


@router.get("/limit", response_model=ApiResponse[SnsLimitResponse])
async def get_channel_limit(
    db: AsyncSession = Depends(get_db_with_rls),
    current_user: User = Depends(get_current_user),
    tenant_id: UUID = Depends(get_tenant_id),
):
    """요금제별 등록 가능한 채널 수 (T-331)"""
    plan, limit = await sns_service.channel_limit(db, tenant_id)
    return ApiResponse.ok(SnsLimitResponse(plan=plan, channel_limit=limit))


@router.put("", response_model=ApiResponse[SnsSettingsResponse])
async def update_sns_settings(
    body: SnsSettingsUpdate,
    db: AsyncSession = Depends(get_db_with_rls),
    current_user: User = Depends(get_current_user),
    tenant_id: UUID = Depends(get_tenant_id),
):
    try:
        setting = await sns_service.update_sns_settings(db, tenant_id, body)
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))
    return ApiResponse.ok(SnsSettingsResponse.model_validate(setting))


@router.post("/test-url", response_model=ApiResponse[TestUrlResponse])
async def test_url(
    body: TestUrlRequest,
    current_user: User = Depends(get_current_user),
):
    is_valid = await sns_service.test_url_validity(body.url)
    return ApiResponse.ok(TestUrlResponse(url=body.url, is_valid=is_valid))
