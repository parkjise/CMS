"""페이지 트리 · 여러 단계 주소 · 수정자 (T-267, 계획서 v2.0 V3-03 · 결정 G-6 · 원본 PM-01)

- 직접 만든 페이지 주소 = 상위 페이지 주소 + '/' + slug (예: about/team) — page_key 가 길어진다
- page_key 를 쓰는 칸을 50 → 200 자로: pages(page_key · parent_key) · sections ·
  page_redirects(from_key · to_key)
- pages.updated_by — 목록의 '수정자'

Revision ID: 0068
Revises: 0067
"""

from collections.abc import Sequence

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision: str = "0068"
down_revision: str | None = "0067"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

_COLUMNS = (
    ("pages", "page_key", False),
    ("pages", "parent_key", True),
    ("sections", "page_key", False),
    ("page_redirects", "from_key", False),
    ("page_redirects", "to_key", False),
)


def upgrade() -> None:
    for table, column, nullable in _COLUMNS:
        op.alter_column(
            table,
            column,
            type_=sa.String(200),
            existing_type=sa.String(50),
            existing_nullable=nullable,
        )
    op.add_column(
        "pages",
        sa.Column(
            "updated_by",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="SET NULL"),
            nullable=True,
        ),
    )


def downgrade() -> None:
    op.drop_column("pages", "updated_by")
    for table, column, nullable in _COLUMNS:
        op.alter_column(
            table,
            column,
            type_=sa.String(50),
            existing_type=sa.String(200),
            existing_nullable=nullable,
        )
