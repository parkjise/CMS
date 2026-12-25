"""떠 있는 요소 위치 (T-379, 스튜디오 기획 5장 · 7장) — 초안 저장 · 버리기 · 공개.

퀵메뉴 · 떠 있는 버튼은 site_settings.floating_*, 팝업은 popups.layout_*.
초안을 저장해도 공개 사이트는 그대로다 — [공개]를 눌러야 공개본으로 옮기고
사이트 캐시를 비운다. 스튜디오 미리보기(초안 사이트)는 초안을 그린다.
"""

from datetime import UTC, datetime
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from app.models.popup import Popup
from app.models.site import SiteSetting
from app.schemas.floating import (
    FloatingDraftUpdate,
    FloatingLayout,
    FloatingPopupView,
    FloatingView,
    PopupLayout,
)
from app.services import popup as popup_service
from app.services import site_cache
from app.services import site_settings as site_settings_service

MSG_POPUP_MISSING = "팝업 목록이 바뀌었어요. 새로고침한 뒤 다시 시도해 주세요."


class FloatingError(Exception):
    def __init__(self, status: int, message: str) -> None:
        super().__init__(message)
        self.status = status
        self.message = message


def _layout(value: dict | None) -> FloatingLayout | None:
    return FloatingLayout.model_validate(value) if value is not None else None


def _popup_layout(value: dict | None) -> PopupLayout | None:
    return PopupLayout.model_validate(value) if value is not None else None


def site_layout(setting: SiteSetting | None, draft: bool) -> FloatingLayout | None:
    """홈페이지가 그릴 퀵메뉴 · 버튼 위치 — 미리보기는 초안 우선, 없으면 템플릿 기본."""
    if setting is None:
        return None
    if draft and setting.floating_draft is not None:
        return _layout(setting.floating_draft)
    return _layout(setting.floating_layout)


def popup_layout(popup: Popup, draft: bool) -> PopupLayout | None:
    if draft and popup.layout_draft is not None:
        return _popup_layout(popup.layout_draft)
    return _popup_layout(popup.layout)


def _has_draft(setting: SiteSetting | None, popups: list[Popup]) -> bool:
    return (setting is not None and setting.floating_draft is not None) or any(
        p.layout_draft is not None for p in popups
    )


async def get_view(db: AsyncSession, tenant_id: UUID) -> FloatingView:
    setting = await site_settings_service.get_site_settings(db)
    popups = await popup_service.list_popups(db, tenant_id)
    return FloatingView(
        layout=site_layout(setting, draft=True) or FloatingLayout(),
        published=site_layout(setting, draft=False),
        has_draft=_has_draft(setting, popups),
        popups=[
            FloatingPopupView(
                id=p.id,
                title=p.title,
                layout=popup_layout(p, draft=True) or PopupLayout(),
                published=_popup_layout(p.layout),
                has_draft=p.layout_draft is not None,
            )
            for p in popups
        ],
    )


async def save_draft(
    db: AsyncSession, tenant_id: UUID, body: FloatingDraftUpdate
) -> FloatingView:
    """스튜디오에서 옮긴 값을 초안으로 — 공개 사이트 · 캐시는 그대로."""
    popups = {p.id: p for p in await popup_service.list_popups(db, tenant_id)}
    if any(pid not in popups for pid in body.popups):
        raise FloatingError(404, MSG_POPUP_MISSING)
    setting = await site_settings_service.get_site_settings(db)
    if setting is None:
        setting = SiteSetting(tenant_id=tenant_id)
        db.add(setting)
    setting.floating_draft = body.layout.model_dump()
    setting.updated_at = datetime.now(UTC)
    for pid, layout in body.popups.items():
        popups[pid].layout_draft = layout.model_dump()
    await db.commit()
    db.expire_all()
    return await get_view(db, tenant_id)


async def discard_draft(db: AsyncSession, tenant_id: UUID) -> FloatingView:
    """초안 버리기 — 공개본으로 돌아간다."""
    setting = await site_settings_service.get_site_settings(db)
    if setting is not None:
        setting.floating_draft = None
    for popup in await popup_service.list_popups(db, tenant_id):
        popup.layout_draft = None
    await db.commit()
    db.expire_all()
    return await get_view(db, tenant_id)


async def publish(db: AsyncSession, tenant_id: UUID) -> bool:
    """초안을 공개본으로 — 공개본이 실제로 바뀌면 True, 사이트 캐시를 비운다."""
    changed = False
    setting = await site_settings_service.get_site_settings(db)
    if setting is not None and setting.floating_draft is not None:
        changed |= setting.floating_draft != setting.floating_layout
        setting.floating_layout = setting.floating_draft
        setting.floating_draft = None
    for popup in await popup_service.list_popups(db, tenant_id):
        if popup.layout_draft is None:
            continue
        changed |= popup.layout_draft != popup.layout
        popup.layout = popup.layout_draft
        popup.layout_draft = None
    await db.commit()
    if changed:
        await site_cache.purge_site(db, tenant_id)
    return changed
