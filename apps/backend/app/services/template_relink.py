"""템플릿을 바꿀 때 콘텐츠 연결을 새 템플릿 블록에 다시 잇는다 (T-355, 전환 기획서 4.1).

- 지금 템플릿에서 콘텐츠 관리 · 게시판에 연결한 블록(보관되는 블록)마다, 새
  템플릿에서 보이는 블록(새로 만든 샘플 블록 · 되살린 예전 블록) 중 같은 종류
  (`CODE_WIDGET_KINDS`) 블록을 찾아 같은 원본 · 정렬 · 개수 · 분류로 연결한다.
  같은 페이지 블록을 먼저, 사진 카드처럼 범용인 종류는 같은 페이지끼리만
- 자리는 이름이 같으면 그대로, 다르면 같은 성격 자리(`SLOT_ALIASES`)끼리. 칸 종류가 안
  맞거나 필수 자리를 못 채우면 잇지 않는다(확인 필요로 남는다)
- 이미 연결된 블록(되살린 예전 블록이 연결을 갖고 있던 경우)은 건드리지 않는다.
  블록 하나에 원본 하나 — 중복으로 잇지 않는다
- 목록은 늘 원본에서 읽으므로 지운 항목이 되살아나지 않는다
- 되살린 블록에 이으면 바꾸기 전 연결을 되돌리기용으로 남긴다. 새로 만든 블록은 되돌리면
  블록째 정리된다
"""

import uuid
from dataclasses import dataclass
from typing import Any

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.section import Section, SectionSetting
from app.services import data_binding


@dataclass(frozen=True)
class _Block:
    id: uuid.UUID
    page_key: str
    kind: str | None
    order: tuple[int, str]


async def _layouts(
    db: AsyncSession, tenant_id: uuid.UUID, ids: list[uuid.UUID]
) -> dict[uuid.UUID, str]:
    if not ids:
        return {}
    rows = await db.execute(
        select(SectionSetting.section_id, SectionSetting.field_value).where(
            SectionSetting.tenant_id == tenant_id,
            SectionSetting.section_id.in_(ids),
            SectionSetting.field_key == data_binding.LAYOUT_KEY,
        )
    )
    return {sid: value or "" for sid, value in rows}


async def _sections(
    db: AsyncSession, tenant_id: uuid.UUID, ids: list[uuid.UUID]
) -> list[Section]:
    if not ids:
        return []
    rows = await db.execute(
        select(Section)
        .where(Section.tenant_id == tenant_id, Section.id.in_(ids))
        .order_by(Section.page_key, Section.display_order, Section.created_at)
    )
    return list(rows.scalars())


def _block(section: Section, layouts: dict[uuid.UUID, str]) -> _Block:
    kind = data_binding.widget_kind(
        section.section_type, section.template_code, layouts.get(section.id) or None
    )
    return _Block(
        section.id,
        section.page_key,
        kind,
        (section.display_order, str(section.created_at)),
    )


def _pick(source: _Block, targets: list[_Block], used: set[uuid.UUID]) -> _Block | None:
    """같은 종류 — 같은 페이지 먼저, 범용 종류는 같은 페이지만"""
    same = [t for t in targets if t.kind == source.kind and t.id not in used]
    on_page = [t for t in same if t.page_key == source.page_key]
    if on_page:
        return on_page[0]
    if source.kind in data_binding.SAME_PAGE_KINDS:
        return None
    return same[0] if same else None


def _source_key(data_source: dict[str, Any] | None) -> tuple[str, str]:
    source = (data_source or {}).get("source") or {}
    return (str(source.get("kind")), str(source.get("id")))


def _alias(key: str) -> frozenset[str]:
    return next((g for g in data_binding.SLOT_ALIASES if key in g), frozenset({key}))


def _mapping(
    source_map: dict[str, str],
    widget: data_binding.Widget,
    fields: dict[str, data_binding.SourceField],
) -> dict[str, str] | None:
    """새 블록 자리 → 원본 칸. 필수 자리를 못 채우면 None"""
    mapping: dict[str, str] = {}
    taken: set[str] = set()
    for slot in widget.slots:
        candidates = [slot.key] + sorted(_alias(slot.key) - {slot.key})
        for key in candidates:
            field_key = source_map.get(key)
            field = fields.get(field_key or "")
            if field is None or key in taken:
                continue
            if data_binding.mismatch_reason(slot, field) is None:
                mapping[slot.key] = field.key
                taken.add(key)
                break
        if slot.required and slot.key not in mapping:
            return None
    return mapping


async def _relinked_source(
    db: AsyncSession,
    tenant_id: uuid.UUID,
    data_source: dict[str, Any],
    widget: data_binding.Widget,
) -> dict[str, Any] | None:
    """원본 연결을 새 블록 모양으로 — 검사(validate)를 통과한 것만"""
    source = data_source.get("source") or {}
    try:
        loaded = await data_binding.load_source(
            db, tenant_id, str(source.get("kind")), uuid.UUID(str(source.get("id")))
        )
    except ValueError:
        return None
    if loaded is None:
        return None
    mapping = _mapping(
        data_source.get("mapping") or {}, widget, {f.key: f for f in loaded.fields}
    )
    if mapping is None:
        return None
    raw: dict[str, Any] = {
        "mode": data_binding.MODE_CONTENT,
        "source": source,
        "sort": data_source.get("sort"),
        "mapping": mapping,
    }
    for key in ("category_id", "tag_id", "empty_text"):
        if data_source.get(key):
            raw[key] = data_source[key]
    if widget.repeat:
        limit = int(data_source.get("limit") or data_binding.DEFAULT_LIMIT)
        raw["limit"] = max(data_binding.LIMIT_MIN, min(limit, widget.max_limit))
    if widget.displays and data_source.get("display") in widget.displays:
        raw["display"] = data_source["display"]
    try:
        return await data_binding.validate(db, tenant_id, widget, raw)
    except HTTPException:
        return None


async def relink(
    db: AsyncSession,
    tenant_id: uuid.UUID,
    source_ids: list[uuid.UUID],
    target_ids: list[uuid.UUID],
    before: list[dict] | None = None,
    *,
    copies: bool = False,
) -> dict[uuid.UUID, uuid.UUID]:
    """연결을 다시 잇는다 — {원본 블록 id: 이은 블록 id}. commit 은 부른 쪽에서.

    before 를 주면 되살린 블록의 바꾸기 전 연결을 [{id, data_source}] 로 남긴다.
    copies 면 target 은 원본 블록 하나를 공통 블록으로 바꾼 사본들 — 같은 블록을 다른
    모양으로 보여 주는 것이라 종류(카드 → 목록)가 달라도 자리가 맞으면 잇는다 (T-365).
    """
    sources = [
        s
        for s in await _sections(db, tenant_id, source_ids)
        if data_binding.is_connected(s.data_source)
    ]
    if not sources:
        return {}
    candidates = await _sections(db, tenant_id, target_ids)
    targets = [s for s in candidates if not data_binding.is_connected(s.data_source)]
    connected = [s for s in candidates if data_binding.is_connected(s.data_source)]
    layouts = await _layouts(
        db, tenant_id, [s.id for s in sources] + [s.id for s in candidates]
    )
    # 되살린 블록이 이미 같은 원본에 이어져 있으면 또 잇지 않는다 — 같은 목록이 두 번
    already = {
        (block.kind, _source_key(s.data_source))
        for s in connected
        if (block := _block(s, layouts)).kind
    }
    target_blocks = sorted(
        (b for b in (_block(t, layouts) for t in targets) if b.kind),
        key=lambda b: (b.page_key, b.order),
    )
    target_rows = {t.id: t for t in targets}
    used: set[uuid.UUID] = set()
    linked: dict[uuid.UUID, uuid.UUID] = {}
    for source in sources:
        block = _block(source, layouts)
        if block.kind is None:
            continue
        if (block.kind, _source_key(source.data_source)) in already:
            continue
        if copies:
            choices = [b for b in target_blocks if b.id not in used]
        else:
            picked = _pick(block, target_blocks, used)
            choices = [picked] if picked else []
        found = None
        for target_block in choices:
            target = target_rows[target_block.id]
            widget = data_binding.widget_for(
                target.section_type,
                target.template_code,
                layouts.get(target.id) or None,
            )
            if widget is None or source.data_source is None:
                continue
            clean = await _relinked_source(db, tenant_id, source.data_source, widget)
            if clean is not None:
                found = (target, clean)
                break
        if found is None:
            continue
        target, clean = found
        if before is not None:
            before.append({"id": str(target.id), "data_source": target.data_source})
        target.data_source = clean
        used.add(target.id)
        linked[source.id] = target.id
    await db.flush()
    return linked


async def live_links(
    db: AsyncSession, tenant_id: uuid.UUID
) -> set[tuple[str, tuple[str, str]]]:
    """지금 보이는 블록의 연결 (종류, 원본) — 같은 목록을 두 번 남기지 않게 (T-359)"""
    rows = await db.execute(
        select(Section).where(
            Section.tenant_id == tenant_id,
            Section.deleted_at.is_(None),
            Section.data_source.is_not(None),
        )
    )
    connected = [s for s in rows.scalars() if data_binding.is_connected(s.data_source)]
    layouts = await _layouts(db, tenant_id, [s.id for s in connected])
    return {
        (block.kind, _source_key(s.data_source))
        for s in connected
        if (block := _block(s, layouts)).kind
    }


async def link_of(
    db: AsyncSession, tenant_id: uuid.UUID, section: Section
) -> tuple[str, tuple[str, str]] | None:
    """그 블록의 연결 (종류, 원본) — 연결하지 않았거나 종류가 없으면 None"""
    if not data_binding.is_connected(section.data_source):
        return None
    block = _block(section, await _layouts(db, tenant_id, [section.id]))
    if block.kind is None:
        return None
    return (block.kind, _source_key(section.data_source))


async def restore(db: AsyncSession, tenant_id: uuid.UUID, before: list[dict]) -> None:
    """relink 전 연결로 (롤백). commit 은 부른 쪽에서."""
    ids = [uuid.UUID(item["id"]) for item in before]
    rows = {s.id: s for s in await _sections(db, tenant_id, ids)}
    for item in before:
        section = rows.get(uuid.UUID(item["id"]))
        if section is not None:
            section.data_source = item["data_source"]
