"""떠 있는 요소 위치 (T-379, 스튜디오 기획 5장 · 7장).

퀵메뉴 · 떠 있는 버튼은 사이트 설정에, 팝업은 팝업마다 저장한다.
위치는 가장자리 기준 — "오른쪽에서 24px, 위에서 40%" — 이라 화면 크기가 달라도
같은 느낌의 자리에 있다. PC · 휴대폰을 따로 두고, 비면 템플릿 기본 자리다.
스튜디오에서 옮기면 초안에만 들어가고 [공개]를 눌러야 홈페이지에 나온다.
"""

import re
import uuid
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.schemas.section_style import check_look_key

_COLOR = re.compile(r"^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$")

# 사업체마다 팝업 수 한도 — 홈페이지에 한꺼번에 넘기는 장수 (schemas/popup 도 씀)
MAX_POPUPS = 20
# 가장자리에서 거리 — px 는 화면 밖으로 크게 넘지 않게, % 는 0 ~ 100
MAX_OFFSET_PX = 2000
MAX_HIDDEN_PAGES = 200
_PAGE_KEY = re.compile(r"^[a-z0-9]+(?:[-/][a-z0-9]+)*$")
# 상담 · 예약 · 직접 링크 — page:{주소} · 웹 주소 · 사이트 안 주소 (스크립트 막음)
_SITE_LINK = re.compile(
    r"^(page:[a-z0-9]+(?:[-/][a-z0-9]+)*|https?://[^\s<>\"']{1,490}|/(?!/)[^\s<>\"']{0,490})$",
    re.IGNORECASE,
)

XEdge = Literal["left", "center", "right"]
YEdge = Literal["top", "middle", "bottom"]
Unit = Literal["px", "%"]

# quick_menu: 퀵메뉴 / buttons: 떠 있는 버튼 묶음(grouped 일 때)
# kakao · top · call · consult: 버튼 하나씩 (묶음을 풀었을 때)
FloatingKey = Literal["quick_menu", "buttons", "kakao", "top", "call", "consult"]
PopupSize = Literal["small", "medium", "large"]
# 휴대폰 팝업은 자유 배치하지 않는다 — 가운데 또는 아래에서 올라오는 시트
PopupMobile = Literal["center", "sheet"]

MSG_PERCENT = "% 거리는 0 에서 100 사이여야 해요."
MSG_PAGE_KEY = "숨길 페이지 주소가 올바르지 않아요."
MSG_CONSULT_LINK = "상담 버튼 링크는 사이트 페이지나 https:// 주소만 쓸 수 있어요."
MSG_QUICK_LINK = "퀵메뉴 링크는 사이트 페이지나 https:// 주소만 쓸 수 있어요."
MSG_QUICK_NEEDS_LINK = "예약 · 직접 링크 버튼은 열 곳을 골라 주세요."
MSG_QUICK_NEEDS_LABEL = "직접 링크 버튼은 이름을 넣어 주세요."
MSG_QUICK_DUPLICATE = "같은 버튼을 두 번 넣을 수 없어요."

# 퀵메뉴 버튼 (T-380b) — 상담(간편상담 창) · 예약 · 전화 · 카카오 · 맨 위로 ·
# 오시는 길 · 직접 링크
QuickButtonKey = Literal[
    "consult", "reserve", "call", "kakao", "top", "location", "link"
]
MAX_QUICK_BUTTONS = 8
MAX_QUICK_LABEL = 10


class Placement(BaseModel):
    """가장자리 기준 자리 — 9칸 위치 + 가장자리에서 거리 두 칸 (기획 5.1 7번)."""

    model_config = ConfigDict(extra="forbid")

    x_edge: XEdge = "right"
    x: int = Field(0, ge=0, le=MAX_OFFSET_PX)
    x_unit: Unit = "px"
    y_edge: YEdge = "bottom"
    y: int = Field(0, ge=0, le=MAX_OFFSET_PX)
    y_unit: Unit = "px"

    @model_validator(mode="after")
    def _percent(self) -> "Placement":
        if (self.x_unit == "%" and self.x > 100) or (
            self.y_unit == "%" and self.y > 100
        ):
            raise ValueError(MSG_PERCENT)
        return self


class FloatingItem(BaseModel):
    """퀵메뉴 · 버튼 하나 — 비운 자리는 템플릿 기본, 특정 페이지에서만 숨기기."""

    model_config = ConfigDict(extra="forbid")

    # 켜기 · 끄기 (T-380a) — 비면 템플릿 기본: 카카오는 SNS 노출 설정,
    # 맨 위로는 템플릿마다, 전화 · 상담은 꺼짐
    enabled: bool | None = None
    pc: Placement | None = None
    # 휴대폰에서 옮기기 전까지는 템플릿 기본 자리 (기획 5.1 3번)
    mobile: Placement | None = None
    hidden_pages: list[str] = Field(default_factory=list, max_length=MAX_HIDDEN_PAGES)

    @field_validator("hidden_pages")
    @classmethod
    def _keys(cls, value: list[str]) -> list[str]:
        for key in value:
            if len(key) > 100 or not _PAGE_KEY.match(key):
                raise ValueError(MSG_PAGE_KEY)
        return list(dict.fromkeys(value))


class QuickButton(BaseModel):
    """퀵메뉴 버튼 하나 — 이름을 비우면 템플릿 기본 이름."""

    model_config = ConfigDict(extra="forbid")

    key: QuickButtonKey
    label: str | None = Field(default=None, max_length=MAX_QUICK_LABEL)
    # 예약 · 직접 링크가 여는 곳 — page:{주소} · 외부 주소
    href: str | None = Field(default=None, max_length=500)

    @field_validator("label")
    @classmethod
    def _label(cls, value: str | None) -> str | None:
        return (value or "").strip() or None

    @field_validator("href")
    @classmethod
    def _href(cls, value: str | None) -> str | None:
        if value is None or not value.strip():
            return None
        if not _SITE_LINK.match(value.strip()):
            raise ValueError(MSG_QUICK_LINK)
        return value.strip()

    @model_validator(mode="after")
    def _needs(self) -> "QuickButton":
        if self.key in ("reserve", "link") and not self.href:
            raise ValueError(MSG_QUICK_NEEDS_LINK)
        if self.key == "link" and not self.label:
            raise ValueError(MSG_QUICK_NEEDS_LABEL)
        return self


class QuickMenuConfig(BaseModel):
    """퀵메뉴에 넣을 버튼 · 순서 · 방향 (T-380b, 기획 5.2) — 비면 템플릿 기본 구성."""

    model_config = ConfigDict(extra="forbid")

    direction: Literal["vertical", "horizontal"] = "vertical"
    buttons: list[QuickButton] = Field(min_length=1, max_length=MAX_QUICK_BUTTONS)

    @model_validator(mode="after")
    def _unique(self) -> "QuickMenuConfig":
        keys = [b.key for b in self.buttons if b.key != "link"]
        if len(keys) != len(set(keys)):
            raise ValueError(MSG_QUICK_DUPLICATE)
        return self


class ChromeLooks(BaseModel):
    """헤더 · 푸터 모양 (T-387, 스튜디오 기획 13장) — 비면 템플릿 기본 모양.

    모든 페이지가 함께 바뀌어 스튜디오가 확인 창을 띄운다. 그 템플릿에 있는 모양인지는
    services/section_look.check_chrome 이 본다.
    """

    model_config = ConfigDict(extra="forbid")

    header: str | None = None
    footer: str | None = None

    @field_validator("header", "footer")
    @classmethod
    def _key(cls, value: str | None) -> str | None:
        return check_look_key(value)


MSG_COLOR = "색은 #RRGGBB 또는 #RRGGBBAA 로 넣어 주세요."
MSG_NOTICE_LINK = "안내 띠 링크는 사이트 페이지나 https:// 주소만 쓸 수 있어요."
HEADER_HEIGHT = (40, 160)
HEADER_MOBILE_HEIGHT = (40, 120)
HEADER_MARGIN_MAX = 60
HEADER_LOGO = (16, 120)
MAX_NOTICE_TEXT = 80


def _color(value: str | None) -> str | None:
    if value is None or value == "":
        return None
    if not _COLOR.match(value):
        raise ValueError(MSG_COLOR)
    return value


class HeaderNotice(BaseModel):
    """헤더 위 안내 띠 (T-413a) — 글이 비면 띠 없음."""

    model_config = ConfigDict(extra="forbid")

    text: str = Field(default="", max_length=MAX_NOTICE_TEXT)
    bg: str | None = None
    color: str | None = None
    href: str | None = Field(default=None, max_length=500)

    @field_validator("text")
    @classmethod
    def _text(cls, value: str) -> str:
        return " ".join(value.split())

    @field_validator("bg", "color")
    @classmethod
    def _colors(cls, value: str | None) -> str | None:
        return _color(value)

    @field_validator("href")
    @classmethod
    def _href(cls, value: str | None) -> str | None:
        if value is None or not value.strip():
            return None
        if not _SITE_LINK.match(value.strip()):
            raise ValueError(MSG_NOTICE_LINK)
        return value.strip()


class HeaderStyle(BaseModel):
    """헤더 디자인 (T-413a, 스튜디오 기획 16.6) — 사이트 공통, 비운 값은 템플릿 처음 값.

    템플릿을 바꿔도 남는다 (모양 이름 `chrome` 과 달리). 템플릿이 못 하는 칸은
    홈페이지가 무시하고 스튜디오가 흐리게 보여 준다.
    """

    model_config = ConfigDict(extra="forbid")

    # 메인 비주얼과 겹치기 · 위로 넣기
    place: Literal["overlap", "above"] | None = None
    # 스크롤해도 따라오기
    sticky: bool | None = None
    # 스크롤한 뒤 배경 · 그림자
    scrolledBg: str | None = None
    scrolledShadow: bool | None = None
    # 둥근 띠 · 가장자리까지 · 안쪽 폭
    shape: Literal["pill", "full", "inner"] | None = None
    height: int | None = Field(None, ge=HEADER_HEIGHT[0], le=HEADER_HEIGHT[1])
    mobileHeight: int | None = Field(
        None, ge=HEADER_MOBILE_HEIGHT[0], le=HEADER_MOBILE_HEIGHT[1]
    )
    # 바깥 여백 (위 · 양옆)
    margin: int | None = Field(None, ge=0, le=HEADER_MARGIN_MAX)
    bg: str | None = None
    color: str | None = None
    menuColor: str | None = None
    # 아래 선
    line: bool | None = None
    shadow: Literal["none", "sm", "md"] | None = None
    logoHeight: int | None = Field(None, ge=HEADER_LOGO[0], le=HEADER_LOGO[1])
    menuAlign: Literal["left", "center", "right"] | None = None
    notice: HeaderNotice | None = None
    # 휴대폰 메뉴 — 옆에서 · 위에서 · 전체 화면
    mobileMenu: Literal["side", "top", "full"] | None = None
    # 처음 나타날 때
    anim: Literal["none", "fade", "down"] | None = None
    # 헤더를 숨길 페이지 (페이지 주소)
    hiddenPages: list[str] = Field(default_factory=list, max_length=MAX_HIDDEN_PAGES)

    @field_validator("scrolledBg", "bg", "color", "menuColor")
    @classmethod
    def _colors(cls, value: str | None) -> str | None:
        return _color(value)

    @field_validator("hiddenPages")
    @classmethod
    def _pages(cls, value: list[str]) -> list[str]:
        for key in value:
            if len(key) > 100 or not _PAGE_KEY.match(key):
                raise ValueError(MSG_PAGE_KEY)
        return list(dict.fromkeys(value))


FooterPart = Literal["terms", "company", "contact", "sns", "copyright"]
DOCK_GAP_MAX = 40


class FooterShow(BaseModel):
    """푸터에 보일 것 (T-413b) — 비우면 보인다."""

    model_config = ConfigDict(extra="forbid")

    terms: bool | None = None
    company: bool | None = None
    contact: bool | None = None
    sns: bool | None = None
    copyright: bool | None = None


class FooterStyle(BaseModel):
    """푸터 디자인 (T-413b, 스튜디오 기획 16.6) — 모양(여러 칸 · 한 줄)은 모양 이름
    `chrome.footer` 그대로. 사이트 공통, 템플릿을 바꿔도 남는다."""

    model_config = ConfigDict(extra="forbid")

    bg: str | None = None
    color: str | None = None
    show: FooterShow | None = None

    @field_validator("bg", "color")
    @classmethod
    def _colors(cls, value: str | None) -> str | None:
        return _color(value)


class DockStyle(BaseModel):
    """떠 있는 버튼 묶음 (T-413b) — 쪽은 지금 자리(`items.*.pc.x_edge`)로 정한다."""

    model_config = ConfigDict(extra="forbid")

    # 버튼 사이 간격
    gap: int | None = Field(None, ge=0, le=DOCK_GAP_MAX)
    # 휴대폰에서 아래 막대로 — 비우면 템플릿 처음 값
    mobileBar: bool | None = None


class FloatingLayout(BaseModel):
    """사이트 공통 — 페이지마다 다르게 하지 않는다 (기획 5.1 6번)."""

    model_config = ConfigDict(extra="forbid")

    # 떠 있는 버튼을 묶음으로 함께 옮긴다 (기본)
    grouped: bool = True
    items: dict[FloatingKey, FloatingItem] = Field(default_factory=dict)
    # 상담 · 예약 버튼이 여는 곳 (T-380a) — page:{주소} · 외부 주소, 비면 버튼 없음
    consult_link: str | None = Field(default=None, max_length=500)
    # 퀵메뉴 버튼 고르기 (T-380b) — 비면 템플릿 기본 구성
    quick_menu: QuickMenuConfig | None = None
    # 헤더 · 푸터 모양 (T-387) — 템플릿을 바꾸면 지운다 (되돌리면 돌아온다)
    chrome: ChromeLooks | None = None
    # 헤더 디자인 (T-413a) — 템플릿을 바꿔도 남는다
    header: HeaderStyle | None = None
    # 푸터 · 떠 있는 버튼 묶음 디자인 (T-413b) — 템플릿을 바꿔도 남는다
    footer: FooterStyle | None = None
    dock: DockStyle | None = None

    @field_validator("consult_link")
    @classmethod
    def _consult(cls, value: str | None) -> str | None:
        if value is None or not value.strip():
            return None
        if not _SITE_LINK.match(value.strip()):
            raise ValueError(MSG_CONSULT_LINK)
        return value.strip()


class PopupLayout(BaseModel):
    """팝업 하나 — PC 는 자유 배치(비우면 가운데), 휴대폰은 가운데 · 시트 (5.3)."""

    model_config = ConfigDict(extra="forbid")

    pc: Placement | None = None
    size: PopupSize = "medium"
    mobile: PopupMobile = "center"


class FloatingDraftUpdate(BaseModel):
    """PUT /site-settings/floating — 스튜디오가 옮긴 값을 초안으로.

    popups 에 넣지 않은 팝업은 초안을 건드리지 않는다.
    """

    model_config = ConfigDict(extra="forbid")

    layout: FloatingLayout
    popups: dict[uuid.UUID, PopupLayout] = Field(
        default_factory=dict, max_length=MAX_POPUPS
    )


class FloatingPopupView(BaseModel):
    id: uuid.UUID
    title: str
    # 스튜디오가 그릴 값 (초안이 있으면 초안) · 공개본
    layout: PopupLayout
    published: PopupLayout | None
    has_draft: bool


class FloatingView(BaseModel):
    """GET /site-settings/floating — 스튜디오용 (초안 우선) + 공개본 + 초안 여부."""

    layout: FloatingLayout
    published: FloatingLayout | None
    # [공개] 확인 창의 "떠 있는 요소 위치 변경됨" (기획 7장)
    has_draft: bool
    popups: list[FloatingPopupView]


class FloatingPublishResponse(BaseModel):
    # 공개본이 실제로 바뀌었는지 — 초안이 공개본과 같으면 False
    changed: bool
