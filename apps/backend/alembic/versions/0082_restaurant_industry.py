"""음식점(RESTAURANT) 업종 추가 (T-301, Phase 26).

tenants.template_type 값 제약(0034 ck_tenants_template_type)에 RESTAURANT 를 더한다.
되돌릴 때 음식점 사업체가 남아 있으면 제약을 걸 수 없으므로 멈춘다
— 업종을 바꾼 뒤 다시 실행.

Revision ID: 0082
Revises: 0081
Create Date: 2026-12-09
"""

import sqlalchemy as sa

from alembic import op

revision: str = "0082"
down_revision: str | None = "0081"
branch_labels = None
depends_on = None

_NAME = "ck_tenants_template_type"
_BEFORE = ("HOSPITAL", "PENSION", "STARTUP", "GENERAL")
_AFTER = ("HOSPITAL", "PENSION", "RESTAURANT", "STARTUP", "GENERAL")


def _check(values: tuple[str, ...]) -> str:
    return "template_type IN (" + ", ".join(f"'{v}'" for v in values) + ")"


def upgrade() -> None:
    op.drop_constraint(_NAME, "tenants", type_="check")
    op.create_check_constraint(_NAME, "tenants", _check(_AFTER))


def downgrade() -> None:
    sql = "SELECT count(*) FROM tenants WHERE template_type = 'RESTAURANT'"
    left = op.get_bind().execute(sa.text(sql)).scalar_one()
    if left:
        raise RuntimeError(
            f"음식점 업종 사업체가 {left}곳 있습니다 — 업종을 바꾼 뒤 되돌리세요"
        )
    op.drop_constraint(_NAME, "tenants", type_="check")
    op.create_check_constraint(_NAME, "tenants", _check(_BEFORE))
