"""[지금 내용으로 콘텐츠 만들고 연결] (T-367, 2026-12-19 사용자 결정).

대표 인사말처럼 한 번만 나오는 블록 — 지금 블록에 적힌 값으로
시작용 유형(`greeting`)의 콘텐츠를 하나 만들고 그 블록을 바로 연결한다.
고객이 누를 때만 한다(자동으로 옮기지 않음). 그 뒤로는 콘텐츠 관리가 원본이라
템플릿을 바꿔도 같은 종류 블록에 다시 잇는다(T-355).
"""

from typing import Any
from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.content import ContentType
from app.models.section import SectionSetting
from app.models.user import User
from app.schemas.content import ITEM_TITLE_MAX, ContentItemCreate, ContentTypeCreate
from app.services import board_field, data_binding
from app.services import content_item as item_service
from app.services import content_type as type_service
from app.services.content_presets import CONTENT_PRESETS

MSG_NOT_STARTER = "이 블록은 지금 내용으로 콘텐츠를 만들 수 없어요."
MSG_CONNECTED = "이미 콘텐츠에 연결된 블록이에요. 연결을 끊은 뒤 다시 해 주세요."
DEFAULT_TITLE = "대표 인사말"

# 블록 칸 → 콘텐츠 칸 (기본 칸 · 유형 칸 field:키)
_BUILTIN_SOURCE = {"title": "title", "body": "body", "image_url": "thumbnail"}


def _bad(message: str, code: int = status.HTTP_400_BAD_REQUEST) -> HTTPException:
    kind = "CONFLICT" if code == status.HTTP_409_CONFLICT else "VALIDATION_ERROR"
    return HTTPException(status_code=code, detail={"code": kind, "message": message})


def body_nodes(text: str) -> list[dict[str, Any]]:
    """빈 줄로 나눈 문단 → 본문 노드 (문단마다 paragraph, 안 줄바꿈은 hardBreak)."""
    nodes: list[dict[str, Any]] = []
    for para in [p.strip() for p in text.replace("\r", "").split("\n\n")]:
        if not para:
            continue
        content: list[dict[str, Any]] = []
        for i, line in enumerate(para.split("\n")):
            if i:
                content.append({"type": "hardBreak"})
            if line.strip():
                content.append({"type": "text", "text": line.strip()})
        nodes.append({"type": "paragraph", "content": content})
    return nodes


async def _values(db: AsyncSession, section_id: UUID) -> dict[str, str]:
    rows = await db.execute(
        select(SectionSetting.field_key, SectionSetting.field_value).where(
            SectionSetting.section_id == section_id
        )
    )
    return {key: value or "" for key, value in rows.all()}


async def _starter_type(
    db: AsyncSession, user: User, tenant_id: UUID, preset_key: str
) -> UUID:
    """그 시작용 유형 — 있으면 그것(휴지통 밖), 없으면 새로 (한도 422 · 키 409)."""
    found = (
        await db.execute(
            select(ContentType.id)
            .where(
                ContentType.tenant_id == tenant_id,
                ContentType.preset_key == preset_key,
                ContentType.deleted_at.is_(None),
            )
            .order_by(ContentType.display_order)
            .limit(1)
        )
    ).scalar_one_or_none()
    if found is not None:
        return found
    view = await type_service.create_type(
        db, user, tenant_id, ContentTypeCreate(preset_key=preset_key)
    )
    return UUID(str(view["id"]))


def _thumbnail(value: str) -> str | None:
    """사진 주소 — 콘텐츠 대표 사진으로 받을 수 없는 주소(샘플 경로 등)면 비운다."""
    if not value:
        return None
    try:
        return str(board_field.clean_value("IMAGE", {}, value))
    except ValueError:
        return None


async def create_from_section(
    db: AsyncSession, user: User, tenant_id: UUID, section_id: UUID
) -> dict:
    section = await data_binding.get_section(db, tenant_id, section_id)
    widget = await data_binding.section_widget(db, section)
    if widget is None or widget.starter_preset is None or widget.repeat:
        raise _bad(MSG_NOT_STARTER)
    if data_binding.is_connected(section.data_source):
        raise _bad(MSG_CONNECTED, status.HTTP_409_CONFLICT)
    preset_key = widget.starter_preset
    custom = {f["field_key"] for f in CONTENT_PRESETS[preset_key]["fields"]}
    values = await _values(db, section.id)

    type_id = await _starter_type(db, user, tenant_id, preset_key)
    title = " ".join(values.get("title", "").split())[:ITEM_TITLE_MAX]
    data = {
        key: " ".join(values[key].split())[: board_field.TEXT_MAX]
        for key in custom
        if values.get(key)
    }
    item = await item_service.create_item(
        db,
        user,
        tenant_id,
        ContentItemCreate(
            type_id=type_id,
            title=title or DEFAULT_TITLE,
            body=body_nodes(values.get("body", "")),
            data=data,
            thumbnail_url=_thumbnail(values.get("image_url", "")),
            status="PUBLISHED",
        ),
    )
    mapping = {
        slot.key: _BUILTIN_SOURCE.get(slot.key)
        or (f"field:{slot.key}" if slot.key in custom else "")
        for slot in widget.slots
    }
    section = await data_binding.get_section(db, tenant_id, section_id)
    await data_binding.save(
        db,
        tenant_id,
        section,
        {
            "mode": data_binding.MODE_CONTENT,
            "source": {"kind": "content_type", "id": str(type_id)},
            "sort": "order",
            "mapping": {k: v for k, v in mapping.items() if v},
        },
    )
    return {"item_id": item["id"], "type_id": type_id}
