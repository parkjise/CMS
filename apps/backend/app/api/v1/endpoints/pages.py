"""페이지 관리 API (T-237, 페이지 관리 기획서 PART C 2번).

목록은 스위치와 상관없이 볼 수 있다(기본 페이지만 있어도). 그 밖은 CUSTOM_PAGES 가
켜진 사업체만. 보기 전용 계정의 쓰기는 라우터 공통 의존성이 막는다.
"""

from uuid import UUID

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import (
    get_current_user,
    get_db_with_rls,
    get_tenant_id,
    require_feature,
)
from app.models.user import User
from app.schemas.common import ApiResponse
from app.schemas.page import (
    PageCheckIssue,
    PageCheckResponse,
    PageCreate,
    PageDiffResponse,
    PageDraftResponse,
    PageDuplicate,
    PageKeyCheckResponse,
    PageListResponse,
    PageOrderUpdate,
    PagePublicationItem,
    PagePublishRequest,
    PagePublishResponse,
    PageRecipe,
    PageResponse,
    PageRollbackRequest,
    PageRollbackResponse,
    PageStructureUpdate,
    PageUnpublishRequest,
    PageUpdate,
    PageUsageResponse,
    PageVersionsResponse,
)
from app.schemas.page_motion import PageMotionUpdate, PageMotionView
from app.schemas.section import SectionPreviewResponse
from app.schemas.site_locale import PageTranslation, PageTranslationCreate
from app.services import page as page_service
from app.services import page_motion, section_draft, site_locale
from app.services import team as team_service

router = APIRouter(prefix="/pages", tags=["pages"])

_feature = [Depends(require_feature(page_service.FEATURE_KEY))]


@router.get("", response_model=ApiResponse[PageListResponse])
async def list_pages(
    db: AsyncSession = Depends(get_db_with_rls),
    tenant_id: UUID = Depends(get_tenant_id),
):
    """기본 + 직접 만든 페이지, 휴지통, 요금제 한도, 스위치."""
    return ApiResponse.ok(
        PageListResponse.model_validate(await page_service.list_pages(db, tenant_id))
    )


@router.get(
    "/check-key",
    response_model=ApiResponse[PageKeyCheckResponse],
    dependencies=_feature,
)
async def check_key(
    key: str = Query(..., max_length=100),
    parent_key: str | None = Query(default=None, max_length=200),
    exclude: UUID | None = None,
    db: AsyncSession = Depends(get_db_with_rls),
    tenant_id: UUID = Depends(get_tenant_id),
):
    """주소 미리 확인 — key 는 slug, parent_key 아래 전체 경로 (T-267)."""
    available, reason = await page_service.check_key(
        db, tenant_id, key, parent_key, exclude
    )
    return ApiResponse.ok(PageKeyCheckResponse(available=available, reason=reason))


@router.get(
    "/recipes",
    response_model=ApiResponse[list[PageRecipe]],
    dependencies=_feature,
)
async def page_recipes(
    db: AsyncSession = Depends(get_db_with_rls),
    tenant_id: UUID = Depends(get_tenant_id),
):
    """페이지 추가의 '추천 구성' — 지금 템플릿 기준 (T-247)."""
    recipes = await page_service.recipe_options(db, tenant_id)
    return ApiResponse.ok([PageRecipe.model_validate(r) for r in recipes])


@router.post(
    "",
    response_model=ApiResponse[PageResponse],
    status_code=status.HTTP_201_CREATED,
    dependencies=_feature,
)
async def create_page(
    body: PageCreate,
    db: AsyncSession = Depends(get_db_with_rls),
    tenant_id: UUID = Depends(get_tenant_id),
    user: User = Depends(get_current_user),
):
    """페이지 추가(빈 · 추천 구성) — 한도 초과 422, 주소 충돌 409."""
    page = await page_service.create_page(db, tenant_id, body, user.id)
    return ApiResponse.ok(PageResponse.model_validate(page))


@router.patch("/order", response_model=ApiResponse[None], dependencies=_feature)
async def reorder_pages(
    body: PageOrderUpdate,
    db: AsyncSession = Depends(get_db_with_rls),
    tenant_id: UUID = Depends(get_tenant_id),
):
    await page_service.reorder_pages(db, tenant_id, body.ids)
    return ApiResponse.ok(None)


@router.patch(
    "/{page_id}", response_model=ApiResponse[PageResponse], dependencies=_feature
)
async def update_page(
    page_id: UUID,
    body: PageUpdate,
    db: AsyncSession = Depends(get_db_with_rls),
    tenant_id: UUID = Depends(get_tenant_id),
    user: User = Depends(get_current_user),
):
    """이름 · 주소 · 상위 · 메뉴 · 공개 · 접근 권한 · SEO — 주소를 바꾸면 이동 기록."""
    page = await page_service.update_page(
        db, tenant_id, page_id, body, user.id, actor=user
    )
    return ApiResponse.ok(PageResponse.model_validate(page))


@router.post(
    "/{page_id}/duplicate",
    response_model=ApiResponse[PageResponse],
    status_code=status.HTTP_201_CREATED,
    dependencies=_feature,
)
async def duplicate_page(
    page_id: UUID,
    body: PageDuplicate,
    db: AsyncSession = Depends(get_db_with_rls),
    tenant_id: UUID = Depends(get_tenant_id),
    user: User = Depends(get_current_user),
):
    """섹션까지 복사한 숨김 페이지."""
    page = await page_service.duplicate_page(db, tenant_id, page_id, body, user.id)
    return ApiResponse.ok(PageResponse.model_validate(page))


@router.get(
    "/{page_id}/translations", response_model=ApiResponse[list[PageTranslation]]
)
async def list_translations(
    page_id: UUID,
    db: AsyncSession = Depends(get_db_with_rls),
    tenant_id: UUID = Depends(get_tenant_id),
    user: User = Depends(get_current_user),
):
    """같은 페이지의 언어 버전 (T-284, CM-08) — 원문 먼저."""
    rows = await site_locale.translations(db, tenant_id, page_id)
    return ApiResponse.ok([PageTranslation.model_validate(r) for r in rows])


@router.post(
    "/{page_id}/translations",
    response_model=ApiResponse[PageResponse],
    status_code=status.HTTP_201_CREATED,
)
async def create_translation(
    page_id: UUID,
    body: PageTranslationCreate,
    db: AsyncSession = Depends(get_db_with_rls),
    tenant_id: UUID = Depends(get_tenant_id),
    user: User = Depends(get_current_user),
):
    """원문 페이지의 언어 버전 — 섹션을 복사한 숨김 페이지 /{lang}/{원문 주소}.

    스위치 꺼짐 403, 켜지 않은 언어 · 원문이 아님 400, 이미 있음 · 상위 먼저 409.
    """
    page = await site_locale.create_translation(
        db, tenant_id, page_id, body.locale, user.id
    )
    return ApiResponse.ok(PageResponse.model_validate(page))


@router.get(
    "/{page_id}/usage",
    response_model=ApiResponse[PageUsageResponse],
    dependencies=_feature,
)
async def page_usage(
    page_id: UUID,
    db: AsyncSession = Depends(get_db_with_rls),
    tenant_id: UUID = Depends(get_tenant_id),
):
    """이 페이지를 가리키는 메뉴 · 섹션 링크 (T-242) — 지우기 · 주소 변경 전 안내."""
    found = await page_service.usage(db, tenant_id, page_id)
    return ApiResponse.ok(PageUsageResponse.model_validate(found))


@router.post("/publish", response_model=ApiResponse[PagePublishResponse])
async def publish_pages(
    body: PagePublishRequest,
    db: AsyncSession = Depends(get_db_with_rls),
    tenant_id: UUID = Depends(get_tenant_id),
    user: User = Depends(get_current_user),
):
    """발행 (T-275, PM-06) — 그 페이지 초안을 공개 화면으로. 바뀐 것 없으면 빈 목록.

    승인 흐름(T-286)이면 발행자 · 관리자만 (403 PUBLISH_FORBIDDEN).
    """
    await team_service.ensure_can_publish(db, user)
    done = await page_service.publish(
        db, tenant_id, body.page_keys, user.id, body.memo, body.section_ids
    )
    return ApiResponse.ok(PagePublishResponse(published=done))


@router.post("/{page_id}/unpublish", response_model=ApiResponse[None])
async def unpublish_page(
    page_id: UUID,
    body: PageUnpublishRequest,
    db: AsyncSession = Depends(get_db_with_rls),
    tenant_id: UUID = Depends(get_tenant_id),
    user: User = Depends(get_current_user),
):
    """발행 취소 (T-275) — previous: 이전 발행본으로, hide: 비공개. 없으면 409."""
    await team_service.ensure_can_publish(db, user)
    await page_service.unpublish(
        db,
        tenant_id,
        page_id,
        to_previous=body.mode == "previous",
        user_id=user.id,
        memo=body.memo,
    )
    return ApiResponse.ok(None)


@router.get(
    "/{page_id}/publications", response_model=ApiResponse[list[PagePublicationItem]]
)
async def page_publications(
    page_id: UUID,
    db: AsyncSession = Depends(get_db_with_rls),
    tenant_id: UUID = Depends(get_tenant_id),
):
    """발행 이력 (T-275) — 최근 50개."""
    rows = await page_service.publications(db, tenant_id, page_id)
    return ApiResponse.ok([PagePublicationItem.model_validate(r) for r in rows])


@router.get("/{page_id}/versions", response_model=ApiResponse[PageVersionsResponse])
async def page_versions(
    page_id: UUID,
    db: AsyncSession = Depends(get_db_with_rls),
    tenant_id: UUID = Depends(get_tenant_id),
):
    """버전 목록 (T-276, PM-06) — 최근 것부터, 공개 중 · 초안과 같은 버전 표시."""
    found = await page_service.versions(db, tenant_id, page_id)
    return ApiResponse.ok(PageVersionsResponse.model_validate(found))


@router.get(
    "/{page_id}/versions/{base}/diff/{target}",
    response_model=ApiResponse[PageDiffResponse],
)
async def page_diff(
    page_id: UUID,
    base: str,
    target: str,
    db: AsyncSession = Depends(get_db_with_rls),
    tenant_id: UUID = Depends(get_tenant_id),
):
    """버전 비교 (T-276) — 섹션 · 칸 단위. 번호 대신 'draft' = 지금 초안."""
    found = await page_service.diff(db, tenant_id, page_id, base, target)
    return ApiResponse.ok(PageDiffResponse.model_validate(found))


@router.post("/{page_id}/publish-check", response_model=ApiResponse[PageCheckResponse])
async def publish_check(
    page_id: UUID,
    db: AsyncSession = Depends(get_db_with_rls),
    tenant_id: UUID = Depends(get_tenant_id),
):
    """발행 전 검사 (T-276) — 오류는 발행을 막고, 경고는 알리기만 한다."""
    issues = [
        PageCheckIssue.model_validate(i)
        for i in await page_service.publish_check(db, tenant_id, page_id)
    ]
    return ApiResponse.ok(
        PageCheckResponse(
            errors=[i for i in issues if i.level == "error"],
            warnings=[i for i in issues if i.level == "warning"],
        )
    )


@router.post("/{page_id}/rollback", response_model=ApiResponse[PageRollbackResponse])
async def rollback_page(
    page_id: UUID,
    body: PageRollbackRequest,
    db: AsyncSession = Depends(get_db_with_rls),
    tenant_id: UUID = Depends(get_tenant_id),
    user: User = Depends(get_current_user),
):
    """롤백 (T-276) — 그 버전을 초안으로(지금 초안은 보관), 기본은 이어서 발행."""
    if body.publish:
        await team_service.ensure_can_publish(db, user)
    result = await page_service.rollback(
        db,
        tenant_id,
        page_id,
        body.version,
        publish_now=body.publish,
        user_id=user.id,
        memo=body.memo,
    )
    return ApiResponse.ok(PageRollbackResponse.model_validate(result))


@router.get("/{page_id}/draft", response_model=ApiResponse[PageDraftResponse])
async def page_draft(
    page_id: UUID,
    db: AsyncSession = Depends(get_db_with_rls),
    tenant_id: UUID = Depends(get_tenant_id),
):
    """디자인 편집기 초안 (T-269, PM-03) — 페이지 · 섹션 · 위젯 칸 · 디자인 · 연결.

    미리보기처럼 스위치와 상관없이 기본 페이지도 연다.
    """
    draft = await page_service.get_draft(db, tenant_id, page_id)
    return ApiResponse.ok(PageDraftResponse.model_validate(draft))


@router.get("/{page_id}/motion", response_model=ApiResponse[PageMotionView])
async def page_motion_view(
    page_id: UUID,
    db: AsyncSession = Depends(get_db_with_rls),
    tenant_id: UUID = Depends(get_tenant_id),
):
    """페이지 전체 움직임 (T-415) — 초안 우선 값 · 공개본 · 초안 있음."""
    page = await page_service.get_row(db, tenant_id, page_id)
    return ApiResponse.ok(page_motion.view(page))


@router.put("/{page_id}/motion", response_model=ApiResponse[PageMotionView])
async def save_page_motion(
    page_id: UUID,
    body: PageMotionUpdate,
    db: AsyncSession = Depends(get_db_with_rls),
    tenant_id: UUID = Depends(get_tenant_id),
    user: User = Depends(get_current_user),
):
    """고친 값을 초안으로 — 그 페이지 [발행] 전까지 홈페이지는 그대로."""
    page = await page_service.get_row(db, tenant_id, page_id)
    return ApiResponse.ok(await page_motion.save_draft(db, page, body, user.id))


@router.delete("/{page_id}/motion/draft", response_model=ApiResponse[PageMotionView])
async def discard_page_motion(
    page_id: UUID,
    db: AsyncSession = Depends(get_db_with_rls),
    tenant_id: UUID = Depends(get_tenant_id),
):
    """고친 움직임 버리기 — 공개본으로."""
    page = await page_service.get_row(db, tenant_id, page_id)
    return ApiResponse.ok(await page_motion.discard_draft(db, page))


@router.put(
    "/{page_id}/structure",
    response_model=ApiResponse[PageDraftResponse],
    dependencies=[Depends(require_feature("DRAG_SECTION_ORDER"))],
)
async def save_structure(
    page_id: UUID,
    body: PageStructureUpdate,
    db: AsyncSession = Depends(get_db_with_rls),
    tenant_id: UUID = Depends(get_tenant_id),
    user: User = Depends(get_current_user),
):
    """편집기 트리 순서 · 계층 저장 (T-270, PM-03) — 섹션 순서 끌기와 같은 스위치."""
    await page_service.save_structure(
        db,
        tenant_id,
        page_id,
        [(item.id, item.parent_section_id) for item in body.items],
        user.id,
    )
    draft = await page_service.get_draft(db, tenant_id, page_id)
    return ApiResponse.ok(PageDraftResponse.model_validate(draft))


@router.post("/{page_id}/preview", response_model=ApiResponse[SectionPreviewResponse])
async def preview_page(
    page_id: UUID,
    db: AsyncSession = Depends(get_db_with_rls),
    tenant_id: UUID = Depends(get_tenant_id),
):
    """페이지 미리보기 (T-244, PM-06) — 숨김 페이지도 10분 동안 관리자만 보는 주소로.

    스위치와 상관없이 기본 페이지도 미리볼 수 있다. 직접 만든 페이지는 스위치가 꺼지면
    홈페이지가 그리지 않는다.
    """
    page_key = await page_service.preview_key(db, tenant_id, page_id)
    token = await section_draft.create_page_preview(tenant_id, page_key)
    return ApiResponse.ok(
        SectionPreviewResponse(
            token=token,
            page_key=page_key,
            expires_in=section_draft.DRAFT_TTL_SECONDS,
        )
    )


@router.delete("/{page_id}", response_model=ApiResponse[None], dependencies=_feature)
async def delete_page(
    page_id: UUID,
    db: AsyncSession = Depends(get_db_with_rls),
    tenant_id: UUID = Depends(get_tenant_id),
    user: User = Depends(get_current_user),
):
    """휴지통으로 — 홈 · 템플릿 기본 페이지는 403."""
    await page_service.delete_page(db, tenant_id, page_id, user.id)
    return ApiResponse.ok(None)


@router.post(
    "/{page_id}/restore",
    response_model=ApiResponse[PageResponse],
    dependencies=_feature,
)
async def restore_page(
    page_id: UUID,
    db: AsyncSession = Depends(get_db_with_rls),
    tenant_id: UUID = Depends(get_tenant_id),
    user: User = Depends(get_current_user),
):
    page = await page_service.restore_page(db, tenant_id, page_id, user.id)
    return ApiResponse.ok(PageResponse.model_validate(page))
