"""팀 역할 · 승인 흐름 (T-286, 계획서 v2.0 V3-22 · 원본 CM-07 ① · G-3)

- users.role 허용값에 작성자 TENANT_EDITOR · 검토자 TENANT_REVIEWER · 발행자
  TENANT_PUBLISHER 추가 (관리자 TENANT_ADMIN · 보기 전용 TENANT_VIEWER 그대로)
- site_settings.approval_flow: 승인 흐름 — 켜면 발행은 발행자 · 관리자만
  (끄면 지금처럼 바로 발행, 1인 운영)

Revision ID: 0076
Revises: 0075
"""

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = "0076"
down_revision: str | None = "0075"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

_OLD = ("SUPER_ADMIN", "TENANT_ADMIN", "TENANT_VIEWER")
_NEW = (*_OLD, "TENANT_EDITOR", "TENANT_REVIEWER", "TENANT_PUBLISHER")


def _in(values: tuple[str, ...]) -> str:
    return ", ".join(f"'{v}'" for v in values)


def upgrade() -> None:
    op.drop_constraint("ck_users_role", "users", type_="check")
    op.create_check_constraint("ck_users_role", "users", f"role IN ({_in(_NEW)})")
    op.add_column(
        "site_settings",
        sa.Column(
            "approval_flow",
            sa.Boolean,
            nullable=False,
            server_default=sa.text("false"),
        ),
    )


def downgrade() -> None:
    op.drop_column("site_settings", "approval_flow")
    # 새 역할 계정은 보기 전용으로 — 되돌린 뒤에도 고칠 수 없게 남지 않도록
    op.execute(
        "UPDATE users SET role = 'TENANT_VIEWER'"
        " WHERE role IN ('TENANT_EDITOR', 'TENANT_REVIEWER', 'TENANT_PUBLISHER')"
    )
    op.drop_constraint("ck_users_role", "users", type_="check")
    op.create_check_constraint("ck_users_role", "users", f"role IN ({_in(_OLD)})")
