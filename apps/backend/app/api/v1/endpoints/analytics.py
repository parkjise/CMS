from datetime import timedelta
from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from fastapi.responses import Response
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.client_info import client_ip
from app.core.deps import (
    get_current_user,
    get_db,
    get_db_with_rls,
    get_tenant_id,
    require_feature,
)
from app.models.tenant import Tenant
from app.models.user import User
from app.schemas.common import ApiResponse
from app.schemas.content_metrics import ContentEvents, MetricDay
from app.services import analytics as analytics_service
from app.services import board as board_service
from app.services import content_metrics

router = APIRouter(prefix="/analytics", tags=["analytics"])
public_router = APIRouter(prefix="/analytics", tags=["public"])

# 1×1 투명 GIF
_1PX_GIF = bytes(
    [
        0x47,
        0x49,
        0x46,
        0x38,
        0x39,
        0x61,
        0x01,
        0x00,
        0x01,
        0x00,
        0x80,
        0x00,
        0x00,
        0xFF,
        0xFF,
        0xFF,
        0x00,
        0x00,
        0x00,
        0x21,
        0xF9,
        0x04,
        0x00,
        0x00,
        0x00,
        0x00,
        0x00,
        0x2C,
        0x00,
        0x00,
        0x00,
        0x00,
        0x01,
        0x00,
        0x01,
        0x00,
        0x00,
        0x02,
        0x02,
        0x44,
        0x01,
        0x00,
        0x3B,
    ]
)


@public_router.post("/pageview")
async def record_pageview(
    request: Request,
    tenant_id: str,
    db: AsyncSession = Depends(get_db),
):
    """1px 비콘 방식 페이지뷰 수집. tenant_id 쿼리 파라미터 필수."""
    ip = client_ip(request) or "unknown"
    ua = request.headers.get("User-Agent", "")
    referrer = request.headers.get("Referer", "")

    try:
        await analytics_service.record_pageview(tenant_id, ip, ua, referrer)
    except Exception:
        pass  # 수집 실패가 서비스를 막아서는 안 됨

    return Response(
        content=_1PX_GIF,
        media_type="image/gif",
        headers={"Cache-Control": "no-cache, no-store"},
    )


@router.get(
    "/summary",
    response_model=ApiResponse[dict],
    dependencies=[Depends(require_feature("NAVER_ANALYTICS"))],
)
async def get_summary(
    db: AsyncSession = Depends(get_db_with_rls),
    current_user: User = Depends(get_current_user),
    tenant_id: UUID = Depends(get_tenant_id),
):
    result = await analytics_service.get_summary(db, tenant_id)
    return ApiResponse.ok(result)


@router.get(
    "/timeseries",
    response_model=ApiResponse[dict],
    dependencies=[Depends(require_feature("NAVER_ANALYTICS"))],
)
async def get_timeseries(
    days: int = Query(default=7, ge=1, le=365),
    db: AsyncSession = Depends(get_db_with_rls),
    current_user: User = Depends(get_current_user),
    tenant_id: UUID = Depends(get_tenant_id),
):
    """방문자 추이 + 모바일 비율 + 상위 유입 경로 (플랜별 최대 일수로 제한)."""
    tenant = await db.get(Tenant, tenant_id)
    plan_type = tenant.plan_type if tenant else "BASIC"
    result = await analytics_service.get_timeseries(db, tenant_id, plan_type, days)
    return ApiResponse.ok(result)


# ── 콘텐츠 성과 (T-290, CM-09 ①) ─────────────────────────────────────────


@public_router.post(
    "/site/{tenant_slug}/events", status_code=status.HTTP_204_NO_CONTENT
)
async def record_events(
    tenant_slug: str,
    body: ContentEvents,
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    """페이지 · 콘텐츠 조회, CTA · 콘텐츠 클릭, 문의 전환 (홈페이지 sendBeacon).

    숫자만 센다 — IP · 브라우저 정보는 저장하지 않고, 추적 거부(DNT · Sec-GPC) ·
    로봇은 세지 않는다. 수집 실패가 홈페이지를 막지 않게 늘 204.
    """
    try:
        tenant = await board_service.open_public_tenant(db, tenant_slug)
        if tenant is not None:
            await content_metrics.record(
                db,
                tenant.id,
                [e.model_dump() for e in body.events],
                ip=client_ip(request) or "unknown",
                user_agent=request.headers.get("User-Agent", ""),
                headers={k.lower(): v for k, v in request.headers.items()},
                referrer=body.referrer,
            )
    except Exception:  # noqa: BLE001 - 수집 실패가 홈페이지를 막지 않게
        pass
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/content-metrics/daily", response_model=ApiResponse[list[MetricDay]])
async def content_metrics_daily(
    days: int = Query(default=30, ge=1, le=365),
    target_kind: Literal["page", "content_item"] | None = None,
    target_key: str | None = Query(default=None, max_length=200),
    db: AsyncSession = Depends(get_db_with_rls),
    tenant_id: UUID = Depends(get_tenant_id),
):
    """일별 조회 · 방문자 · 클릭 · 전환 합계 (대상을 고르면 그 대상만)."""
    if target_key and not target_kind:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={
                "code": "VALIDATION_ERROR",
                "message": "대상 종류를 함께 골라 주세요.",
                "field": "target_kind",
            },
        )
    end = content_metrics._today()
    rows = await content_metrics.daily(
        db,
        tenant_id,
        end - timedelta(days=days - 1),
        end,
        target_kind=target_kind,
        target_key=target_key,
    )
    return ApiResponse.ok([MetricDay.model_validate(r) for r in rows])


# ── 콘텐츠 성과 화면 (T-291, CM-09 ②) ────────────────────────────────────


async def _capped_days(db: AsyncSession, tenant_id: UUID, days: int) -> int:
    """요금제별 최대 일수 (BASIC 7일 · STANDARD 이상 90일)."""
    tenant = await db.get(Tenant, tenant_id)
    plan_type = tenant.plan_type if tenant else "BASIC"
    return min(days, analytics_service.max_days_for_plan(plan_type))


@router.get("/content-metrics/overview", response_model=ApiResponse[dict])
async def content_metrics_overview(
    days: int = Query(default=30, ge=1, le=365),
    db: AsyncSession = Depends(get_db_with_rls),
    tenant_id: UUID = Depends(get_tenant_id),
):
    """기간 성과 · 앞 기간 비교 · 일별 · 인기 TOP 5 · 유입 · 검색 노출(예시 데이터).

    기간은 요금제 최대 일수로 줄인다(`range.days`, `max_days`).
    """
    capped = await _capped_days(db, tenant_id, days)
    data = await content_metrics.overview(db, tenant_id, capped)
    tenant = await db.get(Tenant, tenant_id)
    data["max_days"] = analytics_service.max_days_for_plan(
        tenant.plan_type if tenant else "BASIC"
    )
    return ApiResponse.ok(data)


@router.post(
    "/content-metrics/suggestions",
    response_model=ApiResponse[dict],
    dependencies=[Depends(require_feature("AI_SITE_ASSIST"))],
)
async def content_metrics_suggestions(
    days: int = Query(default=30, ge=1, le=365),
    db: AsyncSession = Depends(get_db_with_rls),
    tenant_id: UUID = Depends(get_tenant_id),
    user: User = Depends(get_current_user),
):
    """AI 개선 제안 — 성과 숫자만 보낸다. 모은 것이 없으면 400, 장애면 502."""
    capped = await _capped_days(db, tenant_id, days)
    return ApiResponse.ok(
        await content_metrics.suggestions(db, tenant_id, user.id, capped)
    )
