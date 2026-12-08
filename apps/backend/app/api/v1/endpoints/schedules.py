"""예약 발행 (T-288, 계획서 V3-24 · 원본 CM-07 ③)."""

from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import get_current_user, get_db_with_rls, get_tenant_id
from app.models.user import User
from app.schemas.common import ApiResponse
from app.schemas.schedule import ScheduleCreate, ScheduleList, ScheduleRow
from app.services import schedule as schedule_service

router = APIRouter(prefix="/schedules", tags=["schedules"])


@router.get("", response_model=ApiResponse[ScheduleList])
async def list_schedules(
    state: Literal["scheduled", "done", "failed", "cancelled"] | None = None,
    target_kind: Literal["content_item", "page"] | None = None,
    target_key: str | None = Query(default=None, max_length=200),
    db: AsyncSession = Depends(get_db_with_rls),
    tenant_id: UUID = Depends(get_tenant_id),
):
    """예약 목록 · 상태별 수 · 고를 수 있는 시간대 — 예약은 가까운 시각부터."""
    found = await schedule_service.list_schedules(
        db, tenant_id, state=state, target_kind=target_kind, target_key=target_key
    )
    return ApiResponse.ok(
        ScheduleList.model_validate({**found, "timezones": schedule_service.TIMEZONES})
    )


@router.post(
    "", response_model=ApiResponse[ScheduleRow], status_code=status.HTTP_201_CREATED
)
async def create_schedule(
    body: ScheduleCreate,
    db: AsyncSession = Depends(get_db_with_rls),
    tenant_id: UUID = Depends(get_tenant_id),
    user: User = Depends(get_current_user),
):
    """예약 — 발행 권한(승인 흐름이면 발행자 · 관리자), 1분 뒤 ~ 1년 안,
    공개본과 바뀐 것이 있을 때만(409), 대상마다 하나(409)."""
    row = await schedule_service.create(
        db,
        user,
        tenant_id,
        body.target_kind,
        body.target_key,
        body.run_at,
        body.timezone,
    )
    return ApiResponse.ok(ScheduleRow.model_validate(row))


@router.post("/{schedule_id}/cancel", response_model=ApiResponse[ScheduleRow])
async def cancel_schedule(
    schedule_id: UUID,
    db: AsyncSession = Depends(get_db_with_rls),
    tenant_id: UUID = Depends(get_tenant_id),
    user: User = Depends(get_current_user),
):
    row = await schedule_service.cancel(db, user, tenant_id, schedule_id)
    return ApiResponse.ok(ScheduleRow.model_validate(row))
