"""구글 서치 콘솔 연결 (T-316)."""

from datetime import datetime

from pydantic import BaseModel, Field


class SearchConsoleStatus(BaseModel):
    # 운영사가 구글 OAuth 키를 넣었는지 (test 모드는 항상 True)
    configured: bool
    test_mode: bool
    connected: bool
    # SITE_REQUIRED · CONNECTED · REAUTH_REQUIRED
    status: str | None = None
    google_email: str | None = None
    site_url: str | None = None
    last_synced_at: datetime | None = None
    last_error: str | None = None


class SearchConsoleStart(BaseModel):
    auth_url: str


class SearchConsoleSite(BaseModel):
    site_url: str
    permission: str | None = None
    # 홈페이지 주소를 포함하는 사이트
    recommended: bool


class SearchConsoleSites(BaseModel):
    sites: list[SearchConsoleSite]
    homepage_url: str


class SearchConsoleSiteChoose(BaseModel):
    site_url: str = Field(min_length=1, max_length=500)


class SearchConsoleSyncResult(BaseModel):
    saved: int
