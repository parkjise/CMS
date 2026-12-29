from uuid import UUID

from fastapi import APIRouter, Depends
from fastapi.responses import StreamingResponse
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import (
    get_current_user,
    get_db_with_rls,
    get_tenant_id,
    require_feature,
)
from app.models.user import User
from app.schemas.ai import (
    AiReportListItem,
    AiReportListResponse,
    AiReportQuota,
    AiReportResponse,
    AiUsageResponse,
    ChatEditRequest,
    CopySuggestRequest,
    CopySuggestResponse,
    TemplateRecommendRequest,
    TemplateRecommendResponse,
)
from app.schemas.ai_assist import AssistRequest, AssistResponse
from app.schemas.ai_start import (
    BuildJob,
    BuildRequest,
    PlanRequest,
    PlanResponse,
    QuestionsResponse,
    StartBrief,
    StartUsage,
)
from app.schemas.common import ApiResponse
from app.schemas.studio_ai import StudioEditRequest, StudioEditResponse
from app.services import ai as ai_service
from app.services import (
    ai_assist,
    ai_report,
    ai_start,
    ai_start_build,
    ai_template,
    studio_ai,
)

router = APIRouter(prefix="/ai", tags=["ai"])


@router.get("/usage", response_model=ApiResponse[AiUsageResponse])
async def get_usage(
    db: AsyncSession = Depends(get_db_with_rls),
    current_user: User = Depends(get_current_user),
    tenant_id: UUID = Depends(get_tenant_id),
):
    """이번 달 AI 기능 사용 현황(문구 추천 / 대화형 편집)을 플랜 한도와 함께 반환."""
    result = await ai_service.get_usage(db, tenant_id)
    return ApiResponse.ok(result)


@router.post(
    "/suggest-copy",
    response_model=ApiResponse[CopySuggestResponse],
    dependencies=[Depends(require_feature("AI_COPY_SUGGEST"))],
)
async def suggest_copy(
    body: CopySuggestRequest,
    db: AsyncSession = Depends(get_db_with_rls),
    current_user: User = Depends(get_current_user),
    tenant_id: UUID = Depends(get_tenant_id),
):
    result = await ai_service.suggest_copy(db, tenant_id, current_user.id, body)
    return ApiResponse.ok(result)


@router.post(
    "/studio-edit",
    response_model=ApiResponse[StudioEditResponse],
    dependencies=[Depends(require_feature("AI_COPY_SUGGEST"))],
)
async def studio_edit(
    body: StudioEditRequest,
    db: AsyncSession = Depends(get_db_with_rls),
    current_user: User = Depends(get_current_user),
    tenant_id: UUID = Depends(get_tenant_id),
):
    """말로 꾸미기 — 고른 블록 하나 (스튜디오 기획 14장, T-392).

    AI 가 만든 명령을 스튜디오 명령 검사로 본 결과만 돌려준다 — 저장하지 않는다.
    """
    result = await studio_ai.studio_edit(db, tenant_id, current_user, body)
    return ApiResponse.ok(result)


_start_feature = [Depends(require_feature("AI_COPY_SUGGEST"))]


@router.get(
    "/start/usage",
    response_model=ApiResponse[StartUsage],
    dependencies=_start_feature,
)
async def start_usage(
    db: AsyncSession = Depends(get_db_with_rls),
    current_user: User = Depends(get_current_user),
    tenant_id: UUID = Depends(get_tenant_id),
):
    """AI 로 처음 만들기 — 이번 달 횟수 (T-394, 말로 꾸미기 한도와 따로)"""
    return ApiResponse.ok(await ai_start.start_usage(db, tenant_id))


@router.post(
    "/start/questions",
    response_model=ApiResponse[QuestionsResponse],
    dependencies=_start_feature,
)
async def start_questions(
    body: StartBrief,
    db: AsyncSession = Depends(get_db_with_rls),
    current_user: User = Depends(get_current_user),
    tenant_id: UUID = Depends(get_tenant_id),
):
    """AI 로 처음 만들기 · 짧은 질문 최대 3개 (스튜디오 기획 14.1 ②, T-394).

    저장하지 않고 횟수도 쓰지 않는다. 모델이 답하지 못하면 업종 기본 질문.
    """
    return ApiResponse.ok(await ai_start.questions(db, tenant_id, current_user, body))


@router.post(
    "/start/plan",
    response_model=ApiResponse[PlanResponse],
    dependencies=_start_feature,
)
async def start_plan(
    body: PlanRequest,
    db: AsyncSession = Depends(get_db_with_rls),
    current_user: User = Depends(get_current_user),
    tenant_id: UUID = Depends(get_tenant_id),
):
    """AI 로 처음 만들기 · 구성안 — 추천 템플릿 3개와 페이지 · 블록 (T-394).

    블록은 그 템플릿 예시 블록 중에서만. 저장하지 않고 횟수도 쓰지 않는다
    (횟수는 T-395 [초안 만들기]에서). 모델이 답하지 못하면 기본 구성안.
    """
    return ApiResponse.ok(await ai_start.plan(db, tenant_id, current_user, body))


@router.post(
    "/start/build",
    response_model=ApiResponse[BuildJob],
    dependencies=_start_feature,
)
async def start_build(
    body: BuildRequest,
    db: AsyncSession = Depends(get_db_with_rls),
    current_user: User = Depends(get_current_user),
    tenant_id: UUID = Depends(get_tenant_id),
):
    """AI 로 처음 만들기 · [초안 만들기] (T-395a) — 처음 만들기 횟수를 여기서 한 번.

    같은 request_id 로 다시 보내면 같은 작업. 다른 템플릿이면 confirm_switch 뒤에만
    바꾼다. 구성안 페이지마다 지금 초안을 버전으로 남긴다. 페이지는 따로 만든다.
    """
    return ApiResponse.ok(await ai_start_build.start(db, tenant_id, current_user, body))


@router.get(
    "/start/build/current",
    response_model=ApiResponse[BuildJob | None],
    dependencies=_start_feature,
)
async def start_build_current(
    db: AsyncSession = Depends(get_db_with_rls),
    current_user: User = Depends(get_current_user),
    tenant_id: UUID = Depends(get_tenant_id),
):
    """마지막 [초안 만들기] 작업 (T-397) — 만드는 중에 새로 고침해도 이어서 만든다.

    없으면 null. 횟수는 쓰지 않는다.
    """
    return ApiResponse.ok(await ai_start_build.current(db, tenant_id))


@router.get(
    "/start/build/{request_id}",
    response_model=ApiResponse[BuildJob],
    dependencies=_start_feature,
)
async def start_build_status(
    request_id: UUID,
    db: AsyncSession = Depends(get_db_with_rls),
    current_user: User = Depends(get_current_user),
    tenant_id: UUID = Depends(get_tenant_id),
):
    """초안 만들기 진행 — 페이지마다 기다림 · 끝 · 실패"""
    return ApiResponse.ok(await ai_start_build.status_of(db, tenant_id, request_id))


@router.post(
    "/start/build/{request_id}/pages/{page_key}",
    response_model=ApiResponse[BuildJob],
    dependencies=_start_feature,
)
async def start_build_page(
    request_id: UUID,
    page_key: str,
    db: AsyncSession = Depends(get_db_with_rls),
    current_user: User = Depends(get_current_user),
    tenant_id: UUID = Depends(get_tenant_id),
):
    """구성안 페이지 하나를 초안으로 — 실패한 페이지만 다시 불러도 된다 (횟수 그대로)"""
    return ApiResponse.ok(
        await ai_start_build.build_page(
            db, tenant_id, current_user, request_id, page_key
        )
    )


@router.post("/assist/{kind}", response_model=ApiResponse[AssistResponse])
async def assist(
    kind: str,
    body: AssistRequest,
    db: AsyncSession = Depends(get_db_with_rls),
    current_user: User = Depends(get_current_user),
    tenant_id: UUID = Depends(get_tenant_id),
):
    """AI 보조 (기획서 AI 2장) — 결과는 미리보기용, 저장은 관리자가.

    kind 마다 기능 스위치가 다르다 (seo · geo → AI_SITE_ASSIST, board → AI_BOARD_ASSIST)
    — 서비스가 확인한다.
    """
    result = await ai_assist.assist(db, tenant_id, current_user.id, kind, body)
    return ApiResponse.ok(result)


@router.post("/chat-edit", dependencies=[Depends(require_feature("AI_CHAT_EDIT"))])
async def chat_edit(
    body: ChatEditRequest,
    db: AsyncSession = Depends(get_db_with_rls),
    current_user: User = Depends(get_current_user),
    tenant_id: UUID = Depends(get_tenant_id),
):
    """대화형 편집 — SSE 스트리밍. 플랜 한도 초과 시 스트림 시작 전 403/422/429."""
    # 한도/컨텍스트는 스트림 시작 전에 평가해 일반 JSON 에러로 응답
    await ai_service.ensure_not_abusing(tenant_id)
    await ai_service.ensure_chat_quota(db, tenant_id)
    site_context = await ai_service.build_site_context(db, tenant_id)

    generator = ai_service.chat_edit_stream(
        db, tenant_id, current_user.id, body, site_context
    )
    return StreamingResponse(
        generator,
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


@router.post(
    "/recommend-templates",
    response_model=ApiResponse[TemplateRecommendResponse],
    dependencies=[Depends(require_feature("AI_TEMPLATE_RECOMMEND"))],
)
async def recommend_templates(
    body: TemplateRecommendRequest,
    db: AsyncSession = Depends(get_db_with_rls),
    current_user: User = Depends(get_current_user),
    tenant_id: UUID = Depends(get_tenant_id),
):
    """AI 템플릿 추천 3개 + 이유 (STANDARD 이상, 기획서 13.4 · T-070-A)"""
    result = await ai_template.recommend_templates(
        db, tenant_id, current_user.id, refresh=body.refresh
    )
    return ApiResponse.ok(result)


# ── AI 월간 리포트 (기획서 13.2 기능 3 · 13.4, T-073-A) ──────────────────
_report_feature = [Depends(require_feature("AI_MONTHLY_REPORT"))]


@router.get(
    "/reports",
    response_model=ApiResponse[AiReportListResponse],
    dependencies=_report_feature,
)
async def list_reports(
    db: AsyncSession = Depends(get_db_with_rls),
    current_user: User = Depends(get_current_user),
    tenant_id: UUID = Depends(get_tenant_id),
):
    """지난 리포트 목록 + 이번 달 남은 횟수"""
    reports = await ai_report.list_reports(db, tenant_id)
    quota = await ai_report.quota(db, tenant_id)
    return ApiResponse.ok(
        AiReportListResponse(
            reports=[
                AiReportListItem(
                    id=r.id,
                    period=r.period,
                    kind=r.kind,  # type: ignore[arg-type]
                    source=r.source,  # type: ignore[arg-type]
                    improvement_count=len(r.improvements or []),
                    created_at=r.created_at,
                )
                for r in reports
            ],
            quota=AiReportQuota(**quota),
        )
    )


@router.post(
    "/reports",
    response_model=ApiResponse[AiReportResponse],
    dependencies=_report_feature,
)
async def create_report(
    db: AsyncSession = Depends(get_db_with_rls),
    current_user: User = Depends(get_current_user),
    tenant_id: UUID = Depends(get_tenant_id),
):
    """직접 만들기 — 이번 달 지금까지 (STANDARD 월 1 · PREMIUM 월 4, 자동 포함)"""
    report = await ai_report.create_manual_report(db, tenant_id, current_user.id)
    return ApiResponse.ok(AiReportResponse.model_validate(report))


@router.get(
    "/reports/{report_id}",
    response_model=ApiResponse[AiReportResponse],
    dependencies=_report_feature,
)
async def get_report(
    report_id: UUID,
    db: AsyncSession = Depends(get_db_with_rls),
    current_user: User = Depends(get_current_user),
    tenant_id: UUID = Depends(get_tenant_id),
):
    report = await ai_report.get_report(db, tenant_id, report_id)
    return ApiResponse.ok(AiReportResponse.model_validate(report))
