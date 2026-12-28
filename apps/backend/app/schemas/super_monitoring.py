"""T-093 슈퍼 어드민 모니터링/수익 스키마."""

import uuid
from datetime import datetime

from pydantic import BaseModel


# ── 모니터링 ─────────────────────────────────────────────────────────────
class AiCostMonthly(BaseModel):
    month: str  # "2026-07"
    tokens: int
    cost_usd: float


class AiCost(BaseModel):
    monthly: list[AiCostMonthly]
    total_tokens: int
    estimated_cost_usd: float


class KakaoUsage(BaseModel):
    this_month_count: int
    estimated_cost_krw: int


class QueueStatus(BaseModel):
    pending: int
    workers: int


class ErrorStatus(BaseModel):
    sentry_configured: bool
    items: list[dict]


class MonitoringResponse(BaseModel):
    ai_cost: AiCost
    kakao: KakaoUsage
    queue: QueueStatus
    errors: ErrorStatus


# ── 수익 ─────────────────────────────────────────────────────────────────
class MrrTrendPoint(BaseModel):
    month: str
    mrr: int


class PlanDistributionItem(BaseModel):
    plan: str
    count: int


class ExpiringTenant(BaseModel):
    id: uuid.UUID
    slug: str
    name: str
    plan_type: str
    plan_expires_at: datetime | None
    days_left: int


class RevenueMovement(BaseModel):
    new: int
    churned: int
    upgraded: int
    downgraded: int


class RevenueResponse(BaseModel):
    mrr_trend: list[MrrTrendPoint]
    plan_distribution: list[PlanDistributionItem]
    expiring_tenants: list[ExpiringTenant]
    movement: RevenueMovement


# ── 템플릿 전환 출시 지표 (T-365b) ───────────────────────────────────────
class RollbackReasonCount(BaseModel):
    reason: str
    label: str
    count: int


class TransitionMetricsResponse(BaseModel):
    days: int
    plans_created: int
    applied: int
    completion_rate: float | None
    blocks: int
    manual_blocks: int
    manual_ratio: float | None
    ai_recommended: int
    ai_kept: int
    ai_keep_rate: float | None
    ai_tokens: int
    ai_cost_usd: float
    ai_cost_per_transition_usd: float | None
    rollbacks: int
    rollback_reasons: list[RollbackReasonCount]
    rollback_notes: list[str]
