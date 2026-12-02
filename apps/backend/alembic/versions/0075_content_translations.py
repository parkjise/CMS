"""콘텐츠 번역 (T-285, 계획서 v2.0 V3-21 · 원본 CM-08 ②)

- content_items.locale: 그 콘텐츠의 언어 (기존은 모두 ko — 원문)
- content_items.source_item_id: 번역이면 원문 콘텐츠 (원문을 지우면 NULL)
- content_items.source_version_id: 번역할 때 본 원문 버전 — 원문이 그 뒤 바뀌면
  '번역 갱신 필요' (바뀐 칸은 두 버전 스냅샷을 비교)
- 원문 · 언어마다 번역은 하나 (휴지통 밖)

Revision ID: 0075
Revises: 0074
"""

from collections.abc import Sequence

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision: str = "0075"
down_revision: str | None = "0074"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "content_items",
        sa.Column(
            "locale", sa.String(5), nullable=False, server_default=sa.text("'ko'")
        ),
    )
    op.add_column(
        "content_items",
        sa.Column(
            "source_item_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("content_items.id", ondelete="SET NULL"),
            nullable=True,
        ),
    )
    op.add_column(
        "content_items",
        sa.Column(
            "source_version_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("content_versions.id", ondelete="SET NULL"),
            nullable=True,
        ),
    )
    op.create_index(
        "ix_content_items_source", "content_items", ["tenant_id", "source_item_id"]
    )
    op.create_index(
        "uq_content_items_translation",
        "content_items",
        ["source_item_id", "locale"],
        unique=True,
        postgresql_where=sa.text("deleted_at IS NULL AND source_item_id IS NOT NULL"),
    )


def downgrade() -> None:
    op.drop_index("uq_content_items_translation", table_name="content_items")
    op.drop_index("ix_content_items_source", table_name="content_items")
    op.drop_column("content_items", "source_version_id")
    op.drop_column("content_items", "source_item_id")
    op.drop_column("content_items", "locale")
