"""템플릿 전환안 — 바꾸면 생기는 일을 저장한 것 (T-360, 전환 기획서 6.1 · 6.2)

- template_transition_plans: 사업체 · 대상 템플릿 · 지금 템플릿 · 만든 사람,
  원본 버전(블록 · 칸 · 페이지 · 메뉴를 고친 시각을 모은 값) · 블록마다 버전,
  대상 디자인 버전, 배치 결과(전환 상세와 같은 모양) · 수동 선택 · 검증 내역,
  상태(DRAFT · STALE · APPLIED) · 전환안 버전 · 만료 시각
- 계산 결과를 잠시 담는 임시 기록이라 만료 7일 뒤 실제로 지운다
  (2026-12-22 사용자 승인 — 정기 작업 cleanup_expired_transition_plans)
- RLS (사업체 격리), 사업체 파기 때 지운다 (tenant_purge.PURGE_TABLES)

Revision ID: 0089
Revises: 0088
"""

from collections.abc import Sequence

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision: str = "0089"
down_revision: str | None = "0088"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

TABLE = "template_transition_plans"
_RLS_POLICY = """
    tenant_id = current_setting('app.current_tenant_id', true)::uuid
    OR current_setting('app.is_super_admin', true) = 'true'
"""


def upgrade() -> None:
    op.create_table(
        TABLE,
        sa.Column(
            "id",
            postgresql.UUID(as_uuid=True),
            primary_key=True,
            server_default=sa.text("gen_random_uuid()"),
        ),
        sa.Column(
            "tenant_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("tenants.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "template_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("templates.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("from_template_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("created_by", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("status", sa.String(20), nullable=False, server_default="DRAFT"),
        sa.Column("version", sa.Integer, nullable=False, server_default="1"),
        sa.Column("source_version", sa.String(64), nullable=False),
        sa.Column("design_version", sa.String(100), nullable=False),
        sa.Column(
            "source_versions",
            postgresql.JSONB,
            nullable=False,
            server_default=sa.text("'{}'::jsonb"),
        ),
        sa.Column(
            "result",
            postgresql.JSONB,
            nullable=False,
            server_default=sa.text("'{}'::jsonb"),
        ),
        sa.Column(
            "manual_choices",
            postgresql.JSONB,
            nullable=False,
            server_default=sa.text("'{}'::jsonb"),
        ),
        sa.Column(
            "validation",
            postgresql.JSONB,
            nullable=False,
            server_default=sa.text("'{}'::jsonb"),
        ),
        sa.Column(
            "changed",
            postgresql.JSONB,
            nullable=False,
            server_default=sa.text("'{}'::jsonb"),
        ),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.func.now(),
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.func.now(),
        ),
    )
    op.create_index(
        "ix_template_transition_plans_tenant_template",
        TABLE,
        ["tenant_id", "template_id", "status"],
    )
    op.create_index("ix_template_transition_plans_expires", TABLE, ["expires_at"])
    op.execute(f"ALTER TABLE {TABLE} ENABLE ROW LEVEL SECURITY")
    op.execute(f"ALTER TABLE {TABLE} FORCE ROW LEVEL SECURITY")
    op.execute(
        f"CREATE POLICY {TABLE}_tenant_isolation ON {TABLE} USING ({_RLS_POLICY})"
    )


def downgrade() -> None:
    op.drop_table(TABLE)
