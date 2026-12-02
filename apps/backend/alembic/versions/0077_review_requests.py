"""검토 요청 · 승인 · 반려 · 의견 · 이력 (T-287, 계획서 v2.0 V3-23 · 원본 CM-07 ②)

- review_requests: 콘텐츠 · 페이지의 새 초안을 공개하기 전 검토 — 상태 pending(검토
  대기) · approved(승인, 발행 기다림) · rejected(반려) · published(발행) · cancelled(취소).
  대상마다 열린 요청(대기 · 승인)은 하나
- review_events: 요청 · 의견 · 승인 · 반려 · 발행 · 취소 이력 (누가 · 언제 · 무엇을)

Revision ID: 0077
Revises: 0076
"""

from collections.abc import Sequence

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision: str = "0077"
down_revision: str | None = "0076"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

_RLS_POLICY = """
    tenant_id = current_setting('app.current_tenant_id', true)::uuid
    OR current_setting('app.is_super_admin', true) = 'true'
"""


def _base() -> list[sa.Column]:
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


def _times() -> list[sa.Column]:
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


def _user(name: str) -> sa.Column:
    return sa.Column(
        name,
        postgresql.UUID(as_uuid=True),
        sa.ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )


def _rls(table: str) -> None:
    op.execute(f"ALTER TABLE {table} ENABLE ROW LEVEL SECURITY")
    op.execute(f"ALTER TABLE {table} FORCE ROW LEVEL SECURITY")
    op.execute(
        f"CREATE POLICY {table}_tenant_isolation ON {table} USING ({_RLS_POLICY})"
    )


def upgrade() -> None:
    op.create_table(
        "review_requests",
        *_base(),
        # content_item · page
        sa.Column("target_kind", sa.String(20), nullable=False),
        # 콘텐츠 id 또는 페이지 주소(page_key)
        sa.Column("target_key", sa.String(200), nullable=False),
        sa.Column("target_label", sa.String(200), nullable=False),
        # 요청할 때의 콘텐츠 버전 (페이지는 없음)
        sa.Column(
            "version_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("content_versions.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("status", sa.String(20), nullable=False),
        sa.Column("memo", sa.String(500), nullable=True),
        _user("requested_by"),
        _user("decided_by"),
        sa.Column("decided_at", sa.DateTime(timezone=True), nullable=True),
        *_times(),
    )
    op.create_index(
        "ix_review_requests_tenant_status",
        "review_requests",
        ["tenant_id", "status"],
    )
    op.create_index(
        "uq_review_requests_open",
        "review_requests",
        ["tenant_id", "target_kind", "target_key"],
        unique=True,
        postgresql_where=sa.text("status IN ('pending', 'approved')"),
    )
    _rls("review_requests")

    op.create_table(
        "review_events",
        *_base(),
        sa.Column(
            "request_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("review_requests.id", ondelete="CASCADE"),
            nullable=False,
        ),
        # request · comment · approve · reject · publish · cancel
        sa.Column("action", sa.String(20), nullable=False),
        sa.Column("body", sa.Text, nullable=True),
        _user("author_id"),
        *_times(),
    )
    op.create_index(
        "ix_review_events_request", "review_events", ["tenant_id", "request_id"]
    )
    _rls("review_events")


def downgrade() -> None:
    op.drop_table("review_events")
    op.drop_table("review_requests")
