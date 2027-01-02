import json
import uuid
from uuid import UUID

from fastapi import (
    APIRouter,
    Depends,
    Header,
    HTTPException,
    Query,
    Request,
    Response,
    status,
)
from fastapi.security import HTTPAuthorizationCredentials
from pydantic import BaseModel
from slowapi import Limiter
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.client_info import rate_limit_key
from app.core.deps import bearer, get_db
from app.core.redis import get_redis
from app.db.session import set_rls_context, set_super_admin_context
from app.models.page import Page
from app.models.section import Section
from app.models.seo import SeoSetting
from app.models.site import SiteSetting
from app.models.sns import SnsChannelSetting
from app.models.template import Template, TenantTemplateOverride
from app.models.tenant import Tenant
from app.schemas.board import PublicBoardResponse
from app.schemas.common import ApiResponse
from app.schemas.page import PageUnlockRequest, PageUnlockResponse
from app.schemas.popup import PublicPopupResponse
from app.schemas.public_site import (
    PublicDomainResponse,
    PublicLocale,
    PublicMemberFlags,
    PublicPageResponse,
    PublicSectionResponse,
    PublicSeoResponse,
    PublicSiteAvailability,
    PublicSiteResponse,
    PublicSnsResponse,
    PublicTemplateResponse,
    PublicTenantResponse,
)
from app.schemas.site import (
    PolicyDocument,
    PolicyKind,
    PolicyVersionDocument,
    PublicSiteSettingsResponse,
)
from app.services import board as board_service
from app.services import (
    board_access,
    data_binding,
    member_features,
    page_access,
    page_motion,
    page_version,
    section_draft,
    transition_plan,
)
from app.services import domain as domain_service
from app.services import floating as floating_service
from app.services import page as page_service
from app.services import popup as popup_service
from app.services import saved_styles as saved_styles_service
from app.services import seo as seo_service
from app.services import site_policy as policy_service
from app.services import site_settings as site_settings_service

router = APIRouter(tags=["public"])
# 비밀번호 페이지 열기 — 맞히기 시도를 막는다 (T-305)
limiter = Limiter(key_func=rate_limit_key)

_CACHE_TTL = 600  # 10분


def _site_cache_key(tenant_slug: str) -> str:
    return f"site:{tenant_slug}"


def _public_page(page: Page, draft: bool = False) -> PublicPageResponse:
    """잠긴 페이지는 검색에서 빼고(noindex) 접근 권한만 알린다 (T-305)."""
    data = PublicPageResponse.model_validate(page)
    data.motion = page_motion.shown(page, draft)
    if page_access.is_locked(page):
        data.noindex = True
    return data


async def _get_tenant(db: AsyncSession, tenant_slug: str) -> Tenant | None:
    result = await db.execute(
        select(Tenant).where(Tenant.slug == tenant_slug, Tenant.deleted_at.is_(None))
    )
    return result.scalar_one_or_none()


async def _resolve_template(
    db: AsyncSession, tenant: Tenant
) -> tuple[Template | None, dict]:
    """적용된 템플릿(override) 우선, 없으면 업종 기본(테마형). RLS 는 호출 쪽에서."""
    # 적용된 템플릿(override)을 우선 사용하고, 없으면 업종 기본 템플릿으로 폴백
    override = (
        await db.execute(
            select(TenantTemplateOverride).where(
                TenantTemplateOverride.tenant_id == tenant.id
            )
        )
    ).scalar_one_or_none()

    template: Template | None = None
    css_overrides: dict = {}
    if override is not None:
        template = await db.get(Template, override.template_id)
        css_overrides = dict(override.css_overrides or {})
    if template is None:
        template = (
            await db.execute(
                select(Template)
                .where(
                    Template.template_type == tenant.template_type,
                    Template.is_active == True,  # noqa: E712
                    # 코드형 템플릿은 업종 기본값으로 고르지 않음 (직접 적용만)
                    Template.renderer == "theme",
                )
                .limit(1)
            )
        ).scalar_one_or_none()

    return template, css_overrides


async def _public_site_settings(
    db: AsyncSession,
    tenant_id: UUID,
    setting: SiteSetting | None,
    draft: bool = False,
) -> PublicSiteSettingsResponse | None:
    """공개 기본정보 + 메뉴 트리 (T-222 · T-223) + 떠 있는 요소 위치 (T-379)"""
    if setting is None:
        return None
    public = site_settings_service.public_view(setting)
    tree, hidden = await site_settings_service.public_menu(db, tenant_id, setting)
    return public.model_copy(
        update={
            "menu_tree": tree,
            "menu_hidden": hidden,
            "floating_layout": floating_service.site_layout(setting, draft),
            "saved_styles": saved_styles_service.site_styles(setting, draft),
        }
    )


def _public_tenant(tenant: Tenant, setting: SiteSetting | None) -> PublicTenantResponse:
    """사이트명을 정했으면 홈페이지 이름(헤더 · 제목 · 메타 기본값)으로 쓴다 (T-222)"""
    public = PublicTenantResponse.model_validate(tenant)
    if setting and setting.site_name:
        public = public.model_copy(update={"name": setting.site_name})
    return public


async def _draft_sections(db: AsyncSession) -> list[PublicSectionResponse]:
    """섹션 표 = 초안 (미리보기 · 편집기 캔버스용)."""
    result = await db.execute(
        select(Section)
        .where(Section.deleted_at.is_(None))
        .order_by(Section.display_order)
        .options(selectinload(Section.settings))
    )
    return [PublicSectionResponse.model_validate(s) for s in result.scalars().all()]


async def _published_sections(
    db: AsyncSession,
    tenant_id: uuid.UUID,
    *,
    only: str | None = None,
    hide: set[str] | None = None,
) -> list[PublicSectionResponse]:
    """공개 화면은 페이지마다 발행본만 (T-275, PM-06) — 발행 취소 페이지는 없다.

    잠긴 · 숨긴 페이지(hide)의 섹션은 빼고 (T-305 · T-365), only 면 그 페이지만.
    숨긴 블록(is_active=false)은 자리만 남기고 내용 · 연결을 비운다 (T-365) — 홈페이지는
    블록이 있는지로 예시를 그릴지 정하므로 블록 자체는 남겨야 한다.
    """
    layouts = await page_version.published_layouts(db, tenant_id)
    sections = [
        _without_hidden_content(PublicSectionResponse.model_validate(item))
        for key, layout in layouts.items()
        if (only is None or key == only) and key not in (hide or set())
        for item in layout
    ]
    return sorted(sections, key=lambda s: (s.display_order, str(s.id)))


def _without_hidden_content(section: PublicSectionResponse) -> PublicSectionResponse:
    if section.is_active:
        return section
    return section.model_copy(
        update={"settings": [], "data_source": None, "bound_keys": []}
    )


async def _build_site_data(
    db: AsyncSession,
    tenant: Tenant,
    *,
    preview_key: str | None = None,
    draft: bool = False,
) -> PublicSiteResponse:
    tid = tenant.id

    await set_rls_context(db, tid)

    # 잠긴 · 숨긴 페이지 섹션은 공개 데이터에 넣지 않는다 (T-305 · T-365)
    # — 미리보기(초안)는 관리자용
    locked = set() if draft else await page_service.hidden_keys(db, tid)
    sections = await (
        _draft_sections(db) if draft else _published_sections(db, tid, hide=locked)
    )
    # 데이터 연결한 위젯은 연결 결과로 (T-282, PM-05)
    sections = await data_binding.apply_to_sections(db, tenant, sections)

    seo_result = await db.execute(select(SeoSetting))
    seo = seo_result.scalar_one_or_none()

    sns_result = await db.execute(select(SnsChannelSetting))
    sns = sns_result.scalar_one_or_none()

    site_settings = (await db.execute(select(SiteSetting))).scalar_one_or_none()

    template, css_overrides = await _resolve_template(db, tenant)

    template_payload: PublicTemplateResponse | None = None
    if template is not None:
        template_payload = PublicTemplateResponse.model_validate(template)
        # CSS 커스터마이징을 템플릿 변수 위에 병합
        if css_overrides:
            template_payload.css_variables = {
                **template_payload.css_variables,
                **css_overrides,
            }

    flags = await member_features.flags_for(db, tenant)
    faq_boards = seo_service.faq_board_ids(seo)
    code = template is not None and template.renderer == "code"
    notice = await board_service.public_notice_board(db, tid) if code else None
    return PublicSiteResponse(
        tenant=_public_tenant(tenant, site_settings),
        sections=sections,
        seo_settings=PublicSeoResponse.model_validate(seo) if seo else None,
        sns_settings=PublicSnsResponse.model_validate(sns) if sns else None,
        site_settings=await _public_site_settings(db, tid, site_settings, draft),
        template=template_payload,
        member=PublicMemberFlags(
            enabled=flags.enabled,
            reservations=flags.reservations,
            social_login=flags.social_login,
        ),
        boards=[
            PublicBoardResponse(
                **board,
                faq_jsonld=board["board_type"] == seo_service.FAQ_TYPE
                and str(board["id"]) in faq_boards,
            )
            for board in await board_service.list_public_boards(
                db,
                tid,
                # 테마형은 공지 페이지가 없어 공지 게시판도 함께 (T-176)
                include_notice=not code,
            )
        ],
        notice_board=PublicBoardResponse(**notice) if notice else None,
        pages=[
            _public_page(p, draft)
            for p in await page_service.public_pages(db, tid, preview_key=preview_key)
        ],
        page_redirects=await page_service.public_redirects(db, tid),
        locales=[
            PublicLocale.model_validate(item)
            for item in await page_service.public_locale_links(db, tid)
        ],
        popups=[
            PublicPopupResponse.model_validate(p).model_copy(
                update={"layout": floating_service.popup_layout(p, draft)}
            )
            for p in await popup_service.public_popups(db, tid)
        ],
    )


@router.get("/domain/{host}", response_model=ApiResponse[PublicDomainResponse])
async def get_domain_slug(host: str, db: AsyncSession = Depends(get_db)):
    """접속한 도메인의 사업체 — 연결이 끝난 도메인만 (T-137)."""
    await set_super_admin_context(db)
    slug = await domain_service.active_slug_for_host(db, host)
    if not slug:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="NOT_FOUND")
    return ApiResponse.ok(PublicDomainResponse(slug=slug))


@router.get("/site/{tenant_slug}", response_model=ApiResponse[PublicSiteResponse])
async def get_site(
    tenant_slug: str,
    db: AsyncSession = Depends(get_db),
):
    redis = await get_redis()
    cache_key = _site_cache_key(tenant_slug)

    cached = await redis.get(cache_key)
    if cached:
        return ApiResponse.ok(json.loads(cached))

    await set_super_admin_context(db)
    tenant = await _get_tenant(db, tenant_slug)
    if not tenant:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="NOT_FOUND")
    if not tenant.is_active:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="NOT_FOUND")

    data = await _build_site_data(db, tenant)
    serialized = json.dumps(data.model_dump(mode="json"), default=str)
    await redis.setex(cache_key, _CACHE_TTL, serialized)

    return ApiResponse.ok(data)


@router.get(
    "/site/{tenant_slug}/draft/{token}",
    response_model=ApiResponse[PublicSiteResponse],
)
async def get_site_draft(
    tenant_slug: str,
    token: str,
    db: AsyncSession = Depends(get_db),
):
    """저장 전 미리보기 (T-206) — 보관한 설정을 덮은 사이트, 캐시 안 함."""
    draft = await section_draft.load_draft(token)
    if draft is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="NOT_FOUND")
    await set_super_admin_context(db)
    tenant = await _get_tenant(db, tenant_slug)
    if not tenant or not tenant.is_active or str(tenant.id) != draft["tenant_id"]:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="NOT_FOUND")
    # 미리보는 페이지는 숨김이어도 함께 (T-244) — 홈페이지가 숨김 표시를 무시하고 그린다
    # 미리보기 · 편집기 캔버스는 초안 (T-275)
    data = await _build_site_data(
        db, tenant, preview_key=draft.get("page_key"), draft=True
    )
    return ApiResponse.ok(section_draft.apply_draft(data, draft))


@router.get(
    "/site/{tenant_slug}/transition/{token}",
    response_model=ApiResponse[PublicSiteResponse],
)
async def get_site_transition(
    tenant_slug: str,
    token: str,
    db: AsyncSession = Depends(get_db),
):
    """템플릿 전환안 미리보기 (T-361) — 바꿔 그리고 되돌린 사이트, 캐시 안 함."""
    await set_super_admin_context(db)
    tenant = await _get_tenant(db, tenant_slug)
    if not tenant or not tenant.is_active:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="NOT_FOUND")
    site = await transition_plan.preview_site(
        db,
        tenant.id,
        token,
        lambda: _build_site_data(db, tenant, draft=True),
    )
    if site is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="NOT_FOUND")
    return ApiResponse.ok(site)


@router.get(
    "/site/{tenant_slug}/sections",
    response_model=ApiResponse[list[PublicSectionResponse]],
)
async def get_site_sections(
    tenant_slug: str,
    db: AsyncSession = Depends(get_db),
):
    await set_super_admin_context(db)
    tenant = await _get_tenant(db, tenant_slug)
    if not tenant or not tenant.is_active:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="NOT_FOUND")

    await set_rls_context(db, tenant.id)
    # 공개 화면과 같게 발행본 (T-275) · 연결 결과 (T-282) · 잠긴 · 숨긴 페이지 빼고
    sections = await _published_sections(
        db, tenant.id, hide=await page_service.hidden_keys(db, tenant.id)
    )
    return ApiResponse.ok(await data_binding.apply_to_sections(db, tenant, sections))


# ── 잠긴 페이지 (T-305, PM-02 접근 권한) ─────────────────────────────────


async def _open_public_page(db: AsyncSession, tenant_slug: str, page_key: str) -> Page:
    """홈페이지에 보이는 페이지 — 없거나 숨김이면 404. RLS 는 그 사업체로."""
    await set_super_admin_context(db)
    tenant = await _get_tenant(db, tenant_slug)
    if not tenant or not tenant.is_active:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="NOT_FOUND")
    await set_rls_context(db, tenant.id)
    for page in await page_service.public_pages(db, tenant.id):
        if page.page_key == page_key and page.is_public:
            return page
    raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="NOT_FOUND")


@router.post(
    "/site/{tenant_slug}/pages/unlock",
    response_model=ApiResponse[PageUnlockResponse],
)
@limiter.limit("10/minute")
async def unlock_page(
    request: Request,
    tenant_slug: str,
    body: PageUnlockRequest,
    db: AsyncSession = Depends(get_db),
):
    """비밀번호 페이지 열기 — 맞으면 2시간 열람 토큰 (헤더 X-Page-Access 로 보낸다)."""
    page = await _open_public_page(db, tenant_slug, body.page_key)
    token = page_access.unlock(page, body.password)
    return ApiResponse.ok(
        PageUnlockResponse(token=token, expires_in=page_access.TOKEN_HOURS * 3600)
    )


@router.get(
    "/site/{tenant_slug}/page-sections",
    response_model=ApiResponse[list[PublicSectionResponse]],
)
async def get_locked_page_sections(
    tenant_slug: str,
    response: Response,
    page_key: str = Query(..., max_length=200),
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer),
    page_token: str | None = Header(default=None, alias=page_access.TOKEN_HEADER),
    db: AsyncSession = Depends(get_db),
):
    """잠긴 페이지의 발행본 섹션 — 회원 · 열람 토큰을 확인, 캐시하지 않는다."""
    response.headers["Cache-Control"] = board_access.PRIVATE_CACHE
    page = await _open_public_page(db, tenant_slug, page_key)
    await page_access.ensure_can_view(db, page, credentials, page_token)
    tenant = await db.get(Tenant, page.tenant_id)
    assert tenant is not None  # _open_public_page 가 확인했다
    sections = await _published_sections(db, page.tenant_id, only=page.page_key)
    return ApiResponse.ok(await data_binding.apply_to_sections(db, tenant, sections))


class PublicTemplateRef(BaseModel):
    """미들웨어용 — 템플릿 코드 (기획서 11.11 #26) + 회원 기능 (T-115)."""

    code: str | None
    renderer: str
    # 회원 기능(SITE_MEMBER) — 꺼져 있으면 미들웨어가 /{slug}/member/* 를 404 로
    member_enabled: bool = False
    # 페이지 주소 이동 (T-242) — 미들웨어가 이전 주소를 301 로
    page_redirects: dict[str, str] = {}


@router.get(
    "/site/{tenant_slug}/template", response_model=ApiResponse[PublicTemplateRef]
)
async def get_site_template(
    tenant_slug: str,
    db: AsyncSession = Depends(get_db),
):
    """홈페이지 미들웨어가 템플릿별 라우트로 나눌 때 쓰는 가벼운 조회.

    사이트 캐시가 있으면 그 값을, 없으면 템플릿만 계산한다 (섹션은 읽지 않음).
    """
    redis = await get_redis()
    cached = await redis.get(_site_cache_key(tenant_slug))
    if cached:
        data = json.loads(cached)
        template = data.get("template") or {}
        return ApiResponse.ok(
            PublicTemplateRef(
                code=template.get("code"),
                renderer=template.get("renderer", "theme"),
                member_enabled=bool((data.get("member") or {}).get("enabled")),
                page_redirects=data.get("page_redirects") or {},
            )
        )

    await set_super_admin_context(db)
    tenant = await _get_tenant(db, tenant_slug)
    if not tenant or not tenant.is_active:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="NOT_FOUND")
    template, _ = await _resolve_template(db, tenant)
    flags = await member_features.flags_for(db, tenant)
    await set_rls_context(db, tenant.id)
    return ApiResponse.ok(
        PublicTemplateRef(
            page_redirects=await page_service.public_redirects(db, tenant.id),
            member_enabled=flags.enabled,
            code=template.code if template else None,
            renderer=template.renderer if template else "theme",
        )
    )


@router.get(
    "/site/{tenant_slug}/policies/{kind}",
    response_model=ApiResponse[PolicyDocument],
)
async def get_site_policy(
    tenant_slug: str,
    kind: PolicyKind,
    db: AsyncSession = Depends(get_db),
):
    """이용약관 · 개인정보처리방침 (T-200) — 회원가입 · 문의의 [보기], 푸터 링크."""
    await set_super_admin_context(db)
    tenant = await _get_tenant(db, tenant_slug)
    if not tenant or not tenant.is_active:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="NOT_FOUND")
    await set_rls_context(db, tenant.id)
    return ApiResponse.ok(await policy_service.get_policy(db, tenant, kind))


@router.get(
    "/site/{tenant_slug}/policies/{kind}/versions/{version}",
    response_model=ApiResponse[PolicyVersionDocument],
)
async def get_site_policy_version(
    tenant_slug: str,
    kind: PolicyKind,
    version: int,
    db: AsyncSession = Depends(get_db),
):
    """이전 버전 본문 (T-224) — 공개 · 보관본만, 초안 · 예약은 404."""
    await set_super_admin_context(db)
    tenant = await _get_tenant(db, tenant_slug)
    if not tenant or not tenant.is_active:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="NOT_FOUND")
    await set_rls_context(db, tenant.id)
    doc = await policy_service.get_version(db, tenant, kind, version, public=True)
    if doc is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="NOT_FOUND")
    return ApiResponse.ok(doc)


@router.get(
    "/site/{tenant_slug}/availability",
    response_model=ApiResponse[PublicSiteAvailability],
)
async def get_site_availability(tenant_slug: str, db: AsyncSession = Depends(get_db)):
    """사이트가 열려 있는지 (T-201) — 구독이 끝나 닫힌 사이트는 PAUSED.

    없는 주소 · 해지 뒤 삭제된 사업체는 404 (다른 사이트와 구분하지 않는다).
    """
    await set_super_admin_context(db)
    tenant = await _get_tenant(db, tenant_slug)
    if not tenant or tenant.data_purged_at is not None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="NOT_FOUND")
    setting = (
        await db.execute(select(SiteSetting).where(SiteSetting.tenant_id == tenant.id))
    ).scalar_one_or_none()
    return ApiResponse.ok(
        PublicSiteAvailability(
            status="ACTIVE" if tenant.is_active else "PAUSED",
            name=(setting and setting.site_name) or tenant.name,
            phone=site_settings_service.public_view(setting).phone if setting else None,
        )
    )
