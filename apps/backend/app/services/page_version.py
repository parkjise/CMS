"""페이지 버전 · 발행 (T-265, 계획서 v2.0 V3-01 · 원본 PM-06).

- 버전 = 페이지(page_key) 한 장의 섹션 · 칸 스냅샷(layout). 페이지마다 1부터
- 발행 기록 = 페이지마다 가장 최근 행이 지금 공개 상태 (PUBLISHED 면 그 버전)
- 발행 버튼(V3-11) 전까지는 섹션이 바뀔 때마다(사이트 캐시 비우기) 바뀐 페이지만
  자동으로 새 버전 = 발행본을 남긴다(`source=auto`). 공개 화면은 아직 섹션 표를 그대로
  읽고, V3-11 에서 발행본 읽기로 바꾼다 — 그 전에 `published_layouts` 가 지금 화면과
  같은지 테스트로 지킨다
"""

import logging
from datetime import UTC, datetime
from typing import Any
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.db.session import AsyncSessionLocal, set_rls_context
from app.models.page import PagePublication, PageVersion
from app.models.section import Section

logger = logging.getLogger(__name__)

SOURCE_AUTO = "auto"
SOURCE_PUBLISH = "publish"
STATUS_PUBLISHED = "PUBLISHED"
STATUS_UNPUBLISHED = "UNPUBLISHED"
AUTO_MEMO = "저장할 때 자동 발행"


def _section_json(section: Section) -> dict[str, Any]:
    """스냅샷 한 줄 — 마이그레이션 0066 · 0067 jsonb 모양과 같아야 한다 (비교용)."""
    return {
        "id": str(section.id),
        "section_type": section.section_type,
        "label": section.label,
        "display_order": section.display_order,
        "is_active": section.is_active,
        "page_key": section.page_key,
        "block_id": str(section.block_id) if section.block_id else None,
        # 위젯 저장 분리 (T-266) — 마이그레이션 0067 LAYOUT_ADD_KEYS 와 같은 키
        "style": section.style or {},
        "data_source": section.data_source,
        "schema_version": section.schema_version,
        "parent_section_id": (
            str(section.parent_section_id) if section.parent_section_id else None
        ),
        "settings": [
            {
                "field_key": s.field_key,
                "field_value": s.field_value,
                "value_type": s.value_type,
                "is_sample": s.is_sample,
            }
            for s in sorted(section.settings, key=lambda s: s.field_key)
        ],
    }


async def live_layouts(db: AsyncSession, tenant_id: UUID) -> dict[str, list[dict]]:
    """지금 섹션 표(초안)를 페이지별 스냅샷 모양으로."""
    sections = (
        await db.execute(
            select(Section)
            .where(Section.tenant_id == tenant_id, Section.deleted_at.is_(None))
            .order_by(Section.display_order, Section.created_at)
            .options(selectinload(Section.settings))
        )
    ).scalars()
    layouts: dict[str, list[dict]] = {}
    for section in sections:
        layouts.setdefault(section.page_key, []).append(_section_json(section))
    return layouts


async def latest_versions(db: AsyncSession, tenant_id: UUID) -> dict[str, PageVersion]:
    """페이지마다 가장 큰 번호의 버전."""
    latest = (
        select(PageVersion.page_key, func.max(PageVersion.version).label("v"))
        .where(PageVersion.tenant_id == tenant_id)
        .group_by(PageVersion.page_key)
        .subquery()
    )
    rows = (
        await db.execute(
            select(PageVersion)
            .join(
                latest,
                (PageVersion.page_key == latest.c.page_key)
                & (PageVersion.version == latest.c.v),
            )
            .where(PageVersion.tenant_id == tenant_id)
        )
    ).scalars()
    return {v.page_key: v for v in rows}


async def create_version(
    db: AsyncSession,
    tenant_id: UUID,
    page_key: str,
    layout: list[dict],
    *,
    source: str,
    author_id: UUID | None = None,
    memo: str | None = None,
    previous: PageVersion | None = None,
) -> PageVersion:
    """다음 번호로 버전 하나 — commit 은 부른 쪽에서."""
    version = PageVersion(
        tenant_id=tenant_id,
        page_key=page_key,
        version=(previous.version + 1) if previous else 1,
        layout=layout,
        source=source,
        author_id=author_id,
        memo=memo,
    )
    db.add(version)
    await db.flush()
    return version


async def publish_version(
    db: AsyncSession,
    version: PageVersion,
    *,
    published_by: UUID | None = None,
    memo: str | None = None,
) -> PagePublication:
    """그 버전을 공개 상태로 — commit 은 부른 쪽에서."""
    publication = PagePublication(
        tenant_id=version.tenant_id,
        page_key=version.page_key,
        version_id=version.id,
        status=STATUS_PUBLISHED,
        published_by=published_by,
        memo=memo,
        # 한 트랜잭션에서 여러 번 발행해도 순서가 갈리게 (now() 는 트랜잭션 시각)
        created_at=datetime.now(UTC),
    )
    db.add(publication)
    await db.flush()
    return publication


async def record_changes(
    db: AsyncSession,
    tenant_id: UUID,
    *,
    author_id: UUID | None = None,
) -> list[str]:
    """바뀐 페이지만 새 버전 = 발행본 (발행 버튼 전 자동 발행). 바뀐 page_key 목록.

    섹션을 모두 지운 페이지는 빈 layout 버전으로 남긴다.
    """
    live = await live_layouts(db, tenant_id)
    latest = await latest_versions(db, tenant_id)
    changed: list[str] = []
    for page_key in sorted(set(live) | set(latest)):
        layout = live.get(page_key, [])
        previous = latest.get(page_key)
        if previous is not None and previous.layout == layout:
            continue
        if previous is None and not layout:
            continue
        version = await create_version(
            db,
            tenant_id,
            page_key,
            layout,
            source=SOURCE_AUTO,
            author_id=author_id,
            memo=AUTO_MEMO,
            previous=previous,
        )
        await publish_version(db, version, published_by=author_id, memo=AUTO_MEMO)
        changed.append(page_key)
    return changed


async def record_changes_isolated(tenant_id: UUID) -> list[str]:
    """부른 쪽 트랜잭션과 따로 — 사이트 캐시 비우기에서 부른다 (best-effort).

    커밋된 섹션만 본다. 부른 쪽이 아직 커밋하지 않았으면 다음 저장 때 함께 남는다.
    """
    try:
        async with AsyncSessionLocal() as session:
            await set_rls_context(session, tenant_id)
            changed = await record_changes(session, tenant_id)
            await session.commit()
            return changed
    except Exception:  # noqa: BLE001 - 버전 기록 실패가 저장을 막지 않는다
        logger.warning("페이지 버전 자동 기록 실패 tenant=%s", tenant_id, exc_info=True)
        return []


async def current_publications(
    db: AsyncSession, tenant_id: UUID
) -> dict[str, PagePublication]:
    """페이지마다 가장 최근 발행 기록 (예약은 빼고)."""
    rows = (
        await db.execute(
            select(PagePublication)
            .where(
                PagePublication.tenant_id == tenant_id,
                PagePublication.status.in_([STATUS_PUBLISHED, STATUS_UNPUBLISHED]),
            )
            .order_by(
                PagePublication.page_key,
                PagePublication.created_at.desc(),
                PagePublication.id,
            )
            .distinct(PagePublication.page_key)
        )
    ).scalars()
    return {p.page_key: p for p in rows}


async def published_layouts(db: AsyncSession, tenant_id: UUID) -> dict[str, list[dict]]:
    """페이지마다 지금 공개된 버전의 layout — 발행 취소된 페이지는 빠진다."""
    current = await current_publications(db, tenant_id)
    ids = [
        p.version_id
        for p in current.values()
        if p.status == STATUS_PUBLISHED and p.version_id
    ]
    if not ids:
        return {}
    versions = (
        await db.execute(select(PageVersion).where(PageVersion.id.in_(ids)))
    ).scalars()
    return {v.page_key: v.layout for v in versions}
