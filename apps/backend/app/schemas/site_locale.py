"""사이트 언어 · 언어 버전 (T-284, CM-08).

`/site-settings/locales` · `/pages/{id}/translations`
"""

import uuid

from pydantic import BaseModel, ConfigDict, Field


class SiteLocale(BaseModel):
    code: str
    label: str
    is_default: bool
    is_on: bool
    # 언어 홈 (/{slug}/{code}) — 켠 적이 없으면 없음
    home_page_id: uuid.UUID | None = None
    home_public: bool = False
    page_count: int = 0


class SiteLocalesView(BaseModel):
    # 다국어 페이지 스위치 (SITE_LANGUAGES)
    enabled: bool
    default_locale: str
    locales: list[SiteLocale]


class SiteLocalesUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    locales: list[str] = Field(max_length=10)


class PageTranslation(BaseModel):
    id: uuid.UUID
    page_key: str
    title: str
    locale: str
    label: str
    is_public: bool
    is_original: bool


class PageTranslationCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    locale: str = Field(max_length=5)
