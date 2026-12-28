"""예약 발행 (T-288, 계획서 V3-24 · 원본 CM-07 ③).

- 예약: 발행 권한(승인 흐름이면 발행자 · 관리자)이 있는 사람이 콘텐츠 · 페이지를
  정한 시각에 발행하도록. 고른 시간대(기본 Asia/Seoul)의 시각을 UTC 로 저장한다
- 1분 뒤 ~ 1년 안, 공개본과 바뀐 것이 있을 때만, 대상마다 예약 하나
- 실행: Celery beat 가 1분마다 시각이 된 예약을 하나씩 — 예약한 사람의 권한을 그때
  다시 보고, 페이지는 발행 전 검사를 그대로 거친다. 실패하면 까닭을 남긴다
- 그 대상에 열린 검토 요청(T-287)이 있으면 발행으로 닫는다
"""

import logging
from datetime import UTC, datetime, timedelta
from uuid import UUID
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import AsyncSessionLocal, set_rls_context, set_super_admin_context
from app.models.content import ReviewRequest, ScheduledPublication
from app.models.user import User
from app.services import content_item as item_service
from app.services import page as page_service
from app.services import page_check, review, team

logger = logging.getLogger(__name__)

SCHEDULED = "scheduled"
DONE = "done"
FAILED = "failed"
CANCELLED = "cancelled"
STATUS_LABELS = {
    SCHEDULED: "예약",
    DONE: "발행됨",
    FAILED: "실패",
    CANCELLED: "취소",
}
DEFAULT_TIMEZONE = "Asia/Seoul"
# 화면에서 고르는 시간대 (그 밖의 IANA 이름도 받는다)
TIMEZONES = {
    "Asia/Seoul": "한국 (KST)",
    "Asia/Tokyo": "일본 (JST)",
    "Asia/Shanghai": "중국 (CST)",
    "UTC": "협정 세계시 (UTC)",
    "America/New_York": "미국 동부",
    "America/Los_Angeles": "미국 서부",
    "Europe/London": "영국",
}
MIN_AHEAD = timedelta(minutes=1)
MAX_AHEAD = timedelta(days=366)
RESULT_MAX = 500

MSG_TIMEZONE = "시간대를 다시 골라 주세요."
MSG_TOO_SOON = "예약 시각은 지금보다 1분 이상 뒤로 정해 주세요."
MSG_TOO_LATE = "예약은 1년 안으로 정해 주세요."
MSG_TAKEN = "이미 예약이 있어요. 예약을 취소한 뒤 다시 정해 주세요."
MSG_REVIEW_LEFT = "확인 필요 {n}곳이 남아 있어 예약할 수 없어요. 먼저 확인해 주세요."
MSG_NOT_FOUND = "예약을 찾을 수 없습니다."
MSG_STATE = "이미 실행했거나 취소한 예약이에요."
MSG_FORBIDDEN_LATER = "예약한 사람에게 이제 발행 권한이 없어요."
MSG_GONE = "예약한 사람의 계정이 없어요."


def _err(code: int, message: str, field: str | None = None) -> HTTPException:
    detail: dict = {
        "code": {400: "VALIDATION_ERROR", 404: "NOT_FOUND"}.get(code, "CONFLICT"),
        "message": message,
    }
    if field:
        detail["field"] = field
    return HTTPException(status_code=code, detail=detail)


def _now() -> datetime:
    return datetime.now(UTC)


def to_utc(local: datetime, timezone: str) -> datetime:
    """그 시간대의 날짜 · 시각(시간대 표시 없음) → UTC. 표시가 있으면 그대로 바꾼다."""
    try:
        zone = ZoneInfo(timezone)
    except (ZoneInfoNotFoundError, ValueError) as exc:
        raise _err(400, MSG_TIMEZONE, "timezone") from exc
    aware = local if local.tzinfo else local.replace(tzinfo=zone)
    return aware.astimezone(UTC)


def _row(s: ScheduledPublication, emails: dict[UUID, str]) -> dict:
    zone = ZoneInfo(s.timezone)
    return {
        "id": s.id,
        "target_kind": s.target_kind,
        "target_key": s.target_key,
        "target_label": s.target_label,
        "run_at": s.run_at,
        "run_at_local": s.run_at.astimezone(zone).strftime("%Y-%m-%d %H:%M"),
        "timezone": s.timezone,
        "timezone_label": TIMEZONES.get(s.timezone, s.timezone),
        "status": s.status,
        "status_label": STATUS_LABELS.get(s.status, s.status),
        "result": s.result,
        "created_by": emails.get(s.created_by) if s.created_by else None,
        "executed_at": s.executed_at,
        "created_at": s.created_at,
    }


async def _emails(db: AsyncSession, ids: set[UUID | None]) -> dict[UUID, str]:
    wanted = [i for i in ids if i]
    if not wanted:
        return {}
    rows = await db.execute(select(User.id, User.email).where(User.id.in_(wanted)))
    return {i: e for i, e in rows.all()}


async def list_schedules(
    db: AsyncSession,
    tenant_id: UUID,
    *,
    state: str | None = None,
    target_kind: str | None = None,
    target_key: str | None = None,
) -> dict:
    conditions = [ScheduledPublication.tenant_id == tenant_id]
    if target_kind:
        conditions.append(ScheduledPublication.target_kind == target_kind)
    if target_key:
        conditions.append(ScheduledPublication.target_key == target_key)
    rows = list(
        (
            await db.execute(
                select(ScheduledPublication)
                .where(*conditions)
                .order_by(ScheduledPublication.run_at.desc())
                .limit(200)
            )
        ).scalars()
    )
    counts = {key: 0 for key in STATUS_LABELS}
    for r in rows:
        counts[r.status] = counts.get(r.status, 0) + 1
    if state:
        rows = [r for r in rows if r.status == state]
    if state == SCHEDULED:
        rows.sort(key=lambda r: r.run_at)
    emails = await _emails(db, {r.created_by for r in rows})
    return {"items": [_row(r, emails) for r in rows], "counts": counts}


async def create(
    db: AsyncSession,
    user: User,
    tenant_id: UUID,
    kind: str,
    key: str,
    run_at_local: datetime,
    timezone: str,
) -> dict:
    """예약 — 발행 권한 · 시각 · 바뀐 것 · 중복을 확인한다."""
    await team.ensure_can_publish(db, user)
    run_at = to_utc(run_at_local, timezone or DEFAULT_TIMEZONE)
    now = _now()
    if run_at < now + MIN_AHEAD:
        raise _err(400, MSG_TOO_SOON, "run_at")
    if run_at > now + MAX_AHEAD:
        raise _err(400, MSG_TOO_LATE, "run_at")
    label, _, diff = await review._target(db, tenant_id, kind, key)
    if not review._has_changes(kind, diff):
        raise _err(409, review.MSG_NO_CHANGES)
    if kind == review.KIND_PAGE:
        # 확인 필요가 남은 페이지는 예약도 막는다 (T-396) — 그때 가서 실패하지 않게
        left = page_check.reviews_of(await page_check.check_pages(db, tenant_id, [key]))
        if left:
            raise _err(400, MSG_REVIEW_LEFT.format(n=len(left)))
    taken = (
        await db.execute(
            select(ScheduledPublication.id).where(
                ScheduledPublication.tenant_id == tenant_id,
                ScheduledPublication.target_kind == kind,
                ScheduledPublication.target_key == key,
                ScheduledPublication.status == SCHEDULED,
            )
        )
    ).first()
    if taken is not None:
        raise _err(409, MSG_TAKEN)
    row = ScheduledPublication(
        tenant_id=tenant_id,
        target_kind=kind,
        target_key=key,
        target_label=label[:200],
        run_at=run_at,
        timezone=timezone or DEFAULT_TIMEZONE,
        status=SCHEDULED,
        created_by=user.id,
    )
    db.add(row)
    await db.commit()
    await db.refresh(row)
    return _row(row, {user.id: user.email})


async def cancel(
    db: AsyncSession, user: User, tenant_id: UUID, schedule_id: UUID
) -> dict:
    await team.ensure_can_publish(db, user)
    row = (
        await db.execute(
            select(ScheduledPublication).where(
                ScheduledPublication.tenant_id == tenant_id,
                ScheduledPublication.id == schedule_id,
            )
        )
    ).scalar_one_or_none()
    if row is None:
        raise _err(404, MSG_NOT_FOUND)
    if row.status != SCHEDULED:
        raise _err(409, MSG_STATE)
    row.status = CANCELLED
    row.updated_at = _now()
    await db.commit()
    return _row(row, await _emails(db, {row.created_by}))


# ── 실행 (Celery beat) ────────────────────────────────────────────────────


async def due_ids(now: datetime | None = None) -> list[tuple[UUID, UUID]]:
    """시각이 된 예약 (사업체 id, 예약 id) — 오래된 것부터."""
    async with AsyncSessionLocal() as db:
        await set_super_admin_context(db)
        rows = await db.execute(
            select(ScheduledPublication.tenant_id, ScheduledPublication.id)
            .where(
                ScheduledPublication.status == SCHEDULED,
                ScheduledPublication.run_at <= (now or _now()),
            )
            .order_by(ScheduledPublication.run_at)
            .limit(100)
        )
        return [(t, i) for t, i in rows.all()]


async def _close_review(
    db: AsyncSession, row: ScheduledPublication, user: User
) -> None:
    req = (
        await db.execute(
            select(ReviewRequest).where(
                ReviewRequest.tenant_id == row.tenant_id,
                ReviewRequest.target_kind == row.target_kind,
                ReviewRequest.target_key == row.target_key,
                ReviewRequest.status.in_(review.OPEN),
            )
        )
    ).scalar_one_or_none()
    if req is None:
        return
    req.status = review.PUBLISHED
    req.updated_at = _now()
    if req.decided_by is None:
        req.decided_by = user.id
        req.decided_at = _now()
    review._event(db, req, "publish", user, "예약 발행")


async def run_one(tenant_id: UUID, schedule_id: UUID) -> str:
    """예약 하나 발행 → 상태 (done · failed · 건너뜀)."""
    async with AsyncSessionLocal() as db:
        await set_rls_context(db, tenant_id)
        row = (
            await db.execute(
                select(ScheduledPublication)
                .where(ScheduledPublication.id == schedule_id)
                .with_for_update(skip_locked=True)
            )
        ).scalar_one_or_none()
        if row is None or row.status != SCHEDULED:
            return "skipped"
        user = await db.get(User, row.created_by) if row.created_by else None
        result: str | None = None
        try:
            if user is None or user.deleted_at is not None:
                raise _err(409, MSG_GONE)
            if not await team.can_publish(db, user):
                raise _err(409, MSG_FORBIDDEN_LATER)
            if row.target_kind == review.KIND_CONTENT:
                await item_service.publish_draft(
                    db, user, tenant_id, UUID(row.target_key)
                )
            else:
                await page_service.publish(
                    db,
                    tenant_id,
                    [row.target_key],
                    user.id,
                    f"예약 발행 — {row.target_label}",
                )
            status = DONE
            await _close_review(db, row, user)
        except HTTPException as exc:
            await db.rollback()
            detail = exc.detail
            result = (
                detail.get("message") if isinstance(detail, dict) else str(detail)
            ) or "발행하지 못했어요."
            status = FAILED
        except Exception:  # noqa: BLE001 - 한 예약 실패가 다른 예약을 막지 않게
            await db.rollback()
            logger.exception("예약 발행 실패 schedule=%s", schedule_id)
            result, status = "발행 중 오류가 났어요. 다시 예약해 주세요.", FAILED
        row = await db.get(ScheduledPublication, schedule_id)
        assert row is not None
        row.status = status
        row.result = (result or "")[:RESULT_MAX] or None
        row.executed_at = _now()
        row.updated_at = _now()
        await db.commit()
        return status


async def run_due(now: datetime | None = None) -> dict[str, int]:
    """시각이 된 예약을 모두 — 사업체마다 따로 세션."""
    counts: dict[str, int] = {}
    for tenant_id, schedule_id in await due_ids(now):
        status = await run_one(tenant_id, schedule_id)
        counts[status] = counts.get(status, 0) + 1
    return counts
