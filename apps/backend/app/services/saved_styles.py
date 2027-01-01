"""저장한 스타일 (T-414, 스튜디오 기획 16.3) — 초안 저장 · 쓰는 곳 수 · 발행.

값은 site_settings.saved_styles(공개본) · saved_styles_draft(초안). 발행 · 버리기는
떠 있는 요소 초안과 한 번에 한다 (services/floating.publish · discard_draft — 스튜디오
[발행] 하나로 사이트 전체 값이 같이 나간다).
"""

from datetime import UTC, datetime
from typing import Any
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.section import Section
from app.models.site import SiteSetting
from app.schemas.saved_styles import (
    COLOR_IDS,
    TEXT_IDS,
    SavedStyles,
    SavedStylesUpdate,
    SavedStylesView,
)
from app.services import site_settings as site_settings_service


def _styles(value: dict | None) -> SavedStyles | None:
    return SavedStyles.model_validate(value) if value is not None else None


def site_styles(setting: SiteSetting | None, draft: bool) -> SavedStyles | None:
    """홈페이지가 쓸 값 — 미리보기는 초안 우선, 없으면 공개본 (없으면 None)"""
    if setting is None:
        return None
    if draft and setting.saved_styles_draft is not None:
        return _styles(setting.saved_styles_draft)
    return _styles(setting.saved_styles)


def has_draft(setting: SiteSetting | None) -> bool:
    return setting is not None and setting.saved_styles_draft is not None


def entry_links(entry: Any) -> set[str]:
    """글 · 버튼 한 칸이 연결한 스타일 id (색 · 배경 · 글자 스타일)"""
    pc = entry.get("pc") if isinstance(entry, dict) else None
    if not isinstance(pc, dict):
        return set()
    found: set[str] = set()
    for key in ("color", "bg"):
        value = pc.get(key)
        if isinstance(value, str) and value[:1] == "@" and value[1:] in COLOR_IDS:
            found.add(value[1:])
    if pc.get("preset") in TEXT_IDS:
        found.add(pc["preset"])
    return found


def count_usage(styles: list[Any]) -> dict[str, int]:
    """섹션 디자인들 → 스타일 id 마다 연결한 글 · 버튼 수.

    한 칸이 색 · 배경 둘 다 써도 한 번.
    """
    usage = dict.fromkeys((*COLOR_IDS, *TEXT_IDS), 0)
    for style in styles:
        text = style.get("text") if isinstance(style, dict) else None
        if not isinstance(text, dict):
            continue
        for entry in text.values():
            for sid in entry_links(entry):
                usage[sid] += 1
    return usage


async def usage(db: AsyncSession, tenant_id: UUID) -> dict[str, int]:
    """지금 템플릿 섹션(보관 안 한 것)에서 연결한 곳 수"""
    rows = await db.execute(
        select(Section.style).where(
            Section.tenant_id == tenant_id, Section.archived.is_(False)
        )
    )
    return count_usage([r for (r,) in rows.all()])


async def get_view(db: AsyncSession, tenant_id: UUID) -> SavedStylesView:
    setting = await site_settings_service.get_site_settings(db)
    return SavedStylesView(
        styles=site_styles(setting, draft=True),
        published=site_styles(setting, draft=False),
        has_draft=has_draft(setting),
        usage=await usage(db, tenant_id),
    )


async def save_draft(
    db: AsyncSession, tenant_id: UUID, body: SavedStylesUpdate
) -> SavedStylesView:
    """스튜디오에서 고친 값을 초안으로 — 공개 사이트 · 캐시는 그대로."""
    setting = await site_settings_service.get_site_settings(db)
    if setting is None:
        setting = SiteSetting(tenant_id=tenant_id)
        db.add(setting)
    setting.saved_styles_draft = body.styles.model_dump()
    setting.updated_at = datetime.now(UTC)
    await db.commit()
    db.expire_all()
    return await get_view(db, tenant_id)


def publish_into(setting: SiteSetting) -> bool:
    """초안을 공개본으로 — 바뀌면 True.

    commit · 캐시 비우기는 부른 쪽(floating.publish).
    """
    if setting.saved_styles_draft is None:
        return False
    changed = setting.saved_styles_draft != setting.saved_styles
    setting.saved_styles = setting.saved_styles_draft
    setting.saved_styles_draft = None
    return changed


def discard_into(setting: SiteSetting) -> None:
    setting.saved_styles_draft = None
