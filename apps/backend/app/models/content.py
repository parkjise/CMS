"""독립 콘텐츠 관리 (T-253, 콘텐츠 관리 기획서 4장).

게시판과 다른 '홈페이지에 들어갈 정보' — 관리자만 쓰고 섹션으로 보여 준다.
칸 종류 · 값 검사는 게시판 칸(board_field)과 함께 쓴다.
"""

import uuid
from datetime import datetime
from typing import Any

from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, String, Text, text, true
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base, SoftDeleteMixin, TimestampMixin

STATUS_DRAFT = "DRAFT"
STATUS_PUBLISHED = "PUBLISHED"


def _id() -> Mapped[uuid.UUID]:
    return mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)


def _tenant() -> Mapped[uuid.UUID]:
    return mapped_column(
        UUID(as_uuid=True), ForeignKey("tenants.id"), nullable=False, index=True
    )


class ContentType(Base, TimestampMixin, SoftDeleteMixin):
    """콘텐츠 유형 (CM-03) — 서비스 · FAQ · 연혁 · 팀 …"""

    __tablename__ = "content_types"

    id: Mapped[uuid.UUID] = _id()
    tenant_id: Mapped[uuid.UUID] = _tenant()
    # 휴지통을 포함해 사업체 안에서 하나 — 공개 API 주소에 쓴다
    type_key: Mapped[str] = mapped_column(String(40), nullable=False)
    name: Mapped[str] = mapped_column(String(40), nullable=False)
    description: Mapped[str] = mapped_column(String(200), nullable=False, default="")
    # 시작용 유형에서 만들었으면 그 키 (content_presets)
    preset_key: Mapped[str | None] = mapped_column(String(30), nullable=True)
    display_order: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    # 끈 유형은 새 콘텐츠를 만들 수 없고 홈페이지에 보이지 않는다 (T-277)
    is_active: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=True, server_default=true()
    )
    # 칸 구성 버전 (T-278, 원본 PART C `schema_version`) — 칸 구성이 바뀔 때마다 +1
    schema_version: Mapped[int] = mapped_column(
        Integer, nullable=False, default=1, server_default="1"
    )


class ContentTypeField(Base, TimestampMixin, SoftDeleteMixin):
    """유형의 칸 — 모양은 BoardField 와 같고 값은 ContentItem.data[field_key]."""

    __tablename__ = "content_type_fields"

    id: Mapped[uuid.UUID] = _id()
    tenant_id: Mapped[uuid.UUID] = _tenant()
    type_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("content_types.id"), nullable=False
    )
    field_key: Mapped[str] = mapped_column(String(50), nullable=False)
    label: Mapped[str] = mapped_column(String(50), nullable=False)
    field_type: Mapped[str] = mapped_column(String(20), nullable=False)
    is_required: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    help_text: Mapped[str] = mapped_column(String(200), nullable=False, default="")
    placeholder: Mapped[str] = mapped_column(String(100), nullable=False, default="")
    default_value: Mapped[Any] = mapped_column(JSONB(none_as_null=True), nullable=True)
    # {choices: [{value, label}], min, max} — 타입에 따라 쓰는 값만
    field_options: Mapped[dict[str, Any]] = mapped_column(
        JSONB, nullable=False, default=dict
    )
    display_order: Mapped[int] = mapped_column(Integer, nullable=False, default=0)


class ContentCategory(Base, TimestampMixin, SoftDeleteMixin):
    """유형별 카테고리 (CM-05) — 2단계."""

    __tablename__ = "content_categories"

    id: Mapped[uuid.UUID] = _id()
    tenant_id: Mapped[uuid.UUID] = _tenant()
    type_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("content_types.id"), nullable=False
    )
    parent_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("content_categories.id"), nullable=True
    )
    name: Mapped[str] = mapped_column(String(30), nullable=False)
    display_order: Mapped[int] = mapped_column(Integer, nullable=False, default=0)


class ContentItem(Base, TimestampMixin, SoftDeleteMixin):
    """콘텐츠 항목 (CM-01 · 02) — 공개(PUBLISHED)만 홈페이지에 나온다."""

    __tablename__ = "content_items"

    id: Mapped[uuid.UUID] = _id()
    tenant_id: Mapped[uuid.UUID] = _tenant()
    type_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("content_types.id"), nullable=False
    )
    category_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("content_categories.id"), nullable=True
    )
    title: Mapped[str] = mapped_column(String(100), nullable=False)
    summary: Mapped[str] = mapped_column(String(300), nullable=False, default="")
    body: Mapped[list[dict[str, Any]] | None] = mapped_column(
        JSONB(none_as_null=True), nullable=True
    )
    data: Mapped[dict[str, Any]] = mapped_column(JSONB, nullable=False, default=dict)
    thumbnail_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    # SEO 메타 (T-279, CM-02) — {title, description, image, noindex}, 빈 값은 키 없음
    seo: Mapped[dict[str, Any]] = mapped_column(
        JSONB, nullable=False, default=dict, server_default=text("'{}'::jsonb")
    )
    status: Mapped[str] = mapped_column(
        String(10), nullable=False, default=STATUS_DRAFT
    )
    published_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    display_order: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    # 지금 내용 · 공개된 내용 버전 (T-266, 원본 CM-07 '공개 버전과 새 초안 분리')
    current_version_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("content_versions.id", ondelete="SET NULL", use_alter=True),
        nullable=True,
    )
    published_version_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("content_versions.id", ondelete="SET NULL", use_alter=True),
        nullable=True,
    )
    # 번역 (T-285, CM-08 ②) — 원문은 ko · source 없음, 번역은 원문 · 그때 본 원문 버전
    locale: Mapped[str] = mapped_column(
        String(5), nullable=False, default="ko", server_default="ko"
    )
    source_item_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("content_items.id", ondelete="SET NULL"),
        nullable=True,
    )
    source_version_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("content_versions.id", ondelete="SET NULL", use_alter=True),
        nullable=True,
    )
    created_by: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id"), nullable=True
    )
    updated_by: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id"), nullable=True
    )


class ContentTag(Base, TimestampMixin, SoftDeleteMixin):
    """사업체 공통 태그 (CM-05) — 같은 이름(대소문자 무시)은 하나."""

    __tablename__ = "content_tags"

    id: Mapped[uuid.UUID] = _id()
    tenant_id: Mapped[uuid.UUID] = _tenant()
    name: Mapped[str] = mapped_column(String(30), nullable=False)


class ContentItemTag(Base, TimestampMixin):
    """항목 ↔ 태그."""

    __tablename__ = "content_item_tags"

    id: Mapped[uuid.UUID] = _id()
    tenant_id: Mapped[uuid.UUID] = _tenant()
    item_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("content_items.id"), nullable=False
    )
    tag_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("content_tags.id"), nullable=False
    )


class ContentBlock(Base, TimestampMixin, SoftDeleteMixin):
    """공통 블록 (T-260, CM-04) — 여러 페이지가 함께 쓰는 섹션 값 한 벌.

    참조형 섹션(sections.block_id)은 블록 값과 같게 유지된다 — 한 곳을 고치면 모두.
    """

    __tablename__ = "content_blocks"

    id: Mapped[uuid.UUID] = _id()
    tenant_id: Mapped[uuid.UUID] = _tenant()
    name: Mapped[str] = mapped_column(String(40), nullable=False)
    section_type: Mapped[str] = mapped_column(String(50), nullable=False)
    # [{field_key, field_value, value_type}]
    settings: Mapped[list[dict[str, Any]]] = mapped_column(
        JSONB, nullable=False, default=list
    )


class ContentBlockVersion(Base, TimestampMixin):
    """공통 블록 스냅샷 (T-280, CM-04 '버전') — 블록마다 1부터.

    source: migration · create · edit · section · rename · rollback
    """

    __tablename__ = "content_block_versions"

    id: Mapped[uuid.UUID] = _id()
    tenant_id: Mapped[uuid.UUID] = _tenant()
    block_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("content_blocks.id", ondelete="CASCADE"),
        nullable=False,
    )
    version: Mapped[int] = mapped_column(Integer, nullable=False)
    name: Mapped[str] = mapped_column(String(40), nullable=False)
    settings: Mapped[list[dict[str, Any]]] = mapped_column(JSONB, nullable=False)
    source: Mapped[str] = mapped_column(String(20), nullable=False)
    memo: Mapped[str | None] = mapped_column(String(200), nullable=True)
    author_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )


class ContentVersion(Base, TimestampMixin):
    """콘텐츠 항목 한 건의 내용 스냅샷 (T-266, 원본 PART C `content_versions`).

    data: {title, summary, body, data, thumbnail_url, category_id, tag_ids}.
    번호는 항목마다 1부터.
    """

    __tablename__ = "content_versions"

    id: Mapped[uuid.UUID] = _id()
    tenant_id: Mapped[uuid.UUID] = _tenant()
    item_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("content_items.id", ondelete="CASCADE"),
        nullable=False,
    )
    version: Mapped[int] = mapped_column(Integer, nullable=False)
    data: Mapped[dict[str, Any]] = mapped_column(JSONB, nullable=False)
    # migration · save · autosave · publish · rollback
    source: Mapped[str] = mapped_column(String(20), nullable=False)
    memo: Mapped[str | None] = mapped_column(String(200), nullable=True)
    author_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )


class ContentReference(Base, TimestampMixin, SoftDeleteMixin):
    """섹션 · 블록 → 콘텐츠 유형 · 항목 · 게시판 (T-266, 원본 `content_references`).

    사용 위치 · 원본 변경 영향 · 참조 순환 검사에 쓴다. mapping 은 위젯 자리 ← 유형 칸.
    """

    __tablename__ = "content_references"

    id: Mapped[uuid.UUID] = _id()
    tenant_id: Mapped[uuid.UUID] = _tenant()
    source_kind: Mapped[str] = mapped_column(String(20), nullable=False)
    source_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), nullable=False)
    target_kind: Mapped[str] = mapped_column(String(20), nullable=False)
    target_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), nullable=False)
    mapping: Mapped[dict[str, Any]] = mapped_column(JSONB, nullable=False, default=dict)


class ContentTypeSchema(Base, TimestampMixin):
    """유형 칸 구성 스냅샷 (T-278, CM-03 '스키마 버전') — 유형마다 1부터.

    fields: [{field_key, label, field_type, is_required, field_options, ...}] (칸 순서)
    changes: 바로 앞 버전과 달라진 점 [{kind, field_key, label, ...}]
    """

    __tablename__ = "content_type_schemas"

    id: Mapped[uuid.UUID] = _id()
    tenant_id: Mapped[uuid.UUID] = _tenant()
    type_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("content_types.id", ondelete="CASCADE"),
        nullable=False,
    )
    version: Mapped[int] = mapped_column(Integer, nullable=False)
    fields: Mapped[list[dict[str, Any]]] = mapped_column(JSONB, nullable=False)
    changes: Mapped[list[dict[str, Any]]] = mapped_column(
        JSONB, nullable=False, default=list
    )
    author_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )


class ReviewRequest(Base, TimestampMixin):
    """검토 요청 (T-287, CM-07 ②) — 콘텐츠 · 페이지의 새 초안을 공개하기 전 검토."""

    __tablename__ = "review_requests"

    id: Mapped[uuid.UUID] = _id()
    tenant_id: Mapped[uuid.UUID] = _tenant()
    # content_item · page
    target_kind: Mapped[str] = mapped_column(String(20), nullable=False)
    # 콘텐츠 id 또는 페이지 주소
    target_key: Mapped[str] = mapped_column(String(200), nullable=False)
    target_label: Mapped[str] = mapped_column(String(200), nullable=False)
    version_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("content_versions.id", ondelete="SET NULL"),
        nullable=True,
    )
    # pending · approved · rejected · published · cancelled
    status: Mapped[str] = mapped_column(String(20), nullable=False)
    memo: Mapped[str | None] = mapped_column(String(500), nullable=True)
    requested_by: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    decided_by: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    decided_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )


class ReviewEvent(Base, TimestampMixin):
    """검토 이력 — 요청 · 의견 · 승인 · 반려 · 발행 · 취소."""

    __tablename__ = "review_events"

    id: Mapped[uuid.UUID] = _id()
    tenant_id: Mapped[uuid.UUID] = _tenant()
    request_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("review_requests.id", ondelete="CASCADE"),
        nullable=False,
    )
    action: Mapped[str] = mapped_column(String(20), nullable=False)
    body: Mapped[str | None] = mapped_column(Text, nullable=True)
    author_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )


class ScheduledPublication(Base, TimestampMixin):
    """예약 발행 (T-288, CM-07 ③) — 정한 시각(UTC)에 콘텐츠 · 페이지 발행."""

    __tablename__ = "scheduled_publications"

    id: Mapped[uuid.UUID] = _id()
    tenant_id: Mapped[uuid.UUID] = _tenant()
    target_kind: Mapped[str] = mapped_column(String(20), nullable=False)
    target_key: Mapped[str] = mapped_column(String(200), nullable=False)
    target_label: Mapped[str] = mapped_column(String(200), nullable=False)
    run_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    # 고른 시간대 (화면 표시) — 예: Asia/Seoul
    timezone: Mapped[str] = mapped_column(String(50), nullable=False)
    # scheduled · done · failed · cancelled
    status: Mapped[str] = mapped_column(String(20), nullable=False)
    result: Mapped[str | None] = mapped_column(String(500), nullable=True)
    created_by: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    executed_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
