"""말로 꾸미기 — 고른 블록 하나 (T-392, 스튜디오 기획 14장 · 14.4).

스튜디오에서 블록을 고르고 말로 요청하면 AI 가 그 블록의 글 · 디자인 · 모양 명령을
만든다. 서버는 사람이 버튼을 누를 때와 같은 검사(`studio_command.check_commands`)로
하나씩 보고 통과 · 거절을 돌려준다. **저장하지 않는다** — 스튜디오가 미리 보여 주고
[적용]을 누르면 지금 저장 길로 넣는다.

- AI 에 보내는 것: 고른 블록의 종류 · 이름 · 글 칸 · 디자인 값 · 고를 수 있는 모양과
  디자인 값 범위뿐. 진짜 id 대신 별명(b1 …), 회원 · 문의 · 예약 · 게시글은 보내지 않는다
- 고른 블록이 아닌 블록 · 글 · 디자인 · 모양이 아닌 명령은 거절 (블록 넣기 · 순서 ·
  게시판 연결 · 헤더 · 푸터는 T-393)
- 한도: 'AI 문구 추천' 월 한도를 함께 쓴다 (action_type = assist_studio_edit)
- 모델이 답했으면 형식이 틀려도 사용량에 넣는다. 늦거나 틀리면 502 "다시 요청해 주세요"
- 감사 기록에는 결과 숫자 · 시간 · 사용량만, 요청 원문은 남기지 않는다
"""

import asyncio
import json
import logging
import time
import typing
import uuid
from dataclasses import dataclass, field
from typing import Any, Literal

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.audit import log_action
from app.core.config import settings
from app.models.ai import AiUsageLog
from app.models.board import Board
from app.models.page import Page
from app.models.section import Section
from app.models.user import User
from app.schemas.ai import CopyUsageInfo
from app.schemas.section_style import DeviceStyle
from app.schemas.studio_ai import StudioEditRequest, StudioEditResponse
from app.schemas.studio_command import CommandResult
from app.services import ai as ai_service
from app.services import board as board_service
from app.services import (
    board_latest,
    code_layout,
    edit,
    section_look,
    section_manage,
    studio_command,
)
from app.services.ai_prompts import (
    STUDIO_PAGE_PROMPT_VERSION,
    STUDIO_PROMPT_VERSION,
    STUDIO_SITE_PROMPT_VERSION,
    build_studio_messages,
    build_studio_page_messages,
    build_studio_site_messages,
)
from app.services.rich_text import RICH_TEXT_VALUE_TYPE, to_plain_text

logger = logging.getLogger("app.ai")

ACTION_TYPE = f"{ai_service.ASSIST_ACTION_PREFIX}studio_edit"
AUDIT_ACTION = "STUDIO_AI_EDIT"

# 블록 하나에서 말로 바꿀 수 있는 일 — 페이지 전체는 스튜디오 명령 모두 (T-393a)
ALLOWED_OPS = frozenset({"set_fields", "set_style", "set_look"})
PAGE_OPS = studio_command._KNOWN_OPS
FIELD_SEND_MAX = 30  # 블록마다 보낼 글 칸 수
VALUE_SEND_MAX = 300  # 칸마다 보낼 글자 수
COMMAND_MAX = 15
# 페이지 전체 (T-393a) — 블록마다 보낼 글 칸 · 글자 수를 줄인다
PAGE_FIELD_MAX = 8
PAGE_VALUE_MAX = 80
PAGE_BLOCK_MAX = 60
# 사이트 전체 (T-393b) — 디자인 · 모양 · 헤더 · 푸터만, 글은 보내지 않는다
SITE_OPS = frozenset({"set_style", "set_look", "set_chrome_look"})
SITE_PAGE_MAX = 30
SITE_BLOCK_MAX = 200
SITE_COMMAND_MAX = 40
SUMMARY_MAX = 120
# 글 칸이 아닌 설정 (배치 · 게시판 연결 · 콘텐츠 연결)
_NOT_TEXT = frozenset(
    {
        "layout",
        board_latest.LATEST_BOARD_FIELD,
        board_latest.POST_COUNT_FIELD,
    }
)
_TEXT_TYPES = frozenset({"STRING", RICH_TEXT_VALUE_TYPE})

MSG_FAILED = "AI 가 답을 만들지 못했어요. 다시 요청해 주세요."
MSG_LIMIT = "이번 달 AI 사용 한도를 다 썼어요. 직접 바꿀 수는 있어요."
MSG_NO_SECTION = "블록을 찾을 수 없어요."
MSG_ONLY_BLOCK = "고른 블록만 바꿔요."
MSG_LATER = (
    "블록 하나에서는 글 · 디자인 · 모양만 바꿔요. "
    "블록 넣기 · 순서는 [이 페이지 전체]에서 요청해 주세요."
)
MSG_PAGE_TOO_BIG = "블록이 너무 많아요. 블록을 골라 [이 블록]으로 요청해 주세요."
MSG_SITE_ONLY = (
    "사이트 전체에서는 디자인 · 모양 · 헤더 · 푸터만 바꿔요. "
    "글 · 블록 넣기 · 순서 · 숨기기는 [이 페이지 전체]에서 요청해 주세요."
)
MSG_SITE_TOO_BIG = (
    "페이지 · 블록이 너무 많아요. 페이지마다 [이 페이지 전체]로 요청해 주세요."
)

OUTCOME_DONE = "done"
OUTCOME_FAILED = "failed"
OUTCOME_LIMIT = "limit"


def _range(info: Any) -> str:
    """디자인 값 하나의 범위 글 — pydantic 칸 정보에서 바로 만들어 스키마와 맞춘다"""
    low = high = None
    for meta in info.metadata:
        low = getattr(meta, "ge", low)
        high = getattr(meta, "le", high)
    if low is not None or high is not None:
        return f"{low}~{high}"
    choices: list[str] = []
    for arg in typing.get_args(info.annotation):
        if typing.get_origin(arg) is Literal:
            choices += [json.dumps(v) for v in typing.get_args(arg)]
        elif arg is bool:
            choices.append("true/false")
        elif arg is str:
            choices.append("#RRGGBB 색")  # 남은 글 값은 색뿐 (사진 주소는 뺐다)
    return " | ".join(choices) or "값"


def style_guide() -> str:
    lines = []
    for name, info in DeviceStyle.model_fields.items():
        if name in ("bgImage", "hidden"):
            continue  # 사진 주소 · 숨기기는 말로 바꾸지 않는다
        lines.append(f"     {name}: {_range(info)}")
    return "\n".join(lines)


def _text_fields(
    section: Section, count: int = FIELD_SEND_MAX, length: int = VALUE_SEND_MAX
) -> dict[str, dict[str, Any]]:
    fields: dict[str, dict[str, Any]] = {}
    for s in sorted(section.settings, key=lambda row: row.field_key):
        key = s.field_key
        if (
            key in _NOT_TEXT
            or s.value_type not in _TEXT_TYPES
            or edit._value_type(key) == "url"
        ):
            continue
        value = s.field_value or ""
        if s.value_type == RICH_TEXT_VALUE_TYPE:
            value = to_plain_text(value)
        fields[key] = {"value": value[:length], "max": edit._max_len(key)}
        if len(fields) >= count:
            break
    return fields


def _looks(code: str | None, section: Section) -> dict[str, Any] | None:
    layout = next(
        (s.field_value for s in section.settings if s.field_key == "layout"), None
    )
    if code is None or section.template_code != code:
        return None
    entry = section_look.block_looks(
        code, section_look.kind_key(section.section_type, layout)
    )
    if entry is None:
        return None
    return {
        "default": entry["default"],
        "current": (section.style or {}).get("look") or entry["default"],
        "choices": [
            {"key": look["key"], "label": look.get("label"), "tags": look.get("tags")}
            for look in entry["looks"]
        ],
    }


def describe(alias: str, section: Section, code: str | None) -> dict[str, Any]:
    """AI 에 보낼 블록 정보 — 옮긴 자리 · 얹은 자리는 빼고 (말로 바꾸지 않는다)"""
    style = {
        k: v
        for k, v in (section.style or {}).items()
        if k not in studio_command.STYLE_LOCKED
    }
    block: dict[str, Any] = {
        "block": alias,
        "type": section.section_type,
        "name": section.label,
        "fields": _text_fields(section),
        "style": style,
    }
    looks = _looks(code, section)
    if looks:
        block["looks"] = looks
    return block


def parse_answer(
    content: str, limit: int = COMMAND_MAX
) -> tuple[str, list[dict[str, Any]]]:
    """모델 답 → (요약, 명령 목록). 형식이 틀리면 ValueError"""
    parsed = json.loads(ai_service._strip_code_fence(content))
    if not isinstance(parsed, dict):
        raise ValueError("답이 객체가 아니에요.")
    commands = parsed.get("commands")
    if not isinstance(commands, list):
        raise ValueError("명령 목록이 없어요.")
    summary = parsed.get("summary")
    text = summary.strip()[:SUMMARY_MAX] if isinstance(summary, str) else ""
    return text, [c for c in commands if isinstance(c, dict)][:limit]


def _fix_fields(raw: dict[str, Any], section: Section | None) -> dict[str, Any]:
    """글 칸 값을 지금 칸 형식에 맞춘다 — 글만 준 칸 · 서식 글 칸은 rich 로"""
    values = raw.get("values")
    if raw.get("op") != "set_fields" or not isinstance(values, dict) or not section:
        return raw
    types_by_key = {s.field_key: s.value_type for s in section.settings}
    fixed: dict[str, Any] = {}
    for key, given in values.items():
        if isinstance(given, str):
            given = {"value": given}
        if isinstance(given, dict) and types_by_key.get(key) == RICH_TEXT_VALUE_TYPE:
            given = {**given, "format": "rich"}
        fixed[key] = given
    return {**raw, "values": fixed}


_DEVICES = ("pc", "tablet", "mobile")


def _fix_style(raw: dict[str, Any]) -> dict[str, Any]:
    """기기 없이 준 디자인 값(paddingTop …)은 PC 값으로 — 모델이 자주 pc 를 빼먹는다.
    기기 칸 · 글자 스타일 등 다른 칸은 그대로 두고 검사기가 본다"""
    style = raw.get("style")
    if raw.get("op") != "set_style" or not isinstance(style, dict):
        return raw
    loose = {k: v for k, v in style.items() if k in DeviceStyle.model_fields}
    if not loose:
        return raw
    rest = {k: v for k, v in style.items() if k not in loose}
    given = rest.get("pc")
    pc: dict[str, Any] = given if isinstance(given, dict) else {}
    return {**raw, "style": {**rest, "pc": {**loose, **pc}}}


async def _boards(db: AsyncSession, tenant_id: uuid.UUID) -> list[Board]:
    """최근 글 블록에 이을 수 있는 게시판 — 직접 만든 게시판 · 공지 (회원 전용 빼고)"""
    rows = (
        await db.execute(
            select(Board)
            .where(Board.tenant_id == tenant_id, Board.deleted_at.is_(None))
            .order_by(Board.created_at)
        )
    ).scalars()
    return [
        b
        for b in rows
        if b.system_key in (None, board_service.NOTICE_KEY)
        and not board_service.is_member_only(b)
    ]


def _brief_style(section: Section) -> dict[str, Any]:
    """페이지 전체에 보낼 디자인 — 기기 값 · 모양만 (글자 스타일 · 옮긴 자리 빼고)"""
    style = section.style or {}
    return {k: v for k, v in style.items() if k in ("pc", "tablet", "mobile", "look")}


def _chrome(code: str | None, part: str) -> dict[str, Any] | None:
    entry = section_look.chrome_looks(code, part)
    if not entry or len(entry.get("looks") or []) < 2:
        return None
    return {
        "default": entry["default"],
        "choices": [{"key": x["key"], "label": x.get("label")} for x in entry["looks"]],
    }


@dataclass
class PageContext:
    """페이지 전체 요청에서 AI 에 보낸 별명 — 답을 검사할 때 진짜 값으로"""

    boards: dict[str, Board] = field(default_factory=dict)
    kinds: list[dict[str, Any]] = field(default_factory=list)


async def describe_page(
    db: AsyncSession,
    tenant_id: uuid.UUID,
    page: Page,
    sections: list[Section],
    aliases: dict[str, Any],
    code: str | None,
    focus: str | None,
) -> tuple[dict[str, Any], PageContext]:
    """페이지 전체 정보 — 블록마다 종류 · 이름 · 짧은 글 · 디자인 · 모양,
    넣을 수 있는 블록 종류 · 게시판(별명) · 헤더 · 푸터 모양"""
    by_id = {t.id: a for a, t in aliases.items()}
    blocks: list[dict[str, Any]] = []
    for section in sections:
        block: dict[str, Any] = {
            "block": by_id[section.id],
            "type": section.section_type,
            "name": section.label,
            "fields": _text_fields(section, PAGE_FIELD_MAX, PAGE_VALUE_MAX),
            "style": _brief_style(section),
        }
        if not section.is_active:
            block["hidden"] = True
        if section.parent_section_id is not None:
            parent = by_id.get(section.parent_section_id)
            block["inside"] = parent
        looks = _looks(code, section)
        if looks:
            block["looks"] = {
                "current": looks["current"],
                "choices": [
                    {"key": c["key"], "label": c["label"]} for c in looks["choices"]
                ],
            }
        blocks.append(block)
    ctx = PageContext()
    try:
        limits = await section_manage.get_limits(db, tenant_id, page.page_key)
        ctx.kinds = [
            {
                "type": k["section_type"],
                "variant": k.get("variant"),
                "label": k.get("label"),
            }
            for k in limits.addable_types
        ]
    except section_manage.PageNotFoundError:
        ctx.kinds = []
    boards = await _boards(db, tenant_id)
    ctx.boards = {f"g{i}": b for i, b in enumerate(boards, start=1)}
    info: dict[str, Any] = {
        "page": {"title": page.title, "key": page.page_key},
        "blocks": blocks,
        "insertable": ctx.kinds,
        "boards": [{"board": a, "name": b.name} for a, b in ctx.boards.items()],
    }
    for part in ("header", "footer"):
        chrome = _chrome(code, part)
        if chrome:
            info[part] = chrome
    if focus:
        info["focus"] = focus
    return info, ctx


def _real_board(raw: dict[str, Any], ctx: PageContext) -> dict[str, Any]:
    """게시판 별명(g1 …) → 진짜 id. 모르는 이름은 그대로 — 검사기가 거절한다"""
    board = raw.get("board")
    if raw.get("op") in ("insert_block", "link_board") and isinstance(board, str):
        found = ctx.boards.get(board)
        if found is not None:
            return {**raw, "board": str(found.id)}
    return raw


def _label_inserts(results: list[CommandResult], ctx: PageContext) -> None:
    """넣을 블록에 화면 이름 — 블록 추가 창과 같은 이름"""
    for r in results:
        if r.ok and r.op == "insert_block" and isinstance(r.after, dict):
            kind = next(
                (
                    k
                    for k in ctx.kinds
                    if k["type"] == r.after.get("section_type")
                    and k["variant"] == r.after.get("variant")
                ),
                None,
            )
            r.after["label"] = (kind or {}).get("label") or r.after.get("section_type")


@dataclass
class SitePage:
    """사이트 전체 요청의 페이지 하나 — 블록 별명은 사이트 전체에서 하나뿐 (b1 …)"""

    page: Page
    sections: list[Section]
    aliases: dict[str, Any]


async def site_pages(
    db: AsyncSession, tenant_id: uuid.UUID, current: Page
) -> list[SitePage]:
    """지금 페이지를 맨 앞에, 나머지는 메뉴 순서. 블록 없는 페이지는 뺀다"""
    pages = list(
        (
            await db.execute(
                select(Page)
                .where(Page.tenant_id == tenant_id, Page.deleted_at.is_(None))
                .order_by(Page.display_order, Page.created_at)
            )
        ).scalars()
    )
    pages.sort(key=lambda p: p.id != current.id)
    out: list[SitePage] = []
    count = 0
    for page in pages:
        sections = await studio_command.page_sections(db, tenant_id, page)
        if not sections:
            continue
        aliases = {
            f"b{count + i}": t
            for i, t in enumerate(
                studio_command.make_aliases(sections).values(), start=1
            )
        }
        count += len(sections)
        out.append(SitePage(page=page, sections=sections, aliases=aliases))
    return out


def describe_site(
    site: list[SitePage], code: str | None, focus: str | None
) -> dict[str, Any]:
    """사이트 전체 정보 — 페이지마다 블록 종류 · 이름 · 디자인 · 모양 (글은 빼고)"""
    pages: list[dict[str, Any]] = []
    for index, sp in enumerate(site):
        by_id = {t.id: a for a, t in sp.aliases.items()}
        blocks: list[dict[str, Any]] = []
        for section in sp.sections:
            block: dict[str, Any] = {
                "block": by_id[section.id],
                "type": section.section_type,
                "name": section.label,
                "style": _brief_style(section),
            }
            if not section.is_active:
                block["hidden"] = True
            if section.parent_section_id is not None:
                block["inside"] = by_id.get(section.parent_section_id)
            looks = _looks(code, section)
            if looks:
                block["looks"] = {
                    "current": looks["current"],
                    "choices": [
                        {"key": c["key"], "label": c["label"]} for c in looks["choices"]
                    ],
                }
            blocks.append(block)
        entry: dict[str, Any] = {"page": sp.page.title, "blocks": blocks}
        if index == 0:
            entry["current"] = True
        pages.append(entry)
    info: dict[str, Any] = {"pages": pages}
    for part in ("header", "footer"):
        chrome = _chrome(code, part)
        if chrome:
            info[part] = chrome
    if focus:
        info["focus"] = focus
    return info


async def check_site(
    db: AsyncSession,
    tenant_id: uuid.UUID,
    site: list[SitePage],
    commands: list[dict[str, Any]],
) -> list[CommandResult]:
    """페이지마다 검사기로 — 디자인 · 모양 · 헤더 · 푸터만, 나머지는 이유와 함께 거절.
    헤더 · 푸터와 모르는 블록은 지금 페이지(맨 앞)에서 검사한다"""
    results: dict[int, CommandResult] = {}
    groups: dict[uuid.UUID, list[tuple[int, dict[str, Any]]]] = {}
    for index, raw in enumerate(commands):
        op = raw.get("op") if isinstance(raw.get("op"), str) else None
        block = raw.get("block") if isinstance(raw.get("block"), str) else None
        if op in studio_command._KNOWN_OPS and op not in SITE_OPS:
            results[index] = CommandResult(
                index=index, op=op, ok=False, reason=MSG_SITE_ONLY, block=block
            )
            continue
        owner = next((sp for sp in site if block in sp.aliases), site[0])
        groups.setdefault(owner.page.id, []).append((index, raw))
    by_page = {sp.page.id: sp for sp in site}
    for page_id, items in groups.items():
        checked = await studio_command.check_commands(
            db, tenant_id, page_id, by_page[page_id].aliases, [r for _, r in items]
        )
        for (index, _), result in zip(items, checked, strict=True):
            results[index] = result.model_copy(
                update={"index": index, "page_id": page_id if result.ok else None}
            )
    return [results[i] for i in sorted(results)]


async def _ask(messages: list) -> tuple[str, int]:
    options: dict[str, Any] = {"max_retries": 0}
    if settings.ai_layout_reasoning_effort:
        options["reasoning_effort"] = settings.ai_layout_reasoning_effort
    return await asyncio.wait_for(
        ai_service._call_model(messages, **options),
        timeout=settings.ai_studio_timeout_seconds,
    )


def _usage(used: int, limit: int | None) -> CopyUsageInfo:
    remaining = None if limit is None else max(limit - used, 0)
    return CopyUsageInfo(used=used, limit=limit, remaining=remaining)


async def check(
    db: AsyncSession,
    tenant_id: uuid.UUID,
    page_id: uuid.UUID,
    aliases: dict[str, Any],
    target: str | None,
    commands: list[dict[str, Any]],
) -> list[CommandResult]:
    """검사기로 — 블록 하나(target)면 그 블록의 글 · 디자인 · 모양만,
    나머지는 이유와 함께 거절. target 이 없으면(페이지 전체) 스튜디오 명령 모두"""
    results: dict[int, CommandResult] = {}
    to_check: list[tuple[int, dict[str, Any]]] = []
    for index, raw in enumerate(commands):
        op = raw.get("op") if isinstance(raw.get("op"), str) else None
        block = raw.get("block") if isinstance(raw.get("block"), str) else None
        reason: str | None = None
        if target is not None:
            if op in ALLOWED_OPS and block != target:
                reason = MSG_ONLY_BLOCK
            elif op in studio_command._KNOWN_OPS and op not in ALLOWED_OPS:
                reason = MSG_LATER
        if reason is None:
            to_check.append((index, raw))
            continue
        results[index] = CommandResult(
            index=index, op=op, ok=False, reason=reason, block=block
        )
    if to_check:
        checked = await studio_command.check_commands(
            db, tenant_id, page_id, aliases, [raw for _, raw in to_check]
        )
        for (index, _), result in zip(to_check, checked, strict=True):
            results[index] = result.model_copy(update={"index": index})
    return [results[i] for i in sorted(results)]


async def studio_edit(
    db: AsyncSession,
    tenant_id: uuid.UUID,
    user: User,
    request: StudioEditRequest,
) -> StudioEditResponse:
    try:
        page = await studio_command.load_page(db, tenant_id, request.page_id)
    except studio_command.PageMissing as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)
        ) from exc
    sections = await studio_command.page_sections(db, tenant_id, page)
    aliases = studio_command.make_aliases(sections)
    by_alias = {a: s for a, s in zip(aliases, sections, strict=True)}
    focus = next((a for a, t in aliases.items() if t.id == request.section_id), None)
    if request.section_id is not None and focus is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail=MSG_NO_SECTION
        )
    whole_page = request.scope == "page"
    whole_site = request.scope == "site"
    if whole_page and len(sections) > PAGE_BLOCK_MAX:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail=MSG_PAGE_TOO_BIG
        )
    site: list[SitePage] = []
    if whole_site:
        site = await site_pages(db, tenant_id, page)
        if not site:
            site = [SitePage(page=page, sections=sections, aliases=aliases)]
        blocks = sum(len(sp.sections) for sp in site)
        if len(site) > SITE_PAGE_MAX or blocks > SITE_BLOCK_MAX:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST, detail=MSG_SITE_TOO_BIG
            )
        # 지금 페이지가 맨 앞이라 별명이 같다 — 고른 블록도 그대로
    version = (
        STUDIO_SITE_PROMPT_VERSION
        if whole_site
        else STUDIO_PAGE_PROMPT_VERSION
        if whole_page
        else STUDIO_PROMPT_VERSION
    )
    audit_target = (
        ("section", request.section_id)
        if request.scope == "block"
        else ("page", page.id)
    )

    tenant = await ai_service._get_tenant(db, tenant_id)
    limit = ai_service.monthly_limit(tenant.plan_type)
    used = await ai_service.copy_quota_used(db, tenant_id)
    if limit is not None and used >= limit:
        await _audit(
            db, user, tenant_id, audit_target, version, OUTCOME_LIMIT, 0, 0, 0, 0
        )
        await db.commit()
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=MSG_LIMIT
        )
    await ai_service.ensure_not_abusing(tenant_id)

    code = await code_layout.current_code(db, tenant_id)
    ctx = PageContext()
    if whole_site:
        messages = build_studio_site_messages(
            site_json=json.dumps(describe_site(site, code, focus), ensure_ascii=False),
            style_guide=style_guide(),
            instruction=request.instruction,
        )
    elif whole_page:
        info, ctx = await describe_page(
            db, tenant_id, page, sections, aliases, code, focus
        )
        messages = build_studio_page_messages(
            page_json=json.dumps(info, ensure_ascii=False),
            style_guide=style_guide(),
            instruction=request.instruction,
        )
    else:
        assert focus is not None  # 스키마가 블록 범위엔 section_id 를 요구한다
        block = describe(focus, by_alias[focus], code)
        messages = build_studio_messages(
            alias=focus,
            block_json=json.dumps(block, ensure_ascii=False),
            style_guide=style_guide(),
            instruction=request.instruction,
        )
    started = time.monotonic()
    try:
        content, tokens = await _ask(messages)
    except Exception as exc:  # noqa: BLE001 - 시간 초과 · 모델 장애 · 키 없음
        logger.warning("AI 말로 꾸미기 호출 실패 page=%s", page.id, exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY, detail=MSG_FAILED
        ) from exc
    ms = int((time.monotonic() - started) * 1000)

    # 모델이 답했으면 비용이 들었다 — 형식이 틀려도 사용량에 넣는다
    db.add(
        AiUsageLog(
            tenant_id=tenant_id,
            user_id=user.id,
            action_type=ACTION_TYPE,
            tokens_used=tokens,
        )
    )
    used += 1
    logger.info(
        "ai_cost action=%s tenant=%s tokens=%d cost_usd=%.6f",
        ACTION_TYPE,
        tenant_id,
        tokens,
        ai_service.estimate_cost_usd(tokens),
    )
    try:
        summary, commands = parse_answer(
            content, SITE_COMMAND_MAX if whole_site else COMMAND_MAX
        )
    except (ValueError, TypeError):
        logger.warning("AI 말로 꾸미기 형식 오류 page=%s", page.id)
        await _audit(
            db,
            user,
            tenant_id,
            audit_target,
            version,
            OUTCOME_FAILED,
            0,
            0,
            ms,
            tokens,
        )
        await db.commit()
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY, detail=MSG_FAILED
        ) from None

    fixed = []
    for raw in commands:
        block_alias = raw.get("block")
        section = by_alias.get(block_alias) if isinstance(block_alias, str) else None
        fixed.append(_real_board(_fix_fields(_fix_style(raw), section), ctx))
    if whole_site:
        results = await check_site(
            db, tenant_id, site, [_fix_style(raw) for raw in commands]
        )
    else:
        target = None if whole_page else focus
        results = await check(db, tenant_id, page.id, aliases, target, fixed)
        _label_inserts(results, ctx)
    ok_count = sum(1 for r in results if r.ok)
    await _audit(
        db,
        user,
        tenant_id,
        audit_target,
        version,
        OUTCOME_DONE,
        ok_count,
        len(results) - ok_count,
        ms,
        tokens,
    )
    await db.commit()
    return StudioEditResponse(
        scope=request.scope,
        summary=summary,
        results=results,
        ok_count=ok_count,
        rejected_count=len(results) - ok_count,
        usage=_usage(used, limit),
        prompt_version=version,
        boards={str(b.id): b.name for b in ctx.boards.values()},
        pages={str(sp.page.id): sp.page.title for sp in site},
    )


async def _audit(
    db: AsyncSession,
    user: User,
    tenant_id: uuid.UUID,
    target: tuple[str, uuid.UUID | None],
    version: str,
    outcome: str,
    ok: int,
    rejected: int,
    ms: int,
    tokens: int,
) -> None:
    """감사 기록 — 결과 숫자 · 처리 시간 · 사용량만 (요청 원문 · 모델 입력은 빼고)"""
    await log_action(
        db,
        user,
        action=AUDIT_ACTION,
        target_type=target[0],
        target_id=target[1],
        after={
            "outcome": outcome,
            "ok": ok,
            "rejected": rejected,
            "ms": ms,
            "tokens": tokens,
            "prompt_version": version,
        },
        tenant_id=tenant_id,
    )


__all__ = [
    "ACTION_TYPE",
    "check",
    "describe",
    "describe_page",
    "describe_site",
    "parse_answer",
    "studio_edit",
    "style_guide",
]
