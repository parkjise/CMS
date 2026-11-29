"""페이지 버전 · 발행 (T-265, 계획서 v2.0 V3-01 · 원본 PM-06)

- page_versions: 페이지(page_key) 한 장의 섹션 · 칸 스냅샷(layout). 페이지마다 1부터
- page_publications: 발행 · 발행 취소 기록 — 페이지마다 가장 최근 행이 지금 공개 상태
- 기존 사업체는 지금 섹션을 버전 1 = 발행본으로 옮긴다 → 홈페이지 겉모습은 그대로
- 테넌트 격리 RLS. 버전 · 발행 기록은 쌓기만 한다(고치지 않음) — 사업체 파기 때만 지운다

Revision ID: 0066
Revises: 0065
"""

from collections.abc import Sequence

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision: str = "0066"
down_revision: str | None = "0065"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

_RLS_POLICY = """
    tenant_id = current_setting('app.current_tenant_id', true)::uuid
    OR current_setting('app.is_super_admin', true) = 'true'
"""


# 페이지별 섹션 스냅샷 — page_version._section_json 과 같은 모양 (테스트가 지킨다)
LAYOUT_SELECT = """
        SELECT s.tenant_id, s.page_key,
               jsonb_agg(
                 jsonb_build_object(
                   'id', s.id,
                   'section_type', s.section_type,
                   'label', s.label,
                   'display_order', s.display_order,
                   'is_active', s.is_active,
                   'page_key', s.page_key,
                   'block_id', s.block_id,
                   'settings', COALESCE((
                     SELECT jsonb_agg(
                       jsonb_build_object(
                         'field_key', ss.field_key,
                         'field_value', ss.field_value,
                         'value_type', ss.value_type,
                         'is_sample', ss.is_sample
                       ) ORDER BY ss.field_key
                     )
                     FROM section_settings ss WHERE ss.section_id = s.id
                   ), '[]'::jsonb)
                 ) ORDER BY s.display_order, s.created_at
               ) AS layout
        FROM sections s
        WHERE s.deleted_at IS NULL
        GROUP BY s.tenant_id, s.page_key
"""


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
        "page_versions",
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
        # 여러 단계 주소(V3-03)를 생각해 넉넉히
        sa.Column("page_key", sa.String(200), nullable=False),
        sa.Column("version", sa.Integer, nullable=False),
        # [{id, section_type, label, display_order, is_active, page_key, block_id,
        #   settings: [{field_key, field_value, value_type, is_sample}]}]
        sa.Column(
            "layout",
            postgresql.JSONB,
            nullable=False,
            server_default=sa.text("'[]'::jsonb"),
        ),
        # migration · auto(발행 버튼 전 저장마다) · publish · rollback
        sa.Column("source", sa.String(20), nullable=False),
        sa.Column("memo", sa.String(200), nullable=True),
        sa.Column(
            "author_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="SET NULL"),
            nullable=True,
        ),
        *_timestamps(),
        sa.UniqueConstraint(
            "tenant_id", "page_key", "version", name="uq_page_versions_page_version"
        ),
    )
    op.create_index(
        "ix_page_versions_tenant_page", "page_versions", ["tenant_id", "page_key"]
    )
    _rls("page_versions")

    op.create_table(
        "page_publications",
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
        sa.Column("page_key", sa.String(200), nullable=False),
        # 발행 취소면 비어 있다
        sa.Column(
            "version_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("page_versions.id", ondelete="CASCADE"),
            nullable=True,
        ),
        # PUBLISHED · UNPUBLISHED · SCHEDULED(V3-24)
        sa.Column("status", sa.String(20), nullable=False),
        sa.Column("publish_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "published_by",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("memo", sa.String(200), nullable=True),
        *_timestamps(),
    )
    op.create_index(
        "ix_page_publications_tenant_page",
        "page_publications",
        ["tenant_id", "page_key", "created_at"],
    )
    _rls("page_publications")

    # 기존 사업체 — 페이지마다 지금 섹션을 버전 1 = 발행본으로
    op.execute(
        "INSERT INTO page_versions (tenant_id, page_key, version, layout, source)"
        f" SELECT tenant_id, page_key, 1, layout, 'migration' FROM ({LAYOUT_SELECT}) l"
    )
    op.execute(
        """
        INSERT INTO page_publications (tenant_id, page_key, version_id, status, memo)
        SELECT tenant_id, page_key, id, 'PUBLISHED', '처음 옮김'
        FROM page_versions
        """
    )


def downgrade() -> None:
    op.execute("DROP POLICY page_publications_tenant_isolation ON page_publications")
    op.drop_index("ix_page_publications_tenant_page", "page_publications")
    op.drop_table("page_publications")
    op.execute("DROP POLICY page_versions_tenant_isolation ON page_versions")
    op.drop_index("ix_page_versions_tenant_page", "page_versions")
    op.drop_table("page_versions")
