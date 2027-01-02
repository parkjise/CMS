"""페이지 전체 움직임 (T-415, 스튜디오 기획 16.5) — 초안 저장 · 버리기 · 발행.

값은 pages.motion(공개본) · motion_draft(초안). 그 페이지를 [발행]하면 초안이
공개본이 된다 (services/page.publish). 블록 스크롤 장면은 sections.style.scene 이라
섹션 초안 · 발행을 그대로 탄다.
"""

from datetime import UTC, datetime
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.page import Page
from app.schemas.page_motion import PageMotion, PageMotionUpdate, PageMotionView
from app.services import site_cache


def _clean(value: dict | None) -> dict:
    """저장된 값 → 검사한 값 (모양이 틀리면 움직임 없음)"""
    if not isinstance(value, dict):
        return {}
    try:
        return PageMotion.model_validate(value).stored()
    except ValueError:
        return {}


def shown(page: Page | None, draft: bool) -> dict:
    """홈페이지가 쓸 값 — 미리보기는 초안 우선"""
    if page is None:
        return {}
    if draft and page.motion_draft is not None:
        return _clean(page.motion_draft)
    return _clean(page.motion)


def has_draft(page: Page | None) -> bool:
    return page is not None and page.motion_draft is not None


def view(page: Page) -> PageMotionView:
    return PageMotionView(
        motion=shown(page, True),
        published=_clean(page.motion),
        has_draft=has_draft(page),
    )


async def save_draft(
    db: AsyncSession, page: Page, body: PageMotionUpdate, user_id: UUID | None
) -> PageMotionView:
    """공개본과 같아지면 초안을 지운다 (고친 것 없음)."""
    value = body.motion.stored()
    page.motion_draft = None if value == _clean(page.motion) else value
    page.updated_by = user_id
    page.updated_at = datetime.now(UTC)
    await db.commit()
    await site_cache.purge_site(db, page.tenant_id)
    return view(page)


async def discard_draft(db: AsyncSession, page: Page) -> PageMotionView:
    if page.motion_draft is not None:
        page.motion_draft = None
        await db.commit()
        await site_cache.purge_site(db, page.tenant_id)
    return view(page)


async def publish_drafts(
    db: AsyncSession, tenant_id: UUID, page_keys: list[str]
) -> list[str]:
    """그 페이지들의 초안을 공개본으로 — 바꾼 page_key 목록. commit 은 부른 쪽에서."""
    if not page_keys:
        return []
    rows = (
        await db.execute(
            select(Page).where(
                Page.tenant_id == tenant_id,
                Page.page_key.in_(page_keys),
                Page.deleted_at.is_(None),
                Page.motion_draft.is_not(None),
            )
        )
    ).scalars()
    done: list[str] = []
    for page in rows:
        page.motion = _clean(page.motion_draft) or None
        page.motion_draft = None
        done.append(page.page_key)
    return done


async def draft_keys(db: AsyncSession, tenant_id: UUID) -> set[str]:
    """움직임 초안이 있는 페이지 — 발행 상태 '바뀜' 에 더한다"""
    rows = await db.execute(
        select(Page.page_key).where(
            Page.tenant_id == tenant_id,
            Page.deleted_at.is_(None),
            Page.motion_draft.is_not(None),
        )
    )
    return set(rows.scalars().all())
