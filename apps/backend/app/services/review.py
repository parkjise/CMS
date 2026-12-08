"""검토 요청 · 승인 · 반려 · 의견 · 이력 (T-287, 계획서 V3-23 · 원본 CM-07 ②).

상태: pending(검토 대기) → approved(승인, 발행 기다림) → published(발행)
                    ↘ rejected(반려 — 작성자가 고쳐 다시 요청) · cancelled(요청 취소)

- 대상: 콘텐츠(새 초안 — 공개본은 그대로, T-287) · 페이지(초안 — 발행본은 그대로, T-275)
- 요청: 콘텐츠 · 페이지를 쓸 수 있는 사람. 바뀐 것이 없거나 열린 요청이 있으면 409
- 승인 · 반려: 검토자 · 발행자 · 관리자(자기 요청은 관리자만), 승인하고 발행은 발행 권한
- 발행: 승인된 요청을 발행 권한이 있는 사람이 (페이지는 발행 전 검사를 그대로 거친다)
- 이력: 요청 · 의견 · 승인 · 반려 · 발행 · 취소 — 누가 · 언제 · 무엇을
"""

from datetime import UTC, datetime
from uuid import UUID

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core import roles
from app.models.content import (
    STATUS_DRAFT,
    ContentItem,
    ReviewEvent,
    ReviewRequest,
)
from app.models.page import Page
from app.models.user import User
from app.services import content_history, content_version, page_version, team
from app.services import content_item as item_service
from app.services import page as page_service

KIND_CONTENT = "content_item"
KIND_PAGE = "page"
PENDING = "pending"
APPROVED = "approved"
REJECTED = "rejected"
PUBLISHED = "published"
CANCELLED = "cancelled"
OPEN = (PENDING, APPROVED)
STATUS_LABELS = {
    PENDING: "검토 대기",
    APPROVED: "승인 · 발행 대기",
    REJECTED: "반려",
    PUBLISHED: "발행",
    CANCELLED: "취소",
}

MSG_KIND = "검토할 대상을 다시 골라 주세요."
MSG_NOT_FOUND = "검토 요청을 찾을 수 없습니다."
MSG_TARGET_MISSING = "검토할 콘텐츠 · 페이지를 찾을 수 없습니다."
MSG_NO_CHANGES = "공개본과 바뀐 곳이 없어 검토할 새 초안이 없어요."
MSG_ALREADY_OPEN = "이미 검토 중인 요청이 있어요."
MSG_CANNOT_REVIEW = "검토는 검토자 · 발행자 · 관리자만 할 수 있어요."
MSG_OWN = "직접 요청한 것은 다른 사람이 검토해요."
MSG_STATE = "지금 상태에서는 할 수 없어요. 화면을 새로 고쳐 주세요."
MSG_REASON = "반려 사유를 적어 주세요."
MSG_COMMENT = "의견을 적어 주세요."
MSG_CANCEL = "요청한 사람 · 관리자만 취소할 수 있어요."
COMMENT_MAX = 2000


def _err(code: int, message: str, field: str | None = None) -> HTTPException:
    detail: dict = {
        "code": {400: "VALIDATION_ERROR", 403: "FORBIDDEN", 404: "NOT_FOUND"}.get(
            code, "CONFLICT"
        ),
        "message": message,
    }
    if field:
        detail["field"] = field
    return HTTPException(status_code=code, detail=detail)


def _now() -> datetime:
    return datetime.now(UTC)


# ── 대상 ──────────────────────────────────────────────────────────────────


async def _content(db: AsyncSession, tenant_id: UUID, key: str) -> ContentItem:
    try:
        item_id = UUID(key)
    except ValueError as exc:
        raise _err(404, MSG_TARGET_MISSING) from exc
    item = (
        await db.execute(
            select(ContentItem).where(
                ContentItem.tenant_id == tenant_id,
                ContentItem.id == item_id,
                ContentItem.deleted_at.is_(None),
            )
        )
    ).scalar_one_or_none()
    if item is None:
        raise _err(404, MSG_TARGET_MISSING)
    return item


async def _page_label(db: AsyncSession, tenant_id: UUID, key: str) -> str:
    page = (
        await db.execute(
            select(Page).where(
                Page.tenant_id == tenant_id,
                Page.page_key == key,
                Page.deleted_at.is_(None),
            )
        )
    ).scalar_one_or_none()
    if page is not None:
        return page.title
    if key == page_service.HOME_PAGE:
        return page_service.HOME_TITLE
    raise _err(404, MSG_TARGET_MISSING)


async def _page_diff(db: AsyncSession, tenant_id: UUID, key: str) -> dict:
    before = (await page_version.published_layouts(db, tenant_id)).get(key, [])
    after = (await page_version.live_layouts(db, tenant_id)).get(key, [])
    return page_version.diff_layouts(before, after)


def _page_changed(diff: dict) -> bool:
    return bool(diff.get("sections"))


async def _target(
    db: AsyncSession, tenant_id: UUID, kind: str, key: str
) -> tuple[str, UUID | None, dict]:
    """(이름, 콘텐츠 버전, 공개본 → 초안 달라진 곳)."""
    if kind == KIND_CONTENT:
        item = await _content(db, tenant_id, key)
        diff = await content_history.draft_diff(db, item)
        changed = item.status == STATUS_DRAFT or content_version.has_draft(item)
        return (
            item.title,
            item.current_version_id,
            {
                "fields": diff if changed else [],
            },
        )
    if kind == KIND_PAGE:
        label = await _page_label(db, tenant_id, key)
        return label, None, {"layout": await _page_diff(db, tenant_id, key)}
    raise _err(400, MSG_KIND, "target_kind")


def _has_changes(kind: str, diff: dict) -> bool:
    if kind == KIND_CONTENT:
        return bool(diff.get("fields"))
    return _page_changed(diff.get("layout") or {})


# ── 이력 · 보기 ───────────────────────────────────────────────────────────


def _event(
    db: AsyncSession, req: ReviewRequest, action: str, user: User, body: str | None
) -> None:
    db.add(
        ReviewEvent(
            tenant_id=req.tenant_id,
            request_id=req.id,
            action=action,
            body=(body or "").strip()[:COMMENT_MAX] or None,
            author_id=user.id,
        )
    )


async def _emails(db: AsyncSession, ids: set[UUID | None]) -> dict[UUID, str]:
    wanted = [i for i in ids if i]
    if not wanted:
        return {}
    rows = await db.execute(select(User.id, User.email).where(User.id.in_(wanted)))
    return {i: e for i, e in rows.all()}


def _row(req: ReviewRequest, emails: dict[UUID, str]) -> dict:
    return {
        "id": req.id,
        "target_kind": req.target_kind,
        "target_key": req.target_key,
        "target_label": req.target_label,
        "status": req.status,
        "status_label": STATUS_LABELS.get(req.status, req.status),
        "memo": req.memo,
        "requested_by": emails.get(req.requested_by) if req.requested_by else None,
        "decided_by": emails.get(req.decided_by) if req.decided_by else None,
        "decided_at": req.decided_at,
        "created_at": req.created_at,
        "updated_at": req.updated_at,
    }


async def list_requests(
    db: AsyncSession,
    tenant_id: UUID,
    *,
    state: str | None = None,
    target_kind: str | None = None,
    target_key: str | None = None,
) -> dict:
    """목록 · 상태별 수 — state 'open' 은 대기 + 승인."""
    base = [ReviewRequest.tenant_id == tenant_id]
    if target_kind:
        base.append(ReviewRequest.target_kind == target_kind)
    if target_key:
        base.append(ReviewRequest.target_key == target_key)
    rows = list(
        (
            await db.execute(
                select(ReviewRequest)
                .where(*base)
                .order_by(ReviewRequest.updated_at.desc())
                .limit(200)
            )
        ).scalars()
    )
    counts = {key: 0 for key in STATUS_LABELS}
    for r in rows:
        counts[r.status] = counts.get(r.status, 0) + 1
    if state == "open":
        rows = [r for r in rows if r.status in OPEN]
    elif state:
        rows = [r for r in rows if r.status == state]
    emails = await _emails(
        db, {r.requested_by for r in rows} | {r.decided_by for r in rows}
    )
    return {"items": [_row(r, emails) for r in rows], "counts": counts}


async def _get(db: AsyncSession, tenant_id: UUID, request_id: UUID) -> ReviewRequest:
    req = (
        await db.execute(
            select(ReviewRequest).where(
                ReviewRequest.tenant_id == tenant_id, ReviewRequest.id == request_id
            )
        )
    ).scalar_one_or_none()
    if req is None:
        raise _err(404, MSG_NOT_FOUND)
    return req


async def detail(
    db: AsyncSession, user: User, tenant_id: UUID, request_id: UUID
) -> dict:
    """요청 · 이력 · 공개본 → 새 초안 달라진 곳 · 내가 할 수 있는 일."""
    req = await _get(db, tenant_id, request_id)
    events = list(
        (
            await db.execute(
                select(ReviewEvent)
                .where(ReviewEvent.request_id == req.id)
                .order_by(ReviewEvent.created_at)
            )
        ).scalars()
    )
    emails = await _emails(
        db,
        {req.requested_by, req.decided_by} | {e.author_id for e in events},
    )
    try:
        _, _, diff = await _target(db, tenant_id, req.target_kind, req.target_key)
    except HTTPException:
        diff = {}
    can_publish = await team.can_publish(db, user)
    reviewer = roles.can_review(user.role) and (
        req.requested_by != user.id or roles.is_admin(user.role)
    )
    return {
        **_row(req, emails),
        "events": [
            {
                "action": e.action,
                "body": e.body,
                "author": emails.get(e.author_id) if e.author_id else None,
                "created_at": e.created_at,
            }
            for e in events
        ],
        "diff": diff,
        "can_approve": reviewer and req.status == PENDING,
        "can_reject": reviewer and req.status in OPEN,
        "can_publish": can_publish and req.status in OPEN,
        "can_cancel": req.status in OPEN
        and (req.requested_by == user.id or roles.is_admin(user.role)),
    }


# ── 동작 ──────────────────────────────────────────────────────────────────


async def create(
    db: AsyncSession,
    user: User,
    tenant_id: UUID,
    kind: str,
    key: str,
    memo: str | None,
) -> dict:
    label, version_id, diff = await _target(db, tenant_id, kind, key)
    if not _has_changes(kind, diff):
        raise _err(409, MSG_NO_CHANGES)
    opened = (
        await db.execute(
            select(ReviewRequest.id).where(
                ReviewRequest.tenant_id == tenant_id,
                ReviewRequest.target_kind == kind,
                ReviewRequest.target_key == key,
                ReviewRequest.status.in_(OPEN),
            )
        )
    ).first()
    if opened is not None:
        raise _err(409, MSG_ALREADY_OPEN)
    req = ReviewRequest(
        tenant_id=tenant_id,
        target_kind=kind,
        target_key=key,
        target_label=label[:200],
        version_id=version_id,
        status=PENDING,
        memo=(memo or "").strip()[:500] or None,
        requested_by=user.id,
    )
    db.add(req)
    await db.flush()
    _event(db, req, "request", user, memo)
    await db.commit()
    return await detail(db, user, tenant_id, req.id)


async def comment(
    db: AsyncSession, user: User, tenant_id: UUID, request_id: UUID, body: str
) -> dict:
    req = await _get(db, tenant_id, request_id)
    if not body.strip():
        raise _err(400, MSG_COMMENT, "body")
    _event(db, req, "comment", user, body)
    req.updated_at = _now()
    await db.commit()
    return await detail(db, user, tenant_id, req.id)


def _ensure_reviewer(user: User, req: ReviewRequest) -> None:
    if not roles.can_review(user.role):
        raise _err(403, MSG_CANNOT_REVIEW)
    if req.requested_by == user.id and not roles.is_admin(user.role):
        raise _err(403, MSG_OWN)


async def _publish_target(
    db: AsyncSession, user: User, tenant_id: UUID, req: ReviewRequest
) -> None:
    await team.ensure_can_publish(db, user)
    if req.target_kind == KIND_CONTENT:
        await item_service.publish_draft(db, user, tenant_id, UUID(req.target_key))
        return
    await page_service.publish(
        db, tenant_id, [req.target_key], user.id, f"검토 승인 — {req.target_label}"
    )


def _decide(req: ReviewRequest, user: User, state: str) -> None:
    req.status = state
    req.decided_by = user.id
    req.decided_at = _now()
    req.updated_at = _now()


async def approve(
    db: AsyncSession,
    user: User,
    tenant_id: UUID,
    request_id: UUID,
    comment_text: str | None,
    publish: bool,
) -> dict:
    req = await _get(db, tenant_id, request_id)
    _ensure_reviewer(user, req)
    if req.status != PENDING:
        raise _err(409, MSG_STATE)
    if publish:
        await team.ensure_can_publish(db, user)
    _decide(req, user, APPROVED)
    _event(db, req, "approve", user, comment_text)
    await db.commit()
    if publish:
        return await publish_request(db, user, tenant_id, req.id)
    return await detail(db, user, tenant_id, req.id)


async def reject(
    db: AsyncSession, user: User, tenant_id: UUID, request_id: UUID, reason: str
) -> dict:
    req = await _get(db, tenant_id, request_id)
    _ensure_reviewer(user, req)
    if req.status not in OPEN:
        raise _err(409, MSG_STATE)
    if not reason.strip():
        raise _err(400, MSG_REASON, "comment")
    _decide(req, user, REJECTED)
    _event(db, req, "reject", user, reason)
    await db.commit()
    return await detail(db, user, tenant_id, req.id)


async def publish_request(
    db: AsyncSession, user: User, tenant_id: UUID, request_id: UUID
) -> dict:
    """승인된(또는 대기 중인 — 발행 권한이 있으면 승인과 함께) 요청을 발행."""
    req = await _get(db, tenant_id, request_id)
    if req.status not in OPEN:
        raise _err(409, MSG_STATE)
    await _publish_target(db, user, tenant_id, req)
    req = await _get(db, tenant_id, request_id)
    if req.decided_by is None:
        _decide(req, user, PUBLISHED)
    else:
        req.status = PUBLISHED
        req.updated_at = _now()
    _event(db, req, "publish", user, None)
    await db.commit()
    return await detail(db, user, tenant_id, req.id)


async def cancel(
    db: AsyncSession, user: User, tenant_id: UUID, request_id: UUID
) -> dict:
    req = await _get(db, tenant_id, request_id)
    if req.status not in OPEN:
        raise _err(409, MSG_STATE)
    if req.requested_by != user.id and not roles.is_admin(user.role):
        raise _err(403, MSG_CANCEL)
    req.status = CANCELLED
    req.updated_at = _now()
    _event(db, req, "cancel", user, None)
    await db.commit()
    return await detail(db, user, tenant_id, req.id)
