"""AI 로 처음 만들기 · 구성안 (스튜디오 기획 14.1 ②, T-394).

한 줄 소개 → 짧은 질문(최대 3개) → 추천 템플릿 3개와 템플릿마다 페이지 · 블록 구성안.
여기서는 아무것도 만들지 않는다 — 초안 만들기는 T-395.
"""

import uuid
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

DESCRIPTION_MAX = 300
QUESTION_TEXT_MAX = 60
ANSWER_MAX = 200
QUESTION_MAX = 3
CHOICE_MAX = 5
CHOICE_TEXT_MAX = 20

# 목업 ① 업종 — 식당 · 카페 · 병원 · 기업 · 사무실 · 숙박 · 그 밖
Industry = Literal["RESTAURANT", "HOSPITAL", "STARTUP", "PENSION", "GENERAL"]


class StartBrief(BaseModel):
    model_config = ConfigDict(extra="forbid")

    industry: Industry
    description: str = Field(..., min_length=1, max_length=DESCRIPTION_MAX)
    # 있으면 좋아요 — 파일은 T-395 에서 받는다. 여기서는 있는지만
    has_logo: bool = False
    has_photos: bool = False
    color: str | None = Field(None, pattern=r"^#[0-9A-Fa-f]{6}$")


class StartQuestion(BaseModel):
    id: str
    text: str
    kind: Literal["choice", "text"]
    choices: list[str] = Field(default_factory=list)
    placeholder: str | None = None


class StartUsage(BaseModel):
    """처음 만들기 횟수 — 말로 꾸미기 · 문구 추천 한도와 따로 (14.5 결정 3)"""

    used: int
    limit: int
    remaining: int
    # 가입할 때 고른 업종 — 한 줄 소개 화면에 미리 채운다 (T-394b)
    industry: Industry | None = None


class QuestionsResponse(BaseModel):
    questions: list[StartQuestion]
    usage: StartUsage
    source: Literal["ai", "rule"]


class StartAnswer(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: str = Field(..., min_length=1, max_length=20)
    question: str = Field(..., min_length=1, max_length=QUESTION_TEXT_MAX)
    # 비우면 건너뛴 질문 — 그 자리는 확인 필요로 남는다
    answer: str = Field("", max_length=ANSWER_MAX)


class PlanRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    brief: StartBrief
    answers: list[StartAnswer] = Field(default_factory=list, max_length=QUESTION_MAX)


class PlanBlock(BaseModel):
    # 템플릿 예시 블록 자리 — "{페이지 주소}:{순서}" (T-395 가 이 블록을 복사해 만든다)
    ref: str
    section_type: str
    label: str
    look: str | None = None
    # AI 가 모르는 사업 정보가 들어갈 블록 (주소 · 영업시간 · 가격 · 후기 …)
    review: bool = False


class PlanPage(BaseModel):
    key: str
    title: str
    blocks: list[PlanBlock]


class TemplatePlan(BaseModel):
    template_id: str
    code: str
    name: str
    reason: str
    pages: list[PlanPage]


class PlanResponse(BaseModel):
    plans: list[TemplatePlan]
    # 템플릿마다 더할 수 있는 페이지 · 블록 전체
    # (구성안에서 [+ 페이지 더하기] · [+ 블록 더하기])
    catalogs: dict[str, list[PlanPage]]
    usage: StartUsage
    source: Literal["ai", "rule"]


# ─── 초안 만들기 (T-395) ────────────────────────────────────────────

PHOTO_MAX = 10
URL_MAX = 500


class BuildPage(BaseModel):
    model_config = ConfigDict(extra="forbid")

    key: str = Field(..., min_length=1, max_length=60)
    # 구성안의 블록 자리 "{페이지}:{순서}" — 보일 순서대로
    refs: list[str] = Field(..., min_length=1, max_length=10)
    # 구성안에서 확인 필요로 보인 블록 자리 — refs 안의 것만 쓴다 (T-397)
    review: list[str] = Field(default_factory=list, max_length=10)


class BuildRequest(BaseModel):
    """[초안 만들기] — 같은 request_id 로 다시 보내면 같은 작업 (중복 막기)"""

    model_config = ConfigDict(extra="forbid")

    request_id: uuid.UUID
    brief: StartBrief
    answers: list[StartAnswer] = Field(default_factory=list, max_length=QUESTION_MAX)
    template_id: uuid.UUID
    pages: list[BuildPage] = Field(..., min_length=1, max_length=7)
    # 지금과 다른 템플릿이면 고객이 "바로 바뀐다"를 확인했는지
    confirm_switch: bool = False
    # 고객이 올린 가게 사진 주소 — 사진 칸에 차례로 (T-395b 화면에서 올린다)
    photos: list[str] = Field(default_factory=list, max_length=PHOTO_MAX)

    @field_validator("photos")
    @classmethod
    def _photos(cls, value: list[str]) -> list[str]:
        for url in value:
            if (
                len(url) > URL_MAX
                or any(c.isspace() for c in url)
                or not url.startswith(("https://", "http://", "/"))
                or url.startswith("//")
            ):
                raise ValueError("사진 주소가 올바르지 않아요.")
        return value


BuildStatus = Literal["pending", "done", "failed"]


class BuildPageState(BaseModel):
    key: str
    title: str
    status: BuildStatus
    message: str | None = None


class BuildJob(BaseModel):
    request_id: uuid.UUID
    template_code: str
    template_name: str
    switched: bool
    pages: list[BuildPageState]
    usage: StartUsage
