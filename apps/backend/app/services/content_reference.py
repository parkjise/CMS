"""콘텐츠 참조 (T-266, 계획서 v2.0 V3-02 · 원본 PART C `content_references`).

섹션 · 공통 블록이 어떤 콘텐츠 유형 · 게시판을 보여 주는지 한곳에 모은다 — 사용 위치 ·
원본 변경 영향(V3-19) · 참조 순환 검사가 이 표를 본다. 섹션 칸 값에서 다시 만들 수 있는
파생 데이터라, 사이트 캐시를 비울 때(섹션 · 블록이 바뀔 때) 사업체 단위로 맞춘다.
"""

import logging
import re
from datetime import UTC, datetime
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.db.session import AsyncSessionLocal, set_rls_context
from app.models.content import ContentBlock, ContentReference
from app.models.section import Section

logger = logging.getLogger(__name__)

SOURCE_SECTION = "section"
SOURCE_BLOCK = "block"
TARGET_CONTENT_TYPE = "content_type"
TARGET_CONTENT_ITEM = "content_item"
TARGET_BOARD = "board"

# 섹션 종류 → (가리키는 칸, 대상 종류)
LINK_FIELDS: dict[str, tuple[str, str]] = {
    "CONTENT_LIST": ("content_type", TARGET_CONTENT_TYPE),
    "BOARD_LATEST": ("latest_board", TARGET_BOARD),
}
_UUID = re.compile(r"^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$")

Key = tuple[str, UUID, str, UUID]


def _target(
    section_type: str, values: dict[str, str | None]
) -> tuple[str, UUID] | None:
    link = LINK_FIELDS.get(section_type)
    if link is None:
        return None
    value = (values.get(link[0]) or "").strip()
    return (link[1], UUID(value)) if _UUID.match(value) else None


async def desired(db: AsyncSession, tenant_id: UUID) -> set[Key]:
    """지금 섹션 · 블록 칸 값이 가리키는 참조."""
    keys: set[Key] = set()
    sections = (
        await db.execute(
            select(Section)
            .where(
                Section.tenant_id == tenant_id,
                Section.deleted_at.is_(None),
                Section.section_type.in_(list(LINK_FIELDS)),
            )
            .options(selectinload(Section.settings))
        )
    ).scalars()
    for section in sections:
        target = _target(
            section.section_type, {s.field_key: s.field_value for s in section.settings}
        )
        if target:
            keys.add((SOURCE_SECTION, section.id, *target))
    blocks = (
        await db.execute(
            select(ContentBlock).where(
                ContentBlock.tenant_id == tenant_id,
                ContentBlock.deleted_at.is_(None),
                ContentBlock.section_type.in_(list(LINK_FIELDS)),
            )
        )
    ).scalars()
    for block in blocks:
        values = {
            s.get("field_key"): s.get("field_value") for s in block.settings or []
        }
        target = _target(block.section_type, values)  # type: ignore[arg-type]
        if target:
            keys.add((SOURCE_BLOCK, block.id, *target))
    # 데이터 연결한 위젯 (T-282, PM-05) — data_source 의 원본
    connected = (
        await db.execute(
            select(Section.id, Section.data_source).where(
                Section.tenant_id == tenant_id,
                Section.deleted_at.is_(None),
                Section.data_source.is_not(None),
            )
        )
    ).all()
    for section_id, data_source in connected:
        target = _data_source_target(data_source)
        if target:
            keys.add((SOURCE_SECTION, section_id, *target))
    return keys


_DATA_TARGETS = {"content_type": TARGET_CONTENT_TYPE, "board": TARGET_BOARD}


def _data_source_target(data_source: object) -> tuple[str, UUID] | None:
    """직접 입력으로 돌린 위젯은 참조가 아니다."""
    if not isinstance(data_source, dict) or data_source.get("mode") != "content":
        return None
    source = data_source.get("source")
    if not isinstance(source, dict):
        return None
    kind = _DATA_TARGETS.get(str(source.get("kind")))
    value = str(source.get("id") or "")
    return (kind, UUID(value)) if kind and _UUID.match(value) else None


async def sync(db: AsyncSession, tenant_id: UUID) -> tuple[int, int]:
    """참조 표를 지금 칸 값과 맞춘다 (commit 은 부른 쪽) → (더한 수, 뺀 수)."""
    want = await desired(db, tenant_id)
    rows = list(
        (
            await db.execute(
                select(ContentReference).where(
                    ContentReference.tenant_id == tenant_id,
                    ContentReference.deleted_at.is_(None),
                )
            )
        ).scalars()
    )
    have = {(r.source_kind, r.source_id, r.target_kind, r.target_id): r for r in rows}
    now = datetime.now(UTC)
    removed = 0
    for key, row in have.items():
        if key not in want:
            row.deleted_at = now
            removed += 1
    added = 0
    for source_kind, source_id, target_kind, target_id in want - set(have):
        db.add(
            ContentReference(
                tenant_id=tenant_id,
                source_kind=source_kind,
                source_id=source_id,
                target_kind=target_kind,
                target_id=target_id,
            )
        )
        added += 1
    await db.flush()
    return added, removed


async def sync_isolated(tenant_id: UUID) -> None:
    """부른 쪽 트랜잭션과 따로 — 사이트 캐시 비우기에서 부른다 (best-effort)."""
    try:
        async with AsyncSessionLocal() as session:
            await set_rls_context(session, tenant_id)
            await sync(session, tenant_id)
            await session.commit()
    except Exception:  # noqa: BLE001 - 파생 데이터라 실패해도 저장은 막지 않는다
        logger.warning("콘텐츠 참조 맞추기 실패 tenant=%s", tenant_id, exc_info=True)


async def sources_of(
    db: AsyncSession, tenant_id: UUID, target_kind: str, target_id: UUID
) -> list[ContentReference]:
    """이 대상을 가리키는 섹션 · 블록."""
    return list(
        (
            await db.execute(
                select(ContentReference).where(
                    ContentReference.tenant_id == tenant_id,
                    ContentReference.deleted_at.is_(None),
                    ContentReference.target_kind == target_kind,
                    ContentReference.target_id == target_id,
                )
            )
        ).scalars()
    )
