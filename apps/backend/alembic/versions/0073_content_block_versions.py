"""공통 블록 버전 (T-280, 계획서 v2.0 V3-16 · 원본 CM-04 '버전')

- content_block_versions: 블록마다 버전별 이름 · 섹션 값 스냅샷 · 출처 · 바꾼 사람
  (만들기 · 블록에서 고치기 · 이어진 섹션에서 고치기 · 이름 바꾸기 · 되돌리기)
- 기존 블록: 지금 값을 버전 1 로

Revision ID: 0073
Revises: 0072
"""

from collections.abc import Sequence

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision: str = "0073"
down_revision: str | None = "0072"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

_RLS_POLICY = """
    tenant_id = current_setting('app.current_tenant_id', true)::uuid
    OR current_setting('app.is_super_admin', true) = 'true'
"""


def upgrade() -> None:
    op.create_table(
        "content_block_versions",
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
            "block_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("content_blocks.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("version", sa.Integer, nullable=False),
        sa.Column("name", sa.String(40), nullable=False),
        sa.Column("settings", postgresql.JSONB, nullable=False),
        # migration · create · edit · section · rename · rollback
        sa.Column("source", sa.String(20), nullable=False),
        sa.Column("memo", sa.String(200), nullable=True),
        sa.Column(
            "author_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="SET NULL"),
            nullable=True,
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
            "block_id", "version", name="uq_content_block_versions_block_version"
        ),
    )
    op.create_index(
        "ix_content_block_versions_tenant_block",
        "content_block_versions",
        ["tenant_id", "block_id"],
    )
    op.execute("ALTER TABLE content_block_versions ENABLE ROW LEVEL SECURITY")
    op.execute("ALTER TABLE content_block_versions FORCE ROW LEVEL SECURITY")
    op.execute(
        "CREATE POLICY content_block_versions_tenant_isolation"
        f" ON content_block_versions USING ({_RLS_POLICY})"
    )
    op.execute(
        """
        INSERT INTO content_block_versions
          (tenant_id, block_id, version, name, settings, source)
        SELECT b.tenant_id, b.id, 1, b.name, b.settings, 'migration'
        FROM content_blocks b
        WHERE b.deleted_at IS NULL
        """
    )


def downgrade() -> None:
    op.drop_table("content_block_versions")
