"""AI 콘텐츠 센터 (T-289, 계획서 V3-25 · 원본 CM-06)."""

from typing import Any
from uuid import UUID

from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import get_current_user, get_db_with_rls, get_tenant_id
from app.models.user import User
from app.schemas.ai_center import (
    BrandVoice,
    CenterHistory,
    CenterOptions,
    CenterRequest,
    CenterTask,
    GenerationResult,
    ImportDraft,
)
from app.schemas.common import ApiResponse
from app.services import ai_center

router = APIRouter(prefix="/ai/center", tags=["ai-center"])


@router.get("/options", response_model=ApiResponse[CenterOptions])
async def get_options(db: AsyncSession = Depends(get_db_with_rls)):
    """작업 · 말투 · 언어 · 길이 · 가져오기 확인 항목 · 브랜드 톤."""
    voice = await ai_center.get_voice(db)
    return ApiResponse.ok(
        CenterOptions.model_validate({**ai_center.options(), "voice": voice})
    )


@router.put("/brand-voice", response_model=ApiResponse[BrandVoice])
async def save_brand_voice(
    body: BrandVoice,
    db: AsyncSession = Depends(get_db_with_rls),
    user: User = Depends(get_current_user),
):
    """브랜드 톤 — 관리자만 (403)."""
    voice = await ai_center.save_voice(db, user, body.model_dump())
    return ApiResponse.ok(BrandVoice.model_validate(voice))


@router.post("/{task}", response_model=ApiResponse[GenerationResult])
async def generate(
    task: CenterTask,
    body: CenterRequest,
    db: AsyncSession = Depends(get_db_with_rls),
    tenant_id: UUID = Depends(get_tenant_id),
    user: User = Depends(get_current_user),
):
    """생성 — 결과는 저장하지 않는 초안.

    주민등록번호 · 카드 · 계좌번호가 있으면 보내지 않음(400), 전화번호 · 이메일은
    가려서 보냄(masked), 모델 장애면 502 AI_UNAVAILABLE.
    """
    payload: dict[str, Any] = body.model_dump()
    row = await ai_center.generate(db, user, tenant_id, task, payload)
    return ApiResponse.ok(GenerationResult.model_validate(row))


@router.get("/history", response_model=ApiResponse[CenterHistory])
async def get_history(
    task: CenterTask | None = None,
    db: AsyncSession = Depends(get_db_with_rls),
    tenant_id: UUID = Depends(get_tenant_id),
    user: User = Depends(get_current_user),
):
    """이력 · 이번 달 비용 — 관리자는 모두(모델 · 프롬프트 판), 다른 역할은 자기 것."""
    found = await ai_center.history(db, user, tenant_id, task)
    return ApiResponse.ok(CenterHistory.model_validate(found))


@router.post(
    "/generations/{generation_id}/import",
    response_model=ApiResponse[dict],
    status_code=status.HTTP_201_CREATED,
)
async def import_draft(
    generation_id: UUID,
    body: ImportDraft,
    db: AsyncSession = Depends(get_db_with_rls),
    tenant_id: UUID = Depends(get_tenant_id),
    user: User = Depends(get_current_user),
):
    """편집기로 가져오기 — 초안 결과만, 확인 네 가지 필수, '초안' 콘텐츠로 만든다."""
    item = await ai_center.import_draft(
        db, user, tenant_id, generation_id, body.type_id, body.checked
    )
    return ApiResponse.ok({"id": str(item["id"]), "title": item["title"]})
