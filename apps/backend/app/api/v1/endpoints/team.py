"""팀원 · 역할 · 승인 흐름 (T-286, 계획서 V3-22 · 원본 CM-07 ① · G-3)."""

from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core import roles
from app.core.deps import get_current_user, get_db_with_rls, get_tenant_id
from app.models.user import User
from app.schemas.common import ApiResponse
from app.schemas.team import (
    ApprovalUpdate,
    ApprovalView,
    TeamMember,
    TeamMemberCreate,
    TeamMemberCreated,
    TeamMemberUpdate,
)
from app.services import team as team_service

router = APIRouter(prefix="/team", tags=["team"])

MSG_ADMIN_ONLY = "관리자만 팀원 · 승인 흐름을 바꿀 수 있어요."


async def require_admin(user: User = Depends(get_current_user)) -> User:
    if not roles.is_admin(user.role):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={"code": "FORBIDDEN", "message": MSG_ADMIN_ONLY},
        )
    return user


@router.get("/approval", response_model=ApiResponse[ApprovalView])
async def get_approval(
    db: AsyncSession = Depends(get_db_with_rls),
    user: User = Depends(get_current_user),
    tenant_id: UUID = Depends(get_tenant_id),
):
    """승인 흐름 · 내 권한 — 모든 역할이 본다(발행 버튼을 잠그는 데)."""
    return ApiResponse.ok(
        ApprovalView.model_validate(await team_service.approval_view(db, user))
    )


@router.put("/approval", response_model=ApiResponse[ApprovalView])
async def update_approval(
    body: ApprovalUpdate,
    db: AsyncSession = Depends(get_db_with_rls),
    user: User = Depends(require_admin),
    tenant_id: UUID = Depends(get_tenant_id),
):
    """켜면 발행은 발행자 · 관리자만, 끄면 작성할 수 있는 역할이 바로 발행."""
    view = await team_service.set_approval(db, user, body.enabled)
    return ApiResponse.ok(ApprovalView.model_validate(view))


@router.get("/members", response_model=ApiResponse[list[TeamMember]])
async def list_members(
    db: AsyncSession = Depends(get_db_with_rls),
    user: User = Depends(require_admin),
    tenant_id: UUID = Depends(get_tenant_id),
):
    rows = await team_service.list_members(db, tenant_id)
    return ApiResponse.ok([TeamMember.model_validate(r) for r in rows])


@router.post(
    "/members",
    response_model=ApiResponse[TeamMemberCreated],
    status_code=status.HTTP_201_CREATED,
)
async def add_member(
    body: TeamMemberCreate,
    db: AsyncSession = Depends(get_db_with_rls),
    user: User = Depends(require_admin),
    tenant_id: UUID = Depends(get_tenant_id),
):
    """이메일 · 역할로 계정 — 임시 비밀번호는 이 응답에서 한 번만."""
    member, temp_password = await team_service.add_member(
        db, tenant_id, str(body.email), body.role
    )
    return ApiResponse.ok(
        TeamMemberCreated(
            member=TeamMember.model_validate(member), temp_password=temp_password
        )
    )


@router.patch("/members/{member_id}", response_model=ApiResponse[TeamMember])
async def change_role(
    member_id: UUID,
    body: TeamMemberUpdate,
    db: AsyncSession = Depends(get_db_with_rls),
    user: User = Depends(require_admin),
    tenant_id: UUID = Depends(get_tenant_id),
):
    """역할 바꾸기 — 자기 자신 403, 마지막 관리자를 내리면 409."""
    member = await team_service.change_role(db, user, member_id, body.role)
    return ApiResponse.ok(TeamMember.model_validate(member))


@router.delete("/members/{member_id}", response_model=ApiResponse[None])
async def remove_member(
    member_id: UUID,
    db: AsyncSession = Depends(get_db_with_rls),
    user: User = Depends(require_admin),
    tenant_id: UUID = Depends(get_tenant_id),
):
    """팀원 지우기(소프트 삭제) — 자기 자신 403, 마지막 관리자 409."""
    await team_service.remove_member(db, user, member_id)
    return ApiResponse.ok(None)
