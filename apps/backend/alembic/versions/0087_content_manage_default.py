"""콘텐츠 관리 스위치를 요금제에 맞춰 자동으로 (T-366, 2026-12-19 사용자 결정)

STANDARD 이상 사업체는 처음부터 켜진 상태 — 슈퍼 어드민이 정한 값(tenant_features)이
없으면 기본값 · 요금제로 판정한다 (services/feature.default_enabled). 슈퍼 어드민이 끈
사업체는 그대로 꺼져 있다. FREE · BASIC 은 꺼짐.

Revision ID: 0087
Revises: 0086
"""

from collections.abc import Sequence

from alembic import op

revision: str = "0087"
down_revision: str | None = "0086"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.execute(
        "UPDATE features SET default_enabled = true, required_plan = 'STANDARD',"
        " updated_at = now() WHERE key = 'CONTENT_MANAGE'"
    )


def downgrade() -> None:
    op.execute(
        "UPDATE features SET default_enabled = false, required_plan = NULL,"
        " updated_at = now() WHERE key = 'CONTENT_MANAGE'"
    )
