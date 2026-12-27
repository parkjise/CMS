"""말로 꾸미기 — 고른 블록 하나 (T-392, 스튜디오 기획 14장).

`POST /ai/studio-edit` — 요청을 받아 AI 가 명령 목록을 만들고, 서버가 스튜디오 명령
검사(T-391)로 하나씩 본 결과를 돌려준다. 저장하지 않는다 — 스튜디오가 미리 보여 주고
[적용]을 누르면 지금 저장 길로 넣는다.
"""

from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.ai import CopyUsageInfo
from app.schemas.studio_command import CommandResult

INSTRUCTION_MAX = 500


class StudioEditRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    page_id: UUID
    section_id: UUID
    instruction: str = Field(..., min_length=1, max_length=INSTRUCTION_MAX)


class StudioEditResponse(BaseModel):
    summary: str
    results: list[CommandResult]
    ok_count: int
    rejected_count: int
    usage: CopyUsageInfo
    prompt_version: str
