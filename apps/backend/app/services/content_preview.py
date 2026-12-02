"""콘텐츠 미리보기 (T-279, 계획서 v2.0 V3-15 · 원본 CM-02 '미리보기').

저장하지 않은 폼 내용을 10분짜리 미리보기 토큰에 담고, 이 유형을 보여 주는 첫 섹션의
페이지를 그 내용으로 그린다(저장한 콘텐츠는 그 자리에, 새 콘텐츠는 맨 앞에).
DB 에는 쓰지 않는다. 쓰다 만 칸 값은 저장 검사에 걸려도 미리보기에서는 뺀다.
"""

from typing import Any
from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.schemas.content import ContentItemPreview
from app.services import board_field, content_item, content_section, section_draft

MSG_NO_SECTION = (
    "이 유형을 보여 주는 섹션이 없어요. 페이지에 콘텐츠 섹션을 먼저 추가해 주세요."
)


def _lenient_data(fields: list, incoming: dict[str, Any]) -> dict[str, Any]:
    by_key = {f.field_key: f for f in fields}
    data: dict[str, Any] = {}
    for key, value in incoming.items():
        field = by_key.get(key)
        if field is None or board_field.is_empty(value):
            continue
        # 파일 칸은 올린 파일 정보(이름 · 주소)를 그대로 보여 준다
        if field.field_type == content_item.FILE and isinstance(value, dict):
            if value.get("url"):
                data[key] = value
            continue
        try:
            cleaned = content_item.clean_field_value(field, value)
        except (ValueError, TypeError):
            continue
        if not board_field.is_empty(cleaned):
            data[key] = cleaned
    return data


async def create_preview(
    db: AsyncSession, tenant_id: UUID, body: ContentItemPreview
) -> dict:
    content_type = await content_item._live_type(db, tenant_id, body.type_id)
    if body.item_id is not None:
        item = await content_item.get_item(db, tenant_id, body.item_id)
        if item.type_id != content_type.id:
            raise content_item._invalid(content_item.MSG_NOT_FOUND, "item_id")
    # 콘텐츠 연결 섹션만 — 데이터 연결 위젯(T-282)은 미리보기 콘텐츠를 끼워 넣지 않는다
    sections = [
        (s, v)
        for s, v in await content_section._connected_sections(
            db, tenant_id, content_type.id
        )
        if s.section_type == content_section.CONTENT_LIST
    ]
    if not sections:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={"code": "CONFLICT", "message": MSG_NO_SECTION},
        )
    section = sections[0][0]
    fields = await content_item._fields(db, content_type.id)
    try:
        thumbnail = content_item._clean_thumbnail(body.thumbnail_url)
    except HTTPException:
        thumbnail = None
    preview = {
        "type_id": str(content_type.id),
        "item_id": str(body.item_id) if body.item_id else None,
        "title": body.title.strip() or "(제목 없음)",
        "summary": body.summary.strip(),
        "body": body.body,
        "data": _lenient_data(fields, body.data),
        "thumbnail_url": thumbnail,
    }
    page_key = section.page_key or "home"
    token = await section_draft.create_content_preview(tenant_id, page_key, preview)
    return {"token": token, "page_key": page_key, "section_label": section.label}
