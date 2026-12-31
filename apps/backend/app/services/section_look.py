"""블록 · 헤더 · 푸터 모양 고르기 (T-387, 스튜디오 기획 13장).

같은 템플릿 안에서 같은 설정 칸을 다르게 그리는 모양을 고른다. 글 · 사진 · 목록 ·
게시판 연결은 그대로고 `sections.style.look` 이름만 바뀐다 (마이그레이션 없음).

- 모양 목록 · 설명표(분위기 · 사진 비중 · 업종)는 `data/templates/{code}.looks.json`
- '블록 모양 바꾸기'는 이 모듈의 `change_look` 하나 — 스튜디오 버튼도 나중의 AI 도
  같은 함수를 부른다 (기획 13.1)
- 모양을 바꾸면 그 블록의 옮긴 글 거리(`move`)는 지운다 — 칸 자리가 달라져서.
  얹은 요소(`place`)는 하위 블록이라 그대로다
- 새 모양이 쓰는 사진 칸이 비어 있으면 템플릿 예시 사진을 넣어 둔다 (2026-12-27
  사용자 결정 — 고객이 지우면 홈페이지가 '이미지 없음'을 그린다). 이미 넣은 사진은
  건드리지 않고, 되돌려도 지우지 않는다
- 헤더 · 푸터 모양은 떠 있는 요소 설정(`floating_*` 의 `chrome`)에 — 초안 · [공개]
"""

import json
import uuid
from datetime import UTC, datetime
from typing import Any
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.data.template_samples import load_looks
from app.models.section import Section, SectionSetting
from app.services import code_layout
from app.services.template_assets import resolve_sample_value

CONTENT_BLOCK = "CONTENT_BLOCK"
CHROME_PARTS = ("header", "footer")

MSG_NOT_FOUND = "블록을 찾을 수 없어요."
MSG_NO_TEMPLATE = "지금 디자인(템플릿)에서는 모양을 고를 수 없어요."
MSG_OTHER_TEMPLATE = "다른 템플릿의 블록이라 모양을 고를 수 없어요."
MSG_NO_LOOKS = "이 블록은 아직 다른 모양이 없어요."
MSG_UNKNOWN_LOOK = "이 블록에 없는 모양이에요."
MSG_UNKNOWN_CHROME = "지금 템플릿에 없는 헤더 · 푸터 모양이에요."


class LookError(Exception):
    def __init__(self, status: int, message: str) -> None:
        super().__init__(message)
        self.status = status
        self.message = message


def kind_key(section_type: str, layout: str | None) -> str:
    """모양 목록의 블록 종류 — 코드형 블록은 배치(layout)까지"""
    if section_type == CONTENT_BLOCK:
        return f"{CONTENT_BLOCK}:{layout or ''}"
    return section_type


def block_looks(code: str | None, kind: str) -> dict | None:
    """그 템플릿 · 그 종류의 {default, looks} — 고를 모양이 없으면 None"""
    if not code:
        return None
    entry = (load_looks(code).get("blocks") or {}).get(kind)
    if not entry or len(entry.get("looks") or []) < 2:
        return None
    return entry


def chrome_looks(code: str | None, part: str) -> dict | None:
    if not code:
        return None
    return load_looks(code).get(part) or None


def _find(entry: dict, key: str) -> dict | None:
    return next((look for look in entry["looks"] if look["key"] == key), None)


def check_chrome(code: str | None, chrome: dict[str, Any] | None) -> None:
    """헤더 · 푸터 모양 이름이 지금 템플릿에 있는지 — 없으면 LookError(400)"""
    for part in CHROME_PARTS:
        key = (chrome or {}).get(part)
        if key is None:
            continue
        entry = chrome_looks(code, part)
        if entry is None or _find(entry, key) is None:
            raise LookError(400, MSG_UNKNOWN_CHROME)


def _setting_value(value: Any) -> tuple[str, str]:
    value = resolve_sample_value(value)
    if isinstance(value, str):
        return value, "STRING"
    return json.dumps(value, ensure_ascii=False), "JSON"


def _blank(value: str | None) -> bool:
    return value is None or value.strip() in ("", "[]", "{}", "null")


def _fill_samples(section: Section, fill: dict[str, Any]) -> None:
    """새 모양이 쓰는 빈 사진 칸에 템플릿 예시 사진 — 고객 값은 그대로"""
    settings = {s.field_key: s for s in section.settings}
    now = datetime.now(UTC)
    for key, raw in fill.items():
        current = settings.get(key)
        if current is not None and not _blank(current.field_value):
            continue
        value, value_type = _setting_value(raw)
        if current is not None:
            current.field_value = value
            current.value_type = value_type
            current.is_sample = True
            current.updated_at = now
            continue
        section.settings.append(
            SectionSetting(
                id=uuid.uuid4(),
                tenant_id=section.tenant_id,
                section_id=section.id,
                field_key=key,
                field_value=value,
                value_type=value_type,
                is_sample=True,
                created_at=now,
                updated_at=now,
            )
        )


def _public_group(entry: dict | None) -> dict | None:
    """화면에 보낼 모양 묶음 — 예시 값(fill)은 서버만 쓴다"""
    if not entry or len(entry.get("looks") or []) < 2:
        return None
    return {
        "default": entry["default"],
        "looks": [
            {k: v for k, v in look.items() if k != "fill"} for look in entry["looks"]
        ],
    }


async def available_looks(db: AsyncSession, tenant_id: UUID) -> dict[str, Any]:
    """지금 템플릿에서 고를 수 있는 블록 · 헤더 · 푸터 모양 (T-388 스튜디오)"""
    code = await code_layout.current_code(db, tenant_id)
    looks = load_looks(code) if code else {}
    blocks = {
        kind: group
        for kind, entry in (looks.get("blocks") or {}).items()
        if (group := _public_group(entry))
    }
    return {
        "code": code,
        "blocks": blocks,
        "header": _public_group(looks.get("header")),
        "footer": _public_group(looks.get("footer")),
    }


def check_look(code: str | None, section: Section, look: str | None) -> dict | None:
    """고를 수 있는 모양인지 — 고른 모양(기본이면 None). 안 되면 LookError(400).

    스튜디오 버튼과 스튜디오 명령 검사(T-391)가 함께 쓴다. section.settings 를 읽는다.
    """
    if code is None:
        raise LookError(400, MSG_NO_TEMPLATE)
    if section.template_code != code:
        raise LookError(400, MSG_OTHER_TEMPLATE)
    layout = next(
        (s.field_value for s in section.settings if s.field_key == "layout"), None
    )
    entry = block_looks(code, kind_key(section.section_type, layout))
    if entry is None:
        raise LookError(400, MSG_NO_LOOKS)
    if look is None or look == entry["default"]:
        return None
    target = _find(entry, look)
    if target is None:
        raise LookError(400, MSG_UNKNOWN_LOOK)
    return target


def find_chrome_look(code: str | None, part: str, look: str | None) -> None:
    """헤더 · 푸터 모양 하나 검사 — 없으면 LookError(400)"""
    if look is None:
        if chrome_looks(code, part) is None:
            raise LookError(400, MSG_UNKNOWN_CHROME)
        return
    check_chrome(code, {part: look})


async def change_look(
    db: AsyncSession, tenant_id: UUID, section_id: UUID, look: str | None
) -> Section:
    """블록 모양 바꾸기 — look 이 None 이거나 기본 모양이면 기본으로. 저장까지 한다"""
    section = (
        await db.execute(
            select(Section)
            .where(
                Section.id == section_id,
                Section.tenant_id == tenant_id,
                Section.deleted_at.is_(None),
            )
            .options(selectinload(Section.settings))
        )
    ).scalar_one_or_none()
    if section is None:
        raise LookError(404, MSG_NOT_FOUND)
    code = await code_layout.current_code(db, tenant_id)
    target = check_look(code, section, look)

    style = dict(section.style or {})
    before = style.get("look")
    after = target["key"] if target else None
    if before != after:
        # 모양이 바뀌면 칸 자리가 달라진다
        # — 옮긴 거리 · 자동 간격 묶음은 풀린다 (T-408b)
        style.pop("move", None)
        style.pop("groups", None)
    style.pop("look", None)
    if after:
        style["look"] = after
    section.style = style
    if target and target.get("fill"):
        _fill_samples(section, target["fill"])
    section.updated_at = datetime.now(UTC)
    await db.commit()
    db.expire_all()
    return (
        await db.execute(
            select(Section)
            .where(Section.id == section_id)
            .options(selectinload(Section.settings))
        )
    ).scalar_one()
