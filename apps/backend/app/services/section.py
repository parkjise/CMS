import uuid
from datetime import UTC, datetime
from uuid import UUID

from sqlalchemy import func, select, update
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.section import Section, SectionSetting
from app.schemas.section import SectionOrderItem, SectionSettingUpdate, SectionUpdate
from app.services import board_latest, content_section
from app.services.gallery_settings import (
    GALLERY_FIELD,
    GALLERY_VALUE_TYPE,
    normalize_gallery_items,
)
from app.services.link_settings import (
    is_url_field,
    validate_link_url,
    validate_nested_urls,
)
from app.services.rich_text import RICH_TEXT_VALUE_TYPE, normalize_rich_text
from app.services.section_limits import changed_field_limit, check_field_length

# main_title 필드 최대 길이
MAIN_TITLE_MAX_LEN = 40


async def get_sections(db: AsyncSession, tenant_id: UUID) -> list[Section]:
    result = await db.execute(
        select(Section)
        .where(Section.tenant_id == tenant_id, Section.deleted_at.is_(None))
        .order_by(Section.display_order)
        .options(selectinload(Section.settings))
    )
    return list(result.scalars().all())


async def count_sample_settings(db: AsyncSession, tenant_id: UUID) -> int:
    """아직 템플릿 샘플 값 그대로인 설정 수 — 숨긴 · 지운 섹션은 세지 않는다.

    대시보드 할 일 안내용 (기획서 11.8). 관리자 `countSampleSettings` 와 같은 기준이며,
    대시보드가 섹션 전체 목록을 받지 않아도 되게 한다 (T-043-A).
    """
    result = await db.execute(
        select(func.count(SectionSetting.id))
        .join(Section, Section.id == SectionSetting.section_id)
        .where(
            Section.tenant_id == tenant_id,
            Section.deleted_at.is_(None),
            Section.is_active.is_(True),
            SectionSetting.is_sample.is_(True),
        )
    )
    return int(result.scalar_one())


async def get_section_by_id(
    db: AsyncSession, section_id: UUID, tenant_id: UUID
) -> Section | None:
    result = await db.execute(
        select(Section)
        .where(
            Section.id == section_id,
            Section.tenant_id == tenant_id,
            Section.deleted_at.is_(None),
        )
        .options(selectinload(Section.settings))
    )
    return result.scalar_one_or_none()


async def update_section_settings(
    db: AsyncSession,
    section_id: UUID,
    tenant_id: UUID,
    data: SectionUpdate,
) -> Section | None:
    section = await get_section_by_id(db, section_id, tenant_id)
    if not section:
        return None

    # label 수정
    if data.label is not None:
        await db.execute(
            update(Section)
            .where(Section.id == section_id, Section.tenant_id == tenant_id)
            .values(label=data.label, updated_at=datetime.now(UTC))
        )

    # settings upsert
    if data.settings:
        current = {s.field_key: s.field_value for s in section.settings}
        validate_settings(data.settings, current)
        if section.section_type in board_latest.LATEST_SECTION_TYPES:
            # 최신 글 섹션의 게시판 · 개수 (T-185)
            await board_latest.validate_settings(
                db,
                tenant_id,
                data.settings,
                section_type=section.section_type,
                current=current,
            )
        if section.section_type == content_section.CONTENT_LIST:
            await content_section.validate_settings(
                db, tenant_id, data.settings, current=current
            )
        for s in data.settings:
            existing_result = await db.execute(
                select(SectionSetting).where(
                    SectionSetting.section_id == section_id,
                    SectionSetting.field_key == s.field_key,
                )
            )
            existing = existing_result.scalar_one_or_none()
            if existing:
                existing.field_value = s.field_value
                existing.value_type = s.value_type
                existing.is_sample = False
                existing.updated_at = datetime.now(UTC)
            else:
                db.add(
                    SectionSetting(
                        id=uuid.uuid4(),
                        tenant_id=tenant_id,
                        section_id=section_id,
                        field_key=s.field_key,
                        field_value=s.field_value,
                        value_type=s.value_type,
                        created_at=datetime.now(UTC),
                        updated_at=datetime.now(UTC),
                    )
                )

        # 고친 칸은 확인 필요가 풀린다 (T-396) — 블록 전체('*')는 [확인했어요]로만
        _drop_review(section, {s.field_key for s in data.settings})

    await db.commit()
    db.expire_all()
    return await get_section_by_id(db, section_id, tenant_id)


REVIEW_ALL = "*"


def _drop_review(section: Section, keys: set[str] | None) -> bool:
    """확인 필요 칸 빼기 — keys 가 None 이면 전부. 바뀌었으면 True."""
    marks = (section.style or {}).get("review")
    if not isinstance(marks, list) or not marks:
        return False
    left = [] if keys is None else [m for m in marks if m not in keys]
    if left == marks:
        return False
    style = {k: v for k, v in (section.style or {}).items() if k != "review"}
    if left:
        style["review"] = left
    section.style = style
    section.updated_at = datetime.now(UTC)
    return True


async def confirm_review(
    db: AsyncSession, section_id: UUID, tenant_id: UUID, field_key: str | None
) -> Section | None:
    """[확인했어요] (T-396) — 그 칸만, field_key 가 없으면 블록의 확인 필요 전부."""
    section = await get_section_by_id(db, section_id, tenant_id)
    if section is None:
        return None
    if _drop_review(section, None if field_key is None else {field_key}):
        await db.commit()
        db.expire_all()
        return await get_section_by_id(db, section_id, tenant_id)
    return section


# 모바일 설정 (T-037-D) — 휴대폰에서 숨기기
MOBILE_HIDDEN_FIELD = "mobile_hidden"
_TRUE = {"true", "1", "on", "yes"}
_FALSE = {"false", "0", "off", "no", ""}


def _normalize_bool(field: str, value: str | None) -> str:
    v = (value or "").strip().lower()
    if v in _TRUE:
        return "true"
    if v in _FALSE:
        return "false"
    raise ValueError(f"{field} 값은 true 또는 false 여야 합니다.")


def validate_settings(
    settings: list[SectionSettingUpdate], current: dict[str, str | None]
) -> None:
    for s in settings:
        if s.field_key == MOBILE_HIDDEN_FIELD:
            s.field_value = _normalize_bool(s.field_key, s.field_value)
            s.value_type = "BOOLEAN"
            continue
        if s.field_key == GALLERY_FIELD:
            # 갤러리 목록 검사 · 정리 (T-064-A) — GallerySettingError 는 ValueError
            s.field_value = normalize_gallery_items(s.field_value)
            s.value_type = GALLERY_VALUE_TYPE
            continue
        # 목록 칸 안의 주소 — 슬라이드 · 카드 링크 등 (T-037-E)
        validate_nested_urls(s.field_key, s.field_value)
        if is_url_field(s.field_key):
            # 주소 칸 — javascript: 등 차단 (T-065-B)
            s.field_value = validate_link_url(s.field_key, s.field_value)
            check_field_length(s.field_key, s.field_value, current.get(s.field_key))
            continue
        if s.value_type == RICH_TEXT_VALUE_TYPE and s.field_value is not None:
            # 서식 글 (T-065-A) — 허용 태그만, 한도는 태그를 뺀 글자 수
            limit = (
                MAIN_TITLE_MAX_LEN
                if s.field_key == "main_title"
                else changed_field_limit(
                    s.field_key, s.field_value, current.get(s.field_key)
                )
            )
            s.field_value = normalize_rich_text(s.field_key, s.field_value, limit)
            continue
        too_long = s.field_value and len(s.field_value) > MAIN_TITLE_MAX_LEN
        if s.field_key == "main_title" and too_long:
            raise ValueError(f"main_title은 {MAIN_TITLE_MAX_LEN}자 이하여야 합니다.")
        check_field_length(s.field_key, s.field_value, current.get(s.field_key))


async def update_sections_order(
    db: AsyncSession,
    order_items: list[SectionOrderItem],
    tenant_id: UUID,
) -> None:
    for item in order_items:
        await db.execute(
            update(Section)
            .where(
                Section.id == item.id,
                Section.tenant_id == tenant_id,
                Section.deleted_at.is_(None),
            )
            .values(display_order=item.display_order, updated_at=datetime.now(UTC))
        )
    await db.commit()


async def update_style(
    db: AsyncSession, section_id: UUID, tenant_id: UUID, style: dict
) -> Section | None:
    """섹션 디자인 저장 (T-272) — 검사는 스키마(SectionStyle)에서. 없으면 None.

    style 의 look 은 무시하고 저장된 모양을 그대로 둔다 (T-387).
    """
    section = (
        await db.execute(
            select(Section)
            .where(
                Section.id == section_id,
                Section.tenant_id == tenant_id,
                Section.deleted_at.is_(None),
            )
            .options(selectinload(Section.settings))
        )
    ).scalar_one_or_none()
    if section is None:
        return None
    # 모양(look)은 '블록 모양 바꾸기'로만 (T-387) — 디자인 저장은 지금 모양을 둔다
    # 확인 필요(review)도 디자인 저장으로 바뀌지 않는다 (T-395 — 풀기는 칸 고치기 ·
    # [확인했어요], T-396)
    style = {k: v for k, v in style.items() if k not in ("look", "review")}
    for kept in ("look", "review"):
        value = (section.style or {}).get(kept)
        if value:
            style[kept] = value
    section.style = style
    section.updated_at = datetime.now(UTC)
    await db.commit()
    await db.refresh(section, attribute_names=["settings"])
    return section


async def toggle_section(
    db: AsyncSession,
    section_id: UUID,
    is_active: bool,
    tenant_id: UUID,
) -> Section | None:
    result = await db.execute(
        update(Section)
        .where(
            Section.id == section_id,
            Section.tenant_id == tenant_id,
            Section.deleted_at.is_(None),
        )
        .values(is_active=is_active, updated_at=datetime.now(UTC))
        .returning(Section.id)
    )
    if not result.scalar_one_or_none():
        return None
    await db.commit()
    return await get_section_by_id(db, section_id, tenant_id)
