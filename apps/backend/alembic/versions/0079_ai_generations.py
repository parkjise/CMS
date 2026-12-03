"""AI 콘텐츠 센터 생성 이력 · 브랜드 톤 (T-289, 계획서 v2.0 V3-25 · 원본 CM-06)

- ai_generations: 작업(초안 · 요약 · 문장 개선 · 번역 · FAQ · SEO · 대체 텍스트 · 품질 검사),
  말투, 보낸 입력(민감 정보는 가린 뒤), 결과, 모델 · 프롬프트 판, 토큰 · 추정 비용,
  상태(ok · failed · blocked), 가린 정보 종류, 생성자, 편집기로 가져온 시각
- site_settings.brand_voice: 브랜드 톤(기본 말투 · 소개 · 쓸 말 · 피할 말)

Revision ID: 0079
Revises: 0078
"""

from collections.abc import Sequence

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision: str = "0079"
down_revision: str | None = "0078"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

_RLS_POLICY = """
    tenant_id = current_setting('app.current_tenant_id', true)::uuid
    OR current_setting('app.is_super_admin', true) = 'true'
"""


def upgrade() -> None:
    op.create_table(
        "ai_generations",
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
            "user_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("task", sa.String(20), nullable=False),
        sa.Column("tone", sa.String(20), nullable=False),
        sa.Column(
            "input",
            postgresql.JSONB,
            nullable=False,
            server_default=sa.text("'{}'::jsonb"),
        ),
        sa.Column("output", postgresql.JSONB, nullable=True),
        sa.Column("model", sa.String(100), nullable=False),
        sa.Column("prompt_version", sa.String(30), nullable=False),
        sa.Column("tokens", sa.Integer, nullable=False, server_default="0"),
        sa.Column("cost_usd", sa.Numeric(12, 6), nullable=False, server_default="0"),
        sa.Column("status", sa.String(20), nullable=False),
        sa.Column(
            "masked",
            postgresql.JSONB,
            nullable=False,
            server_default=sa.text("'[]'::jsonb"),
        ),
        sa.Column("error", sa.String(300), nullable=True),
        sa.Column("used_at", sa.DateTime(timezone=True), nullable=True),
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
        "ix_ai_generations_tenant_created",
        "ai_generations",
        ["tenant_id", "created_at"],
    )
    op.execute("ALTER TABLE ai_generations ENABLE ROW LEVEL SECURITY")
    op.execute("ALTER TABLE ai_generations FORCE ROW LEVEL SECURITY")
    op.execute(
        "CREATE POLICY ai_generations_tenant_isolation"
        f" ON ai_generations USING ({_RLS_POLICY})"
    )
    op.add_column(
        "site_settings",
        sa.Column(
            "brand_voice",
            postgresql.JSONB,
            nullable=False,
            server_default=sa.text("'{}'::jsonb"),
        ),
    )


def downgrade() -> None:
    op.drop_column("site_settings", "brand_voice")
    op.drop_table("ai_generations")
