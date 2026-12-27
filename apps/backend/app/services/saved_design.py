"""내 디자인 저장 · 다시 넣기 (T-389, 스튜디오 기획 13장).

- 저장: 고른 블록(맨 위 블록)의 칸 값 · 디자인을 그대로 한 벌로.
  얹은 요소(하위 블록)는 빼고
- 목록: 지금 템플릿에서 저장한 것만 — 템플릿을 바꾸면 숨겨지고 돌아오면 다시 보인다
- 넣기: 섹션 추가와 같은 한도 · 종류 검사 뒤 칸 값 · 디자인을 덮는다
  (따로 고치는 새 블록)
"""

import uuid
from datetime import UTC, datetime
from typing import Any
from uuid import UUID

from sqlalchemy import delete, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.saved_design import SavedDesign
from app.models.section import Section, SectionSetting
from app.models.template import TenantTemplateOverride
from app.services import section_manage, site_cache

SAVED_DESIGN_LIMIT = 30
NAME_MAX = 40

MSG_NOT_FOUND = "내 디자인을 찾을 수 없어요."
MSG_SECTION_NOT_FOUND = "블록을 찾을 수 없어요."
MSG_NO_TEMPLATE = "템플릿을 고른 뒤 저장할 수 있어요."
MSG_NESTED = "섹션 위에 얹은 요소는 저장할 수 없어요. 그 섹션을 골라 저장해 주세요."
MSG_LIMIT = (
    f"내 디자인은 {SAVED_DESIGN_LIMIT}개까지 저장할 수 있어요. "
    "안 쓰는 것을 지운 뒤 저장해 주세요."
)
MSG_OTHER_TEMPLATE = "다른 템플릿에서 저장한 디자인이라 지금 템플릿에는 넣을 수 없어요."
MSG_NAME = f"이름은 1~{NAME_MAX}자로 넣어 주세요."

# 저장하지 않는 디자인 값 — 얹은 요소의 자리는 그 요소에만 있다
_SKIP_STYLE_KEYS = ("place",)


class SavedDesignError(ValueError):
    """잘못된 요청 (400)"""


class SavedDesignNotFound(LookupError):
    """없는 내 디자인 · 블록 (404)"""


class SavedDesignLimit(Exception):
    """30개 초과 (422)"""


def _now() -> datetime:
    return datetime.now(UTC)


def _clean_name(name: str) -> str:
    cleaned = name.strip()
    if not cleaned or len(cleaned) > NAME_MAX:
        raise SavedDesignError(MSG_NAME)
    return cleaned


async def _current_template(db: AsyncSession, tenant_id: UUID) -> UUID | None:
    row = await db.execute(
        select(TenantTemplateOverride.template_id).where(
            TenantTemplateOverride.tenant_id == tenant_id
        )
    )
    return row.scalar_one_or_none()


async def _get(db: AsyncSession, tenant_id: UUID, design_id: UUID) -> SavedDesign:
    found = (
        await db.execute(
            select(SavedDesign).where(
                SavedDesign.id == design_id,
                SavedDesign.tenant_id == tenant_id,
                SavedDesign.deleted_at.is_(None),
            )
        )
    ).scalar_one_or_none()
    if found is None:
        raise SavedDesignNotFound(MSG_NOT_FOUND)
    return found


async def _settings_of(db: AsyncSession, section_id: UUID) -> list[dict[str, Any]]:
    rows = await db.execute(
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
        for s in rows.scalars()
    ]


def _variant_of(settings: list[dict[str, Any]]) -> str | None:
    layout = next((s for s in settings if s["field_key"] == "layout"), None)
    value = layout["field_value"] if layout else None
    return value or None


async def list_designs(db: AsyncSession, tenant_id: UUID) -> list[SavedDesign]:
    """지금 템플릿에서 저장한 것 — 새로 저장한 것부터"""
    template_id = await _current_template(db, tenant_id)
    if template_id is None:
        return []
    rows = await db.execute(
        select(SavedDesign)
        .where(
            SavedDesign.tenant_id == tenant_id,
            SavedDesign.template_id == template_id,
            SavedDesign.deleted_at.is_(None),
        )
        .order_by(SavedDesign.created_at.desc())
    )
    return list(rows.scalars())


async def save_design(
    db: AsyncSession, tenant_id: UUID, section_id: UUID, name: str
) -> SavedDesign:
    cleaned = _clean_name(name)
    template_id = await _current_template(db, tenant_id)
    if template_id is None:
        raise SavedDesignError(MSG_NO_TEMPLATE)
    section = (
        await db.execute(
            select(Section).where(
                Section.id == section_id,
                Section.tenant_id == tenant_id,
                Section.deleted_at.is_(None),
            )
        )
    ).scalar_one_or_none()
    if section is None:
        raise SavedDesignNotFound(MSG_SECTION_NOT_FOUND)
    if section.parent_section_id is not None:
        raise SavedDesignError(MSG_NESTED)
    count = (
        await db.execute(
            select(func.count())
            .select_from(SavedDesign)
            .where(SavedDesign.tenant_id == tenant_id, SavedDesign.deleted_at.is_(None))
        )
    ).scalar_one()
    if count >= SAVED_DESIGN_LIMIT:
        raise SavedDesignLimit(MSG_LIMIT)
    settings = await _settings_of(db, section.id)
    style = {
        k: v for k, v in (section.style or {}).items() if k not in _SKIP_STYLE_KEYS
    }
    design = SavedDesign(
        id=uuid.uuid4(),
        tenant_id=tenant_id,
        template_id=template_id,
        name=cleaned,
        section_type=section.section_type,
        variant=_variant_of(settings),
        settings=settings,
        style=style,
    )
    db.add(design)
    await db.commit()
    await db.refresh(design)
    return design


async def rename_design(
    db: AsyncSession, tenant_id: UUID, design_id: UUID, name: str
) -> SavedDesign:
    design = await _get(db, tenant_id, design_id)
    design.name = _clean_name(name)
    design.updated_at = _now()
    await db.commit()
    await db.refresh(design)
    return design


async def delete_design(db: AsyncSession, tenant_id: UUID, design_id: UUID) -> None:
    design = await _get(db, tenant_id, design_id)
    design.deleted_at = _now()
    await db.commit()


async def check_insert(
    db: AsyncSession, tenant_id: UUID, design_id: UUID
) -> SavedDesign:
    """넣을 수 있는 내 디자인인지 — 지금 템플릿에서 저장한 것만 (T-391 도 씀)"""
    design = await _get(db, tenant_id, design_id)
    if design.template_id != await _current_template(db, tenant_id):
        raise SavedDesignError(MSG_OTHER_TEMPLATE)
    return design


async def insert_design(
    db: AsyncSession, tenant_id: UUID, design_id: UUID, page_key: str
) -> UUID:
    """페이지 맨 아래에 새 블록으로 — 자리 옮기기는 스튜디오가 한다
    (라이브러리 넣기와 같게).

    섹션 추가 검사 오류(SectionLimitError · SectionTypeError · PageNotFoundError)는
    그대로 올려 섹션 추가 API 와 같은 응답이 되게 한다.
    """
    design = await check_insert(db, tenant_id, design_id)
    section_id = await section_manage.add_section(
        db,
        tenant_id,
        design.section_type,
        design.name,
        page_key=page_key,
        variant=design.variant,
    )
    await db.execute(
        delete(SectionSetting).where(SectionSetting.section_id == section_id)
    )
    now = _now()
    for value in design.settings:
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
    section = (
        await db.execute(select(Section).where(Section.id == section_id))
    ).scalar_one()
    section.style = dict(design.style)
    section.updated_at = now
    await db.commit()
    await site_cache.purge_site(db, tenant_id)
    return section_id
