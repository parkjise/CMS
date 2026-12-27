"""내 디자인 (T-389, 스튜디오 기획 13장) — 꾸민 블록을 저장해 둔 한 벌.

블록의 글 · 사진(칸 값)과 디자인(모양 · 색 · 칸 수 · 옮긴 거리)을 그대로 담는다.
다시 넣으면 따로 고칠 수 있는 새 블록이 된다 — 공통 블록(T-260)처럼 이어지지 않는다.
저장한 템플릿에서만 넣을 수 있다 (기획 10장 — 다른 템플릿 블록 섞기 안 함).
"""

import uuid
from typing import Any

from sqlalchemy import ForeignKey, String
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base, SoftDeleteMixin, TimestampMixin


class SavedDesign(Base, TimestampMixin, SoftDeleteMixin):
    __tablename__ = "saved_designs"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    tenant_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("tenants.id"), nullable=False, index=True
    )
    template_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("templates.id", ondelete="CASCADE"),
        nullable=False,
    )
    name: Mapped[str] = mapped_column(String(40), nullable=False)
    section_type: Mapped[str] = mapped_column(String(50), nullable=False)
    # 코드형 블록 배치 (layout 칸) — 없으면 None
    variant: Mapped[str | None] = mapped_column(String(80), nullable=True)
    # [{field_key, field_value, value_type}]
    settings: Mapped[list[dict[str, Any]]] = mapped_column(
        JSONB, nullable=False, default=list
    )
    style: Mapped[dict[str, Any]] = mapped_column(JSONB, nullable=False, default=dict)
