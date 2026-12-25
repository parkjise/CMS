"""섹션 디자인 (T-272, 페이지 기획서 PM-04 디자인 탭 · 기기별 스타일).

`sections.style` = {"pc": {...}, "tablet": {...}, "mobile": {...}, "text": {...}}
PC 가 기본, 태블릿 · 휴대폰은 바꾼 칸만 덮어쓴다. 칸 이름 · 범위는 관리자
`lib/styleSchema.ts` · 홈페이지 `lib/widgetStyle.ts` 와 같다.
모르는 칸 · 범위 밖 값은 400 — 홈페이지 CSS 로 그대로 들어가서 엄격하게.

글자 스타일 (T-378b, 스튜디오 기획 4장 텍스트)
`text` = {칸 경로: {"pc": {...}, "mobile": {"size"}}}. 칸 경로는 캔버스 글의
`data-field` 그대로(목록 안이면 `slides.0.title`). 글꼴 · 색 · 굵게 · 기울임은 모든
화면, 크기만 PC · 휴대폰 따로 (휴대폰을 안 정하면 홈페이지가 PC 크기를 줄여 쓴다).
"""

import re
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

_HEX = re.compile(r"^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$")
# 배경 사진 — http(s) 또는 사이트 안 경로, CSS url("") 을 깨는 글자 없이
_IMAGE = re.compile(r"^(?:https?://|/)[^\s\"'()<>\\;{}]{1,499}$")


class DeviceStyle(BaseModel):
    model_config = ConfigDict(extra="forbid")

    # 섹션 공통 — 여백 · 배경 · 정렬 · 높이 · 숨김 · 글자색
    paddingTop: int | None = Field(None, ge=0, le=240)
    paddingBottom: int | None = Field(None, ge=0, le=240)
    bgColor: str | None = None
    bgImage: str | None = None
    overlay: int | None = Field(None, ge=0, le=90)
    textAlign: Literal["left", "center", "right"] | None = None
    minHeight: int | None = Field(None, ge=0, le=1200)
    hidden: bool | None = None
    textColor: str | None = None
    # 글자 (타이포)
    titleSize: int | None = Field(None, ge=12, le=96)
    titleWeight: Literal[300, 400, 500, 600, 700, 800] | None = None
    lineHeight: float | None = Field(None, ge=1.0, le=2.5)
    # 목록 · 카드
    columns: int | None = Field(None, ge=1, le=6)
    gap: int | None = Field(None, ge=0, le=80)
    cardBorder: bool | None = None
    cardShadow: Literal["none", "sm", "md", "lg"] | None = None
    cardRadius: int | None = Field(None, ge=0, le=48)
    # 사진 + 글 배치
    mediaPosition: Literal["left", "right"] | None = None
    mediaRatio: Literal["1:1", "4:3", "3:2", "16:9", "3:4"] | None = None
    # 버튼 색
    accent: str | None = None
    # FAQ 아코디언 (T-273) — 하나만 열기 · 첫 항목 열어 두기
    faqSingle: bool | None = None
    faqFirstOpen: bool | None = None

    @field_validator("bgColor", "textColor", "accent")
    @classmethod
    def _color(cls, value: str | None) -> str | None:
        if value is not None and not _HEX.match(value):
            raise ValueError("색은 #RRGGBB 형식이어야 합니다.")
        return value

    @field_validator("bgImage")
    @classmethod
    def _image(cls, value: str | None) -> str | None:
        if value is not None and not _IMAGE.match(value):
            raise ValueError("배경 사진 주소 형식이 올바르지 않습니다.")
        return value


# 글자 칸 경로 — 영문 소문자 칸 이름, 목록 안이면 번호 · 칸 이름
# (CSS 선택자에 그대로 들어간다)
_NAME = r"[a-z][a-z0-9_]{0,59}"
_FIELD_PATH = re.compile(rf"^{_NAME}(?:\.\d{{1,3}}(?:\.{_NAME})?)?$")
TEXT_STYLE_MAX = 60
TextFont = Literal["sans", "serif", "serif-en", "mono"]


class TextPcStyle(BaseModel):
    model_config = ConfigDict(extra="forbid")

    font: TextFont | None = None
    size: int | None = Field(None, ge=10, le=120)
    color: str | None = None
    bold: bool | None = None
    italic: bool | None = None

    @field_validator("color")
    @classmethod
    def _color(cls, value: str | None) -> str | None:
        if value is not None and not _HEX.match(value):
            raise ValueError("색은 #RRGGBB 형식이어야 합니다.")
        return value


class TextMobileStyle(BaseModel):
    model_config = ConfigDict(extra="forbid")

    size: int | None = Field(None, ge=10, le=120)


class TextStyle(BaseModel):
    model_config = ConfigDict(extra="forbid")

    pc: TextPcStyle | None = None
    mobile: TextMobileStyle | None = None


class SectionStyle(BaseModel):
    model_config = ConfigDict(extra="forbid")

    pc: DeviceStyle | None = None
    tablet: DeviceStyle | None = None
    mobile: DeviceStyle | None = None
    text: dict[str, TextStyle] | None = None

    @field_validator("text")
    @classmethod
    def _text(cls, value: dict[str, TextStyle] | None) -> dict[str, TextStyle] | None:
        if value is None:
            return value
        if len(value) > TEXT_STYLE_MAX:
            raise ValueError(f"글자 스타일은 블록마다 {TEXT_STYLE_MAX}칸까지예요.")
        for path in value:
            if not _FIELD_PATH.match(path):
                raise ValueError("글자 칸 이름 형식이 올바르지 않습니다.")
        return value

    def stored(self) -> dict:
        """저장할 모양 — 빈 칸 · 빈 기기는 뺀다."""
        out: dict = {}
        for device in ("pc", "tablet", "mobile"):
            values = getattr(self, device)
            if values is None:
                continue
            kept = values.model_dump(exclude_none=True)
            if kept:
                out[device] = kept
        text: dict = {}
        for path, entry in (self.text or {}).items():
            kept_entry = {
                part: values
                for part, values in entry.model_dump(exclude_none=True).items()
                if values
            }
            if kept_entry:
                text[path] = kept_entry
        if text:
            out["text"] = text
        return out


class SectionStyleUpdate(BaseModel):
    style: SectionStyle
