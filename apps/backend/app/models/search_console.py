"""구글 서치 콘솔 연결 · 일별 검색 데이터 (T-316, 계획서 v2.0 G-5 · 원본 CM-09).

- search_console_connections: 사업체마다 하나 — 고객이 자기 구글 계정으로 준 권한.
  refresh token 은 암호화해 저장(`core/crypto`), 연결을 끊으면 토큰을 지우고 deleted_at.
- search_console_daily: 날짜마다 합계 · 많이 본 검색어 · 페이지의
  노출 · 클릭 · 평균 순위.
  숫자만 — 구글이 주는 집계값 그대로, 방문자 개인 정보 없음.
"""

import uuid
from datetime import date, datetime

from sqlalchemy import (
    Date,
    DateTime,
    Float,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
    text,
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base, SoftDeleteMixin, TimestampMixin

# 연결 상태
# 구글 계정은 연결 — 서치 콘솔 사이트를 아직 안 고름
STATUS_SITE_REQUIRED = "SITE_REQUIRED"
STATUS_CONNECTED = "CONNECTED"
STATUS_REAUTH_REQUIRED = "REAUTH_REQUIRED"  # 고객이 구글에서 권한을 거둠 · 토큰 만료

# 일별 데이터 종류
KIND_TOTAL = "total"
KIND_QUERY = "query"
KIND_PAGE = "page"


class SearchConsoleConnection(Base, TimestampMixin, SoftDeleteMixin):
    __tablename__ = "search_console_connections"
    __table_args__ = (
        # 끊지 않은 연결은 사업체마다 하나
        Index(
            "uq_search_console_connections_tenant",
            "tenant_id",
            unique=True,
            postgresql_where=text("deleted_at IS NULL"),
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    tenant_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), nullable=False)
    google_email: Mapped[str | None] = mapped_column(String(320), nullable=True)
    # enc:v1:… — 끊으면 NULL
    refresh_token: Mapped[str | None] = mapped_column(Text, nullable=True)
    # 서치 콘솔 사이트 (https://… 주소 접두어 또는 sc-domain:…)
    site_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    status: Mapped[str] = mapped_column(String(30), nullable=False)
    connected_by: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), nullable=True
    )
    last_synced_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    last_error: Mapped[str | None] = mapped_column(String(500), nullable=True)


class SearchConsoleDaily(Base, TimestampMixin):
    __tablename__ = "search_console_daily"
    __table_args__ = (
        UniqueConstraint(
            "tenant_id", "date", "kind", "key", name="uq_search_console_daily_key"
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    tenant_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), nullable=False)
    date: Mapped[date] = mapped_column(Date, nullable=False)
    # total · query · page — total 은 key ''
    kind: Mapped[str] = mapped_column(String(10), nullable=False)
    key: Mapped[str] = mapped_column(String(500), nullable=False)
    impressions: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    clicks: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    # 구글이 주는 평균 순위 (노출 가중)
    position: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
