"""템플릿 전환 영향 상세 — 저장 없이 계산만 (T-354, 전환 기획서 3장 미리보기).

실제 적용과 어긋나지 않게 적용과 같은 함수(`template._switch_changes` — 보관 ·
되살림 · 샘플 · 글 옮기기 · 메뉴 옮기기)를 DB 저장점 안에서 돌려 결과를 읽고 되돌린다.
'내 콘텐츠 유지' 기준이다.

블록마다 결과
- kept: 그대로 (지금 템플릿 블록이 남거나, 예전에 쓰던 블록을 되살림)
- new_block: 고친 글 · 사진이 새 템플릿 같은 블록으로 옮겨짐
- sample: 예시 그대로라 새 템플릿 예시로 바뀜
- common_planned: 새 템플릿에 같은 블록 · 페이지가 없어 공통 블록 · 공통 페이지로
  이어서 보인다 (T-359)
- review: 확인 필요 — 연결한 콘텐츠 · 주소 충돌 · 공통 블록으로 보여 줄 수 없는 칸처럼
  직접 손봐야 하는 것 (공통 블록으로 못 바꾸는 블록은 적용을 막는다)

페이지마다 결과 — kept · common_planned(같은 주소의 공통 페이지) · excluded(예시
그대로라 빠지는 '제외 후보') · review
"""

import uuid
from collections import defaultdict
from typing import Any

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.page import Page, PageRedirect
from app.models.section import Section, SectionSetting
from app.schemas.site import MenuNode
from app.services import (
    code_layout,
    sample_brand,
    template_carry,
    template_keep,
    template_style,
)
from app.services import page as page_service
from app.services import site_settings as site_service
from app.services import template as template_service

KEPT = "kept"
NEW_BLOCK = "new_block"
SAMPLE = "sample"
COMMON = "common_planned"
REVIEW = "review"
RESULTS = (KEPT, NEW_BLOCK, SAMPLE, COMMON, REVIEW)
# 페이지 — 예시 그대로라 빠지는 페이지 (T-359 제외 후보)
EXCLUDED = "excluded"

# 메뉴 결과
MENU_KEPT = "kept"
MENU_DROPPED = "dropped"
MENU_NEW = "new"
# 같은 메뉴인데 이름 · 위치 · 보이기가 바뀜 (T-374)
MENU_CHANGED = "changed"
MENU_CHANGE_LABEL = "이름이 '{before}'에서 '{after}'(으)로 바뀌어요"
MENU_CHANGE_PARENT = "'{after}' 아래로 옮겨져요"
MENU_CHANGE_TOP = "맨 위 메뉴로 옮겨져요"
MENU_CHANGE_HIDDEN = "메뉴에서 숨겨져요"
MENU_CHANGE_SHOWN = "메뉴에 보이게 돼요"

REASON_KEPT = "그대로예요."
REASON_RESTORED = "예전에 이 템플릿에서 쓰던 블록을 되살려요."
REASON_RESTORED_CARRIED = "예전에 쓰던 블록을 되살리고 최근에 고친 글 · 사진을 옮겨요."
REASON_CARRIED = "고친 글 · 사진을 새 템플릿의 같은 블록으로 옮겨요."
REASON_BOARD = "게시판 글은 그대로예요. 새 템플릿의 게시판 화면으로 보여요."
REASON_SAMPLE = "예시 그대로라 새 템플릿 예시로 바뀌어요."
# 글은 예시 그대로지만 디자인(장면 · 애니메이션 · 카드 …)을 정한 블록 (T-416 M2)
REASON_SAMPLE_DESIGN = (
    "예시 그대로라 새 템플릿 예시로 바뀌어요. 이 블록에 정한 디자인도 없어져요."
)
REASON_BOUND = (
    "새 템플릿에 같은 종류 블록이 없어 연결한 콘텐츠를 다시 이을 곳이 없어요. "
    "지금은 보관돼요."
)
REASON_RELINKED = "연결한 콘텐츠를 새 템플릿의 같은 종류 블록에 다시 이어요."
REASON_NO_BLOCK = "새 템플릿에 같은 블록이 없어 지금 내용은 보관돼요."
REASON_PLACED = (
    "섹션 위에 얹은 요소라 아래 블록을 따라 보관돼요. 새 템플릿에서 다시 얹어 주세요."
)
REASON_NO_PAGE = "새 템플릿에 없는 페이지라 지금 내용은 보관돼요."
# 공통 블록 · 공통 페이지 (T-359)
REASON_CONVERTED = "새 템플릿에 같은 블록이 없어 공통 블록으로 바꿔 보여요."
REASON_ADOPTED = "새 템플릿의 같은 기능 블록으로 옮겨요."
REASON_BOUND_COMMON = (
    "공통 블록으로 바꿔 보여 주지만 연결한 콘텐츠는 다시 잇지 못해요. "
    "적용한 뒤 연결을 다시 골라 주세요."
)
REASON_BLOCKED_VALUES = (
    "공통 블록으로 보여 줄 수 없는 칸(동영상 등)에 넣은 내용이 있어요. "
    "그 칸을 비우거나 블록을 지워야 적용돼요."
)
REASON_BLOCKED_FUNCTION = (
    "새 템플릿에 이 기능 블록이 없어요. 블록을 지우거나 예시로 되돌려야 적용돼요."
)
REASON_COMMON_PAGE = (
    "새 템플릿에 없는 페이지라 같은 주소의 공통 페이지로 남겨요. "
    "메뉴 이름 · 순서 · 숨김은 그대로예요."
)
REASON_EXCLUDED = (
    "새 템플릿에 없고 예시 그대로인 페이지라 빠져요. "
    "남기려면 내용을 고친 뒤 적용해 주세요."
)
REASON_CONFLICT = (
    "직접 만든 페이지와 주소가 같아요. 페이지 관리에서 주소를 바꿔야 적용돼요."
)
REASON_MENU_DROPPED = (
    "새 템플릿에 없고 예시 그대로인 페이지라 메뉴에서 빠지고, 하위 메뉴는 위로 "
    "올라가요."
)
REASON_MENU_NEW = "새 템플릿에 있는 메뉴예요."

# 페이지 설정 — 숨김 · 회원 전용 · 비밀번호 · 검색 제외 · 이동 · 미발행 초안
FLAG_HIDDEN = "hidden"
FLAG_MEMBERS = "members"
FLAG_PASSWORD = "password"
FLAG_NOINDEX = "noindex"
FLAG_REDIRECT = "redirect"
FLAG_DRAFT = "draft"
_ACCESS_FLAGS = {"MEMBERS": FLAG_MEMBERS, "PASSWORD": FLAG_PASSWORD}
_DRAFT_STATES = ("changed", "unpublished")


def _walk(
    nodes: list[MenuNode], depth: int = 0, parent: MenuNode | None = None
) -> list[tuple[MenuNode, int, MenuNode | None]]:
    out: list[tuple[MenuNode, int, MenuNode | None]] = []
    for node in nodes:
        out.append((node, depth, parent))
        out.extend(_walk(node.children, depth + 1, node))
    return out


def _node_key(node: MenuNode) -> tuple[str, str | None]:
    """같은 메뉴인가 — 페이지 · 게시판은 가리키는 곳, 묶음 · 외부 링크는 id"""
    if node.type in ("page", "board"):
        return (node.type, node.target)
    return ("id", node.id)


def _parent_key(parent: MenuNode | None) -> tuple[str, str | None] | None:
    if parent is None:
        return None
    # 묶음은 템플릿마다 id 가 달라 이름으로 같은 자리인지 본다
    return ("group", parent.label) if parent.type == "group" else _node_key(parent)


def _menu_changes(
    before: MenuNode,
    before_parent: MenuNode | None,
    after: MenuNode,
    after_parent: MenuNode | None,
) -> list[str]:
    """같은 메뉴의 이름 · 위치 · 보이기가 바뀌었나 (T-374)"""
    changes: list[str] = []
    if before.label != after.label:
        changes.append(MENU_CHANGE_LABEL.format(before=before.label, after=after.label))
    if _parent_key(before_parent) != _parent_key(after_parent):
        changes.append(
            MENU_CHANGE_PARENT.format(after=after_parent.label)
            if after_parent is not None
            else MENU_CHANGE_TOP
        )
    if before.visible != after.visible:
        changes.append(MENU_CHANGE_SHOWN if after.visible else MENU_CHANGE_HIDDEN)
    return changes


def _menu_rows(before: list[MenuNode], after: list[MenuNode]) -> list[dict[str, Any]]:
    after_keys = {_node_key(n): (n, p) for n, _, p in _walk(after)}
    before_keys = {_node_key(n) for n, _, _ in _walk(before)}
    rows: list[dict[str, Any]] = []
    for node, depth, parent in _walk(before):
        moved = after_keys.get(_node_key(node))
        if moved is None:
            result, reason = MENU_DROPPED, REASON_MENU_DROPPED
        else:
            changes = _menu_changes(node, parent, moved[0], moved[1])
            result = MENU_CHANGED if changes else MENU_KEPT
            reason = " · ".join(changes)
        rows.append(
            {
                "label": node.label,
                "type": node.type,
                "target": node.target,
                "depth": depth,
                "visible": node.visible,
                "result": result,
                "reason": reason,
            }
        )
    for node, depth, _ in _walk(after):
        if _node_key(node) in before_keys:
            continue
        rows.append(
            {
                "label": node.label,
                "type": node.type,
                "target": node.target,
                "depth": depth,
                "visible": node.visible,
                "result": MENU_NEW,
                "reason": REASON_MENU_NEW,
            }
        )
    return rows


async def _live_sections(db: AsyncSession, tenant_id: uuid.UUID) -> list[Section]:
    rows = await db.execute(
        select(Section)
        .where(Section.tenant_id == tenant_id, Section.deleted_at.is_(None))
        .order_by(Section.page_key, Section.display_order, Section.created_at)
    )
    return list(rows.scalars())


async def _edited_counts(
    db: AsyncSession, tenant_id: uuid.UUID, section_ids: list[uuid.UUID]
) -> dict[uuid.UUID, int]:
    """블록마다 고객이 고친 칸 수 (예시 그대로가 아니고 비어 있지 않은 칸)"""
    if not section_ids:
        return {}
    rows = await db.execute(
        select(SectionSetting.section_id, SectionSetting.field_value).where(
            SectionSetting.tenant_id == tenant_id,
            SectionSetting.section_id.in_(section_ids),
            SectionSetting.is_sample.is_(False),
        )
    )
    counts: dict[uuid.UUID, int] = defaultdict(int)
    for section_id, value in rows:
        if (value or "").strip():
            counts[section_id] += 1
    return counts


def _plain(section: Section, edited: dict[uuid.UUID, int]) -> dict[str, Any]:
    """저장점을 되돌리면 ORM 객체가 만료돼 — 먼저 값으로 옮겨 둔다"""
    return {
        "id": section.id,
        "page_key": section.page_key,
        "label": section.label,
        "section_type": section.section_type,
        "edited_count": edited.get(section.id, 0),
        "bound": bool(section.data_source),
    }


def _classify(
    row: dict[str, Any],
    archived: bool,
    carried: dict[uuid.UUID, str],
    after_pages: set[str],
    relinked: set[uuid.UUID],
    kept: template_keep.Kept | None = None,
) -> tuple[str, str]:
    if not archived:
        return KEPT, REASON_KEPT
    if kept is not None:
        blocked = next(
            (b for b in kept.blocked if b["section_id"] == str(row["id"])), None
        )
        if blocked is not None:
            return REVIEW, (
                REASON_BLOCKED_FUNCTION
                if blocked["reason"] == template_keep.BLOCK_FUNCTION
                else REASON_BLOCKED_VALUES
            )
        if row["id"] in kept.adopted:
            return NEW_BLOCK, REASON_ADOPTED
        if row["id"] in kept.converted and row["id"] not in relinked:
            if row["bound"] and row["id"] not in kept.relinked:
                return REVIEW, REASON_BOUND_COMMON
            return COMMON, REASON_CONVERTED
    if row["section_type"] == "BOARD":
        return KEPT, REASON_BOARD
    if row["id"] in relinked:
        return NEW_BLOCK, REASON_RELINKED
    if row["bound"]:
        return REVIEW, REASON_BOUND
    where = carried.get(row["id"])
    if where == template_carry.CARRIED_NEW:
        return NEW_BLOCK, REASON_CARRIED
    if where == template_carry.CARRIED_RESTORED:
        return NEW_BLOCK, REASON_RESTORED_CARRIED
    if row["edited_count"] == 0:
        return SAMPLE, REASON_SAMPLE
    if row["page_key"] not in after_pages:
        return COMMON, REASON_NO_PAGE
    return COMMON, REASON_NO_BLOCK


async def _page_flags(
    db: AsyncSession, tenant_id: uuid.UUID, page_keys: set[str]
) -> list[tuple[str, str, str]]:
    """[(페이지, 설정, 덧붙임)] — 숨김 · 회원 전용 · 검색 제외 · 이동 · 미발행 초안"""
    flags: list[tuple[str, str, str]] = []
    pages = (
        await db.execute(
            select(Page).where(Page.tenant_id == tenant_id, Page.deleted_at.is_(None))
        )
    ).scalars()
    for page in pages:
        if not page.is_public:
            flags.append((page.page_key, FLAG_HIDDEN, ""))
        if page.access_level in _ACCESS_FLAGS:
            flags.append((page.page_key, _ACCESS_FLAGS[page.access_level], ""))
        if page.noindex:
            flags.append((page.page_key, FLAG_NOINDEX, ""))
    redirects = (
        await db.execute(
            select(PageRedirect).where(PageRedirect.tenant_id == tenant_id)
        )
    ).scalars()
    for redirect in redirects:
        flags.append((redirect.to_key, FLAG_REDIRECT, f"/{redirect.from_key}"))
    states = await page_service.publish_states(db, tenant_id)
    for key, state in states.items():
        if state in _DRAFT_STATES and key in page_keys:
            flags.append((key, FLAG_DRAFT, state))
    return flags


async def switch_detail(
    db: AsyncSession,
    tenant_id: uuid.UUID,
    template_id: uuid.UUID,
    layouts: dict[str, str] | None = None,
    keep_style: bool = False,
) -> dict[str, Any]:
    """바꾸면 생기는 일 — 페이지 · 블록 · 메뉴 · 페이지 설정마다 결과와 이유.

    layouts: 전환안에서 고른 블록별 디자인 (T-362) — 고른 대로 계산한다
    keep_style: 내가 정한 디자인 유지를 골랐나 (T-373) — 디자인 초기화 안내가 따른다
    """
    template = await template_service.get_template_or_404(db, template_id)
    code = code_layout.owner_code(template)
    renderer, template_code = template.renderer, template.code
    samples = template_service.sample_pages(template)

    # ── 바꾸기 전 ──
    menu_before = await site_service.get_menu(db, tenant_id)
    live = await _live_sections(db, tenant_id)
    restored = await code_layout.archived_sections(db, tenant_id, code)
    edited = await _edited_counts(
        db, tenant_id, [s.id for s in live] + [s.id for s in restored]
    )
    titles = {p.key: p.label for p in menu_before.pages}
    titles |= {
        p.page_key: p.title
        for p in (
            await db.execute(
                select(Page).where(
                    Page.tenant_id == tenant_id, Page.deleted_at.is_(None)
                )
            )
        ).scalars()
    }
    live_rows = [_plain(s, edited) for s in live]
    # 바꾸기 전 블록 디자인 — 저장점을 되돌리면 객체가 만료되므로 미리 읽는다 (T-374)
    live_styles = {s.id: s.style for s in live}
    restored_rows = [_plain(s, edited) for s in restored]
    before_pages = {row["page_key"] for row in live_rows}
    conflicts: list[tuple[str, str]] = []
    if renderer == "code" and template_code:
        from app.data.template_samples import template_pages

        keys = {p["key"] for p in template_pages(template_code)}
        conflicts = [
            (p.page_key, p.title)
            for p in await page_service.template_conflicts(db, tenant_id, keys)
        ]
    carried: dict[uuid.UUID, str] = {}
    if renderer == "code":
        foreign = await code_layout.foreign_sections(db, tenant_id, code)
        kept = await code_layout.own_pages(db, tenant_id, code)
        kept |= {s.page_key for s in restored}
        fresh = [k for k in samples if k not in kept]
        carried = await template_carry.carried_sources(
            db,
            tenant_id,
            [s.id for s in foreign],
            samples,
            fresh,
            [s.id for s in restored],
        )

    # ── 적용과 같은 함수로 바꿔 보고 되돌린다 ──
    savepoint = await db.begin_nested()
    try:
        switched = await template_service.switch_changes(
            db, tenant_id, template, layouts, keep_style=keep_style
        )
        archived = set(switched.archived_ids)
        placed_archived = set(switched.placed_archived_ids)
        relinked = set(switched.relinked)
        keep_result = switched.kept
        style_moves = switched.style_moves
        menu_after = await site_service.get_menu(db, tenant_id)
        after_live = await _live_sections(db, tenant_id)
        after_pages = {s.page_key for s in after_live}
        created_pages = {
            s.page_key for s in after_live if s.id in set(switched.created_ids)
        }
        # 적용 뒤 예시가 남는 블록 — 적용 응답(T-372)과 같은 함수 (T-374)
        samples_left = await sample_brand.sample_blocks(db, tenant_id, code)
    finally:
        await savepoint.rollback()
    titles_after = {p.key: p.label for p in menu_after.pages}

    # ── 페이지 · 블록 ──
    by_page: dict[str, list[dict]] = defaultdict(list)
    for row in live_rows:
        if row["id"] in placed_archived:
            result, reason = REVIEW, REASON_PLACED
        else:
            result, reason = _classify(
                row, row["id"] in archived, carried, after_pages, relinked, keep_result
            )
            if (
                reason == REASON_SAMPLE
                and row["id"] in archived
                and template_style.value_count(live_styles.get(row["id"]))
            ):
                reason = REASON_SAMPLE_DESIGN
        design = keep_result.choices.get(row["id"]) if result == COMMON else None
        if design is not None:
            design = {
                **design,
                "locked": str(row["id"]) in (layouts or {}),
            }
        by_page[row["page_key"]].append(
            {**row, "result": result, "reason": reason, "design": design}
        )
    for row in restored_rows:
        by_page[row["page_key"]].append(
            {**row, "result": KEPT, "reason": REASON_RESTORED}
        )
    conflict_keys = {key for key, _ in conflicts}
    common_pages = set(keep_result.kept_pages)
    excluded_pages = {p["page_key"] for p in keep_result.excluded_pages}
    pages: list[dict[str, Any]] = []
    for page_key in sorted(by_page, key=lambda k: (k != "home", k)):
        if page_key in conflict_keys:
            page_result, page_reason = REVIEW, REASON_CONFLICT
        elif page_key in common_pages:
            page_result, page_reason = COMMON, REASON_COMMON_PAGE
        elif page_key in excluded_pages:
            page_result, page_reason = EXCLUDED, REASON_EXCLUDED
        elif page_key in after_pages:
            page_result, page_reason = KEPT, REASON_KEPT
        else:
            page_result, page_reason = COMMON, REASON_NO_PAGE
        pages.append(
            {
                "page_key": page_key,
                "title": titles.get(page_key) or titles_after.get(page_key) or page_key,
                "result": page_result,
                "reason": page_reason,
                "sections": by_page[page_key],
            }
        )
    for key, title in conflicts:
        if key not in by_page:
            pages.append(
                {
                    "page_key": key,
                    "title": title,
                    "result": REVIEW,
                    "reason": REASON_CONFLICT,
                    "sections": [],
                }
            )
    new_pages = [
        {"page_key": k, "title": titles_after.get(k) or k}
        for k in sorted(created_pages - before_pages)
    ]

    # ── 페이지 설정 ──
    flags = [
        {
            "page_key": key,
            "title": titles.get(key) or titles_after.get(key) or key,
            "kind": kind,
            "note": note,
            "kept": key in after_pages,
        }
        for key, kind, note in await _page_flags(db, tenant_id, before_pages)
    ]

    menu = _menu_rows(menu_before.nodes, menu_after.nodes)
    sections = [row for page in pages for row in page["sections"]]
    # 내가 정한 디자인 — 유지를 고르면 옮길 칸 · 못 옮기는 칸 (T-373, 적용과 같은 계산)
    plain_by_id = {row["id"]: row for row in live_rows}
    styles: list[dict[str, Any]] = []
    for move in style_moves:
        source = plain_by_id.get(move.source_id)
        # 원본 하나가 공통 블록 여러 개가 되어도 한 줄로
        if source is None or any(r["section_id"] == move.source_id for r in styles):
            continue
        styles.append(
            {
                "section_id": move.source_id,
                "page_key": source["page_key"],
                "page_title": titles.get(source["page_key"])
                or titles_after.get(source["page_key"])
                or source["page_key"],
                "label": source["label"],
                "kept_count": move.kept_count,
                "dropped": move.dropped,
            }
        )
    # 디자인 초기화 — 정한 디자인을 잃는 블록 (T-374, 적용 결과 안내와 같은 계산)
    design_reset = [
        {
            **row,
            "page_key": plain_by_id[row["section_id"]]["page_key"],
            "page_title": titles.get(plain_by_id[row["section_id"]]["page_key"])
            or titles_after.get(plain_by_id[row["section_id"]]["page_key"])
            or plain_by_id[row["section_id"]]["page_key"],
            "label": plain_by_id[row["section_id"]]["label"],
        }
        for row in template_style.design_resets(
            live_styles, archived, style_moves, keep_style
        )
    ]
    return {
        "summary": {
            **{
                result: sum(1 for row in sections if row["result"] == result)
                for result in RESULTS
            },
            "pages_kept": sum(1 for p in pages if p["result"] == KEPT),
            "pages_common": sum(1 for p in pages if p["result"] == COMMON),
            "pages_excluded": sum(1 for p in pages if p["result"] == EXCLUDED),
            "pages_new": len(new_pages),
            "menu_kept": sum(1 for m in menu if m["result"] == MENU_KEPT),
            "menu_dropped": sum(1 for m in menu if m["result"] == MENU_DROPPED),
            "menu_new": sum(1 for m in menu if m["result"] == MENU_NEW),
            "menu_changed": sum(1 for m in menu if m["result"] == MENU_CHANGED),
            "design_reset": len(design_reset),
            "samples_left": len(samples_left),
            "blocking": len(conflicts) + len(keep_result.blocked),
        },
        "menu_saved": menu_before.saved,
        "menu_carried": switched.menu_carried,
        "pages": pages,
        "new_pages": new_pages,
        # 공통 블록으로 보여 줄 수 없어 적용을 막는 블록 (T-359)
        "blocked": keep_result.blocked,
        "excluded_pages": keep_result.excluded_pages,
        "menu": menu,
        "flags": flags,
        "styles": styles,
        "design_reset": design_reset,
        "samples_left": samples_left,
    }
