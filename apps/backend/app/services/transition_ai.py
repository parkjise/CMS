"""AI 배치 추천 — 디자인 후보가 여럿인 블록만 (T-364, 전환 기획서 5장).

- 규칙이 먼저 만든 전환안 위에 추천만 얹는다. 미리보기에만 반영되고,
  적용은 관리자가 한다
- 보내는 것은 구조 정보뿐 — 칸 종류 · 항목 수 · 글 길이 · 사진 있는 비율 · 후보 id.
  글 · 이미지 주소 · 회원 · 문의 · 예약 내역은 보내지 않는다.
  블록 id 도 이번 요청에서만 쓰는 b1 · b2 … 로 바꿔 보낸다
- 서버가 블록 · 후보 · 사유 코드를 다시 검사한다. 틀린 블록은 기본 배치 그대로
- 기존 AI 보조 한도 · 분당 제한 · 사용량 기록(action_type = assist_transition_layout) ·
  1시간 캐시를 쓴다. 한 번에 최대 20블록 · 5초. 실패 · 한도 초과면 기본 배치로 둔다
- 직접 고른(잠긴) 블록과 게시판 · 예약 · 데이터 연결 블록은 빼고, 늦게 온 응답은 그 사이
  고친 전환안을 덮지 않는다(버전이 다르면 409)
- 감사 기록에는 출처 · 후보 · 사유 코드 · 처리 시간 · 사용량만 —
  모델 입력 전문은 남기지 않는다
"""

import asyncio
import hashlib
import json
import logging
import time
import uuid
from dataclasses import dataclass, field
from typing import Any

from fastapi import HTTPException, status
from langchain_core.messages import HumanMessage, SystemMessage
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.audit import log_action
from app.core.config import settings
from app.core.redis import get_redis
from app.models.ai import AiUsageLog
from app.models.template import TemplateTransitionPlan
from app.models.user import User
from app.schemas.ai_assist import AssistUsage
from app.schemas.template import TransitionAiInfo
from app.services import ai as ai_service
from app.services import feature as feature_service
from app.services import template_convert as convert_rules
from app.services import template_keep
from app.services import transition_plan as plan_service
from app.services.ai_assist import AI_SITE_ASSIST, FEATURE_OFF_MESSAGE

logger = logging.getLogger(__name__)

ACTION_TYPE = f"{ai_service.ASSIST_ACTION_PREFIX}transition_layout"
AUDIT_ACTION = "TRANSITION_AI_RECOMMEND"
PROMPT_VERSION = "transition-layout-v1"
MAX_BLOCKS = 20
# 항목 글 길이는 앞 20개만 보낸다
MAX_LENGTHS = 20

OUTCOME_RECOMMENDED = "recommended"
OUTCOME_CACHED = "cached"
OUTCOME_NONE = "none"
OUTCOME_LIMIT = "limit"
OUTCOME_FAILED = "failed"

_PICKED = "AI 추천 배치를 미리보기에 반영했어요. 적용 전 블록마다 바꿀 수 있어요."
_FALLBACK = "기본 배치로 준비했어요. 그대로 적용할 수 있어요."
MESSAGES = {
    OUTCOME_RECOMMENDED: _PICKED,
    OUTCOME_CACHED: _PICKED,
    OUTCOME_NONE: "AI 가 고를 블록이 없어요. 지금 배치 그대로 적용할 수 있어요.",
    OUTCOME_LIMIT: f"이번 달 AI 사용 한도를 다 썼어요. {_FALLBACK}",
    OUTCOME_FAILED: _FALLBACK,
}

_IMAGE_WORDS = ("image", "img", "photo", "thumbnail", "logo", "icon")
_DATE_WORDS = ("date", "year", "month", "period", "when")
_LINK_WORDS = ("link", "url", "href")
_QUESTION_WORDS = ("question", "q")
_ANSWER_WORDS = ("answer", "a")
_TITLE_WORDS = ("title", "name", "label", "heading")
_ROLE_WORDS = ("role", "position", "job", "rank", "specialty")


@dataclass
class Outcome:
    outcome: str
    analyzed: int = 0
    picked: int = 0
    usage: AssistUsage = field(
        default_factory=lambda: AssistUsage(used=0, limit=None, remaining=None)
    )


# ── 대상 고르기 · 구조 정보 ──────────────────────────────────────────────


def eligible_rows(result: dict, choices: dict | None) -> list[dict]:
    """다시 추천받을 블록 — 후보 둘 이상, 직접 고르지 않음, 게시판 · 예약 · 연결 아님"""
    locked = plan_service._manual_layouts(choices)
    rows: list[dict] = []
    for page in result.get("pages", []):
        for row in page.get("sections", []):
            design = row.get("design")
            if (
                not design
                or len(design.get("candidates") or []) < 2
                or str(row["id"]) in locked
                or row.get("bound")
                or row.get("section_type") in template_keep.FUNCTION_TYPES
            ):
                continue
            rows.append({**row, "page_key": page["page_key"]})
    return rows[:MAX_BLOCKS]


def _kind(key: str) -> str:
    low = key.lower()
    parts = set(low.replace("-", "_").split("_"))
    if any(w in low for w in _IMAGE_WORDS):
        return "image"
    if any(w in low for w in _LINK_WORDS):
        return "link"
    if any(w in parts or w == low for w in _DATE_WORDS):
        return "date"
    if low in _QUESTION_WORDS or "question" in low:
        return "question"
    if low in _ANSWER_WORDS or "answer" in low:
        return "answer"
    if any(w in parts for w in _ROLE_WORDS):
        return "role"
    if any(w in parts for w in _TITLE_WORDS):
        return "title"
    return "text"


def _items(fields: dict[str, convert_rules.Value]) -> list[dict[str, Any]]:
    """블록에서 가장 긴 항목 목록 — 공통 목록으로 바뀌는 그것"""
    best: list[dict[str, Any]] = []
    for key, value in fields.items():
        raw = value.value
        if not isinstance(raw, list) or not any(isinstance(v, dict) for v in raw):
            continue
        items, _ = convert_rules._normalize_list(key, raw)
        flat = [convert_rules._flat_item(v)[0] for v in items if isinstance(v, dict)]
        if len(flat) > len(best):
            best = flat
    return best


def describe(alias: str, row: dict, items: list[dict[str, Any]]) -> dict[str, Any]:
    """AI 에 보낼 블록 하나 — 글자 대신 칸 종류 · 길이만"""
    kinds: set[str] = set()
    lengths: list[int] = []
    with_image = 0
    for item in items:
        length = 0
        has_image = False
        for key, value in item.items():
            if key == "id" or convert_rules._blank(value):
                continue
            kind = _kind(key)
            kinds.add(kind)
            if kind == "image":
                has_image = True
            elif kind in ("text", "answer", "title", "question", "role"):
                length += len(str(value))
        with_image += has_image
        lengths.append(length)
    design = row["design"]
    return {
        "block": alias,
        "items": len(items),
        "fields": sorted(kinds),
        "text_lengths": lengths[:MAX_LENGTHS],
        "image_ratio": round(with_image / len(items), 2) if items else 0,
        "default": design["default"],
        "candidates": list(design["candidates"]),
    }


# ── 프롬프트 · 결과 검사 ─────────────────────────────────────────────────

_SYSTEM = (
    "당신은 홈페이지 블록의 배치를 고르는 도우미입니다. "
    "블록마다 후보 중 하나를 고르세요.\n"
    "후보 뜻: common-cards=사진 카드 격자, common-list=사진과 설명을 나란히 놓는 목록, "
    "common-gallery=사진 모음, common-timeline=날짜 순 타임라인, "
    "common-faq=펼쳐 보는 질문 목록, common-team=사람 소개 카드.\n"
    "fields 는 항목의 칸 종류, text_lengths 는 항목마다 글자 수, "
    "image_ratio 는 사진이 있는 항목 비율입니다. "
    "근거가 약하면 default 를 고르고 reason 을 keep_default 로 하세요.\n"
    "reason 은 다음 중 하나만: {reasons}.\n"
    "JSON 만 답하세요: "
    '{{"picks": [{{"block": "b1", "choice": "후보", "reason": "코드"}}]}}'
)


def build_messages(blocks: list[dict[str, Any]]) -> list:
    system = _SYSTEM.format(reasons=", ".join(plan_service.AI_REASONS))
    human = json.dumps({"blocks": blocks}, ensure_ascii=False)
    return [SystemMessage(content=system), HumanMessage(content=human)]


def parse_picks(content: str, blocks: list[dict[str, Any]]) -> dict[str, dict]:
    """{별칭: {layout, reason}} — 모르는 블록 · 후보 · 사유는 버린다.

    형식이 틀리면 ValueError
    """
    parsed = json.loads(ai_service._strip_code_fence(content))
    raw = parsed.get("picks") if isinstance(parsed, dict) else None
    if not isinstance(raw, list):
        raise ValueError("picks 없음")
    by_alias = {b["block"]: b for b in blocks}
    out: dict[str, dict] = {}
    for pick in raw:
        if not isinstance(pick, dict):
            continue
        alias, choice, reason = (
            pick.get("block"),
            pick.get("choice"),
            pick.get("reason"),
        )
        if not isinstance(alias, str):
            continue
        block = by_alias.get(alias)
        if (
            block is None
            or alias in out
            or choice not in block["candidates"]
            or reason not in plan_service.AI_REASONS
        ):
            continue
        out[alias] = {"layout": choice, "reason": reason}
    return out


# ── 캐시 ────────────────────────────────────────────────────────────────


def cache_key(tenant_id: uuid.UUID, design_version: str, blocks: list[dict]) -> str:
    payload = json.dumps(
        {
            "blocks": blocks,
            "design": design_version,
            "model": settings.ai_model,
            "v": PROMPT_VERSION,
        },
        ensure_ascii=False,
        sort_keys=True,
    )
    digest = hashlib.sha256(payload.encode("utf-8")).hexdigest()[:32]
    return f"ai:transition:{tenant_id}:{digest}"


async def _cached(key: str) -> dict[str, dict] | None:
    try:
        raw = await (await get_redis()).get(key)
        if raw:
            parsed = json.loads(raw)
            return parsed if isinstance(parsed, dict) else None
    except Exception:  # noqa: BLE001 - 캐시는 best-effort
        logger.warning("AI 배치 추천 캐시 조회 실패", exc_info=True)
    return None


async def _store(key: str, picks: dict[str, dict]) -> None:
    try:
        await (await get_redis()).setex(
            key, settings.ai_cache_ttl_seconds, json.dumps(picks)
        )
    except Exception:  # noqa: BLE001 - 캐시는 best-effort
        logger.warning("AI 배치 추천 캐시 저장 실패", exc_info=True)


# ── 안내 · 추천 ─────────────────────────────────────────────────────────


def _usage(used: int, limit: int | None) -> AssistUsage:
    return AssistUsage(
        used=used,
        limit=limit,
        remaining=None if limit is None else max(limit - used, 0),
    )


async def ai_info(
    db: AsyncSession, tenant_id: uuid.UUID, plan: TemplateTransitionPlan
) -> TransitionAiInfo:
    """부르기 전 안내 — 켜져 있는지 · 분석할 블록 수 · 남은 횟수"""
    available = await feature_service.is_enabled(db, tenant_id, AI_SITE_ASSIST)
    tenant = await ai_service._get_tenant(db, tenant_id)
    limit = ai_service.monthly_limit(tenant.plan_type)
    used = await ai_service.copy_quota_used(db, tenant_id) if available else 0
    eligible = (
        len(eligible_rows(plan.result or {}, plan.manual_choices))
        if plan_service.plan_status(plan) == plan_service.PLAN_DRAFT
        else 0
    )
    return TransitionAiInfo(
        available=available, eligible=eligible, usage=_usage(used, limit)
    )


def model_options() -> dict[str, Any]:
    """이 추천만의 호출 값 — 다시 시도하지 않고(기다림이 길어진다) 생각 단계를 낮춘다"""
    options: dict[str, Any] = {"max_retries": 0}
    if settings.ai_layout_reasoning_effort:
        options["reasoning_effort"] = settings.ai_layout_reasoning_effort
    return options


async def _ask(blocks: list[dict]) -> tuple[str, int]:
    return await asyncio.wait_for(
        ai_service._call_model(build_messages(blocks), **model_options()),
        timeout=settings.ai_layout_timeout_seconds,
    )


async def recommend(
    db: AsyncSession,
    tenant_id: uuid.UUID,
    user: User,
    plan_id: uuid.UUID,
    version: int,
) -> tuple[TemplateTransitionPlan, Outcome]:
    """AI 배치 추천을 받아 전환안에 얹는다 — 실패 · 한도 초과면 그대로 둔다"""
    if not await feature_service.is_enabled(db, tenant_id, AI_SITE_ASSIST):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, detail=FEATURE_OFF_MESSAGE
        )
    plan = await plan_service.get_plan(db, tenant_id, plan_id)
    if plan_service.plan_status(plan) != plan_service.PLAN_DRAFT:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=plan_service.ERR_NOT_PREVIEWABLE,
        )
    if version != plan.version:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=plan_service.ERR_STALE_VERSION,
        )
    tenant = await ai_service._get_tenant(db, tenant_id)
    limit = ai_service.monthly_limit(tenant.plan_type)
    used = await ai_service.copy_quota_used(db, tenant_id)
    rows = eligible_rows(plan.result or {}, plan.manual_choices)
    if not rows:
        return plan, Outcome(OUTCOME_NONE, usage=_usage(used, limit))

    await ai_service.ensure_not_abusing(tenant_id)
    fields = {
        section_id: template_keep._fields(settings_rows)
        for section_id, settings_rows in (
            await template_keep._rows(db, tenant_id, [row["id"] for row in rows])
        ).items()
    }
    aliases: dict[str, str] = {}
    blocks: list[dict[str, Any]] = []
    for index, row in enumerate(rows, start=1):
        alias = f"b{index}"
        aliases[alias] = str(row["id"])
        items = _items(fields.get(uuid.UUID(str(row["id"])), {}))
        blocks.append(describe(alias, row, items))

    started = time.monotonic()
    key = cache_key(tenant_id, plan.design_version, blocks)
    picks = await _cached(key)
    outcome = OUTCOME_CACHED
    tokens = 0
    if picks is None:
        if limit is not None and used >= limit:
            await _audit(db, user, tenant_id, plan, OUTCOME_LIMIT, {}, aliases, 0, 0)
            return plan, Outcome(OUTCOME_LIMIT, len(blocks), usage=_usage(used, limit))
        outcome = OUTCOME_RECOMMENDED
        try:
            content, tokens = await _ask(blocks)
        except Exception:  # noqa: BLE001 - 시간 초과 · 모델 장애 · 키 없음
            logger.warning("AI 배치 추천 호출 실패 plan=%s", plan.id, exc_info=True)
            content = None
        if content is not None:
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
            try:
                picks = parse_picks(content, blocks)
            except (ValueError, TypeError, AttributeError):
                logger.warning("AI 배치 추천 형식 오류 plan=%s", plan.id)
                picks = None
        if not picks:
            await db.commit()
            ms = int((time.monotonic() - started) * 1000)
            await _audit(
                db, user, tenant_id, plan, OUTCOME_FAILED, {}, aliases, ms, tokens
            )
            return plan, Outcome(OUTCOME_FAILED, len(blocks), usage=_usage(used, limit))
        await _store(key, picks)
    ms = int((time.monotonic() - started) * 1000)

    # 늦게 온 응답이 그 사이 고친 전환안을 덮지 않게 — 잠그고 다시 본다
    fresh = (
        await db.execute(
            select(TemplateTransitionPlan)
            .where(TemplateTransitionPlan.id == plan.id)
            .with_for_update()
            .execution_options(populate_existing=True)
        )
    ).scalar_one()
    if fresh.version != version or fresh.status != plan_service.PLAN_DRAFT:
        await db.commit()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=plan_service.ERR_STALE_VERSION,
        )
    choices = dict(fresh.manual_choices or {})
    locked = plan_service._manual_layouts(choices)
    merged = plan_service.ai_picks(choices)
    # 이번에 분석한 블록은 새 추천으로 — 답이 없던 블록은 기본 배치로 돌린다
    for alias, section_id in aliases.items():
        merged.pop(section_id, None)
        pick = picks.get(alias)
        if pick and section_id not in locked:
            merged[section_id] = pick
    if merged:
        choices[plan_service.CHOICE_AI] = merged
    else:
        choices.pop(plan_service.CHOICE_AI, None)
    template = await plan_service._code_template(db, fresh.template_id)
    result, validation = await plan_service._compute(db, tenant_id, template, choices)
    fresh.manual_choices = choices
    fresh.result = result
    fresh.validation = validation
    fresh.changed = {}
    fresh.version += 1
    await db.commit()
    await db.refresh(fresh)
    await _audit(db, user, tenant_id, fresh, outcome, picks, aliases, ms, tokens)
    logger.info(
        "ai_cost action=%s tenant=%s tokens=%d cost_usd=%.6f",
        ACTION_TYPE,
        tenant_id,
        tokens,
        ai_service.estimate_cost_usd(tokens),
    )
    await db.refresh(fresh)
    return fresh, Outcome(outcome, len(blocks), len(picks), _usage(used, limit))


async def _audit(
    db: AsyncSession,
    user: User,
    tenant_id: uuid.UUID,
    plan: TemplateTransitionPlan,
    outcome: str,
    picks: dict[str, dict],
    aliases: dict[str, str],
    ms: int,
    tokens: int,
) -> None:
    """감사 기록 — 출처 · 후보 · 사유 코드 · 처리 시간 · 사용량만

    원문 · 모델 입력 전문은 남기지 않는다.
    """
    await log_action(
        db,
        user,
        action=AUDIT_ACTION,
        target_type="transition_plan",
        target_id=plan.id,
        after={
            "source": "cache" if outcome == OUTCOME_CACHED else "ai",
            "outcome": outcome,
            "blocks": len(aliases),
            "picks": [
                {"section_id": aliases[a], **p}
                for a, p in picks.items()
                if a in aliases
            ],
            "ms": ms,
            "tokens": tokens,
            "prompt_version": PROMPT_VERSION,
        },
        tenant_id=tenant_id,
    )
