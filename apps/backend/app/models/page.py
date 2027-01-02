"""페이지 · 주소 이동 기록 (T-237, 페이지 관리 기획서 PART C 1번).

템플릿 기본 페이지(TEMPLATE)와 고객이 직접 만든 페이지(CUSTOM)를 함께 둔다.
섹션은 sections.page_key 로 이 표의 page_key 에 이어진다.
"""

import uuid
from datetime import datetime

from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, String
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base, SoftDeleteMixin, TimestampMixin


class Page(Base, TimestampMixin, SoftDeleteMixin):
    __tablename__ = "pages"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    tenant_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("tenants.id"), nullable=False, index=True
    )
    # 주소 — /{slug}/{page_key}. 휴지통 · 다른 템플릿 페이지를 포함해 사업체 안에서 하나
    # 직접 만든 페이지는 상위 주소를 포함한 경로 (T-267, 예: about/team)
    page_key: Mapped[str] = mapped_column(String(200), nullable=False)
    title: Mapped[str] = mapped_column(String(30), nullable=False)
    # TEMPLATE | CUSTOM
    origin: Mapped[str] = mapped_column(String(10), nullable=False)
    # 메뉴 묶음 (1단계) — 주소에는 들어가지 않는다
    parent_key: Mapped[str | None] = mapped_column(String(200), nullable=True)
    show_in_menu: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    is_public: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    display_order: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    # 비면 사이트 SEO 값
    seo_title: Mapped[str | None] = mapped_column(String(60), nullable=True)
    seo_description: Mapped[str | None] = mapped_column(String(160), nullable=True)
    og_image_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    noindex: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    # 고급 — 대표 주소 (T-268, 원본 PM-02). 비면 사이트 대표 주소 + 페이지 경로
    canonical_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    # 접근 권한 (T-305, PM-02) — PUBLIC · MEMBERS(로그인 회원) · PASSWORD
    access_level: Mapped[str] = mapped_column(
        String(10), nullable=False, default="PUBLIC", server_default="PUBLIC"
    )
    # PASSWORD 일 때만 — bcrypt
    access_password_hash: Mapped[str | None] = mapped_column(String(255), nullable=True)
    # 언어 (T-284, CM-08) — 기본 언어 ko 는 지금 주소, 다른 언어는 page_key 가 {lang}/…
    locale: Mapped[str] = mapped_column(
        String(5), nullable=False, default="ko", server_default="ko"
    )
    # 원문 페이지 — 같은 페이지의 언어 버전끼리 (hreflang)
    source_page_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("pages.id", ondelete="SET NULL"), nullable=True
    )
    # 페이지 전체 움직임 (T-415, 스튜디오 기획 16.5) — 공개본 · [발행] 전 초안.
    # 초안이 None 이면 고친 것 없음 (schemas/page_motion)
    # none_as_null — None 을 JSON null 이 아닌 빈 칸으로 (초안 없음 찾기)
    motion: Mapped[dict | None] = mapped_column(JSONB(none_as_null=True), nullable=True)
    motion_draft: Mapped[dict | None] = mapped_column(
        JSONB(none_as_null=True), nullable=True
    )
    # 목록의 수정자 (T-267, 원본 PM-01)
    updated_by: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )


class PageRedirect(Base, TimestampMixin):
    """주소를 바꾸면 이전 주소 → 새 주소 (공개 라우트 301 은 T-242)."""

    __tablename__ = "page_redirects"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    tenant_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("tenants.id"), nullable=False, index=True
    )
    from_key: Mapped[str] = mapped_column(String(200), nullable=False)
    to_key: Mapped[str] = mapped_column(String(200), nullable=False)


class PageVersion(Base, TimestampMixin):
    """페이지 한 장의 섹션 · 칸 스냅샷 (T-265, 원본 PM-06 · PART C `page_versions`)."""

    __tablename__ = "page_versions"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    tenant_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("tenants.id", ondelete="CASCADE"), nullable=False
    )
    page_key: Mapped[str] = mapped_column(String(200), nullable=False)
    version: Mapped[int] = mapped_column(Integer, nullable=False)
    layout: Mapped[list] = mapped_column(JSONB, nullable=False, default=list)
    # migration · auto · publish · rollback
    source: Mapped[str] = mapped_column(String(20), nullable=False)
    memo: Mapped[str | None] = mapped_column(String(200), nullable=True)
    author_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )


class PagePublication(Base, TimestampMixin):
    """발행 · 발행 취소 기록 (T-265) — 페이지마다 가장 최근 행이 지금 공개 상태."""

    __tablename__ = "page_publications"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    tenant_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("tenants.id", ondelete="CASCADE"), nullable=False
    )
    page_key: Mapped[str] = mapped_column(String(200), nullable=False)
    version_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("page_versions.id", ondelete="CASCADE"),
        nullable=True,
    )
    # PUBLISHED · UNPUBLISHED · SCHEDULED
    status: Mapped[str] = mapped_column(String(20), nullable=False)
    publish_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    published_by: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    memo: Mapped[str | None] = mapped_column(String(200), nullable=True)
