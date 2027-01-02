"""섹션 디자인 (T-272, 페이지 기획서 PM-04 디자인 탭 · 기기별 스타일).

`sections.style` = {"pc": {...}, "tablet": {...}, "mobile": {...}, "text": {...}}
PC 가 기본, 태블릿 · 휴대폰은 바꾼 칸만 덮어쓴다. 칸 이름 · 범위는 관리자
`lib/styleSchema.ts` · 홈페이지 `lib/widgetStyle.ts` 와 같다.
모르는 칸 · 범위 밖 값은 400 — 홈페이지 CSS 로 그대로 들어가서 엄격하게.

글자 스타일 (T-378b, 스튜디오 기획 4장 텍스트)
`text` = {칸 경로: {"pc": {...}, "mobile": {"size"}}}. 칸 경로는 캔버스 글의
`data-field` 그대로(목록 안이면 `slides.0.title`). 글꼴 · 색 · 굵게 · 기울임은 모든
화면, 크기만 PC · 휴대폰 따로 (휴대폰을 안 정하면 홈페이지가 PC 크기를 줄여 쓴다).

요소 디자인 (T-406, 스튜디오 기획 16.3 — 피그마식 디자인 패널)
같은 `text` 칸에 글 · 사진 · 버튼 요소 모양을 더한다 (사진도 칸 경로로).
모든 화면: 굵기(weight) · 줄 높이 · 글자 사이 · 정렬 · 색(투명도 #RRGGBBAA) · 글 뒤
배경 · 둥글기 · 테두리 · 투명도 · 사진 채우기 · 비율 고정. PC · 휴대폰 따로: 크기 ·
바깥 · 안쪽 여백(네 방향) · 너비 · 높이 — 휴대폰을 안 정하면 PC 값을 쓴다
(크기만 줄여 쓴다).

옮긴 거리 (T-384a, 스튜디오 기획 2장 2번 — 템플릿 안 글 · 버튼)
`move` = {칸 경로: {"pc": {"x", "y"}, "mobile": {"x", "y"}}}. 원래 자리에서 옮긴
가로 · 세로 px. 휴대폰을 안 정하면 홈페이지가 PC 거리를 화면 폭 비율로 줄여 쓴다.
템플릿을 바꾸면 옮기지 않는다 (칸 자리가 템플릿마다 달라서, 2026-12-26 사용자 결정).

얹은 자리 (T-384b, 스튜디오 기획 2장 2번 — 섹션 위에 얹는 요소)
`groups` = [{"id", "dir": "v"|"h", "gap", "fields": [칸 경로…]}]
— 자동 간격 묶음 (T-408b).
홈페이지가 그린 뒤 재서 칸 사이를 gap 으로 맞춘다. 템플릿을 바꾸면 move 와 함께 지운다.
`place` = {"pc": {"x", "y", "w", "h"}, "mobile": {...}} — 하위 블록
(parent_section_id)에만 의미가 있다. 상위 섹션 왼쪽 위에서 잰 px(PC 는 1440
캔버스 기준), w · h 는 없으면 내용만큼.
휴대폰을 안 정하면 홈페이지가 PC 자리를 화면 폭 비율로 줄여 쓴다.

애니메이션 (T-409, 스튜디오 기획 16.2 애니메이션 설정 창)
`anim` = {칸 경로 또는 "*"(블록 전체): {"kind": "enter" | "scroll", ...}}.
나타날 때(enter): fx 10가지 · trigger(view · load · hover) · dur · delay(ms) · ease ·
dist · repeat. 스크롤에 맞춰(scroll): sfx 6가지 · amt(%) · sdir · smooth.
종류에 안 쓰는 값은 저장하지 않는다. 같은 블록이면 템플릿을 바꿔도 옮긴다(16.9).
AI 디자인 명령으로는 바꾸지 않는다 (2026-12-31 사용자 결정).

마우스 올렸을 때 (T-410, 스튜디오 기획 16.3)
`hover` = {칸 경로: {"lift": 0~40px, "scale": 100~120%, "shadow", "darken": 0~40%}}.
홈페이지는 마우스가 있는 기기에서만. 같은 블록이면 템플릿을 바꿔도 옮긴다
(애니메이션과 같음).
AI 디자인 명령으로는 바꾸지 않는다 (2026-12-31 사용자 결정).

스크롤 장면 (T-415, 스튜디오 기획 16.5)
`scene` = {"kind": 6가지, "len": 1~5화면(고정형), "to": 바뀔 색(배경색), "mobile"}.
블록 전체 값이라 템플릿을 바꿔도 옮긴다(가로로 흘러가기는 새 블록에 목록이 없으면 뺀다).
AI 디자인 명령으로는 바꾸지 않는다 (2027-01-02 사용자 결정).

저장한 스타일 연결 (T-414, schemas/saved_styles)
`text.{칸}.pc.color` · `bg` 에 "@c1"~"@c4", `preset` 에 글자 스타일 이름.

요소 링크 (T-417, 스튜디오 기획 16.3-1)
`link` = {칸 경로: {"kind": ..., 그 종류에 쓰는 값}} — 글 · 사진 · 버튼 전체를 누르면
가는 곳. 종류 8가지: page(페이지 키) · anchor(이 페이지 섹션 id) · url(다른 사이트,
newTab) · tel(비우면 대표 번호) · email · consult(간편상담 창) · file(미디어 주소) ·
post(게시판 주소 이름 + 글 id). 종류에 안 쓰는 값은 저장하지 않는다.
템플릿이 준 주소 칸(*_url)이 있는 버튼은 그 칸을 그대로 쓴다 (스튜디오가 고른다).

블록 모양 (T-387, 스튜디오 기획 13장)
`look` = 템플릿이 정한 모양 이름 (`app/data/templates/{code}.looks.json`). 없으면
지금(기본) 모양. 이 스키마는 형식만 보고, 그 템플릿에 있는 모양인지는
`services/section_look` 가 본다. 디자인 저장(PUT style)은 모양을 바꾸지 않는다 —
모양은 '블록 모양 바꾸기'(PUT look) 하나로만 바꾼다 (사람 · AI 가 같은 명령).
목록 칸 수 · 보일 개수는 기기별 `columns` · `limit`.
"""

import re
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

_HEX = re.compile(r"^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$")
# 요소 색 (T-406) — 투명도까지 #RRGGBBAA
_HEX_ALPHA = re.compile(r"^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$")
# 저장한 색 연결 (T-414, schemas/saved_styles)
_SAVED_COLOR = re.compile(r"^@c[1-4]$")
# 배경 사진 — http(s) 또는 사이트 안 경로, CSS url("") 을 깨는 글자 없이
_IMAGE = re.compile(r"^(?:https?://|/)[^\s\"'()<>\\;{}]{1,499}$")


SLIDE_HEIGHT = (240, 1200)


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
    # 보일 개수 (T-387) — 목록 앞에서부터 이만큼만, 휴대폰은 따로 줄일 수 있다
    limit: int | None = Field(None, ge=1, le=24)
    gap: int | None = Field(None, ge=0, le=80)
    cardBorder: bool | None = None
    cardShadow: Literal["none", "sm", "md", "lg"] | None = None
    cardRadius: int | None = Field(None, ge=0, le=48)
    # 카드 묶음 (T-411, 스튜디오 기획 16.3) — 줄 사이(세로) 간격 · 카드 안 여백 ·
    # 카드 채우기 · 배치(격자 / 세로 목록). gap 은 카드 사이(가로),
    # gapY 가 있으면 줄 사이는 gapY
    gapY: int | None = Field(None, ge=0, le=80)
    cardPad: int | None = Field(None, ge=0, le=64)
    cardBg: str | None = None
    # 슬라이드(T-411c) — 한 번에 보일 수는 columns
    listMode: Literal["grid", "list", "slide"] | None = None
    # 슬라이드 높이 (T-412, 스튜디오 기획 16.4) — 0 은 화면 가득, 아니면 px
    slideHeight: int | None = Field(None, ge=0, le=SLIDE_HEIGHT[1])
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

    @field_validator("slideHeight")
    @classmethod
    def _slide_height(cls, value: int | None) -> int | None:
        if value is not None and value != 0 and value < SLIDE_HEIGHT[0]:
            raise ValueError(f"슬라이드 높이는 {SLIDE_HEIGHT[0]}px 부터예요.")
        return value

    @field_validator("cardBg")
    @classmethod
    def _card_bg(cls, value: str | None) -> str | None:
        if value is not None and not _HEX_ALPHA.match(value):
            raise ValueError("색은 #RRGGBB 또는 #RRGGBBAA 형식이어야 합니다.")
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


SPACE_MAX = 240  # px — 섹션 위아래 여백과 같은 범위
SIZE_MIN = 16
SIZE_WIDTH_MAX = 1440  # px — PC 캔버스 폭
SIZE_HEIGHT_MAX = 4000


class BoxSides(BaseModel):
    """바깥 · 안쪽 여백 네 방향 (T-406) — 위 · 오른쪽 · 아래 · 왼쪽 px."""

    model_config = ConfigDict(extra="forbid")

    t: int | None = Field(None, ge=0, le=SPACE_MAX)
    r: int | None = Field(None, ge=0, le=SPACE_MAX)
    b: int | None = Field(None, ge=0, le=SPACE_MAX)
    l: int | None = Field(None, ge=0, le=SPACE_MAX)  # noqa: E741 — 왼쪽(left)


class DeviceBox(BaseModel):
    """기기마다 다른 요소 값 (T-406) — 크기 · 여백 · 너비 · 높이."""

    model_config = ConfigDict(extra="forbid")

    size: int | None = Field(None, ge=10, le=120)
    margin: BoxSides | None = None
    padding: BoxSides | None = None
    w: int | None = Field(None, ge=SIZE_MIN, le=SIZE_WIDTH_MAX)
    h: int | None = Field(None, ge=SIZE_MIN, le=SIZE_HEIGHT_MAX)


class TextPcStyle(DeviceBox):
    font: TextFont | None = None
    color: str | None = None
    bold: bool | None = None
    italic: bool | None = None
    # 요소 디자인 (T-406) — 모든 화면
    weight: int | None = Field(None, ge=100, le=900, multiple_of=100)
    lineHeight: int | None = Field(None, ge=8, le=240)
    letterSpacing: float | None = Field(None, ge=-10, le=40)
    align: Literal["left", "center", "right"] | None = None
    opacity: int | None = Field(None, ge=0, le=100)
    bg: str | None = None
    radius: int | None = Field(None, ge=0, le=200)
    border: bool | None = None
    fit: Literal["cover", "contain"] | None = None
    ratioLock: bool | None = None
    # 저장한 글자 스타일 연결 (T-414) — 크기 · 굵기 · 글꼴 · 줄 높이 ·
    # 글자 사이 · 색을 따른다
    preset: Literal["title", "heading", "body", "small"] | None = None

    @field_validator("color", "bg")
    @classmethod
    def _color(cls, value: str | None) -> str | None:
        # 저장한 색 연결 (T-414) — "@c1" ~ "@c4"
        if value is not None and not (
            _HEX_ALPHA.match(value) or _SAVED_COLOR.match(value)
        ):
            raise ValueError("색은 #RRGGBB · #RRGGBBAA 또는 저장한 색이어야 합니다.")
        return value


class TextMobileStyle(DeviceBox):
    pass


class TextStyle(BaseModel):
    model_config = ConfigDict(extra="forbid")

    pc: TextPcStyle | None = None
    mobile: TextMobileStyle | None = None


MOVE_LIMIT = 1440  # px — PC 캔버스 폭, 섹션 밖으로는 스튜디오가 막는다
MOVE_MAX = 60
# 확인 필요 칸 수 (T-395)
REVIEW_MAX = 60


class MoveOffset(BaseModel):
    model_config = ConfigDict(extra="forbid")

    x: int = Field(0, ge=-MOVE_LIMIT, le=MOVE_LIMIT)
    y: int = Field(0, ge=-MOVE_LIMIT, le=MOVE_LIMIT)


class FieldMove(BaseModel):
    model_config = ConfigDict(extra="forbid")

    pc: MoveOffset | None = None
    mobile: MoveOffset | None = None


GROUP_MAX = 20  # 블록마다 자동 간격 묶음 수
GROUP_FIELDS_MAX = 20  # 묶음마다 칸 수
GROUP_GAP_MAX = 400  # px — 관리자 간격 입력칸과 같다
_GROUP_ID = re.compile(r"^[a-z0-9]{1,24}$")


class FieldGroup(BaseModel):
    """자동 간격 묶음 (T-408b) — 숨기거나 글이 길어져도 칸 사이를 gap 으로 지킨다.

    fields 순서대로 놓는다 (맨 앞 칸은 제자리). 칸 하나는 묶음 하나에만.
    """

    model_config = ConfigDict(extra="forbid")

    id: str
    dir: Literal["v", "h"]
    gap: int = Field(ge=0, le=GROUP_GAP_MAX)
    fields: list[str] = Field(min_length=2, max_length=GROUP_FIELDS_MAX)

    @field_validator("id")
    @classmethod
    def _id(cls, value: str) -> str:
        if not _GROUP_ID.match(value):
            raise ValueError("묶음 이름 형식이 올바르지 않습니다.")
        return value

    @field_validator("fields")
    @classmethod
    def _fields(cls, value: list[str]) -> list[str]:
        for path in value:
            if not _FIELD_PATH.match(path):
                raise ValueError("글자 칸 이름 형식이 올바르지 않습니다.")
        if len(set(value)) != len(value):
            raise ValueError("묶음에 같은 칸이 두 번 들어 있어요.")
        return value


PLACE_LEFT = 1440  # px — 가로는 PC 캔버스 폭 안
PLACE_TOP = 4000  # px — 세로는 섹션이 늘어나니 넉넉히
PLACE_MIN_SIZE = 16


class PlaceBox(BaseModel):
    model_config = ConfigDict(extra="forbid")

    x: int = Field(0, ge=-PLACE_LEFT, le=PLACE_LEFT)
    y: int = Field(0, ge=-PLACE_TOP, le=PLACE_TOP)
    w: int | None = Field(None, ge=PLACE_MIN_SIZE, le=PLACE_LEFT)
    h: int | None = Field(None, ge=PLACE_MIN_SIZE, le=PLACE_TOP)


class Place(BaseModel):
    model_config = ConfigDict(extra="forbid")

    pc: PlaceBox | None = None
    mobile: PlaceBox | None = None


HOVER_MAX = 60


class ElementHover(BaseModel):
    """마우스 올렸을 때 모양 (T-410) — 떠오르기 · 커지기 · 그림자 · 진하게."""

    model_config = ConfigDict(extra="forbid")

    lift: int = Field(0, ge=0, le=40)
    scale: int = Field(100, ge=100, le=120)
    shadow: bool = False
    darken: int = Field(0, ge=0, le=40)


ANIM_MAX = 60
ANIM_ALL = "*"  # 블록 전체 (섹션)
ANIM_FX = ("fade", "up", "down", "left", "right", "zoom", "blur", "flip", "type", "pop")
ANIM_SFX = ("parallax", "fadein", "grow", "slide", "rotate", "stick")
ANIM_TIME_MAX = 2000  # ms — 길이 · 늦게 시작
_ANIM_USES: dict[str, tuple[str, ...]] = {
    "enter": ("fx", "trigger", "dur", "delay", "ease", "dist", "repeat"),
    "scroll": ("sfx", "amt", "sdir", "smooth"),
}
ANIM_MSG_NEED = "효과를 골라 주세요."


class ElementAnim(BaseModel):
    """애니메이션 하나 (T-409) — 나타날 때 또는 스크롤에 맞춰."""

    model_config = ConfigDict(extra="forbid")

    kind: Literal["enter", "scroll"]
    fx: (
        Literal[
            "fade", "up", "down", "left", "right", "zoom", "blur", "flip", "type", "pop"
        ]
        | None
    ) = None
    trigger: Literal["view", "load", "hover"] = "view"
    dur: int = Field(700, ge=200, le=ANIM_TIME_MAX)
    delay: int = Field(0, ge=0, le=ANIM_TIME_MAX)
    ease: Literal["out", "inout", "linear", "bounce"] = "out"
    dist: Literal["short", "mid", "long"] = "mid"
    repeat: Literal["once", "every"] = "once"
    sfx: Literal["parallax", "fadein", "grow", "slide", "rotate", "stick"] | None = None
    amt: int = Field(40, ge=10, le=100)
    sdir: Literal["up", "down", "left", "right"] = "up"
    smooth: bool = True

    @model_validator(mode="after")
    def _effect(self) -> "ElementAnim":
        if (self.fx if self.kind == "enter" else self.sfx) is None:
            raise ValueError(ANIM_MSG_NEED)
        return self

    def stored(self) -> dict:
        """종류에 쓰는 값만 — 다른 종류로 바꾸고 남은 값은 버린다."""
        out: dict = {"kind": self.kind}
        for name in _ANIM_USES[self.kind]:
            out[name] = getattr(self, name)
        return out


LINK_MAX = 60
LINK_KINDS = ("page", "anchor", "url", "tel", "email", "consult", "file", "post")
# 사이트 페이지 키 (pageLinks.ts PAGE_LINK 와 같다) · 게시판 주소 이름
_LINK_PAGE = re.compile(r"^[a-z0-9][a-z0-9/-]{0,99}$")
_LINK_BOARD = re.compile(r"^[a-z0-9][a-z0-9-]{0,49}$")
_LINK_URL = re.compile(r"^https?://[^\s<>\"']{1,2000}$", re.IGNORECASE)
# 미디어 파일 — 업로드 주소(https) 또는 사이트 안 경로
_LINK_FILE = re.compile(r"^(?:https?://|/(?!/))[^\s<>\"']{1,2000}$", re.IGNORECASE)
_LINK_TEL = re.compile(r"^\+?[0-9][0-9 ()-]{1,19}$")
_LINK_EMAIL = re.compile(r"^[^@\s<>\"']{1,64}@[^@\s<>\"']{1,190}\.[A-Za-z]{2,24}$")
# 종류마다 꼭 있어야 하는 값 · 쓰는 값
_LINK_NEEDS: dict[str, tuple[str, ...]] = {
    "page": ("page",),
    "anchor": ("section",),
    "url": ("url",),
    "tel": (),
    "email": ("email",),
    "consult": (),
    "file": ("url",),
    "post": ("board", "post"),
}
_LINK_USES: dict[str, tuple[str, ...]] = {
    **_LINK_NEEDS,
    "url": ("url", "newTab"),
    "tel": ("tel",),
}
LINK_MSG_NEED = "링크 가는 곳을 골라 주세요."
LINK_MSG_FORMAT = "링크 주소 형식이 올바르지 않습니다."


class ElementLink(BaseModel):
    model_config = ConfigDict(extra="forbid")

    kind: Literal["page", "anchor", "url", "tel", "email", "consult", "file", "post"]
    page: str | None = Field(None, max_length=100)
    section: UUID | None = None
    url: str | None = Field(None, max_length=2000)
    newTab: bool | None = None  # noqa: N815 — 다른 스타일 값과 같은 낙타 표기
    tel: str | None = Field(None, max_length=20)
    email: str | None = Field(None, max_length=254)
    board: str | None = Field(None, max_length=50)
    post: UUID | None = None

    @model_validator(mode="after")
    def _kind_values(self) -> "ElementLink":
        for name in _LINK_NEEDS[self.kind]:
            value = getattr(self, name)
            if value is None or (isinstance(value, str) and not value.strip()):
                raise ValueError(LINK_MSG_NEED)
        checks: dict[str, re.Pattern[str]] = {
            "page": _LINK_PAGE,
            "board": _LINK_BOARD,
            "email": _LINK_EMAIL,
        }
        checks["url"] = _LINK_FILE if self.kind == "file" else _LINK_URL
        if self.tel:
            checks["tel"] = _LINK_TEL
        for name in _LINK_USES[self.kind]:
            pattern = checks.get(name)
            value = getattr(self, name)
            if pattern is not None and isinstance(value, str):
                if not pattern.match(value.strip()):
                    raise ValueError(LINK_MSG_FORMAT)
        return self

    def stored(self) -> dict:
        """종류에 쓰는 값만 — 다른 종류로 바꾸고 남은 값은 버린다."""
        out: dict = {"kind": self.kind}
        for name in _LINK_USES[self.kind]:
            value = getattr(self, name)
            if value is None or value == "":
                continue
            out[name] = (
                str(value)
                if isinstance(value, UUID)
                else value.strip()
                if isinstance(value, str)
                else value
            )
        return out


def _check_paths(value: dict | None, limit: int, label: str) -> None:
    if value is None:
        return
    if len(value) > limit:
        raise ValueError(f"{label}은 블록마다 {limit}칸까지예요.")
    for path in value:
        if not _FIELD_PATH.match(path):
            raise ValueError("글자 칸 이름 형식이 올바르지 않습니다.")


def _drop_empty(values: dict) -> dict:
    """비운 묶음(바깥 · 안쪽 여백 {})을 뺀 값."""
    return {k: v for k, v in values.items() if not (isinstance(v, dict) and not v)}


# 모양 이름 — 영문 소문자 · 숫자 · 붙임표 (CSS 클래스 이름에 들어간다)
LOOK_KEY = re.compile(r"^[a-z][a-z0-9-]{0,29}$")


def check_look_key(value: str | None) -> str | None:
    if value is not None and not LOOK_KEY.match(value):
        raise ValueError("모양 이름 형식이 올바르지 않습니다.")
    return value


# 카드 하나 (T-411) — 목록 안 몇 번째(0부터)
CARD_MAX = 50
CARD_GAP = (40, 400)


SLIDE_AUTO_MAX = 15


class CardSlide(BaseModel):
    """카드 묶음 슬라이드 — 넘기기 · 표시 (T-411c).

    템플릿 원래 슬라이드도 이 값만 쓴다.
    """

    model_config = ConfigDict(extra="forbid")

    # 옆으로 밀기 · 서서히(한 번에 하나)
    fx: Literal["slide", "fade"] = "slide"
    # 저절로 넘기기 — 몇 초마다, 0 은 끔
    auto: int = Field(0, ge=0, le=SLIDE_AUTO_MAX)
    arrows: bool = True
    dots: bool = True
    # 끝나면 처음으로
    loop: bool = True
    # 손 · 마우스로 끌어 넘기기
    drag: bool = True


class CardsStyle(BaseModel):
    """카드 묶음 전체 — 마우스 올렸을 때 · 차례로 나타나기 · 슬라이드 (T-411)."""

    model_config = ConfigDict(extra="forbid")

    hover: ElementHover | None = None
    anim: ElementAnim | None = None
    # 카드마다 차례로 — 한 장씩 gap(ms) 만큼 늦게
    stagger: bool = True
    gap: int = Field(120, ge=CARD_GAP[0], le=CARD_GAP[1])
    slide: CardSlide | None = None

    @field_validator("anim")
    @classmethod
    def _enter(cls, value: ElementAnim | None) -> ElementAnim | None:
        if value is not None and value.kind != "enter":
            raise ValueError("카드 묶음은 나타날 때 효과만 써요.")
        return value

    def stored(self) -> dict:
        out: dict = {}
        if self.hover:
            out["hover"] = self.hover.model_dump()
        if self.anim:
            out["anim"] = self.anim.stored()
            out["stagger"] = self.stagger
            out["gap"] = self.gap
        if self.slide:
            out["slide"] = self.slide.model_dump()
        return out


class CardStyle(BaseModel):
    """카드 하나만 — 배경 · 테두리 · 둥글기 · 숨기기 (T-411)."""

    model_config = ConfigDict(extra="forbid")

    bg: str | None = None
    border: bool | None = None
    radius: int | None = Field(None, ge=0, le=48)
    hidden: bool | None = None

    @field_validator("bg")
    @classmethod
    def _bg(cls, value: str | None) -> str | None:
        if value is not None and not _HEX_ALPHA.match(value):
            raise ValueError("색은 #RRGGBB 또는 #RRGGBBAA 형식이어야 합니다.")
        return value


_CARD_INDEX = re.compile(r"^(?:0|[1-9]\d?)$")


SLIDE_SPEED = (200, 2000)
SLIDE_TEXT_GAP = (0, 800)


class Slideshow(BaseModel):
    """장이 여러 개인 섹션 슬라이드 설정 (T-412, 스튜디오 기획 16.4).

    비운 값은 템플릿 처음 값을 쓴다 — 다이나 메인 비주얼 · 브랜드 소개 사진 ·
    올리바 메인 사진이 읽는다.
    """

    model_config = ConfigDict(extra="forbid")

    # 옆으로 밀기 · 서서히 · 커지며 · 아래에서 덮기 · 돌려 넘기기 · 천천히 다가가기
    fx: Literal["slide", "fade", "zoom", "cover", "flip", "kenburns"] | None = None
    # 넘어가는 빠르기 (ms)
    speed: int | None = Field(None, ge=SLIDE_SPEED[0], le=SLIDE_SPEED[1])
    # 저절로 넘기기 — 몇 초마다, 0 은 끔
    auto: int | None = Field(None, ge=0, le=SLIDE_AUTO_MAX)
    # 마우스 올리면 멈추기
    pause: bool | None = None
    drag: bool | None = None
    # 끝나면 처음으로
    loop: bool | None = None
    arrows: Literal["none", "side", "bottom"] | None = None
    # 몇 번째인지 — 점 · 숫자 1/3 · 진행 막대
    pager: Literal["none", "dots", "number", "bar"] | None = None
    # 재생 · 멈춤 단추
    play: bool | None = None
    # 장이 바뀔 때 글 움직임 — 제목 · 설명 · 단추 차례로 (나타날 때 효과만)
    text: ElementAnim | None = None
    textGap: int | None = Field(None, ge=SLIDE_TEXT_GAP[0], le=SLIDE_TEXT_GAP[1])

    @field_validator("text")
    @classmethod
    def _enter(cls, value: ElementAnim | None) -> ElementAnim | None:
        if value is not None and value.kind != "enter":
            raise ValueError("장이 바뀔 때 글은 나타날 때 효과만 써요.")
        return value

    def stored(self) -> dict:
        out = self.model_dump(exclude_none=True, exclude={"text"})
        if self.text:
            out["text"] = self.text.stored()
        return out


SCENE_LEN = (1, 5)
SceneKind = Literal["pin", "horizontal", "zoomout", "bgchange", "reveal", "count"]
# 머무는 길이(화면 수)를 쓰는 장면 — 화면에 고정한다
PINNED_SCENES = ("pin", "horizontal", "zoomout")


class SectionScene(BaseModel):
    """섹션 스크롤 장면 (T-415, 스튜디오 기획 16.5).

    - pin 화면에 고정하고 안의 것 차례로 · horizontal 가로로 흘러가기 ·
      zoomout 커지며 다음 섹션으로 — `len` 머무는 길이(1~5화면)
    - bgchange 배경색 바뀌기 — `to` 바뀔 색
    - reveal 글이 한 줄씩 · count 숫자가 올라가기
    - `mobile` — 휴대폰에서도 그대로 (처음엔 꺼짐:
      고정형은 서서히 나타나기로 바꿔 보인다)
    """

    model_config = ConfigDict(extra="forbid")

    kind: SceneKind
    len: int | None = Field(None, ge=SCENE_LEN[0], le=SCENE_LEN[1])
    to: str | None = None
    mobile: bool | None = None

    @field_validator("to")
    @classmethod
    def _to(cls, value: str | None) -> str | None:
        if value is not None and not _HEX_ALPHA.match(value):
            raise ValueError("바뀔 색은 #RRGGBB · #RRGGBBAA 여야 합니다.")
        return value

    def stored(self) -> dict:
        """종류에 안 쓰는 값은 뺀다 — 고정형은 길이(없으면 2), 배경색은 색."""
        out: dict = {"kind": self.kind}
        if self.kind in PINNED_SCENES:
            out["len"] = self.len or 2
        if self.kind == "bgchange":
            out["to"] = self.to or "#0f172a"
        if self.mobile:
            out["mobile"] = True
        return out


class SectionStyle(BaseModel):
    model_config = ConfigDict(extra="forbid")

    pc: DeviceStyle | None = None
    tablet: DeviceStyle | None = None
    mobile: DeviceStyle | None = None
    text: dict[str, TextStyle] | None = None
    move: dict[str, FieldMove] | None = None
    groups: list[FieldGroup] | None = Field(None, max_length=GROUP_MAX)
    place: Place | None = None
    link: dict[str, ElementLink] | None = None
    anim: dict[str, ElementAnim] | None = None
    hover: dict[str, ElementHover] | None = None
    cards: CardsStyle | None = None
    card: dict[str, CardStyle] | None = None
    slideshow: Slideshow | None = None
    scene: SectionScene | None = None
    look: str | None = None
    # 확인 필요 칸 (T-395 처음 만들기 · 14.3) — "*" 는 블록 전체.
    # 디자인 저장으로는 바뀌지 않는다 (지우기는 T-396 [확인했어요])
    review: list[str] | None = Field(None, max_length=REVIEW_MAX)

    @field_validator("look")
    @classmethod
    def _look(cls, value: str | None) -> str | None:
        return check_look_key(value)

    @field_validator("text")
    @classmethod
    def _text(cls, value: dict[str, TextStyle] | None) -> dict[str, TextStyle] | None:
        _check_paths(value, TEXT_STYLE_MAX, "글자 스타일")
        return value

    @field_validator("move")
    @classmethod
    def _move(cls, value: dict[str, FieldMove] | None) -> dict[str, FieldMove] | None:
        _check_paths(value, MOVE_MAX, "옮긴 글")
        return value

    @field_validator("groups")
    @classmethod
    def _groups(cls, value: list[FieldGroup] | None) -> list[FieldGroup] | None:
        seen_ids: set[str] = set()
        seen_fields: set[str] = set()
        for group in value or []:
            if group.id in seen_ids:
                raise ValueError("같은 이름의 묶음이 두 개예요.")
            seen_ids.add(group.id)
            if seen_fields & set(group.fields):
                raise ValueError("칸 하나는 묶음 하나에만 넣을 수 있어요.")
            seen_fields.update(group.fields)
        return value

    @field_validator("link")
    @classmethod
    def _link(
        cls, value: dict[str, ElementLink] | None
    ) -> dict[str, ElementLink] | None:
        _check_paths(value, LINK_MAX, "링크")
        return value

    @field_validator("anim")
    @classmethod
    def _anim(
        cls, value: dict[str, ElementAnim] | None
    ) -> dict[str, ElementAnim] | None:
        if value is not None:
            # "*" 는 블록 전체 — 나머지는 글자 칸 경로
            _check_paths(
                {k: v for k, v in value.items() if k != ANIM_ALL},
                ANIM_MAX,
                "애니메이션",
            )
        return value

    @field_validator("hover")
    @classmethod
    def _hover(
        cls, value: dict[str, ElementHover] | None
    ) -> dict[str, ElementHover] | None:
        _check_paths(value, HOVER_MAX, "마우스 올렸을 때 모양")
        return value

    @field_validator("card")
    @classmethod
    def _card(cls, value: dict[str, CardStyle] | None) -> dict[str, CardStyle] | None:
        for key in value or {}:
            if not _CARD_INDEX.match(key) or int(key) >= CARD_MAX:
                raise ValueError("카드 번호가 올바르지 않습니다.")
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
            # 비운 여백 묶음({}) 까지 뺀다 (T-406)
            kept_entry = {
                part: kept
                for part, values in entry.model_dump(exclude_none=True).items()
                if (kept := _drop_empty(values))
            }
            if kept_entry:
                text[path] = kept_entry
        if text:
            out["text"] = text
        move: dict = {}
        for path, moved in (self.move or {}).items():
            kept_move: dict = {}
            # PC 0 · 0 은 원래 자리라 뺀다. 휴대폰 0 · 0 은 "휴대폰은 그대로" 라 남김
            if moved.pc is not None and (moved.pc.x or moved.pc.y):
                kept_move["pc"] = moved.pc.model_dump()
            if moved.mobile is not None:
                kept_move["mobile"] = moved.mobile.model_dump()
            if kept_move:
                move[path] = kept_move
        if move:
            out["move"] = move
        if self.groups:
            out["groups"] = [g.model_dump() for g in self.groups]
        if self.place is not None:
            place = self.place.model_dump(exclude_none=True)
            if place:
                out["place"] = place
        if self.link:
            out["link"] = {path: link.stored() for path, link in self.link.items()}
        if self.anim:
            out["anim"] = {path: anim.stored() for path, anim in self.anim.items()}
        if self.hover:
            out["hover"] = {path: h.model_dump() for path, h in self.hover.items()}
        if self.cards and (cards := self.cards.stored()):
            out["cards"] = cards
        card = {
            key: kept
            for key, one in (self.card or {}).items()
            if (kept := one.model_dump(exclude_none=True))
        }
        if card:
            out["card"] = card
        if self.slideshow and (show := self.slideshow.stored()):
            out["slideshow"] = show
        if self.scene is not None:
            out["scene"] = self.scene.stored()
        if self.look:
            out["look"] = self.look
        if self.review:
            out["review"] = self.review
        return out


class SectionStyleUpdate(BaseModel):
    style: SectionStyle


class SectionLookUpdate(BaseModel):
    """PUT /sections/{id}/look — 모양 이름, null 이면 기본 모양 (T-387)"""

    model_config = ConfigDict(extra="forbid")

    look: str | None = None

    @field_validator("look")
    @classmethod
    def _look(cls, value: str | None) -> str | None:
        return check_look_key(value)


class LookTagsOut(BaseModel):
    """모양 설명표 — 분위기(luxe · warm · clean) · 사진 비중 · 어울리는 업종"""

    mood: str | None = None
    photo: str | None = None
    industries: list[str] = []


class LookOptionOut(BaseModel):
    key: str
    label: str = ""
    tags: LookTagsOut = LookTagsOut()


class LookGroupOut(BaseModel):
    default: str
    looks: list[LookOptionOut]


class TemplateLooksResponse(BaseModel):
    """GET /sections/looks — 지금 템플릿의 블록 · 헤더 · 푸터 모양 (T-388).

    blocks 의 종류는 섹션 종류, 코드형 블록은 "CONTENT_BLOCK:{layout}".
    고를 모양이 없는 템플릿이면 code 만 있고 나머지는 비어 있다.
    """

    code: str | None = None
    blocks: dict[str, LookGroupOut] = {}
    header: LookGroupOut | None = None
    footer: LookGroupOut | None = None
