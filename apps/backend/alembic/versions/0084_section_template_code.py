"""섹션을 만든 템플릿 · 템플릿 바꾸기 보관 (T-307, Phase 28 — 관리자 기획서 11.12).

sections 에 두 칸을 더한다.

- template_code: 그 섹션을 만든 코드형 템플릿 코드. 테마형 · 연결 섹션(게시판 최신 글 ·
  콘텐츠 목록)은 비움. 템플릿을 바꾸면 다른 템플릿 섹션은 보관하고, 돌아오면 되살린다.
- archived: 템플릿을 바꿀 때 보관한 섹션 — deleted_at 도 함께 채워 어디에도 보이지
  않는다. 고객이 지운 섹션(archived = false)과 구분해 그 템플릿으로 돌아올 때만
  되살린다.

기존 데이터: 지금 코드형 템플릿을 쓰는 사업체의 섹션 중 그 템플릿이 그리는 종류에
템플릿 코드를 채운다. 종류 목록은 이 마이그레이션을 만든 때의 샘플 그대로.

Revision ID: 0084
Revises: 0083
Create Date: 2026-12-10
"""

import sqlalchemy as sa

from alembic import op

revision: str = "0084"
down_revision: str | None = "0083"
branch_labels = None
depends_on = None

# 템플릿 코드 → 그 템플릿 샘플이 쓰는 섹션 종류 (연결 섹션 제외)
_TEMPLATE_TYPES: dict[str, tuple[str, ...]] = {
    "TPL_HOSPITAL_A": (
        "BOARD",
        "CONTENT_BLOCK",
        "HERO_SLIDER",
        "HISTORY_TIMELINE",
        "INTRO",
        "MAP",
        "NOTICE_LATEST",
        "SERVICES",
        "STATS",
        "SUB_HERO",
        "VIDEO_PLAYLIST",
    ),
    "TPL_RESTAURANT_OLIVA": (
        "BOARD",
        "CONTENT_BLOCK",
        "HERO_SLIDER",
        "INTRO",
        "MAP",
        "RESERVATION",
        "SUB_HERO",
    ),
}


def upgrade() -> None:
    op.add_column(
        "sections",
        sa.Column("template_code", sa.String(length=50), nullable=True),
    )
    op.add_column(
        "sections",
        sa.Column(
            "archived",
            sa.Boolean(),
            nullable=False,
            server_default=sa.text("false"),
        ),
    )
    for code, types in _TEMPLATE_TYPES.items():
        op.execute(
            sa.text(
                """
                UPDATE sections AS s
                   SET template_code = :code
                  FROM tenant_template_overrides AS o
                  JOIN templates AS t ON t.id = o.template_id
                 WHERE o.tenant_id = s.tenant_id
                   AND t.renderer = 'code'
                   AND t.code = :code
                   AND s.section_type = ANY(:types)
                """
            ).bindparams(
                sa.bindparam("code", code),
                sa.bindparam("types", list(types), type_=sa.ARRAY(sa.String())),
            )
        )


def downgrade() -> None:
    op.drop_column("sections", "archived")
    op.drop_column("sections", "template_code")
