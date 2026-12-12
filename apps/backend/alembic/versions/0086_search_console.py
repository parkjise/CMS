"""구글 서치 콘솔 연결 · 일별 검색 데이터 (T-316, 계획서 v2.0 G-5 · 원본 CM-09)

- search_console_connections: 사업체마다 하나(끊지 않은 것) — 고객 구글 계정 ·
  암호화한 refresh token · 고른 서치 콘솔 사이트 · 상태 · 마지막으로 받은 때.
  끊으면 토큰을 지우고 deleted_at (소프트 삭제)
- search_console_daily: 날짜 · 종류(total · query · page) · 키마다 노출 · 클릭 ·
  평균 순위.
  구글이 주는 집계 숫자만
- 둘 다 RLS (사업체 격리), 사업체 파기 때 지운다 (tenant_purge.PURGE_TABLES)

Revision ID: 0086
Revises: 0085
"""

from collections.abc import Sequence

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision: str = "0086"
down_revision: str | None = "0085"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

_RLS_POLICY = """
    tenant_id = current_setting('app.current_tenant_id', true)::uuid
    OR current_setting('app.is_super_admin', true) = 'true'
"""


def _common() -> list[sa.Column]:
    return [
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
    ]


def _timestamps() -> list[sa.Column]:
    return [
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
    ]


def _rls(table: str) -> None:
    op.execute(f"ALTER TABLE {table} ENABLE ROW LEVEL SECURITY")
    op.execute(f"ALTER TABLE {table} FORCE ROW LEVEL SECURITY")
    op.execute(
        f"CREATE POLICY {table}_tenant_isolation ON {table} USING ({_RLS_POLICY})"
    )


def upgrade() -> None:
    op.create_table(
        "search_console_connections",
        *_common(),
        sa.Column("google_email", sa.String(320), nullable=True),
        sa.Column("refresh_token", sa.Text, nullable=True),
        sa.Column("site_url", sa.String(500), nullable=True),
        sa.Column("status", sa.String(30), nullable=False),
        sa.Column("connected_by", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("last_synced_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("last_error", sa.String(500), nullable=True),
        sa.Column("deleted_at", sa.DateTime(timezone=True), nullable=True),
        *_timestamps(),
    )
    op.create_index(
        "uq_search_console_connections_tenant",
        "search_console_connections",
        ["tenant_id"],
        unique=True,
        postgresql_where=sa.text("deleted_at IS NULL"),
    )
    _rls("search_console_connections")

    op.create_table(
        "search_console_daily",
        *_common(),
        sa.Column("date", sa.Date, nullable=False),
        sa.Column("kind", sa.String(10), nullable=False),
        sa.Column("key", sa.String(500), nullable=False),
        sa.Column("impressions", sa.Integer, nullable=False, server_default="0"),
        sa.Column("clicks", sa.Integer, nullable=False, server_default="0"),
        sa.Column("position", sa.Float, nullable=False, server_default="0"),
        *_timestamps(),
        sa.UniqueConstraint(
            "tenant_id", "date", "kind", "key", name="uq_search_console_daily_key"
        ),
    )
    op.create_index(
        "ix_search_console_daily_tenant_date",
        "search_console_daily",
        ["tenant_id", "date"],
    )
    _rls("search_console_daily")


def downgrade() -> None:
    op.drop_table("search_console_daily")
    op.drop_table("search_console_connections")
