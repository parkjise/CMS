"""떠 있는 요소 위치 (T-379, 스튜디오 기획 5장 · 7장)

- site_settings.floating_layout: 공개된 퀵메뉴 · 떠 있는 버튼 위치 (PC · 휴대폰)
- site_settings.floating_draft: 스튜디오에서 옮겼지만 아직 [공개] 전인 값
- popups.layout · popups.layout_draft: 팝업 위치 · 크기 · 휴대폰 모양, 공개본 · 초안

모두 비어 있으면 템플릿 기본 자리 — 예전 사이트는 그대로 보인다.

Revision ID: 0091
Revises: 0090
"""

from collections.abc import Sequence

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision: str = "0091"
down_revision: str | None = "0090"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

_COLUMNS = (
    ("site_settings", "floating_layout"),
    ("site_settings", "floating_draft"),
    ("popups", "layout"),
    ("popups", "layout_draft"),
)


def upgrade() -> None:
    for table, column in _COLUMNS:
        op.add_column(table, sa.Column(column, postgresql.JSONB(), nullable=True))


def downgrade() -> None:
    for table, column in reversed(_COLUMNS):
        op.drop_column(table, column)
