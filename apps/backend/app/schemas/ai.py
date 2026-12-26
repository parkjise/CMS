import uuid
from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, Field, field_validator

# 직접 쓴 AI 요청 글자 수 (T-385) — 대화형 편집 메시지와 같다
INSTRUCTION_MAX_LENGTH = 500


class TenantContext(BaseModel):
    """AI 프롬프트에 주입할 테넌트 컨텍스트. 비어 있으면 서버가 테넌트 정보로 채운다."""

    template_type: str = ""
    business_name: str = ""
    keywords: list[str] = Field(default_factory=list)


class CopySuggestRequest(BaseModel):
    section_type: str
    field: str = "main_title"
    current_value: str = ""
    tenant_context: TenantContext = Field(default_factory=TenantContext)
    tone: str = "professional"  # professional | warm | energetic
    count: int = Field(default=3, ge=1, le=5)
    # 직접 쓴 요청 (T-385) — 대화형 편집과 같은 500자, 월 한도는 문구 추천과 같이
    instruction: str = Field(default="", max_length=INSTRUCTION_MAX_LENGTH)

    @field_validator("instruction")
    @classmethod
    def _strip_instruction(cls, value: str) -> str:
        return value.strip()


class CopyUsageInfo(BaseModel):
    used: int
    limit: int | None  # None = 무제한
    remaining: int | None


class CopySuggestResponse(BaseModel):
    suggestions: list[str]
    tokens_used: int
    usage: CopyUsageInfo
    prompt_version: str


class ChatMessage(BaseModel):
    role: str  # "user" | "assistant"
    content: str = Field(..., max_length=2000)


class ChatEditRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=INSTRUCTION_MAX_LENGTH)
    conversation_history: list[ChatMessage] = Field(default_factory=list)


class FeatureUsage(BaseModel):
    """단일 AI 기능의 이번 달 사용 현황."""

    used: int
    limit: int | None  # None = 무제한
    remaining: int | None  # None = 무제한
    exceeded: bool  # 한도 초과 여부
    supported: bool  # 현재 플랜에서 지원 여부 (limit == 0 이면 False)


class AiUsageResponse(BaseModel):
    plan_type: str
    copy_suggest: FeatureUsage
    chat_edit: FeatureUsage
    estimated_cost_usd: float  # 이번 달 누적 토큰 기준 추정 OpenAI 비용 (USD)


# ── AI 템플릿 추천 (T-070-A, 기획서 13.4) ────────────────────────────────
class TemplateRecommendRequest(BaseModel):
    # True 면 저장된 추천을 쓰지 않고 새로 (관리자 [다시 추천])
    refresh: bool = False


class TemplateRecommendation(BaseModel):
    template_id: str
    name: str
    reason: str


class TemplateRecommendResponse(BaseModel):
    recommendations: list[TemplateRecommendation]
    # ai: 모델 추천 / rule: 업종 기준 기본 추천 (키 없음 · 장애 · 응답 이상)
    source: Literal["ai", "rule"]


# ── AI 월간 리포트 (T-073-A, 기획서 13.2 기능 3) ─────────────────────────
class AiReportItem(BaseModel):
    code: str
    title: str
    detail: str
    section_id: str | None = None
    section_label: str | None = None


class AiReportResponse(BaseModel):
    id: uuid.UUID
    period: date
    kind: Literal["AUTO", "MANUAL"]
    source: Literal["ai", "rule"]
    summary: str
    metrics: dict
    strengths: list[AiReportItem]
    improvements: list[AiReportItem]
    created_at: datetime

    model_config = {"from_attributes": True}


class AiReportListItem(BaseModel):
    id: uuid.UUID
    period: date
    kind: Literal["AUTO", "MANUAL"]
    source: Literal["ai", "rule"]
    improvement_count: int
    created_at: datetime


class AiReportQuota(BaseModel):
    used: int
    limit: int
    remaining: int


class AiReportListResponse(BaseModel):
    reports: list[AiReportListItem]
    quota: AiReportQuota
