"""콘텐츠 항목 버전 (T-266, 계획서 v2.0 V3-02 · 원본 CM-01 · 02 · 07).

- 저장할 때 내용이 바뀌었으면 새 버전 → `current_version_id`
- 공개 상태면 그 버전이 공개본(`published_version_id`), 초안이면 공개본 없음
  (승인 흐름 V3-23 에서 '공개본은 그대로 두고 새 초안만'으로 넓힌다)
- 스냅샷 모양은 마이그레이션 0067 ITEM_SNAPSHOT 과 같다 — 첫 저장이 헛버전을 만들지 않게
"""

from typing import Any
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.content import (
    STATUS_PUBLISHED,
    ContentItem,
    ContentItemTag,
    ContentVersion,
)

SOURCE_SAVE = "save"
SOURCE_AUTOSAVE = "autosave"
SOURCE_ROLLBACK = "rollback"


async def snapshot(db: AsyncSession, item: ContentItem) -> dict[str, Any]:
    tag_ids = sorted(
        str(t)
        for t in (
            await db.execute(
                select(ContentItemTag.tag_id).where(ContentItemTag.item_id == item.id)
            )
        ).scalars()
    )
    return {
        "title": item.title,
        "summary": item.summary,
        "body": item.body or [],
        "data": item.data or {},
        "thumbnail_url": item.thumbnail_url,
        "category_id": str(item.category_id) if item.category_id else None,
        "tag_ids": tag_ids,
        # SEO 는 넣었을 때만 (T-279) — 기존 버전과 모양이 같아 헛버전이 생기지 않게
        **({"seo": item.seo} if item.seo else {}),
    }


async def record(
    db: AsyncSession,
    item: ContentItem,
    *,
    author_id: UUID | None = None,
    source: str = SOURCE_SAVE,
    memo: str | None = None,
    publish: bool = True,
) -> ContentVersion | None:
    """내용이 바뀌었으면 새 버전 (commit 은 부른 쪽). 공개본 포인터도 맞춘다.

    publish=False (T-287): 공개 중인 콘텐츠의 새 초안 — 공개본은 그대로 두고 지금 버전만
    옮긴다(홈페이지는 공개본, 발행 · 승인 뒤 바뀜).
    """
    await db.flush()
    data = await snapshot(db, item)
    current = (
        await db.get(ContentVersion, item.current_version_id)
        if item.current_version_id
        else None
    )
    created: ContentVersion | None = None
    if current is None or current.data != data:
        created = ContentVersion(
            tenant_id=item.tenant_id,
            item_id=item.id,
            version=await next_number(db, item.id),
            data=data,
            source=source,
            memo=memo,
            author_id=author_id,
        )
        db.add(created)
        await db.flush()
        item.current_version_id = created.id
    if item.status != STATUS_PUBLISHED:
        item.published_version_id = None
    elif publish or item.published_version_id is None:
        item.published_version_id = item.current_version_id
    return created


def has_draft(item: ContentItem) -> bool:
    """공개 중인데 공개본과 다른 새 초안이 있는지 (T-287)."""
    return (
        item.status == STATUS_PUBLISHED
        and item.published_version_id is not None
        and item.current_version_id != item.published_version_id
    )


async def next_number(db: AsyncSession, item_id: UUID) -> int:
    last = (
        await db.execute(
            select(func.max(ContentVersion.version)).where(
                ContentVersion.item_id == item_id
            )
        )
    ).scalar_one_or_none()
    return (last or 0) + 1


async def list_versions(
    db: AsyncSession, tenant_id: UUID, item_id: UUID
) -> list[ContentVersion]:
    return list(
        (
            await db.execute(
                select(ContentVersion)
                .where(
                    ContentVersion.tenant_id == tenant_id,
                    ContentVersion.item_id == item_id,
                )
                .order_by(ContentVersion.version.desc())
            )
        ).scalars()
    )
