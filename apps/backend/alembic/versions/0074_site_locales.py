"""사이트 언어 · 언어별 페이지 (T-284, 계획서 v2.0 V3-20 · 원본 CM-08 · G-4)

- pages.locale: 그 페이지의 언어 (ko · en · ja · zh). 기존 페이지는 모두 ko(기본 언어)
- pages.source_page_id: 원문 페이지 — 같은 페이지의 언어 버전끼리 묶는다(hreflang)
- site_settings.locales: 켠 언어 목록 (기본 언어 ko 는 늘 맨 앞)
- 기능 스위치 SITE_LANGUAGES '다국어 페이지' — 처음엔 꺼 둔다 (G-7)

주소(G-4): 기본 언어는 지금 주소 그대로 `/{slug}/{page}`, 다른 언어는 `/{slug}/{lang}/{page}`
— 언어 페이지의 page_key 가 `{lang}` · `{lang}/{page}` 라 섹션 · 버전 · 주소 이동이
지금 구조를 그대로 쓴다.

Revision ID: 0074
Revises: 0073
"""

from collections.abc import Sequence

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision: str = "0074"
down_revision: str | None = "0073"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

_FEATURE = "SITE_LANGUAGES"


def upgrade() -> None:
    op.add_column(
        "pages",
        sa.Column(
            "locale", sa.String(5), nullable=False, server_default=sa.text("'ko'")
        ),
    )
    op.add_column(
        "pages",
        sa.Column(
            "source_page_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("pages.id", ondelete="SET NULL"),
            nullable=True,
        ),
    )
    op.create_index(
        "ix_pages_tenant_source", "pages", ["tenant_id", "source_page_id"]
    )
    op.add_column(
        "site_settings",
        sa.Column(
            "locales",
            postgresql.JSONB,
            nullable=False,
            server_default=sa.text("'[\"ko\"]'::jsonb"),
        ),
    )
    op.get_bind().execute(
        sa.text(
            "INSERT INTO features (id, key, name, category, menu_position,"
            " default_enabled, is_beta, is_active, created_at, updated_at)"
            " SELECT gen_random_uuid(), CAST(:key AS varchar), '다국어 페이지',"
            " 'CONTENT', 17, false, false, true, now(), now()"
            " WHERE NOT EXISTS (SELECT 1 FROM features WHERE key = :key)"
        ),
        {"key": _FEATURE},
    )


def downgrade() -> None:
    op.execute(
        sa.text(
            "DELETE FROM tenant_features WHERE feature_id IN"
            " (SELECT id FROM features WHERE key = :key)"
        ).bindparams(key=_FEATURE)
    )
    op.execute(
        sa.text("DELETE FROM features WHERE key = :key").bindparams(key=_FEATURE)
    )
    op.drop_column("site_settings", "locales")
    op.drop_index("ix_pages_tenant_source", table_name="pages")
    op.drop_column("pages", "source_page_id")
    op.drop_column("pages", "locale")
