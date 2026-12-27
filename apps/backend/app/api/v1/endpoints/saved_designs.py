"""내 디자인 (T-389, 스튜디오 기획 13장) — 꾸민 블록 저장 · 다른 페이지에 다시 넣기."""

from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import get_current_user, get_db_with_rls, get_tenant_id
from app.models.user import User
from app.schemas.common import ApiResponse
from app.schemas.saved_design import (
    SavedDesignCreate,
    SavedDesignInsert,
    SavedDesignInserted,
    SavedDesignList,
    SavedDesignOut,
    SavedDesignRename,
)
from app.services import saved_design as service
from app.services import section_manage

router = APIRouter(prefix="/saved-designs", tags=["saved-designs"])


def _http(error: Exception) -> HTTPException:
    if isinstance(
        error, service.SavedDesignNotFound | section_manage.PageNotFoundError
    ):
        return HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(error))
    if isinstance(error, service.SavedDesignLimit | section_manage.SectionLimitError):
        return HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail={"code": "PLAN_LIMIT_EXCEEDED", "message": str(error)},
        )
    return HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(error))


_ERRORS = (
    service.SavedDesignError,
    service.SavedDesignNotFound,
    service.SavedDesignLimit,
    section_manage.SectionLimitError,
    section_manage.SectionTypeError,
    section_manage.PageNotFoundError,
)


@router.get("", response_model=ApiResponse[SavedDesignList])
async def list_saved_designs(
    db: AsyncSession = Depends(get_db_with_rls),
    current_user: User = Depends(get_current_user),
    tenant_id: UUID = Depends(get_tenant_id),
):
    """지금 템플릿에서 저장한 내 디자인 — 새로 저장한 것부터"""
    designs = await service.list_designs(db, tenant_id)
    return ApiResponse.ok(
        SavedDesignList(
            designs=[SavedDesignOut.model_validate(d) for d in designs],
            limit=service.SAVED_DESIGN_LIMIT,
        )
    )


@router.post(
    "",
    response_model=ApiResponse[SavedDesignOut],
    status_code=status.HTTP_201_CREATED,
)
async def save_design(
    body: SavedDesignCreate,
    db: AsyncSession = Depends(get_db_with_rls),
    current_user: User = Depends(get_current_user),
    tenant_id: UUID = Depends(get_tenant_id),
):
    """고른 블록을 내 디자인으로 — 400(얹은 요소 · 템플릿 없음) · 404 · 422(30개)"""
    try:
        design = await service.save_design(db, tenant_id, body.section_id, body.name)
    except _ERRORS as e:
        raise _http(e) from e
    return ApiResponse.ok(SavedDesignOut.model_validate(design))


@router.patch("/{design_id}", response_model=ApiResponse[SavedDesignOut])
async def rename_design(
    design_id: UUID,
    body: SavedDesignRename,
    db: AsyncSession = Depends(get_db_with_rls),
    current_user: User = Depends(get_current_user),
    tenant_id: UUID = Depends(get_tenant_id),
):
    try:
        design = await service.rename_design(db, tenant_id, design_id, body.name)
    except _ERRORS as e:
        raise _http(e) from e
    return ApiResponse.ok(SavedDesignOut.model_validate(design))


@router.delete("/{design_id}", response_model=ApiResponse[dict])
async def delete_design(
    design_id: UUID,
    db: AsyncSession = Depends(get_db_with_rls),
    current_user: User = Depends(get_current_user),
    tenant_id: UUID = Depends(get_tenant_id),
):
    try:
        await service.delete_design(db, tenant_id, design_id)
    except _ERRORS as e:
        raise _http(e) from e
    return ApiResponse.ok({"deleted": True})


@router.post(
    "/{design_id}/insert",
    response_model=ApiResponse[SavedDesignInserted],
    status_code=status.HTTP_201_CREATED,
)
async def insert_design(
    design_id: UUID,
    body: SavedDesignInsert,
    db: AsyncSession = Depends(get_db_with_rls),
    current_user: User = Depends(get_current_user),
    tenant_id: UUID = Depends(get_tenant_id),
):
    """페이지 맨 아래에 새 블록으로 — 섹션 추가와 같은 한도 · 종류 (422 · 400 · 404),
    다른 템플릿에서 저장한 것은 400"""
    try:
        section_id = await service.insert_design(
            db, tenant_id, design_id, body.page_key
        )
    except _ERRORS as e:
        raise _http(e) from e
    return ApiResponse.ok(SavedDesignInserted(section_id=section_id))
