"""홈페이지 팝업 (T-299) — 관리자 목록 · 추가 · 수정 · 삭제(소프트) · 순서, 공개 목록.

바꿀 때마다 사이트 캐시를 비운다 — 홈페이지가 바로 새 팝업을 그린다.
"""

from datetime import UTC, datetime
from uuid import UUID

from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.popup import Popup
from app.schemas.popup import MAX_POPUPS, PopupCreate, PopupUpdate
from app.services import site_cache


class PopupError(Exception):
    def __init__(self, status: int, message: str) -> None:
        super().__init__(message)
        self.status = status
        self.message = message


def _alive(tenant_id: UUID):
    return (Popup.tenant_id == tenant_id) & Popup.deleted_at.is_(None)


async def list_popups(db: AsyncSession, tenant_id: UUID) -> list[Popup]:
    rows = await db.execute(
        select(Popup)
        .where(_alive(tenant_id))
        .order_by(Popup.display_order, Popup.created_at)
    )
    return list(rows.scalars().all())


async def _get(db: AsyncSession, tenant_id: UUID, popup_id: UUID) -> Popup:
    popup = (
        await db.execute(select(Popup).where(_alive(tenant_id), Popup.id == popup_id))
    ).scalar_one_or_none()
    if popup is None:
        raise PopupError(404, "팝업을 찾을 수 없습니다.")
    return popup


async def create_popup(db: AsyncSession, tenant_id: UUID, body: PopupCreate) -> Popup:
    count, last = (
        await db.execute(
            select(func.count(Popup.id), func.max(Popup.display_order)).where(
                _alive(tenant_id)
            )
        )
    ).one()
    if count >= MAX_POPUPS:
        raise PopupError(422, f"팝업은 {MAX_POPUPS}개까지 만들 수 있어요.")
    popup = Popup(
        tenant_id=tenant_id,
        display_order=(last + 1) if last is not None else 0,
        **body.model_dump(),
    )
    db.add(popup)
    await db.commit()
    await site_cache.purge_site(db, tenant_id)
    await db.refresh(popup)
    return popup


async def update_popup(
    db: AsyncSession, tenant_id: UUID, popup_id: UUID, body: PopupUpdate
) -> Popup:
    popup = await _get(db, tenant_id, popup_id)
    for key, value in body.model_dump().items():
        setattr(popup, key, value)
    await db.commit()
    await site_cache.purge_site(db, tenant_id)
    await db.refresh(popup)
    return popup


async def delete_popup(db: AsyncSession, tenant_id: UUID, popup_id: UUID) -> None:
    popup = await _get(db, tenant_id, popup_id)
    popup.deleted_at = datetime.now(UTC)
    await db.commit()
    await site_cache.purge_site(db, tenant_id)


async def reorder_popups(
    db: AsyncSession, tenant_id: UUID, ids: list[UUID]
) -> list[Popup]:
    popups = await list_popups(db, tenant_id)
    if sorted(map(str, ids)) != sorted(str(p.id) for p in popups):
        raise PopupError(
            400, "팝업 목록이 바뀌었어요. 새로고침한 뒤 다시 시도해 주세요."
        )
    by_id = {p.id: p for p in popups}
    for order, popup_id in enumerate(ids):
        by_id[popup_id].display_order = order
    await db.commit()
    await site_cache.purge_site(db, tenant_id)
    return await list_popups(db, tenant_id)


async def public_popups(db: AsyncSession, tenant_id: UUID) -> list[Popup]:
    """켜져 있고 아직 끝나지 않은 팝업 — 시작 전 팝업은 홈페이지가 시각으로 거른다."""
    rows = await db.execute(
        select(Popup)
        .where(
            _alive(tenant_id),
            Popup.is_active.is_(True),
            or_(Popup.ends_at.is_(None), Popup.ends_at > func.now()),
        )
        .order_by(Popup.display_order, Popup.created_at)
    )
    return list(rows.scalars().all())
