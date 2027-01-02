"""코드형 템플릿 자유 구성 · 템플릿별 구성 보관 (T-307, Phase 28 — 관리자 기획서 11.12).

- 섹션마다 만든 코드형 템플릿을 `sections.template_code` 에 둔다. 테마형 섹션은 None,
  연결 섹션(게시판 최신 글 · 콘텐츠 목록)은 어느 템플릿에서나 그려 None, 보관 안 함
- 템플릿을 바꾸면 다른 템플릿 섹션은 보관(`archived` + `deleted_at`)하고, 새 템플릿에서
  쓰던 섹션은 되살린다. 처음 쓰는 템플릿이면 비어 있는 페이지를 그 템플릿 샘플 구성으로
- 기본 페이지는 사업체 섹션을 관리자 순서대로 그린다 — 예전처럼 샘플로만 그려지던
  자리 · 빈 칸은 `fill_missing_slots`(한 번 돌리는 정리 스크립트)가 섹션으로 채운다
- [기본 구성으로 되돌리기] `reset_page` — 그 페이지 템플릿 섹션은 휴지통, 샘플 구성으로
"""

import json
import uuid
from datetime import UTC, datetime
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.sql.elements import ColumnElement

from app.models.section import Section, SectionSetting
from app.models.template import Template, TenantTemplateOverride
from app.services.template_assets import resolve_sample_value

# 어느 템플릿에서나 그리는 연결 섹션 — 템플릿 코드 없음, 보관하지 않음
LINKED_TYPES = frozenset({"BOARD_LATEST", "CONTENT_LIST"})
# 기본 페이지에서 지울 수 없는 섹션 — 서브 페이지 상단 제목 띠 · 게시판 · 예약 (기능)
UNDELETABLE_TYPES = frozenset({"SUB_HERO", "BOARD", "RESERVATION"})
# 기본 페이지에 더할 수 없는 블록 — 위 + 게시판 샘플 글을 쓰는 최신 공지
NOT_ADDABLE_TYPES = UNDELETABLE_TYPES | {"NOTICE_LATEST"}
# 데이터를 연결한 블록 표시 — data_binding.MODE_CONTENT (가져오면 순환 import)
_MODE_CONTENT = "content"
# 공통 블록 (T-359) — 어느 코드형 템플릿에서나 그 템플릿 스타일로 그리는 블록의
# template_code. 템플릿을 바꿔도 보관하지 않는다. 공통 배치는 이름이 'common-' 으로
# 시작한다 (section_manage.COMMON_LAYOUTS — 가져오면 순환 import, 테스트가 맞춘다)
COMMON_CODE = "COMMON"
COMMON_PREFIX = "common-"


def owner_code(template: Template | None) -> str | None:
    """그 템플릿이 만든 섹션의 template_code — 테마형 · 코드 없는 템플릿은 None"""
    if template is None or template.renderer != "code":
        return None
    return template.code or None


async def current_code(db: AsyncSession, tenant_id: UUID) -> str | None:
    """지금 쓰는 템플릿의 template_code — 테마형 · 적용 전이면 None"""
    row = await db.execute(
        select(Template)
        .join(TenantTemplateOverride, TenantTemplateOverride.template_id == Template.id)
        .where(TenantTemplateOverride.tenant_id == tenant_id)
    )
    return owner_code(row.scalar_one_or_none())


def drawable(section_type: str, section_code_: str | None, code: str | None) -> bool:
    """지금 템플릿(code)이 그리는 섹션 — 연결 섹션은 늘, 공통 블록은 코드형이면 늘
    (T-359), 나머지는 같은 템플릿 것만"""
    if section_type in LINKED_TYPES:
        return True
    if section_code_ == COMMON_CODE:
        return code is not None
    return section_code_ == code


def is_common_layout(section_type: str, layout: str | None) -> bool:
    return section_type == "CONTENT_BLOCK" and (layout or "").startswith(COMMON_PREFIX)


def section_code(
    section_type: str, code: str | None, layout: str | None = None
) -> str | None:
    """새로 만드는 섹션의 template_code — 연결 섹션은 늘 None, 코드형 템플릿의 공통
    블록은 COMMON (T-359)"""
    if section_type in LINKED_TYPES:
        return None
    if code is not None and is_common_layout(section_type, layout):
        return COMMON_CODE
    return code


def _sample_pages(template: Template) -> dict[str, list[dict]]:
    pages = (template.sample_content or {}).get("pages") or {}
    return pages if isinstance(pages, dict) else {}


def _bucket(code: str | None) -> ColumnElement[bool]:
    return (
        Section.template_code.is_(None)
        if code is None
        else Section.template_code == code
    )


def _foreign(code: str | None) -> ColumnElement[bool]:
    """그 템플릿이 그리지 않는 섹션 — 코드형이면 공통 블록은 빼고 (T-359). 테마형은
    공통 블록을 그리지 않아 함께 보관한다"""
    if code is None:
        return Section.template_code.is_not(None)
    return Section.template_code.is_distinct_from(code) & (
        Section.template_code.is_distinct_from(COMMON_CODE)
    )


async def foreign_sections(
    db: AsyncSession, tenant_id: UUID, code: str | None
) -> list[Section]:
    """그 템플릿이 그리지 않는 지금 섹션 — 템플릿을 바꾸면 보관된다"""
    rows = await db.execute(
        select(Section).where(
            Section.tenant_id == tenant_id,
            Section.deleted_at.is_(None),
            Section.section_type.not_in(LINKED_TYPES),
            _foreign(code),
        )
    )
    return list(rows.scalars().all())


async def archived_sections(
    db: AsyncSession, tenant_id: UUID, code: str | None
) -> list[Section]:
    """그 템플릿을 쓰던 때 보관한 섹션 — 돌아오면 되살린다"""
    rows = await db.execute(
        select(Section).where(
            Section.tenant_id == tenant_id,
            Section.archived.is_(True),
            Section.deleted_at.is_not(None),
            _bucket(code),
        )
    )
    return list(rows.scalars().all())


async def own_pages(db: AsyncSession, tenant_id: UUID, code: str | None) -> set[str]:
    """그 템플릿 섹션이 지금 있는 페이지 (연결 섹션 제외)"""
    rows = await db.execute(
        select(Section.page_key).where(
            Section.tenant_id == tenant_id,
            Section.deleted_at.is_(None),
            Section.section_type.not_in(LINKED_TYPES),
            _bucket(code),
        )
    )
    return set(rows.scalars().all())


async def adopt_common(db: AsyncSession, tenant_id: UUID) -> int:
    """템플릿 코드로 만든 공통 블록(T-356~T-358)을 COMMON 으로 — 템플릿을 바꿔도
    남게 (T-359). 바꾼 블록 수, commit 은 부른 쪽에서"""
    rows = await db.execute(
        select(Section)
        .join(SectionSetting, SectionSetting.section_id == Section.id)
        .where(
            Section.tenant_id == tenant_id,
            Section.deleted_at.is_(None),
            Section.section_type == "CONTENT_BLOCK",
            Section.template_code.is_not(None),
            Section.template_code != COMMON_CODE,
            SectionSetting.field_key == "layout",
            SectionSetting.field_value.startswith(COMMON_PREFIX),
        )
    )
    found = list(rows.scalars().unique())
    for section in found:
        section.template_code = COMMON_CODE
    await db.flush()
    return len(found)


async def archive_foreign(
    db: AsyncSession, tenant_id: UUID, code: str | None
) -> list[UUID]:
    """다른 템플릿 섹션을 보관한다 — commit 은 부른 쪽에서"""
    now = datetime.now(UTC)
    found = await foreign_sections(db, tenant_id, code)
    for section in found:
        section.archived = True
        section.deleted_at = now
        section.updated_at = now
    await db.flush()
    return [s.id for s in found]


async def restore_archived(
    db: AsyncSession, tenant_id: UUID, code: str | None
) -> list[UUID]:
    """그 템플릿을 쓰던 때 보관한 섹션을 되살린다 (숨김 상태 그대로)"""
    now = datetime.now(UTC)
    found = await archived_sections(db, tenant_id, code)
    for section in found:
        section.archived = False
        section.deleted_at = None
        section.updated_at = now
    await db.flush()
    return [s.id for s in found]


async def set_archived(
    db: AsyncSession, tenant_id: UUID, ids: list[UUID], archived: bool
) -> None:
    """되돌리기(롤백)용 — 그 섹션들을 보관하거나 되살린다"""
    if not ids:
        return
    now = datetime.now(UTC)
    rows = await db.execute(
        select(Section).where(Section.tenant_id == tenant_id, Section.id.in_(ids))
    )
    for section in rows.scalars().all():
        section.archived = archived
        section.deleted_at = now if archived else None
        section.updated_at = now
    await db.flush()


async def _live_on_page(
    db: AsyncSession, tenant_id: UUID, page_key: str
) -> list[Section]:
    rows = await db.execute(
        select(Section)
        .where(
            Section.tenant_id == tenant_id,
            Section.page_key == page_key,
            Section.deleted_at.is_(None),
        )
        .order_by(Section.display_order, Section.created_at)
    )
    return list(rows.scalars().all())


async def empty_sample_pages(
    db: AsyncSession, tenant_id: UUID, template: Template
) -> list[str]:
    """그 템플릿 샘플 페이지 중 템플릿 섹션이 하나도 없는 페이지.

    섹션 위에 얹은 요소(T-384b)는 세지 않는다 — 곧 부모 블록을 따라가므로, 세면
    얹은 버튼 하나 때문에 새 템플릿 블록이 생기지 않는다 (T-416 H1)
    """
    rows = await db.execute(
        select(Section.page_key).where(
            Section.tenant_id == tenant_id,
            Section.deleted_at.is_(None),
            Section.section_type.not_in(LINKED_TYPES),
            Section.parent_section_id.is_(None),
        )
    )
    used = set(rows.scalars().all())
    return [key for key in _sample_pages(template) if key not in used]


def _sample_settings(item: dict) -> list[tuple[str, str, str]]:
    """샘플 섹션 칸 → [(key, value, value_type)] (샘플 이미지는 공용 주소로)"""
    result = []
    for key, raw in (item.get("settings") or {}).items():
        value = resolve_sample_value(raw)
        if isinstance(value, str):
            result.append((key, value, "STRING"))
        else:
            result.append((key, json.dumps(value, ensure_ascii=False), "JSON"))
    return result


def _new_section(
    db: AsyncSession,
    tenant_id: UUID,
    page_key: str,
    item: dict,
    order: int,
    code: str | None,
) -> Section:
    now = datetime.now(UTC)
    section = Section(
        id=uuid.uuid4(),
        tenant_id=tenant_id,
        section_type=item["section_type"],
        label=item.get("label") or item["section_type"],
        display_order=order,
        is_active=True,
        page_key=page_key,
        template_code=section_code(
            item["section_type"], code, (item.get("settings") or {}).get("layout")
        ),
        created_at=now,
        updated_at=now,
    )
    db.add(section)
    for key, value, value_type in _sample_settings(item):
        db.add(
            SectionSetting(
                id=uuid.uuid4(),
                tenant_id=tenant_id,
                section_id=section.id,
                field_key=key,
                field_value=value,
                value_type=value_type,
                is_sample=True,
                created_at=now,
                updated_at=now,
            )
        )
    return section


def _blank(value: str | None) -> bool:
    return value is None or value.strip() == ""


async def _fill_empty_keys(
    db: AsyncSession, tenant_id: UUID, section: Section, item: dict
) -> int:
    """비어 있는 칸만 샘플 값으로 (예전 홈페이지가 샘플로 보여 주던 값) — 채운 칸 수"""
    rows = await db.execute(
        select(SectionSetting).where(
            SectionSetting.tenant_id == tenant_id,
            SectionSetting.section_id == section.id,
        )
    )
    current = {s.field_key: s for s in rows.scalars().all()}
    now = datetime.now(UTC)
    filled = 0
    for key, value, value_type in _sample_settings(item):
        found = current.get(key)
        if found is not None and not _blank(found.field_value):
            continue
        if found is None:
            db.add(
                SectionSetting(
                    id=uuid.uuid4(),
                    tenant_id=tenant_id,
                    section_id=section.id,
                    field_key=key,
                    field_value=value,
                    value_type=value_type,
                    is_sample=True,
                    created_at=now,
                    updated_at=now,
                )
            )
        else:
            found.field_value = value
            found.value_type = value_type
            found.is_sample = True
            found.updated_at = now
        filled += 1
    return filled


def _place_linked(
    slots: list[Section], slot_orders: list[float], linked: list[Section]
) -> list[Section]:
    """연결 섹션은 자기보다 순서가 큰 첫 자리 앞에, 없으면 맨 뒤 (예전 홈페이지대로)"""
    result, orders = list(slots), list(slot_orders)
    for section in linked:
        at = next(
            (i for i, order in enumerate(orders) if order > section.display_order),
            len(result),
        )
        result.insert(at, section)
        orders.insert(at, section.display_order)
    return result


async def fill_missing_slots(
    db: AsyncSession, tenant_id: UUID, template: Template
) -> tuple[int, int]:
    """예전 홈페이지 그대로 사업체 섹션으로 채운다 — (만든 섹션 수, 채운 칸 수).

    예전 홈페이지는 기본 페이지를 매니페스트 자리(= 샘플 순서)로 그리고, n번째 자리에
    같은 종류 n번째 사업체 섹션을, 없으면 샘플을, 빈 칸도 샘플로 채웠다. 이제 사업체
    섹션만으로 그리므로 그 모양 그대로 섹션 · 칸 · 순서를 만들어 둔다. 자리 밖에 남은
    같은 종류 섹션(예전에도 안 보이던 것)은 숨김으로 맨 뒤에. commit 은 부른 쪽에서.
    """
    code = owner_code(template)
    created = filled = 0
    for page_key, items in _sample_pages(template).items():
        live = await _live_on_page(db, tenant_id, page_key)
        own = [s for s in live if s.section_type not in LINKED_TYPES]
        linked = [s for s in live if s.section_type in LINKED_TYPES]
        used: set[UUID] = set()
        seen: dict[str, int] = {}
        slots: list[Section] = []
        slot_orders: list[float] = []
        last = float("-inf")
        for item in items or []:
            stype = item["section_type"]
            nth = seen.get(stype, 0)
            seen[stype] = nth + 1
            same = [s for s in own if s.section_type == stype]
            tenant = same[nth] if nth < len(same) else None
            if tenant is not None:
                last = tenant.display_order
                used.add(tenant.id)
                if tenant.template_code is None and code is not None:
                    tenant.template_code = code
                filled += await _fill_empty_keys(db, tenant_id, tenant, item)
                slots.append(tenant)
            else:
                slots.append(_new_section(db, tenant_id, page_key, item, 0, code))
                created += 1
            slot_orders.append(last)
        extras = [s for s in own if s.id not in used]
        for section in extras:
            section.is_active = False
        ordered = _place_linked(slots, slot_orders, linked) + extras
        for order, section in enumerate(ordered):
            section.display_order = order
    await db.flush()
    return created, filled


async def copy_pages(
    db: AsyncSession, tenant_id: UUID, template: Template, pages: list[str]
) -> list[UUID]:
    """그 페이지들에 템플릿 샘플 구성을 — 연결 섹션 · 데이터 연결 블록은 그 뒤로.

    commit 은 부른 쪽에서.
    """
    code = owner_code(template)
    samples = _sample_pages(template)
    created: list[UUID] = []
    for page_key in pages:
        linked = [
            s for s in await _live_on_page(db, tenant_id, page_key) if kept_on_reset(s)
        ]
        items = samples.get(page_key) or []
        for order, item in enumerate(items):
            created.append(_new_section(db, tenant_id, page_key, item, order, code).id)
        for offset, section in enumerate(linked):
            section.display_order = len(items) + offset
    await db.flush()
    return created


def kept_on_reset(section: Section) -> bool:
    """[기본 구성으로 되돌리기] 해도 남기는 섹션 (T-311).

    게시판 · 콘텐츠 연결 섹션과 콘텐츠 데이터를 연결해 둔 블록 — 연결 설정을 잃지 않게.
    """
    if section.section_type in LINKED_TYPES:
        return True
    return (section.data_source or {}).get("mode") == _MODE_CONTENT


class ResetError(ValueError):
    """되돌릴 수 없는 페이지 — 테마형 · 샘플에 없는 페이지 (400)"""


MSG_RESET_UNAVAILABLE = "템플릿 기본 페이지만 기본 구성으로 되돌릴 수 있어요."


async def reset_page(
    db: AsyncSession, tenant_id: UUID, template: Template | None, page_key: str
) -> list[UUID]:
    """[기본 구성으로 되돌리기] — 그 페이지 템플릿 섹션은 휴지통, 샘플 구성으로.

    연결 섹션 · 데이터를 연결한 블록은 그대로 둔다(그 뒤로, T-311).
    commit 은 부른 쪽에서. 만든 섹션 id 를 돌려준다.
    """
    if (
        template is None
        or owner_code(template) is None
        or page_key not in _sample_pages(template)
    ):
        raise ResetError(MSG_RESET_UNAVAILABLE)
    now = datetime.now(UTC)
    for section in await _live_on_page(db, tenant_id, page_key):
        if not kept_on_reset(section):
            section.deleted_at = now
            section.updated_at = now
    await db.flush()
    created = await copy_pages(db, tenant_id, template, [page_key])
    from app.services import sample_brand

    # 되돌린 예시 문장의 가상 상호 → 내 사업체 이름 (T-372)
    await sample_brand.rebrand_samples(db, tenant_id, owner_code(template))
    return created


MEMO_FILL = "코드형 구성 정리 — 자동 발행"


async def fill_tenant(db: AsyncSession, tenant_id: UUID) -> dict[str, int]:
    """기존 사업체 정리 (T-307, 한 번) — `scripts/fill_code_sections.py` 가 부른다.

    코드형 템플릿 사업체만: 그 템플릿이 그리지 않는 섹션은 보관하고, 예전 홈페이지가
    샘플로 보여 주던 자리 · 칸을 사업체 섹션으로 채운다(`fill_missing_slots`). 초안이
    공개본과 같던 페이지는 바로 다시 발행해 홈페이지가 그대로 보이게, 고치던 초안이
    있던 페이지는 초안에만 (고객이 발행할 때 함께). commit 한다.
    """
    from app.services import page_version

    template = (
        await db.execute(
            select(Template)
            .join(
                TenantTemplateOverride,
                TenantTemplateOverride.template_id == Template.id,
            )
            .where(TenantTemplateOverride.tenant_id == tenant_id)
        )
    ).scalar_one_or_none()
    code = owner_code(template)
    if template is None or code is None:
        return {"archived": 0, "created": 0, "filled": 0, "published": 0, "drafts": 0}
    live = await page_version.live_layouts(db, tenant_id)
    published = await page_version.published_layouts(db, tenant_id)
    clean = {key for key, layout in published.items() if live.get(key) == layout}
    archived = await archive_foreign(db, tenant_id, code)
    created, filled = await fill_missing_slots(db, tenant_id, template)
    await db.commit()
    after = await page_version.live_layouts(db, tenant_id)
    changed = {key for key in set(live) | set(after) if live.get(key) != after.get(key)}
    done = await page_version.publish_pages(
        db,
        tenant_id,
        sorted(changed & clean),
        memo=MEMO_FILL,
        source=page_version.SOURCE_AUTO,
    )
    await db.commit()
    return {
        "archived": len(archived),
        "created": created,
        "filled": filled,
        "published": len(done),
        "drafts": len(changed - clean),
    }


async def _placed_children(
    db: AsyncSession, tenant_id: UUID, parent_ids: list[UUID], archived: bool
) -> list[Section]:
    """섹션 위에 얹은 요소 (T-384b) — 상위가 parent_ids, style.place 가 있는 블록"""
    if not parent_ids:
        return []
    alive = (
        Section.archived.is_(True) & Section.deleted_at.is_not(None)
        if archived
        else Section.deleted_at.is_(None)
    )
    rows = await db.execute(
        select(Section).where(
            Section.tenant_id == tenant_id,
            Section.parent_section_id.in_(parent_ids),
            Section.style.has_key("place"),
            alive,
        )
    )
    return list(rows.scalars().all())


async def follow_parents(
    db: AsyncSession,
    tenant_id: UUID,
    archived_ids: list[UUID],
    unarchived_ids: list[UUID],
    converted: dict[UUID, list[UUID]],
) -> tuple[list[UUID], list[UUID], dict[str, dict[str, str]]]:
    """템플릿 전환 때 얹은 요소가 섹션을 따라간다 (T-384b, 2026-12-26 사용자 결정).

    - 섹션이 공통 블록 사본으로 남으면 사본 위로 옮긴다
    - 섹션이 보관되면 함께 보관, 섹션이 되살아나면 함께 되살린다
    → (보관한 id, 되살린 id, {옮긴 요소 id: 전 상위 · 페이지}) — 되돌리기용.
    commit 은 부른 쪽
    """
    now = datetime.now(UTC)
    archived: list[UUID] = []
    parent_before: dict[str, dict[str, str]] = {}
    copies = {source: made[0] for source, made in converted.items() if made}
    copy_rows = (
        {
            s.id: s
            for s in (
                await db.execute(
                    select(Section).where(
                        Section.tenant_id == tenant_id,
                        Section.id.in_(list(copies.values())),
                    )
                )
            ).scalars()
        }
        if copies
        else {}
    )
    for child in await _placed_children(db, tenant_id, archived_ids, archived=False):
        parent_id = child.parent_section_id
        copy_id = copies.get(parent_id) if parent_id is not None else None
        copy = copy_rows.get(copy_id) if copy_id is not None else None
        if copy is not None and parent_id is not None:
            parent_before[str(child.id)] = {
                "parent": str(parent_id),
                "page_key": child.page_key,
            }
            child.parent_section_id = copy.id
            child.page_key = copy.page_key
        else:
            child.archived = True
            child.deleted_at = now
            archived.append(child.id)
        child.updated_at = now
    restored: list[UUID] = []
    for child in await _placed_children(db, tenant_id, unarchived_ids, archived=True):
        child.archived = False
        child.deleted_at = None
        child.updated_at = now
        restored.append(child.id)
    await db.flush()
    return archived, restored, parent_before


async def restore_parents(
    db: AsyncSession, tenant_id: UUID, parent_before: dict[str, dict[str, str]]
) -> None:
    """되돌리기 — 공통 블록 사본 위로 옮긴 얹은 요소를 원래 섹션 위로 (T-384b)"""
    if not parent_before:
        return
    rows = await db.execute(
        select(Section).where(
            Section.tenant_id == tenant_id,
            Section.id.in_([UUID(i) for i in parent_before]),
        )
    )
    now = datetime.now(UTC)
    for child in rows.scalars().all():
        before = parent_before[str(child.id)]
        child.parent_section_id = UUID(before["parent"])
        child.page_key = before["page_key"]
        child.updated_at = now
    await db.flush()
