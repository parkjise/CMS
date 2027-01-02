"""페이지 전체 움직임 (T-415, 스튜디오 기획 16.5 · 16.8 의 5)

- pages.motion: 공개된 부드러운 스크롤 · 한 화면씩 넘기기 · 진행 막대 · 섹션 사이 넘어가기
- pages.motion_draft: 스튜디오에서 고쳤지만 아직 그 페이지 [발행] 전인 값

둘 다 비어 있으면 움직임 없음 — 예전 페이지는 그대로 보인다.

Revision ID: 0094
Revises: 0093
"""

from collections.abc import Sequence

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision: str = "0094"
down_revision: str | None = "0093"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

_COLUMNS = ("motion", "motion_draft")


def upgrade() -> None:
    for column in _COLUMNS:
        op.add_column("pages", sa.Column(column, postgresql.JSONB(), nullable=True))


def downgrade() -> None:
    for column in reversed(_COLUMNS):
        op.drop_column("pages", column)
