"""콘텐츠 항목 (T-254, 콘텐츠 관리 기획서 CM-01 · 02).

- 초안(DRAFT)은 필수 칸이 비어도 저장한다. 공개(PUBLISHED)로 바꿀 때 필수 칸을 검사하고
  처음 공개한 시각을 남긴다. 초안으로 되돌려도 그 시각은 그대로 둔다.
- 칸 값(data)은 유형 칸 정의로 서버가 검사한다 — 게시판 칸과 같은 함수.
  빈 값은 저장하지 않는다(칸 종류를 바꿀 수 있는지를 키로 판단하므로).
- 휴지통 · 복구만 있고 실제 삭제는 없다. 유형이 휴지통이면 복구할 수 없다.
"""

import re
from datetime import UTC, datetime
from typing import Any
from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy import (
    ColumnElement,
    String,
    Text,
    cast,
    delete,
    func,
    literal_column,
    or_,
    select,
)
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.content import (
    STATUS_DRAFT,
    STATUS_PUBLISHED,
    ContentCategory,
    ContentItem,
    ContentItemTag,
    ContentType,
    ContentTypeField,
    ReviewRequest,
)
from app.models.file import UploadedFile
from app.models.user import User
from app.schemas import rich_body
from app.schemas.content import (
    ContentCategoryApply,
    ContentItemClassify,
    ContentItemCreate,
    ContentItemUpdate,
    ContentSeo,
)
from app.services import (
    board_field,
    content_schema,
    content_section,
    content_version,
    team,
)
from app.services import content_taxonomy as taxonomy
from app.services.locales import DEFAULT_LOCALE

COPY_SUFFIX = " (복사본)"
MAX_TAGS = 20

MSG_NOT_FOUND = "콘텐츠를 찾을 수 없습니다."
MSG_TYPE_NOT_FOUND = "콘텐츠 유형을 찾을 수 없습니다."
MSG_TYPE_TRASHED = "유형이 휴지통에 있어 되살릴 수 없어요. 유형을 먼저 되살려 주세요."
MSG_UNKNOWN_FIELD = "없는 칸입니다. 화면을 새로 고쳐 주세요."
MSG_REQUIRED = "필수 칸입니다."
MSG_TYPE_INACTIVE = "꺼 둔 유형이라 새 콘텐츠를 만들 수 없어요. 유형을 먼저 켜 주세요."
MSG_RICH_FORMAT = "서식 글 값이 올바르지 않습니다."
RICH_TEXT = "RICH_TEXT"
VIDEO = "VIDEO"
FILE = "FILE"
RICH_TEXT_MAX = 5000
VIDEO_URL_MAX = 500
MSG_VIDEO = "유튜브 · 비메오 주소나 mp4 · webm 파일 주소(https://)를 넣어 주세요."
MSG_FILE_UNKNOWN = "올린 파일을 찾을 수 없어요. 파일을 다시 올려 주세요."
_UUID = re.compile(r"^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$")
_VIDEO_PATTERNS = (
    re.compile(
        r"^https://(?:www\.|m\.)?(?:youtube\.com/(?:watch\?v=|shorts/|embed/)"
        r"|youtu\.be/)[A-Za-z0-9_-]{6,20}(?:[?&#]\S*)?$"
    ),
    re.compile(
        r"^https://(?:www\.|player\.)?vimeo\.com/(?:video/)?\d{5,12}(?:[?#]\S*)?$"
    ),
    re.compile(r"^https://[^\s/]+/\S+\.(?:mp4|webm)(?:\?\S*)?$", re.IGNORECASE),
)
MSG_RICH_TOO_LONG = f"서식 글은 {RICH_TEXT_MAX}자까지 쓸 수 있어요."
MSG_ORDER_MISMATCH = "콘텐츠 목록이 바뀌었습니다. 화면을 새로 고쳐 주세요."


# 목록 필터 전용 — 열린 검토 요청이 있는 콘텐츠 (저장 상태가 아니다)
STATUS_IN_REVIEW = "IN_REVIEW"


def _now() -> datetime:
    return datetime.now(UTC)


def _invalid(message: str, field: str) -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_400_BAD_REQUEST,
        detail={"code": "VALIDATION_ERROR", "message": message, "field": field},
    )


def _not_found(message: str = MSG_NOT_FOUND) -> HTTPException:
    return HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=message)


# ── 유형 · 칸 ──────────────────────────────────────────────────────────────


async def _live_type(db: AsyncSession, tenant_id: UUID, type_id: UUID) -> ContentType:
    row = (
        await db.execute(
            select(ContentType).where(
                ContentType.tenant_id == tenant_id,
                ContentType.id == type_id,
                ContentType.deleted_at.is_(None),
            )
        )
    ).scalar_one_or_none()
    if row is None:
        raise _invalid(MSG_TYPE_NOT_FOUND, "type_id")
    return row


def _ensure_active(content_type: ContentType) -> None:
    """끈 유형에는 새 콘텐츠를 만들지 않는다 (T-277) — 있던 콘텐츠는 고칠 수 있다."""
    if not content_type.is_active:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={"code": "CONFLICT", "message": MSG_TYPE_INACTIVE},
        )


async def _fields(db: AsyncSession, type_id: UUID) -> list[ContentTypeField]:
    result = await db.execute(
        select(ContentTypeField)
        .where(
            ContentTypeField.type_id == type_id,
            ContentTypeField.deleted_at.is_(None),
        )
        .order_by(ContentTypeField.display_order)
    )
    return list(result.scalars())


def _clean_video(value: Any) -> str:
    """동영상 칸 (T-277) — 유튜브 · 비메오 주소 또는 mp4 · webm 파일 주소."""
    if not isinstance(value, str):
        raise ValueError(MSG_VIDEO)
    url = value.strip()
    if len(url) > VIDEO_URL_MAX or not any(p.match(url) for p in _VIDEO_PATTERNS):
        raise ValueError(MSG_VIDEO)
    return url


def _clean_file(value: Any) -> dict[str, str]:
    """파일 칸 (T-277) — 올린 파일 id. 이름 · 주소 · 크기는 저장할 때 서버가 채운다."""
    file_id = value.get("id") if isinstance(value, dict) else None
    if not isinstance(file_id, str) or not _UUID.match(file_id):
        raise ValueError(MSG_FILE_UNKNOWN)
    return {"id": file_id}


def clean_field_value(field: ContentTypeField, value: Any) -> Any:
    """칸 값 검사 — 서식 글 · 동영상 · 파일(T-277) · 참조 · 반복 그룹(T-278)은 콘텐츠
    칸만, 그 밖은 게시판 칸."""
    if field.field_type == content_schema.REFERENCE:
        return content_schema.clean_reference(field, value)
    if field.field_type == content_schema.GROUP:
        return content_schema.clean_group(field, value)
    if field.field_type == VIDEO:
        return _clean_video(value)
    if field.field_type == FILE:
        return _clean_file(value)
    if field.field_type == RICH_TEXT:
        if not isinstance(value, list):
            raise ValueError(MSG_RICH_FORMAT)
        nodes = rich_body.clean_body(value)
        if len(rich_body.body_summary(nodes, RICH_TEXT_MAX + 1)) > RICH_TEXT_MAX:
            raise ValueError(MSG_RICH_TOO_LONG)
        # 글자 없이 빈 문단만 있으면 빈 값
        return nodes if rich_body.body_summary(nodes, 1) or _has_media(nodes) else []
    return board_field.clean_value(field.field_type, field.field_options, value)


def _has_media(nodes: list[Any]) -> bool:
    return rich_body.first_image(nodes) is not None


async def _resolve_files(
    db: AsyncSession,
    tenant_id: UUID,
    fields: list[ContentTypeField],
    data: dict[str, Any],
) -> None:
    """파일 칸 값을 이 사업체가 올린 파일로 채운다 — 모르는 파일은 400 (T-277)."""
    keys = [f.field_key for f in fields if f.field_type == FILE and f.field_key in data]
    if not keys:
        return
    ids = {UUID(data[k]["id"]) for k in keys}
    files = {
        f.id: f
        for f in (
            await db.execute(
                select(UploadedFile).where(
                    UploadedFile.tenant_id == tenant_id, UploadedFile.id.in_(ids)
                )
            )
        ).scalars()
    }
    for key in keys:
        found = files.get(UUID(data[key]["id"]))
        if found is None:
            raise _invalid(MSG_FILE_UNKNOWN, f"data.{key}")
        data[key] = {
            "id": str(found.id),
            "name": found.file_name,
            "url": found.file_url,
            "size": found.file_size,
            "content_type": found.mime_type,
        }


async def _check_references(
    db: AsyncSession,
    tenant_id: UUID,
    fields: list[ContentTypeField],
    data: dict[str, Any],
    keys: set[str],
    item_id: UUID | None = None,
) -> None:
    """보낸 참조 칸 값 (T-278) — 고른 유형의 휴지통 밖 콘텐츠만, 자기 자신은 안 된다."""
    wrong = await content_schema.check_references(
        db, tenant_id, fields, data, keys, item_id
    )
    if wrong:
        raise _invalid(wrong[1], f"data.{wrong[0]}")


def _merge_data(
    fields: list[ContentTypeField], stored: dict[str, Any], incoming: dict[str, Any]
) -> dict[str, Any]:
    """보낸 칸만 검사해 합친다 — 빈 값은 그 칸을 비운다. 지운 칸의 값은 남긴다."""
    by_key = {f.field_key: f for f in fields}
    merged = dict(stored)
    for key, value in incoming.items():
        field = by_key.get(key)
        if field is None:
            raise _invalid(MSG_UNKNOWN_FIELD, f"data.{key}")
        cleaned = None
        if not board_field.is_empty(value):
            try:
                cleaned = clean_field_value(field, value)
            except ValueError as e:
                raise _invalid(str(e), f"data.{key}") from e
        if board_field.is_empty(cleaned):
            merged.pop(key, None)
        else:
            merged[key] = cleaned
    return merged


def _check_required(fields: list[ContentTypeField], data: dict[str, Any]) -> None:
    for field in fields:
        if field.is_required and field.field_key not in data:
            raise _invalid(MSG_REQUIRED, f"data.{field.field_key}")


def _missing_required(fields: list[ContentTypeField], data: dict[str, Any]) -> bool:
    return any(f.is_required and f.field_key not in data for f in fields)


def _clean_thumbnail(value: str | None) -> str | None:
    if board_field.is_empty(value):
        return None
    try:
        return str(board_field.clean_value("IMAGE", {}, value))
    except ValueError as e:
        raise _invalid(str(e), "thumbnail_url") from e


def clean_seo(seo: ContentSeo | None) -> dict[str, Any]:
    """SEO 메타 (T-279) — 빈 값은 빼고 저장한다. 공유 이미지는 대표 사진과 같은 검사."""
    if seo is None:
        return {}
    result: dict[str, Any] = {}
    title = seo.title.strip()
    description = " ".join(seo.description.split())
    if title:
        result["title"] = title
    if description:
        result["description"] = description
    if not board_field.is_empty(seo.image):
        try:
            result["image"] = str(board_field.clean_value("IMAGE", {}, seo.image))
        except ValueError as e:
            raise _invalid(str(e), "seo.image") from e
    if seo.noindex:
        result["noindex"] = True
    return result


def _set_status(item: ContentItem, target: str) -> None:
    item.status = target
    if target == STATUS_PUBLISHED and item.published_at is None:
        item.published_at = _now()


# ── 읽기 ──────────────────────────────────────────────────────────────────


async def _get(
    db: AsyncSession, tenant_id: UUID, item_id: UUID, *, include_deleted: bool = False
) -> ContentItem:
    conditions = [ContentItem.tenant_id == tenant_id, ContentItem.id == item_id]
    if not include_deleted:
        conditions.append(ContentItem.deleted_at.is_(None))
    row = (
        await db.execute(select(ContentItem).where(*conditions))
    ).scalar_one_or_none()
    if row is None:
        raise _not_found()
    return row


async def get_item(db: AsyncSession, tenant_id: UUID, item_id: UUID) -> ContentItem:
    """휴지통 밖 항목 — 없으면 404 (사용 위치 API 가 쓴다)."""
    return await _get(db, tenant_id, item_id)


async def _views(db: AsyncSession, rows: list[ContentItem]) -> list[dict]:
    if not rows:
        return []
    type_ids = {r.type_id for r in rows}
    types = {
        t.id: t
        for t in (
            await db.execute(select(ContentType).where(ContentType.id.in_(type_ids)))
        ).scalars()
    }
    category_ids = {r.category_id for r in rows if r.category_id}
    categories: dict[UUID, str] = {}
    if category_ids:
        categories = {
            row[0]: row[1]
            for row in (
                await db.execute(
                    select(ContentCategory.id, ContentCategory.name).where(
                        ContentCategory.id.in_(category_ids),
                        ContentCategory.deleted_at.is_(None),
                    )
                )
            ).all()
        }
    tags = await taxonomy.item_tags(db, [r.id for r in rows])
    views = []
    for r in rows:
        content_type = types[r.type_id]
        views.append(
            {
                "id": r.id,
                "type": {
                    "id": content_type.id,
                    "type_key": content_type.type_key,
                    "name": content_type.name,
                },
                "category_id": r.category_id if r.category_id in categories else None,
                "category_name": categories.get(r.category_id)
                if r.category_id
                else None,
                "title": r.title,
                "summary": r.summary,
                "body": r.body or [],
                "data": r.data or {},
                "thumbnail_url": r.thumbnail_url,
                "seo": r.seo or {},
                "status": r.status,
                "published_at": r.published_at,
                # 공개 중인데 공개본과 다른 새 초안 (T-287)
                "has_draft": content_version.has_draft(r),
                "display_order": r.display_order,
                "tags": tags[r.id],
                "created_at": r.created_at,
                "updated_at": r.updated_at,
                "deleted_at": r.deleted_at,
            }
        )
    return views


async def get_item_view(db: AsyncSession, tenant_id: UUID, item_id: UUID) -> dict:
    row = await _get(db, tenant_id, item_id, include_deleted=True)
    return (await _views(db, [row]))[0]


def _contains(column: Any, q: str) -> ColumnElement[bool]:
    escaped = q.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
    return column.ilike(f"%{escaped}%", escape="\\")


# 본문 검색 (T-279, CM-01) — 서식 글의 글자 · 칸의 글자 값만 (칸 이름 · 서식은 빼고)
_BODY_TEXT: Any = literal_column("'strict $.**.text'::jsonpath")
_DATA_TEXT: Any = literal_column("'strict $.** ? (@.type() == \"string\")'::jsonpath")


def _body_text(column: Any) -> Any:
    return cast(func.jsonb_path_query_array(column, _BODY_TEXT), Text)


def _data_text(column: Any) -> Any:
    return cast(func.jsonb_path_query_array(column, _DATA_TEXT), Text)


def _strings(value: Any, *, key: str | None = None) -> list[str]:
    """JSON 안의 글자 값 — key 를 주면 그 이름의 값만 (본문의 text)."""
    if isinstance(value, str):
        return [] if key else [value]
    if isinstance(value, list):
        return [s for v in value for s in _strings(v, key=key)]
    if isinstance(value, dict):
        found: list[str] = []
        for k, v in value.items():
            if key and k == key and isinstance(v, str):
                found.append(v)
            else:
                found.extend(_strings(v, key=key))
        return found
    return []


def _matched(view: dict, q: str) -> list[str]:
    needle = q.casefold()

    def has(texts: list[str]) -> bool:
        return any(needle in t.casefold() for t in texts)

    places = []
    if has([view["title"]]):
        places.append("title")
    if has([view["summary"]]):
        places.append("summary")
    if has(_strings(view["body"], key="text")):
        places.append("body")
    if has(_strings(view["data"])):
        places.append("fields")
    return places


async def list_items(
    db: AsyncSession,
    tenant_id: UUID,
    *,
    page: int,
    size: int,
    type_id: UUID | None = None,
    status_filter: str | None = None,
    category_id: UUID | None = None,
    tag_id: UUID | None = None,
    q: str | None = None,
    trash: bool = False,
) -> dict:
    """목록 — 정해 둔 순서(유형 · 순서), 휴지통은 지운 순. 상태별 수는 필터 전 기준."""
    # 원문만 — 번역(T-285)은 다국어 콘텐츠 화면에서
    base: list[Any] = [
        ContentItem.tenant_id == tenant_id,
        ContentItem.locale == DEFAULT_LOCALE,
    ]
    if type_id is not None:
        base.append(ContentItem.type_id == type_id)
    # 검토중 (T-292, 원본 CM-01 [검토중] 탭) — 열린 검토 요청(대기 · 승인)이 있는 콘텐츠
    in_review = cast(ContentItem.id, String).in_(
        select(ReviewRequest.target_key).where(
            ReviewRequest.tenant_id == tenant_id,
            ReviewRequest.target_kind == "content_item",
            ReviewRequest.status.in_(("pending", "approved")),
        )
    )
    counts_row = (
        await db.execute(
            select(
                func.count().filter(ContentItem.deleted_at.is_(None)),
                func.count().filter(
                    ContentItem.deleted_at.is_(None),
                    ContentItem.status == STATUS_PUBLISHED,
                ),
                func.count().filter(
                    ContentItem.deleted_at.is_(None),
                    ContentItem.status == STATUS_DRAFT,
                ),
                func.count().filter(ContentItem.deleted_at.is_not(None)),
                func.count().filter(ContentItem.deleted_at.is_(None), in_review),
            ).where(*base)
        )
    ).one()
    conditions = list(base)
    conditions.append(
        ContentItem.deleted_at.is_not(None)
        if trash
        else ContentItem.deleted_at.is_(None)
    )
    if status_filter == STATUS_IN_REVIEW:
        conditions.append(in_review)
    elif status_filter:
        conditions.append(ContentItem.status == status_filter)
    if category_id is not None:
        # 맨 위 카테고리를 고르면 하위 카테고리 항목도
        children = select(ContentCategory.id).where(
            ContentCategory.parent_id == category_id
        )
        conditions.append(
            or_(
                ContentItem.category_id == category_id,
                ContentItem.category_id.in_(children),
            )
        )
    if tag_id is not None:
        conditions.append(
            ContentItem.id.in_(
                select(ContentItemTag.item_id).where(ContentItemTag.tag_id == tag_id)
            )
        )
    if q:
        conditions.append(
            or_(
                _contains(ContentItem.title, q),
                _contains(ContentItem.summary, q),
                _contains(_body_text(ContentItem.body), q),
                _contains(_data_text(ContentItem.data), q),
            )
        )
    total = (
        await db.execute(
            select(func.count()).select_from(ContentItem).where(*conditions)
        )
    ).scalar_one()
    order = (
        [ContentItem.deleted_at.desc()]
        if trash
        else [ContentItem.type_id, ContentItem.display_order, ContentItem.created_at]
    )
    rows = list(
        (
            await db.execute(
                select(ContentItem)
                .where(*conditions)
                .order_by(*order)
                .offset((page - 1) * size)
                .limit(size)
            )
        ).scalars()
    )
    views = await _views(db, rows)
    if q:
        for view in views:
            view["matched"] = _matched(view, q)
    return {
        "items": views,
        "total": int(total),
        "page": page,
        "size": size,
        "counts": {
            "all": int(counts_row[0]),
            "published": int(counts_row[1]),
            "draft": int(counts_row[2]),
            "trash": int(counts_row[3]),
            "review": int(counts_row[4]),
        },
    }


# ── 쓰기 ──────────────────────────────────────────────────────────────────


async def _next_order(db: AsyncSession, type_id: UUID) -> int:
    current = (
        await db.execute(
            select(func.max(ContentItem.display_order)).where(
                ContentItem.type_id == type_id
            )
        )
    ).scalar()
    return 0 if current is None else current + 1


async def create_item(
    db: AsyncSession, user: User, tenant_id: UUID, body: ContentItemCreate
) -> dict:
    content_type = await _live_type(db, tenant_id, body.type_id)
    _ensure_active(content_type)
    if body.status == STATUS_PUBLISHED:
        # 승인 흐름(T-286)이면 공개 저장은 발행자 · 관리자만
        await team.ensure_can_publish(db, user)
    fields = await _fields(db, content_type.id)
    data = _merge_data(fields, {}, body.data)
    await _resolve_files(db, tenant_id, fields, data)
    await _check_references(db, tenant_id, fields, data, set(body.data))
    for field in fields:
        if field.field_key not in body.data and field.default_value is not None:
            data[field.field_key] = field.default_value
    if body.status == STATUS_PUBLISHED:
        _check_required(fields, data)
    await taxonomy.ensure_category(db, tenant_id, content_type.id, body.category_id)
    item = ContentItem(
        tenant_id=tenant_id,
        type_id=content_type.id,
        category_id=body.category_id,
        title=body.title,
        summary=body.summary.strip(),
        body=body.body,
        data=data,
        thumbnail_url=_clean_thumbnail(body.thumbnail_url),
        seo=clean_seo(body.seo),
        display_order=await _next_order(db, content_type.id),
        created_by=user.id,
        updated_by=user.id,
    )
    _set_status(item, body.status)
    db.add(item)
    await db.flush()
    tags = await taxonomy.resolve_tags(db, tenant_id, body.tags)
    await taxonomy.set_item_tags(db, tenant_id, item.id, tags)
    await content_version.record(db, item, author_id=user.id)
    await db.commit()
    await content_section.purge(db, tenant_id)
    return await get_item_view(db, tenant_id, item.id)


async def update_item(
    db: AsyncSession,
    user: User,
    tenant_id: UUID,
    item_id: UUID,
    body: ContentItemUpdate,
) -> dict:
    """보낸 값만 — 공개 상태로 남거나 바뀌면 필수 칸을 검사한다."""
    item = await _get(db, tenant_id, item_id)
    sent = body.model_fields_set
    # 공개 · 공개 취소는 발행 권한(승인 흐름이면 발행자 · 관리자) — 공개 중인 콘텐츠를
    # 발행 권한 없이 고치면 새 초안으로만(공개본 그대로, T-287)
    if (body.status or item.status) != item.status:
        await team.ensure_can_publish(db, user)
    publish = await team.can_publish(db, user)
    fields = await _fields(db, item.type_id)
    data = _merge_data(fields, item.data or {}, body.data or {})
    await _resolve_files(db, tenant_id, fields, data)
    await _check_references(db, tenant_id, fields, data, set(body.data or {}), item.id)
    target = body.status or item.status
    if target == STATUS_PUBLISHED:
        _check_required(fields, data)
    if "category_id" in sent:
        await taxonomy.ensure_category(db, tenant_id, item.type_id, body.category_id)
        item.category_id = body.category_id
    if body.title is not None:
        item.title = body.title
    if body.summary is not None:
        item.summary = body.summary.strip()
    if body.body is not None:
        item.body = body.body
    if "thumbnail_url" in sent:
        item.thumbnail_url = _clean_thumbnail(body.thumbnail_url)
    if "seo" in sent:
        item.seo = clean_seo(body.seo)
    item.data = data
    _set_status(item, target)
    item.updated_by = user.id
    if body.tags is not None:
        tags = await taxonomy.resolve_tags(db, tenant_id, body.tags)
        await taxonomy.set_item_tags(db, tenant_id, item.id, tags)
    await content_version.record(db, item, author_id=user.id, publish=publish)
    await db.commit()
    await content_section.purge(db, tenant_id)
    return await get_item_view(db, tenant_id, item.id)


async def publish_draft(
    db: AsyncSession, user: User, tenant_id: UUID, item_id: UUID
) -> dict:
    """새 초안을 공개본으로 (T-287) — 발행 권한(승인 흐름이면 발행자 · 관리자)."""
    await team.ensure_can_publish(db, user)
    item = await _get(db, tenant_id, item_id)
    if item.status != STATUS_PUBLISHED:
        _check_required(await _fields(db, item.type_id), item.data or {})
        _set_status(item, STATUS_PUBLISHED)
    item.published_version_id = item.current_version_id
    item.updated_by = user.id
    await db.commit()
    await content_section.purge(db, tenant_id)
    return await get_item_view(db, tenant_id, item.id)


async def delete_item(db: AsyncSession, tenant_id: UUID, item_id: UUID) -> None:
    item = await _get(db, tenant_id, item_id)
    item.deleted_at = _now()
    await db.commit()
    await content_section.purge(db, tenant_id)


async def restore_item(db: AsyncSession, tenant_id: UUID, item_id: UUID) -> dict:
    item = await _get(db, tenant_id, item_id, include_deleted=True)
    if item.deleted_at is not None:
        content_type = await db.get(ContentType, item.type_id)
        if content_type is None or content_type.deleted_at is not None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail={"code": "CONFLICT", "message": MSG_TYPE_TRASHED},
            )
        item.deleted_at = None
        await db.commit()
        await content_section.purge(db, tenant_id)
    await content_section.purge(db, tenant_id)
    return await get_item_view(db, tenant_id, item.id)


async def duplicate_item(
    db: AsyncSession, user: User, tenant_id: UUID, item_id: UUID
) -> dict:
    """같은 유형에 초안으로 — 제목 뒤에 '(복사본)', 태그 · 카테고리도 그대로."""
    source = await _get(db, tenant_id, item_id)
    _ensure_active(await _live_type(db, tenant_id, source.type_id))
    title = source.title[: 100 - len(COPY_SUFFIX)] + COPY_SUFFIX
    copy = ContentItem(
        tenant_id=tenant_id,
        type_id=source.type_id,
        category_id=source.category_id,
        title=title,
        summary=source.summary,
        body=source.body,
        data=dict(source.data or {}),
        thumbnail_url=source.thumbnail_url,
        seo=dict(source.seo or {}),
        status=STATUS_DRAFT,
        display_order=await _next_order(db, source.type_id),
        created_by=user.id,
        updated_by=user.id,
    )
    db.add(copy)
    await db.flush()
    tag_ids = (await taxonomy.item_tags(db, [source.id]))[source.id]
    for tag in tag_ids:
        db.add(ContentItemTag(tenant_id=tenant_id, item_id=copy.id, tag_id=tag["id"]))
    await content_version.record(db, copy, author_id=user.id)
    await db.commit()
    await content_section.purge(db, tenant_id)
    return await get_item_view(db, tenant_id, copy.id)


async def bulk_update(
    db: AsyncSession, user: User, tenant_id: UUID, ids: list[UUID], action: str
) -> dict:
    """여러 개 공개 · 초안 · 휴지통 · 복구 — 필수 칸이 빈 항목은 공개하지 않는다."""
    if action in ("publish", "draft"):
        await team.ensure_can_publish(db, user)
    trash_view = action == "restore"
    rows = list(
        (
            await db.execute(
                select(ContentItem).where(
                    ContentItem.tenant_id == tenant_id,
                    ContentItem.id.in_(ids),
                    ContentItem.deleted_at.is_not(None)
                    if trash_view
                    else ContentItem.deleted_at.is_(None),
                )
            )
        ).scalars()
    )
    changed = 0
    skipped: list[UUID] = []
    fields_cache: dict[UUID, list[ContentTypeField]] = {}
    live_types: set[UUID] = set()
    if trash_view:
        live_types = set(
            (
                await db.execute(
                    select(ContentType.id).where(
                        ContentType.tenant_id == tenant_id,
                        ContentType.deleted_at.is_(None),
                    )
                )
            ).scalars()
        )
    now = _now()
    for item in rows:
        if action == "publish":
            if item.type_id not in fields_cache:
                fields_cache[item.type_id] = await _fields(db, item.type_id)
            if _missing_required(fields_cache[item.type_id], item.data or {}):
                skipped.append(item.id)
                continue
            _set_status(item, STATUS_PUBLISHED)
            await content_version.record(db, item, author_id=user.id)
        elif action == "draft":
            _set_status(item, STATUS_DRAFT)
            await content_version.record(db, item, author_id=user.id)
        elif action == "trash":
            item.deleted_at = now
        else:
            if item.type_id not in live_types:
                skipped.append(item.id)
                continue
            item.deleted_at = None
        item.updated_by = user.id
        changed += 1
    await db.commit()
    await content_section.purge(db, tenant_id)
    return {"changed": changed, "skipped": skipped}


async def classify_items(
    db: AsyncSession, user: User, tenant_id: UUID, body: ContentItemClassify
) -> dict:
    """일괄 분류 (T-279, CM-01) — 카테고리 바꾸기 · 태그 더하기 · 빼기.

    카테고리는 그 유형 것이어야 한다 — 다른 유형 항목은 건너뛴다(skipped).
    태그가 20개를 넘게 되는 항목도 건너뛴다. 바뀐 항목만 새 버전.
    """
    rows = list(
        (
            await db.execute(
                select(ContentItem).where(
                    ContentItem.tenant_id == tenant_id,
                    ContentItem.id.in_(body.ids),
                    ContentItem.deleted_at.is_(None),
                )
            )
        ).scalars()
    )
    category_type: UUID | None = None
    if body.change_category and body.category_id is not None:
        category_type = (
            await db.execute(
                select(ContentCategory.type_id).where(
                    ContentCategory.tenant_id == tenant_id,
                    ContentCategory.id == body.category_id,
                    ContentCategory.deleted_at.is_(None),
                )
            )
        ).scalar_one_or_none()
        if category_type is None:
            raise _invalid(taxonomy.MSG_CATEGORY_NOT_FOUND, "category_id")
    added = await taxonomy.resolve_tags(db, tenant_id, body.add_tags)
    removed = set(body.remove_tag_ids)
    current_tags = await taxonomy.item_tags(db, [r.id for r in rows])
    changed = 0
    skipped: list[UUID] = []
    for item in rows:
        if category_type is not None and item.type_id != category_type:
            skipped.append(item.id)
            continue
        before = [t["id"] for t in current_tags[item.id]]
        after = [t for t in before if t not in removed]
        after += [t.id for t in added if t.id not in after]
        if len(after) > MAX_TAGS:
            skipped.append(item.id)
            continue
        touched = False
        if body.change_category and item.category_id != body.category_id:
            item.category_id = body.category_id
            touched = True
        if after != before:
            await db.execute(
                delete(ContentItemTag).where(ContentItemTag.item_id == item.id)
            )
            for tag_id in after:
                db.add(
                    ContentItemTag(tenant_id=tenant_id, item_id=item.id, tag_id=tag_id)
                )
            touched = True
        if touched:
            item.updated_by = user.id
            await content_version.record(db, item, author_id=user.id)
            changed += 1
    await db.commit()
    await content_section.purge(db, tenant_id)
    return {"changed": changed, "skipped": skipped}


async def apply_category_suggestions(
    db: AsyncSession,
    user: User,
    tenant_id: UUID,
    type_id: UUID,
    body: ContentCategoryApply,
) -> dict:
    """AI 분류 제안 적용 (T-281, CM-05) — 새 카테고리를 만들고 콘텐츠에 붙인다.

    한 번에 전부(하나라도 규칙에 어긋나면 아무것도 안 바뀜). 새 이름이 이미 있으면
    그것을 쓴다(같은 이름 여러 줄도 한 번만 만든다). 그 유형 · 휴지통 밖 콘텐츠만,
    바뀐 것만 새 버전.
    """
    rows = await taxonomy.categories_of(db, tenant_id, type_id)
    by_id = {r.id: r for r in rows}
    created: list[str] = []
    targets: dict[UUID, UUID] = {}
    for line in body.assignments:
        if line.category_id is not None:
            if line.category_id not in by_id:
                raise _invalid(taxonomy.MSG_CATEGORY_NOT_FOUND, "category_id")
            targets[line.item_id] = line.category_id
            continue
        name = (line.new_name or "").strip()
        same = next(
            (r for r in rows if taxonomy.same_name(r.name) == taxonomy.same_name(name)),
            None,
        )
        if same is None:
            same = await taxonomy.add_category(
                db, rows, tenant_id, type_id, name, line.parent_id
            )
            by_id[same.id] = same
            created.append(same.name)
        targets[line.item_id] = same.id
    items = {
        r.id: r
        for r in (
            await db.execute(
                select(ContentItem).where(
                    ContentItem.tenant_id == tenant_id,
                    ContentItem.type_id == type_id,
                    ContentItem.id.in_(list(targets)),
                    ContentItem.deleted_at.is_(None),
                )
            )
        ).scalars()
    }
    changed = 0
    skipped = [item_id for item_id in targets if item_id not in items]
    for item_id, category_id in targets.items():
        item = items.get(item_id)
        if item is None or item.category_id == category_id:
            continue
        item.category_id = category_id
        item.updated_by = user.id
        await content_version.record(db, item, author_id=user.id)
        changed += 1
    await db.commit()
    if changed or created:
        await content_section.purge(db, tenant_id)
    return {"changed": changed, "created": created, "skipped": skipped}


async def reorder_items(
    db: AsyncSession, tenant_id: UUID, type_id: UUID, ids: list[UUID]
) -> None:
    """한 유형 안의 순서 — 휴지통 밖 항목 전부가 한 번씩."""
    result = await db.execute(
        select(ContentItem).where(
            ContentItem.tenant_id == tenant_id,
            ContentItem.type_id == type_id,
            ContentItem.deleted_at.is_(None),
            ContentItem.locale == DEFAULT_LOCALE,
        )
    )
    rows = {r.id: r for r in result.scalars()}
    if set(ids) != set(rows) or len(ids) != len(rows):
        raise _invalid(MSG_ORDER_MISMATCH, "ids")
    for order, item_id in enumerate(ids):
        rows[item_id].display_order = order
    await db.commit()
    await content_section.purge(db, tenant_id)
