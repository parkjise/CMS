"""저장한 스타일 (T-414, 스튜디오 기획 16.3 · 16.8 의 4)

- site_settings.saved_styles: 공개된 색 4개 · 글자 스타일 4개
- site_settings.saved_styles_draft: 스튜디오에서 고쳤지만 아직 [발행] 전인 값

둘 다 비어 있으면 아직 안 만든 것 — 예전 사이트는 그대로 보인다.

Revision ID: 0093
Revises: 0092
"""

from collections.abc import Sequence

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision: str = "0093"
down_revision: str | None = "0092"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

_COLUMNS = ("saved_styles", "saved_styles_draft")


def upgrade() -> None:
    for column in _COLUMNS:
        op.add_column(
            "site_settings", sa.Column(column, postgresql.JSONB(), nullable=True)
        )


def downgrade() -> None:
    for column in reversed(_COLUMNS):
        op.drop_column("site_settings", column)
