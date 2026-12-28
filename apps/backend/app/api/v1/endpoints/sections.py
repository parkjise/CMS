import json
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import (
    get_current_user,
    get_db_with_rls,
    get_tenant_id,
    require_feature,
)
from app.core.redis import get_redis
from app.models.section import Section
from app.models.tenant import Tenant
from app.models.user import User
from app.schemas.common import ApiResponse
from app.schemas.data_binding import (
    BoundItemView,
    DataSourcePreviewResponse,
    DataSourceUpdate,
    DataSourceView,
)
from app.schemas.section import (
    PlacedCreate,
    ReviewConfirm,
    SectionCreate,
    SectionLimitsResponse,
    SectionOrderUpdate,
    SectionPreviewRequest,
    SectionPreviewResponse,
    SectionResetRequest,
    SectionResponse,
    SectionSettingUpdate,
    SectionUpdate,
)
from app.schemas.section_style import (
    SectionLookUpdate,
    SectionStyleUpdate,
    TemplateLooksResponse,
)
from app.services import (
    content_block,
    content_starter,
    data_binding,
    section_draft,
    section_look,
    section_manage,
    site_cache,
)
from app.services import feature as feature_service
from app.services import section as section_service

MSG_PLACE_PC_REQUIRED = "얹을 자리(PC)가 필요해요."

router = APIRouter(prefix="/sections", tags=["sections"])

_CACHE_TTL = 300  # 5분


def _cache_key(tenant_id: UUID) -> str:
    return site_cache.sections_key(tenant_id)


def _response(section: Section | None) -> SectionResponse:
    """섹션 응답 — 데이터 연결 결과로 채우는 칸(bound_keys)을 함께 (T-310 폼 잠금)"""
    if section is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="NOT_FOUND")
    return SectionResponse.model_validate(section).model_copy(
        update={"bound_keys": data_binding.section_bound_keys(section)}
    )


@router.get("", response_model=ApiResponse[list[SectionResponse]])
async def list_sections(
    db: AsyncSession = Depends(get_db_with_rls),
    current_user: User = Depends(get_current_user),
    tenant_id: UUID = Depends(get_tenant_id),
):
    redis = await get_redis()
    cached = await redis.get(_cache_key(tenant_id))
    if cached:
        return ApiResponse.ok(json.loads(cached))

    sections = await section_service.get_sections(db, tenant_id)
    response_data = [_response(s) for s in sections]
    serialized = json.dumps(
        [r.model_dump(mode="json") for r in response_data], default=str
    )
    await redis.setex(_cache_key(tenant_id), _CACHE_TTL, serialized)

    return ApiResponse.ok(response_data)


@router.get("/limits", response_model=ApiResponse[SectionLimitsResponse])
async def get_section_limits(
    page_key: str = Query("home", max_length=200),
    db: AsyncSession = Depends(get_db_with_rls),
    current_user: User = Depends(get_current_user),
    tenant_id: UUID = Depends(get_tenant_id),
):
    """요금제 섹션 수 한도 · 추가할 수 있는 종류 (T-037-A) — 페이지마다 (T-241)"""
    try:
        limits = await section_manage.get_limits(db, tenant_id, page_key)
    except section_manage.PageNotFoundError:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="NOT_FOUND")
    return ApiResponse.ok(SectionLimitsResponse.model_validate(limits.__dict__))


@router.get("/looks", response_model=ApiResponse[TemplateLooksResponse])
async def get_template_looks(
    db: AsyncSession = Depends(get_db_with_rls),
    current_user: User = Depends(get_current_user),
    tenant_id: UUID = Depends(get_tenant_id),
):
    """지금 템플릿의 블록 · 헤더 · 푸터 모양 목록 (T-388 스튜디오 [디자인 교체])"""
    looks = await section_look.available_looks(db, tenant_id)
    return ApiResponse.ok(TemplateLooksResponse.model_validate(looks))


@router.post(
    "",
    response_model=ApiResponse[SectionResponse],
    status_code=status.HTTP_201_CREATED,
)
async def create_section(
    body: SectionCreate,
    db: AsyncSession = Depends(get_db_with_rls),
    current_user: User = Depends(get_current_user),
    tenant_id: UUID = Depends(get_tenant_id),
):
    """섹션 추가 — 한도 초과 422 PLAN_LIMIT_EXCEEDED (기획서 AD-02, T-037-A)"""
    if body.section_type == "GALLERY" and not await feature_service.is_enabled(
        db, tenant_id, "GALLERY_SECTION"
    ):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="이 기능은 현재 비활성화되어 있습니다.",
        )
    try:
        section_id = await section_manage.add_section(
            db, tenant_id, body.section_type, body.label, body.page_key, body.variant
        )
    except section_manage.PageNotFoundError:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="NOT_FOUND")
    except section_manage.SectionLimitError as e:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(e)
        )
    except section_manage.SectionTypeError as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))
    section = await section_service.get_section_by_id(db, section_id, tenant_id)
    return ApiResponse.ok(_response(section))


@router.post("/reset", response_model=ApiResponse[list[SectionResponse]])
async def reset_page_sections(
    body: SectionResetRequest,
    db: AsyncSession = Depends(get_db_with_rls),
    current_user: User = Depends(get_current_user),
    tenant_id: UUID = Depends(get_tenant_id),
):
    """[기본 구성으로 되돌리기] — 코드형 기본 페이지 (T-307, 기획서 11.12)"""
    try:
        await section_manage.reset_page_sections(db, tenant_id, body.page_key)
    except section_manage.PageNotFoundError:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="NOT_FOUND")
    except section_manage.SectionLimitError as e:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(e)
        )
    except section_manage.SectionTypeError as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))
    sections = await section_service.get_sections(db, tenant_id)
    return ApiResponse.ok(
        [_response(s) for s in sections if s.page_key == body.page_key]
    )


@router.delete("/{section_id}", response_model=ApiResponse[None])
async def delete_section(
    section_id: UUID,
    db: AsyncSession = Depends(get_db_with_rls),
    current_user: User = Depends(get_current_user),
    tenant_id: UUID = Depends(get_tenant_id),
):
    """섹션 삭제 (소프트 삭제) — BASIC · 코드형 템플릿은 422 (T-037-A)"""
    try:
        deleted = await section_manage.delete_section(db, tenant_id, section_id)
    except section_manage.SectionLimitError as e:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(e)
        )
    if not deleted:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="NOT_FOUND")
    return ApiResponse.ok(None)


@router.post(
    "/{section_id}/duplicate",
    response_model=ApiResponse[SectionResponse],
    status_code=status.HTTP_201_CREATED,
)
async def duplicate_section(
    section_id: UUID,
    db: AsyncSession = Depends(get_db_with_rls),
    current_user: User = Depends(get_current_user),
    tenant_id: UUID = Depends(get_tenant_id),
):
    """섹션 복제 (T-270, PM-03) — 원본 바로 아래. 한도 422 · 못 넣는 종류 400."""
    try:
        copy_id = await section_manage.duplicate_section(db, tenant_id, section_id)
    except section_manage.SectionLimitError as e:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(e)
        )
    except section_manage.SectionTypeError as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))
    if copy_id is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="NOT_FOUND")
    section = await section_service.get_section_by_id(db, copy_id, tenant_id)
    return ApiResponse.ok(_response(section))


@router.post(
    "/{section_id}/placed",
    response_model=ApiResponse[SectionResponse],
    status_code=status.HTTP_201_CREATED,
)
async def add_placed(
    section_id: UUID,
    body: PlacedCreate,
    db: AsyncSession = Depends(get_db_with_rls),
    current_user: User = Depends(get_current_user),
    tenant_id: UUID = Depends(get_tenant_id),
):
    """섹션 위에 요소 얹기 (T-384b) — 한도 422 · 못 얹는 배치 400 · 섹션 없음 404."""
    if body.place.pc is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail=MSG_PLACE_PC_REQUIRED
        )
    try:
        child_id = await section_manage.add_placed(
            db,
            tenant_id,
            section_id,
            body.layout,
            body.place.model_dump(exclude_none=True),
        )
    except section_manage.PlacedParentError:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="NOT_FOUND")
    except section_manage.SectionLimitError as e:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(e)
        )
    except section_manage.SectionTypeError as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))
    section = await section_service.get_section_by_id(db, child_id, tenant_id)
    return ApiResponse.ok(_response(section))


@router.post(
    "/{section_id}/review/confirm", response_model=ApiResponse[SectionResponse]
)
async def confirm_section_review(
    section_id: UUID,
    body: ReviewConfirm,
    db: AsyncSession = Depends(get_db_with_rls),
    current_user: User = Depends(get_current_user),
    tenant_id: UUID = Depends(get_tenant_id),
):
    """[확인했어요] (T-396) — 초안의 확인 필요 표시만 푼다 (홈페이지는 그대로)."""
    section = await section_service.confirm_review(
        db, section_id, tenant_id, body.field_key
    )
    if section is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="NOT_FOUND")
    return ApiResponse.ok(_response(section))


@router.put("/{section_id}/style", response_model=ApiResponse[SectionResponse])
async def update_section_style(
    section_id: UUID,
    body: SectionStyleUpdate,
    db: AsyncSession = Depends(get_db_with_rls),
    current_user: User = Depends(get_current_user),
    tenant_id: UUID = Depends(get_tenant_id),
):
    """섹션 디자인 저장 (T-272, PM-04) — PC 기본 + 기기별 덮어쓰기. 형식 오류 400."""
    section = await section_service.update_style(
        db, section_id, tenant_id, body.style.stored()
    )
    if section is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="NOT_FOUND")
    response = _response(section)
    await site_cache.purge_site(db, tenant_id)
    return ApiResponse.ok(response)


@router.put("/{section_id}/look", response_model=ApiResponse[SectionResponse])
async def update_section_look(
    section_id: UUID,
    body: SectionLookUpdate,
    db: AsyncSession = Depends(get_db_with_rls),
    current_user: User = Depends(get_current_user),
    tenant_id: UUID = Depends(get_tenant_id),
):
    """블록 모양 바꾸기 (T-387, 스튜디오 기획 13장) — 같은 템플릿의 모양만.

    옮긴 글 거리는 지우고, 새 모양의 빈 사진 칸에는 템플릿 예시 사진을 넣는다.
    """
    try:
        section = await section_look.change_look(db, tenant_id, section_id, body.look)
    except section_look.LookError as e:
        raise HTTPException(status_code=e.status, detail=e.message) from e
    response = _response(section)
    await site_cache.purge_site(db, tenant_id)
    return ApiResponse.ok(response)


@router.get("/{section_id}/data-source", response_model=ApiResponse[DataSourceView])
async def get_data_source(
    section_id: UUID,
    db: AsyncSession = Depends(get_db_with_rls),
    current_user: User = Depends(get_current_user),
    tenant_id: UUID = Depends(get_tenant_id),
):
    """[데이터 연결] 탭 (T-282, PM-05) — 위젯 자리 · 고를 수 있는 데이터 · 지금 연결."""
    section = await data_binding.get_section(db, tenant_id, section_id)
    return ApiResponse.ok(
        DataSourceView.model_validate(await data_binding.view(db, tenant_id, section))
    )


@router.put("/{section_id}/data-source", response_model=ApiResponse[DataSourceView])
async def update_data_source(
    section_id: UUID,
    body: DataSourceUpdate,
    db: AsyncSession = Depends(get_db_with_rls),
    current_user: User = Depends(get_current_user),
    tenant_id: UUID = Depends(get_tenant_id),
):
    """직접 입력 / 콘텐츠 연결 · 필터 · 정렬 · 개수 · 필드 매핑 저장 — 검사 400.

    초안에 저장한다 — 홈페이지는 발행하면 바뀐다(디자인 탭과 같게).
    """
    section = await data_binding.get_section(db, tenant_id, section_id)
    await data_binding.save(db, tenant_id, section, body.data_source)
    await site_cache.purge_site(db, tenant_id)
    return ApiResponse.ok(
        DataSourceView.model_validate(await data_binding.view(db, tenant_id, section))
    )


@router.post(
    "/{section_id}/data-source/from-section",
    response_model=ApiResponse[DataSourceView],
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_feature("CONTENT_MANAGE"))],
)
async def create_content_from_section(
    section_id: UUID,
    db: AsyncSession = Depends(get_db_with_rls),
    current_user: User = Depends(get_current_user),
    tenant_id: UUID = Depends(get_tenant_id),
):
    """[지금 내용으로 콘텐츠 만들고 연결] (T-367) — 대표 인사말처럼 한 번 나오는 블록.

    지금 블록 값으로 시작용 유형 콘텐츠를 하나 만들고(공개) 이 블록을 연결한다.
    한 항목 블록이 아니면 400, 이미 연결돼 있으면 409, 유형 한도 422.
    """
    await content_starter.create_from_section(db, current_user, tenant_id, section_id)
    section = await data_binding.get_section(db, tenant_id, section_id)
    await site_cache.purge_site(db, tenant_id)
    return ApiResponse.ok(
        DataSourceView.model_validate(await data_binding.view(db, tenant_id, section))
    )


@router.get(
    "/{section_id}/data-source/items/{index}",
    response_model=ApiResponse[BoundItemView],
)
async def get_bound_item(
    section_id: UUID,
    index: int,
    db: AsyncSession = Depends(get_db_with_rls),
    current_user: User = Depends(get_current_user),
    tenant_id: UUID = Depends(get_tenant_id),
):
    """연결된 블록의 index 번째 항목이 어느 콘텐츠 · 글인지 (T-378d) — 스튜디오 [내용].

    연결이 아니거나 항목을 묶어 그리는 블록이면 400, 그 항목이 없으면 404.
    """
    section = await data_binding.get_section(db, tenant_id, section_id)
    view = await data_binding.bound_item(db, tenant_id, section, index)
    return ApiResponse.ok(BoundItemView.model_validate(view))


@router.post(
    "/{section_id}/data-source/preview",
    response_model=ApiResponse[DataSourcePreviewResponse],
)
async def preview_data_source(
    section_id: UUID,
    body: DataSourceUpdate,
    db: AsyncSession = Depends(get_db_with_rls),
    current_user: User = Depends(get_current_user),
    tenant_id: UUID = Depends(get_tenant_id),
):
    """[데이터 미리보기] — 저장하지 않은 설정으로 실제 결과 앞 3개."""
    section = await data_binding.get_section(db, tenant_id, section_id)
    tenant = await db.get(Tenant, tenant_id)
    if tenant is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="NOT_FOUND")
    result = await data_binding.preview(db, tenant, section, body.data_source)
    return ApiResponse.ok(DataSourcePreviewResponse.model_validate(result))


@router.post(
    "/{section_id}/data-source/detach", response_model=ApiResponse[DataSourceView]
)
async def detach_data_source(
    section_id: UUID,
    db: AsyncSession = Depends(get_db_with_rls),
    current_user: User = Depends(get_current_user),
    tenant_id: UUID = Depends(get_tenant_id),
):
    """연결 해제하고 이 위젯만 고치기 (T-283, PM-05) — 지금 연결 결과를 위젯 칸 값으로
    복사(로컬 복사)하고 직접 입력으로. 연결 설정은 남긴다. 위젯 칸 검사에 걸리면 400."""
    section = await data_binding.get_section(db, tenant_id, section_id)
    tenant = await db.get(Tenant, tenant_id)
    if tenant is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="NOT_FOUND")
    values = await data_binding.local_copy(db, tenant, section)
    try:
        await section_service.update_section_settings(
            db,
            section_id,
            tenant_id,
            SectionUpdate(settings=[SectionSettingUpdate(**v) for v in values]),
        )
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))
    section = await data_binding.get_section(db, tenant_id, section_id)
    await data_binding.to_manual(db, section)
    await content_block.sync_from_section(db, tenant_id, section_id, current_user.id)
    await site_cache.purge_site(db, tenant_id)
    return ApiResponse.ok(
        DataSourceView.model_validate(await data_binding.view(db, tenant_id, section))
    )


@router.get("/{section_id}", response_model=ApiResponse[SectionResponse])
async def get_section(
    section_id: UUID,
    db: AsyncSession = Depends(get_db_with_rls),
    current_user: User = Depends(get_current_user),
    tenant_id: UUID = Depends(get_tenant_id),
):
    section = await section_service.get_section_by_id(db, section_id, tenant_id)
    if not section:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="NOT_FOUND")
    return ApiResponse.ok(_response(section))


@router.patch(
    "/order",
    response_model=ApiResponse[None],
    dependencies=[Depends(require_feature("DRAG_SECTION_ORDER"))],
)
async def reorder_sections(
    body: SectionOrderUpdate,
    db: AsyncSession = Depends(get_db_with_rls),
    current_user: User = Depends(get_current_user),
    tenant_id: UUID = Depends(get_tenant_id),
):
    await section_service.update_sections_order(db, body.sections, tenant_id)
    # 관리자 목록 + 공개 사이트 + 홈페이지 캐시 (T-066-A)
    # — 전에는 목록만 비워 홈페이지에 최대 10분 늦게 반영
    await site_cache.purge_site(db, tenant_id)
    return ApiResponse.ok(None)


@router.patch("/{section_id}", response_model=ApiResponse[SectionResponse])
async def update_section(
    section_id: UUID,
    body: SectionUpdate,
    db: AsyncSession = Depends(get_db_with_rls),
    current_user: User = Depends(get_current_user),
    tenant_id: UUID = Depends(get_tenant_id),
):
    try:
        section = await section_service.update_section_settings(
            db, section_id, tenant_id, body
        )
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))

    if not section:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="NOT_FOUND")

    response = _response(section)
    # 공통 블록(참조형)이면 블록 · 다른 이어진 섹션도 같은 값으로 (T-260)
    await content_block.sync_from_section(db, tenant_id, section_id, current_user.id)
    await site_cache.purge_site(db, tenant_id)
    return ApiResponse.ok(response)


@router.post(
    "/{section_id}/preview", response_model=ApiResponse[SectionPreviewResponse]
)
async def preview_section(
    section_id: UUID,
    body: SectionPreviewRequest,
    db: AsyncSession = Depends(get_db_with_rls),
    current_user: User = Depends(get_current_user),
    tenant_id: UUID = Depends(get_tenant_id),
):
    """저장 전 미리보기 (T-206, AD-02) — 설정을 10분 보관하고 미리보기 토큰을 준다."""
    try:
        created = await section_draft.create_draft(
            db, tenant_id, section_id, body.settings
        )
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))
    if created is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="NOT_FOUND")
    token, page_key = created
    return ApiResponse.ok(
        SectionPreviewResponse(
            token=token,
            page_key=page_key,
            expires_in=section_draft.DRAFT_TTL_SECONDS,
        )
    )


@router.patch("/{section_id}/toggle", response_model=ApiResponse[SectionResponse])
async def toggle_section(
    section_id: UUID,
    db: AsyncSession = Depends(get_db_with_rls),
    current_user: User = Depends(get_current_user),
    tenant_id: UUID = Depends(get_tenant_id),
):
    # 현재 상태를 읽어 반전
    current = await section_service.get_section_by_id(db, section_id, tenant_id)
    if not current:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="NOT_FOUND")

    section = await section_service.toggle_section(
        db, section_id, not current.is_active, tenant_id
    )
    await site_cache.purge_site(db, tenant_id)
    return ApiResponse.ok(_response(section))
