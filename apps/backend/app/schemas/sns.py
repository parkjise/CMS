import re
import uuid
from datetime import datetime
from typing import Literal
from urllib.parse import urlsplit

from pydantic import BaseModel, EmailStr, field_validator

# 카카오톡 플로팅 버튼 위치 (T-038-A, 기획서 AD-03)
FloatingPosition = Literal["BOTTOM_RIGHT", "BOTTOM_LEFT"]

_PHONE_RE = re.compile(r"^01[0-9]-?\d{3,4}-?\d{4}$")


URL_FORMAT_ERROR = "https://를 포함한 전체 주소를 입력해 주세요."


def _validate_url(v: str | None) -> str | None:
    """http · https 주소인지, 호스트가 있는지 (SNS 기획서 4.1, T-331).
    앞뒤 공백은 지우고, 공백만 있으면 빈 값(= 지우기)."""
    if v is None:
        return v
    v = v.strip()
    if v == "":
        return v
    try:
        parts = urlsplit(v)
    except ValueError:
        raise ValueError(URL_FORMAT_ERROR) from None
    if parts.scheme not in ("http", "https") or not parts.hostname or " " in v:
        raise ValueError(URL_FORMAT_ERROR)
    return v


class SnsSettingsUpdate(BaseModel):
    kakao_url: str | None = None
    instagram_url: str | None = None
    facebook_url: str | None = None
    youtube_url: str | None = None
    blog_url: str | None = None
    naver_url: str | None = None
    # 노출 위치 — None 이면 바꾸지 않음
    show_in_footer: bool | None = None
    show_floating: bool | None = None
    floating_position: FloatingPosition | None = None

    @field_validator(
        "kakao_url",
        "instagram_url",
        "facebook_url",
        "youtube_url",
        "blog_url",
        "naver_url",
        mode="before",
    )
    @classmethod
    def validate_url(cls, v: str | None) -> str | None:
        return _validate_url(v)


class SnsSettingsResponse(BaseModel):
    id: uuid.UUID
    tenant_id: uuid.UUID
    kakao_url: str | None
    instagram_url: str | None
    facebook_url: str | None
    youtube_url: str | None
    blog_url: str | None
    naver_url: str | None
    show_in_footer: bool
    show_floating: bool
    floating_position: FloatingPosition
    updated_at: datetime

    model_config = {"from_attributes": True}


class TestUrlRequest(BaseModel):
    url: str

    @field_validator("url")
    @classmethod
    def validate_url(cls, v: str) -> str:
        checked = _validate_url(v)
        if not checked:
            raise ValueError(URL_FORMAT_ERROR)
        return checked


class TestUrlResponse(BaseModel):
    url: str
    is_valid: bool


def _normalize_phone(v: str | None) -> str | None:
    if v is None or v == "":
        return None
    if not _PHONE_RE.match(v):
        raise ValueError(
            "휴대폰 번호는 010-XXXX-XXXX 형식이어야 합니다 (예: 010-1234-5678)."
        )
    digits = re.sub(r"\D", "", v)
    return f"{digits[:3]}-{digits[3:-4]}-{digits[-4:]}"


class NotificationSettingsUpdate(BaseModel):
    alimtalk_enabled: bool | None = None
    sms_enabled: bool | None = None
    email_enabled: bool | None = None
    recipient_phone: str | None = None
    recipient_email: EmailStr | None = None
    # 번호를 바꾸거나 인증할 때 — /phone/verify 로 인증 완료한 id (T-204)
    phone_verification_id: uuid.UUID | None = None

    @field_validator("recipient_phone", mode="before")
    @classmethod
    def validate_phone(cls, v: str | None) -> str | None:
        return _normalize_phone(v)


class NotificationSettingsResponse(BaseModel):
    id: uuid.UUID
    tenant_id: uuid.UUID
    alimtalk_enabled: bool
    sms_enabled: bool
    email_enabled: bool
    recipient_phone: str | None
    recipient_phone_verified_at: datetime | None = None
    recipient_email: str | None
    monthly_kakao_count: int
    updated_at: datetime

    model_config = {"from_attributes": True}


class NotificationTestResponse(BaseModel):
    sent: bool
    channels: list[str]
    message: str


class AlertPhoneSendRequest(BaseModel):
    """알림 받을 번호 인증번호 발송 (T-204)."""

    phone: str

    @field_validator("phone", mode="before")
    @classmethod
    def validate_phone(cls, v: str) -> str:
        phone = _normalize_phone(v)
        if phone is None:
            raise ValueError("휴대폰 번호를 입력해주세요.")
        return phone


class SnsLimitResponse(BaseModel):
    """요금제별 등록 가능한 채널 수 — 입력 중에 '2 / 2개'로 보여 준다 (T-331)"""

    plan: str
    channel_limit: int
