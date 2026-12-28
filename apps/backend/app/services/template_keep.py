"""템플릿을 바꿀 때 새 템플릿에 없는 페이지 · 블록을 남긴다 (T-359, 전환 기획서 4.2).

`template._switch_changes` 가 보관 · 되살림 · 샘플 · 글 옮기기 · 연결 다시 잇기 뒤에
부른다. commit 하지 않는다 — 적용은 이어서 commit, 전환 미리보기는 저장점째 되돌린다.

- 이전 템플릿에만 있던 페이지는 같은 id · 주소의 공통 페이지(`origin = COMMON`)로 —
  메뉴 이름 · 순서 · 숨김 · 접근 권한 · 검색 설정은 페이지 행 그대로. 고객이 손댄
  페이지(고친 블록 · 블록 디자인 · 연결 · 게시판 글 · 페이지 설정 · 이름)와
  남는 페이지의 상위 페이지만 남기고, 예시 그대로인 페이지는 '제외 후보'로
  돌려준다(지금처럼 빠진다)
- 공통 페이지 · 직접 만든 페이지의 블록은 공통 블록 사본으로(`template_convert`),
  상단 제목 띠 · 게시판 · 지도 · 예약처럼 새 템플릿에도 같은 기능 블록이 있으면
  그 템플릿 블록으로
- 두 템플릿에 다 있는 페이지는 지금처럼 새 템플릿 블록이 먼저 — 짝을 못 찾은 고객
  블록만 공통 블록으로 바꿔 끝에 붙인다. 예시 그대로인 블록은 옮기지 않는다
- 재현할 수 없는 고객 값이 있으면 사본을 만들지 않고 `blocked` 로 — 적용은 막는다
- 사본은 원본 블록 id(`source_section_id`)를 갖는다. 원래 템플릿으로 돌아가면 원본이
  되살아나므로, 사본에서 고친 글을 원본에 옮기고 사본은 보관한다 (같은 내용이 두 번
  나오지 않게)
"""

import json
import uuid
from collections import defaultdict
from dataclasses import dataclass, field
from datetime import UTC, datetime
from typing import Any
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.data.template_samples import template_pages
from app.models.board import Board, BoardPost
from app.models.page import Page
from app.models.section import Section, SectionSetting
from app.models.template import Template
from app.services import code_layout, data_binding, page_access, template_relink
from app.services import template_convert as convert_rules
from app.services.locales import DEFAULT_LOCALE
from app.services.template_assets import resolve_sample_value

ORIGIN_TEMPLATE = "TEMPLATE"
ORIGIN_CUSTOM = "CUSTOM"
ORIGIN_COMMON = "COMMON"
HOME = "home"
HERO = "HERO_SLIDER"
# 새 템플릿에도 같은 종류가 있으면 그 템플릿 블록으로 옮기는 기능 블록
ADOPT_TYPES = frozenset({"SUB_HERO", "BOARD", "MAP", "RESERVATION"})
# 공통 블록으로 바꿀 수 없는 기능 — 새 템플릿에 없으면 손댄 경우 막는다
FUNCTION_TYPES = frozenset({"BOARD", "RESERVATION"})
# 기능 블록에서 늘 원본 값을 쓰는 칸 — 어느 게시판을 보여 줄지
ADOPT_KEEP_KEYS = frozenset({"board"})
LABEL_MAX = 100

# 막힌 이유
BLOCK_VALUES = "values"
BLOCK_FUNCTION = "function"


@dataclass
class Kept:
    created_ids: list[UUID] = field(default_factory=list)
    # 원래 템플릿으로 돌아가 보관한 사본
    archived_copy_ids: list[UUID] = field(default_factory=list)
    # 바꾸기 전 페이지 {id, origin} — 되돌리기용
    pages_before: list[dict[str, Any]] = field(default_factory=list)
    created_page_ids: list[UUID] = field(default_factory=list)
    kept_pages: list[str] = field(default_factory=list)
    excluded_pages: list[dict[str, str]] = field(default_factory=list)
    blocked: list[dict[str, Any]] = field(default_factory=list)
    # 원본 블록 id → 만든 사본 id
    converted: dict[UUID, list[UUID]] = field(default_factory=dict)
    # 새 템플릿의 같은 기능 블록으로 옮긴 원본 (나머지는 공통 블록)
    adopted: set[UUID] = field(default_factory=set)
    # 연결을 사본에 다시 이은 원본
    relinked: set[UUID] = field(default_factory=set)
    copied_back: int = 0
    # 다른 디자인을 고를 수 있는 원본 (T-362) — {원본 id: {candidates, default, layout}}
    choices: dict[UUID, dict[str, Any]] = field(default_factory=dict)


def _value(row: SectionSetting) -> convert_rules.Value:
    raw: Any = row.field_value or ""
    if row.value_type == "JSON":
        try:
            raw = json.loads(row.field_value or "null")
        except ValueError:
            raw = row.field_value or ""
    return convert_rules.Value(raw, bool(row.is_sample))


async def _rows(
    db: AsyncSession, tenant_id: UUID, ids: list[UUID]
) -> dict[UUID, list[SectionSetting]]:
    if not ids:
        return {}
    result = await db.execute(
        select(SectionSetting).where(
            SectionSetting.tenant_id == tenant_id, SectionSetting.section_id.in_(ids)
        )
    )
    by_section: dict[UUID, list[SectionSetting]] = defaultdict(list)
    for row in result.scalars():
        by_section[row.section_id].append(row)
    return by_section


def _fields(rows: list[SectionSetting]) -> dict[str, convert_rules.Value]:
    return {row.field_key: _value(row) for row in rows}


async def _sections(
    db: AsyncSession, tenant_id: UUID, ids: list[UUID]
) -> list[Section]:
    if not ids:
        return []
    result = await db.execute(
        select(Section)
        .where(Section.tenant_id == tenant_id, Section.id.in_(ids))
        .order_by(Section.page_key, Section.display_order, Section.created_at)
    )
    return list(result.scalars())


async def _boards_with_posts(db: AsyncSession, tenant_id: UUID) -> set[str]:
    """글이 있는 게시판 주소 — 게시판 블록 페이지를 남길지 본다"""
    rows = await db.execute(
        select(Board.slug)
        .join(BoardPost, BoardPost.board_id == Board.id)
        .where(
            Board.tenant_id == tenant_id,
            Board.deleted_at.is_(None),
            BoardPost.deleted_at.is_(None),
        )
        .group_by(Board.slug)
        .having(func.count(BoardPost.id) > 0)
    )
    return set(rows.scalars())


def _customer(
    section: Section, fields: dict[str, convert_rules.Value], boards: set[str]
) -> bool:
    """고객이 손댄 블록 — 고친 칸 · 연결 · 글이 있는 게시판"""
    if data_binding.is_connected(section.data_source):
        return True
    if section.section_type == "BOARD":
        board = fields.get("board")
        if board is not None and isinstance(board.value, str) and board.value in boards:
            return True
    return convert_rules.edited(fields)


def _edited_lists(fields: dict[str, convert_rules.Value]) -> bool:
    """고객이 고친 목록 칸 — 글 옮기기(T-327)는 글자 칸만 옮긴다"""
    return any(
        not v.sample
        and isinstance(v.value, (list, dict))
        and v.value
        and not convert_rules.ui_key(k)
        for k, v in fields.items()
    )


def _page_changed(row: Page, info: dict | None) -> bool:
    """페이지 설정을 고쳤는가 — 이름 · 검색 설정 · 접근 권한"""
    renamed = (
        info is not None
        and row.title != row.page_key
        and row.title != str(info.get("title") or "")[:30]
    )
    return bool(
        renamed
        or row.seo_title
        or row.seo_description
        or row.og_image_url
        or row.noindex
        or row.canonical_url
        or row.access_level != page_access.PUBLIC
    )


def _target_samples(template: Template) -> dict[str, list[tuple[str, dict]]]:
    """새 템플릿 샘플 블록 종류 → [(페이지, 칸)]"""
    pages = (template.sample_content or {}).get("pages") or {}
    out: dict[str, list[tuple[str, dict]]] = defaultdict(list)
    if isinstance(pages, dict):
        for page_key, items in pages.items():
            for item in items or []:
                out[item["section_type"]].append(
                    (page_key, resolve_sample_value(item.get("settings") or {}))
                )
    return out


def _setting(
    tenant_id: UUID, section_id: UUID, key: str, value: Any, sample: bool
) -> SectionSetting:
    text, value_type = convert_rules.dumps(value)
    now = datetime.now(UTC)
    return SectionSetting(
        id=uuid.uuid4(),
        tenant_id=tenant_id,
        section_id=section_id,
        field_key=key,
        field_value=text,
        value_type=value_type,
        is_sample=sample,
        created_at=now,
        updated_at=now,
    )


def _new_copy(
    db: AsyncSession,
    tenant_id: UUID,
    source: Section,
    section_type: str,
    code: str,
    order: int,
) -> Section:
    now = datetime.now(UTC)
    copy = Section(
        id=uuid.uuid4(),
        tenant_id=tenant_id,
        section_type=section_type,
        label=(source.label or section_type)[:LABEL_MAX],
        display_order=order,
        is_active=source.is_active,
        page_key=source.page_key,
        template_code=code,
        source_section_id=source.id,
        created_at=now,
        updated_at=now,
    )
    db.add(copy)
    return copy


def _common_copies(
    db: AsyncSession,
    tenant_id: UUID,
    source: Section,
    blocks: list[convert_rules.Block],
    order: int,
) -> list[Section]:
    copies = []
    for block in blocks:
        copy = _new_copy(
            db, tenant_id, source, "CONTENT_BLOCK", code_layout.COMMON_CODE, order
        )
        db.add(_setting(tenant_id, copy.id, convert_rules.LAYOUT, block.layout, True))
        for key, (value, sample) in block.settings.items():
            db.add(_setting(tenant_id, copy.id, key, value, sample))
        copies.append(copy)
    return copies


def _adopted_copy(
    db: AsyncSession,
    tenant_id: UUID,
    source: Section,
    fields: dict[str, convert_rules.Value],
    target: dict,
    code: str,
    order: int,
    same_page: bool,
) -> Section:
    """새 템플릿의 같은 기능 블록 — 새 템플릿 예시 칸에 원본 값을 (같은 이름 칸만).

    원본에 없는 칸은 새 템플릿 예시 — 다른 페이지 예시면 글 칸은 비운다
    (자주 묻는 질문 페이지 설명이 연혁 상단에 붙지 않게, 모양 설정은 그대로)
    """
    copy = _new_copy(db, tenant_id, source, source.section_type, code, order)
    for key, sample_value in target.items():
        found = fields.get(key)
        use_source = found is not None and (
            key in ADOPT_KEEP_KEYS or not convert_rules.ui_key(key)
        )
        if found is not None and use_source:
            db.add(_setting(tenant_id, copy.id, key, found.value, found.sample))
        elif same_page or convert_rules.ui_key(key):
            db.add(_setting(tenant_id, copy.id, key, sample_value, True))
        else:
            db.add(_setting(tenant_id, copy.id, key, "", True))
    for key in ADOPT_KEEP_KEYS:
        found = fields.get(key)
        if found is not None and key not in target:
            db.add(_setting(tenant_id, copy.id, key, found.value, found.sample))
    return copy


# ── 원래 템플릿으로 돌아갈 때 ─────────────────────────────────────────────


async def _return_copies(
    db: AsyncSession,
    tenant_id: UUID,
    restored: set[UUID],
    values_before: list[dict],
    kept: Kept,
) -> None:
    """되살린 원본의 공통 블록 사본 — 고친 글을 원본으로 옮기고 사본은 보관"""
    if not restored:
        return
    copies = list(
        (
            await db.execute(
                select(Section)
                .where(
                    Section.tenant_id == tenant_id,
                    Section.deleted_at.is_(None),
                    Section.template_code == code_layout.COMMON_CODE,
                    Section.source_section_id.in_(list(restored)),
                )
                .order_by(Section.display_order, Section.created_at)
            )
        ).scalars()
    )
    if not copies:
        return
    by_source: dict[UUID, list[Section]] = defaultdict(list)
    for copy in copies:
        assert copy.source_section_id is not None
        by_source[copy.source_section_id].append(copy)
    rows = await _rows(db, tenant_id, [c.id for c in copies] + list(by_source))
    sources = {s.id: s for s in await _sections(db, tenant_id, list(by_source))}
    now = datetime.now(UTC)
    for source_id, group in by_source.items():
        source = sources.get(source_id)
        if source is None:
            continue
        source_rows = {r.field_key: r for r in rows.get(source_id, [])}
        source_fields = _fields(list(source_rows.values()))
        conversion = convert_rules.convert(source.section_type, source_fields)
        blocks = conversion.blocks
        # 전환안에서 다른 디자인을 골라 만든 사본이면 그 디자인으로 맞춰 본다 (T-363)
        choice = conversion.choice
        if choice is not None:
            index = next(i for i, b in enumerate(blocks) if b is choice)
            chosen = (
                _fields(rows.get(group[index].id, [])).get(convert_rules.LAYOUT)
                if index < len(group)
                else None
            )
            if chosen is not None and chosen.value in choice.candidates:
                blocks = convert_rules.convert(
                    source.section_type, source_fields, chosen.value
                ).blocks
        changed = False
        for copy, block in zip(group, blocks, strict=False):
            copy_fields = _fields(rows.get(copy.id, []))
            layout = copy_fields.get(convert_rules.LAYOUT)
            if layout is None or layout.value != block.layout:
                continue
            for key, (value, _) in convert_rules.invert(
                block, copy_fields, source_fields
            ).items():
                row = source_rows.get(key)
                if row is None:
                    continue
                text, value_type = convert_rules.dumps(value)
                if row.field_value == text:
                    continue
                values_before.append(
                    {
                        "id": str(row.id),
                        "value": row.field_value,
                        "type": row.value_type,
                        "is_sample": row.is_sample,
                        "updated_at": row.updated_at.isoformat()
                        if row.updated_at
                        else None,
                    }
                )
                row.field_value = text
                row.value_type = value_type
                row.is_sample = False
                row.updated_at = now
                changed = True
        kept.copied_back += 1 if changed else 0
        for copy in group:
            copy.archived = True
            copy.deleted_at = now
            copy.updated_at = now
            kept.archived_copy_ids.append(copy.id)


# ── 페이지 ─────────────────────────────────────────────────────────────


async def _live_pages(db: AsyncSession, tenant_id: UUID) -> dict[str, Page]:
    rows = await db.execute(
        select(Page).where(
            Page.tenant_id == tenant_id,
            Page.deleted_at.is_(None),
            Page.locale == DEFAULT_LOCALE,
        )
    )
    return {row.page_key: row for row in rows.scalars()}


async def _deleted_pages(
    db: AsyncSession, tenant_id: UUID, keys: set[str]
) -> dict[str, Page]:
    """휴지통에 있는 같은 주소 페이지 — 되돌리기가 지운 공통 페이지 (T-370).
    주소는 사업체마다 하나라(uq_pages_tenant_key) 새로 만들지 않고 되살린다."""
    if not keys:
        return {}
    rows = await db.execute(
        select(Page).where(
            Page.tenant_id == tenant_id,
            Page.deleted_at.is_not(None),
            Page.page_key.in_(keys),
        )
    )
    return {row.page_key: row for row in rows.scalars()}


async def _linked_pages(db: AsyncSession, tenant_id: UUID) -> set[str]:
    """고객이 더한 게시판 · 콘텐츠 연결 섹션이 있는 페이지"""
    rows = await db.execute(
        select(Section.page_key).where(
            Section.tenant_id == tenant_id,
            Section.deleted_at.is_(None),
            Section.section_type.in_(code_layout.LINKED_TYPES),
        )
    )
    return set(rows.scalars())


async def keep(
    db: AsyncSession,
    tenant_id: UUID,
    template: Template,
    from_code: str | None,
    archived_ids: list[UUID],
    unarchived_ids: list[UUID],
    carried: dict[UUID, str],
    relinked: dict[UUID, UUID],
    values_before: list[dict],
    layouts: dict[str, str] | None = None,
) -> Kept:
    """새 템플릿에 없는 페이지 · 블록을 남긴다. commit 은 부른 쪽에서.

    layouts: 전환안에서 관리자가 고른 디자인 {원본 블록 id: 공통 목록} (T-362)
    """
    kept = Kept()
    chosen = layouts or {}
    code = code_layout.owner_code(template)
    if code is None:
        return kept
    restored = set(unarchived_ids)
    await _return_copies(db, tenant_id, restored, values_before, kept)

    new_keys = {p["key"] for p in template_pages(code)} | set(_sample_keys(template))
    old_info = await _old_pages(db, from_code)
    targets = _target_samples(template)
    pages = await _live_pages(db, tenant_id)
    linked_pages = await _linked_pages(db, tenant_id)
    boards = await _boards_with_posts(db, tenant_id)

    sources = [
        s
        for s in await _sections(db, tenant_id, archived_ids)
        if s.section_type not in code_layout.LINKED_TYPES
    ]
    rows = await _rows(db, tenant_id, [s.id for s in sources])
    fields = {s.id: _fields(rows.get(s.id, [])) for s in sources}
    # 원래 템플릿으로 돌아가며 되살린 원본에서 나온 블록 — 원본이 다시 보인다
    derived = {s.id for s in sources if s.source_section_id in restored}
    # 이 템플릿에 예전에 옮겨 둔 사본이 되살아났다 — 다시 옮기면 그 사본은 보관 (T-363,
    # A → B → A 를 반복해도 같은 블록이 두 번 보이지 않게)
    revived = {
        s.source_section_id: s.id
        for s in await _sections(db, tenant_id, list(restored))
        if s.source_section_id is not None and s.template_code == code
    }
    by_page: dict[str, list[Section]] = defaultdict(list)
    for section in sources:
        by_page[section.page_key].append(section)

    # 1) 다시 새 템플릿 페이지가 된 공통 페이지 (휴지통 포함 — 페이지 맞추기가 살린다)
    back = await db.execute(
        select(Page).where(
            Page.tenant_id == tenant_id,
            Page.origin == ORIGIN_COMMON,
            Page.page_key.in_(new_keys),
        )
    )
    for row in back.scalars():
        kept.pages_before.append({"id": str(row.id), "origin": row.origin})
        row.origin = ORIGIN_TEMPLATE

    # 2) 이전 템플릿에만 있던 페이지 — 손댄 페이지와 그 상위 페이지만 남긴다
    candidates = {
        key
        for key, row in pages.items()
        if row.origin == ORIGIN_TEMPLATE and key not in new_keys
    }
    candidates |= {
        key
        for key in by_page
        if key not in pages and key not in new_keys and key in old_info
    }
    candidates.discard(HOME)

    def parent_of(key: str) -> str | None:
        row = pages.get(key)
        if row is not None:
            return row.parent_key
        return (old_info.get(key) or {}).get("parent")

    touched = {
        key
        for key in candidates
        if key in linked_pages
        or any(
            # 디자인만 바꾼 블록도 손댄 것 — 페이지째 빠지지 않게 (T-373)
            _customer(s, fields[s.id], boards) or bool(s.style)
            for s in by_page.get(key, [])
        )
        or (key in pages and _page_changed(pages[key], old_info.get(key)))
    }
    keep_keys = set(touched)
    anchors = set(touched) | {
        key
        for key, row in pages.items()
        if row.origin in (ORIGIN_CUSTOM, ORIGIN_COMMON) and key not in new_keys
    }
    for key in anchors:
        parent, seen = parent_of(key), {key}
        while parent and parent not in seen:
            seen.add(parent)
            if parent in candidates:
                keep_keys.add(parent)
            parent = parent_of(parent)
    trashed = await _deleted_pages(db, tenant_id, keep_keys - set(pages))
    for order, key in enumerate(sorted(keep_keys, key=_old_order(old_info))):
        found = pages.get(key)
        if found is not None:
            kept.pages_before.append({"id": str(found.id), "origin": found.origin})
            found.origin = ORIGIN_COMMON
            continue
        info = old_info.get(key) or {"title": key}
        in_trash = trashed.get(key)
        if in_trash is None:
            row = Page(id=uuid.uuid4(), tenant_id=tenant_id, page_key=key)
            db.add(row)
        else:
            row = in_trash
        # 되살린 행도 새로 만든 것처럼 — 되돌리면 다시 지운다 (T-370)
        row.deleted_at = None
        row.title = str(info.get("title") or key)[:30]
        row.origin = ORIGIN_COMMON
        row.parent_key = info.get("parent")
        row.display_order = order
        pages[key] = row
        kept.created_page_ids.append(row.id)
    kept.kept_pages = sorted(keep_keys)
    kept.excluded_pages = [
        {
            "page_key": key,
            "title": pages[key].title
            if key in pages
            else str((old_info.get(key) or {}).get("title") or key),
        }
        for key in sorted(candidates - keep_keys)
    ]

    # 3) 블록 — 공통 · 직접 만든 페이지는 모두, 두 템플릿 페이지는 짝 없는 고객 블록만
    whole = {
        key
        for key, row in pages.items()
        if key not in new_keys and row.origin in (ORIGIN_COMMON, ORIGIN_CUSTOM)
    }
    new_by_page: dict[str, list[tuple[float, int, Section]]] = defaultdict(list)
    connected: dict[UUID, list[UUID]] = {}
    # 이미 보이는 블록이 같은 목록에 이어져 있으면 그 블록이 보여 준다 (중복 방지)
    live_links = await template_relink.live_links(db, tenant_id)
    for section in sources:
        key = section.page_key
        values = fields[section.id]
        if section.id in derived:
            continue
        link = await template_relink.link_of(db, tenant_id, section)
        if link is not None and link in live_links:
            continue
        if key not in whole:
            if key not in new_keys or section.section_type in ADOPT_TYPES:
                continue
            if not _customer(section, values, boards) or section.id in relinked:
                continue
            if section.id in carried and (
                section.section_type == HERO or not _edited_lists(values)
            ):
                continue
        made = _convert_one(
            db,
            tenant_id,
            section,
            values,
            targets,
            code,
            boards,
            kept,
            chosen.get(str(section.id)),
        )
        if made and section.id in kept.adopted and section.id in revived:
            await code_layout.set_archived(
                db, tenant_id, [revived[section.id]], archived=True
            )
        if made:
            kept.converted[section.id] = [c.id for c in made]
            kept.created_ids += [c.id for c in made]
            for index, copy in enumerate(made):
                new_by_page[key].append((section.display_order, index, copy))
            if data_binding.is_connected(section.data_source):
                connected[section.id] = [c.id for c in made]
    await db.flush()
    await _place(db, tenant_id, new_by_page, whole)
    # 연결한 블록은 사본에 다시 잇는다 (T-355) — 사본은 같은 블록이라 종류가 달라도
    # 자리가 맞으면 (카드 → 목록, T-365)
    for source_id, copy_ids in connected.items():
        if await template_relink.relink(
            db, tenant_id, [source_id], copy_ids, copies=True
        ):
            kept.relinked.add(source_id)
    await db.flush()
    return kept


def _sample_keys(template: Template) -> list[str]:
    pages = (template.sample_content or {}).get("pages") or {}
    return list(pages) if isinstance(pages, dict) else []


async def _old_pages(db: AsyncSession, from_code: str | None) -> dict[str, dict]:
    """바꾸기 전 템플릿 페이지 {key: {key, title, parent?}} — 샘플에만 있는 페이지도"""
    if not from_code or from_code == code_layout.COMMON_CODE:
        return {}
    info = {p["key"]: p for p in template_pages(from_code)}
    found = (
        await db.execute(select(Template).where(Template.code == from_code).limit(1))
    ).scalar_one_or_none()
    for key in _sample_keys(found) if found is not None else []:
        info.setdefault(key, {"key": key, "title": key})
    return info


def _old_order(old_info: dict[str, dict]) -> Any:
    keys = list(old_info)

    def order(key: str) -> tuple[int, str]:
        return (keys.index(key) if key in keys else len(keys), key)

    return order


def _convert_one(
    db: AsyncSession,
    tenant_id: UUID,
    section: Section,
    values: dict[str, convert_rules.Value],
    targets: dict[str, list[tuple[str, dict]]],
    code: str,
    boards: set[str],
    kept: Kept,
    choose: str | None = None,
) -> list[Section]:
    """원본 블록 하나 → 사본 (새 템플릿 기능 블록 · 공통 블록). 막히면 빈 목록"""
    stype = section.section_type
    if stype in ADOPT_TYPES and targets.get(stype):
        same_page = [s for p, s in targets[stype] if p == section.page_key]
        target = same_page[0] if same_page else targets[stype][0][1]
        kept.adopted.add(section.id)
        return [
            _adopted_copy(
                db,
                tenant_id,
                section,
                values,
                target,
                code,
                section.display_order,
                bool(same_page),
            )
        ]
    customer = _customer(section, values, boards)
    if stype in FUNCTION_TYPES:
        if customer:
            kept.blocked.append(_blocked(section, [], BLOCK_FUNCTION))
        return []
    conversion = convert_rules.convert(stype, values, choose)
    if conversion.choice is not None:
        kept.choices[section.id] = {
            "candidates": list(conversion.choice.candidates),
            "default": conversion.default_layout,
            "layout": conversion.choice.layout,
        }
    if conversion.edited_problems:
        kept.blocked.append(_blocked(section, conversion.edited_problems, BLOCK_VALUES))
        return []
    if not conversion.blocks:
        return []
    return _common_copies(
        db, tenant_id, section, conversion.blocks, section.display_order
    )


def _blocked(section: Section, keys: list[str], reason: str) -> dict[str, Any]:
    return {
        "section_id": str(section.id),
        "page_key": section.page_key,
        "label": section.label,
        "section_type": section.section_type,
        "fields": keys,
        "reason": reason,
    }


async def _place(
    db: AsyncSession,
    tenant_id: UUID,
    new_by_page: dict[str, list[tuple[float, int, Section]]],
    whole: set[str],
) -> None:
    """사본 자리 — 공통 · 직접 페이지는 원본 순서 그대로, 두 템플릿 페이지는 끝에"""
    for page_key, made in new_by_page.items():
        made_ids = {copy.id for _, _, copy in made}
        live = [
            s
            for s in (
                await db.execute(
                    select(Section)
                    .where(
                        Section.tenant_id == tenant_id,
                        Section.page_key == page_key,
                        Section.deleted_at.is_(None),
                    )
                    .order_by(Section.display_order, Section.created_at)
                )
            ).scalars()
            if s.id not in made_ids
        ]
        if page_key in whole:
            ordered = sorted(
                [(float(s.display_order), -1, s) for s in live] + made,
                key=lambda item: (item[0], item[1]),
            )
            sections = [s for _, _, s in ordered]
        else:
            sections = live + [
                s for _, _, s in sorted(made, key=lambda item: (item[0], item[1]))
            ]
        for order, section in enumerate(sections):
            section.display_order = order
    await db.flush()


async def restore_pages(
    db: AsyncSession,
    tenant_id: UUID,
    pages_before: list[dict[str, Any]],
    created_page_ids: list[UUID],
) -> None:
    """되돌리기 — 공통 페이지로 바꾼 페이지는 원래 종류로, 새로 만든 공통 페이지는
    이전 템플릿 페이지로 지운다(그 템플릿으로 돌아가면 페이지 맞추기가 되살린다).
    commit 은 부른 쪽에서."""
    ids = [UUID(item["id"]) for item in pages_before] + created_page_ids
    if not ids:
        return
    rows = {
        row.id: row
        for row in (
            await db.execute(
                select(Page).where(Page.tenant_id == tenant_id, Page.id.in_(ids))
            )
        ).scalars()
    }
    for item in pages_before:
        row = rows.get(UUID(item["id"]))
        if row is not None:
            row.origin = item["origin"]
    now = datetime.now(UTC)
    for page_id in created_page_ids:
        row = rows.get(page_id)
        if row is not None:
            row.origin = ORIGIN_TEMPLATE
            row.deleted_at = now
    await db.flush()


async def mark_sources(
    db: AsyncSession,
    tenant_id: UUID,
    relinked: dict[UUID, UUID],
    created_ids: list[UUID],
) -> None:
    """새로 만든 블록에 연결을 이었으면 원본 블록 id 를 남긴다 (되살린 블록은 원본)"""
    created = set(created_ids)
    targets = {t: s for s, t in relinked.items() if t in created}
    for section in await _sections(db, tenant_id, list(targets)):
        if section.source_section_id is None:
            section.source_section_id = targets[section.id]
    await db.flush()
