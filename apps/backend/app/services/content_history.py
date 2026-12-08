"""콘텐츠 버전 이력 · 서버 자동저장 · 되돌리기 (T-279, V3-15 · 원본 CM-01 · 02).

- 자동저장: 저장한 콘텐츠를 편집하는 동안 폼 내용을 `autosave` 버전으로 보관한다.
  공개 내용 · 지금 버전 포인터는 그대로다. 같은 사람이 이어서 자동저장하면 새 줄을
  만들지 않고 그 줄을 고친다. 편집기를 다시 열면 '저장한 내용보다 새 자동저장'을
  불러올지 묻는다. 버리면 memo 에 표시하고 다시 묻지 않는다.
- 되돌리기: 그 버전 내용을 지금 칸 구성에 맞춰 다시 저장한다(`rollback` 버전).
  지금 칸 구성에 맞지 않는 칸 값은 비우고 memo 에 남긴다. 자동저장 버전은 되돌리기
  대신 편집기에서 불러온다.
"""

import json
from datetime import UTC, datetime
from typing import Any
from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.content import (
    ContentCategory,
    ContentItem,
    ContentItemTag,
    ContentTag,
    ContentTypeField,
    ContentVersion,
)
from app.models.user import User
from app.schemas import rich_body
from app.schemas.content import ContentItemDraft
from app.services import (
    content_item,
    content_schema,
    content_section,
    content_version,
    team,
)

DISCARDED = "discarded"
AUTOSAVE_MAX_BYTES = 200_000
TEXT_MAX = 300

MSG_VERSION_NOT_FOUND = "버전을 찾을 수 없습니다."
MSG_ROLLBACK_AUTOSAVE = "자동저장 버전은 편집 화면에서 [불러오기]로 가져와 주세요."
MSG_ROLLBACK_SAME = "지금 내용과 같은 버전이에요."
MSG_ROLLBACK_REQUIRED = (
    "이 버전으로 되돌리면 필수 칸이 비어요. 초안으로 바꾼 뒤 되돌려 주세요."
)
MSG_AUTOSAVE_TOO_BIG = "자동저장할 내용이 너무 커요. [저장]으로 저장해 주세요."

BASE_LABELS = {
    "title": "제목",
    "summary": "요약",
    "body": "본문",
    "thumbnail_url": "대표 사진",
    "category_id": "카테고리",
    "tag_ids": "태그",
    "seo": "SEO",
}


def _invalid(message: str, field: str | None = None) -> HTTPException:
    detail: dict[str, Any] = {"code": "VALIDATION_ERROR", "message": message}
    if field:
        detail["field"] = field
    return HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=detail)


async def _versions(
    db: AsyncSession, item_id: UUID
) -> list[tuple[ContentVersion, str | None]]:
    """최근 버전부터 (버전, 작성자 이메일)."""
    result = await db.execute(
        select(ContentVersion, User.email)
        .outerjoin(User, User.id == ContentVersion.author_id)
        .where(ContentVersion.item_id == item_id)
        .order_by(ContentVersion.version.desc())
    )
    return [(v, email) for v, email in result.all()]


def _current_number(
    versions: list[tuple[ContentVersion, str | None]], item: ContentItem
) -> int:
    for v, _ in versions:
        if v.id == item.current_version_id:
            return v.version
    return 0


def _pending(
    versions: list[tuple[ContentVersion, str | None]], item: ContentItem
) -> tuple[ContentVersion, str | None] | None:
    """저장한 내용보다 새 자동저장 — 맨 위 버전이 버리지 않은 자동저장일 때."""
    if not versions:
        return None
    latest, email = versions[0]
    if (
        latest.source == content_version.SOURCE_AUTOSAVE
        and latest.memo != DISCARDED
        and latest.version > _current_number(versions, item)
    ):
        return latest, email
    return None


# ── 글자로 보이기 (비교) ────────────────────────────────────────────────────


def _short(text: str) -> str:
    text = " ".join(text.split())
    return text if len(text) <= TEXT_MAX else text[: TEXT_MAX - 1] + "…"


def _field_text(field: ContentTypeField | None, value: Any) -> str:
    if value is None or value == "" or value == [] or value == {}:
        return ""
    field_type = field.field_type if field else ""
    if field_type == content_item.RICH_TEXT and isinstance(value, list):
        return _short(rich_body.body_summary(value, TEXT_MAX))
    if field_type == content_schema.GROUP and isinstance(value, list):
        return f"{len(value)}줄"
    if field_type == content_schema.REFERENCE and isinstance(value, list):
        return f"콘텐츠 {len(value)}개"
    if field_type == content_item.FILE and isinstance(value, dict):
        return str(value.get("name") or "파일")
    choices = {
        str(c.get("value")): str(c.get("label"))
        for c in ((field.field_options or {}).get("choices") or [] if field else [])
        if isinstance(c, dict)
    }
    if isinstance(value, bool):
        return "예" if value else "아니요"
    if isinstance(value, list):
        return ", ".join(choices.get(str(v), str(v)) for v in value)
    if isinstance(value, dict):
        return _short(json.dumps(value, ensure_ascii=False))
    return _short(choices.get(str(value), str(value)))


def _seo_text(seo: Any) -> str:
    if not isinstance(seo, dict) or not seo:
        return ""
    parts = []
    if seo.get("title"):
        parts.append(f"제목: {seo['title']}")
    if seo.get("description"):
        parts.append(f"설명: {seo['description']}")
    if seo.get("image"):
        parts.append("공유 이미지")
    if seo.get("noindex"):
        parts.append("검색 제외")
    return _short(" · ".join(parts))


class _Names:
    """카테고리 · 태그 id → 이름 (지운 것도)."""

    def __init__(self, categories: dict[str, str], tags: dict[str, str]) -> None:
        self.categories = categories
        self.tags = tags

    @classmethod
    async def load(cls, db: AsyncSession, snapshots: list[dict]) -> "_Names":
        category_ids = {s.get("category_id") for s in snapshots} - {None}
        tag_ids = {t for s in snapshots for t in s.get("tag_ids") or []}
        categories: dict[str, str] = {}
        tags: dict[str, str] = {}
        if category_ids:
            rows = await db.execute(
                select(ContentCategory.id, ContentCategory.name).where(
                    ContentCategory.id.in_([UUID(c) for c in category_ids])
                )
            )
            categories = {str(i): n for i, n in rows.all()}
        if tag_ids:
            rows = await db.execute(
                select(ContentTag.id, ContentTag.name).where(
                    ContentTag.id.in_([UUID(t) for t in tag_ids])
                )
            )
            tags = {str(i): n for i, n in rows.all()}
        return cls(categories, tags)


def _text(
    key: str, snap: dict, fields: dict[str, ContentTypeField], names: _Names
) -> str:
    if key.startswith("data."):
        field_key = key[5:]
        value = (snap.get("data") or {}).get(field_key)
        return _field_text(fields.get(field_key), value)
    value = snap.get(key)
    if key == "body":
        return _short(rich_body.body_summary(value or [], TEXT_MAX))
    if key == "category_id":
        return names.categories.get(value, "") if value else ""
    if key == "tag_ids":
        return ", ".join(sorted(names.tags.get(t, "") for t in value or []))
    if key == "seo":
        return _seo_text(value)
    return _short(str(value or ""))


def _keys(a: dict, b: dict) -> list[str]:
    """두 스냅샷에서 달라진 곳 — 제목 · 요약 · 본문 · 칸 · 사진 · 분류 · SEO."""
    changed = []
    for key in ("title", "summary", "body"):
        if (a.get(key) or None) != (b.get(key) or None):
            changed.append(key)
    data_a, data_b = a.get("data") or {}, b.get("data") or {}
    for field_key in list(dict.fromkeys([*data_a, *data_b])):
        if data_a.get(field_key) != data_b.get(field_key):
            changed.append(f"data.{field_key}")
    for key in ("thumbnail_url", "category_id", "tag_ids", "seo"):
        if (a.get(key) or None) != (b.get(key) or None):
            changed.append(key)
    return changed


def _label(key: str, fields: dict[str, ContentTypeField]) -> str:
    if key.startswith("data."):
        field = fields.get(key[5:])
        return field.label if field else f"{key[5:]} (지운 칸)"
    return BASE_LABELS.get(key, key)


async def _field_map(db: AsyncSession, type_id: UUID) -> dict[str, ContentTypeField]:
    result = await db.execute(
        select(ContentTypeField).where(ContentTypeField.type_id == type_id)
    )
    # 지운 칸은 이름만 쓰고, 같은 키가 다시 생겼으면 살아 있는 쪽
    found: dict[str, ContentTypeField] = {}
    for f in result.scalars():
        if f.field_key not in found or f.deleted_at is None:
            found[f.field_key] = f
    return found


# ── 이력 ──────────────────────────────────────────────────────────────────


async def list_history(db: AsyncSession, tenant_id: UUID, item_id: UUID) -> dict:
    item = await content_item.get_item(db, tenant_id, item_id)
    versions = await _versions(db, item.id)
    fields = await _field_map(db, item.type_id)
    summaries = []
    for index, (v, email) in enumerate(versions):
        previous = versions[index + 1][0].data if index + 1 < len(versions) else None
        changed = (
            [_label(k, fields) for k in _keys(previous, _comparable(v, previous))]
            if previous
            else []
        )
        summaries.append(
            {
                "version": v.version,
                "source": v.source,
                "memo": None if v.memo == DISCARDED else v.memo,
                "author_email": email,
                "created_at": v.updated_at or v.created_at,
                "is_current": v.id == item.current_version_id,
                "is_published": v.id == item.published_version_id,
                "changed": changed,
            }
        )
    pending = _pending(versions, item)
    return {
        "versions": summaries,
        "pending_autosave": (
            {
                "version": pending[0].version,
                "saved_at": pending[0].updated_at or pending[0].created_at,
                "author_email": pending[1],
                "data": pending[0].data,
            }
            if pending
            else None
        ),
    }


async def _version(
    db: AsyncSession, item: ContentItem, number: int
) -> tuple[ContentVersion, str | None]:
    row = (
        await db.execute(
            select(ContentVersion, User.email)
            .outerjoin(User, User.id == ContentVersion.author_id)
            .where(ContentVersion.item_id == item.id, ContentVersion.version == number)
        )
    ).first()
    if row is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail=MSG_VERSION_NOT_FOUND
        )
    return row[0], row[1]


async def version_detail(
    db: AsyncSession, tenant_id: UUID, item_id: UUID, number: int
) -> dict:
    """그 버전 → 지금 내용, 달라진 곳마다 앞뒤 글자."""
    item = await content_item.get_item(db, tenant_id, item_id)
    version, email = await _version(db, item, number)
    now = await content_version.snapshot(db, item)
    old = _comparable(version, now)
    fields = await _field_map(db, item.type_id)
    names = await _Names.load(db, [old, now])
    diff = [
        {
            "key": key,
            "label": _label(key, fields),
            "before": _text(key, old, fields, names),
            "after": _text(key, now, fields, names),
        }
        for key in _keys(old, now)
    ]
    return {
        "version": version.version,
        "source": version.source,
        "created_at": version.updated_at or version.created_at,
        "author_email": email,
        "diff": diff,
        "can_rollback": version.source != content_version.SOURCE_AUTOSAVE
        and bool(diff),
    }


def _comparable(version: ContentVersion, now: dict) -> dict:
    """자동저장은 태그를 이름으로 보관한다 — 태그는 비교하지 않는다."""
    data = dict(version.data)
    if version.source == content_version.SOURCE_AUTOSAVE:
        data.pop("tags", None)
        data["tag_ids"] = now.get("tag_ids")
    return data


# ── 자동저장 ──────────────────────────────────────────────────────────────


def _draft_data(body: ContentItemDraft) -> dict:
    data = body.model_dump(mode="json")
    data["seo"] = {k: v for k, v in (data.get("seo") or {}).items() if v}
    return data


async def autosave(
    db: AsyncSession, user: User, tenant_id: UUID, item_id: UUID, body: ContentItemDraft
) -> dict:
    """폼 내용을 자동저장 버전으로 — 칸 값 검사는 [저장] 때 한다."""
    item = await content_item.get_item(db, tenant_id, item_id)
    data = _draft_data(body)
    if len(json.dumps(data, ensure_ascii=False).encode()) > AUTOSAVE_MAX_BYTES:
        raise _invalid(MSG_AUTOSAVE_TOO_BIG)
    versions = await _versions(db, item.id)
    pending = _pending(versions, item)
    now = datetime.now(UTC)
    if pending and pending[0].author_id == user.id:
        row = pending[0]
        row.data = data
        row.updated_at = now
    else:
        row = ContentVersion(
            tenant_id=tenant_id,
            item_id=item.id,
            version=await content_version.next_number(db, item.id),
            data=data,
            source=content_version.SOURCE_AUTOSAVE,
            author_id=user.id,
        )
        db.add(row)
    await db.flush()
    number, saved_at = row.version, row.updated_at or now
    await db.commit()
    return {"version": number, "saved_at": saved_at}


async def discard_autosave(db: AsyncSession, tenant_id: UUID, item_id: UUID) -> None:
    item = await content_item.get_item(db, tenant_id, item_id)
    pending = _pending(await _versions(db, item.id), item)
    if pending:
        pending[0].memo = DISCARDED
        await db.commit()


# ── 되돌리기 ──────────────────────────────────────────────────────────────


async def _restorable_data(
    db: AsyncSession, item: ContentItem, snapshot: dict
) -> tuple[dict[str, Any], list[str]]:
    """그 버전 칸 값 중 지금 칸 구성에 맞는 것 — (값, 비운 칸 이름)."""
    fields = await content_item._fields(db, item.type_id)
    by_key = {f.field_key: f for f in fields}
    data: dict[str, Any] = {}
    dropped: list[str] = []
    for key, value in (snapshot.get("data") or {}).items():
        field = by_key.get(key)
        if field is None:
            continue
        try:
            cleaned = content_item.clean_field_value(field, value)
        except (ValueError, TypeError):
            dropped.append(field.label)
            continue
        data[key] = cleaned
    try:
        await content_item._resolve_files(db, item.tenant_id, fields, data)
    except HTTPException:
        for field in fields:
            if field.field_type == content_item.FILE and field.field_key in data:
                data.pop(field.field_key)
                dropped.append(field.label)
    while True:
        wrong = await content_schema.check_references(
            db, item.tenant_id, fields, data, set(data), item.id
        )
        if not wrong:
            break
        data.pop(wrong[0])
        dropped.append(by_key[wrong[0]].label)
    return data, dropped


async def rollback(
    db: AsyncSession, user: User, tenant_id: UUID, item_id: UUID, number: int
) -> dict:
    """그 버전 내용으로 다시 저장 — 공개 상태면 바로 홈페이지에 나온다."""
    item = await content_item.get_item(db, tenant_id, item_id)
    # 공개 중이면 발행 권한이 있을 때만 바로 공개, 아니면 새 초안으로 (T-287)
    publish = await team.can_publish(db, user)
    version, _ = await _version(db, item, number)
    if version.source == content_version.SOURCE_AUTOSAVE:
        raise _invalid(MSG_ROLLBACK_AUTOSAVE)
    snap = version.data
    if snap == await content_version.snapshot(db, item):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={"code": "CONFLICT", "message": MSG_ROLLBACK_SAME},
        )
    data, dropped = await _restorable_data(db, item, snap)
    fields = await content_item._fields(db, item.type_id)
    if item.status == content_item.STATUS_PUBLISHED and content_item._missing_required(
        fields, data
    ):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={"code": "CONFLICT", "message": MSG_ROLLBACK_REQUIRED},
        )
    item.title = snap.get("title") or item.title
    item.summary = snap.get("summary") or ""
    item.body = snap.get("body") or []
    item.data = data
    item.thumbnail_url = snap.get("thumbnail_url")
    item.seo = snap.get("seo") or {}
    category_id = snap.get("category_id")
    item.category_id = None
    if category_id:
        live = (
            await db.execute(
                select(ContentCategory.id).where(
                    ContentCategory.id == UUID(category_id),
                    ContentCategory.type_id == item.type_id,
                    ContentCategory.deleted_at.is_(None),
                )
            )
        ).scalar_one_or_none()
        item.category_id = live
    tag_ids = [UUID(t) for t in snap.get("tag_ids") or []]
    live_tags = (
        list(
            (
                await db.execute(
                    select(ContentTag.id).where(
                        ContentTag.tenant_id == tenant_id,
                        ContentTag.id.in_(tag_ids),
                        ContentTag.deleted_at.is_(None),
                    )
                )
            ).scalars()
        )
        if tag_ids
        else []
    )
    await db.execute(delete(ContentItemTag).where(ContentItemTag.item_id == item.id))
    for tag_id in live_tags:
        db.add(ContentItemTag(tenant_id=tenant_id, item_id=item.id, tag_id=tag_id))
    item.updated_by = user.id
    memo = f"버전 {number}에서 되돌림"
    if dropped:
        memo += f" (맞지 않는 칸 비움: {', '.join(dropped)})"
    created = await content_version.record(
        db,
        item,
        author_id=user.id,
        source=content_version.SOURCE_ROLLBACK,
        memo=memo[:200],
        publish=publish,
    )
    if created is None:
        # 맞지 않는 칸을 비우고 나니 지금 내용과 같다
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={"code": "CONFLICT", "message": MSG_ROLLBACK_SAME},
        )
    await db.commit()
    await content_section.purge(db, tenant_id)
    return await content_item.get_item_view(db, tenant_id, item.id)


async def draft_diff(db: AsyncSession, item: ContentItem) -> list[dict]:
    """공개본 → 지금(새 초안) 달라진 곳 (T-287) — 공개한 적 없으면 빈 내용과 비교."""
    now = await content_version.snapshot(db, item)
    published = (
        await db.get(ContentVersion, item.published_version_id)
        if item.published_version_id
        else None
    )
    old = _comparable(published, now) if published else {}
    fields = await _field_map(db, item.type_id)
    names = await _Names.load(db, [old, now])
    return [
        {
            "key": key,
            "label": _label(key, fields),
            "before": _text(key, old, fields, names),
            "after": _text(key, now, fields, names),
        }
        for key in _keys(old, now)
    ]
