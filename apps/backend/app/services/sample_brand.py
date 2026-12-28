"""예시 상호를 내 사업체 이름으로 (T-372, QA P1-03).

템플릿 예시 문장에는 그 템플릿의 가상 상호(올리바 카사 · DYNATECH · ALBA …)가
들어 있다. 전환하거나 처음 템플릿을 고를 때 넣은 예시 값이 그대로 공개되면 다른
가게 이름이 내 홈페이지에 나온다. 아직 고치지 않은 예시 값(is_sample)에서 상호만
사업체 이름으로 바꾼다. 문장 · 연락처 · 사진은 예시 그대로 — 디자인이 어떻게
보이는지 알 수 있게 (2026-12-23 사용자 결정).
고객이 쓴 글(is_sample=False)과 템플릿 미리보기(원본 예시)는 건드리지 않는다.
"""

import json
import re
import uuid

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.section import Section, SectionSetting
from app.models.tenant import Tenant

# 템플릿 예시 콘텐츠(app/data/templates/{code}.json)의 가상 상호 — 긴 것부터 바꾼다.
# 예시 콘텐츠를 고치면 함께 (tests/test_sample_brand.py 가 예시에 있는지 확인)
BRAND_ALIASES: dict[str, tuple[str, ...]] = {
    "TPL_DYNA": ("DYNATECH", "다이나텍"),
    "TPL_OLIVA": ("OLIVA CASA", "올리바 카사"),
    "TPL_LUMA": ("ALBA DENTAL", "ALBA", "알바치과", "알바"),
}

# 상호 바로 뒤 조사 — 받침에 맞춰 (받침 있음, 없음)
_JOSA = {
    "은": ("은", "는"),
    "는": ("은", "는"),
    "이": ("이", "가"),
    "가": ("이", "가"),
    "을": ("을", "를"),
    "를": ("을", "를"),
    "과": ("과", "와"),
    "와": ("과", "와"),
}
_HANGUL = re.compile(r"[가-힣]")


def _final_consonant(name: str) -> bool | None:
    """이름 끝 글자의 받침 — 한글이 아니면 None (조사를 그대로 둔다)"""
    last = name.rstrip()[-1:] if name.strip() else ""
    if not _HANGUL.fullmatch(last):
        return None
    return (ord(last) - 0xAC00) % 28 != 0


def _pattern(aliases: tuple[str, ...]) -> re.Pattern[str]:
    ordered = sorted(aliases, key=len, reverse=True)
    # 영문 상호는 다른 영단어 안(ALBANY 등)에서 바꾸지 않게
    words = [
        rf"(?<![A-Za-z]){re.escape(a)}(?![A-Za-z])" if a.isascii() else re.escape(a)
        for a in ordered
    ]
    alt = "|".join(words)
    # '다이나텍(DYNATECH)은' 처럼 괄호로 다시 쓴 상호는 이름 하나로 합친다
    return re.compile(
        rf"(?:{alt})(?:\((?:{alt})\))?(?P<josa>[은는이가을를과와](?![가-힣]))?"
    )


def rebrand_text(text: str, aliases: tuple[str, ...], name: str) -> str:
    """글 속 예시 상호를 name 으로 — 바로 뒤 조사는 받침에 맞춘다"""
    if not aliases or not name.strip():
        return text
    final = _final_consonant(name)

    def swap(m: re.Match[str]) -> str:
        josa = m.group("josa")
        if not josa:
            return name
        if final is None:
            return name + josa
        return name + _JOSA[josa][0 if final else 1]

    return _pattern(aliases).sub(swap, text)


def _is_link(text: str) -> bool:
    return text.startswith(("/", "http://", "https://", "mailto:", "tel:", "#"))


def _walk(value: object, aliases: tuple[str, ...], name: str) -> object:
    if isinstance(value, str):
        return value if _is_link(value) else rebrand_text(value, aliases, name)
    if isinstance(value, list):
        return [_walk(v, aliases, name) for v in value]
    if isinstance(value, dict):
        return {k: _walk(v, aliases, name) for k, v in value.items()}
    return value


def rebrand_value(
    raw: str | None, value_type: str, aliases: tuple[str, ...], name: str
) -> str | None:
    """저장된 설정 값 하나 — JSON 이면 안의 글자만 (주소 · 이미지 경로는 그대로)"""
    if not raw:
        return raw
    if value_type == "JSON":
        try:
            data = json.loads(raw)
        except ValueError:
            return raw
        changed = _walk(data, aliases, name)
        return raw if changed == data else json.dumps(changed, ensure_ascii=False)
    return raw if _is_link(raw) else rebrand_text(raw, aliases, name)


async def rebrand_samples(
    db: AsyncSession, tenant_id: uuid.UUID, template_code: str | None
) -> int:
    """살아 있는 섹션의 아직 고치지 않은 예시 값에서 상호를 바꾼다. 바꾼 칸 수"""
    aliases = BRAND_ALIASES.get(template_code or "")
    if not aliases:
        return 0
    name = (
        await db.execute(select(Tenant.name).where(Tenant.id == tenant_id))
    ).scalar_one_or_none()
    if not name or not name.strip():
        return 0
    await db.flush()
    rows = (
        await db.execute(
            select(SectionSetting)
            .join(Section, Section.id == SectionSetting.section_id)
            .where(
                SectionSetting.tenant_id == tenant_id,
                SectionSetting.is_sample.is_(True),
                Section.deleted_at.is_(None),
            )
        )
    ).scalars()
    changed = 0
    for row in rows:
        value = rebrand_value(row.field_value, row.value_type, aliases, name)
        if value != row.field_value:
            row.field_value = value
            changed += 1
    return changed


async def sample_blocks(
    db: AsyncSession, tenant_id: uuid.UUID, template_code: str | None
) -> list[dict]:
    """아직 예시 내용이 남은 블록 — 전환 결과 안내 (T-372). 페이지 순 · 블록 순.

    공개 안 하는 페이지 · 숨긴 블록 · 보관된 블록은 빼고, 고치지 않은 예시 칸 수를 센다.
    """
    from sqlalchemy import func

    from app.data.template_samples import load_titles
    from app.models.page import Page

    rows = (
        await db.execute(
            select(
                Section.id,
                Section.page_key,
                Section.label,
                func.count(SectionSetting.id),
            )
            .join(SectionSetting, SectionSetting.section_id == Section.id)
            .where(
                Section.tenant_id == tenant_id,
                Section.deleted_at.is_(None),
                Section.is_active.is_(True),
                SectionSetting.is_sample.is_(True),
            )
            .group_by(Section.id)
            .order_by(Section.page_key, Section.display_order)
        )
    ).all()
    if not rows:
        return []
    pages = {
        p.page_key: p
        for p in (
            await db.execute(
                select(Page).where(
                    Page.tenant_id == tenant_id, Page.deleted_at.is_(None)
                )
            )
        ).scalars()
    }
    titles = load_titles(template_code) if template_code else {}
    out: list[dict] = []
    for section_id, page_key, label, count in rows:
        page = pages.get(page_key)
        if page is not None and not page.is_public:
            continue
        out.append(
            {
                "section_id": section_id,
                "page_key": page_key,
                "page_title": page.title if page else titles.get(page_key, page_key),
                "label": label,
                "sample_count": count,
            }
        )
    return out
