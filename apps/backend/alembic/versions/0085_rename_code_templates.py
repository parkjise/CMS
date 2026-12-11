"""코드형 템플릿 이름에서 업종을 뺀다 (T-313, 2026-12-11 사용자 결정).

- TPL_HOSPITAL_A → TPL_DYNA (폴더 hospital-a → dyna), 업종 HOSPITAL → GENERAL(범용)
- TPL_RESTAURANT_OLIVA → TPL_OLIVA (폴더 restaurant-oliva → oliva), 업종은 그대로

템플릿 이름 · 설명과 함께, 사업체 데이터에 저장된 템플릿 코드와 샘플 이미지 주소
(/templates/hospital-a/… 등)도 모든 글자 · JSON 칸에서 바꾼다. 변경 기록(audit_logs)은
그때의 기록이므로 건드리지 않는다.

Revision ID: 0085
Revises: 0084
Create Date: 2026-12-11
"""

import sqlalchemy as sa

from alembic import op

revision: str = "0085"
down_revision: str | None = "0084"
branch_labels = None
depends_on = None

# (옛 값, 새 값) — 저장된 글자 안에서 바꾼다
_RENAMES: tuple[tuple[str, str], ...] = (
    ("/templates/hospital-a/", "/templates/dyna/"),
    ("/templates/restaurant-oliva/", "/templates/oliva/"),
    ("TPL_HOSPITAL_A", "TPL_DYNA"),
    ("TPL_RESTAURANT_OLIVA", "TPL_OLIVA"),
)

# 그때의 기록이라 그대로 두는 표
_SKIP_TABLES = ("alembic_version", "audit_logs")

_TEMPLATE_META = {
    "TPL_DYNA": (
        "다이나",
        "큰 비주얼 슬라이드와 숫자 카드로 회사를 소개하는 범용 템플릿",
        "GENERAL",
    ),
    "TPL_OLIVA": ("올리바", None, None),
}
_TEMPLATE_META_OLD = {
    "TPL_HOSPITAL_A": (
        "하스피털 A",
        "큰 비주얼 슬라이드와 명조 타이포의 병원·클리닉 템플릿",
        "HOSPITAL",
    ),
    "TPL_RESTAURANT_OLIVA": ("레스토랑 올리바", None, None),
}


def _text_columns(conn: sa.engine.Connection) -> list[tuple[str, str, str]]:
    rows = conn.execute(
        sa.text(
            """
            SELECT c.table_name, c.column_name, c.data_type
              FROM information_schema.columns AS c
              JOIN information_schema.tables AS t
                ON t.table_schema = c.table_schema AND t.table_name = c.table_name
             WHERE c.table_schema = 'public'
               AND t.table_type = 'BASE TABLE'
               AND c.data_type IN ('text', 'character varying', 'json', 'jsonb')
               AND c.table_name <> ALL(:skip)
             ORDER BY c.table_name, c.column_name
            """
        ).bindparams(
            sa.bindparam("skip", list(_SKIP_TABLES), type_=sa.ARRAY(sa.String()))
        )
    )
    return [(r[0], r[1], r[2]) for r in rows]


def _replace_everywhere(pairs: tuple[tuple[str, str], ...]) -> None:
    conn = op.get_bind()
    # RLS 를 강제한 표도 모든 사업체 행을 바꿀 수 있게 (이 트랜잭션 안에서만)
    conn.execute(sa.text("SELECT set_config('app.is_super_admin', 'true', true)"))
    for table, column, data_type in _text_columns(conn):
        is_json = data_type in ("json", "jsonb")
        as_text = f'"{column}"::text' if is_json else f'"{column}"'
        for old, new in pairs:
            value = f"replace({as_text}, :old, :new)"
            if is_json:
                value = f"({value})::{data_type}"
            conn.execute(
                sa.text(
                    f'UPDATE "{table}" SET "{column}" = {value} '
                    f"WHERE {as_text} LIKE :pattern"
                ).bindparams(old=old, new=new, pattern=f"%{old}%")
            )


def _set_meta(meta: dict[str, tuple[str, str | None, str | None]]) -> None:
    conn = op.get_bind()
    for code, (name, description, template_type) in meta.items():
        conn.execute(
            sa.text("UPDATE templates SET name = :name WHERE code = :code").bindparams(
                name=name, code=code
            )
        )
        if description is not None:
            conn.execute(
                sa.text(
                    "UPDATE templates SET description = :d WHERE code = :code"
                ).bindparams(d=description, code=code)
            )
        if template_type is not None:
            conn.execute(
                sa.text(
                    "UPDATE templates SET template_type = :t WHERE code = :code"
                ).bindparams(t=template_type, code=code)
            )


def upgrade() -> None:
    _replace_everywhere(_RENAMES)
    _set_meta(_TEMPLATE_META)


def downgrade() -> None:
    _replace_everywhere(tuple((new, old) for old, new in _RENAMES))
    _set_meta(_TEMPLATE_META_OLD)
