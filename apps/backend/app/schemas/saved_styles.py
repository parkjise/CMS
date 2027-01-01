"""저장한 스타일 (T-414, 스튜디오 기획 16.3 · 16.8 의 4).

`site_settings.saved_styles` (공개본) · `saved_styles_draft` (발행 전 초안) =
{"colors": [색 4개], "texts": [글자 스타일 4개]}. 사이트 전체에 하나, 개수 · 이름 표는
정해져 있다 (2027-01-02 사용자 결정 — 더하기 · 지우기 없음).

글 · 버튼은 섹션 디자인 `text.{칸}.pc` 에서 연결한다:
- 색 · 글 뒤 배경 `"@c1"` ~ `"@c4"` — 저장한 색을 따른다
- `preset` `"title" | "heading" | "body" | "small"` — 저장한 글자 스타일을 따른다
스타일을 고치면 연결된 곳이 모두 바뀐다. 따로 고치면 그 글만 연결을 푼다 (스튜디오가
지금 모양을 옮겨 적고 푼다 — 모양이 튀지 않게). AI 는 저장한 스타일을 바꾸지 않는다.

홈페이지가 CSS 값(`--cms-c1`, `--cms-t-heading-size` …)으로 그대로 쓰므로 모든 칸을
채우고 범위를 엄격하게 본다. 템플릿을 바꿔도 사이트에 남는다.
"""

import re
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.schemas.section_style import TextFont

COLOR_IDS = ("c1", "c2", "c3", "c4")
TEXT_IDS = ("title", "heading", "body", "small")
ColorId = Literal["c1", "c2", "c3", "c4"]
TextId = Literal["title", "heading", "body", "small"]

# 저장한 색은 투명도 없이 — 글 · 배경 어디에 써도 같은 색
_HEX = re.compile(r"^#[0-9a-fA-F]{6}$")
# 섹션 디자인에서 저장한 색을 가리키는 값
COLOR_LINK = re.compile(r"^@c[1-4]$")
NAME_MAX = 20

MSG_COLOR = "색은 #RRGGBB 형식이어야 합니다."
MSG_ORDER = "저장한 스타일 개수 · 순서가 맞지 않아요. 새로고침한 뒤 다시 시도해 주세요."


class SavedColor(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: ColorId
    name: str = Field(min_length=1, max_length=NAME_MAX)
    value: str

    @field_validator("value")
    @classmethod
    def _value(cls, v: str) -> str:
        if not _HEX.match(v):
            raise ValueError(MSG_COLOR)
        return v.lower()


class SavedText(BaseModel):
    """글자 스타일 하나 — 크기만 PC · 휴대폰 따로, 나머지는 모든 화면."""

    model_config = ConfigDict(extra="forbid")

    id: TextId
    name: str = Field(min_length=1, max_length=NAME_MAX)
    font: TextFont
    size: int = Field(ge=10, le=120)
    mobileSize: int = Field(ge=10, le=120)
    weight: int = Field(ge=100, le=900, multiple_of=100)
    lineHeight: int = Field(ge=8, le=240)
    letterSpacing: float = Field(ge=-10, le=40)
    # 저장한 색(@c1~@c4)을 따를 수도 있다
    color: str

    @field_validator("color")
    @classmethod
    def _color(cls, v: str) -> str:
        if COLOR_LINK.match(v):
            return v
        if not _HEX.match(v):
            raise ValueError("글자 색은 #RRGGBB 또는 저장한 색(@c1~@c4)이어야 합니다.")
        return v.lower()


class SavedStyles(BaseModel):
    model_config = ConfigDict(extra="forbid")

    colors: list[SavedColor]
    texts: list[SavedText]

    @model_validator(mode="after")
    def _fixed(self) -> "SavedStyles":
        if (
            tuple(c.id for c in self.colors) != COLOR_IDS
            or tuple(t.id for t in self.texts) != TEXT_IDS
        ):
            raise ValueError(MSG_ORDER)
        return self


class SavedStylesUpdate(BaseModel):
    """PUT /site-settings/saved-styles — 초안에만 저장, [발행] 해야 홈페이지에."""

    model_config = ConfigDict(extra="forbid")

    styles: SavedStyles


class SavedStylesView(BaseModel):
    """GET · PUT 응답 — 스튜디오가 그릴 값(초안 우선) · 공개본 · 쓰는 곳 수."""

    styles: SavedStyles | None
    published: SavedStyles | None
    has_draft: bool
    # 스타일 id(c1~c4 · title …) → 연결한 글 · 버튼 수 (지금 템플릿 섹션)
    usage: dict[str, int]
