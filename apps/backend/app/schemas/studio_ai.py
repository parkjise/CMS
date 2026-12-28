"""말로 꾸미기 — 고른 블록 하나 (T-392, 스튜디오 기획 14장).

`POST /ai/studio-edit` — 요청을 받아 AI 가 명령 목록을 만들고, 서버가 스튜디오 명령
검사(T-391)로 하나씩 본 결과를 돌려준다. 저장하지 않는다 — 스튜디오가 미리 보여 주고
[적용]을 누르면 지금 저장 길로 넣는다.
"""

from typing import Literal, Self
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, model_validator

from app.schemas.ai import CopyUsageInfo
from app.schemas.studio_command import CommandResult

INSTRUCTION_MAX = 500


class StudioEditRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    page_id: UUID
    # 블록이면 그 블록, 페이지 전체면 고른 블록이 있을 때 그 블록을 먼저 본다 (T-393a)
    section_id: UUID | None = None
    instruction: str = Field(..., min_length=1, max_length=INSTRUCTION_MAX)
    scope: Literal["block", "page", "site"] = "block"

    @model_validator(mode="after")
    def _block_needs_section(self) -> Self:
        if self.scope == "block" and self.section_id is None:
            raise ValueError("바꿀 블록을 골라 주세요.")
        return self


class StudioEditResponse(BaseModel):
    scope: Literal["block", "page", "site"] = "block"
    summary: str
    results: list[CommandResult]
    ok_count: int
    rejected_count: int
    usage: CopyUsageInfo
    prompt_version: str
    # 게시판 연결 명령의 게시판 이름 (id → 이름) — 화면 줄에 이름으로 보인다
    boards: dict[str, str] = Field(default_factory=dict)
    # 사이트 전체 (T-393b) — AI 에 보낸 페이지 id → 제목, 화면에 영향 페이지 목록으로
    pages: dict[str, str] = Field(default_factory=dict)
