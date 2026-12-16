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
"""

import json
from collections import defaultdict
from datetime import UTC, datetime
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.section import Section, SectionSetting
from app.services.template_assets import resolve_sample_value

# 옮기지 않는 섹션 — 게시판은 그 페이지 기능(어느 게시판을 보여 줄지)이라
SKIP_TYPES = frozenset({"BOARD"})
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

# (페이지, 블록 종류, 배치) — 같은 자리끼리 짝짓는다
Slot = tuple[str, str, str]


def _carry_key(key: str) -> bool:
    """옮길 칸 — 링크 주소 · 페이지 연결은 템플릿마다 달라 빼고, 이미지 주소는 옮긴다"""
    if key in SKIP_KEYS:
        return False
    if key.endswith("_url") or key.endswith("_page"):
        return "image" in key
    return True


def _slot(page_key: str, section_type: str, layout: str | None) -> Slot:
    return (
        page_key,
        section_type,
        layout or "" if section_type == "CONTENT_BLOCK" else "",
    )


def _sample_values(item: dict) -> dict[str, object]:
    return {k: resolve_sample_value(v) for k, v in (item.get("settings") or {}).items()}


async def _source_values(
    db: AsyncSession, tenant_id: UUID, section_ids: list[UUID]
) -> dict[Slot, list[dict[str, tuple[str, str]]]]:
    """옮길 원본 — 자리별로 블록 순서대로, 고객이 고친 칸 {key: (값, 형식)}"""
    if not section_ids:
        return {}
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

    result: dict[Slot, list[dict[str, tuple[str, str]]]] = defaultdict(list)
    for section in sections:
        if section.section_type in SKIP_TYPES:
            continue
        rows = by_section[section.id]
        layout = next((s.field_value for s in rows if s.field_key == "layout"), None)
        edited = {
            s.field_key: (s.field_value or "", s.value_type)
            for s in rows
            if not s.is_sample and (s.field_value or "").strip()
        }
        result[_slot(section.page_key, section.section_type, layout)].append(edited)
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
            layout = target.get("layout")
            slot = _slot(
                page_key, section_type, layout if isinstance(layout, str) else None
            )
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


async def carry_over(
    db: AsyncSession,
    tenant_id: UUID,
    source_ids: list[UUID],
    samples: dict[str, list[dict]],
    pages: list[str],
    created_ids: list[UUID],
) -> int:
    """새로 만든 샘플 블록에 옮긴다 — 옮긴 블록 수. commit 은 부른 쪽에서."""
    sources = await _source_values(db, tenant_id, source_ids)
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
    by_slot = {(s.page_key, s.display_order): s.id for s in created}
    now = datetime.now(UTC)
    carried = 0
    for (page_key, index), values in planned.items():
        section_id = by_slot.get((page_key, index))
        if section_id is None:
            continue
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
