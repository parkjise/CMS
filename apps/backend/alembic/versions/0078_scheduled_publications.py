"""예약 발행 (T-288, 계획서 v2.0 V3-24 · 원본 CM-07 ③)

- scheduled_publications: 콘텐츠 · 페이지를 정한 시각에 발행 — 상태 scheduled(예약) ·
  done(발행됨) · failed(실패, 까닭) · cancelled(취소). 시각은 UTC 로 저장하고 고른
  시간대 이름(timezone)을 함께 둔다(화면 표시). 대상마다 예약은 하나
- Celery beat 가 1분마다 시각이 된 예약을 발행한다

Revision ID: 0078
Revises: 0077
"""

from collections.abc import Sequence

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision: str = "0078"
down_revision: str | None = "0077"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

_RLS_POLICY = """
    tenant_id = current_setting('app.current_tenant_id', true)::uuid
    OR current_setting('app.is_super_admin', true) = 'true'
"""


def upgrade() -> None:
    op.create_table(
        "scheduled_publications",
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
        # content_item · page
        sa.Column("target_kind", sa.String(20), nullable=False),
        sa.Column("target_key", sa.String(200), nullable=False),
        sa.Column("target_label", sa.String(200), nullable=False),
        sa.Column("run_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("timezone", sa.String(50), nullable=False),
        sa.Column("status", sa.String(20), nullable=False),
        sa.Column("result", sa.String(500), nullable=True),
        sa.Column(
            "created_by",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("executed_at", sa.DateTime(timezone=True), nullable=True),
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
        "ix_scheduled_publications_due",
        "scheduled_publications",
        ["status", "run_at"],
    )
    op.create_index(
        "uq_scheduled_publications_target",
        "scheduled_publications",
        ["tenant_id", "target_kind", "target_key"],
        unique=True,
        postgresql_where=sa.text("status = 'scheduled'"),
    )
    op.execute("ALTER TABLE scheduled_publications ENABLE ROW LEVEL SECURITY")
    op.execute("ALTER TABLE scheduled_publications FORCE ROW LEVEL SECURITY")
    op.execute(
        "CREATE POLICY scheduled_publications_tenant_isolation"
        f" ON scheduled_publications USING ({_RLS_POLICY})"
    )


def downgrade() -> None:
    op.drop_table("scheduled_publications")
