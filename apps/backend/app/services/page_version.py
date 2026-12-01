"""페이지 버전 · 발행 (T-265, 계획서 v2.0 V3-01 · 원본 PM-06).

- 버전 = 페이지(page_key) 한 장의 섹션 · 칸 스냅샷(layout). 페이지마다 1부터
- 발행 기록 = 페이지마다 가장 최근 행이 지금 공개 상태 (PUBLISHED 면 그 버전)
- 섹션 표 = 초안. 공개 화면은 발행본(`published_layouts`)만 그린다 (T-275, V3-11)
- [발행]하면 그 페이지 초안이 새 버전(`publish`) = 발행본.
  내용이 같으면 새 버전 없이 마지막 버전을 다시 발행(발행 취소 뒤 등)
- 시스템 쓰기(템플릿 바꾸기 · 페이지 만들기/복제/복구)는 그 페이지를 바로
  발행(`auto`)
- 발행 취소 = 이전 발행본으로 되돌리기 또는 비공개(UNPUBLISHED)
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
AUTO_MEMO = "자동 발행"
SOURCE_ROLLBACK = "rollback"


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


async def publish_pages(
    db: AsyncSession,
    tenant_id: UUID,
    page_keys: list[str] | None = None,
    *,
    author_id: UUID | None = None,
    memo: str | None = None,
    source: str = SOURCE_PUBLISH,
) -> list[str]:
    """페이지 초안을 발행 (T-275) — page_keys 가 None 이면 모든 페이지.

    발행한 page_key 목록. 초안이 마지막 버전과 같으면 새 버전 없이 그 버전을 발행,
    이미 그 버전이 공개 중이면 아무것도 하지 않는다. commit 은 부른 쪽에서.
    """
    live = await live_layouts(db, tenant_id)
    latest = await latest_versions(db, tenant_id)
    current = await current_publications(db, tenant_id)
    keys = sorted(set(live) | set(latest) if page_keys is None else set(page_keys))
    done: list[str] = []
    for page_key in keys:
        layout = live.get(page_key, [])
        previous = latest.get(page_key)
        if previous is None and not layout:
            continue
        if previous is not None and previous.layout == layout:
            version = previous
        else:
            version = await create_version(
                db,
                tenant_id,
                page_key,
                layout,
                source=source,
                author_id=author_id,
                memo=memo,
                previous=previous,
            )
        pub = current.get(page_key)
        if pub and pub.status == STATUS_PUBLISHED and pub.version_id == version.id:
            continue
        await publish_version(db, version, published_by=author_id, memo=memo)
        done.append(page_key)
    return done


async def publish_isolated(
    tenant_id: UUID,
    page_keys: list[str] | None = None,
    *,
    author_id: UUID | None = None,
    memo: str = AUTO_MEMO,
) -> list[str]:
    """시스템 쓰기 뒤 자동 발행 (T-275) — 부른 쪽 트랜잭션과 따로.

    실패해도 저장은 막지 않는다.

    커밋된 섹션만 본다 — 부른 쪽이 커밋한 뒤 부른다.
    """
    try:
        async with AsyncSessionLocal() as session:
            await set_rls_context(session, tenant_id)
            done = await publish_pages(
                session,
                tenant_id,
                page_keys,
                author_id=author_id,
                memo=memo,
                source=SOURCE_AUTO,
            )
            await session.commit()
            return done
    except Exception:  # noqa: BLE001 - 자동 발행 실패가 저장을 막지 않는다
        logger.warning("자동 발행 실패 tenant=%s", tenant_id, exc_info=True)
        return []


async def unpublish_page(
    db: AsyncSession,
    tenant_id: UUID,
    page_key: str,
    *,
    to_previous: bool,
    author_id: UUID | None = None,
    memo: str | None = None,
) -> PagePublication | None:
    """발행 취소 (T-275, PM-06) — 이전 발행본으로 또는 비공개. 할 것이 없으면 None.

    이전 발행본 = 지금 공개 버전보다 앞서 발행한 다른 버전 중 가장 최근.
    """
    current = (await current_publications(db, tenant_id)).get(page_key)
    if current is None or current.status != STATUS_PUBLISHED:
        return None
    if to_previous:
        previous = (
            await db.execute(
                select(PagePublication)
                .where(
                    PagePublication.tenant_id == tenant_id,
                    PagePublication.page_key == page_key,
                    PagePublication.status == STATUS_PUBLISHED,
                    PagePublication.version_id.is_not(None),
                    PagePublication.version_id != current.version_id,
                    PagePublication.created_at < current.created_at,
                )
                .order_by(PagePublication.created_at.desc())
                .limit(1)
            )
        ).scalar_one_or_none()
        if previous is None:
            return None
        version = await db.get(PageVersion, previous.version_id)
        if version is None:
            return None
        return await publish_version(db, version, published_by=author_id, memo=memo)
    publication = PagePublication(
        tenant_id=tenant_id,
        page_key=page_key,
        version_id=None,
        status=STATUS_UNPUBLISHED,
        published_by=author_id,
        memo=memo,
        created_at=datetime.now(UTC),
    )
    db.add(publication)
    await db.flush()
    return publication


async def publication_history(
    db: AsyncSession, tenant_id: UUID, page_key: str, limit: int = 50
) -> list[tuple[PagePublication, PageVersion | None]]:
    """발행 이력 (T-275) — 최근 것부터, 그 버전과 함께."""
    rows = (
        await db.execute(
            select(PagePublication, PageVersion)
            .outerjoin(PageVersion, PageVersion.id == PagePublication.version_id)
            .where(
                PagePublication.tenant_id == tenant_id,
                PagePublication.page_key == page_key,
                PagePublication.status.in_([STATUS_PUBLISHED, STATUS_UNPUBLISHED]),
            )
            .order_by(PagePublication.created_at.desc(), PagePublication.id)
            .limit(limit)
        )
    ).all()
    return [(p, v) for p, v in rows]
