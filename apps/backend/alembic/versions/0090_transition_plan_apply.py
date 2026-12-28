"""템플릿 전환안 적용 기록 (T-363, 전환 기획서 6.2 · 6.3)

- apply_key: 중복 방지 키 — 같은 키로 다시 보내면 앞 결과를 돌려준다
- applied_at: 적용한 시각
- history_id: 이 적용으로 남긴 되돌리기 이력 (template_change_history.id) —
  되돌리면 이력이 지워지므로 외래 키는 걸지 않는다

Revision ID: 0090
Revises: 0089
"""

from collections.abc import Sequence

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision: str = "0090"
down_revision: str | None = "0089"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

TABLE = "template_transition_plans"


def upgrade() -> None:
    op.add_column(TABLE, sa.Column("apply_key", sa.String(100), nullable=True))
    op.add_column(
        TABLE, sa.Column("applied_at", sa.DateTime(timezone=True), nullable=True)
    )
    op.add_column(
        TABLE,
        sa.Column("history_id", postgresql.UUID(as_uuid=True), nullable=True),
    )


def downgrade() -> None:
    op.drop_column(TABLE, "history_id")
    op.drop_column(TABLE, "applied_at")
    op.drop_column(TABLE, "apply_key")
