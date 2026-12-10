"""페이지 접근 권한 (T-305, Phase 27 — 와이어프레임 PM-02 '공개 및 접근 권한').

pages 에 access_level(PUBLIC · MEMBERS · PASSWORD) 과 비밀번호 해시를 더한다.
기존 페이지는 모두 PUBLIC — 지금과 같이 누구나 본다.

Revision ID: 0083
Revises: 0082
Create Date: 2026-12-10
"""

import sqlalchemy as sa

from alembic import op

revision: str = "0083"
down_revision: str | None = "0082"
branch_labels = None
depends_on = None

_CHECK = "ck_pages_access_level"


def upgrade() -> None:
    op.add_column(
        "pages",
        sa.Column(
            "access_level",
            sa.String(length=10),
            nullable=False,
            server_default="PUBLIC",
        ),
    )
    op.add_column(
        "pages",
        sa.Column("access_password_hash", sa.String(length=255), nullable=True),
    )
    op.create_check_constraint(
        _CHECK, "pages", "access_level IN ('PUBLIC', 'MEMBERS', 'PASSWORD')"
    )


def downgrade() -> None:
    op.drop_constraint(_CHECK, "pages", type_="check")
    op.drop_column("pages", "access_password_hash")
    op.drop_column("pages", "access_level")
