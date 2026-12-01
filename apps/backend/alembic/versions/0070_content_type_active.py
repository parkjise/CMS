"""콘텐츠 유형 켜기/끄기 (T-277, 계획서 v2.0 V3-13 · 원본 CM-03 '비활성화')

- content_types.is_active — 끈 유형은 새 콘텐츠를 만들 수 없고 홈페이지에 보이지 않는다.
  데이터는 그대로 두고 다시 켜면 돌아온다. 기존 유형은 모두 켜짐

Revision ID: 0070
Revises: 0069
"""

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = "0070"
down_revision: str | None = "0069"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "content_types",
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true()),
    )


def downgrade() -> None:
    op.drop_column("content_types", "is_active")
