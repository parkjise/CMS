"""콘텐츠 연결 섹션 (T-258, 콘텐츠 관리 기획서 5장 '콘텐츠 연결 섹션').

- 테마형 템플릿 섹션 `CONTENT_LIST` — 고른 유형의 공개 콘텐츠를 카드 · 목록 · FAQ ·
  연혁 · 로고 줄로 보여 준다. 코드형 템플릿은 후속 (게시판 연결과 같음)
- 유형 · 카테고리 · 태그는 id 로 저장한다 — 이름 · 키를 바꿔도 연결이 끊기지 않는다
- 비운 유형은 허용 — 홈페이지는 섹션을 그리지 않는다
- 사용 위치: 유형을 보여 주는 섹션, 항목은 그 섹션의 카테고리 · 태그 조건에 맞을 때
- 저장 전 미리보기(T-261)는 초안도 함께 — 미리보기 토큰이 그 사업체 것일 때만
- 못 보여 주는 이유(스위치 꺼짐 · 유형 없음)를 구분해 돌려준다
  — 홈페이지가 관리자에게만 안내 (T-261)
"""

import re
from types import SimpleNamespace
from typing import Any
from uuid import UUID, uuid4

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.content import (
    STATUS_DRAFT,
    STATUS_PUBLISHED,
    ContentCategory,
    ContentItem,
    ContentItemTag,
    ContentTag,
    ContentType,
    ContentTypeField,
    ContentVersion,
)
from app.models.page import Page
from app.models.section import Section, SectionSetting
from app.models.tenant import Tenant
from app.schemas.section import SectionSettingUpdate
from app.services import board_field, content_schema, content_version, site_cache
from app.services import feature as feature_service

CONTENT_LIST = "CONTENT_LIST"
FEATURE_KEY = "CONTENT_MANAGE"
TYPE_FIELD = "content_type"
CATEGORY_FIELD = "category_id"
TAG_FIELD = "tag_id"
SORT_FIELD = "sort"
COUNT_FIELD = "item_count"
DISPLAY_FIELD = "display_mode"
EMPTY_TEXT_FIELD = "empty_text"
TITLE_FIELD = "section_title"

# 공개 콘텐츠를 못 보여 주는 이유 (T-261) — 공개 API 의 에러 코드
UNAVAILABLE_FEATURE_OFF = "CONTENT_FEATURE_OFF"
UNAVAILABLE_TYPE_MISSING = "CONTENT_TYPE_MISSING"
# 꺼 둔 유형 (T-277) — 관리자에게만 안내
UNAVAILABLE_TYPE_INACTIVE = "CONTENT_TYPE_INACTIVE"

COUNT_MIN = 3
COUNT_MAX = 24
DEFAULT_COUNT = 6
DISPLAY_MODES = frozenset({"CARD", "LIST", "FAQ", "TIMELINE", "LOGO"})
SORTS = frozenset({"order", "latest", "title"})
EMPTY_TEXT_MAX = 100

MSG_TYPE = "보여 줄 콘텐츠 유형을 찾을 수 없습니다. 유형을 다시 골라 주세요."
MSG_CATEGORY = "고른 유형의 카테고리가 아닙니다. 카테고리를 다시 골라 주세요."
MSG_TAG = "태그를 찾을 수 없습니다. 태그를 다시 골라 주세요."
MSG_COUNT = f"개수는 {COUNT_MIN}~{COUNT_MAX}개로 정해 주세요."
MSG_DISPLAY = "보여 주는 방식을 다시 골라 주세요."
MSG_SORT = "정렬을 다시 골라 주세요."
MSG_EMPTY_TEXT = f"빈 결과 문구는 {EMPTY_TEXT_MAX}자 이하로 적어 주세요."

HOME_PAGE = "home"
HOME_TITLE = "홈"
_TAG = re.compile(r"<[^>]+>")


def _uuid(value: str, message: str) -> UUID:
    try:
        return UUID(value)
    except ValueError as e:
        raise ValueError(message) from e


async def _check_type(db: AsyncSession, tenant_id: UUID, value: str) -> str:
    type_id = _uuid(value, MSG_TYPE)
    found = (
        await db.execute(
            select(ContentType.id).where(
                ContentType.tenant_id == tenant_id,
                ContentType.id == type_id,
                ContentType.deleted_at.is_(None),
            )
        )
    ).first()
    if found is None:
        raise ValueError(MSG_TYPE)
    return str(type_id)


async def _check_category(db: AsyncSession, type_id: str, value: str) -> str:
    """카테고리는 고른 유형의 것만 — 유형이 비었으면 카테고리도 비운다."""
    if not type_id:
        return ""
    category_id = _uuid(value, MSG_CATEGORY)
    found = (
        await db.execute(
            select(ContentCategory.id).where(
                ContentCategory.id == category_id,
                ContentCategory.type_id == UUID(type_id),
                ContentCategory.deleted_at.is_(None),
            )
        )
    ).first()
    if found is None:
        raise ValueError(MSG_CATEGORY)
    return str(category_id)


async def _check_tag(db: AsyncSession, tenant_id: UUID, value: str) -> str:
    tag_id = _uuid(value, MSG_TAG)
    found = (
        await db.execute(
            select(ContentTag.id).where(
                ContentTag.tenant_id == tenant_id,
                ContentTag.id == tag_id,
                ContentTag.deleted_at.is_(None),
            )
        )
    ).first()
    if found is None:
        raise ValueError(MSG_TAG)
    return str(tag_id)


def _check_count(value: str) -> str:
    try:
        count = int(value)
    except ValueError as e:
        raise ValueError(MSG_COUNT) from e
    if not COUNT_MIN <= count <= COUNT_MAX:
        raise ValueError(MSG_COUNT)
    return str(count)


async def validate_settings(
    db: AsyncSession,
    tenant_id: UUID,
    settings: list[SectionSettingUpdate],
    *,
    current: dict[str, str | None] | None = None,
) -> None:
    """콘텐츠 연결 칸 검사 · 정리 — 잘못된 값은 ValueError (400).

    current — 저장된 값. 카테고리만 바꿀 때 어느 유형의 카테고리인지 알려고 쓴다.
    """
    by_key = {s.field_key: s for s in settings}
    type_id = (current or {}).get(TYPE_FIELD) or ""
    if (content_type := by_key.get(TYPE_FIELD)) is not None:
        value = (content_type.field_value or "").strip()
        content_type.field_value = (
            await _check_type(db, tenant_id, value) if value else ""
        )
        content_type.value_type = "STRING"
        type_id = content_type.field_value
    if (category := by_key.get(CATEGORY_FIELD)) is not None:
        value = (category.field_value or "").strip()
        category.field_value = (
            await _check_category(db, type_id, value) if value else ""
        )
        category.value_type = "STRING"
    if (tag := by_key.get(TAG_FIELD)) is not None:
        value = (tag.field_value or "").strip()
        tag.field_value = await _check_tag(db, tenant_id, value) if value else ""
        tag.value_type = "STRING"
    if (count := by_key.get(COUNT_FIELD)) is not None:
        value = (count.field_value or "").strip()
        count.field_value = _check_count(value) if value else ""
        count.value_type = "INTEGER"
    for key, allowed, message in (
        (DISPLAY_FIELD, DISPLAY_MODES, MSG_DISPLAY),
        (SORT_FIELD, SORTS, MSG_SORT),
    ):
        if (choice := by_key.get(key)) is not None:
            value = (choice.field_value or "").strip()
            if value and value not in allowed:
                raise ValueError(message)
            choice.field_value = value
            choice.value_type = "STRING"
    if (empty := by_key.get(EMPTY_TEXT_FIELD)) is not None:
        value = (empty.field_value or "").strip()
        if len(value) > EMPTY_TEXT_MAX:
            raise ValueError(MSG_EMPTY_TEXT)
        empty.field_value = value
        empty.value_type = "STRING"


# ── 사용 위치 ──────────────────────────────────────────────────────────────


async def _connected_sections(
    db: AsyncSession, tenant_id: UUID, type_id: UUID
) -> list[tuple[Section, dict[str, str]]]:
    """이 유형을 보여 주는 섹션과 그 칸 값 — 지운 섹션은 빼고 페이지 순서로."""
    result = await db.execute(
        select(Section)
        .join(SectionSetting, SectionSetting.section_id == Section.id)
        .where(
            Section.tenant_id == tenant_id,
            Section.deleted_at.is_(None),
            Section.section_type == CONTENT_LIST,
            SectionSetting.field_key == TYPE_FIELD,
            SectionSetting.field_value == str(type_id),
        )
        .order_by(Section.page_key, Section.display_order, Section.id)
    )
    sections = list(result.scalars().unique())
    # 데이터 연결 탭으로 이 유형을 연결한 위젯 (T-283, PM-05) — 필터는 data_source 에
    connected = list(
        (
            await db.execute(
                select(Section)
                .where(
                    Section.tenant_id == tenant_id,
                    Section.deleted_at.is_(None),
                    Section.data_source["mode"].astext == "content",
                    Section.data_source["source"]["kind"].astext == "content_type",
                    Section.data_source["source"]["id"].astext == str(type_id),
                )
                .order_by(Section.page_key, Section.display_order, Section.id)
            )
        ).scalars()
    )
    sections += [c for c in connected if c not in sections]
    if not sections:
        return []
    rows = await db.execute(
        select(
            SectionSetting.section_id,
            SectionSetting.field_key,
            SectionSetting.field_value,
        ).where(SectionSetting.section_id.in_([s.id for s in sections]))
    )
    values: dict[UUID, dict[str, str]] = {s.id: {} for s in sections}
    for section_id, key, value in rows.all():
        values[section_id][key] = value or ""
    for section in connected:
        filters = section.data_source or {}
        for key in (CATEGORY_FIELD, TAG_FIELD):
            values[section.id][key] = str(filters.get(key) or "")
    return [(s, values[s.id]) for s in sections]


async def _describe(
    db: AsyncSession,
    tenant_id: UUID,
    sections: list[tuple[Section, dict[str, str]]],
) -> list[dict]:
    keys = {s.page_key or HOME_PAGE for s, _ in sections}
    titles = {HOME_PAGE: HOME_TITLE}
    if keys:
        rows = await db.execute(
            select(Page.page_key, Page.title).where(
                Page.tenant_id == tenant_id,
                Page.page_key.in_(keys),
                Page.deleted_at.is_(None),
            )
        )
        titles.update({key: title for key, title in rows.all()})
    return [
        {
            "section_id": s.id,
            "label": _TAG.sub("", values.get(TITLE_FIELD, "")).strip() or s.label,
            "page_key": s.page_key or HOME_PAGE,
            "page_title": titles.get(s.page_key or HOME_PAGE, s.page_key),
            "is_active": s.is_active,
        }
        for s, values in sections
    ]


async def type_usage(db: AsyncSession, tenant_id: UUID, type_id: UUID) -> list[dict]:
    return await _describe(
        db, tenant_id, await _connected_sections(db, tenant_id, type_id)
    )


async def item_usage(
    db: AsyncSession, tenant_id: UUID, item: ContentItem
) -> list[dict]:
    """이 항목이 걸리는 섹션 — 섹션의 카테고리(하위 포함) · 태그 조건에 맞을 때."""
    sections = await _connected_sections(db, tenant_id, item.type_id)
    if not sections:
        return []
    categories: set[str] = set()
    if item.category_id is not None:
        categories.add(str(item.category_id))
        parent = (
            await db.execute(
                select(ContentCategory.parent_id).where(
                    ContentCategory.id == item.category_id
                )
            )
        ).scalar()
        if parent is not None:
            categories.add(str(parent))
    tags = {
        str(t)
        for t in (
            await db.execute(
                select(ContentItemTag.tag_id).where(ContentItemTag.item_id == item.id)
            )
        ).scalars()
    }
    matched = [
        (s, values)
        for s, values in sections
        if (not values.get(CATEGORY_FIELD) or values[CATEGORY_FIELD] in categories)
        and (not values.get(TAG_FIELD) or values[TAG_FIELD] in tags)
    ]
    return await _describe(db, tenant_id, matched)


# ── 공개 ──────────────────────────────────────────────────────────────────


async def purge(db: AsyncSession, tenant_id: UUID) -> None:
    """공개 콘텐츠가 바뀌었다 — 홈페이지 캐시를 비운다 (best-effort)."""
    await site_cache.purge_site(db, tenant_id)


def _public_fields(
    fields: list[ContentTypeField],
    data: dict[str, Any],
    refs: dict[str, dict[str, Any]] | None = None,
) -> list[dict[str, Any]]:
    """값이 있는 칸만 칸 순서대로 — 게시판 공개 칸과 같은 모양, 선택지는 이름.

    참조 칸(T-278)은 보여 줄 수 있는 콘텐츠의 제목 · 요약 · 사진, 반복 그룹은 줄 목록.
    """
    result = []
    for field in fields:
        if field.field_key not in data:
            continue
        raw = data[field.field_key]
        if field.field_type == content_schema.REFERENCE:
            ids = raw if isinstance(raw, list) else []
            value: Any = [refs[i] for i in ids if refs and i in refs]
        elif field.field_type == content_schema.GROUP:
            value = content_schema.public_group(field, raw)
        else:
            value = board_field.public_value(field, raw)  # type: ignore[arg-type]
        if board_field.is_empty(value):
            continue
        if field.field_type == "FILE" and isinstance(value, dict):
            # 파일 칸 (T-277) — 내부 id 는 내보내지 않는다
            value = {k: value.get(k) for k in ("name", "url", "size")}
        result.append(
            {
                "key": field.field_key,
                "label": field.label,
                "field_type": field.field_type,
                "value": value,
            }
        )
    return result


async def public_items(
    db: AsyncSession,
    tenant: Tenant,
    type_id: UUID,
    *,
    limit: int,
    sort: str,
    category_id: UUID | None,
    tag_id: UUID | None,
    with_body: bool,
    include_drafts: bool = False,
    preview: dict | None = None,
    locale: str | None = None,
) -> list[dict] | str:
    """공개 콘텐츠 — 못 보여 주면 이유(`UNAVAILABLE_*`).

    include_drafts: 저장 전 미리보기 — 초안도 함께, 항목마다 `is_draft`.
    preview: 콘텐츠 미리보기(T-279) — 고치는 내용. 저장한 콘텐츠면 그 자리에,
        목록에 없거나 새 콘텐츠면 맨 앞에 `is_preview` 로.
    """
    if not await feature_service.is_enabled(db, tenant.id, FEATURE_KEY):
        return UNAVAILABLE_FEATURE_OFF
    content_type = (
        await db.execute(
            select(ContentType).where(
                ContentType.tenant_id == tenant.id,
                ContentType.id == type_id,
                ContentType.deleted_at.is_(None),
            )
        )
    ).scalar_one_or_none()
    if content_type is None:
        return UNAVAILABLE_TYPE_MISSING
    if not content_type.is_active:
        return UNAVAILABLE_TYPE_INACTIVE
    statuses = [STATUS_PUBLISHED]
    if include_drafts:
        statuses.append(STATUS_DRAFT)
    conditions: list[Any] = [
        ContentItem.tenant_id == tenant.id,
        ContentItem.type_id == type_id,
        ContentItem.deleted_at.is_(None),
        ContentItem.status.in_(statuses),
        # 원문으로 고르고 · 정렬한다 — 언어 페이지는 아래에서 그 언어 번역으로 바꾼다
        ContentItem.locale == "ko",
    ]
    if category_id is not None:
        children = select(ContentCategory.id).where(
            ContentCategory.parent_id == category_id,
            ContentCategory.deleted_at.is_(None),
        )
        conditions.append(
            (ContentItem.category_id == category_id)
            | ContentItem.category_id.in_(children)
        )
    if tag_id is not None:
        conditions.append(
            ContentItem.id.in_(
                select(ContentItemTag.item_id).where(ContentItemTag.tag_id == tag_id)
            )
        )
    orders: dict[str, list[Any]] = {
        # 초안(공개 시각 없음)은 만든 시각으로 — 미리보기에서만 섞인다
        "latest": [
            func.coalesce(ContentItem.published_at, ContentItem.created_at).desc(),
            ContentItem.created_at.desc(),
        ],
        "title": [ContentItem.title, ContentItem.created_at],
    }
    order = orders.get(sort, [ContentItem.display_order, ContentItem.created_at])
    items = list(
        (
            await db.execute(
                select(ContentItem).where(*conditions).order_by(*order).limit(limit)
            )
        ).scalars()
    )
    if locale and locale != "ko" and items:
        items = await _translated(db, tenant.id, items, locale, statuses)
    if not include_drafts:
        # 공개본 · 새 초안 분리 (T-287) — 새 초안이 있으면 공개본 내용으로
        items = await _published(db, items)
    fields = list(
        (
            await db.execute(
                select(ContentTypeField)
                .where(
                    ContentTypeField.type_id == type_id,
                    ContentTypeField.deleted_at.is_(None),
                )
                .order_by(ContentTypeField.display_order)
            )
        ).scalars()
    )
    ref_keys = [f.field_key for f in fields if f.field_type == content_schema.REFERENCE]
    if preview is not None and preview.get("type_id") != str(type_id):
        preview = None
    datas = [item.data or {} for item in items]
    if preview is not None:
        datas.append(preview.get("data") or {})
    wanted = {
        i
        for data in datas
        for key in ref_keys
        for i in (data.get(key) or [])
        if isinstance(i, str)
    }
    refs = await content_schema.public_references(
        db, tenant.id, wanted, include_drafts=include_drafts
    )
    # 카테고리 이름 — 코드형 블록 묶음(고객사 · 파트너)에 쓴다 (T-347)
    category_ids = {item.category_id for item in items if item.category_id}
    category_names: dict[UUID, str] = {}
    if category_ids:
        rows = await db.execute(
            select(ContentCategory.id, ContentCategory.name).where(
                ContentCategory.id.in_(category_ids),
                ContentCategory.deleted_at.is_(None),
            )
        )
        category_names = {row.id: row.name for row in rows}
    result = [
        {
            "id": item.id,
            "title": item.title,
            "summary": item.summary,
            "thumbnail": item.thumbnail_url,
            "body": (item.body or []) if with_body else None,
            "fields": _public_fields(fields, item.data or {}, refs),
            "published_at": item.published_at,
            "is_draft": item.status == STATUS_DRAFT,
            "category": category_names.get(item.category_id, "")
            if item.category_id
            else "",
        }
        for item in items
    ]
    if preview is not None:
        result = _with_preview(result, preview, fields, refs, with_body, limit)
    return result


def _snap_category(snap: dict[str, Any], fallback: UUID | None) -> UUID | None:
    if "category_id" not in snap:
        return fallback
    try:
        return UUID(str(snap["category_id"])) if snap["category_id"] else None
    except ValueError:
        return None


def _with_preview(
    result: list[dict],
    preview: dict,
    fields: list[ContentTypeField],
    refs: dict,
    with_body: bool,
    limit: int,
) -> list[dict]:
    item_id = preview.get("item_id")
    view = {
        "id": UUID(item_id) if item_id else uuid4(),
        "title": preview.get("title") or "",
        "summary": preview.get("summary") or "",
        "thumbnail": preview.get("thumbnail_url"),
        "body": (preview.get("body") or []) if with_body else None,
        "fields": _public_fields(fields, preview.get("data") or {}, refs),
        "published_at": None,
        "is_draft": True,
        "is_preview": True,
    }
    for index, row in enumerate(result):
        if item_id and str(row["id"]) == item_id:
            view["published_at"] = row["published_at"]
            return [*result[:index], view, *result[index + 1 :]]
    return [view, *result][:limit]


async def _translated(
    db: AsyncSession,
    tenant_id: UUID,
    items: list[ContentItem],
    locale: str,
    statuses: list[str],
) -> list[ContentItem]:
    """언어 페이지 (T-285) — 그 언어로 공개한 번역이 있으면 번역, 없으면 원문 그대로."""
    rows = (
        await db.execute(
            select(ContentItem).where(
                ContentItem.tenant_id == tenant_id,
                ContentItem.source_item_id.in_([i.id for i in items]),
                ContentItem.locale == locale,
                ContentItem.deleted_at.is_(None),
                ContentItem.status.in_(statuses),
            )
        )
    ).scalars()
    by_source = {row.source_item_id: row for row in rows}
    return [by_source.get(item.id, item) for item in items]


async def _published(db: AsyncSession, items: list[Any]) -> list[Any]:
    """새 초안이 있는 공개 콘텐츠는 공개본 스냅샷으로 — ORM 행은 건드리지 않는다."""
    waiting = [i for i in items if content_version.has_draft(i)]
    if not waiting:
        return items
    versions = {
        v.id: v
        for v in (
            await db.execute(
                select(ContentVersion).where(
                    ContentVersion.id.in_([i.published_version_id for i in waiting])
                )
            )
        ).scalars()
    }
    shown: list[Any] = []
    for item in items:
        version = (
            versions.get(item.published_version_id)
            if content_version.has_draft(item)
            else None
        )
        if version is None:
            shown.append(item)
            continue
        snap = version.data or {}
        shown.append(
            SimpleNamespace(
                id=item.id,
                title=snap.get("title") or item.title,
                summary=snap.get("summary") or "",
                body=snap.get("body") or [],
                data=snap.get("data") or {},
                thumbnail_url=snap.get("thumbnail_url"),
                published_at=item.published_at,
                status=item.status,
                # 공개본의 카테고리 — 코드형 고객사 묶음(T-347)
                category_id=_snap_category(snap, item.category_id),
            )
        )
    return shown
