"""위젯 저장 분리 · 콘텐츠 버전 · 참조 (T-266, 계획서 v2.0 V3-02 · 원본 PM-04 · PART C)

- sections: 위젯 저장을 원본 PM-04 대로 나눈다 — props(section_settings) 옆에
  style(디자인, 기기별) · data_source(입력 방식 · 연결 · 필드 매핑) · schema_version ·
  parent_section_id(섹션 안 위젯 계층)
- page_versions.layout 섹션 줄에도 같은 키(기본값) — 비교가 헛버전을 만들지 않게
- content_versions: 콘텐츠 항목 한 건의 내용 스냅샷 (페이지마다가 아니라 항목마다 1부터)
- content_items.current_version_id · published_version_id — 지금 내용 · 공개된 내용
- content_references: 섹션 · 블록 → 콘텐츠 유형 · 항목 · 게시판 (사용 위치 · 영향)
- 기존 데이터: 항목마다 버전 1, 공개 항목은 버전 1 = 공개본, 연결 섹션은 참조 행으로

Revision ID: 0067
Revises: 0066
"""

from collections.abc import Sequence

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision: str = "0067"
down_revision: str | None = "0066"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

_RLS_POLICY = """
    tenant_id = current_setting('app.current_tenant_id', true)::uuid
    OR current_setting('app.is_super_admin', true) = 'true'
"""

# page_versions.layout 의 섹션 줄마다 새 키 기본값 — page_version._section_json 과 같게
LAYOUT_ADD_KEYS = """
    UPDATE page_versions pv SET layout = COALESCE((
      SELECT jsonb_agg(
        e || jsonb_build_object(
          'style', COALESCE(e -> 'style', '{}'::jsonb),
          'data_source', COALESCE(e -> 'data_source', 'null'::jsonb),
          'schema_version', COALESCE(e -> 'schema_version', '1'::jsonb),
          'parent_section_id', COALESCE(e -> 'parent_section_id', 'null'::jsonb)
        ) ORDER BY ord
      )
      FROM jsonb_array_elements(pv.layout) WITH ORDINALITY AS t(e, ord)
    ), '[]'::jsonb)
"""

# 콘텐츠 항목 내용 스냅샷 — content_version.snapshot 과 같은 모양
ITEM_SNAPSHOT = """
    jsonb_build_object(
      'title', i.title,
      'summary', i.summary,
      'body', COALESCE(i.body, '[]'::jsonb),
      'data', i.data,
      'thumbnail_url', i.thumbnail_url,
      'category_id', i.category_id,
      'tag_ids', COALESCE((
        SELECT jsonb_agg(it.tag_id::text ORDER BY it.tag_id::text)
        FROM content_item_tags it WHERE it.item_id = i.id
      ), '[]'::jsonb)
    )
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


def _uuid_pk() -> sa.Column:
    return sa.Column(
        "id",
        postgresql.UUID(as_uuid=True),
        primary_key=True,
        server_default=sa.text("gen_random_uuid()"),
    )


def _tenant() -> sa.Column:
    return sa.Column(
        "tenant_id",
        postgresql.UUID(as_uuid=True),
        sa.ForeignKey("tenants.id", ondelete="CASCADE"),
        nullable=False,
    )


def _rls(table: str) -> None:
    op.execute(f"ALTER TABLE {table} ENABLE ROW LEVEL SECURITY")
    op.execute(f"ALTER TABLE {table} FORCE ROW LEVEL SECURITY")
    op.execute(
        f"CREATE POLICY {table}_tenant_isolation ON {table} USING ({_RLS_POLICY})"
    )


def upgrade() -> None:
    # ── 위젯 저장 분리 (PM-04) ──
    op.add_column(
        "sections",
        sa.Column(
            "style",
            postgresql.JSONB,
            nullable=False,
            server_default=sa.text("'{}'::jsonb"),
        ),
    )
    op.add_column("sections", sa.Column("data_source", postgresql.JSONB, nullable=True))
    op.add_column(
        "sections",
        sa.Column(
            "schema_version", sa.Integer, nullable=False, server_default=sa.text("1")
        ),
    )
    op.add_column(
        "sections",
        sa.Column(
            "parent_section_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("sections.id", ondelete="SET NULL"),
            nullable=True,
        ),
    )
    op.create_index("ix_sections_parent_section_id", "sections", ["parent_section_id"])
    op.execute(LAYOUT_ADD_KEYS)

    # ── 콘텐츠 버전 (CM-01 · 02 · 07) ──
    op.create_table(
        "content_versions",
        _uuid_pk(),
        _tenant(),
        sa.Column(
            "item_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("content_items.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("version", sa.Integer, nullable=False),
        sa.Column("data", postgresql.JSONB, nullable=False),
        # migration · save · autosave · publish · rollback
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
            "item_id", "version", name="uq_content_versions_item_version"
        ),
    )
    op.create_index(
        "ix_content_versions_tenant_item", "content_versions", ["tenant_id", "item_id"]
    )
    _rls("content_versions")
    for column in ("current_version_id", "published_version_id"):
        op.add_column(
            "content_items",
            sa.Column(
                column,
                postgresql.UUID(as_uuid=True),
                sa.ForeignKey("content_versions.id", ondelete="SET NULL"),
                nullable=True,
            ),
        )
    op.execute(
        "INSERT INTO content_versions (tenant_id, item_id, version, data, source)"
        f" SELECT i.tenant_id, i.id, 1, {ITEM_SNAPSHOT}, 'migration'"
        " FROM content_items i"
    )
    op.execute(
        """
        UPDATE content_items i SET
          current_version_id = v.id,
          published_version_id = CASE WHEN i.status = 'PUBLISHED' THEN v.id END
        FROM content_versions v WHERE v.item_id = i.id AND v.version = 1
        """
    )

    # ── 콘텐츠 참조 (PM-05 · CM-04) ──
    op.create_table(
        "content_references",
        _uuid_pk(),
        _tenant(),
        # section · block
        sa.Column("source_kind", sa.String(20), nullable=False),
        sa.Column("source_id", postgresql.UUID(as_uuid=True), nullable=False),
        # content_type · content_item · board
        sa.Column("target_kind", sa.String(20), nullable=False),
        sa.Column("target_id", postgresql.UUID(as_uuid=True), nullable=False),
        # 위젯 자리 ← 유형 칸 {"title": "name", ...} (V3-18)
        sa.Column(
            "mapping",
            postgresql.JSONB,
            nullable=False,
            server_default=sa.text("'{}'::jsonb"),
        ),
        *_timestamps(),
        sa.Column("deleted_at", sa.DateTime(timezone=True)),
    )
    op.create_index(
        "ix_content_references_target",
        "content_references",
        ["tenant_id", "target_kind", "target_id"],
    )
    op.create_index(
        "ix_content_references_source",
        "content_references",
        ["tenant_id", "source_kind", "source_id"],
    )
    _rls("content_references")
    for section_type, field, target in (
        ("CONTENT_LIST", "content_type", "content_type"),
        ("BOARD_LATEST", "latest_board", "board"),
    ):
        op.execute(
            f"""
            INSERT INTO content_references
              (tenant_id, source_kind, source_id, target_kind, target_id)
            SELECT s.tenant_id, 'section', s.id, '{target}', ss.field_value::uuid
            FROM sections s
            JOIN section_settings ss ON ss.section_id = s.id
              AND ss.field_key = '{field}'
            WHERE s.deleted_at IS NULL AND s.section_type = '{section_type}'
              AND ss.field_value ~
                '^[0-9a-f]{{8}}-[0-9a-f]{{4}}-[0-9a-f]{{4}}-[0-9a-f]{{4}}-[0-9a-f]{{12}}$'
            """
        )


def downgrade() -> None:
    op.execute("DROP POLICY content_references_tenant_isolation ON content_references")
    op.drop_index("ix_content_references_source", "content_references")
    op.drop_index("ix_content_references_target", "content_references")
    op.drop_table("content_references")
    op.drop_column("content_items", "published_version_id")
    op.drop_column("content_items", "current_version_id")
    op.execute("DROP POLICY content_versions_tenant_isolation ON content_versions")
    op.drop_index("ix_content_versions_tenant_item", "content_versions")
    op.drop_table("content_versions")
    op.execute(
        """
        UPDATE page_versions pv SET layout = COALESCE((
          SELECT jsonb_agg(
            e - 'style' - 'data_source' - 'schema_version' - 'parent_section_id'
            ORDER BY ord
          )
          FROM jsonb_array_elements(pv.layout) WITH ORDINALITY AS t(e, ord)
        ), '[]'::jsonb)
        """
    )
    op.drop_index("ix_sections_parent_section_id", "sections")
    op.drop_column("sections", "parent_section_id")
    op.drop_column("sections", "schema_version")
    op.drop_column("sections", "data_source")
    op.drop_column("sections", "style")
