"""콘텐츠 유형 칸 — 참조 · 반복 그룹 · 스키마 버전 · 변경 영향 (T-278, 원본 CM-03).

- 콘텐츠 참조(REFERENCE): 고른 유형의 콘텐츠 id 목록. 하나 또는 여러 개(최대 20).
  값은 늘 목록으로 저장하고, 홈페이지에는 공개된 콘텐츠의 제목 · 요약 · 사진만 나간다.
  한 단계만 펼치므로 서로 가리켜도(순환) 끝없이 돌지 않는다
- 반복 그룹(GROUP): 같은 모양 줄을 여러 개(최대 30). 줄의 칸은 짧은 값만
  (그룹 안에 그룹 · 참조 · 서식 글 · 파일은 넣지 않는다)
- 스키마 버전: 칸 구성(키 · 이름 · 종류 · 필수 · 선택지 · 참조 · 그룹 칸 · 순서)이 바뀔
  때마다 +1, 버전마다 칸 구성 스냅샷과 앞 버전과 달라진 점을 남긴다
- 영향 분석: 저장 전에 바뀌는 점마다 값이 있는 콘텐츠 수 · 그 칸을 매핑한 위젯 수 ·
  막히는 변경을 알려 준다. 저장 때 막는 규칙(blocked_change)과 같은 함수를 쓴다
"""

import re
from typing import Any
from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy import String, cast, false, func, literal_column, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.content import (
    STATUS_DRAFT,
    STATUS_PUBLISHED,
    ContentItem,
    ContentReference,
    ContentType,
    ContentTypeField,
    ContentTypeSchema,
)
from app.models.user import User
from app.schemas.content import ContentFieldInput
from app.services import board_field

REFERENCE = "REFERENCE"
GROUP = "GROUP"
MAX_REFERENCES = 20
MAX_GROUP_ROWS = 30
MAX_GROUP_SUB_FIELDS = 10
GROUP_SUB_TYPES = frozenset(
    {"TEXT", "TEXTAREA", "NUMBER", "DATE", "SELECT", "BOOLEAN", "IMAGE", "URL"}
)
TARGET_CONTENT_TYPE = "content_type"
_KEY = re.compile(r"^[a-z][a-z0-9_]{1,49}$")
_UUID = re.compile(r"^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$")

MSG_TARGET_REQUIRED = "참조할 콘텐츠 유형을 골라 주세요."
MSG_TARGET_UNKNOWN = "참조할 콘텐츠 유형을 찾을 수 없습니다. 다시 골라 주세요."
MSG_SUB_REQUIRED = "반복 그룹에 칸을 하나 이상 넣어 주세요."
MSG_SUB_TOO_MANY = f"반복 그룹 칸은 {MAX_GROUP_SUB_FIELDS}개까지 넣을 수 있어요."
MSG_SUB_DUPLICATE = "반복 그룹 안에 같은 칸 키가 두 번 들어 있습니다."
MSG_REF_FORMAT = "참조할 콘텐츠를 다시 골라 주세요."
MSG_REF_ONE = "이 칸은 콘텐츠를 하나만 고를 수 있어요."
MSG_REF_TOO_MANY = f"콘텐츠는 {MAX_REFERENCES}개까지 고를 수 있어요."
MSG_REF_UNKNOWN = "고른 콘텐츠 중 찾을 수 없는 것이 있어요. 다시 골라 주세요."
MSG_REF_SELF = "콘텐츠가 자기 자신을 참조할 수는 없어요."
MSG_GROUP_FORMAT = "반복 그룹 값이 올바르지 않습니다."
MSG_GROUP_TOO_MANY = f"반복 그룹은 {MAX_GROUP_ROWS}줄까지 넣을 수 있어요."
MSG_TYPE_IN_USE = "이 칸에 값이 있는 콘텐츠가 있어 종류를 바꿀 수 없습니다."
MSG_OPTION_IN_USE = "이 선택지를 고른 콘텐츠가 있어 뺄 수 없습니다."
MSG_TARGET_IN_USE = "이 칸에 고른 콘텐츠가 있어 참조할 유형을 바꿀 수 없습니다."
MSG_MULTIPLE_IN_USE = (
    "여러 개를 고른 콘텐츠가 있어 '하나만'으로 바꿀 수 없습니다."
    " 먼저 하나만 남겨 주세요."
)
MSG_SUB_TYPE_IN_USE = "그룹 칸에 값이 있는 콘텐츠가 있어 종류를 바꿀 수 없습니다."
MSG_SUB_OPTION_IN_USE = "그룹 칸의 이 선택지를 고른 콘텐츠가 있어 뺄 수 없습니다."


def _invalid(message: str, field: str) -> HTTPException:
    """칸 정의 오류 — content_type._apply_fields 가 fields.{순서}.{field} 로 바꾼다."""
    return HTTPException(
        status_code=status.HTTP_400_BAD_REQUEST,
        detail={"code": "VALIDATION_ERROR", "message": message, "field": field},
    )


# ── 칸 정의 ────────────────────────────────────────────────────────────────


async def reference_options(
    db: AsyncSession, tenant_id: UUID, data: ContentFieldInput
) -> dict[str, Any]:
    """참조 칸 — 사업체의 휴지통 밖 유형(자기 유형도 됨)."""
    if data.target_type_id is None:
        raise _invalid(MSG_TARGET_REQUIRED, "target_type_id")
    found = (
        await db.execute(
            select(ContentType.id).where(
                ContentType.tenant_id == tenant_id,
                ContentType.id == data.target_type_id,
                ContentType.deleted_at.is_(None),
            )
        )
    ).scalar_one_or_none()
    if found is None:
        raise _invalid(MSG_TARGET_UNKNOWN, "target_type_id")
    return {"target_type_id": str(data.target_type_id), "multiple": data.multiple}


def group_options(data: ContentFieldInput) -> dict[str, Any]:
    """반복 그룹 칸 — 줄의 칸 목록. 고르기 칸은 선택지가 있어야 한다."""
    subs = data.sub_fields or []
    if not subs:
        raise _invalid(MSG_SUB_REQUIRED, "sub_fields")
    if len(subs) > MAX_GROUP_SUB_FIELDS:
        raise _invalid(MSG_SUB_TOO_MANY, "sub_fields")
    seen: set[str] = set()
    result = []
    for index, sub in enumerate(subs):
        if sub.key in seen:
            raise _invalid(MSG_SUB_DUPLICATE, f"sub_fields.{index}.key")
        seen.add(sub.key)
        entry: dict[str, Any] = {
            "key": sub.key,
            "label": sub.label,
            "field_type": sub.field_type,
            "is_required": sub.is_required,
        }
        if sub.field_type == "SELECT":
            try:
                built = board_field.build_options("SELECT", sub.options, None, None)
            except HTTPException as e:
                detail: dict[str, Any] = e.detail if isinstance(e.detail, dict) else {}
                raise _invalid(
                    str(detail.get("message", e.detail)),
                    f"sub_fields.{index}.options",
                ) from e
            entry["choices"] = built.get("choices", [])
        result.append(entry)
    return {"sub_fields": result}


def sub_fields(field: Any) -> list[dict[str, Any]]:
    return list((field.field_options or {}).get("sub_fields", []))


# ── 값 ─────────────────────────────────────────────────────────────────────


def clean_reference(field: ContentTypeField, value: Any) -> list[str]:
    """참조 값 → 겹치지 않는 id 목록 (있는지는 check_references 가 본다)."""
    raw = [value] if isinstance(value, str) else value
    if not isinstance(raw, list):
        raise ValueError(MSG_REF_FORMAT)
    ids: list[str] = []
    for one in raw:
        if not isinstance(one, str) or not _UUID.match(one.strip().lower()):
            raise ValueError(MSG_REF_FORMAT)
        normalized = one.strip().lower()
        if normalized not in ids:
            ids.append(normalized)
    if not (field.field_options or {}).get("multiple") and len(ids) > 1:
        raise ValueError(MSG_REF_ONE)
    if len(ids) > MAX_REFERENCES:
        raise ValueError(MSG_REF_TOO_MANY)
    return ids


def clean_group(field: ContentTypeField, value: Any) -> list[dict[str, Any]]:
    """반복 그룹 값 → 빈 줄 · 빈 칸을 뺀 줄 목록.

    줄이 있으면 그 줄의 필수 칸은 채워야 한다.
    """
    if not isinstance(value, list):
        raise ValueError(MSG_GROUP_FORMAT)
    subs = sub_fields(field)
    known = {s["key"] for s in subs}
    rows: list[dict[str, Any]] = []
    for row in value:
        if not isinstance(row, dict) or not set(row) <= known:
            raise ValueError(MSG_GROUP_FORMAT)
        cleaned: dict[str, Any] = {}
        for sub in subs:
            raw = row.get(sub["key"])
            if board_field.is_empty(raw):
                continue
            try:
                one = board_field.clean_value(
                    sub["field_type"], {"choices": sub.get("choices", [])}, raw
                )
            except ValueError as e:
                raise ValueError(f"{len(rows) + 1}번째 줄 {sub['label']}: {e}") from e
            if not board_field.is_empty(one):
                cleaned[sub["key"]] = one
        if not cleaned:
            continue
        for sub in subs:
            if sub.get("is_required") and sub["key"] not in cleaned:
                raise ValueError(
                    f"{len(rows) + 1}번째 줄 {sub['label']}: 필수 칸입니다."
                )
        rows.append(cleaned)
    if len(rows) > MAX_GROUP_ROWS:
        raise ValueError(MSG_GROUP_TOO_MANY)
    return rows


async def check_references(
    db: AsyncSession,
    tenant_id: UUID,
    fields: list[ContentTypeField],
    data: dict[str, Any],
    keys: set[str],
    item_id: UUID | None = None,
) -> tuple[str, str] | None:
    """보낸 참조 칸 값이 고른 유형의 휴지통 밖 콘텐츠인지 → (틀린 칸 키, 메시지)."""
    for field in fields:
        if field.field_type != REFERENCE or field.field_key not in keys:
            continue
        ids = data.get(field.field_key) or []
        if not ids:
            continue
        if item_id is not None and str(item_id) in ids:
            return field.field_key, MSG_REF_SELF
        target = (field.field_options or {}).get("target_type_id")
        found = (
            await db.execute(
                select(func.count()).where(
                    ContentItem.tenant_id == tenant_id,
                    (ContentItem.type_id == UUID(target)) if target else false(),
                    ContentItem.id.in_([UUID(i) for i in ids]),
                    ContentItem.deleted_at.is_(None),
                )
            )
        ).scalar_one()
        if found != len(ids):
            return field.field_key, MSG_REF_UNKNOWN
    return None


# ── 공개 ───────────────────────────────────────────────────────────────────


def public_group(field: Any, rows: Any) -> list[list[dict[str, Any]]]:
    """줄마다 값이 있는 칸만 칸 순서대로 — 고르기 칸은 이름으로."""
    if not isinstance(rows, list):
        return []
    subs = sub_fields(field)
    result = []
    for row in rows:
        if not isinstance(row, dict):
            continue
        cells = []
        for sub in subs:
            value = row.get(sub["key"])
            if sub["field_type"] == "SELECT":
                labels = {c["value"]: c["label"] for c in sub.get("choices", [])}
                value = labels.get(value)
            if board_field.is_empty(value):
                continue
            cells.append(
                {
                    "key": sub["key"],
                    "label": sub["label"],
                    "field_type": sub["field_type"],
                    "value": value,
                }
            )
        if cells:
            result.append(cells)
    return result


async def public_references(
    db: AsyncSession,
    tenant_id: UUID,
    ids: set[str],
    *,
    include_drafts: bool = False,
) -> dict[str, dict[str, Any]]:
    """참조된 콘텐츠 중 보여 줄 수 있는 것 — 공개(미리보기면 초안도) · 켠 유형만."""
    wanted = [UUID(i) for i in ids if _UUID.match(i)]
    if not wanted:
        return {}
    statuses = (
        [STATUS_PUBLISHED, STATUS_DRAFT] if include_drafts else [STATUS_PUBLISHED]
    )
    rows = await db.execute(
        select(ContentItem)
        .join(ContentType, ContentType.id == ContentItem.type_id)
        .where(
            ContentItem.tenant_id == tenant_id,
            ContentItem.id.in_(wanted),
            ContentItem.deleted_at.is_(None),
            ContentItem.status.in_(statuses),
            ContentType.deleted_at.is_(None),
            ContentType.is_active.is_(True),
        )
    )
    return {
        str(item.id): {
            "id": str(item.id),
            "title": item.title,
            "summary": item.summary,
            "thumbnail": item.thumbnail_url,
        }
        for item in rows.scalars()
    }


# ── 스냅샷 · 달라진 점 ─────────────────────────────────────────────────────


def snapshot_one(field: ContentTypeField) -> dict[str, Any]:
    return {
        "id": str(field.id),
        "field_key": field.field_key,
        "label": field.label,
        "field_type": field.field_type,
        "is_required": field.is_required,
        "help_text": field.help_text,
        "placeholder": field.placeholder,
        "default_value": field.default_value,
        "field_options": dict(field.field_options or {}),
    }


def snapshot(fields: list[ContentTypeField]) -> list[dict[str, Any]]:
    """칸 순서대로 — 마이그레이션 0071 의 FIELD_SNAPSHOT 과 같은 모양."""
    return [snapshot_one(f) for f in fields]


def _choices(options: dict[str, Any]) -> dict[str, str]:
    return {c["value"]: c["label"] for c in options.get("choices", [])}


def _subs(options: dict[str, Any]) -> dict[str, dict[str, Any]]:
    return {s["key"]: s for s in options.get("sub_fields", [])}


def _change(
    kind: str, field: dict[str, Any], detail: str = "", sub: str | None = None
) -> dict[str, Any]:
    change = {
        "kind": kind,
        "field_key": field["field_key"],
        "label": field["label"],
        "detail": detail,
    }
    if sub:
        # 그룹 안 칸 키 — 영향 분석이 값을 셀 때 쓴다
        change["sub"] = sub
    return change


def _field_changes(old: dict[str, Any], new: dict[str, Any]) -> list[dict[str, Any]]:
    changes: list[dict[str, Any]] = []
    if old["field_type"] != new["field_type"]:
        return [_change("type_changed", new, old["field_type"])]
    if old["label"] != new["label"]:
        changes.append(_change("label_changed", new, old["label"]))
    if old["is_required"] != new["is_required"]:
        changes.append(
            _change("required_on" if new["is_required"] else "required_off", new)
        )
    before, after = old["field_options"] or {}, new["field_options"] or {}
    old_choices, new_choices = _choices(before), _choices(after)
    removed = [label for v, label in old_choices.items() if v not in new_choices]
    added = [label for v, label in new_choices.items() if v not in old_choices]
    if removed:
        changes.append(_change("options_removed", new, ", ".join(removed)))
    if added:
        changes.append(_change("options_added", new, ", ".join(added)))
    if before.get("target_type_id") != after.get("target_type_id"):
        changes.append(_change("reference_changed", new))
    if before.get("multiple") and not after.get("multiple"):
        changes.append(_change("multiple_off", new))
    old_subs, new_subs = _subs(before), _subs(after)
    for key, sub in new_subs.items():
        if key not in old_subs:
            changes.append(_change("sub_added", new, sub["label"], key))
        elif old_subs[key]["field_type"] != sub["field_type"]:
            changes.append(_change("sub_type_changed", new, sub["label"], key))
        elif set(_choices(old_subs[key])) - set(_choices(sub)):
            changes.append(_change("sub_options_removed", new, sub["label"], key))
    for key, sub in old_subs.items():
        if key not in new_subs:
            changes.append(_change("sub_removed", new, sub["label"], key))
    if [s["key"] for s in old_subs.values() if s["key"] in new_subs] != [
        s["key"] for s in new_subs.values() if s["key"] in old_subs
    ]:
        changes.append(_change("sub_reordered", new))
    other = ("help_text", "placeholder", "default_value")
    options_rest = {
        k: v for k, v in before.items() if k not in ("choices", "sub_fields")
    } != {k: v for k, v in after.items() if k not in ("choices", "sub_fields")}
    renamed_choice = any(
        old_choices[v] != label for v, label in new_choices.items() if v in old_choices
    )
    renamed_sub = any(
        old_subs[k]["label"] != s["label"]
        or old_subs[k].get("is_required") != s.get("is_required")
        for k, s in new_subs.items()
        if k in old_subs
    )
    if not changes and (
        any(old.get(k) != new.get(k) for k in other)
        or (options_rest and "reference_changed" not in {c["kind"] for c in changes})
        or renamed_choice
        or renamed_sub
    ):
        changes.append(_change("detail_changed", new))
    return changes


def diff(before: list[dict[str, Any]], after: list[dict[str, Any]]) -> list[dict]:
    """앞 버전 → 이 버전에서 달라진 점 (칸은 키로 맞춘다 — 키는 바꿀 수 없다)."""
    old = {f["field_key"]: f for f in before}
    new = {f["field_key"]: f for f in after}
    changes: list[dict[str, Any]] = []
    for field in after:
        if field["field_key"] not in old:
            changes.append(_change("added", field, field["field_type"]))
        else:
            changes.extend(_field_changes(old[field["field_key"]], field))
    for field in before:
        if field["field_key"] not in new:
            changes.append(_change("removed", field, field["field_type"]))
    kept_old = [f["field_key"] for f in before if f["field_key"] in new]
    kept_new = [f["field_key"] for f in after if f["field_key"] in old]
    if kept_old != kept_new:
        changes.append({"kind": "reordered", "field_key": None, "label": ""})
    return changes


async def _latest(db: AsyncSession, type_id: UUID) -> ContentTypeSchema | None:
    return (
        await db.execute(
            select(ContentTypeSchema)
            .where(ContentTypeSchema.type_id == type_id)
            .order_by(ContentTypeSchema.version.desc())
            .limit(1)
        )
    ).scalar_one_or_none()


def _comparable(fields: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """id 는 빼고 비교 — 칸을 지웠다 같은 키로 다시 만들 수는 없지만 안전하게."""
    return [{k: v for k, v in f.items() if k != "id"} for f in fields]


async def record(
    db: AsyncSession,
    row: ContentType,
    fields: list[ContentTypeField],
    *,
    author_id: UUID | None,
) -> bool:
    """칸 구성이 앞 버전과 다르면 새 버전 (commit 은 부른 쪽) → 새 버전을 만들었는지."""
    snap = snapshot(fields)
    latest = await _latest(db, row.id)
    if latest is not None and _comparable(latest.fields) == _comparable(snap):
        return False
    version = 1 if latest is None else latest.version + 1
    db.add(
        ContentTypeSchema(
            tenant_id=row.tenant_id,
            type_id=row.id,
            version=version,
            fields=snap,
            changes=[] if latest is None else diff(latest.fields, snap),
            author_id=author_id,
        )
    )
    row.schema_version = version
    await db.flush()
    return True


async def list_versions(db: AsyncSession, row: ContentType) -> dict:
    result = await db.execute(
        select(ContentTypeSchema, User.email)
        .outerjoin(User, User.id == ContentTypeSchema.author_id)
        .where(ContentTypeSchema.type_id == row.id)
        .order_by(ContentTypeSchema.version.desc())
    )
    return {
        "current": row.schema_version,
        "versions": [
            {
                "version": schema.version,
                "changes": schema.changes or [],
                "field_count": len(schema.fields or []),
                "author_email": email,
                "created_at": schema.created_at,
            }
            for schema, email in result.all()
        ],
    }


# ── 값이 있는지 · 막히는 변경 ──────────────────────────────────────────────


def _path(text: str) -> Any:
    """키만 넣은 jsonpath — 키는 칸 키 규칙(영문 소문자 · 숫자 · _)을 지난 것만."""
    return literal_column(f"'{text}'::jsonpath")


def _safe(*keys: str) -> None:
    for key in keys:
        if not _KEY.match(key):
            raise ValueError(f"bad key {key!r}")


async def _exists(db: AsyncSession, type_id: UUID, *conditions: Any) -> bool:
    """휴지통 콘텐츠도 센다 — 되살릴 수 있으므로 (content_type._has_values 와 같음)."""
    result = await db.execute(
        select(ContentItem.id)
        .where(ContentItem.type_id == type_id, *conditions)
        .limit(1)
    )
    return result.first() is not None


def has_key(key: str) -> Any:
    return ContentItem.data.has_key(key)


def option_used(field_type: str, key: str, value: str) -> Any:
    needle: Any = [value] if field_type == "MULTI_SELECT" else value
    return ContentItem.data.contains({key: needle})


def multi_reference(key: str) -> Any:
    _safe(key)
    return func.jsonb_path_exists(ContentItem.data, _path(f'$."{key}"[1]'))


def sub_has_value(key: str, sub: str) -> Any:
    _safe(key, sub)
    return func.jsonb_path_exists(ContentItem.data, _path(f'$."{key}"[*]."{sub}"'))


def sub_option_used(key: str, sub: str, value: str) -> Any:
    _safe(key, sub)
    return func.jsonb_path_exists(
        ContentItem.data,
        _path(f'$."{key}"[*] ? (@."{sub}" == $v)'),
        func.jsonb_build_object("v", cast(value, String)),
    )


async def blocked_change(
    db: AsyncSession, type_id: UUID, old: dict[str, Any], new: dict[str, Any]
) -> tuple[str, str, str, str] | None:
    """값이 있어 저장할 수 없는 변경 → (kind, 메시지, 오류 칸, 그룹 안 칸 키)."""
    key = old["field_key"]
    if old["field_type"] != new["field_type"]:
        if await _exists(db, type_id, has_key(key)):
            return ("type_changed", MSG_TYPE_IN_USE, "field_type", "")
        return None
    before, after = old["field_options"] or {}, new["field_options"] or {}
    if old["field_type"] in board_field.CHOICE_TYPES:
        for value in set(_choices(before)) - set(_choices(after)):
            if await _exists(db, type_id, option_used(old["field_type"], key, value)):
                return ("options_removed", MSG_OPTION_IN_USE, "options", "")
    if old["field_type"] == REFERENCE:
        if before.get("target_type_id") != after.get("target_type_id"):
            if await _exists(db, type_id, has_key(key)):
                return ("reference_changed", MSG_TARGET_IN_USE, "target_type_id", "")
        if before.get("multiple") and not after.get("multiple"):
            if await _exists(db, type_id, multi_reference(key)):
                return ("multiple_off", MSG_MULTIPLE_IN_USE, "multiple", "")
    if old["field_type"] == GROUP:
        new_subs = _subs(after)
        for sub_key, sub in _subs(before).items():
            target = new_subs.get(sub_key)
            if target is None:
                continue
            if target["field_type"] != sub["field_type"]:
                if await _exists(db, type_id, sub_has_value(key, sub_key)):
                    return (
                        "sub_type_changed",
                        MSG_SUB_TYPE_IN_USE,
                        "sub_fields",
                        sub_key,
                    )
                continue
            for value in set(_choices(sub)) - set(_choices(target)):
                if await _exists(db, type_id, sub_option_used(key, sub_key, value)):
                    return (
                        "sub_options_removed",
                        MSG_SUB_OPTION_IN_USE,
                        "sub_fields",
                        sub_key,
                    )
    return None


# ── 영향 분석 ──────────────────────────────────────────────────────────────


async def _count(db: AsyncSession, type_id: UUID, *conditions: Any) -> tuple[int, int]:
    """휴지통 밖 콘텐츠 (전체, 공개)."""
    row = (
        await db.execute(
            select(
                func.count(),
                func.count().filter(ContentItem.status == STATUS_PUBLISHED),
            ).where(
                ContentItem.type_id == type_id,
                ContentItem.deleted_at.is_(None),
                *conditions,
            )
        )
    ).one()
    return int(row[0]), int(row[1])


async def _mapped_widgets(db: AsyncSession, tenant_id: UUID, type_id: UUID) -> dict:
    """칸 키 → 그 칸을 매핑한 위젯 수 (content_references.mapping, V3-18)."""
    rows = (
        await db.execute(
            select(ContentReference.mapping).where(
                ContentReference.tenant_id == tenant_id,
                ContentReference.deleted_at.is_(None),
                ContentReference.target_kind == TARGET_CONTENT_TYPE,
                ContentReference.target_id == type_id,
            )
        )
    ).scalars()
    counts: dict[str, int] = {}
    for mapping in rows:
        for key in set((mapping or {}).values()):
            if isinstance(key, str):
                counts[key] = counts.get(key, 0) + 1
    return counts


_VALUE_KINDS = frozenset(
    {
        "removed",
        "type_changed",
        "label_changed",
        "reference_changed",
        "multiple_off",
        "detail_changed",
    }
)


async def impact(
    db: AsyncSession,
    row: ContentType,
    before: list[dict[str, Any]],
    after: list[dict[str, Any]],
) -> list[dict[str, Any]]:
    """달라진 점마다 영향 — 값이 있는 콘텐츠 수 · 매핑한 위젯 수 · 막히는지."""
    changes = diff(before, after)
    widgets = await _mapped_widgets(db, row.tenant_id, row.id)
    old = {f["field_key"]: f for f in before}
    new = {f["field_key"]: f for f in after}
    blocks: dict[str, tuple[str, str, str, str]] = {}
    for key in old.keys() & new.keys():
        reason = await blocked_change(db, row.id, old[key], new[key])
        if reason:
            blocks[key] = reason
    result = []
    for change in changes:
        key = change.get("field_key")
        entry = {**change, "items": 0, "published_items": 0, "widgets": 0}
        entry.update({"blocking": False, "message": ""})
        if key:
            entry["widgets"] = widgets.get(key, 0)
            condition = _impact_condition(change, old.get(key), new.get(key))
            if condition is not None:
                entry["items"], entry["published_items"] = await _count(
                    db, row.id, condition
                )
            block = blocks.get(key)
            sub = change.get("sub", "")
            if block and block[0] == change["kind"] and block[3] == sub:
                entry["blocking"] = True
                entry["message"] = block[1]
        result.append(entry)
    return result


def _impact_condition(
    change: dict[str, Any], old: dict[str, Any] | None, new: dict[str, Any] | None
) -> Any:
    """이 변경에 걸리는 콘텐츠 — None 이면 세지 않는다 (새 칸 · 순서 · 선택지 추가)."""
    key, kind = change["field_key"], change["kind"]
    if kind in _VALUE_KINDS:
        return has_key(key)
    if kind == "required_on":
        # 비어 있는 콘텐츠 — 공개 콘텐츠는 이 칸을 채워야 다시 저장된다
        return ~has_key(key)
    if old is None or new is None:
        return None
    if kind == "options_removed":
        removed = set(_choices(old["field_options"] or {})) - set(
            _choices(new["field_options"] or {})
        )
        conditions = [option_used(old["field_type"], key, v) for v in removed]
        return or_(*conditions) if conditions else None
    if kind in ("sub_removed", "sub_type_changed", "sub_options_removed"):
        return sub_has_value(key, change["sub"])
    return None
