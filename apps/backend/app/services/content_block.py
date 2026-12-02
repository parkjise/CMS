"""공통 블록 (T-260, 콘텐츠 관리 기획서 CM-04).

- 섹션 하나의 값을 '공통 블록'으로 저장하고, 다른 페이지에서 그 블록으로 섹션을 더한다.
- 참조형: 섹션이 블록을 가리킨다(sections.block_id). 이어진 섹션 하나를 고치면 블록과
  다른 이어진 섹션 값이 함께 바뀐다 — 섹션 값을 그대로 복사해 두므로 홈페이지 · 인라인
  편집 · 미리보기는 바뀌지 않는다.
- 복사형: 값만 복사하고 이후 따로.
- 쓰는 섹션이 있는 블록은 지울 수 없다. 템플릿이 그릴 수 없는 종류는 더할 수 없다
  (섹션 추가 규칙 그대로).
- T-280 (원본 CM-04): 섹션 없이 직접 등록 · 블록에서 바로 고치기(참조형 섹션도
  함께) · 복제 · 미리보기 · 버전(`content_block_versions`, 이름이나 값이 바뀔 때만
  +1) · 되돌리기.
"""

import uuid
from datetime import UTC, datetime
from typing import Any
from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy import delete, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.content import ContentBlock, ContentBlockVersion
from app.models.section import Section, SectionSetting
from app.models.user import User
from app.schemas.public_site import PublicSectionResponse, PublicSettingItem
from app.schemas.section import SectionSettingUpdate
from app.services import (
    board_latest,
    content_section,
    section_draft,
    section_manage,
    site_cache,
)
from app.services import section as section_service

NAME_MAX = 40
MODE_REFERENCE = "reference"
MODE_COPY = "copy"

MSG_NOT_FOUND = "공통 블록을 찾을 수 없습니다."
MSG_SECTION_NOT_FOUND = "섹션을 찾을 수 없습니다."
MSG_IN_USE = "이 블록을 쓰는 섹션이 있어요. 섹션에서 연결을 먼저 끊어 주세요."
MSG_ALREADY_LINKED = "이미 공통 블록에 이어진 섹션이에요."
MSG_NOT_LINKED = "공통 블록에 이어진 섹션이 아니에요."
MSG_TYPE = "이 템플릿에서 블록으로 만들 수 없는 종류예요."
MSG_VERSION_NOT_FOUND = "버전을 찾을 수 없습니다."
MSG_ROLLBACK_SAME = "지금 블록과 같은 버전이에요."
COPY_SUFFIX = " (복사본)"

SOURCE_MIGRATION = "migration"
SOURCE_CREATE = "create"
SOURCE_EDIT = "edit"
SOURCE_SECTION = "section"
SOURCE_RENAME = "rename"
SOURCE_ROLLBACK = "rollback"


def _now() -> datetime:
    return datetime.now(UTC)


def _not_found(message: str = MSG_NOT_FOUND) -> HTTPException:
    return HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=message)


def _conflict(message: str) -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_409_CONFLICT,
        detail={"code": "CONFLICT", "message": message},
    )


async def _get(db: AsyncSession, tenant_id: UUID, block_id: UUID) -> ContentBlock:
    row = (
        await db.execute(
            select(ContentBlock).where(
                ContentBlock.tenant_id == tenant_id,
                ContentBlock.id == block_id,
                ContentBlock.deleted_at.is_(None),
            )
        )
    ).scalar_one_or_none()
    if row is None:
        raise _not_found()
    return row


async def _section(db: AsyncSession, tenant_id: UUID, section_id: UUID) -> Section:
    row = (
        await db.execute(
            select(Section).where(
                Section.tenant_id == tenant_id,
                Section.id == section_id,
                Section.deleted_at.is_(None),
            )
        )
    ).scalar_one_or_none()
    if row is None:
        raise _not_found(MSG_SECTION_NOT_FOUND)
    return row


async def _settings_of(db: AsyncSession, section_id: UUID) -> list[dict[str, Any]]:
    result = await db.execute(
        select(SectionSetting)
        .where(SectionSetting.section_id == section_id)
        .order_by(SectionSetting.field_key)
    )
    return [
        {
            "field_key": s.field_key,
            "field_value": s.field_value,
            "value_type": s.value_type,
        }
        for s in result.scalars()
    ]


async def _write_settings(
    db: AsyncSession, tenant_id: UUID, section_id: UUID, values: list[dict[str, Any]]
) -> None:
    """섹션 칸 값을 이 목록으로 — 샘플 표시는 지운다. 커밋은 부른 쪽."""
    await db.execute(
        delete(SectionSetting).where(SectionSetting.section_id == section_id)
    )
    now = _now()
    for value in values:
        db.add(
            SectionSetting(
                id=uuid.uuid4(),
                tenant_id=tenant_id,
                section_id=section_id,
                field_key=value["field_key"],
                field_value=value["field_value"],
                value_type=value["value_type"],
                is_sample=False,
                created_at=now,
                updated_at=now,
            )
        )
    await db.flush()


async def _linked_sections(
    db: AsyncSession, tenant_id: UUID, block_ids: list[UUID]
) -> dict[UUID, list[Section]]:
    grouped: dict[UUID, list[Section]] = {b: [] for b in block_ids}
    if not block_ids:
        return grouped
    result = await db.execute(
        select(Section)
        .where(
            Section.tenant_id == tenant_id,
            Section.block_id.in_(block_ids),
            Section.deleted_at.is_(None),
        )
        .order_by(Section.page_key, Section.display_order)
    )
    for section in result.scalars():
        if section.block_id is not None:
            grouped[section.block_id].append(section)
    return grouped


def _usage(sections: list[Section]) -> list[dict]:
    return [
        {
            "section_id": s.id,
            "label": s.label,
            "page_key": s.page_key or "home",
            "is_active": s.is_active,
        }
        for s in sections
    ]


def _type_label(section_type: str) -> str:
    return section_manage.THEME_SECTION_TYPES.get(
        section_type,
        section_manage.LINKED_SECTION_TYPES.get(section_type, section_type),
    )


def _view(block: ContentBlock, sections: list[Section], version: int) -> dict:
    return {
        "id": block.id,
        "name": block.name,
        "section_type": block.section_type,
        "type_label": _type_label(block.section_type),
        "usage": _usage(sections),
        "settings": block.settings or [],
        "version": version,
        "updated_at": block.updated_at,
    }


async def _current_numbers(db: AsyncSession, block_ids: list[UUID]) -> dict[UUID, int]:
    if not block_ids:
        return {}
    rows = await db.execute(
        select(ContentBlockVersion.block_id, func.max(ContentBlockVersion.version))
        .where(ContentBlockVersion.block_id.in_(block_ids))
        .group_by(ContentBlockVersion.block_id)
    )
    return {block_id: int(number) for block_id, number in rows.all()}


async def list_blocks(db: AsyncSession, tenant_id: UUID) -> list[dict]:
    result = await db.execute(
        select(ContentBlock)
        .where(ContentBlock.tenant_id == tenant_id, ContentBlock.deleted_at.is_(None))
        .order_by(ContentBlock.created_at)
    )
    blocks = list(result.scalars())
    ids = [b.id for b in blocks]
    linked = await _linked_sections(db, tenant_id, ids)
    numbers = await _current_numbers(db, ids)
    return [_view(b, linked[b.id], numbers.get(b.id, 1)) for b in blocks]


async def get_block_view(db: AsyncSession, tenant_id: UUID, block_id: UUID) -> dict:
    block = await _get(db, tenant_id, block_id)
    numbers = await _current_numbers(db, [block.id])
    return _view(
        block,
        (await _linked_sections(db, tenant_id, [block.id]))[block.id],
        numbers.get(block.id, 1),
    )


# ── 버전 (T-280) ──────────────────────────────────────────────────────────


def _sorted(values: list[dict[str, Any]]) -> list[dict[str, Any]]:
    return sorted(
        (
            {
                "field_key": v["field_key"],
                "field_value": v.get("field_value"),
                "value_type": v.get("value_type") or "STRING",
            }
            for v in values
        ),
        key=lambda v: v["field_key"],
    )


async def _latest(db: AsyncSession, block_id: UUID) -> ContentBlockVersion | None:
    return (
        await db.execute(
            select(ContentBlockVersion)
            .where(ContentBlockVersion.block_id == block_id)
            .order_by(ContentBlockVersion.version.desc())
            .limit(1)
        )
    ).scalar_one_or_none()


async def record(
    db: AsyncSession,
    block: ContentBlock,
    source: str,
    *,
    author_id: UUID | None = None,
    memo: str | None = None,
) -> ContentBlockVersion | None:
    """이름이나 값이 바뀌었으면 새 버전 (commit 은 부른 쪽)."""
    await db.flush()
    latest = await _latest(db, block.id)
    settings = _sorted(block.settings or [])
    if (
        latest is not None
        and latest.name == block.name
        and _sorted(latest.settings) == settings
    ):
        return None
    created = ContentBlockVersion(
        tenant_id=block.tenant_id,
        block_id=block.id,
        version=(latest.version if latest else 0) + 1,
        name=block.name,
        settings=settings,
        source=source,
        memo=memo,
        author_id=author_id,
    )
    db.add(created)
    await db.flush()
    return created


def _changed(before: ContentBlockVersion, after: ContentBlockVersion) -> list[str]:
    """앞 버전과 달라진 곳 — '이름' 과 칸 키(화면이 칸 이름으로 바꾼다)."""
    changed = ["name"] if before.name != after.name else []
    old = {v["field_key"]: v.get("field_value") for v in before.settings}
    new = {v["field_key"]: v.get("field_value") for v in after.settings}
    changed += [k for k in sorted(set(old) | set(new)) if old.get(k) != new.get(k)]
    return changed


async def list_versions(db: AsyncSession, tenant_id: UUID, block_id: UUID) -> list:
    block = await _get(db, tenant_id, block_id)
    result = await db.execute(
        select(ContentBlockVersion, User.email)
        .outerjoin(User, User.id == ContentBlockVersion.author_id)
        .where(ContentBlockVersion.block_id == block.id)
        .order_by(ContentBlockVersion.version.desc())
    )
    rows = result.all()
    views = []
    for index, (version, email) in enumerate(rows):
        previous = rows[index + 1][0] if index + 1 < len(rows) else None
        views.append(
            {
                "version": version.version,
                "name": version.name,
                "source": version.source,
                "memo": version.memo,
                "author_email": email,
                "created_at": version.created_at,
                "is_current": index == 0,
                "changed": _changed(previous, version) if previous else [],
                "settings": version.settings,
            }
        )
    return views


async def _apply(
    db: AsyncSession, tenant_id: UUID, block: ContentBlock, values: list[dict]
) -> int:
    """블록 값을 바꾸고 참조형 섹션에도 — 바꾼 섹션 수."""
    block.settings = _sorted(values)
    block.updated_at = _now()
    sections = (await _linked_sections(db, tenant_id, [block.id]))[block.id]
    for section in sections:
        await _write_settings(db, tenant_id, section.id, block.settings)
        section.updated_at = _now()
    return len(sections)


async def rollback(
    db: AsyncSession, user: User, tenant_id: UUID, block_id: UUID, number: int
) -> dict:
    """그 버전의 이름 · 값으로 — 이어진 섹션도 함께, 새 버전으로 남긴다."""
    block = await _get(db, tenant_id, block_id)
    version = (
        await db.execute(
            select(ContentBlockVersion).where(
                ContentBlockVersion.block_id == block.id,
                ContentBlockVersion.version == number,
            )
        )
    ).scalar_one_or_none()
    if version is None:
        raise _not_found(MSG_VERSION_NOT_FOUND)
    if version.name == block.name and _sorted(version.settings) == _sorted(
        block.settings or []
    ):
        raise _conflict(MSG_ROLLBACK_SAME)
    block.name = version.name
    await _apply(db, tenant_id, block, version.settings)
    await record(
        db,
        block,
        SOURCE_ROLLBACK,
        author_id=user.id,
        memo=f"버전 {number}에서 되돌림",
    )
    await db.commit()
    await site_cache.purge_site(db, tenant_id)
    return await get_block_view(db, tenant_id, block.id)


# ── 직접 등록 · 고치기 · 복제 · 미리보기 (T-280) ────────────────────────────


async def creatable_kinds(db: AsyncSession, tenant_id: UUID) -> list[dict]:
    return [
        {k: v for k, v in kind.items() if k != "settings"}
        for kind in await section_manage.block_kinds(db, tenant_id)
    ]


async def create_direct(
    db: AsyncSession,
    user: User,
    tenant_id: UUID,
    name: str,
    section_type: str,
    variant: str | None,
) -> dict:
    """섹션 없이 블록 만들기 — 처음 값은 섹션을 더할 때와 같은 시작 문구."""
    kind = next(
        (
            k
            for k in await section_manage.block_kinds(db, tenant_id)
            if k["section_type"] == section_type and k.get("variant") == variant
        ),
        None,
    )
    if kind is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={
                "code": "VALIDATION_ERROR",
                "message": MSG_TYPE,
                "field": "section_type",
            },
        )
    block = ContentBlock(
        tenant_id=tenant_id,
        name=name,
        section_type=section_type,
        settings=section_manage.starter_values(section_type, kind["settings"]),
    )
    db.add(block)
    await record(db, block, SOURCE_CREATE, author_id=user.id)
    await db.commit()
    return await get_block_view(db, tenant_id, block.id)


async def _merged(
    db: AsyncSession,
    tenant_id: UUID,
    block: ContentBlock,
    settings: list[SectionSettingUpdate],
) -> list[dict]:
    """보낸 칸만 바꾼 값 — 섹션 저장과 같은 검사(ValueError → 400)."""
    current = {v["field_key"]: v.get("field_value") for v in (block.settings or [])}
    section_service.validate_settings(settings, current)
    if block.section_type in board_latest.LATEST_SECTION_TYPES:
        await board_latest.validate_settings(
            db,
            tenant_id,
            settings,
            section_type=block.section_type,
            current=current,
        )
    if block.section_type == content_section.CONTENT_LIST:
        await content_section.validate_settings(
            db, tenant_id, settings, current=current
        )
    values = {v["field_key"]: dict(v) for v in (block.settings or [])}
    for s in settings:
        values[s.field_key] = {
            "field_key": s.field_key,
            "field_value": s.field_value,
            "value_type": s.value_type,
        }
    return list(values.values())


async def update_settings(
    db: AsyncSession,
    user: User,
    tenant_id: UUID,
    block_id: UUID,
    settings: list[SectionSettingUpdate],
) -> dict:
    """블록에서 바로 고치기 — 참조형 섹션도 같은 값으로."""
    block = await _get(db, tenant_id, block_id)
    values = await _merged(db, tenant_id, block, settings)
    await _apply(db, tenant_id, block, values)
    await record(db, block, SOURCE_EDIT, author_id=user.id)
    await db.commit()
    await site_cache.purge_site(db, tenant_id)
    return await get_block_view(db, tenant_id, block.id)


async def duplicate_block(
    db: AsyncSession, user: User, tenant_id: UUID, block_id: UUID
) -> dict:
    """같은 값의 새 블록 — 이어진 섹션 없이, 이름 뒤에 '(복사본)'."""
    source = await _get(db, tenant_id, block_id)
    copy = ContentBlock(
        tenant_id=tenant_id,
        name=source.name[: NAME_MAX - len(COPY_SUFFIX)] + COPY_SUFFIX,
        section_type=source.section_type,
        settings=_sorted(source.settings or []),
    )
    db.add(copy)
    await record(
        db, copy, SOURCE_CREATE, author_id=user.id, memo=f"'{source.name}' 복제"
    )
    await db.commit()
    return await get_block_view(db, tenant_id, copy.id)


async def preview(
    db: AsyncSession,
    tenant_id: UUID,
    block_id: UUID,
    settings: list[SectionSettingUpdate] | None,
) -> str:
    """블록 하나만 그린 미리보기 토큰 — 고치는 중인 값(settings)이 있으면 그 값으로."""
    block = await _get(db, tenant_id, block_id)
    values = (
        await _merged(db, tenant_id, block, settings)
        if settings
        else list(block.settings or [])
    )
    return await section_draft.create_block_preview(
        tenant_id,
        {
            "id": str(block.id),
            "section_type": block.section_type,
            "label": block.name,
            "settings": _sorted(values),
        },
    )


def block_preview_section(block: dict) -> PublicSectionResponse:
    return PublicSectionResponse(
        id=UUID(block["id"]),
        section_type=block["section_type"],
        label=block["label"],
        display_order=0,
        is_active=True,
        page_key=section_manage.HOME_PAGE,
        settings=[PublicSettingItem(**v) for v in block["settings"]],
    )


async def create_from_section(
    db: AsyncSession,
    tenant_id: UUID,
    section_id: UUID,
    name: str,
    author_id: UUID | None = None,
) -> dict:
    """섹션 값으로 블록을 만들고 그 섹션을 참조형으로 잇는다."""
    section = await _section(db, tenant_id, section_id)
    if section.block_id is not None:
        raise _conflict(MSG_ALREADY_LINKED)
    block = ContentBlock(
        tenant_id=tenant_id,
        name=name,
        section_type=section.section_type,
        settings=await _settings_of(db, section.id),
    )
    db.add(block)
    await db.flush()
    section.block_id = block.id
    await record(db, block, SOURCE_CREATE, author_id=author_id)
    await db.commit()
    return await get_block_view(db, tenant_id, block.id)


async def rename_block(
    db: AsyncSession,
    tenant_id: UUID,
    block_id: UUID,
    name: str,
    author_id: UUID | None = None,
) -> dict:
    block = await _get(db, tenant_id, block_id)
    block.name = name
    await record(db, block, SOURCE_RENAME, author_id=author_id)
    await db.commit()
    return await get_block_view(db, tenant_id, block.id)


async def delete_block(db: AsyncSession, tenant_id: UUID, block_id: UUID) -> None:
    block = await _get(db, tenant_id, block_id)
    if (await _linked_sections(db, tenant_id, [block.id]))[block.id]:
        raise _conflict(MSG_IN_USE)
    block.deleted_at = _now()
    await db.commit()


async def add_section(
    db: AsyncSession, tenant_id: UUID, block_id: UUID, page_key: str, mode: str
) -> UUID:
    """블록으로 섹션 더하기 — 한도 · 그릴 수 있는 종류는 섹션 추가와 같은 규칙.

    섹션 추가가 ValueError 계열(SectionLimitError · SectionTypeError)을 내면 부른 쪽이
    섹션 추가 API 와 같은 응답으로 바꾼다.
    """
    block = await _get(db, tenant_id, block_id)
    limits = await section_manage.get_limits(db, tenant_id, page_key)
    kind = next(
        (t for t in limits.addable_types if t["section_type"] == block.section_type),
        None,
    )
    section_id = await section_manage.add_section(
        db,
        tenant_id,
        block.section_type,
        block.name,
        page_key=page_key,
        variant=kind.get("variant") if kind else None,
    )
    await _write_settings(db, tenant_id, section_id, block.settings)
    if mode == MODE_REFERENCE:
        section = await _section(db, tenant_id, section_id)
        section.block_id = block.id
    await db.commit()
    await site_cache.purge_site(db, tenant_id)
    return section_id


async def unlink(db: AsyncSession, tenant_id: UUID, section_id: UUID) -> None:
    """연결 끊기 — 값은 그대로 두고 이후 이 섹션만 따로."""
    section = await _section(db, tenant_id, section_id)
    if section.block_id is None:
        raise _conflict(MSG_NOT_LINKED)
    section.block_id = None
    await db.commit()


async def sync_from_section(
    db: AsyncSession,
    tenant_id: UUID,
    section_id: UUID,
    author_id: UUID | None = None,
) -> int:
    """이어진 섹션을 고쳤다 — 블록 · 다른 이어진 섹션 값을 같게. 바꾼 섹션 수.

    섹션 저장 · 인라인 편집이 커밋한 뒤 부른다.
    """
    section = (
        await db.execute(
            select(Section).where(
                Section.tenant_id == tenant_id,
                Section.id == section_id,
                Section.deleted_at.is_(None),
            )
        )
    ).scalar_one_or_none()
    if section is None or section.block_id is None:
        return 0
    block = (
        await db.execute(
            select(ContentBlock).where(
                ContentBlock.id == section.block_id,
                ContentBlock.deleted_at.is_(None),
            )
        )
    ).scalar_one_or_none()
    if block is None:
        return 0
    values = await _settings_of(db, section.id)
    block.settings = values
    block.updated_at = _now()
    others = [
        s
        for s in (await _linked_sections(db, tenant_id, [block.id]))[block.id]
        if s.id != section.id
    ]
    for other in others:
        await _write_settings(db, tenant_id, other.id, values)
        other.updated_at = _now()
    await record(db, block, SOURCE_SECTION, author_id=author_id)
    await db.commit()
    if others:
        await content_section.purge(db, tenant_id)
    return len(others)
