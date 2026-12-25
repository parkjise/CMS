"""홈페이지 팝업 (T-299) — `/site-settings/popups` · 공개 사이트 `popups`."""

import re
import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.schemas.floating import MAX_POPUPS, PopupLayout

# 사진: 올린 파일 · 공용 경로
# 링크: 웹 주소 · 사이트 안 주소 · 전화 (스크립트 주소 막음)
_IMAGE = re.compile(r"^(https?://|/(?!/))[^\s<>\"']{1,499}$", re.IGNORECASE)
_LINK = re.compile(r"^(https?://|/(?!/)|#|tel:)[^\s<>\"']{0,499}$", re.IGNORECASE)

# 팝업 수 한도 MAX_POPUPS 는 schemas/floating 에 — 위치 초안 한도와 같게


class PopupBase(BaseModel):
    model_config = ConfigDict(extra="forbid")

    title: str = Field(min_length=1, max_length=100)
    image_url: str = Field(max_length=500)
    link_url: str | None = Field(default=None, max_length=500)
    new_window: bool = False
    starts_at: datetime | None = None
    ends_at: datetime | None = None
    is_active: bool = True

    @field_validator("title")
    @classmethod
    def _strip_title(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("팝업 이름을 입력해 주세요.")
        return value

    @field_validator("image_url")
    @classmethod
    def _check_image(cls, value: str) -> str:
        if not _IMAGE.match(value.strip()):
            raise ValueError("팝업 사진을 올려 주세요.")
        return value.strip()

    @field_validator("link_url")
    @classmethod
    def _check_link(cls, value: str | None) -> str | None:
        if value is None or not value.strip():
            return None
        if not _LINK.match(value.strip()):
            raise ValueError(
                "링크는 https:// 로 시작하는 주소나 / 로 시작하는 "
                "사이트 안 주소만 쓸 수 있어요."
            )
        return value.strip()

    @field_validator("starts_at", "ends_at")
    @classmethod
    def _need_timezone(cls, value: datetime | None) -> datetime | None:
        if value is not None and value.tzinfo is None:
            raise ValueError("시각에 시간대가 필요합니다.")
        return value

    @model_validator(mode="after")
    def _check_period(self) -> "PopupBase":
        if self.starts_at and self.ends_at and self.ends_at <= self.starts_at:
            raise ValueError("끝나는 시각은 시작 시각보다 뒤여야 해요.")
        return self


class PopupCreate(PopupBase):
    pass


class PopupUpdate(PopupBase):
    pass


class PopupOrderUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    ids: list[uuid.UUID] = Field(max_length=MAX_POPUPS)


class PopupResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    title: str
    image_url: str
    link_url: str | None
    new_window: bool
    starts_at: datetime | None
    ends_at: datetime | None
    display_order: int
    is_active: bool
    # 공개된 위치 (T-379) — 고치기는 스튜디오 · /site-settings/floating
    layout: PopupLayout | None = None
    created_at: datetime
    updated_at: datetime


class PublicPopupResponse(BaseModel):
    """공개 사이트 — 켜져 있고 끝나지 않은 팝업.

    시작 전 팝업도 담아 홈페이지가 시각으로 고른다
    (사이트 캐시가 시작 시각을 넘겨도 맞게).
    """

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    title: str
    image_url: str
    link_url: str | None
    new_window: bool
    starts_at: datetime | None
    ends_at: datetime | None
    # 위치 · 크기 · 휴대폰 모양 (T-379) — 비면 가운데 · 보통 · 휴대폰 가운데
    layout: PopupLayout | None = None
