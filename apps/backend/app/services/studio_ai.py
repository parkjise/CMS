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
from typing import Any, Literal

from fastapi import HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.audit import log_action
from app.core.config import settings
from app.models.ai import AiUsageLog
from app.models.section import Section
from app.models.user import User
from app.schemas.ai import CopyUsageInfo
from app.schemas.section_style import DeviceStyle
from app.schemas.studio_ai import StudioEditRequest, StudioEditResponse
from app.schemas.studio_command import CommandResult
from app.services import ai as ai_service
from app.services import board_latest, code_layout, edit, section_look, studio_command
from app.services.ai_prompts import STUDIO_PROMPT_VERSION, build_studio_messages
from app.services.rich_text import RICH_TEXT_VALUE_TYPE, to_plain_text

logger = logging.getLogger("app.ai")

ACTION_TYPE = f"{ai_service.ASSIST_ACTION_PREFIX}studio_edit"
AUDIT_ACTION = "STUDIO_AI_EDIT"

# 이번에 말로 바꿀 수 있는 일 — 나머지는 T-393
ALLOWED_OPS = frozenset({"set_fields", "set_style", "set_look"})
FIELD_SEND_MAX = 30  # 블록마다 보낼 글 칸 수
VALUE_SEND_MAX = 300  # 칸마다 보낼 글자 수
COMMAND_MAX = 10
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
MSG_LATER = "이번에는 고른 블록의 글 · 디자인 · 모양만 바꿔요."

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


def _text_fields(section: Section) -> dict[str, dict[str, Any]]:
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
        fields[key] = {"value": value[:VALUE_SEND_MAX], "max": edit._max_len(key)}
        if len(fields) >= FIELD_SEND_MAX:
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


def parse_answer(content: str) -> tuple[str, list[dict[str, Any]]]:
    """모델 답 → (요약, 명령 목록). 형식이 틀리면 ValueError"""
    parsed = json.loads(ai_service._strip_code_fence(content))
    if not isinstance(parsed, dict):
        raise ValueError("답이 객체가 아니에요.")
    commands = parsed.get("commands")
    if not isinstance(commands, list):
        raise ValueError("명령 목록이 없어요.")
    summary = parsed.get("summary")
    text = summary.strip()[:SUMMARY_MAX] if isinstance(summary, str) else ""
    return text, [c for c in commands if isinstance(c, dict)][:COMMAND_MAX]


def _fix_fields(raw: dict[str, Any], section: Section) -> dict[str, Any]:
    """글 칸 값을 지금 칸 형식에 맞춘다 — 글만 준 칸 · 서식 글 칸은 rich 로"""
    values = raw.get("values")
    if raw.get("op") != "set_fields" or not isinstance(values, dict):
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
    target: str,
    commands: list[dict[str, Any]],
) -> list[CommandResult]:
    """고른 블록의 글 · 디자인 · 모양만 검사기로 — 나머지는 이유와 함께 거절"""
    results: dict[int, CommandResult] = {}
    to_check: list[tuple[int, dict[str, Any]]] = []
    for index, raw in enumerate(commands):
        op = raw.get("op") if isinstance(raw.get("op"), str) else None
        block = raw.get("block") if isinstance(raw.get("block"), str) else None
        if op in ALLOWED_OPS and block != target:
            reason = MSG_ONLY_BLOCK
        elif op in studio_command._KNOWN_OPS and op not in ALLOWED_OPS:
            reason = MSG_LATER
        else:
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
    target = next((a for a, t in aliases.items() if t.id == request.section_id), None)
    if target is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail=MSG_NO_SECTION
        )
    section = next(s for s in sections if s.id == request.section_id)

    tenant = await ai_service._get_tenant(db, tenant_id)
    limit = ai_service.monthly_limit(tenant.plan_type)
    used = await ai_service.copy_quota_used(db, tenant_id)
    if limit is not None and used >= limit:
        await _audit(db, user, tenant_id, section, OUTCOME_LIMIT, 0, 0, 0, 0)
        await db.commit()
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=MSG_LIMIT
        )
    await ai_service.ensure_not_abusing(tenant_id)

    code = await code_layout.current_code(db, tenant_id)
    block = describe(target, section, code)
    messages = build_studio_messages(
        alias=target,
        block_json=json.dumps(block, ensure_ascii=False),
        style_guide=style_guide(),
        instruction=request.instruction,
    )
    started = time.monotonic()
    try:
        content, tokens = await _ask(messages)
    except Exception as exc:  # noqa: BLE001 - 시간 초과 · 모델 장애 · 키 없음
        logger.warning("AI 말로 꾸미기 호출 실패 section=%s", section.id, exc_info=True)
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
        summary, commands = parse_answer(content)
    except (ValueError, TypeError):
        logger.warning("AI 말로 꾸미기 형식 오류 section=%s", section.id)
        await _audit(db, user, tenant_id, section, OUTCOME_FAILED, 0, 0, ms, tokens)
        await db.commit()
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY, detail=MSG_FAILED
        ) from None

    commands = [_fix_fields(raw, section) for raw in commands]
    results = await check(db, tenant_id, page.id, aliases, target, commands)
    ok_count = sum(1 for r in results if r.ok)
    await _audit(
        db,
        user,
        tenant_id,
        section,
        OUTCOME_DONE,
        ok_count,
        len(results) - ok_count,
        ms,
        tokens,
    )
    await db.commit()
    return StudioEditResponse(
        summary=summary,
        results=results,
        ok_count=ok_count,
        rejected_count=len(results) - ok_count,
        usage=_usage(used, limit),
        prompt_version=STUDIO_PROMPT_VERSION,
    )


async def _audit(
    db: AsyncSession,
    user: User,
    tenant_id: uuid.UUID,
    section: Section,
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
        target_type="section",
        target_id=section.id,
        after={
            "outcome": outcome,
            "ok": ok,
            "rejected": rejected,
            "ms": ms,
            "tokens": tokens,
            "prompt_version": STUDIO_PROMPT_VERSION,
        },
        tenant_id=tenant_id,
    )


__all__ = [
    "ACTION_TYPE",
    "check",
    "describe",
    "parse_answer",
    "studio_edit",
    "style_guide",
]
