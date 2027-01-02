"""T-055 템플릿 서비스.

- 템플릿 목록(플랜·업종 필터, 잠금 계산)
- 템플릿 적용 / 롤백 / CSS 커스터마이징 (이력 스냅샷 기반)
- 적용·커스터마이징 시 공개 사이트 캐시 퍼지로 즉시 반영

이력(TemplateChangeHistory) row 의미:
  template_id = 변경 직전(롤백 대상) 템플릿, before_css = 직전 css_overrides,
  after_css = 변경 후 css_overrides. 롤백은 최신 이력으로 복원 후 그 row를 삭제한다.
  content_snapshot = 샘플로 교체(content_mode=replace_with_sample)한 경우
  {"restored_section_ids": 교체 전 섹션, "created_section_ids": 샘플로 만든 섹션}
  — 섹션은 소프트 삭제라 롤백 시 교체 전 섹션을 되살리고 샘플 섹션은 숨긴다.
"""

import json
import logging
import uuid
from dataclasses import dataclass, field
from datetime import UTC, datetime, timedelta

from fastapi import HTTPException, status
from sqlalchemy import select, true
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.db.session import set_rls_context, set_super_admin_context
from app.models.section import Section, SectionSetting
from app.models.template import (
    Template,
    TemplateChangeHistory,
    TenantTemplateOverride,
)
from app.models.tenant import Tenant
from app.schemas.public_site import (
    PublicSectionResponse,
    PublicSiteResponse,
    PublicTemplateResponse,
    PublicTenantResponse,
)
from app.services import (
    page_version,
    sample_brand,
    site_cache,
    template_keep,
    template_style,
)
from app.services.template_assets import resolve_sample_value
from app.services.theme_content import ensure_theme_sections

logger = logging.getLogger("app.template")

# 플랜 등급 (낮을수록 하위). 템플릿 min_plan 미만이면 잠금.
PLAN_TIERS: dict[str, int] = {
    "FREE": 0,
    "BASIC": 1,
    "STANDARD": 2,
    "PREMIUM": 3,
}


def _tier(plan_type: str) -> int:
    return PLAN_TIERS.get((plan_type or "").upper(), 0)


def is_locked(plan_type: str, min_plan: str) -> bool:
    """테넌트 플랜이 템플릿 요구 최소 플랜보다 낮으면 잠금."""
    return _tier(plan_type) < _tier(min_plan)


async def _get_tenant(db: AsyncSession, tenant_id: uuid.UUID) -> Tenant:
    tenant = await db.get(Tenant, tenant_id)
    if not tenant:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="테넌트를 찾을 수 없습니다.",
        )
    return tenant


async def get_available_templates(
    db: AsyncSession,
    plan_type: str,
    industry: str | None = None,
) -> list[tuple[Template, bool]]:
    """활성 템플릿 목록과 (템플릿, 잠금여부) 튜플을 반환한다.

    industry 가 주어지면 해당 업종 + 범용(GENERAL) 템플릿만 노출한다.
    """
    stmt = select(Template).where(Template.is_active.is_(True))
    if industry:
        stmt = stmt.where(Template.template_type.in_([industry.upper(), "GENERAL"]))
    stmt = stmt.order_by(Template.template_type, Template.name)

    templates = list((await db.execute(stmt)).scalars().all())
    return [(t, is_locked(plan_type, t.min_plan)) for t in templates]


async def list_templates(
    db: AsyncSession,
    tenant_id: uuid.UUID,
    industry: str | None = None,
) -> tuple[list[tuple[Template, bool]], uuid.UUID | None]:
    """엔드포인트용: 잠금 계산된 목록 + 현재 적용 중인 template_id."""
    tenant = await _get_tenant(db, tenant_id)
    items = await get_available_templates(db, tenant.plan_type, industry)
    override = await get_current_override(db, tenant_id)
    return items, (override.template_id if override else None)


async def get_current_override(
    db: AsyncSession, tenant_id: uuid.UUID
) -> TenantTemplateOverride | None:
    result = await db.execute(
        select(TenantTemplateOverride).where(
            TenantTemplateOverride.tenant_id == tenant_id
        )
    )
    return result.scalar_one_or_none()


async def _get_template(db: AsyncSession, template_id: uuid.UUID) -> Template:
    template = await db.get(Template, template_id)
    if not template or not template.is_active:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="템플릿을 찾을 수 없습니다.",
        )
    return template


AUTO_MEMO_TEMPLATE = "템플릿 바꾸기 — 자동 발행"


async def _purge_site_cache(db: AsyncSession, tenant_id: uuid.UUID) -> None:
    """공개 사이트/섹션 캐시 무효화 (best-effort) — Redis + 홈페이지 (T-066-A)."""
    await site_cache.purge_site(db, tenant_id)


purge_site_cache = _purge_site_cache


MSG_TRANSITION_BLOCKED = (
    "새 템플릿에서 그대로 보여 줄 수 없는 블록이 있어요: {names}. "
    "전환 영향에서 확인한 뒤 블록 내용을 바꾸거나 지우고 적용해 주세요."
)
BLOCKED_NAMES_MAX = 3

# 발행 안 한 수정이 있으면 바꾸지 않는다 (T-363, 2026-12-22 사용자 결정) —
# 템플릿을 바꾸면 페이지를 발행하므로 초안이 함께 공개되지 않게
MSG_DRAFTS = (
    "발행 안 한 수정이 있는 페이지가 있어요: {names}. "
    "페이지 관리에서 먼저 발행하거나 되돌린 뒤 다시 해 주세요."
)
STATE_CHANGED = "changed"
STATE_UNPUBLISHED = "unpublished"


@dataclass
class PublishPlan:
    """바꾸기 전 발행 상태 — (발행 안 한 수정이 있는 페이지, 일부러 내린 페이지)"""

    drafts: list[str]
    unpublished: set[str]


async def publish_plan(db: AsyncSession, tenant_id: uuid.UUID) -> PublishPlan:
    from app.models.page import Page
    from app.services import page as page_service

    states = await page_service.publish_states(db, tenant_id)
    # 지운 페이지는 마지막 발행 기록만 남아 '수정 있음'처럼 보인다 — 막지 않는다
    rows = (
        await db.execute(
            select(Page.page_key, Page.deleted_at).where(Page.tenant_id == tenant_id)
        )
    ).all()
    live = {key for key, deleted in rows if deleted is None}
    gone = {key for key, deleted in rows if deleted is not None} - live
    states = {k: v for k, v in states.items() if k not in gone}
    return PublishPlan(
        drafts=sorted(k for k, v in states.items() if v == STATE_CHANGED),
        unpublished={k for k, v in states.items() if v == STATE_UNPUBLISHED},
    )


async def _page_titles(
    db: AsyncSession, tenant_id: uuid.UUID, keys: list[str]
) -> list[str]:
    from app.models.page import Page

    rows = {
        key: title
        for key, title in (
            await db.execute(
                select(Page.page_key, Page.title).where(
                    Page.tenant_id == tenant_id, Page.page_key.in_(keys)
                )
            )
        ).all()
    }
    return [rows.get(k) or k for k in keys]


async def ensure_no_drafts(
    db: AsyncSession, tenant_id: uuid.UUID, plan: PublishPlan
) -> None:
    """발행 안 한 수정이 있으면 409 — 어느 페이지인지 알려 준다 (T-363)"""
    if not plan.drafts:
        return
    titles = await _page_titles(db, tenant_id, plan.drafts)
    shown = ", ".join(titles[:BLOCKED_NAMES_MAX])
    if len(titles) > BLOCKED_NAMES_MAX:
        shown += f" 외 {len(titles) - BLOCKED_NAMES_MAX}개"
    raise HTTPException(
        status_code=status.HTTP_409_CONFLICT,
        detail={
            "code": "CONFLICT",
            "message": MSG_DRAFTS.format(names=shown),
            "details": [
                {"page_key": k, "title": t, "reason": "draft"}
                for k, t in zip(plan.drafts, titles, strict=True)
            ],
        },
    )


async def publish_after_switch(
    tenant_id: uuid.UUID,
    plan: PublishPlan,
    user_id: uuid.UUID | None,
    skip: set[str] | None = None,
) -> None:
    """바꾼 뒤 발행 — 일부러 내린 페이지 · 고르지 않은 예시 페이지는 빼고 (T-363).

    초안은 바꾸기 전에 막았으므로 함께 공개되는 수정은 없다.
    """
    async with page_version.AsyncSessionLocal() as session:
        await set_rls_context(session, tenant_id)
        live = await page_version.live_layouts(session, tenant_id)
        latest = await page_version.latest_versions(session, tenant_id)
    keys = sorted((set(live) | set(latest)) - plan.unpublished - (skip or set()))
    await page_version.publish_isolated(
        tenant_id, keys, author_id=user_id, memo=AUTO_MEMO_TEMPLATE
    )


def _blocked_names(blocked: list[dict]) -> str:
    names = [f"'{b['label']}'(/{b['page_key']})" for b in blocked]
    more = len(names) - BLOCKED_NAMES_MAX
    shown = ", ".join(names[:BLOCKED_NAMES_MAX])
    return f"{shown} 외 {more}개" if more > 0 else shown


CONTENT_KEEP = "keep"
CONTENT_REPLACE = "replace_with_sample"
# 초기화면으로 되돌리기(T-329)는 7일 안에만 되돌릴 수 있다
RESET_UNDO_DAYS = timedelta(days=7)


def _sample_pages(template: Template) -> dict:
    pages = (template.sample_content or {}).get("pages") or {}
    return pages if isinstance(pages, dict) else {}


async def _active_section_ids(
    db: AsyncSession, tenant_id: uuid.UUID
) -> list[uuid.UUID]:
    result = await db.execute(
        select(Section.id).where(
            Section.tenant_id == tenant_id, Section.deleted_at.is_(None)
        )
    )
    return list(result.scalars().all())


async def _existing_slots(
    db: AsyncSession, tenant_id: uuid.UUID
) -> set[tuple[str, str]]:
    """테넌트에 이미 있는 (page_key, section_type) — 숨김 섹션 포함, 삭제 제외."""
    rows = await db.execute(
        select(Section.page_key, Section.section_type).where(
            Section.tenant_id == tenant_id, Section.deleted_at.is_(None)
        )
    )
    return {(page, stype) for page, stype in rows.all()}


async def copy_sample_sections(
    db: AsyncSession,
    tenant_id: uuid.UUID,
    template: Template,
    *,
    only_missing: bool = False,
) -> list[uuid.UUID]:
    """템플릿 샘플 콘텐츠를 테넌트 섹션으로 복사한다 (참조가 아닌 복사 — 기획서 11.8).

    샘플 설정 값은 is_sample=True 로 만들어 관리자 화면에 '샘플' 표시가 된다.
    목록형 값(list/dict)은 JSON 문자열로 저장한다.
    only_missing=True 면 테넌트에 없는 (페이지, 섹션 타입)만 추가한다 (콘텐츠 유지).
    """
    from app.services import code_layout

    now = datetime.now(UTC)
    code = code_layout.owner_code(template)
    created: list[uuid.UUID] = []
    existing = await _existing_slots(db, tenant_id) if only_missing else set()
    for page_key, items in _sample_pages(template).items():
        for order, item in enumerate(items or []):
            if (page_key, item["section_type"]) in existing:
                continue
            section_id = uuid.uuid4()
            db.add(
                Section(
                    id=section_id,
                    tenant_id=tenant_id,
                    section_type=item["section_type"],
                    label=item.get("label") or item["section_type"],
                    display_order=order,
                    is_active=True,
                    page_key=page_key,
                    template_code=code_layout.section_code(item["section_type"], code),
                    created_at=now,
                    updated_at=now,
                )
            )
            for key, raw in (item.get("settings") or {}).items():
                value = resolve_sample_value(raw)  # 샘플 이미지 → 공용 스토리지 주소
                is_json = not isinstance(value, str)
                db.add(
                    SectionSetting(
                        id=uuid.uuid4(),
                        tenant_id=tenant_id,
                        section_id=section_id,
                        field_key=key,
                        field_value=json.dumps(value, ensure_ascii=False)
                        if is_json
                        else value,
                        value_type="JSON" if is_json else "STRING",
                        is_sample=True,
                        created_at=now,
                        updated_at=now,
                    )
                )
            created.append(section_id)
    await db.flush()
    return created


async def _set_deleted(
    db: AsyncSession,
    tenant_id: uuid.UUID,
    section_ids: list[uuid.UUID],
    deleted: bool,
) -> None:
    if not section_ids:
        return
    rows = await db.execute(
        select(Section).where(
            Section.tenant_id == tenant_id, Section.id.in_(section_ids)
        )
    )
    now = datetime.now(UTC)
    for section in rows.scalars().all():
        section.deleted_at = now if deleted else None
        section.updated_at = now


async def _ensure_no_page_conflicts(
    db: AsyncSession, tenant_id: uuid.UUID, template: Template
) -> None:
    """새 템플릿 기본 페이지와 주소가 같은 직접 만든 페이지가 있으면 409 (T-242).

    적용하면 그 주소를 템플릿 페이지가 차지해 직접 만든 페이지가 가려진다 —
    페이지 관리에서 주소를 먼저 바꾸게 한다.
    """
    if template.renderer != "code" or not template.code:
        return
    from app.data.template_samples import template_pages
    from app.services import page as page_service

    keys = {p["key"] for p in template_pages(template.code)}
    clash = await page_service.template_conflicts(db, tenant_id, keys)
    if clash:
        names = ", ".join(f"'{p.title}'(/{p.page_key})" for p in clash)
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "code": "CONFLICT",
                "message": (
                    f"직접 만든 페이지 {names} 의 주소가 "
                    "이 템플릿의 기본 페이지와 같아요. "
                    "페이지 관리에서 주소를 바꾼 뒤 적용해 주세요."
                ),
            },
        )


@dataclass
class _Switched:
    """템플릿을 바꾸는 DB 변경 결과 — 적용 · 전환 미리보기가 함께 쓴다 (T-354)"""

    override: TenantTemplateOverride
    first_apply: bool
    previous_template_id: uuid.UUID | None
    before_css: dict
    created_ids: list[uuid.UUID]
    archived_ids: list[uuid.UUID]
    unarchived_ids: list[uuid.UUID]
    filled_count: int
    carried_count: int
    content_snapshot: dict | None
    # 메뉴를 옮겼는가 (T-329)
    menu_carried: bool
    # 연결을 다시 이은 블록 {원본 블록 id: 이은 블록 id} (T-355)
    relinked: dict[uuid.UUID, uuid.UUID]
    # 새 템플릿에 없는 페이지 · 블록을 남긴 결과 (T-359)
    kept: "template_keep.Kept"
    # 고객이 정한 디자인을 옮길 계획 — 유지를 골랐을 때만 넣는다 (T-373)
    style_moves: list["template_style.StyleMove"] = field(default_factory=list)
    style_kept: bool = False
    # 부모 블록을 따라 함께 보관한 얹은 요소 (T-384b) — 미리보기 안내용 (T-416 L1)
    placed_archived_ids: list[uuid.UUID] = field(default_factory=list)


async def _switch_changes(
    db: AsyncSession,
    tenant_id: uuid.UUID,
    template: Template,
    replace: bool,
    layouts: dict[str, str] | None = None,
    keep_style: bool = False,
) -> _Switched:
    """섹션 보관 · 되살림 · 샘플 · 글 옮기기 · 메뉴 옮기기. commit 하지 않는다 —
    적용은 이어서 이력을 남기고 commit, 미리보기는 저장점째 되돌린다 (T-354).

    keep_style: 고객이 정한 블록 디자인을 짝지은 새 블록에 옮긴다 (T-373). 옮길 계획은
    늘 계산해 미리보기에 보여 준다
    """
    template_id = template.id
    from app.services import code_layout, template_carry
    from app.services import site_settings as site_service

    # 고친 메뉴를 옮기려고 바꾸기 전 템플릿의 메뉴 칸 (T-329)
    from_scope = await site_service.current_scope(db, tenant_id)
    # 바꾸기 전 템플릿 — 그 템플릿에만 있던 페이지 이름 · 상위 (T-359)
    from_code = await code_layout.current_code(db, tenant_id)
    kept = template_keep.Kept()
    content_snapshot: dict | None = None
    values_before: list[dict] = []
    links_before: list[dict] = []
    relinked: dict[uuid.UUID, uuid.UUID] = {}
    created_ids: list[uuid.UUID] = []
    filled_count = 0
    carried_count = 0
    style_pairs: dict[uuid.UUID, uuid.UUID] = {}
    # 템플릿별 구성 보관 (T-307, 11.12) — 새 템플릿이 그리지 않는 섹션은 보관하고,
    # 그 템플릿을 쓰던 때 보관한 섹션은 되살린다 (샘플로 교체면 되살리지 않는다)
    code = code_layout.owner_code(template)
    if code is not None and not replace:
        # 템플릿 코드로 만든 공통 블록도 어느 템플릿에서나 남게 (T-359)
        await code_layout.adopt_common(db, tenant_id)
    archived_ids = await code_layout.archive_foreign(db, tenant_id, code)
    unarchived_ids = (
        [] if replace else await code_layout.restore_archived(db, tenant_id, code)
    )
    # 돌아온 템플릿 블록도 옮긴 글 · 버튼은 원래 자리로 (T-384a)
    await template_style.clear_moves(db, tenant_id, unarchived_ids)
    hidden_ids: list[uuid.UUID] = []
    if replace:
        # 샘플로 교체: 지금 섹션은 숨기고(휴지통) 전체를 샘플로 — 되돌리면 복원
        hidden_ids = await _active_section_ids(db, tenant_id)
        await _set_deleted(db, tenant_id, hidden_ids, deleted=True)
        created_ids = await copy_sample_sections(db, tenant_id, template)
    elif template.renderer == "code":
        # 콘텐츠 유지: 그 템플릿 섹션이 하나도 없는 페이지만 샘플 구성으로
        fresh_pages = await code_layout.empty_sample_pages(db, tenant_id, template)
        created_ids = await code_layout.copy_pages(db, tenant_id, template, fresh_pages)
        # 글을 옮기는 원본 — 옮기기 전에 (짝 없는 고객 블록만 공통 블록으로, T-359)
        carried = await template_carry.carried_sources(
            db,
            tenant_id,
            archived_ids,
            _sample_pages(template),
            fresh_pages,
            unarchived_ids,
        )
        # 지금 템플릿에서 고친 같은 종류 블록의 글 · 이미지를 옮긴다 (T-327)
        carried_count = await template_carry.carry_over(
            db,
            tenant_id,
            archived_ids,
            _sample_pages(template),
            fresh_pages,
            created_ids,
        )
        # 디자인을 옮길 짝 — 블록 순서가 바뀌기 전에 (T-373)
        style_pairs = await template_carry.paired_targets(
            db,
            tenant_id,
            archived_ids,
            _sample_pages(template),
            fresh_pages,
            created_ids,
        )
        # 예전에 쓰던 구성으로 돌아가도 방금 템플릿에서 더 나중에 고친 글을 (T-329)
        carried_count += await template_carry.carry_into(
            db, tenant_id, archived_ids, unarchived_ids, values_before
        )
        # 연결한 콘텐츠는 새 템플릿의 같은 종류 블록에 다시 잇는다 (T-355)
        from app.services import template_relink

        relinked = await template_relink.relink(
            db, tenant_id, archived_ids, created_ids + unarchived_ids, links_before
        )
        # 새로 만든 블록에 이은 연결은 원본 블록에서 온 것 — 돌아가면 원본이 보인다
        await template_keep.mark_sources(db, tenant_id, relinked, created_ids)
        # 새 템플릿에 없는 페이지 · 블록은 공통 페이지 · 공통 블록으로 (T-359)
        kept = await template_keep.keep(
            db,
            tenant_id,
            template,
            from_code,
            archived_ids,
            unarchived_ids,
            carried,
            relinked,
            values_before,
            layouts=layouts,
        )
        created_ids = created_ids + kept.created_ids
        # 한 블록 디자인은 한 블록에만 — 짝지은 새 블록이 있으면 그 블록, 없으면
        # 첫 공통 블록 사본. 사본마다 넣으면 장면 · 애니메이션이 되풀이된다
        # (T-416 M1)
        paired_sources = set(style_pairs.values())
        for source_id, copy_ids in kept.converted.items():
            if copy_ids and source_id not in paired_sources:
                style_pairs[copy_ids[0]] = source_id
    else:
        # 테마형: 홈에 보일 섹션이 없는 종류만 시작 문구로 (T-055-A)
        created_ids, filled_count = await ensure_theme_sections(db, tenant_id, template)
    # 섹션 위에 얹은 요소는 섹션을 따라간다 — 사본 위로 · 함께 보관 · 되살림 (T-384b)
    placed_archived, placed_restored, placed_before = await code_layout.follow_parents(
        db, tenant_id, archived_ids, unarchived_ids, kept.converted
    )
    # 고객이 정한 디자인 — 계획은 늘, 넣기는 유지를 골랐을 때만 (T-373)
    style_moves = await template_style.plan_moves(db, tenant_id, style_pairs)
    if keep_style and not replace:
        await template_style.apply_moves(db, tenant_id, style_moves)
    # 새로 넣은 예시 문장의 가상 상호 → 내 사업체 이름 (T-372)
    await sample_brand.rebrand_samples(db, tenant_id, code)
    if created_ids or archived_ids or unarchived_ids or hidden_ids:
        # 되돌리면: 만든 섹션은 정리, 숨긴 섹션은 복원, 보관 · 되살림은 반대로
        # (돌아가며 보관한 공통 블록 사본도 되살린다, T-359)
        content_snapshot = {
            "restored_section_ids": [str(i) for i in hidden_ids],
            "created_section_ids": [str(i) for i in created_ids],
            "archived_section_ids": [
                str(i) for i in archived_ids + kept.archived_copy_ids + placed_archived
            ],
            "unarchived_section_ids": [
                str(i) for i in unarchived_ids + placed_restored
            ],
        }
    if placed_before:
        content_snapshot = content_snapshot or {}
        content_snapshot["placed_parent_before"] = placed_before
    if kept.pages_before or kept.created_page_ids:
        # 공통 페이지로 바꾼 페이지 · 새로 만든 공통 페이지 — 되돌리면 전으로 (T-359)
        content_snapshot = content_snapshot or {}
        content_snapshot["pages_before"] = kept.pages_before
        content_snapshot["created_page_ids"] = [str(i) for i in kept.created_page_ids]

    override = await get_current_override(db, tenant_id)
    first_apply = override is None
    previous_template_id = override.template_id if override is not None else None
    before_css = dict(override.css_overrides or {}) if override is not None else {}
    if override is None:
        override = TenantTemplateOverride(
            tenant_id=tenant_id, template_id=template_id, css_overrides={}
        )
        db.add(override)
    else:
        override.template_id = template_id
        override.css_overrides = {}
    await db.flush()

    # 이전 템플릿에서 고친 메뉴를 새 템플릿 메뉴로 (T-329) — 샘플로 교체면 새로 시작
    menu_before = (
        None if replace else await site_service.carry_menu(db, tenant_id, from_scope)
    )
    if values_before or menu_before is not None:
        content_snapshot = content_snapshot or {}
        # 되살린 블록에 옮긴 글 · 옮긴 메뉴 — 되돌리면 바꾸기 전으로
        content_snapshot["setting_values_before"] = values_before
        content_snapshot["menu_items_before"] = menu_before
    if links_before:
        content_snapshot = content_snapshot or {}
        # 되살린 블록에 이은 연결 — 되돌리면 바꾸기 전 연결로 (T-355)
        content_snapshot["data_source_before"] = links_before
    # 헤더 · 푸터 모양은 새 템플릿 기본 모양으로 — 되돌리면 전으로 (T-387)
    from app.services import floating as floating_service

    chrome_before = await floating_service.clear_chrome(db, tenant_id)
    if chrome_before:
        content_snapshot = content_snapshot or {}
        content_snapshot["chrome_before"] = chrome_before

    return _Switched(
        override=override,
        first_apply=first_apply,
        previous_template_id=previous_template_id,
        before_css=before_css,
        created_ids=created_ids,
        archived_ids=archived_ids,
        unarchived_ids=unarchived_ids,
        filled_count=filled_count,
        carried_count=carried_count,
        content_snapshot=content_snapshot,
        menu_carried=menu_before is not None,
        relinked=relinked,
        kept=kept,
        style_moves=style_moves,
        style_kept=keep_style and not replace,
        placed_archived_ids=list(placed_archived),
    )


async def get_template_or_404(db: AsyncSession, template_id: uuid.UUID) -> Template:
    return await _get_template(db, template_id)


def sample_pages(template: Template) -> dict[str, list[dict]]:
    return _sample_pages(template)


async def switch_changes(
    db: AsyncSession,
    tenant_id: uuid.UUID,
    template: Template,
    layouts: dict[str, str] | None = None,
    keep_style: bool = False,
) -> _Switched:
    """전환 미리보기용 — '내 콘텐츠 유지' 적용과 같은 변경 (commit 없음, T-354).

    layouts: 전환안에서 고른 블록별 디자인 (T-362)
    keep_style: 내가 정한 블록 디자인도 옮겨 본다 (T-373)
    """
    return await _switch_changes(
        db, tenant_id, template, replace=False, layouts=layouts, keep_style=keep_style
    )


@dataclass
class Applied:
    """적용 결과 — commit 전 (T-363)"""

    switched: _Switched
    history: TemplateChangeHistory | None
    publish: PublishPlan


async def apply_changes(
    db: AsyncSession,
    tenant_id: uuid.UUID,
    template: Template,
    user_id: uuid.UUID | None,
    content_mode: str = CONTENT_KEEP,
    layouts: dict[str, str] | None = None,
    keep_style: bool = False,
) -> Applied:
    """템플릿을 바꾸는 검사 · DB 변경 · 되돌리기 이력 — commit 은 부른 쪽에서.

    기존 적용 API 와 전환안 적용(T-363)이 함께 쓴다 — 검사를 건너뛸 수 없게.
    """
    tenant = await _get_tenant(db, tenant_id)
    if is_locked(tenant.plan_type, template.min_plan):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="현재 플랜에서는 사용할 수 없는 템플릿입니다.",
        )
    await _ensure_no_page_conflicts(db, tenant_id, template)
    replace = content_mode == CONTENT_REPLACE
    if replace and not _sample_pages(template):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="이 템플릿에는 샘플 콘텐츠가 없습니다.",
        )
    publish = await publish_plan(db, tenant_id)
    await ensure_no_drafts(db, tenant_id, publish)

    sw = await _switch_changes(
        db, tenant_id, template, replace, layouts, keep_style=keep_style
    )
    if sw.kept.blocked:
        # 새 템플릿에서 재현할 수 없는 고객 블록 — 원본을 지키려고 적용 안 함 (T-359)
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "code": "CONFLICT",
                "message": MSG_TRANSITION_BLOCKED.format(
                    names=_blocked_names(sw.kept.blocked)
                ),
                "details": sw.kept.blocked,
            },
        )
    history: TemplateChangeHistory | None = None
    content_snapshot = sw.content_snapshot
    if not sw.first_apply:
        # 직전 상태를 롤백용 이력으로 보존
        history = TemplateChangeHistory(
            tenant_id=tenant_id,
            template_id=sw.previous_template_id,
            changed_by=user_id,
            before_css=sw.before_css,
            after_css={},
            content_snapshot=content_snapshot,
        )
    elif content_snapshot is not None:
        # 첫 적용이라 되돌릴 템플릿은 없지만, 교체 전 콘텐츠는 복원하게 남긴다.
        # 되돌리면 템플릿 선택도 함께 지운다 — 템플릿만 남으면 처음 콘텐츠를 못 그려
        # 홈이 빈다 (T-326)
        content_snapshot["first_apply"] = True
        history = TemplateChangeHistory(
            tenant_id=tenant_id,
            template_id=template.id,
            changed_by=user_id,
            before_css={},
            after_css={},
            content_snapshot=content_snapshot,
        )
    if history is not None:
        db.add(history)
        await db.flush()
    return Applied(switched=sw, history=history, publish=publish)


async def remaining_samples(db: AsyncSession, tenant_id: uuid.UUID) -> list[dict]:
    """아직 예시 내용이 남은 블록 — 적용 뒤 고칠 곳 안내 (T-372)"""
    from app.services import code_layout

    return await sample_brand.sample_blocks(
        db, tenant_id, await code_layout.current_code(db, tenant_id)
    )


async def design_reset_rows(
    db: AsyncSession, tenant_id: uuid.UUID, switched: _Switched
) -> list[dict]:
    """정한 디자인이 새 템플릿 디자인으로 바뀐 블록 — 적용 뒤 안내 (T-374).

    바꾸기 전 안내(`template_impact.switch_detail`)와 같은 `design_resets` 계산.
    원본 블록은 디자인째 보관돼 있어 되돌리면 돌아온다.
    """
    from app.models.page import Page

    archived = set(switched.archived_ids)
    if not archived:
        return []
    sources = list(
        (
            await db.execute(
                select(Section).where(
                    Section.tenant_id == tenant_id, Section.id.in_(list(archived))
                )
            )
        ).scalars()
    )
    rows = template_style.design_resets(
        {s.id: s.style for s in sources},
        archived,
        switched.style_moves,
        switched.style_kept,
    )
    if not rows:
        return []
    by_id = {s.id: s for s in sources}
    titles = {
        p.page_key: p.title
        for p in (
            await db.execute(
                select(Page).where(
                    Page.tenant_id == tenant_id, Page.deleted_at.is_(None)
                )
            )
        ).scalars()
    }
    return [
        {
            **row,
            "page_key": by_id[row["section_id"]].page_key,
            "page_title": titles.get(by_id[row["section_id"]].page_key)
            or by_id[row["section_id"]].page_key,
            "label": by_id[row["section_id"]].label,
        }
        for row in rows
    ]


async def apply_template(
    db: AsyncSession,
    tenant_id: uuid.UUID,
    template_id: uuid.UUID,
    user_id: uuid.UUID | None,
    content_mode: str = CONTENT_KEEP,
    keep_style: bool = False,
) -> tuple[TenantTemplateOverride, int, int, list[dict]]:
    """템플릿을 적용한다.

    (적용 상태, 새로 추가 · 채운 섹션 수, 글을 옮긴 블록 수, 디자인이 바뀐 블록 T-374).

    - 플랜 잠금 템플릿이면 403
    - 발행 안 한 수정이 있으면 409 (T-363)
    - 기존 적용 상태가 있으면 롤백용 이력 스냅샷을 남긴다
    - content_mode=keep(기본): 기존 콘텐츠는 그대로 (기획서 11.1). 새 템플릿에서 홈이
      비지 않도록 빠진 섹션만 샘플로 채우고, 되돌리면 그 섹션은 정리 (T-055-A)
    - content_mode=replace_with_sample: 현재 섹션을 숨기고 템플릿 샘플로 교체,
      교체 전 섹션은 이력의 content_snapshot 으로 롤백 가능 (기획서 11.8)
    - keep_style: 내 콘텐츠 유지일 때 고객이 정한 블록 디자인도 옮긴다 (T-373)
    """
    template = await _get_template(db, template_id)
    applied = await apply_changes(
        db, tenant_id, template, user_id, content_mode, keep_style=keep_style
    )
    sw = applied.switched
    override = sw.override
    resets = await design_reset_rows(db, tenant_id, sw)
    await db.commit()
    await db.refresh(override)
    # 템플릿을 바꾸면 페이지를 바로 발행 — 옛 섹션에 머물지 않게 (T-275)
    await publish_after_switch(tenant_id, applied.publish, user_id)
    await _purge_site_cache(db, tenant_id)
    return override, len(sw.created_ids) + sw.filled_count, sw.carried_count, resets


async def switch_impact(
    db: AsyncSession, tenant_id: uuid.UUID, template_id: uuid.UUID
) -> dict[str, int | bool]:
    """그 템플릿으로 바꾸면 보관 · 되살림 · 새로 시작하는 페이지 수 (T-307, 11.12)."""
    from app.services import code_layout

    template = await _get_template(db, template_id)
    code = code_layout.owner_code(template)
    foreign = await code_layout.foreign_sections(db, tenant_id, code)
    restored = await code_layout.archived_sections(db, tenant_id, code)
    fresh: list[str] = []
    carried = 0
    if template.renderer == "code":
        from app.services import template_carry

        # 보관 · 되살린 뒤에도 그 템플릿 섹션이 없는 샘플 페이지
        kept = await code_layout.own_pages(db, tenant_id, code)
        kept |= {s.page_key for s in restored}
        samples = _sample_pages(template)
        fresh = [k for k in samples if k not in kept]
        # 내 콘텐츠 유지일 때 글 · 이미지가 옮겨지는 블록 (T-327)
        carried = await template_carry.planned_count(
            db, tenant_id, [s.id for s in foreign], samples, fresh
        )
        # 예전에 쓰던 구성으로 돌아갈 때 최근 글이 옮겨지는 블록 (T-329)
        carried += await template_carry.planned_into_count(
            db, tenant_id, [s.id for s in foreign], [s.id for s in restored]
        )
    from app.services import site_settings as site_service

    override = await get_current_override(db, tenant_id)
    switching = override is not None and override.template_id != template.id
    return {
        "archived_count": len(foreign),
        "restored_count": len(restored),
        "fresh_page_count": len(fresh),
        "carried_count": carried,
        # 고친 메뉴도 새 템플릿 메뉴로 (T-329)
        "menu_carried": switching and await site_service.has_saved_menu(db, tenant_id),
    }


async def rollback_template(
    db: AsyncSession,
    tenant_id: uuid.UUID,
) -> TenantTemplateOverride | None:
    """최근 변경 이력으로 복구한다. 이력이 없으면 400.

    첫 적용을 되돌리면 템플릿 선택도 지워 적용 전(업종 기본 디자인)으로 돌아가고
    None 을 돌려준다 (T-326).
    """
    history_row = (
        await db.execute(
            select(TemplateChangeHistory)
            .where(TemplateChangeHistory.tenant_id == tenant_id)
            .order_by(TemplateChangeHistory.changed_at.desc())
            .limit(1)
        )
    ).scalar_one_or_none()

    if history_row is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="롤백할 변경 이력이 없습니다.",
        )

    override = await get_current_override(db, tenant_id)
    if override is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="적용된 템플릿이 없습니다.",
        )
    reset_snapshot = (history_row.content_snapshot or {}).get("reset")
    if reset_snapshot and history_row.changed_at < datetime.now(UTC) - RESET_UNDO_DAYS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="초기화한 지 7일이 지나 되돌릴 수 없어요.",
        )

    # 되돌려도 발행 안 한 수정이 함께 공개되지 않게 — 적용과 같은 검사 (T-363)
    publish = await publish_plan(db, tenant_id)
    await ensure_no_drafts(db, tenant_id, publish)

    override.template_id = history_row.template_id
    override.css_overrides = dict(history_row.before_css or {})

    # 샘플로 교체했던 변경이면 콘텐츠도 되돌린다
    snapshot = history_row.content_snapshot or {}
    if snapshot:
        created = [uuid.UUID(i) for i in snapshot.get("created_section_ids", [])]
        restored = [uuid.UUID(i) for i in snapshot.get("restored_section_ids", [])]
        await _set_deleted(db, tenant_id, created, deleted=True)
        await _set_deleted(db, tenant_id, restored, deleted=False)
        # 템플릿별 구성 보관 (T-307) — 보관한 섹션은 되살리고, 되살린 섹션은 다시 보관
        from app.services import code_layout

        await code_layout.set_archived(
            db,
            tenant_id,
            [uuid.UUID(i) for i in snapshot.get("unarchived_section_ids", [])],
            archived=True,
        )
        await code_layout.set_archived(
            db,
            tenant_id,
            [uuid.UUID(i) for i in snapshot.get("archived_section_ids", [])],
            archived=False,
        )

    # 옮긴 글 · 메뉴 · 초기화로 지운 메뉴도 되돌린다 (T-329)
    if snapshot.get("setting_values_before"):
        from app.services import template_carry

        await template_carry.restore_values(
            db, tenant_id, snapshot["setting_values_before"]
        )
    if "menu_items_before" in snapshot and snapshot["menu_items_before"] is not None:
        from app.services import site_settings as site_service

        await site_service.restore_menu(db, snapshot["menu_items_before"])
    if snapshot.get("placed_parent_before"):
        # 공통 블록 사본 위로 옮긴 얹은 요소 — 원래 섹션 위로 (T-384b)
        await code_layout.restore_parents(
            db, tenant_id, snapshot["placed_parent_before"]
        )
    if snapshot.get("chrome_before"):
        from app.services import floating as floating_service

        await floating_service.restore_chrome(db, tenant_id, snapshot["chrome_before"])
    if snapshot.get("data_source_before"):
        from app.services import template_relink

        await template_relink.restore(db, tenant_id, snapshot["data_source_before"])
    if snapshot.get("pages_before") or snapshot.get("created_page_ids"):
        await template_keep.restore_pages(
            db,
            tenant_id,
            snapshot.get("pages_before") or [],
            [uuid.UUID(i) for i in snapshot.get("created_page_ids") or []],
        )

    await db.delete(history_row)
    first_apply = bool(snapshot.get("first_apply"))
    if first_apply:
        await db.delete(override)

    await db.commit()
    # 되돌린 템플릿도 바로 발행 (T-275) — 일부러 내린 페이지는 빼고 (T-363)
    await publish_after_switch(tenant_id, publish, None)
    await _purge_site_cache(db, tenant_id)
    if first_apply:
        return None
    await db.refresh(override)
    return override


async def reset_template(
    db: AsyncSession,
    tenant_id: uuid.UUID,
    user_id: uuid.UUID | None,
) -> TenantTemplateOverride:
    """초기화면으로 되돌리기 (T-329, 기획서 11.12) — 지금 템플릿의 처음 상태로.

    - 템플릿 기본 페이지의 섹션은 숨기고(휴지통) 템플릿 예시 구성으로 다시 만든다
    - 직접 만든 페이지 · 사업체 정보 · 게시판 글 · 문의는 그대로
    - 이 템플릿에 저장한 메뉴 · 색 · 글꼴 조정도 처음으로
    - 7일 안에는 [롤백]으로 되돌릴 수 있다 (이력 content_snapshot.reset)
    """
    override = await get_current_override(db, tenant_id)
    if override is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="먼저 템플릿을 적용해주세요.",
        )
    template = await _get_template(db, override.template_id)
    if not _sample_pages(template):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="이 템플릿에는 처음 구성이 없어 되돌릴 수 없어요.",
        )

    from app.models.page import Page
    from app.services import site_settings as site_service

    custom_pages = set(
        (
            await db.execute(
                select(Page.page_key).where(
                    Page.tenant_id == tenant_id, Page.origin == "CUSTOM"
                )
            )
        ).scalars()
    )
    hidden_ids = list(
        (
            await db.execute(
                select(Section.id).where(
                    Section.tenant_id == tenant_id,
                    Section.deleted_at.is_(None),
                    Section.page_key.not_in(custom_pages) if custom_pages else true(),
                )
            )
        ).scalars()
    )
    await _set_deleted(db, tenant_id, hidden_ids, deleted=True)
    created_ids = await copy_sample_sections(db, tenant_id, template)
    from app.services import code_layout

    # 예시 문장의 가상 상호 → 내 사업체 이름 (T-372)
    await sample_brand.rebrand_samples(db, tenant_id, code_layout.owner_code(template))
    menu_before = await site_service.clear_menu(db, tenant_id)

    db.add(
        TemplateChangeHistory(
            tenant_id=tenant_id,
            template_id=override.template_id,
            changed_by=user_id,
            before_css=dict(override.css_overrides or {}),
            after_css={},
            content_snapshot={
                "reset": True,
                "restored_section_ids": [str(i) for i in hidden_ids],
                "created_section_ids": [str(i) for i in created_ids],
                "menu_items_before": menu_before,
            },
        )
    )
    override.css_overrides = {}

    await db.commit()
    await db.refresh(override)
    await page_version.publish_isolated(
        tenant_id, author_id=user_id, memo=AUTO_MEMO_TEMPLATE
    )
    await _purge_site_cache(db, tenant_id)
    return override


async def customize_template(
    db: AsyncSession,
    tenant_id: uuid.UUID,
    css_overrides: dict,
    user_id: uuid.UUID | None,
) -> TenantTemplateOverride:
    """CSS 변수를 개별 수정(병합)한다. 먼저 템플릿이 적용돼 있어야 한다."""
    override = await get_current_override(db, tenant_id)
    if override is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="먼저 템플릿을 적용해주세요.",
        )

    before = dict(override.css_overrides or {})
    merged = {**before, **css_overrides}

    db.add(
        TemplateChangeHistory(
            tenant_id=tenant_id,
            template_id=override.template_id,
            changed_by=user_id,
            before_css=before,
            after_css=merged,
        )
    )
    override.css_overrides = merged

    await db.commit()
    await db.refresh(override)
    await _purge_site_cache(db, tenant_id)
    return override


async def build_preview(
    db: AsyncSession,
    tenant_slug: str,
    template_id: uuid.UUID,
) -> PublicSiteResponse:
    """미리보기: 실제 콘텐츠(섹션) + 지정 템플릿 CSS로 사이트 응답을 구성한다.

    공개 엔드포인트용. 인증 불필요, 캐시도 사용하지 않는다(항상 최신).
    """
    await set_super_admin_context(db)
    tenant = (
        await db.execute(
            select(Tenant).where(
                Tenant.slug == tenant_slug, Tenant.deleted_at.is_(None)
            )
        )
    ).scalar_one_or_none()
    if not tenant or not tenant.is_active:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="사이트를 찾을 수 없습니다."
        )

    template = await _get_template(db, template_id)

    from app.services import code_layout

    await set_rls_context(db, tenant.id)
    # 코드형은 바꾸면 보일 모습 (T-307) — 지금 섹션 중 그 템플릿이 그리는 것 + 그
    # 템플릿을 쓰던 때 보관한 섹션. 둘 다 없는 페이지는 홈페이지가 샘플로 그린다.
    # 테마형 미리보기는 예전 그대로 지금 섹션 (코드형 내용 안내는 홈페이지가)
    code = code_layout.owner_code(template)
    rows = (
        await db.execute(
            select(Section)
            .where(Section.deleted_at.is_(None) | Section.archived.is_(True))
            .order_by(Section.display_order)
            .options(selectinload(Section.settings))
        )
    ).scalars()

    def shown(s: Section) -> bool:
        if template.renderer != "code":
            return s.deleted_at is None
        if s.deleted_at is None:
            return code_layout.drawable(s.section_type, s.template_code, code)
        return (
            s.archived
            and s.template_code == code
            and s.section_type not in code_layout.LINKED_TYPES
        )

    sections = [s for s in rows if shown(s)]

    return PublicSiteResponse(
        tenant=PublicTenantResponse.model_validate(tenant),
        sections=[PublicSectionResponse.model_validate(s) for s in sections],
        seo_settings=None,
        sns_settings=None,
        template=PublicTemplateResponse.model_validate(template),
    )
