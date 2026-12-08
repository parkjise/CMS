"""AI 콘텐츠 센터 (T-289, CM-06) — `/ai/center`."""

import uuid
from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field

CenterTask = Literal[
    "draft", "summary", "polish", "translate", "faq", "seo", "alt", "quality"
]
CenterTone = Literal["trust", "friendly", "expert", "casual"]


class CenterRequest(BaseModel):
    """작업마다 쓰는 칸만.

    - 초안: topic · keywords · length
    - 요약 · 문장 개선 · 품질 검사: text 또는 content_item_id (번역은 + locale)
    - FAQ · SEO: text 또는 topic / 대체 텍스트: image_description · image_context
    - tone 없으면 브랜드 톤
    """

    model_config = ConfigDict(extra="forbid")

    tone: CenterTone | None = None
    topic: str = Field(default="", max_length=200)
    keywords: list[str] = Field(default=[], max_length=8)
    length: Literal["short", "medium", "long"] = "medium"
    text: str = Field(default="", max_length=6000)
    title: str = Field(default="", max_length=200)
    content_item_id: uuid.UUID | None = None
    locale: str = Field(default="", max_length=5)
    image_description: str = Field(default="", max_length=200)
    image_context: str = Field(default="", max_length=200)


class CenterUsage(BaseModel):
    used: int
    limit: int | None
    remaining: int | None


class Generation(BaseModel):
    id: uuid.UUID
    task: str
    task_label: str
    tone: str
    status: str
    input: dict[str, Any]
    output: dict[str, Any] | None = None
    # 가려서 보낸 정보 종류 (전화번호 · 이메일)
    masked: list[str] = []
    error: str | None = None
    tokens: int
    cost_usd: float
    created_by: str | None = None
    used_at: datetime | None = None
    created_at: datetime
    # 관리자만
    model: str | None = None
    prompt_version: str | None = None


class GenerationResult(Generation):
    usage: CenterUsage


class TaskCost(BaseModel):
    task: str
    task_label: str
    count: int
    tokens: int
    cost_usd: float


class MonthCost(BaseModel):
    count: int
    tokens: int
    cost_usd: float
    by_task: list[TaskCost]
    quota_used: int
    quota_limit: int | None


class CenterHistory(BaseModel):
    items: list[Generation]
    month: MonthCost
    # all(관리자) · mine
    scope: str


class BrandVoice(BaseModel):
    model_config = ConfigDict(extra="forbid")

    tone: CenterTone = "trust"
    description: str = Field(default="", max_length=300)
    prefer: list[str] = Field(default=[], max_length=10)
    avoid: list[str] = Field(default=[], max_length=10)


class CenterOptions(BaseModel):
    tasks: dict[str, str]
    tones: dict[str, str]
    locales: dict[str, str]
    lengths: dict[str, str]
    checklist: dict[str, str]
    voice: BrandVoice


class ImportDraft(BaseModel):
    model_config = ConfigDict(extra="forbid")

    type_id: uuid.UUID
    # 확인한 항목 (fact · source · copyright · privacy 모두)
    checked: list[str] = Field(default=[], max_length=10)
