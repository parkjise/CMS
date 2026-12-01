"""페이지 대표 주소 canonical (T-268, 계획서 v2.0 V3-04 · 원본 PM-02 고급 탭)

- pages.canonical_url — 비면 사이트 대표 주소 + 페이지 경로 (기존 T-129 규칙)

Revision ID: 0069
Revises: 0068
"""

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = "0069"
down_revision: str | None = "0068"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column("pages", sa.Column("canonical_url", sa.String(500), nullable=True))


def downgrade() -> None:
    op.drop_column("pages", "canonical_url")
