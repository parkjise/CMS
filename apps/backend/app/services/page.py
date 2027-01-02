"""페이지 관리 (T-237, 페이지 관리 기획서 PM-01 · PM-02 · PART C).

- 템플릿 기본 페이지(TEMPLATE)는 지금 템플릿에서 읽어 맞춘다 — 목록을 읽을 때마다
  없는 것은 만들고, 다른 템플릿의 것은 숨긴다(지우지 않아 되돌리면 SEO 값이 그대로).
- 직접 만든 페이지(CUSTOM)는 CUSTOM_PAGES 스위치 · 요금제 한도 안에서만 만든다.
- 주소(page_key)는 휴지통 · 숨긴 템플릿 페이지를 포함해 사업체 안에서 하나.
- 섹션은 sections.page_key 로 잇는다 — 이 표는 섹션을 바꾸지 않고 주소 변경 · 삭제 때만
  함께 옮긴다.
- 트리 · 여러 단계 주소 (T-267, 원본 PM-01 · 결정 G-6): 직접 만든 페이지 주소 =
  상위 주소 + '/' + slug. slug 중복은 같은 상위 안에서만(전체 경로가 하나).
  상위 · slug 를 바꾸면 하위 페이지까지 옮기고 이전 주소마다 이동 기록.
  템플릿 기본 페이지 주소는 고정.
"""

import re
from datetime import UTC, datetime
from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy import delete, func, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.audit import log_action
from app.data.template_samples import template_pages
from app.models.page import Page, PagePublication, PageRedirect, PageVersion
from app.models.section import Section, SectionSetting
from app.models.site import SiteSetting
from app.models.template import Template
from app.models.tenant import Tenant
from app.models.user import User
from app.schemas.page import PageCreate, PageDuplicate, PageUpdate
from app.services import feature as feature_service
from app.services import (
    locales,
    member_features,
    page_access,
    page_check,
    page_motion,
    page_version,
    section_manage,
    site_cache,
)
from app.services import site_settings as site_settings_service
from app.services import template as template_service

FEATURE_KEY = "CUSTOM_PAGES"
HOME_PAGE = "home"
HOME_TITLE = "홈"
ORIGIN_TEMPLATE = "TEMPLATE"
ORIGIN_CUSTOM = "CUSTOM"
# 공통 페이지 (T-359) — 이전 템플릿에만 있던 페이지를 같은 주소로 남긴 것. 새 템플릿
# 헤더 · 푸터 + 공통 블록 본문. 직접 만든 페이지 한도 · 스위치와 상관없다
ORIGIN_COMMON = "COMMON"
# 휴지통에 가는 페이지 — 템플릿 기본 페이지는 지울 수 없다
TRASHABLE_ORIGINS = (ORIGIN_CUSTOM, ORIGIN_COMMON)
# 주소 · 상위를 바꿀 수 없는 페이지 — 공통 페이지는 같은 주소를 지킨다 (T-359)
FIXED_KEY_ORIGINS = (ORIGIN_TEMPLATE, ORIGIN_COMMON)

# 직접 만든 페이지 수 — None 은 제한 없음. FREE · BASIC 은 섹션 '고정' 요금제라 0
# (빈 페이지를 채울 수 없다, 기획서 PART C 4번)
PAGE_LIMITS: dict[str, int | None] = {
    "FREE": 0,
    "BASIC": 0,
    "STANDARD": 10,
    "PREMIUM": None,
}

KEY_PATTERN = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
KEY_MIN_LENGTH = 2
KEY_MAX_LENGTH = 40
# 상위 주소를 포함한 전체 경로 (pages.page_key 200자)
PATH_MAX = 200
PATH_SEP = "/"

_ROUTE_CLASH = "홈페이지가 다른 화면에 쓰는 주소예요."
# 홈페이지 라우트가 먼저 쓰는 주소 (apps/client/middleware.ts)
RESERVED_KEY_REASONS: dict[str, str] = {
    HOME_PAGE: "홈 페이지 주소예요.",
    "preview": _ROUTE_CLASH,
    "login": _ROUTE_CLASH,
    "member": _ROUTE_CLASH,
    "paused": _ROUTE_CLASH,
    "b": _ROUTE_CLASH,
    "notice": "공지사항 게시판이 쓰는 주소예요.",
    # 이용약관 · 개인정보처리방침 (T-200)
    "terms": "이용약관 화면이 쓰는 주소예요.",
    "privacy": "개인정보처리방침 화면이 쓰는 주소예요.",
}

MSG_KEY_FORMAT = (
    f"영문 소문자 · 숫자 · 하이픈으로 {KEY_MIN_LENGTH}~{KEY_MAX_LENGTH}자"
    " 입력해 주세요."
)
MSG_KEY_TAKEN = "이미 다른 페이지가 쓰는 주소예요. 다른 주소를 입력해 주세요."
MSG_KEY_TRASH = "휴지통에 있는 페이지가 쓰는 주소예요."
MSG_KEY_TEMPLATE = "지금 템플릿의 기본 페이지 주소예요."
MSG_PLAN_BLOCKED = "페이지 추가는 STANDARD 요금제부터 쓸 수 있습니다."
MSG_NOT_FOUND = "페이지를 찾을 수 없습니다."
MSG_CHECK_FAILED = "발행 전 검사에서 고칠 곳이 나왔어요."
MSG_VERSION_NOT_FOUND = "그 버전을 찾을 수 없습니다."
MSG_ROLLBACK_MEMO = "버전 {n}(으)로 되돌리기"
MSG_TEMPLATE_LOCKED = "템플릿 기본 페이지는 지울 수 없어요. 숨김으로 바꿔 주세요."
MSG_TEMPLATE_FIELD = "템플릿 기본 페이지의 주소 · 상위 페이지는 바꿀 수 없어요."
MSG_HOME_HIDDEN = "홈 페이지는 숨길 수 없어요."
MSG_PARENT_MISSING = "상위 페이지를 찾을 수 없어요."
MSG_PARENT_SELF = "자기 자신을 상위 페이지로 고를 수 없어요."
MSG_PARENT_CYCLE = "하위 페이지 아래로는 옮길 수 없어요."
MSG_PATH_TOO_LONG = (
    f"주소가 너무 길어요 — 상위 주소까지 {PATH_MAX}자 이하로 줄여 주세요."
)
MSG_PARENT_TRASHED = "상위 페이지가 휴지통에 있어요. 상위 페이지를 먼저 복구해 주세요."
MSG_ORDER_MISMATCH = "페이지 목록이 바뀌었습니다. 화면을 새로 고쳐 주세요."
MSG_KEY_LOCALE = "언어 주소(en · ja · zh)로 쓰는 이름이에요. 다른 주소를 입력해 주세요."
MSG_PARENT_LOCALE = "다른 언어 페이지 아래로는 옮길 수 없어요."
MSG_LOCALE_UNKNOWN = "지원하지 않는 언어예요."
MSG_LOCALES_OFF = "다국어 페이지 기능이 꺼져 있어요. 운영사에 사용을 요청해 주세요."
MSG_LOCALE_DISABLED = "사이트 언어에서 먼저 켜 주세요."
MSG_LOCALE_ROOT = (
    "언어 홈은 주소 · 상위 페이지를 바꾸거나 지울 수 없어요. 사이트 언어에서 끄세요."
)


def _now() -> datetime:
    return datetime.now(UTC)


def _not_found() -> HTTPException:
    return HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=MSG_NOT_FOUND)


def _not_found_message(message: str) -> HTTPException:
    return HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=message)


def _invalid(message: str, field: str) -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_400_BAD_REQUEST,
        detail={"code": "VALIDATION_ERROR", "message": message, "field": field},
    )


def _check_failed(errors: list[page_check.Issue]) -> HTTPException:
    """발행 전 검사 오류 — details 에 모든 문제, 메시지는 첫 문제."""
    first = errors[0]
    where = f"{first['section_label']}: " if first["section_label"] else ""
    more = f" 외 {len(errors) - 1}개" if len(errors) > 1 else ""
    return HTTPException(
        status_code=status.HTTP_400_BAD_REQUEST,
        detail={
            "code": "VALIDATION_ERROR",
            "message": f"{MSG_CHECK_FAILED} {where}{first['message']}{more}",
            "field": "page_keys",
            "details": errors,
        },
    )


def _conflict(message: str) -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_409_CONFLICT,
        detail={"code": "CONFLICT", "message": message, "field": "page_key"},
    )


# ── 템플릿 기본 페이지 ─────────────────────────────────────────────────────


async def current_template_pages(db: AsyncSession, tenant_id: UUID) -> list[dict]:
    """지금 템플릿의 페이지 [{key, title, parent?}] — 테마형은 홈만."""
    override = await template_service.get_current_override(db, tenant_id)
    template = await db.get(Template, override.template_id) if override else None
    if template and template.renderer == "code" and template.code:
        return template_pages(template.code)
    return [{"key": HOME_PAGE, "title": HOME_TITLE}]


async def _all_rows(db: AsyncSession, tenant_id: UUID) -> list[Page]:
    result = await db.execute(
        select(Page)
        .where(Page.tenant_id == tenant_id)
        .order_by(Page.display_order, Page.created_at, Page.page_key)
    )
    return list(result.scalars())


def _auto_named(row: Page, page: dict) -> bool:
    """템플릿 페이지 행 이름이 주소 그대로이고, 템플릿에는 이름이 있다."""
    return (
        row.origin == ORIGIN_TEMPLATE
        and row.title == row.page_key
        and page["title"] != row.page_key
    )


async def sync_template_pages(db: AsyncSession, tenant_id: UUID) -> None:
    """지금 템플릿 기본 페이지 행을 맞춘다. 직접 만든 페이지는 건드리지 않는다.

    같은 주소를 직접 만든 페이지가 이미 쓰면 그대로 둔다
    (템플릿 전환 충돌 안내는 T-242).
    """
    wanted = await current_template_pages(db, tenant_id)
    rows = {row.page_key: row for row in await _all_rows(db, tenant_id)}
    wanted_keys = {p["key"] for p in wanted}
    changed = False
    for order, page in enumerate(wanted):
        row = rows.get(page["key"])
        if row is None:
            db.add(
                Page(
                    tenant_id=tenant_id,
                    page_key=page["key"],
                    title=page["title"][:30],
                    origin=ORIGIN_TEMPLATE,
                    parent_key=page.get("parent"),
                    display_order=order,
                )
            )
            changed = True
        elif row.origin == ORIGIN_TEMPLATE and row.deleted_at is not None:
            row.deleted_at = None
            changed = True
        if row is not None and _auto_named(row, page):
            # 이름 파일이 없던 때 주소로 만든 행 (T-322) — 고객이 이름을 바꾸지 않았으면
            # 템플릿 이름 · 상위 페이지로 맞춘다
            row.title = page["title"][:30]
            if row.parent_key is None:
                row.parent_key = page.get("parent")
            changed = True
    for row in rows.values():
        if (
            row.origin == ORIGIN_TEMPLATE
            and row.deleted_at is None
            and row.page_key not in wanted_keys
        ):
            row.deleted_at = _now()  # 다른 템플릿의 페이지 — 되돌리면 다시 살린다
            changed = True
    if not changed:
        return
    try:
        await db.commit()
    except IntegrityError:
        await db.rollback()  # 같은 순간 다른 요청이 먼저 맞췄다


# ── 한도 · 주소 검사 ──────────────────────────────────────────────────────


async def get_limits(db: AsyncSession, tenant_id: UUID) -> dict:
    """휴지통 · 템플릿 페이지는 세지 않는다. 모르는 요금제는 추가 불가."""
    plan = (
        await db.execute(select(Tenant.plan_type).where(Tenant.id == tenant_id))
    ).scalar_one_or_none() or ""
    limit = PAGE_LIMITS.get(plan.upper(), 0)
    used = (
        await db.execute(
            select(func.count())
            .select_from(Page)
            .where(
                Page.tenant_id == tenant_id,
                Page.origin == ORIGIN_CUSTOM,
                Page.deleted_at.is_(None),
                # 언어 버전(T-284)은 같은 페이지의 번역이라 세지 않는다
                Page.locale == locales.DEFAULT_LOCALE,
            )
        )
    ).scalar_one()
    can_create = limit is None or used < limit
    reason = None
    if not can_create:
        reason = (
            MSG_PLAN_BLOCKED
            if limit == 0
            else f"현재 요금제는 페이지를 {limit}개까지 추가할 수 있습니다."
        )
    return {
        "plan": plan,
        "limit": limit,
        "used": used,
        "can_create": can_create,
        "reason": reason,
    }


async def _ensure_can_create(db: AsyncSession, tenant_id: UUID, count: int = 1) -> None:
    """만들 · 복구할 때만 — 요금제를 내려도 있던 페이지는 그대로 쓴다.

    count: 한 번에 늘어나는 페이지 수 (하위와 함께 복구, T-267).
    """
    limits = await get_limits(db, tenant_id)
    limit = limits["limit"]
    if not limits["can_create"] or (
        limit is not None and limits["used"] + count > limit
    ):
        reason = limits["reason"] or (
            f"현재 요금제는 페이지를 {limit}개까지 추가할 수 있습니다."
            f" 하위 페이지 {count - 1}개와 함께 복구하면 넘쳐요."
        )
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail={"code": "PLAN_LIMIT_EXCEEDED", "message": reason},
        )


def is_locale_root(page: Page) -> bool:
    """언어 홈 (T-284) — page_key 가 언어 코드 그 자체 (/{slug}/en)."""
    return page.locale != locales.DEFAULT_LOCALE and page.page_key == page.locale


async def ensure_locale_on(db: AsyncSession, tenant_id: UUID, locale: str) -> None:
    """다국어 스위치 · 켠 언어 — 아니면 400/403."""
    if locale not in locales.LOCALES:
        raise _invalid(MSG_LOCALE_UNKNOWN, "locale")
    if not await feature_service.is_enabled(db, tenant_id, locales.FEATURE_KEY):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={"code": "FORBIDDEN", "message": MSG_LOCALES_OFF},
        )
    setting = (
        await db.execute(select(SiteSetting).where(SiteSetting.tenant_id == tenant_id))
    ).scalar_one_or_none()
    if locale not in locales.ordered(setting.locales if setting else None):
        raise _invalid(MSG_LOCALE_DISABLED, "locale")


def key_format_ok(key: str) -> bool:
    return (
        KEY_MIN_LENGTH <= len(key) <= KEY_MAX_LENGTH
        and KEY_PATTERN.match(key) is not None
    )


def compose_key(parent_key: str | None, slug: str) -> str:
    """상위 주소 + slug — 상위가 없거나 홈이면 맨 위."""
    if not parent_key or parent_key == HOME_PAGE:
        return slug
    return f"{parent_key}{PATH_SEP}{slug}"


def slug_of(key: str) -> str:
    return key.rsplit(PATH_SEP, 1)[-1]


async def key_problem(
    db: AsyncSession, tenant_id: UUID, key: str, *, exclude: UUID | None = None
) -> tuple[str, bool] | None:
    """쓸 수 없는 주소(전체 경로)면 (이유, 형식 오류인지), 쓸 수 있으면 None.

    형식은 마지막 단계(slug)만 본다 — 상위 단계는 이미 있는 페이지 주소다.
    예약 주소는 맨 위 단계에서만 막는다 (홈페이지 라우트가 먼저 쓰는 첫 단계).
    """
    if not key_format_ok(slug_of(key)):
        return MSG_KEY_FORMAT, True
    if len(key) > PATH_MAX:
        return MSG_PATH_TOO_LONG, True
    reserved = RESERVED_KEY_REASONS.get(key) if PATH_SEP not in key else None
    if reserved:
        return reserved, False
    # 언어 주소 (T-284, G-4) — /{slug}/en/… 는 그 언어 페이지가 쓴다
    if PATH_SEP not in key and key in locales.other_locales():
        return MSG_KEY_LOCALE, False
    if key in {p["key"] for p in await current_template_pages(db, tenant_id)}:
        return MSG_KEY_TEMPLATE, False
    conditions = [Page.tenant_id == tenant_id, Page.page_key == key]
    if exclude is not None:
        conditions.append(Page.id != exclude)
    row = (await db.execute(select(Page).where(*conditions).limit(1))).scalar()
    if row is not None:
        trashed = row.origin in TRASHABLE_ORIGINS and row.deleted_at is not None
        return (MSG_KEY_TRASH if trashed else MSG_KEY_TAKEN), False
    return None


async def check_key(
    db: AsyncSession,
    tenant_id: UUID,
    key: str,
    parent_key: str | None = None,
    exclude: UUID | None = None,
) -> tuple[bool, str | None]:
    """주소 미리 확인 — [만들기] 와 같은 검사, 결과와 이유. key 는 slug."""
    problem = await key_problem(
        db, tenant_id, compose_key(parent_key, key.strip()), exclude=exclude
    )
    return (problem is None, problem[0] if problem else None)


async def _ensure_key(
    db: AsyncSession, tenant_id: UUID, key: str, *, exclude: UUID | None = None
) -> None:
    problem = await key_problem(db, tenant_id, key, exclude=exclude)
    if problem is None:
        return
    message, is_format = problem
    raise _invalid(message, "page_key") if is_format else _conflict(message)


async def _publish_states(db: AsyncSession, tenant_id: UUID) -> dict[str, str]:
    """페이지마다 발행 상태 — 지금 섹션(초안)과 공개 버전을 비교한다 (T-267)."""
    live = await page_version.live_layouts(db, tenant_id)
    current = await page_version.current_publications(db, tenant_id)
    ids = [p.version_id for p in current.values() if p.version_id]
    layouts = (
        {
            v.id: v.layout
            for v in (
                await db.execute(select(PageVersion).where(PageVersion.id.in_(ids)))
            ).scalars()
        }
        if ids
        else {}
    )
    motion_drafts = await page_motion.draft_keys(db, tenant_id)
    states: dict[str, str] = {}
    for key, pub in current.items():
        if pub.status != page_version.STATUS_PUBLISHED or pub.version_id is None:
            states[key] = "unpublished"
        else:
            states[key] = (
                "published"
                if layouts.get(pub.version_id) == live.get(key, [])
                and key not in motion_drafts
                else "changed"
            )
    return states


async def publish_states(db: AsyncSession, tenant_id: UUID) -> dict[str, str]:
    """페이지마다 발행 상태 — 전환 미리보기의 미발행 초안 (T-354)"""
    return await _publish_states(db, tenant_id)


async def _editor_emails(db: AsyncSession, rows: list[Page]) -> dict[UUID, str]:
    ids = {r.updated_by for r in rows if r.updated_by}
    if not ids:
        return {}
    result = await db.execute(select(User.id, User.email).where(User.id.in_(ids)))
    return {uid: email for uid, email in result.all()}


async def _commit(db: AsyncSession) -> None:
    """같은 주소가 동시에 들어오면 유니크 인덱스가 막는다."""
    try:
        await db.commit()
    except IntegrityError as e:
        await db.rollback()
        raise _conflict(MSG_KEY_TAKEN) from e


# ── 조회 ─────────────────────────────────────────────────────────────────


async def _section_counts(db: AsyncSession, tenant_id: UUID) -> dict[str, int]:
    result = await db.execute(
        select(Section.page_key, func.count())
        .where(Section.tenant_id == tenant_id, Section.deleted_at.is_(None))
        .group_by(Section.page_key)
    )
    return {key: count for key, count in result.all()}


def _view(
    page: Page,
    counts: dict[str, int],
    states: dict[str, str] | None = None,
    emails: dict[UUID, str] | None = None,
    board_keys: set[str] | None = None,
) -> dict:
    data = {
        column: getattr(page, column)
        for column in (
            "id",
            "page_key",
            "title",
            "origin",
            "parent_key",
            "show_in_menu",
            "is_public",
            "display_order",
            "seo_title",
            "seo_description",
            "og_image_url",
            "noindex",
            "canonical_url",
            "updated_at",
            "deleted_at",
            "locale",
            "source_page_id",
            "access_level",
        )
    }
    data["has_access_password"] = bool(page.access_password_hash)
    data["access_lock_problem"] = page_access.lock_problem(page, board_keys or set())
    data["section_count"] = counts.get(page.page_key, 0)
    data["slug"] = slug_of(page.page_key)
    data["depth"] = _depth(page)
    data["updated_by_email"] = (
        (emails or {}).get(page.updated_by) if page.updated_by else None
    )
    data["publish_status"] = (states or {}).get(page.page_key, "none")
    return data


def _depth(page: Page) -> int:
    """트리 깊이 — 맨 위 0. 템플릿 하위 페이지(about-history)는 상위가 있어 1."""
    if page.origin == ORIGIN_CUSTOM:
        return page.page_key.count(PATH_SEP)
    return 1 if page.parent_key else 0


async def list_pages(db: AsyncSession, tenant_id: UUID) -> dict:
    """기본 + 직접 만든 페이지(홈이 먼저), 휴지통, 한도, 스위치."""
    await sync_template_pages(db, tenant_id)
    rows = await _all_rows(db, tenant_id)
    counts = await _section_counts(db, tenant_id)
    live = [r for r in rows if r.deleted_at is None]
    live.sort(key=lambda r: r.page_key != HOME_PAGE)  # 홈 먼저, 나머지는 순서대로
    trash = [
        r for r in rows if r.deleted_at is not None and r.origin in TRASHABLE_ORIGINS
    ]
    states = await _publish_states(db, tenant_id)
    emails = await _editor_emails(db, rows)
    boards = await page_access.board_page_keys(db, tenant_id)
    return {
        "enabled": await feature_service.is_enabled(db, tenant_id, FEATURE_KEY),
        "pages": [_view(r, counts, states, emails, boards) for r in live],
        "trash": [_view(r, counts, states, emails, boards) for r in trash],
        "limits": await get_limits(db, tenant_id),
        # 접근 권한 '회원만' 고를 수 있는지 (T-305)
        "member_enabled": await _member_enabled(db, tenant_id),
    }


async def _member_enabled(db: AsyncSession, tenant_id: UUID) -> bool:
    tenant = await db.get(Tenant, tenant_id)
    if tenant is None:
        return False
    return (await member_features.flags_for(db, tenant)).enabled


async def get_page_view(db: AsyncSession, tenant_id: UUID, page_id: UUID) -> dict:
    page = await _get(db, tenant_id, page_id, include_deleted=True)
    return _view(
        page,
        await _section_counts(db, tenant_id),
        await _publish_states(db, tenant_id),
        await _editor_emails(db, [page]),
        await page_access.board_page_keys(db, tenant_id),
    )


async def get_draft(db: AsyncSession, tenant_id: UUID, page_id: UUID) -> dict:
    """디자인 편집기 초안 (T-269, PM-03) — 페이지와 그 섹션 · 위젯 칸을 한 번에.

    숨긴 섹션도 함께(트리에 눈 아이콘으로), 순서는 화면 순서. 휴지통 페이지는 404.
    """
    page = await _get(db, tenant_id, page_id)
    sections = (
        (
            await db.execute(
                select(Section)
                .where(
                    Section.tenant_id == tenant_id,
                    Section.page_key == page.page_key,
                    Section.deleted_at.is_(None),
                )
                .order_by(Section.display_order, Section.created_at)
                .options(selectinload(Section.settings))
            )
        )
        .scalars()
        .all()
    )
    view = _view(
        page,
        await _section_counts(db, tenant_id),
        await _publish_states(db, tenant_id),
        await _editor_emails(db, [page]),
    )
    latest = (await page_version.latest_versions(db, tenant_id)).get(page.page_key)
    return {
        "page": view,
        "sections": list(sections),
        # 상태 줄 '초안 버전' (T-271) — 저장마다 쌓이는 페이지 버전(T-265)의 마지막
        "version": latest.version if latest else None,
    }


MSG_STRUCTURE_MISMATCH = "페이지 섹션이 바뀌었습니다. 새로고침 후 다시 시도해주세요."
MSG_STRUCTURE_CYCLE = "섹션을 자기 자신이나 하위 섹션 안으로 옮길 수 없습니다."


def check_structure(items: list[tuple[UUID, UUID | None]], ids: set[UUID]) -> None:
    """편집기 트리 저장 검사 (T-270) — 이 페이지 섹션 전부 · 한 번씩.

    상위는 이 페이지 섹션이어야 하고 순환이 없어야 한다. 문제면 400.
    """
    given = [sid for sid, _ in items]
    if len(given) != len(set(given)) or set(given) != ids:
        raise _invalid(MSG_STRUCTURE_MISMATCH, "items")
    parent = dict(items)
    for sid, pid in items:
        if pid is not None and pid not in ids:
            raise _invalid(MSG_STRUCTURE_MISMATCH, "items")
        seen = {sid}
        while pid is not None:
            if pid in seen:
                raise _invalid(MSG_STRUCTURE_CYCLE, "items")
            seen.add(pid)
            pid = parent.get(pid)


async def save_structure(
    db: AsyncSession,
    tenant_id: UUID,
    page_id: UUID,
    items: list[tuple[UUID, UUID | None]],
    user_id: UUID | None = None,
) -> None:
    """편집기 트리 순서 · 계층 저장 (T-270, PM-03 끌기 · 계층 이동).

    items 는 트리를 위에서 읽은 순서(상위 바로 뒤에 하위) — 그 순서가 화면 순서.
    """
    page = await _get(db, tenant_id, page_id)
    rows = (
        (
            await db.execute(
                select(Section).where(
                    Section.tenant_id == tenant_id,
                    Section.page_key == page.page_key,
                    Section.deleted_at.is_(None),
                )
            )
        )
        .scalars()
        .all()
    )
    check_structure(items, {s.id for s in rows})
    by_id = {s.id: s for s in rows}
    now = _now()
    for order, (sid, pid) in enumerate(items):
        section = by_id[sid]
        if section.display_order != order or section.parent_section_id != pid:
            section.display_order = order
            section.parent_section_id = pid
            section.updated_at = now
    page.updated_by = user_id
    page.updated_at = now
    await _commit(db)
    await site_cache.purge_site(db, tenant_id)


MSG_NOTHING_TO_UNPUBLISH = "되돌릴 이전 발행본이 없거나 이미 발행 취소된 페이지입니다."


async def publish(
    db: AsyncSession,
    tenant_id: UUID,
    page_keys: list[str],
    user_id: UUID | None,
    memo: str | None = None,
    section_ids: list[UUID] | None = None,
) -> list[str]:
    """페이지 발행 (T-275, PM-06) — 휴지통 아닌 페이지만, 모르는 주소는 400."""
    if section_ids:
        rows = await db.execute(
            select(Section.page_key).where(
                Section.tenant_id == tenant_id,
                Section.id.in_(section_ids),
                Section.deleted_at.is_(None),
            )
        )
        page_keys = [*page_keys, *rows.scalars().all()]
    if not page_keys:
        raise _invalid("발행할 페이지가 없습니다.", "page_keys")
    page_keys = list(dict.fromkeys(page_keys))
    # 페이지 표에 행이 없어도 홈 · 섹션이 있는 페이지는 발행할 수 있다
    # (테마형 사업체는 홈 행이 없을 수 있다 — T-275 E2E 에서 발견)
    known = {r.page_key for r in await _all_rows(db, tenant_id) if r.deleted_at is None}
    known |= {HOME_PAGE} | set(await page_version.live_layouts(db, tenant_id))
    unknown = [k for k in page_keys if k not in known]
    if unknown:
        raise _invalid(f"모르는 페이지입니다: {unknown[0]}", "page_keys")
    # 발행 전 검사 (T-276) — 오류가 있으면 막는다, 경고는 화면에서 먼저 보여 준다
    issues = await page_check.check_pages(db, tenant_id, page_keys)
    errors = page_check.errors_of(issues)
    if errors:
        raise _check_failed(errors)
    done = await page_version.publish_pages(
        db, tenant_id, page_keys, author_id=user_id, memo=memo
    )
    # 페이지 전체 움직임 초안도 그 페이지 [발행] 때 함께 (T-415)
    moved = await page_motion.publish_drafts(db, tenant_id, page_keys)
    done = [*done, *(k for k in moved if k not in done)]
    await _commit(db)
    if done:
        await site_cache.purge_site(db, tenant_id)
    return done


async def unpublish(
    db: AsyncSession,
    tenant_id: UUID,
    page_id: UUID,
    *,
    to_previous: bool,
    user_id: UUID | None,
    memo: str | None = None,
) -> None:
    """발행 취소 (T-275) — 이전 발행본으로 또는 비공개. 할 것이 없으면 409."""
    page = await _get(db, tenant_id, page_id)
    done = await page_version.unpublish_page(
        db,
        tenant_id,
        page.page_key,
        to_previous=to_previous,
        author_id=user_id,
        memo=memo,
    )
    if done is None:
        raise _conflict(MSG_NOTHING_TO_UNPUBLISH)
    await _commit(db)
    await site_cache.purge_site(db, tenant_id)


async def publications(db: AsyncSession, tenant_id: UUID, page_id: UUID) -> list[dict]:
    """발행 이력 (T-275) — 누가 · 언제 · 어느 버전 · 메모."""
    page = await _get(db, tenant_id, page_id)
    rows = await page_version.publication_history(db, tenant_id, page.page_key)
    user_ids = {p.published_by for p, _ in rows if p.published_by}
    emails: dict[UUID, str] = {}
    if user_ids:
        result = await db.execute(
            select(User.id, User.email).where(User.id.in_(user_ids))
        )
        emails = {uid: email for uid, email in result.all()}
    return [
        {
            "status": p.status,
            "version": v.version if v else None,
            "memo": p.memo,
            "published_by_email": (
                emails.get(p.published_by) if p.published_by else None
            ),
            "created_at": p.created_at,
        }
        for p, v in rows
    ]


async def versions(db: AsyncSession, tenant_id: UUID, page_id: UUID) -> dict:
    """버전 목록 (T-276) — 지금 공개 버전 · 초안과 같은 버전 표시."""
    page = await _get(db, tenant_id, page_id)
    rows = await page_version.page_versions(db, tenant_id, page.page_key)
    current = (await page_version.current_publications(db, tenant_id)).get(
        page.page_key
    )
    live = (await page_version.live_layouts(db, tenant_id)).get(page.page_key, [])
    published_id = (
        current.version_id
        if current and current.status == page_version.STATUS_PUBLISHED
        else None
    )
    author_ids = {v.author_id for v in rows if v.author_id}
    emails: dict[UUID, str] = {}
    if author_ids:
        result = await db.execute(
            select(User.id, User.email).where(User.id.in_(author_ids))
        )
        emails = {uid: email for uid, email in result.all()}
    draft_version = next((v.version for v in rows if v.layout == live), None)
    published = next((v.version for v in rows if v.id == published_id), None)
    return {
        "published_version": published,
        "draft_version": draft_version,
        "versions": [
            {
                "version": v.version,
                "source": v.source,
                "memo": v.memo,
                "author_email": emails.get(v.author_id) if v.author_id else None,
                "section_count": len(v.layout or []),
                "created_at": v.created_at,
            }
            for v in rows
        ],
    }


DRAFT = "draft"


async def _layout_of(
    db: AsyncSession, tenant_id: UUID, page_key: str, ref: str
) -> list[dict]:
    if ref == DRAFT:
        return (await page_version.live_layouts(db, tenant_id)).get(page_key, [])
    if not ref.isdigit():
        raise _invalid(MSG_VERSION_NOT_FOUND, "version")
    found = await page_version.get_version(db, tenant_id, page_key, int(ref))
    if found is None:
        raise _not_found_message(MSG_VERSION_NOT_FOUND)
    return found.layout or []


async def diff(
    db: AsyncSession, tenant_id: UUID, page_id: UUID, a: str, b: str
) -> dict:
    """두 버전(또는 'draft' = 지금 초안) 비교 (T-276) — a 에서 b 로 바뀐 것."""
    page = await _get(db, tenant_id, page_id)
    before = await _layout_of(db, tenant_id, page.page_key, a)
    after = await _layout_of(db, tenant_id, page.page_key, b)
    return {"base": a, "target": b, **page_version.diff_layouts(before, after)}


async def publish_check(
    db: AsyncSession, tenant_id: UUID, page_id: UUID
) -> list[page_check.Issue]:
    """발행 전 검사 (T-276) — 오류 · 경고 목록."""
    page = await _get(db, tenant_id, page_id)
    return await page_check.check_pages(db, tenant_id, [page.page_key])


async def rollback(
    db: AsyncSession,
    tenant_id: UUID,
    page_id: UUID,
    number: int,
    *,
    publish_now: bool,
    user_id: UUID | None,
    memo: str | None = None,
) -> dict:
    """롤백 (T-276, PM-06) — 그 버전을 초안으로, publish_now 면 이어서 발행.

    지금 초안이 마지막 버전과 다르면 먼저 보관 버전으로 남겨 잃지 않는다.
    발행 전 검사 오류가 있으면 초안까지만 되돌리고 그 오류를 돌려준다.
    """
    page = await _get(db, tenant_id, page_id)
    target = await page_version.get_version(db, tenant_id, page.page_key, number)
    if target is None:
        raise _not_found_message(MSG_VERSION_NOT_FOUND)
    try:
        backup = await page_version.rollback_page(
            db, tenant_id, page.page_key, target, author_id=user_id
        )
    except page_version.ForeignLayoutError as e:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT, detail=str(e)
        ) from None
    issues: list[page_check.Issue] = []
    published: int | None = None
    if publish_now:
        issues = page_check.errors_of(
            await page_check.check_pages(db, tenant_id, [page.page_key])
        )
        if not issues:
            await page_version.publish_pages(
                db,
                tenant_id,
                [page.page_key],
                author_id=user_id,
                memo=memo or MSG_ROLLBACK_MEMO.format(n=number),
                source=page_version.SOURCE_ROLLBACK,
            )
            latest = (await page_version.latest_versions(db, tenant_id)).get(
                page.page_key
            )
            published = latest.version if latest else None
    page.updated_by = user_id
    await _commit(db)
    await site_cache.purge_site(db, tenant_id)
    return {
        "published_version": published,
        "backup_version": backup.version if backup else None,
        "errors": issues,
    }


async def _get(
    db: AsyncSession, tenant_id: UUID, page_id: UUID, *, include_deleted: bool = False
) -> Page:
    conditions = [Page.tenant_id == tenant_id, Page.id == page_id]
    if not include_deleted:
        conditions.append(Page.deleted_at.is_(None))
    page = (await db.execute(select(Page).where(*conditions))).scalar_one_or_none()
    if page is None:
        raise _not_found()
    return page


async def get_row(db: AsyncSession, tenant_id: UUID, page_id: UUID) -> Page:
    """휴지통 아닌 페이지 행 — 없으면 404"""
    return await _get(db, tenant_id, page_id)


# ── 상위 페이지 ──────────────────────────────────────────────────────────


async def _check_parent(
    db: AsyncSession,
    tenant_id: UUID,
    parent_key: str,
    page: Page | None,
    locale: str | None = None,
) -> Page:
    """여러 단계 트리 — 홈 · 휴지통 · 자기 자신 · 자기 하위는 상위가 될 수 없다.

    언어(T-284): 같은 언어 페이지 아래로만 — 언어 페이지는 그 언어 홈 아래에 있다.
    """
    if page is not None and parent_key == page.page_key:
        raise _invalid(MSG_PARENT_SELF, "parent_key")
    if page is not None and parent_key.startswith(page.page_key + PATH_SEP):
        raise _invalid(MSG_PARENT_CYCLE, "parent_key")
    parent = (
        await db.execute(
            select(Page).where(
                Page.tenant_id == tenant_id,
                Page.page_key == parent_key,
                Page.deleted_at.is_(None),
            )
        )
    ).scalar_one_or_none()
    if parent is None or parent.page_key == HOME_PAGE:
        raise _invalid(MSG_PARENT_MISSING, "parent_key")
    wanted = locale or (page.locale if page is not None else locales.DEFAULT_LOCALE)
    if parent.locale != wanted:
        raise _invalid(MSG_PARENT_LOCALE, "parent_key")
    return parent


def _apply_common(page: Page, data: PageCreate | PageUpdate | PageDuplicate) -> None:
    for field in ("show_in_menu", "is_public", "noindex"):
        value = getattr(data, field)
        if value is not None:
            setattr(page, field, value)
    for field in ("seo_title", "seo_description", "og_image_url", "canonical_url"):
        value = getattr(data, field)
        if value is not None:
            setattr(page, field, value or None)  # "" = 지우기


async def _next_order(db: AsyncSession, tenant_id: UUID) -> int:
    current = (
        await db.execute(
            select(func.max(Page.display_order)).where(Page.tenant_id == tenant_id)
        )
    ).scalar()
    return (current or 0) + 1


# ── 만들기 · 고치기 ───────────────────────────────────────────────────────


async def _recipes(db: AsyncSession, tenant_id: UUID) -> list[dict]:
    titles = {p["key"]: p["title"] for p in await current_template_pages(db, tenant_id)}
    return await section_manage.page_recipes(db, tenant_id, titles)


async def recipe_options(db: AsyncSession, tenant_id: UUID) -> list[dict]:
    """페이지 추가의 '추천 구성' 목록 [{key, label, sections: [섹션 이름]}] (T-247)"""
    return [
        {**r, "sections": [s["label"] for s in r["sections"]]}
        for r in await _recipes(db, tenant_id)
    ]


async def create_page(
    db: AsyncSession,
    tenant_id: UUID,
    data: PageCreate,
    user_id: UUID | None = None,
) -> dict:
    """빈 페이지, 또는 추천 구성(recipe) 섹션과 함께 — 그 밖은 T-241 섹션 라이브러리."""
    await sync_template_pages(db, tenant_id)
    await _ensure_can_create(db, tenant_id)
    locale = data.locale or locales.DEFAULT_LOCALE
    parent_key = data.parent_key
    if locale != locales.DEFAULT_LOCALE:
        # 언어 페이지 (T-284) — 그 언어 홈 아래, 언어를 켰을 때만
        await ensure_locale_on(db, tenant_id, locale)
        parent_key = parent_key or locale
    if parent_key and parent_key != HOME_PAGE:
        await _check_parent(db, tenant_id, parent_key, None, locale)
    key = compose_key(parent_key, data.page_key)
    await _ensure_key(db, tenant_id, key)
    recipe = None
    if data.recipe:
        recipe = next(
            (r for r in await _recipes(db, tenant_id) if r["key"] == data.recipe), None
        )
        if recipe is None:
            raise _invalid("지금 템플릿에 없는 추천 구성이에요.", "recipe")
    page = Page(
        tenant_id=tenant_id,
        page_key=key,
        title=data.title,
        origin=ORIGIN_CUSTOM,
        parent_key=(parent_key if parent_key and parent_key != HOME_PAGE else None),
        display_order=await _next_order(db, tenant_id),
        updated_by=user_id,
        locale=locale,
    )
    _apply_common(page, data)
    db.add(page)
    if recipe is not None:
        await section_manage.add_recipe_sections(db, tenant_id, key, recipe["sections"])
    await _drop_redirect_from(db, tenant_id, key)
    await _commit(db)
    # 추천 구성 섹션은 바로 발행 (T-275)
    await page_version.publish_isolated(
        tenant_id, [key], author_id=user_id, memo="페이지 만들기 — 자동 발행"
    )
    await site_cache.purge_site(db, tenant_id)
    return await get_page_view(db, tenant_id, page.id)


async def _drop_redirect_from(db: AsyncSession, tenant_id: UUID, key: str) -> None:
    """새 페이지가 예전 주소를 다시 쓰면 그 주소의 이동 기록은 지운다 (T-242)"""
    await db.execute(
        delete(PageRedirect).where(
            PageRedirect.tenant_id == tenant_id, PageRedirect.from_key == key
        )
    )


async def _move_key(db: AsyncSession, page: Page, new_key: str) -> None:
    """주소 변경 — 섹션 · 메뉴 · 하위 페이지를 옮기고 이전 주소 이동 기록을 남긴다."""
    old_key = page.page_key
    tenant_id = page.tenant_id
    await db.execute(
        update(Section)
        .where(Section.tenant_id == tenant_id, Section.page_key == old_key)
        .values(page_key=new_key)
    )
    await db.execute(
        update(Page)
        .where(Page.tenant_id == tenant_id, Page.parent_key == old_key)
        .values(parent_key=new_key)
    )
    # 예전 이동 기록은 새 주소로 곧장, 새 주소를 쓰던 이동 기록은 지운다
    await db.execute(
        update(PageRedirect)
        .where(PageRedirect.tenant_id == tenant_id, PageRedirect.to_key == old_key)
        .values(to_key=new_key)
    )
    existing = (
        await db.execute(
            select(PageRedirect).where(
                PageRedirect.tenant_id == tenant_id,
                PageRedirect.from_key.in_((old_key, new_key)),
            )
        )
    ).scalars()
    for redirect in existing:
        await db.delete(redirect)
    await db.flush()
    db.add(PageRedirect(tenant_id=tenant_id, from_key=old_key, to_key=new_key))
    await site_settings_service.rename_page_target(db, tenant_id, old_key, new_key)
    # 버전 · 발행 기록도 새 주소로 — 이력이 끊기지 않게 (T-267)
    for model in (PageVersion, PagePublication):
        await db.execute(
            update(model)
            .where(model.tenant_id == tenant_id, model.page_key == old_key)
            .values(page_key=new_key)
        )
    page.page_key = new_key


async def _descendants(db: AsyncSession, page: Page) -> list[Page]:
    """하위 페이지 전부 (휴지통 제외) — 얕은 것부터."""
    rows = list(
        (
            await db.execute(
                select(Page).where(
                    Page.tenant_id == page.tenant_id,
                    Page.page_key.startswith(page.page_key + PATH_SEP),
                    Page.deleted_at.is_(None),
                )
            )
        ).scalars()
    )
    return sorted(rows, key=lambda r: r.page_key.count(PATH_SEP))


async def _move_tree(db: AsyncSession, page: Page, new_key: str) -> None:
    """이 페이지와 하위 페이지 주소를 모두 옮긴다 — 하위의 상위 주소도 함께."""
    old_key = page.page_key
    children = await _descendants(db, page)
    await _move_key(db, page, new_key)
    for child in children:
        child_new = new_key + child.page_key[len(old_key) :]
        if len(child_new) > PATH_MAX:
            raise _invalid(MSG_PATH_TOO_LONG, "page_key")
        await _move_key(db, child, child_new)
        if child.parent_key and (
            child.parent_key == old_key
            or child.parent_key.startswith(old_key + PATH_SEP)
        ):
            child.parent_key = new_key + child.parent_key[len(old_key) :]


async def update_page(
    db: AsyncSession,
    tenant_id: UUID,
    page_id: UUID,
    data: PageUpdate,
    user_id: UUID | None = None,
    actor: User | None = None,
) -> dict:
    """page_key 는 slug — 상위 · slug 가 바뀌면 전체 경로와 하위 페이지까지 옮긴다."""
    page = await _get(db, tenant_id, page_id)
    is_template = page.origin in FIXED_KEY_ORIGINS
    new_slug = (
        data.page_key if data.page_key not in (None, slug_of(page.page_key)) else None
    )
    new_parent = (
        (data.parent_key or None) if data.parent_key is not None else page.parent_key
    )
    if new_parent == HOME_PAGE:
        new_parent = None
    parent_changed = data.parent_key is not None and new_parent != page.parent_key
    if is_template and (new_slug or parent_changed):
        raise _invalid(MSG_TEMPLATE_FIELD, "page_key" if new_slug else "parent_key")
    if page.page_key == HOME_PAGE and data.is_public is False:
        raise _invalid(MSG_HOME_HIDDEN, "is_public")
    if is_locale_root(page) and (new_slug or parent_changed):
        raise _invalid(MSG_LOCALE_ROOT, "page_key" if new_slug else "parent_key")
    if parent_changed and page.locale != locales.DEFAULT_LOCALE and not new_parent:
        # 언어 페이지는 그 언어 홈 밖(기본 언어 주소)으로 나갈 수 없다
        raise _invalid(MSG_PARENT_LOCALE, "parent_key")
    if parent_changed and new_parent:
        await _check_parent(db, tenant_id, new_parent, page)
    new_key = None
    if new_slug or parent_changed:
        new_key = compose_key(new_parent, new_slug or slug_of(page.page_key))
        if new_key != page.page_key:
            await _ensure_key(db, tenant_id, new_key, exclude=page.id)
        else:
            new_key = None
    before_access = page_access.snapshot(page)
    access_changed = await page_access.apply(
        db, tenant_id, page, data.access_level, data.access_password
    )
    if data.title is not None:
        page.title = data.title
    if parent_changed:
        page.parent_key = new_parent
    _apply_common(page, data)
    if new_key:
        await _move_tree(db, page, new_key)
    page.updated_at = _now()
    page.updated_by = user_id
    await _commit(db)
    if access_changed and actor is not None:
        # 변경 기록 (T-305) — 누가 언제 잠갔는지, 비밀번호는 남기지 않는다
        await log_action(
            db,
            actor,
            "PAGE_ACCESS_CHANGED",
            "page",
            page.id,
            before=before_access,
            after=page_access.snapshot(page),
            tenant_id=tenant_id,
        )
    await site_cache.purge_site(db, tenant_id)
    return await get_page_view(db, tenant_id, page.id)


async def copy_sections(
    db: AsyncSession, tenant_id: UUID, from_key: str, to_key: str
) -> None:
    """한 페이지의 섹션 · 값을 다른 주소로 복사 (복제 T-268 · 언어 버전 T-284).

    커밋은 부르는 쪽이 한다.
    """
    sections = (
        await db.execute(
            select(Section)
            .where(
                Section.tenant_id == tenant_id,
                Section.page_key == from_key,
                Section.deleted_at.is_(None),
            )
            .order_by(Section.display_order)
        )
    ).scalars()
    for section in list(sections):
        copy = Section(
            tenant_id=tenant_id,
            section_type=section.section_type,
            label=section.label,
            display_order=section.display_order,
            page_key=to_key,
            is_active=section.is_active,
            template_code=section.template_code,
            style=dict(section.style or {}),
            data_source=section.data_source,
            schema_version=section.schema_version,
        )
        db.add(copy)
        await db.flush()
        settings = (
            await db.execute(
                select(SectionSetting).where(SectionSetting.section_id == section.id)
            )
        ).scalars()
        for setting in settings:
            db.add(
                SectionSetting(
                    tenant_id=tenant_id,
                    section_id=copy.id,
                    field_key=setting.field_key,
                    field_value=setting.field_value,
                    value_type=setting.value_type,
                    is_sample=setting.is_sample,
                )
            )


async def duplicate_page(
    db: AsyncSession,
    tenant_id: UUID,
    page_id: UUID,
    data: PageDuplicate,
    user_id: UUID | None = None,
) -> dict:
    """설정 · 섹션 · 섹션 값을 복사한 숨김 페이지 — 기본 페이지도 복제할 수 있다.

    갤러리 사진은 복사하지 않는다 (같은 파일을 두 섹션이 가리키지 않게).
    """
    source = await _get(db, tenant_id, page_id)
    await _ensure_can_create(db, tenant_id)
    # 같은 상위 아래 형제로 — 템플릿 하위 페이지를 복제하면 그 상위 아래 직접 페이지
    parent = source.parent_key
    key = compose_key(parent, data.page_key)
    await _ensure_key(db, tenant_id, key)
    page = Page(
        tenant_id=tenant_id,
        page_key=key,
        parent_key=parent,
        updated_by=user_id,
        title=data.title,
        origin=ORIGIN_CUSTOM,
        show_in_menu=False,
        is_public=False,
        display_order=await _next_order(db, tenant_id),
        seo_title=source.seo_title,
        seo_description=source.seo_description,
        og_image_url=source.og_image_url,
        noindex=source.noindex,
        canonical_url=source.canonical_url,
        # 잠긴 페이지 복제본도 잠근 채로 (T-305)
        access_level=source.access_level,
        access_password_hash=source.access_password_hash,
    )
    _apply_common(page, data)
    db.add(page)
    await _drop_redirect_from(db, tenant_id, key)
    await copy_sections(db, tenant_id, source.page_key, key)
    await _commit(db)
    # 복제본은 원본처럼 바로 공개 (T-275)
    await page_version.publish_isolated(
        tenant_id, [key], author_id=user_id, memo="페이지 복제 — 자동 발행"
    )
    return await get_page_view(db, tenant_id, page.id)


async def reorder_pages(db: AsyncSession, tenant_id: UUID, ids: list[UUID]) -> None:
    """보이는 페이지 전체 순서 — 빠지거나 다른 페이지가 섞이면 400."""
    live = [r for r in await _all_rows(db, tenant_id) if r.deleted_at is None]
    if len(ids) != len(set(ids)) or {r.id for r in live} != set(ids):
        raise _invalid(MSG_ORDER_MISMATCH, "ids")
    by_id = {r.id: r for r in live}
    for order, page_id in enumerate(ids):
        by_id[page_id].display_order = order
    await db.commit()
    await site_cache.purge_site(db, tenant_id)


# ── 휴지통 ───────────────────────────────────────────────────────────────


async def delete_page(
    db: AsyncSession, tenant_id: UUID, page_id: UUID, user_id: UUID | None = None
) -> None:
    """직접 만든 페이지만 — 하위 페이지 · 섹션도 함께 휴지통으로 (복구 때 함께)."""
    page = await _get(db, tenant_id, page_id)
    if page.origin == ORIGIN_TEMPLATE:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={"code": "FORBIDDEN", "message": MSG_TEMPLATE_LOCKED},
        )
    if is_locale_root(page):
        raise _conflict(MSG_LOCALE_ROOT)
    now = _now()
    targets = [page, *await _descendants(db, page)]
    for target in targets:
        target.deleted_at = now
        target.updated_by = user_id
    # 템플릿 하위가 아닌 직접 페이지만 (템플릿 페이지는 위에서 막혀 하위로만 들어온다)
    await db.execute(
        update(Section)
        .where(
            Section.tenant_id == tenant_id,
            Section.page_key.in_([t.page_key for t in targets]),
            Section.deleted_at.is_(None),
        )
        .values(deleted_at=now)
    )
    await db.commit()
    await site_cache.purge_site(db, tenant_id)


async def restore_page(
    db: AsyncSession, tenant_id: UUID, page_id: UUID, user_id: UUID | None = None
) -> dict:
    """같이 휴지통에 간 하위 페이지 · 섹션도 함께 — 상위가 휴지통이면 상위부터."""
    page = await _get(db, tenant_id, page_id, include_deleted=True)
    if page.deleted_at is None or page.origin not in TRASHABLE_ORIGINS:
        raise _not_found()
    if page.page_key in {p["key"] for p in await current_template_pages(db, tenant_id)}:
        raise _conflict(MSG_KEY_TEMPLATE)
    if page.parent_key:
        parent_alive = (
            await db.execute(
                select(Page.id).where(
                    Page.tenant_id == tenant_id,
                    Page.page_key == page.parent_key,
                    Page.deleted_at.is_(None),
                )
            )
        ).scalar()
        if parent_alive is None:
            raise _conflict(MSG_PARENT_TRASHED)
    deleted_at = page.deleted_at
    together = list(
        (
            await db.execute(
                select(Page).where(
                    Page.tenant_id == tenant_id,
                    Page.page_key.startswith(page.page_key + PATH_SEP),
                    Page.deleted_at == deleted_at,
                )
            )
        ).scalars()
    )
    targets = [page, *together]
    await _ensure_can_create(db, tenant_id, len(targets))
    await db.execute(
        update(Section)
        .where(
            Section.tenant_id == tenant_id,
            Section.page_key.in_([t.page_key for t in targets]),
            Section.deleted_at == deleted_at,
        )
        .values(deleted_at=None)
    )
    for target in targets:
        target.deleted_at = None
        target.updated_by = user_id
    await db.commit()
    # 휴지통에서 꺼낸 페이지는 그 내용으로 다시 발행 (T-275)
    await page_version.publish_isolated(
        tenant_id,
        [t.page_key for t in targets],
        author_id=user_id,
        memo="휴지통 복구 — 자동 발행",
    )
    await site_cache.purge_site(db, tenant_id)
    return await get_page_view(db, tenant_id, page.id)


# ── 홈페이지 (T-239) ─────────────────────────────────────────────────────


async def public_pages(
    db: AsyncSession, tenant_id: UUID, *, preview_key: str | None = None
) -> list[Page]:
    """홈페이지가 쓰는 페이지 — 템플릿 기본 페이지(숨김 · SEO) + 직접 만든 공개 페이지.

    직접 만든 페이지는 스위치가 켜진 사업체만.
    숨긴 직접 페이지는 이름도 내보내지 않는다 — 관리자 미리보기(preview_key)의
    그 페이지만 숨김 표시(is_public=False) 그대로 함께 (T-244).
    """
    custom_on = await feature_service.is_enabled(db, tenant_id, FEATURE_KEY)
    rows = await _all_rows(db, tenant_id)
    # 언어 페이지 (T-284) — 다국어 스위치가 켜지고 그 언어를 켰을 때만
    shown_locales = await public_locales(db, tenant_id)

    def visible(row: Page) -> bool:
        if row.deleted_at is not None:
            return False
        shown = row.is_public or row.page_key == preview_key
        if row.locale != locales.DEFAULT_LOCALE:
            return row.locale in shown_locales and shown
        if row.origin == ORIGIN_TEMPLATE:
            return True
        if row.origin == ORIGIN_COMMON:
            return shown  # 공통 페이지 (T-359) — 스위치와 상관없이
        return custom_on and row.origin == ORIGIN_CUSTOM and shown

    return [row for row in rows if visible(row)]


async def hidden_keys(db: AsyncSession, tenant_id: UUID) -> set[str]:
    """공개 데이터에서 섹션을 뺄 페이지 주소 (T-365) — 접근 권한을 건 페이지(T-305) +
    숨긴 페이지 · 홈페이지에 나오지 않는 페이지(스위치가 꺼진 직접 만든 페이지 등).

    다른 언어로 공개된 같은 주소는 남기고, 페이지 행이 없는 템플릿 페이지는 그대로 둔다.
    """
    rows = [r for r in await _all_rows(db, tenant_id) if r.deleted_at is None]
    shown = {p.page_key for p in await public_pages(db, tenant_id) if p.is_public}
    return ({r.page_key for r in rows} - shown) | await locked_keys(db, tenant_id)


async def locked_keys(db: AsyncSession, tenant_id: UUID) -> set[str]:
    """접근 권한을 건 페이지 주소 (T-305) — 이 페이지 섹션은 공개 데이터에서 뺀다."""
    rows = await db.execute(
        select(Page.page_key).where(
            Page.tenant_id == tenant_id,
            Page.access_level != page_access.PUBLIC,
        )
    )
    return set(rows.scalars())


async def public_locales(db: AsyncSession, tenant_id: UUID) -> list[str]:
    """홈페이지에 보이는 언어 — 기본 언어 + (스위치가 켜졌으면) 켠 언어."""
    if not await feature_service.is_enabled(db, tenant_id, locales.FEATURE_KEY):
        return [locales.DEFAULT_LOCALE]
    setting = (
        await db.execute(select(SiteSetting).where(SiteSetting.tenant_id == tenant_id))
    ).scalar_one_or_none()
    return locales.ordered(setting.locales if setting else None)


async def preview_key(db: AsyncSession, tenant_id: UUID, page_id: UUID) -> str:
    """미리볼 페이지 주소 (T-244) — 휴지통 페이지는 404."""
    return (await _get(db, tenant_id, page_id)).page_key


async def public_redirects(db: AsyncSession, tenant_id: UUID) -> dict[str, str]:
    """이전 주소 → 지금 주소 (T-242) — 지금 홈페이지에 보이는 페이지로 가는 것만.

    이전 주소를 지금 다른 페이지가 쓰면 그 페이지가 먼저다.
    """
    live = {p.page_key for p in await public_pages(db, tenant_id) if p.is_public}
    rows = await db.execute(
        select(PageRedirect.from_key, PageRedirect.to_key).where(
            PageRedirect.tenant_id == tenant_id
        )
    )
    return {
        from_key: to_key
        for from_key, to_key in rows.all()
        if to_key in live and from_key not in live
    }


# ── 휴지통 비우기 · 영향 안내 (T-242) ─────────────────────────────────────

TRASH_DAYS = 30


async def purge_expired(db: AsyncSession) -> int:
    """휴지통에 30일 넘게 있던 직접 만든 페이지와 그 섹션을 지운다 (모든 사업체).

    데이터 실제 삭제 예외 — 게시판 휴지통과 같은 30일. 지운 페이지 수 반환.
    부르는 쪽이 슈퍼 어드민 컨텍스트를 잡는다.
    """
    from datetime import timedelta

    from app.models.gallery import GalleryItem

    cutoff = _now() - timedelta(days=TRASH_DAYS)
    expired = list(
        (
            await db.execute(
                select(Page).where(
                    Page.origin.in_(TRASHABLE_ORIGINS),
                    Page.deleted_at.is_not(None),
                    Page.deleted_at < cutoff,
                )
            )
        ).scalars()
    )
    for page in expired:
        # 페이지와 함께 숨긴 섹션만 (복구 때 함께 살리는 그 섹션)
        section_ids = list(
            (
                await db.execute(
                    select(Section.id).where(
                        Section.tenant_id == page.tenant_id,
                        Section.page_key == page.page_key,
                        Section.deleted_at.is_not(None),
                    )
                )
            ).scalars()
        )
        if section_ids:
            await db.execute(
                delete(GalleryItem).where(GalleryItem.section_id.in_(section_ids))
            )
            await db.execute(
                delete(SectionSetting).where(SectionSetting.section_id.in_(section_ids))
            )
            await db.execute(delete(Section).where(Section.id.in_(section_ids)))
        await db.execute(
            delete(PageRedirect).where(
                PageRedirect.tenant_id == page.tenant_id,
                PageRedirect.to_key == page.page_key,
            )
        )
        await db.delete(page)
    await db.commit()
    return len(expired)


def _links_to(value: str | None, key: str) -> bool:
    """섹션 값에 /{key} 주소가 있는지 — 버튼 · 본문 링크 (뒤가 주소 글자가 아닐 때)"""
    if not value:
        return False
    return re.search(rf"/{re.escape(key)}(?![a-z0-9-])", value) is not None


async def usage(db: AsyncSession, tenant_id: UUID, page_id: UUID) -> dict:
    """이 페이지를 가리키는 곳 — 지우거나 주소를 바꾸기 전에 보여 준다.

    - menu: 저장한 메뉴 트리에서 이 페이지로 가는 메뉴 이름
    - sections: 값에 이 페이지 주소가 든 섹션 (다른 페이지 포함)
    """
    page = await _get(db, tenant_id, page_id)
    rows = await db.execute(
        select(Section.id, Section.label, Section.page_key, SectionSetting.field_value)
        .join(SectionSetting, SectionSetting.section_id == Section.id)
        .where(
            Section.tenant_id == tenant_id,
            Section.deleted_at.is_(None),
            Section.page_key != page.page_key,
        )
    )
    sections: dict[UUID, dict] = {}
    for section_id, label, page_key, value in rows.all():
        if section_id not in sections and _links_to(value, page.page_key):
            sections[section_id] = {
                "id": section_id,
                "label": label,
                "page_key": page_key,
            }
    menu = await site_settings_service.menu_labels_for_page(db, page.page_key)
    return {"menu": menu, "sections": list(sections.values())}


async def template_conflicts(
    db: AsyncSession, tenant_id: UUID, page_keys: set[str]
) -> list[Page]:
    """새 템플릿 기본 페이지와 주소가 같은 직접 만든 페이지 (휴지통 포함)"""
    if not page_keys:
        return []
    rows = await db.execute(
        select(Page).where(
            Page.tenant_id == tenant_id,
            Page.origin == ORIGIN_CUSTOM,
            Page.page_key.in_(page_keys),
        )
    )
    return list(rows.scalars())


async def public_locale_links(db: AsyncSession, tenant_id: UUID) -> list[dict]:
    """홈페이지 언어 바꾸기 — 기본 언어 + 언어 홈이 공개된 켠 언어 (T-284)."""
    shown = await public_locales(db, tenant_id)
    if len(shown) < 2:
        return []
    homes = {
        row.page_key
        for row in (
            await db.execute(
                select(Page).where(
                    Page.tenant_id == tenant_id,
                    Page.deleted_at.is_(None),
                    Page.is_public.is_(True),
                    Page.page_key.in_(shown),
                    Page.locale == Page.page_key,
                )
            )
        ).scalars()
    }
    links = [
        {"code": code, "label": locales.LOCALES[code], "home_key": code}
        for code in shown
        if code in homes
    ]
    if not links:
        return []
    default = locales.DEFAULT_LOCALE
    return [
        {"code": default, "label": locales.LOCALES[default], "home_key": HOME_PAGE},
        *links,
    ]
