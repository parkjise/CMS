"""사이트 언어 · 언어별 페이지 (T-284, 계획서 V3-20 · 원본 CM-08 · G-4).

- 켠 언어: `site_settings.locales` (기본 언어 ko 는 늘 맨 앞, 끌 수 없다)
- 언어를 켜면 그 언어 홈(`/{slug}/{lang}`, page_key = lang)을 만든다 — 홈 섹션을
  복사한 숨김 페이지(번역한 뒤 공개). 끄면 그 언어 페이지는 홈페이지에서만 사라진다
- 언어 버전: 원문(기본 언어) 페이지를 복사한 `{lang}/{원문 주소}` 숨김 페이지 —
  `source_page_id` 로 원문과 묶여 hreflang · 언어 바꾸기에 쓴다
- 기본 언어 주소의 첫 단계로 언어 코드는 쓸 수 없다(page.key_problem)
"""

from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.page import Page
from app.models.site import SiteSetting
from app.services import feature as feature_service
from app.services import locales, page_version, site_cache
from app.services import page as page_service

MSG_UNKNOWN = "지원하지 않는 언어가 들어 있어요."
MSG_KEY_CLASH = (
    "'{key}' 페이지 주소가 {label} 주소(/{code})와 겹쳐요. "
    "그 페이지 주소를 바꾼 뒤 켜 주세요."
)
MSG_NOT_ORIGINAL = "기본 언어(한국어) 페이지에서만 언어 버전을 만들 수 있어요."
MSG_SAME_LOCALE = "기본 언어는 따로 만들지 않아요. 다른 언어를 골라 주세요."
MSG_EXISTS = "이미 {label} 버전이 있어요."
MSG_PARENT_FIRST = "상위 페이지 '{title}'의 {label} 버전을 먼저 만들어 주세요."
MSG_ROOT_MISSING = "{label} 홈이 없어요. 사이트 언어에서 다시 켜 주세요."


def _invalid(message: str, field: str) -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_400_BAD_REQUEST,
        detail={"code": "VALIDATION_ERROR", "message": message, "field": field},
    )


def _conflict(message: str) -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_409_CONFLICT,
        detail={"code": "CONFLICT", "message": message},
    )


def _forbidden() -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail={"code": "FORBIDDEN", "message": page_service.MSG_LOCALES_OFF},
    )


async def _setting(db: AsyncSession, tenant_id: UUID) -> SiteSetting:
    setting = (
        await db.execute(select(SiteSetting).where(SiteSetting.tenant_id == tenant_id))
    ).scalar_one_or_none()
    if setting is None:
        setting = SiteSetting(tenant_id=tenant_id)
        db.add(setting)
        await db.flush()
    return setting


async def _page(db: AsyncSession, tenant_id: UUID, key: str) -> Page | None:
    return (
        await db.execute(
            select(Page).where(
                Page.tenant_id == tenant_id,
                Page.page_key == key,
                Page.deleted_at.is_(None),
            )
        )
    ).scalar_one_or_none()


async def view(db: AsyncSession, tenant_id: UUID) -> dict:
    """사이트 언어 화면 — 언어마다 켰는지 · 언어 홈 · 공개 여부."""
    enabled = await feature_service.is_enabled(db, tenant_id, locales.FEATURE_KEY)
    setting = (
        await db.execute(select(SiteSetting).where(SiteSetting.tenant_id == tenant_id))
    ).scalar_one_or_none()
    on = locales.ordered(setting.locales if setting else None)
    homes = {
        p.locale: p
        for p in (
            await db.execute(
                select(Page).where(
                    Page.tenant_id == tenant_id,
                    Page.deleted_at.is_(None),
                    Page.locale != locales.DEFAULT_LOCALE,
                    Page.page_key == Page.locale,
                )
            )
        ).scalars()
    }
    counts: dict[str, int] = {}
    for locale in (
        await db.execute(
            select(Page.locale).where(
                Page.tenant_id == tenant_id,
                Page.deleted_at.is_(None),
                Page.locale != locales.DEFAULT_LOCALE,
            )
        )
    ).scalars():
        counts[locale] = counts.get(locale, 0) + 1
    return {
        "enabled": enabled,
        "default_locale": locales.DEFAULT_LOCALE,
        "locales": [
            {
                "code": code,
                "label": label,
                "is_default": code == locales.DEFAULT_LOCALE,
                "is_on": code in on,
                "home_page_id": homes[code].id if code in homes else None,
                "home_public": bool(homes[code].is_public) if code in homes else False,
                "page_count": counts.get(code, 0),
            }
            for code, label in locales.LOCALES.items()
        ],
    }


async def _clash(db: AsyncSession, tenant_id: UUID, code: str) -> str | None:
    """기본 언어 페이지(휴지통 포함)가 언어 주소를 쓰고 있으면 그 주소."""
    rows = (
        await db.execute(
            select(Page.page_key).where(
                Page.tenant_id == tenant_id,
                Page.locale == locales.DEFAULT_LOCALE,
                (Page.page_key == code) | Page.page_key.startswith(f"{code}/"),
            )
        )
    ).scalars()
    return next(iter(rows), None)


async def _create_home(
    db: AsyncSession, tenant_id: UUID, code: str, user_id: UUID | None
) -> None:
    """언어 홈 — 홈 섹션을 복사한 숨김 페이지 (번역한 뒤 공개)."""
    home = await _page(db, tenant_id, page_service.HOME_PAGE)
    page = Page(
        tenant_id=tenant_id,
        page_key=code,
        title=locales.HOME_TITLES.get(code, locales.LOCALES[code]),
        origin=page_service.ORIGIN_CUSTOM,
        show_in_menu=False,
        is_public=False,
        display_order=await page_service._next_order(db, tenant_id),
        updated_by=user_id,
        locale=code,
        source_page_id=home.id if home else None,
    )
    db.add(page)
    await page_service.copy_sections(db, tenant_id, page_service.HOME_PAGE, code)


async def update(
    db: AsyncSession, tenant_id: UUID, codes: list[str], user_id: UUID | None
) -> dict:
    """켤 언어 저장 — 새로 켠 언어는 언어 홈을 만든다(이미 있으면 그대로)."""
    if not await feature_service.is_enabled(db, tenant_id, locales.FEATURE_KEY):
        raise _forbidden()
    if any(code not in locales.LOCALES for code in codes):
        raise _invalid(MSG_UNKNOWN, "locales")
    wanted = locales.ordered(codes)
    created: list[str] = []
    for code in wanted:
        if code == locales.DEFAULT_LOCALE:
            continue
        clash = await _clash(db, tenant_id, code)
        if clash:
            raise _conflict(
                MSG_KEY_CLASH.format(key=clash, label=locales.LOCALES[code], code=code)
            )
        if await _page(db, tenant_id, code) is None:
            await _create_home(db, tenant_id, code, user_id)
            created.append(code)
    setting = await _setting(db, tenant_id)
    setting.locales = wanted
    await db.commit()
    if created:
        await page_version.publish_isolated(
            tenant_id, created, author_id=user_id, memo="언어 홈 만들기 — 자동 발행"
        )
    await site_cache.purge_site(db, tenant_id)
    return await view(db, tenant_id)


# ── 언어 버전 ─────────────────────────────────────────────────────────────


async def group(db: AsyncSession, tenant_id: UUID, page: Page) -> list[Page]:
    """같은 페이지의 언어 버전들 — 원문 먼저, 그다음 언어 순서."""
    original = page
    if page.locale != locales.DEFAULT_LOCALE and page.source_page_id:
        source = (
            await db.execute(
                select(Page).where(
                    Page.id == page.source_page_id, Page.deleted_at.is_(None)
                )
            )
        ).scalar_one_or_none()
        original = source or page
    rows = list(
        (
            await db.execute(
                select(Page).where(
                    Page.tenant_id == tenant_id,
                    Page.deleted_at.is_(None),
                    Page.source_page_id == original.id,
                )
            )
        ).scalars()
    )
    order = list(locales.LOCALES)
    rows.sort(key=lambda p: order.index(p.locale) if p.locale in order else 99)
    return [original, *[r for r in rows if r.id != original.id]]


async def translations(db: AsyncSession, tenant_id: UUID, page_id: UUID) -> list[dict]:
    page = await page_service._get(db, tenant_id, page_id)
    return [
        {
            "id": p.id,
            "page_key": p.page_key,
            "title": p.title,
            "locale": p.locale,
            "label": locales.LOCALES.get(p.locale, p.locale),
            "is_public": p.is_public,
            "is_original": p.locale == locales.DEFAULT_LOCALE,
        }
        for p in await group(db, tenant_id, page)
    ]


async def create_translation(
    db: AsyncSession,
    tenant_id: UUID,
    page_id: UUID,
    locale: str,
    user_id: UUID | None,
) -> dict:
    """원문 페이지의 언어 버전 — 섹션을 복사한 숨김 페이지 `{lang}/{원문 주소}`."""
    source = await page_service._get(db, tenant_id, page_id)
    if source.locale != locales.DEFAULT_LOCALE:
        raise _invalid(MSG_NOT_ORIGINAL, "page_id")
    if locale == locales.DEFAULT_LOCALE:
        raise _invalid(MSG_SAME_LOCALE, "locale")
    await page_service.ensure_locale_on(db, tenant_id, locale)
    label = locales.LOCALES[locale]
    if source.page_key == page_service.HOME_PAGE:
        # 홈의 언어 버전 = 언어 홈 (언어를 켤 때 만든다)
        home = await _page(db, tenant_id, locale)
        if home is None:
            raise _conflict(MSG_ROOT_MISSING.format(label=label))
        raise _conflict(MSG_EXISTS.format(label=label))
    existing = (
        await db.execute(
            select(Page.id).where(
                Page.tenant_id == tenant_id,
                Page.deleted_at.is_(None),
                Page.source_page_id == source.id,
                Page.locale == locale,
            )
        )
    ).first()
    if existing is not None:
        raise _conflict(MSG_EXISTS.format(label=label))
    parent_key = locale
    if source.parent_key:
        parent = await _page(db, tenant_id, source.parent_key)
        parent_version = (
            (
                await db.execute(
                    select(Page).where(
                        Page.tenant_id == tenant_id,
                        Page.deleted_at.is_(None),
                        Page.source_page_id == parent.id,
                        Page.locale == locale,
                    )
                )
            ).scalar_one_or_none()
            if parent
            else None
        )
        if parent_version is None:
            raise _conflict(
                MSG_PARENT_FIRST.format(
                    title=parent.title if parent else source.parent_key, label=label
                )
            )
        parent_key = parent_version.page_key
    if await _page(db, tenant_id, locale) is None:
        raise _conflict(MSG_ROOT_MISSING.format(label=label))
    key = page_service.compose_key(parent_key, page_service.slug_of(source.page_key))
    await page_service._ensure_key(db, tenant_id, key)
    page = Page(
        tenant_id=tenant_id,
        page_key=key,
        parent_key=parent_key,
        title=source.title,
        origin=page_service.ORIGIN_CUSTOM,
        show_in_menu=source.show_in_menu,
        is_public=False,
        display_order=await page_service._next_order(db, tenant_id),
        updated_by=user_id,
        locale=locale,
        source_page_id=source.id,
    )
    db.add(page)
    await page_service.copy_sections(db, tenant_id, source.page_key, key)
    await db.commit()
    await page_version.publish_isolated(
        tenant_id, [key], author_id=user_id, memo=f"{label} 버전 만들기 — 자동 발행"
    )
    await site_cache.purge_site(db, tenant_id)
    return await page_service.get_page_view(db, tenant_id, page.id)
