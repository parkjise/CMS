"""섹션 원본 블록 id — 템플릿 전환 때 공통 블록으로 바꾼 블록의 원본 (T-359)

새 템플릿이 그리지 못하는 블록은 공통 블록 사본으로 바꿔 남긴다. 사본은 원본 블록 id 를
`source_section_id` 에 둔다 — 원래 템플릿으로 돌아가면 원본을 되살리고, 사본에서 고친
글을 원본에 다시 옮긴 뒤 사본은 보관해 같은 내용이 두 번 나오지 않게 한다.

Revision ID: 0088
Revises: 0087
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "0088"
down_revision: str | None = "0087"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "sections",
        sa.Column(
            "source_section_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey(
                "sections.id", name="fk_sections_source_section", ondelete="SET NULL"
            ),
            nullable=True,
        ),
    )


def downgrade() -> None:
    op.drop_constraint("fk_sections_source_section", "sections", type_="foreignkey")
    op.drop_column("sections", "source_section_id")
