"""템플릿을 바꿀 때 같은 종류 블록의 글 · 이미지를 옮긴다 (T-327, 관리자 기획서 11.12).

- '내 콘텐츠 유지'로 코드형 템플릿을 **처음** 쓸 때, 그 템플릿 샘플로 새로 시작하는
  페이지에만 — 예전에 쓰던 구성이 보관돼 있으면 그대로 되살리고 옮기지 않는다
- 두 템플릿에 함께 있는 페이지(홈 · 공지 · 예약 등)에서 같은 종류 블록끼리 순서대로
  짝짓는다. `CONTENT_BLOCK` 은 배치(`layout`)까지 같아야 한다. 게시판 섹션은 옮기지 않음
- 고객이 고친 칸(`is_sample = false`)의 글자 칸만 — 예시 그대로인 칸 · 목록(JSON) 칸 ·
  링크 주소 · 배치 같은 설정 칸은 옮기지 않는다. 이미지 주소는 옮긴다
- 메인 비주얼은 칸 이름이 템플릿마다 달라(한 장 제목 · 설명 ↔ 슬라이드 목록) 첫
  슬라이드와 서로 맞춘다
- 옮긴 칸은 고객 값(`is_sample = false`). 되돌리면(롤백) 새로 만든 섹션째 정리된다
- 예전에 쓰던 템플릿으로 돌아갈 때도(T-329) 되살린 블록에 옮긴다 — 같은 칸이면 더
  나중에 고친 쪽이 이긴다. 바꾸기 전 값은 되돌리기용으로 남긴다
"""

import json
from collections import defaultdict
from datetime import UTC, datetime
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.section import Section, SectionSetting
from app.services.template_assets import resolve_sample_value

# 옮기지 않는 섹션 — 없음. 게시판은 어느 게시판인지(board 칸)는 옮기지 않고 같은
# 게시판끼리만 짝지어 제목 · 설명 글만 옮긴다 (T-371, 예전엔 통째로 건너뛰어 고친
# 공지 안내 문구가 새 템플릿 예시로 바뀌었다)
SKIP_TYPES: frozenset[str] = frozenset()
BOARD = "BOARD"
# 옮기지 않는 칸 — 배치 · 모양 설정, 게시판 연결
SKIP_KEYS = frozenset(
    {
        "layout",
        "board",
        "variant",
        "category",
        "tone",
        "head_style",
        "plain",
        "open_first",
    }
)
HERO = "HERO_SLIDER"
SLIDES = "slides"
# 메인 비주얼 한 장 칸 ↔ 첫 슬라이드 칸
HERO_SLIDE_KEYS = {
    "title": "title",
    "description": "copy_primary",
    "image_url": "image_url",
}

# 전환 미리보기 — 옮겨지는 곳: 새로 시작하는 페이지의 블록 · 되살린 예전 블록
CARRIED_NEW = "new"
CARRIED_RESTORED = "restored"

# (페이지, 블록 종류, 배치) — 같은 자리끼리 짝짓는다
Slot = tuple[str, str, str]


def _carry_key(key: str) -> bool:
    """옮길 칸 — 링크 주소 · 페이지 연결은 템플릿마다 달라 빼고, 이미지 주소는 옮긴다"""
    if key in SKIP_KEYS:
        return False
    if key.endswith("_url") or key.endswith("_page"):
        return "image" in key
    return True


def _slot(page_key: str, section_type: str, settings: dict[str, object]) -> Slot:
    """같은 자리 — 꾸밈 블록은 배치(layout), 게시판은 어느 게시판(board)까지 같아야"""
    key = {"CONTENT_BLOCK": "layout", BOARD: "board"}.get(section_type)
    kind = settings.get(key) if key else None
    return (page_key, section_type, kind if isinstance(kind, str) else "")


def _sample_values(item: dict) -> dict[str, object]:
    return {k: resolve_sample_value(v) for k, v in (item.get("settings") or {}).items()}


# 원본 블록 하나 — 고객이 고친 칸 {key: (값, 형식)} 과 고친 때 {key: 시각}
Edited = dict[str, tuple[str, str]]
Source = tuple[Edited, dict[str, datetime], UUID]


async def _source_values(
    db: AsyncSession, tenant_id: UUID, section_ids: list[UUID]
) -> dict[Slot, list[Edited]]:
    """옮길 원본 — 자리별로 블록 순서대로, 고객이 고친 칸 {key: (값, 형식)}"""
    collected = await _collect(db, tenant_id, section_ids)
    return {slot: [item[0] for item in items] for slot, items in collected.items()}


async def _sections_with_rows(
    db: AsyncSession, tenant_id: UUID, section_ids: list[UUID]
) -> list[tuple[Section, list[SectionSetting]]]:
    """섹션과 그 칸 — 페이지 · 순서대로"""
    if not section_ids:
        return []
    sections = (
        (
            await db.execute(
                select(Section)
                .where(Section.tenant_id == tenant_id, Section.id.in_(section_ids))
                .order_by(Section.page_key, Section.display_order, Section.created_at)
            )
        )
        .scalars()
        .all()
    )
    settings = (
        (
            await db.execute(
                select(SectionSetting).where(
                    SectionSetting.tenant_id == tenant_id,
                    SectionSetting.section_id.in_(section_ids),
                )
            )
        )
        .scalars()
        .all()
    )
    by_section: dict[UUID, list[SectionSetting]] = defaultdict(list)
    for setting in settings:
        by_section[setting.section_id].append(setting)
    return [(section, by_section[section.id]) for section in sections]


def _section_slot(section: Section, rows: list[SectionSetting]) -> Slot:
    values: dict[str, object] = {
        s.field_key: s.field_value for s in rows if s.field_key in ("layout", "board")
    }
    return _slot(section.page_key, section.section_type, values)


async def _collect(
    db: AsyncSession, tenant_id: UUID, section_ids: list[UUID]
) -> dict[Slot, list[Source]]:
    """옮길 원본 — 자리별로 블록 순서대로 (고친 칸, 고친 때)"""
    result: dict[Slot, list[Source]] = defaultdict(list)
    for section, rows in await _sections_with_rows(db, tenant_id, section_ids):
        if section.section_type in SKIP_TYPES:
            continue
        edited_rows = [
            s for s in rows if not s.is_sample and (s.field_value or "").strip()
        ]
        edited = {s.field_key: (s.field_value or "", s.value_type) for s in edited_rows}
        stamps = {s.field_key: s.updated_at for s in edited_rows if s.updated_at}
        result[_section_slot(section, rows)].append((edited, stamps, section.id))
    return result


def _hero_values(
    edited: dict[str, tuple[str, str]], target: dict[str, object]
) -> dict[str, tuple[str, str]]:
    """메인 비주얼 — 한 장 칸 ↔ 첫 슬라이드"""
    out: dict[str, tuple[str, str]] = {}
    target_slides = target.get(SLIDES)
    if isinstance(target_slides, list) and target_slides:
        # 한 장 칸 → 첫 슬라이드 (원본도 슬라이드 목록이면 목록째)
        first = dict(target_slides[0]) if isinstance(target_slides[0], dict) else {}
        changed = False
        for src_key, slide_key in HERO_SLIDE_KEYS.items():
            if src_key in edited and edited[src_key][1] == "STRING":
                first[slide_key] = edited[src_key][0]
                changed = True
        if SLIDES in edited and edited[SLIDES][1] == "JSON":
            return {SLIDES: edited[SLIDES]}
        if changed:
            slides = [first, *target_slides[1:]]
            out[SLIDES] = (json.dumps(slides, ensure_ascii=False), "JSON")
        return out
    if SLIDES in edited and edited[SLIDES][1] == "JSON":
        # 첫 슬라이드 → 한 장 칸
        try:
            source_slides = json.loads(edited[SLIDES][0])
        except ValueError:
            return out
        if not isinstance(source_slides, list) or not source_slides:
            return out
        first_slide = source_slides[0]
        if isinstance(first_slide, dict):
            for src_key, slide_key in HERO_SLIDE_KEYS.items():
                value = first_slide.get(slide_key)
                if src_key in target and isinstance(value, str) and value.strip():
                    out[src_key] = (value, "STRING")
    return out


def _values_for(
    section_type: str, edited: dict[str, tuple[str, str]], target: dict[str, object]
) -> dict[str, tuple[str, str]]:
    """원본 블록에서 이 샘플 블록으로 옮길 칸"""
    out = _hero_values(edited, target) if section_type == HERO else {}
    for key, (value, value_type) in edited.items():
        if key in out or key == SLIDES or not _carry_key(key):
            continue
        if value_type == "STRING" and isinstance(target.get(key), str):
            out[key] = (value, value_type)
    return out


def plan(
    sources: dict[Slot, list[dict[str, tuple[str, str]]]],
    samples: dict[str, list[dict]],
    pages: list[str],
) -> dict[tuple[str, int], dict[str, tuple[str, str]]]:
    """(페이지, 샘플 블록 순번) → 옮길 칸. 옮길 칸이 있는 블록만"""
    result: dict[tuple[str, int], dict[str, tuple[str, str]]] = {}
    for page_key in pages:
        seen: dict[Slot, int] = defaultdict(int)
        for index, item in enumerate(samples.get(page_key) or []):
            section_type = item.get("section_type") or ""
            target = _sample_values(item)
            slot = _slot(page_key, section_type, target)
            nth = seen[slot]
            seen[slot] += 1
            if section_type in SKIP_TYPES:
                continue
            candidates = sources.get(slot) or []
            if nth >= len(candidates):
                continue
            values = _values_for(section_type, candidates[nth], target)
            if values:
                result[(page_key, index)] = values
    return result


async def planned_count(
    db: AsyncSession,
    tenant_id: UUID,
    source_ids: list[UUID],
    samples: dict[str, list[dict]],
    pages: list[str],
) -> int:
    """확인 창용 — 글 · 이미지가 옮겨지는 블록 수"""
    sources = await _source_values(db, tenant_id, source_ids)
    return len(plan(sources, samples, pages))


async def carried_sources(
    db: AsyncSession,
    tenant_id: UUID,
    source_ids: list[UUID],
    samples: dict[str, list[dict]],
    pages: list[str],
    restored_ids: list[UUID],
) -> dict[UUID, str]:
    """전환 미리보기 — 글 · 사진이 옮겨지는 원본 블록 {id: 어디로}.
    carry_over · carry_into 와 같은 계획(plan · _into_plan)으로 고른다 (T-354)."""
    collected = await _collect(db, tenant_id, source_ids)
    ids = {slot: [item[2] for item in items] for slot, items in collected.items()}
    planned = plan(
        {slot: [item[0] for item in items] for slot, items in collected.items()},
        samples,
        pages,
    )
    out: dict[UUID, str] = {}
    for page_key in pages:
        seen: dict[Slot, int] = defaultdict(int)
        for index, item in enumerate(samples.get(page_key) or []):
            target = _sample_values(item)
            slot = _slot(page_key, item.get("section_type") or "", target)
            nth = seen[slot]
            seen[slot] += 1
            if (page_key, index) in planned:
                out[ids[slot][nth]] = CARRIED_NEW
    pairs: dict[UUID, UUID] = {}
    await _into_plan(db, tenant_id, source_ids, restored_ids, pairs)
    for source_id in pairs.values():
        out.setdefault(source_id, CARRIED_RESTORED)
    return out


def _planned_sources(
    samples: dict[str, list[dict]],
    pages: list[str],
    ids: dict[Slot, list[UUID]],
) -> dict[tuple[str, int], UUID]:
    """(페이지, 샘플 블록 순번) → 짝지은 원본 블록 id — plan 과 같은 짝짓기"""
    out: dict[tuple[str, int], UUID] = {}
    for page_key in pages:
        seen: dict[Slot, int] = defaultdict(int)
        for index, item in enumerate(samples.get(page_key) or []):
            target = _sample_values(item)
            slot = _slot(page_key, item.get("section_type") or "", target)
            nth = seen[slot]
            seen[slot] += 1
            candidates = ids.get(slot) or []
            if nth < len(candidates):
                out[(page_key, index)] = candidates[nth]
    return out


async def carry_over(
    db: AsyncSession,
    tenant_id: UUID,
    source_ids: list[UUID],
    samples: dict[str, list[dict]],
    pages: list[str],
    created_ids: list[UUID],
) -> int:
    """새로 만든 샘플 블록에 옮긴다 — 옮긴 블록 수. commit 은 부른 쪽에서.

    옮긴 블록에는 원본 블록 id 를 남긴다 — 원래 템플릿으로 돌아가면 원본이 되살아나
    이 블록을 공통 블록으로 다시 남기지 않는다 (T-359)
    """
    collected = await _collect(db, tenant_id, source_ids)
    sources = {slot: [item[0] for item in items] for slot, items in collected.items()}
    source_ids_by_slot = {
        slot: [item[2] for item in items] for slot, items in collected.items()
    }
    planned = plan(sources, samples, pages)
    if not planned or not created_ids:
        return 0
    # copy_pages 는 페이지마다 샘플 순서(display_order = 순번)로 만든다
    created = (
        (
            await db.execute(
                select(Section).where(
                    Section.tenant_id == tenant_id, Section.id.in_(created_ids)
                )
            )
        )
        .scalars()
        .all()
    )
    by_slot = {(s.page_key, s.display_order): s for s in created}
    origins = _planned_sources(samples, pages, source_ids_by_slot)
    now = datetime.now(UTC)
    carried = 0
    for (page_key, index), values in planned.items():
        target = by_slot.get((page_key, index))
        if target is None:
            continue
        section_id = target.id
        target.source_section_id = origins.get((page_key, index))
        rows = (
            (
                await db.execute(
                    select(SectionSetting).where(
                        SectionSetting.tenant_id == tenant_id,
                        SectionSetting.section_id == section_id,
                        SectionSetting.field_key.in_(list(values)),
                    )
                )
            )
            .scalars()
            .all()
        )
        for row in rows:
            value, value_type = values[row.field_key]
            row.field_value = value
            row.value_type = value_type
            row.is_sample = False
            row.updated_at = now
        carried += 1 if rows else 0
    await db.flush()
    return carried


async def paired_targets(
    db: AsyncSession,
    tenant_id: UUID,
    source_ids: list[UUID],
    samples: dict[str, list[dict]],
    pages: list[str],
    created_ids: list[UUID],
) -> dict[UUID, UUID]:
    """새로 만든 샘플 블록 id → 짝지은 원본 블록 id — 글을 옮기는 짝짓기와 같게.

    글은 고치지 않고 디자인만 바꾼 블록도 짝지어 디자인을 옮긴다 (T-373).
    `carry_over` 처럼 copy_pages 직후(블록 순서 = 샘플 순번)에 불러야 한다
    """
    if not created_ids or not source_ids:
        return {}
    collected = await _collect(db, tenant_id, source_ids)
    ids_by_slot = {
        slot: [item[2] for item in items] for slot, items in collected.items()
    }
    origins = _planned_sources(samples, pages, ids_by_slot)
    if not origins:
        return {}
    created = (
        (
            await db.execute(
                select(Section).where(
                    Section.tenant_id == tenant_id, Section.id.in_(created_ids)
                )
            )
        )
        .scalars()
        .all()
    )
    by_slot = {(s.page_key, s.display_order): s.id for s in created}
    return {
        by_slot[slot]: source_id
        for slot, source_id in origins.items()
        if slot in by_slot
    }


# ── 예전에 쓰던 템플릿으로 돌아갈 때 (T-329) ────────────────────────────────


def _row_value(row: SectionSetting) -> object:
    """칸 값 — 목록(JSON) 칸은 풀어서 (메인 비주얼 슬라이드 맞추기용)"""
    if row.value_type == "JSON":
        try:
            return json.loads(row.field_value or "null")
        except ValueError:
            return None
    return row.field_value or ""


def _newer(source_at: datetime | None, row: SectionSetting) -> bool:
    """원본이 더 나중에 고친 값인가 — 되살린 칸이 예시 그대로면 늘 옮긴다"""
    if row.is_sample or row.updated_at is None:
        return True
    if source_at is None:
        return False
    return source_at > row.updated_at


async def _into_plan(
    db: AsyncSession,
    tenant_id: UUID,
    source_ids: list[UUID],
    target_ids: list[UUID],
    pairs: dict[UUID, UUID] | None = None,
) -> dict[UUID, list[tuple[SectionSetting, str, str]]]:
    """되살린 블록 id → [(바꿀 칸, 값, 형식)]. 바꿀 칸이 있는 블록만.
    pairs 를 주면 {되살린 블록 id: 원본 블록 id} 를 채운다 (전환 미리보기, T-354) —
    옮길 칸이 없어도 옮길 수 있는 칸이 맞으면 짝 (T-368)"""
    if not source_ids or not target_ids:
        return {}
    sources = await _collect(db, tenant_id, source_ids)
    seen: dict[Slot, int] = defaultdict(int)
    result: dict[UUID, list[tuple[SectionSetting, str, str]]] = {}
    for section, rows in await _sections_with_rows(db, tenant_id, target_ids):
        slot = _section_slot(section, rows)
        nth = seen[slot]
        seen[slot] += 1
        if section.section_type in SKIP_TYPES:
            continue
        candidates = sources.get(slot) or []
        if nth >= len(candidates):
            continue
        edited, stamps, source_id = candidates[nth]
        by_key = {r.field_key: r for r in rows}
        values = _values_for(
            section.section_type,
            edited,
            {k: _row_value(r) for k, r in by_key.items()},
        )
        latest = max(stamps.values(), default=None)
        changes = []
        for key, (value, value_type) in values.items():
            row = by_key.get(key)
            if row is None or row.field_value == value:
                continue
            if _newer(stamps.get(key, latest), row):
                changes.append((row, value, value_type))
        if changes:
            result[section.id] = changes
        if pairs is not None and values:
            # 옮길 칸이 없어도(이미 같은 글 · 되살린 쪽이 더 최근) 짝이다 — 짝이
            # 없으면 원본이 공통 블록으로 한 번 더 남는다 (T-368)
            pairs[section.id] = source_id
    return result


async def planned_into_count(
    db: AsyncSession,
    tenant_id: UUID,
    source_ids: list[UUID],
    target_ids: list[UUID],
) -> int:
    """확인 창용 — 되살릴 블록 중 최근 글이 옮겨지는 블록 수"""
    return len(await _into_plan(db, tenant_id, source_ids, target_ids))


async def carry_into(
    db: AsyncSession,
    tenant_id: UUID,
    source_ids: list[UUID],
    target_ids: list[UUID],
    before: list[dict],
) -> int:
    """되살린 블록에 최근 고친 글을 옮긴다 — 옮긴 블록 수. 바꾸기 전 값은 before 에
    (되돌리기용). commit 은 부른 쪽에서."""
    planned = await _into_plan(db, tenant_id, source_ids, target_ids)
    now = datetime.now(UTC)
    for changes in planned.values():
        for row, value, value_type in changes:
            before.append(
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
            row.field_value = value
            row.value_type = value_type
            row.is_sample = False
            row.updated_at = now
    await db.flush()
    return len(planned)


async def restore_values(db: AsyncSession, tenant_id: UUID, before: list[dict]) -> None:
    """carry_into 로 바꾼 칸을 되돌린다 (롤백). commit 은 부른 쪽에서."""
    if not before:
        return
    rows = {
        str(r.id): r
        for r in (
            await db.execute(
                select(SectionSetting).where(
                    SectionSetting.tenant_id == tenant_id,
                    SectionSetting.id.in_([UUID(b["id"]) for b in before]),
                )
            )
        ).scalars()
    }
    for item in before:
        row = rows.get(item["id"])
        if row is None:
            continue
        row.field_value = item["value"]
        row.value_type = item["type"]
        row.is_sample = bool(item["is_sample"])
        if item.get("updated_at"):
            row.updated_at = datetime.fromisoformat(item["updated_at"])
