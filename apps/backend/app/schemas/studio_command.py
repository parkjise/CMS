"""스튜디오 명령 (T-391, 스튜디오 기획 14.2).

스튜디오에서 사람이 누르는 동작을 이름 있는 명령으로 적는다. 나중에 AI 는 글이 아니라
이 명령 목록을 돌려주고, 서버는 사람이 누를 때와 같은 규칙으로 하나씩 검사한다.

블록은 진짜 id 대신 요청마다 붙인 별명(b1, b2 …)으로 가리킨다 (T-364 와 같다).
"""

from datetime import datetime
from typing import Annotated, Any, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

COMMAND_LIMIT = 30
FIELD_LIMIT = 30
ALIAS_MAX = 20

Alias = Annotated[str, Field(min_length=1, max_length=ALIAS_MAX)]


class _Command(BaseModel):
    model_config = ConfigDict(extra="forbid")


class FieldInput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    value: str
    format: Literal["plain", "rich"] = "plain"


class SetFields(_Command):
    """블록 글 바꾸기 — 그 블록에 이미 있는 칸만"""

    op: Literal["set_fields"]
    block: Alias
    values: dict[str, FieldInput] = Field(..., min_length=1, max_length=FIELD_LIMIT)


class SetStyle(_Command):
    """블록 디자인 바꾸기 — 바꿀 값만, 기기 · 글자 칸마다 합친다"""

    op: Literal["set_style"]
    block: Alias
    style: dict[str, Any] = Field(..., min_length=1)


class SetLook(_Command):
    """블록 모양 바꾸기 — null 이면 기본 모양"""

    op: Literal["set_look"]
    block: Alias
    look: str | None = Field(None, max_length=40)


class SetChromeLook(_Command):
    """헤더 · 푸터 모양 바꾸기 — null 이면 기본 모양"""

    op: Literal["set_chrome_look"]
    part: Literal["header", "footer"]
    look: str | None = Field(None, max_length=40)


class InsertBlock(_Command):
    """블록 넣기 — 라이브러리 종류(section_type · variant) 또는 내 디자인 하나.

    after 가 없으면 맨 아래. 최근 글 블록이면 board · count 로 바로 연결한다.
    """

    op: Literal["insert_block"]
    section_type: str | None = Field(None, max_length=60)
    variant: str | None = Field(None, max_length=60)
    saved_design: UUID | None = None
    after: Alias | None = None
    board: str | None = Field(None, max_length=60)
    count: int | None = None


class MoveBlock(_Command):
    """블록 순서 — after 블록 바로 뒤로, after 가 없으면 맨 위로 (위쪽 블록끼리)"""

    op: Literal["move_block"]
    block: Alias
    after: Alias | None = None


class SetVisible(_Command):
    """블록 숨기기 · 보이기"""

    op: Literal["set_visible"]
    block: Alias
    visible: bool


class LinkBoard(_Command):
    """최근 글 블록에 게시판 연결 — 게시판 · 보일 글 수"""

    op: Literal["link_board"]
    block: Alias
    board: str = Field(..., min_length=1, max_length=60)
    count: int | None = None


StudioCommand = Annotated[
    SetFields
    | SetStyle
    | SetLook
    | SetChromeLook
    | InsertBlock
    | MoveBlock
    | SetVisible
    | LinkBoard,
    Field(discriminator="op"),
]


class AliasTarget(BaseModel):
    """별명이 가리키는 블록 — updated_at 은 요청을 만들 때 본 시각(늦게 온 답 막기)"""

    model_config = ConfigDict(extra="forbid")

    id: UUID
    updated_at: datetime | None = None


class CommandCheckRequest(BaseModel):
    """POST /studio-commands/check — 명령은 하나씩 따로 읽어 잘못된 것만 뺀다"""

    model_config = ConfigDict(extra="forbid")

    page_id: UUID
    aliases: dict[Alias, AliasTarget] = Field(default_factory=dict, max_length=200)
    commands: list[dict[str, Any]] = Field(..., min_length=1, max_length=COMMAND_LIMIT)


class CommandResult(BaseModel):
    index: int
    op: str | None
    ok: bool
    reason: str | None = None
    block: str | None = None
    section_id: UUID | None = None
    # 사이트 전체 말로 꾸미기 (T-393b) — 그 블록이 있는 페이지
    page_id: UUID | None = None
    # 검사를 통과한 명령의 적용할 값 — 스튜디오가 변경 기록으로 바꾼다
    after: Any = None


class CommandCheckResponse(BaseModel):
    results: list[CommandResult]
    ok_count: int
    rejected_count: int
