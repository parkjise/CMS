"""스튜디오 명령 검사 (T-391, 스튜디오 기획 14.2) — 저장 없이 통과 · 거절만."""

from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import get_current_user, get_db_with_rls, get_tenant_id
from app.models.user import User
from app.schemas.common import ApiResponse
from app.schemas.studio_command import CommandCheckRequest, CommandCheckResponse
from app.services import studio_command as service

router = APIRouter(prefix="/studio-commands", tags=["studio-commands"])


@router.post("/check", response_model=ApiResponse[CommandCheckResponse])
async def check_studio_commands(
    body: CommandCheckRequest,
    db: AsyncSession = Depends(get_db_with_rls),
    current_user: User = Depends(get_current_user),
    tenant_id: UUID = Depends(get_tenant_id),
):
    """명령마다 사람이 누를 때와 같은 규칙으로 검사한다. 보기 전용 계정은 403."""
    try:
        results = await service.check_commands(
            db, tenant_id, body.page_id, body.aliases, body.commands
        )
    except service.PageMissing as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)
        ) from exc
    ok = sum(1 for r in results if r.ok)
    return ApiResponse.ok(
        CommandCheckResponse(
            results=results, ok_count=ok, rejected_count=len(results) - ok
        )
    )
