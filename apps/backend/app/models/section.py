import uuid
from typing import TYPE_CHECKING, Any

from sqlalchemy import (
    Boolean,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
    text,
)
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, SoftDeleteMixin, TimestampMixin

if TYPE_CHECKING:
    from app.models.tenant import Tenant


class Section(Base, TimestampMixin, SoftDeleteMixin):
    __tablename__ = "sections"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    tenant_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("tenants.id"), nullable=False, index=True
    )
    section_type: Mapped[str] = mapped_column(String(50), nullable=False)
    label: Mapped[str] = mapped_column(String(100), nullable=False)
    display_order: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    # 섹션이 속한 페이지 ('home' | 'about' …) — 코드형 템플릿 서브 페이지 (기획서 11.9)
    page_key: Mapped[str] = mapped_column(
        String(200), nullable=False, default="home", server_default="home"
    )
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    # 섹션을 만든 코드형 템플릿 (T-307, 기획서 11.12) — 테마형 · 연결 섹션은 None
    template_code: Mapped[str | None] = mapped_column(String(50), nullable=True)
    # 템플릿을 바꿀 때 보관한 섹션 — deleted_at 도 채워 둔다. 그 템플릿으로 돌아오면
    # 되살린다 (고객이 지운 섹션은 False 라 되살리지 않는다)
    archived: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False, server_default=text("false")
    )
    # 공통 블록(참조형)으로 쓰는 섹션 (T-260) — 블록을 고치면 값이 함께 바뀐다
    block_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("content_blocks.id"), nullable=True
    )
    # 위젯 저장 분리 (T-266, 원본 PM-04) — props 는 section_settings 그대로
    # style: 디자인 {pc: {...}, tablet: {...}, mobile: {...}}
    style: Mapped[dict[str, Any]] = mapped_column(
        JSONB, nullable=False, default=dict, server_default=text("'{}'::jsonb")
    )
    # data_source: 입력 방식 · 연결 대상 · 필터 · 정렬 · 개수 · 필드 매핑 (V3-18)
    data_source: Mapped[dict[str, Any] | None] = mapped_column(JSONB, nullable=True)
    schema_version: Mapped[int] = mapped_column(
        Integer, nullable=False, default=1, server_default=text("1")
    )
    # 섹션 안 위젯 계층 (V3-06)
    parent_section_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("sections.id", ondelete="SET NULL"),
        nullable=True,
    )

    # 템플릿 전환 때 이 블록을 만든 원본 블록 (T-359) — 공통 블록으로 바꾼 사본 ·
    # 새 템플릿 블록으로 옮긴 사본. 원래 템플릿으로 돌아가면 이 값으로 사본을 찾는다
    source_section_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey(
            "sections.id", name="fk_sections_source_section", ondelete="SET NULL"
        ),
        nullable=True,
    )

    tenant: Mapped["Tenant"] = relationship(
        "Tenant", back_populates="sections", lazy="noload"
    )
    settings: Mapped[list["SectionSetting"]] = relationship(
        "SectionSetting",
        back_populates="section",
        cascade="all, delete-orphan",
        lazy="noload",
    )


class SectionSetting(Base, TimestampMixin):
    __tablename__ = "section_settings"
    __table_args__ = (
        UniqueConstraint("section_id", "field_key", name="uq_section_settings_field"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    tenant_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), nullable=False, index=True
    )
    section_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("sections.id"), nullable=False, index=True
    )
    field_key: Mapped[str] = mapped_column(String(100), nullable=False)
    field_value: Mapped[str | None] = mapped_column(Text, nullable=True)
    value_type: Mapped[str] = mapped_column(
        String(20), nullable=False, default="STRING"
    )
    # 템플릿 샘플 값 그대로면 true — 고객이 한 번이라도 저장하면 false (기획서 11.8)
    is_sample: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False, server_default="false"
    )

    section: Mapped["Section"] = relationship(
        "Section", back_populates="settings", lazy="noload"
    )
