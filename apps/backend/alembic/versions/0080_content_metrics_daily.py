"""콘텐츠 성과 일별 집계 (T-290, 계획서 v2.0 V3-26 · 원본 CM-09 ①)

- content_metrics_daily: 날짜 · 대상(page · content_item) 마다 조회 · 방문자 · 클릭(CTA ·
  콘텐츠) · 전환(문의 접수) · 유입 경로 수. 숫자만 — 원본 이벤트 · IP · 브라우저 정보는
  저장하지 않는다(방문자는 하루마다 바뀌는 비밀값을 섞은 해시로 Redis 에서만 센다)
- 보관 기간은 site_analytics 와 같다(요금제별)

Revision ID: 0080
Revises: 0079
"""

from collections.abc import Sequence

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision: str = "0080"
down_revision: str | None = "0079"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

_RLS_POLICY = """
    tenant_id = current_setting('app.current_tenant_id', true)::uuid
    OR current_setting('app.is_super_admin', true) = 'true'
"""


def upgrade() -> None:
    op.create_table(
        "content_metrics_daily",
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
        sa.Column("date", sa.Date, nullable=False),
        # page · content_item
        sa.Column("target_kind", sa.String(20), nullable=False),
        sa.Column("target_key", sa.String(200), nullable=False),
        sa.Column("views", sa.Integer, nullable=False, server_default="0"),
        sa.Column("visitors", sa.Integer, nullable=False, server_default="0"),
        sa.Column("clicks", sa.Integer, nullable=False, server_default="0"),
        sa.Column("conversions", sa.Integer, nullable=False, server_default="0"),
        sa.Column(
            "referrers",
            postgresql.JSONB,
            nullable=False,
            server_default=sa.text("'{}'::jsonb"),
        ),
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
        sa.UniqueConstraint(
            "tenant_id",
            "date",
            "target_kind",
            "target_key",
            name="uq_content_metrics_daily_target",
        ),
    )
    op.create_index(
        "ix_content_metrics_daily_tenant_date",
        "content_metrics_daily",
        ["tenant_id", "date"],
    )
    op.execute("ALTER TABLE content_metrics_daily ENABLE ROW LEVEL SECURITY")
    op.execute("ALTER TABLE content_metrics_daily FORCE ROW LEVEL SECURITY")
    op.execute(
        "CREATE POLICY content_metrics_daily_tenant_isolation"
        f" ON content_metrics_daily USING ({_RLS_POLICY})"
    )


def downgrade() -> None:
    op.drop_table("content_metrics_daily")
