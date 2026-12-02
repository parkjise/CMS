"""콘텐츠 번역 (T-285, 계획서 V3-21 · 원본 CM-08 ②).

- 번역 = 원문과 같은 유형의 콘텐츠 한 건 (`locale` · `source_item_id`),
  원문 · 언어마다 하나
- 번역하는 칸: 제목 · 요약 · 본문 · 글자 칸(짧은 글 · 긴 글 · 서식 글).
  사진 · 선택 · 숫자 칸과 카테고리 · 태그 · 대표 사진은 원문 값 그대로
- '번역 갱신 필요': 저장할 때 본 원문 버전(`source_version_id`)과 지금 원문 버전의
  번역하는 칸이 다르면 — 바뀐 칸 이름도 함께 (변경 비교)
- 홈페이지: 언어 페이지의 콘텐츠 목록이 그 언어로 공개한 번역을, 없으면 원문을 보여 준다
"""

from typing import Any
from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy import delete as sql_delete
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.content import (
    STATUS_PUBLISHED,
    ContentItem,
    ContentItemTag,
    ContentTypeField,
    ContentVersion,
)
from app.models.user import User
from app.schemas.content import ContentTranslationSave
from app.services import content_item as item_service
from app.services import content_section, content_version, locales, team
from app.services import content_taxonomy as taxonomy
from app.services import page as page_service
from app.services.ai_content_category import body_text

TEXT_TYPES = frozenset({"TEXT", "TEXTAREA", "RICH_TEXT"})
COMPARE_TEXT_MAX = 4000

MSG_NOT_ORIGINAL = "원문(한국어) 콘텐츠에서만 번역할 수 있어요."
MSG_SAME_LOCALE = "기본 언어는 번역하지 않아요. 다른 언어를 골라 주세요."
MSG_NOT_TEXT = "번역할 수 없는 칸이에요. 원문 값을 그대로 써요."
MSG_NO_TRANSLATION = "아직 번역이 없어요."


def _invalid(message: str, field: str) -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_400_BAD_REQUEST,
        detail={"code": "VALIDATION_ERROR", "message": message, "field": field},
    )


def text_fields(fields: list[ContentTypeField]) -> list[ContentTypeField]:
    return [f for f in fields if f.field_type in TEXT_TYPES]


def _as_text(value: Any) -> str:
    if isinstance(value, list | dict):
        return body_text(value, COMPARE_TEXT_MAX)
    return " ".join(str(value or "").split())[:COMPARE_TEXT_MAX]


def compare_view(data: dict[str, Any] | None, fields: list[ContentTypeField]) -> dict:
    """번역하는 칸만 글자로 — 버전 스냅샷 · 콘텐츠 모두 같은 모양으로 비교한다."""
    data = data or {}
    values = data.get("data") or {}
    view = {
        "title": _as_text(data.get("title")),
        "summary": _as_text(data.get("summary")),
        "body": _as_text(data.get("body")),
    }
    for field in text_fields(fields):
        view[f"field:{field.field_key}"] = _as_text(values.get(field.field_key))
    return view


def _labels(fields: list[ContentTypeField]) -> dict[str, str]:
    return {
        "title": "제목",
        "summary": "요약",
        "body": "본문",
        **{f"field:{f.field_key}": f.label for f in text_fields(fields)},
    }


async def _version_data(db: AsyncSession, version_id: UUID | None) -> dict | None:
    if version_id is None:
        return None
    row = await db.get(ContentVersion, version_id)
    return row.data if row else None


async def changes_since(
    db: AsyncSession,
    original: ContentItem,
    translation: ContentItem,
    fields: list[ContentTypeField],
) -> tuple[bool, list[dict]]:
    """번역 뒤 원문에서 바뀐 칸 — (갱신 필요, [{key, label, before, after}])."""
    if translation.source_version_id == original.current_version_id:
        return False, []
    before = compare_view(
        await _version_data(db, translation.source_version_id), fields
    )
    after = compare_view(await content_version.snapshot(db, original), fields)
    labels = _labels(fields)
    changed = [
        {"key": key, "label": labels[key], "before": before[key], "after": after[key]}
        for key in after
        if before.get(key) != after[key]
    ]
    return bool(changed), changed


async def _translations(
    db: AsyncSession, tenant_id: UUID, source_ids: list[UUID], locale: str
) -> dict[UUID, ContentItem]:
    if not source_ids:
        return {}
    rows = (
        await db.execute(
            select(ContentItem).where(
                ContentItem.tenant_id == tenant_id,
                ContentItem.source_item_id.in_(source_ids),
                ContentItem.locale == locale,
                ContentItem.deleted_at.is_(None),
            )
        )
    ).scalars()
    return {row.source_item_id: row for row in rows if row.source_item_id}


async def _check_locale(db: AsyncSession, tenant_id: UUID, locale: str) -> None:
    if locale == locales.DEFAULT_LOCALE:
        raise _invalid(MSG_SAME_LOCALE, "locale")
    await page_service.ensure_locale_on(db, tenant_id, locale)


async def overview(
    db: AsyncSession, tenant_id: UUID, type_id: UUID, locale: str
) -> list[dict]:
    """한 유형의 원문마다 그 언어 번역 상태 — 없음 · 초안 · 공개 · 갱신 필요."""
    await _check_locale(db, tenant_id, locale)
    content_type = await item_service._live_type(db, tenant_id, type_id)
    fields = await item_service._fields(db, content_type.id)
    originals = list(
        (
            await db.execute(
                select(ContentItem)
                .where(
                    ContentItem.tenant_id == tenant_id,
                    ContentItem.type_id == content_type.id,
                    ContentItem.deleted_at.is_(None),
                    ContentItem.locale == locales.DEFAULT_LOCALE,
                )
                .order_by(ContentItem.display_order, ContentItem.created_at)
            )
        ).scalars()
    )
    done = await _translations(db, tenant_id, [o.id for o in originals], locale)
    rows = []
    for original in originals:
        translation = done.get(original.id)
        stale, changed = (
            await changes_since(db, original, translation, fields)
            if translation
            else (False, [])
        )
        rows.append(
            {
                "item_id": original.id,
                "title": original.title,
                "status": original.status,
                "translation": (
                    {
                        "id": translation.id,
                        "title": translation.title,
                        "status": translation.status,
                        "updated_at": translation.updated_at,
                    }
                    if translation
                    else None
                ),
                "needs_update": stale,
                "changed": [c["label"] for c in changed],
            }
        )
    return rows


def _side(item: ContentItem) -> dict:
    return {
        "id": item.id,
        "title": item.title,
        "summary": item.summary,
        "body": item.body or [],
        "data": item.data or {},
        "status": item.status,
        "seo": item.seo or {},
        "updated_at": item.updated_at,
    }


async def detail(db: AsyncSession, tenant_id: UUID, item_id: UUID, locale: str) -> dict:
    """좌우 비교 — 원문 · 번역(없으면 없음) · 번역하는 칸 · 원문에서 바뀐 곳."""
    await _check_locale(db, tenant_id, locale)
    original = await item_service._get(db, tenant_id, item_id)
    if original.locale != locales.DEFAULT_LOCALE:
        raise _invalid(MSG_NOT_ORIGINAL, "item_id")
    fields = await item_service._fields(db, original.type_id)
    translation = (await _translations(db, tenant_id, [original.id], locale)).get(
        original.id
    )
    stale, changed = (
        await changes_since(db, original, translation, fields)
        if translation
        else (False, [])
    )
    return {
        "locale": locale,
        "label": locales.LOCALES[locale],
        "type_id": original.type_id,
        "fields": [
            {
                "field_key": f.field_key,
                "label": f.label,
                "field_type": f.field_type,
                "is_required": f.is_required,
            }
            for f in text_fields(fields)
        ],
        "original": _side(original),
        "translation": _side(translation) if translation else None,
        "needs_update": stale,
        "changes": changed,
    }


async def save(
    db: AsyncSession,
    user: User,
    tenant_id: UUID,
    item_id: UUID,
    locale: str,
    body: ContentTranslationSave,
) -> dict:
    """번역 저장 — 없으면 만든다. 번역하지 않는 칸 · 분류 · 사진은 원문 값으로 맞추고,
    지금 원문 버전을 '본 버전'으로 남긴다(그 뒤 원문이 바뀌면 갱신 필요)."""
    await _check_locale(db, tenant_id, locale)
    original = await item_service._get(db, tenant_id, item_id)
    if original.locale != locales.DEFAULT_LOCALE:
        raise _invalid(MSG_NOT_ORIGINAL, "item_id")
    content_type = await item_service._live_type(db, tenant_id, original.type_id)
    fields = await item_service._fields(db, content_type.id)
    texts = {f.field_key for f in text_fields(fields)}
    for key in body.data:
        if key not in texts:
            raise _invalid(MSG_NOT_TEXT, f"data.{key}")
    kept = {k: v for k, v in (original.data or {}).items() if k not in texts}
    data = item_service._merge_data(fields, kept, body.data)
    if body.status == STATUS_PUBLISHED:
        item_service._check_required(fields, data)
    translation = (await _translations(db, tenant_id, [original.id], locale)).get(
        original.id
    )
    if STATUS_PUBLISHED in (body.status, translation.status if translation else ""):
        # 승인 흐름(T-286)이면 번역 공개도 발행자 · 관리자만
        await team.ensure_can_publish(db, user)
    if translation is None:
        translation = ContentItem(
            tenant_id=tenant_id,
            type_id=original.type_id,
            locale=locale,
            source_item_id=original.id,
            display_order=original.display_order,
            created_by=user.id,
        )
        db.add(translation)
    translation.title = body.title
    translation.summary = body.summary.strip()
    translation.body = body.body
    translation.data = data
    translation.category_id = original.category_id
    translation.thumbnail_url = original.thumbnail_url
    translation.seo = item_service.clean_seo(body.seo)
    translation.source_version_id = original.current_version_id
    translation.updated_by = user.id
    item_service._set_status(translation, body.status)
    await db.flush()
    # 태그는 원문 그대로
    await db.execute(
        sql_delete(ContentItemTag).where(ContentItemTag.item_id == translation.id)
    )
    for tag in (await taxonomy.item_tags(db, [original.id]))[original.id]:
        db.add(
            ContentItemTag(
                tenant_id=tenant_id, item_id=translation.id, tag_id=tag["id"]
            )
        )
    await content_version.record(db, translation, author_id=user.id)
    await db.commit()
    await content_section.purge(db, tenant_id)
    return await detail(db, tenant_id, original.id, locale)


async def delete(
    db: AsyncSession, user: User, tenant_id: UUID, item_id: UUID, locale: str
) -> None:
    """번역 지우기(휴지통) — 홈페이지는 다시 원문을 보여 준다."""
    translation = (await _translations(db, tenant_id, [item_id], locale)).get(item_id)
    if translation is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail=MSG_NO_TRANSLATION
        )
    if translation.status == STATUS_PUBLISHED:
        await team.ensure_can_publish(db, user)
    translation.deleted_at = item_service._now()
    await db.commit()
    await content_section.purge(db, tenant_id)
