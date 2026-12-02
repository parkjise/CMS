"""콘텐츠 유형 스키마 버전 (T-278, 계획서 v2.0 V3-14 · 원본 CM-03 · PART C)

- content_types.schema_version — 칸 구성이 바뀔 때마다 +1 (원본 PART C `schema_version`)
- content_type_schemas: 유형마다 버전별 칸 구성 스냅샷 + 앞 버전과 달라진 점
- 기존 유형: 지금 칸 구성을 버전 1 로
- 칸 종류 '콘텐츠 참조(REFERENCE)' · '반복 그룹(GROUP)' 은 field_options 에만 쓰므로
  표 변경이 없다

Revision ID: 0071
Revises: 0070
"""

from collections.abc import Sequence

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision: str = "0071"
down_revision: str | None = "0070"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

_RLS_POLICY = """
    tenant_id = current_setting('app.current_tenant_id', true)::uuid
    OR current_setting('app.is_super_admin', true) = 'true'
"""

# content_schema.snapshot 과 같은 모양
FIELD_SNAPSHOT = """
    jsonb_build_object(
      'id', f.id::text,
      'field_key', f.field_key,
      'label', f.label,
      'field_type', f.field_type,
      'is_required', f.is_required,
      'help_text', f.help_text,
      'placeholder', f.placeholder,
      'default_value', f.default_value,
      'field_options', f.field_options
    )
"""


def upgrade() -> None:
    op.add_column(
        "content_types",
        sa.Column(
            "schema_version", sa.Integer, nullable=False, server_default=sa.text("1")
        ),
    )
    op.create_table(
        "content_type_schemas",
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
            "type_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("content_types.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("version", sa.Integer, nullable=False),
        sa.Column("fields", postgresql.JSONB, nullable=False),
        sa.Column(
            "changes",
            postgresql.JSONB,
            nullable=False,
            server_default=sa.text("'[]'::jsonb"),
        ),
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
            "type_id", "version", name="uq_content_type_schemas_type_version"
        ),
    )
    op.create_index(
        "ix_content_type_schemas_tenant_type",
        "content_type_schemas",
        ["tenant_id", "type_id"],
    )
    op.execute("ALTER TABLE content_type_schemas ENABLE ROW LEVEL SECURITY")
    op.execute("ALTER TABLE content_type_schemas FORCE ROW LEVEL SECURITY")
    op.execute(
        "CREATE POLICY content_type_schemas_tenant_isolation"
        f" ON content_type_schemas USING ({_RLS_POLICY})"
    )
    op.execute(
        f"""
        INSERT INTO content_type_schemas (tenant_id, type_id, version, fields)
        SELECT t.tenant_id, t.id, 1, COALESCE((
          SELECT jsonb_agg({FIELD_SNAPSHOT} ORDER BY f.display_order, f.created_at)
          FROM content_type_fields f
          WHERE f.type_id = t.id AND f.deleted_at IS NULL
        ), '[]'::jsonb)
        FROM content_types t
        """
    )


def downgrade() -> None:
    op.execute(
        "DROP POLICY content_type_schemas_tenant_isolation ON content_type_schemas"
    )
    op.drop_index("ix_content_type_schemas_tenant_type", "content_type_schemas")
    op.drop_table("content_type_schemas")
    op.drop_column("content_types", "schema_version")
