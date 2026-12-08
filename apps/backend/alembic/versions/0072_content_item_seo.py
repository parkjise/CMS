"""콘텐츠 SEO 메타 (T-279, 계획서 v2.0 V3-15 · 원본 CM-02 'SEO 메타')

- content_items.seo — {title, description, image, noindex}. 비어 있으면 {} 이고
  홈페이지는 콘텐츠 제목 · 요약 · 대표 사진을 쓴다. 기존 콘텐츠는 모두 {}

Revision ID: 0072
Revises: 0071
"""

from collections.abc import Sequence

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision: str = "0072"
down_revision: str | None = "0071"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "content_items",
        sa.Column(
            "seo",
            postgresql.JSONB(),
            nullable=False,
            server_default=sa.text("'{}'::jsonb"),
        ),
    )


def downgrade() -> None:
    op.drop_column("content_items", "seo")
