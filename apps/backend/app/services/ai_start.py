"""AI 로 처음 만들기 · 짧은 질문 · 구성안 (스튜디오 기획 14.1 ② · 14.5, T-394).

- 한 줄 소개로 모자란 것만 최대 3개 묻는다
- 추천 템플릿 3개와 템플릿마다 페이지 · 블록 구성안
  — 블록은 그 템플릿 예시 블록 중에서만
  ("{페이지}:{순서}" 자리, T-395 가 그 블록을 복사해 초안을 만든다)
- 여기서는 아무것도 저장하지 않는다.
  처음 만들기 횟수는 [초안 만들기](T-395)에서 한 번만 센다
  (2026-12-28 사용자 결정) — 질문 · 구성안은 분당 호출 한도(남용 막기)만
- 모델이 늦거나 틀리면 업종 기본 질문 · 기본 구성안으로 (source="rule")
- 처음 만들기 안의 템플릿 추천은 모든 요금제 (템플릿 화면의 추천은 그대로 스탠다드 이상)
"""

import asyncio
import json
import logging
import uuid
from datetime import UTC, datetime
from typing import Any

from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.data.template_samples import load_sample, template_pages
from app.models.ai import AiUsageLog
from app.models.template import Template
from app.models.user import User
from app.schemas.ai_start import (
    CHOICE_MAX,
    CHOICE_TEXT_MAX,
    QUESTION_MAX,
    QUESTION_TEXT_MAX,
    PlanBlock,
    PlanPage,
    PlanRequest,
    PlanResponse,
    QuestionsResponse,
    StartAnswer,
    StartBrief,
    StartQuestion,
    StartUsage,
    TemplatePlan,
)
from app.services import ai as ai_service
from app.services import ai_template, section_look
from app.services import template as template_service
from app.services.ai_prompts import (
    build_start_plan_messages,
    build_start_question_messages,
)

logger = logging.getLogger("app.ai")

ACTION_QUESTIONS = "ai_start_questions"
ACTION_PLAN = "ai_start_plan"
# T-395 [초안 만들기] — 이것만 처음 만들기 횟수에 든다
ACTION_BUILD = "ai_start_build"
# 초안 만들기 페이지마다 (비용 기록만 — 횟수에 들지 않는다)
ACTION_PAGE = "ai_start_page"

# 14.5 결정 3 — 한 달에 무료 1 · 베이직 2 · 스탠다드 5 · 프리미엄 10번
# (원가를 본 뒤 조정)
START_LIMITS = {"FREE": 1, "BASIC": 2, "STANDARD": 5, "PREMIUM": 10}
_DEFAULT_LIMIT = 1

PLAN_COUNT = 3
PAGE_MIN, PAGE_MAX = 2, 7
BLOCK_MAX = 10
# AI 에 보내는 후보 — 템플릿마다 페이지 40개 · 페이지마다 블록 10개까지
SEND_PAGE_MAX = 40
REASON_MAX = 40
RULE_PAGE_MAX = 5

# 모르는 사업 정보가 들어갈 블록 — AI 가 놓쳐도 표시한다
_REVIEW_TYPES = frozenset({"MAP", "RESERVATION"})
_REVIEW_WORDS = (
    "후기",
    "리뷰",
    "손님",
    "가격",
    "요금",
    "비용",
    "영업",
    "오시는",
    "위치",
    "연혁",
    "의료진",
    "전화",
)

_INDUSTRY_LABEL = {
    "RESTAURANT": "식당 · 카페",
    "HOSPITAL": "병원",
    "STARTUP": "기업 · 사무실",
    "PENSION": "숙박",
    "GENERAL": "그 밖",
}

# 모델이 답하지 못할 때의 업종 기본 질문 (목업 ②)
_RULE_QUESTIONS: dict[str, list[dict[str, Any]]] = {
    "RESTAURANT": [
        {
            "text": "가장 알리고 싶은 것은?",
            "choices": ["대표 메뉴", "예약", "분위기 · 공간", "단체 · 대관"],
        },
        {
            "text": "예약은 어떻게 받나요?",
            "choices": ["전화", "홈페이지", "받지 않아요"],
        },
        {"text": "영업시간", "placeholder": "예: 화~일 11:30–21:30, 월요일 쉼"},
    ],
    "HOSPITAL": [
        {
            "text": "가장 알리고 싶은 진료는?",
            "placeholder": "예: 임플란트, 교정",
        },
        {
            "text": "예약은 어떻게 받나요?",
            "choices": ["전화", "홈페이지", "받지 않아요"],
        },
        {"text": "진료시간", "placeholder": "예: 평일 9:30–18:30, 토 9:30–13:00"},
    ],
    "STARTUP": [
        {
            "text": "가장 알리고 싶은 것은?",
            "choices": ["제품 · 서비스", "회사 소개", "채용", "투자 · 제휴"],
        },
        {"text": "문의는 어떻게 받나요?", "choices": ["전화", "홈페이지", "이메일"]},
        {"text": "주요 고객은 누구인가요?", "placeholder": "예: 중소 제조사"},
    ],
    "PENSION": [
        {
            "text": "가장 알리고 싶은 것은?",
            "choices": ["객실", "주변 풍경", "부대시설", "단체 · 행사"],
        },
        {
            "text": "예약은 어떻게 받나요?",
            "choices": ["전화", "홈페이지", "예약 사이트"],
        },
        {"text": "입실 · 퇴실 시간", "placeholder": "예: 입실 15시, 퇴실 11시"},
    ],
    "GENERAL": [
        {"text": "가장 알리고 싶은 것은?", "placeholder": "예: 주요 서비스"},
        {"text": "문의는 어떻게 받나요?", "choices": ["전화", "홈페이지", "이메일"]},
        {"text": "운영시간", "placeholder": "예: 평일 9–18시"},
    ],
}


MSG_USED_UP = "이번 달 처음 만들기 횟수를 다 썼어요."


def start_limit(plan_type: str | None) -> int:
    return START_LIMITS.get((plan_type or "").upper(), _DEFAULT_LIMIT)


def _month_start() -> datetime:
    now = datetime.now(UTC)
    return now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)


async def start_used(db: AsyncSession, tenant_id: uuid.UUID) -> int:
    """이번 달 처음 만들기 횟수 — [초안 만들기](T-395)만 센다"""
    stmt = (
        select(func.count())
        .select_from(AiUsageLog)
        .where(
            AiUsageLog.tenant_id == tenant_id,
            AiUsageLog.action_type == ACTION_BUILD,
            AiUsageLog.created_at >= _month_start(),
        )
    )
    return int((await db.execute(stmt)).scalar_one())


async def start_usage(db: AsyncSession, tenant_id: uuid.UUID) -> StartUsage:
    tenant = await ai_service._get_tenant(db, tenant_id)
    limit = start_limit(tenant.plan_type)
    used = await start_used(db, tenant_id)
    kind = (tenant.template_type or "").upper()
    return StartUsage.model_validate(
        {
            "used": used,
            "limit": limit,
            "remaining": max(limit - used, 0),
            "industry": kind if kind in _INDUSTRY_LABEL else None,
        }
    )


async def _usable(db: AsyncSession, tenant_id: uuid.UUID) -> StartUsage:
    """횟수가 남았을 때만 — 다 썼으면 질문 · 구성안도 AI 없이 막는다 (T-397)"""
    usage = await start_usage(db, tenant_id)
    if usage.remaining <= 0:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, detail=MSG_USED_UP)
    return usage


def _brief(brief: StartBrief, answers: list[StartAnswer] | None = None) -> str:
    """AI 에 보낼 사장님 정보 — 업종 · 소개 · 있는 것 · 답한 질문만
    (건너뛴 질문은 빼고)"""
    info: dict[str, Any] = {
        "industry": _INDUSTRY_LABEL[brief.industry],
        "description": brief.description,
        "has_logo": brief.has_logo,
        "has_photos": brief.has_photos,
    }
    if brief.color:
        info["color"] = brief.color
    answered = [
        {"question": a.question, "answer": a.answer.strip()}
        for a in answers or []
        if a.answer.strip()
    ]
    if answered:
        info["answers"] = answered
    return json.dumps(info, ensure_ascii=False)


async def _ask(messages: list) -> tuple[str, int]:
    options: dict[str, Any] = {"max_retries": 0}
    if settings.ai_layout_reasoning_effort:
        options["reasoning_effort"] = settings.ai_layout_reasoning_effort
    return await asyncio.wait_for(
        ai_service._call_model(messages, **options),
        timeout=settings.ai_start_timeout_seconds,
    )


def _log(db: AsyncSession, tenant_id: uuid.UUID, user: User, action: str, n: int):
    db.add(
        AiUsageLog(
            tenant_id=tenant_id, user_id=user.id, action_type=action, tokens_used=n
        )
    )
    logger.info(
        "ai_cost action=%s tenant=%s tokens=%d cost_usd=%.6f",
        action,
        tenant_id,
        n,
        ai_service.estimate_cost_usd(n),
    )


def _json(content: str) -> dict[str, Any]:
    """모델 답의 첫 JSON 객체 — 앞뒤에 덧붙인 글은 버린다 (실제 Gemini 답에서 본 일)"""
    text = ai_service._strip_code_fence(content)
    start = text.find("{")
    if start < 0:
        raise ValueError("답에 JSON 이 없어요.")
    parsed, _ = json.JSONDecoder().raw_decode(text, start)
    if not isinstance(parsed, dict):
        raise ValueError("답이 객체가 아니에요.")
    return parsed


def _question(i: int, raw: dict[str, Any]) -> StartQuestion | None:
    text = raw.get("text")
    if not isinstance(text, str) or not text.strip():
        return None
    choices = [
        c.strip()[:CHOICE_TEXT_MAX]
        for c in raw.get("choices") or []
        if isinstance(c, str) and c.strip()
    ][:CHOICE_MAX]
    placeholder = raw.get("placeholder")
    return StartQuestion(
        id=f"q{i}",
        text=text.strip()[:QUESTION_TEXT_MAX],
        kind="choice" if len(choices) >= 2 else "text",
        choices=choices if len(choices) >= 2 else [],
        placeholder=placeholder.strip()[:QUESTION_TEXT_MAX]
        if isinstance(placeholder, str) and placeholder.strip()
        else None,
    )


def parse_questions(content: str) -> list[StartQuestion]:
    """모델 답 → 질문 (최대 3개). 하나도 없으면 ValueError"""
    raw = _json(content).get("questions")
    if not isinstance(raw, list):
        raise ValueError("질문 목록이 없어요.")
    out: list[StartQuestion] = []
    for item in raw:
        q = _question(len(out) + 1, item) if isinstance(item, dict) else None
        if q:
            out.append(q)
        if len(out) >= QUESTION_MAX:
            break
    if not out:
        raise ValueError("쓸 수 있는 질문이 없어요.")
    return out


def rule_questions(industry: str) -> list[StartQuestion]:
    rows = _RULE_QUESTIONS.get(industry) or _RULE_QUESTIONS["GENERAL"]
    return [q for i, r in enumerate(rows, 1) if (q := _question(i, r))]


async def questions(
    db: AsyncSession, tenant_id: uuid.UUID, user: User, brief: StartBrief
) -> QuestionsResponse:
    usage = await _usable(db, tenant_id)
    await ai_service.ensure_not_abusing(tenant_id)
    messages = build_start_question_messages(brief_json=_brief(brief))
    try:
        content, tokens = await _ask(messages)
    except Exception:  # noqa: BLE001 - 시간 초과 · 모델 장애 · 키 없음
        logger.warning("AI 처음 만들기 질문 실패 — 기본 질문으로", exc_info=True)
        return QuestionsResponse(
            questions=rule_questions(brief.industry), usage=usage, source="rule"
        )
    _log(db, tenant_id, user, ACTION_QUESTIONS, tokens)
    await db.commit()
    try:
        found = parse_questions(content)
    except (ValueError, TypeError):
        logger.warning("AI 처음 만들기 질문 형식 오류 — 기본 질문으로")
        return QuestionsResponse(
            questions=rule_questions(brief.industry), usage=usage, source="rule"
        )
    return QuestionsResponse(questions=found, usage=usage, source="ai")


def _needs_review(section_type: str, label: str) -> bool:
    return section_type in _REVIEW_TYPES or any(w in label for w in _REVIEW_WORDS)


def _look_label(code: str, section: dict[str, Any]) -> str | None:
    layout = (section.get("settings") or {}).get("layout")
    kind = section_look.kind_key(
        section.get("section_type") or "", layout if isinstance(layout, str) else None
    )
    entry = section_look.block_looks(code, kind)
    if not entry:
        return None
    found = next((x for x in entry["looks"] if x["key"] == entry["default"]), None)
    return (found or {}).get("label")


def catalog(code: str) -> list[PlanPage]:
    """템플릿의 페이지 · 예시 블록 전체 — 메뉴 순서, 예시 블록이 없는 페이지는 뺀다"""
    sample = load_sample(code).get("pages") or {}
    out: list[PlanPage] = []
    for page in template_pages(code):
        sections = sample.get(page["key"])
        if not isinstance(sections, list) or not sections:
            continue
        blocks = []
        for i, s in enumerate(sections):
            if not isinstance(s, dict) or not s.get("section_type"):
                continue
            label = str(s.get("label") or s["section_type"])
            blocks.append(
                PlanBlock(
                    ref=f"{page['key']}:{i}",
                    section_type=s["section_type"],
                    label=label,
                    look=_look_label(code, s),
                    review=_needs_review(s["section_type"], label),
                )
            )
        if blocks:
            out.append(PlanPage(key=page["key"], title=page["title"], blocks=blocks))
    return out


async def candidates(db: AsyncSession, tenant_id: uuid.UUID) -> list[Template]:
    """고를 수 있는 코드형 템플릿 — 요금제로 잠긴 것은 빼고, 지금 템플릿도 넣는다"""
    items, _ = await template_service.list_templates(db, tenant_id)
    return [t for t, locked in items if not locked and t.renderer == "code" and t.code]


def _send(templates: list[Template], catalogs: dict[str, list[PlanPage]]) -> str:
    rows = []
    for t in templates:
        rows.append(
            {
                "code": t.code,
                "name": t.name,
                "industry": ai_template._industry(t.template_type),
                "description": (t.description or "")[:120],
                "pages": [
                    {
                        "key": p.key,
                        "title": p.title,
                        "blocks": [
                            {"ref": b.ref, "type": b.section_type, "label": b.label}
                            for b in p.blocks[:BLOCK_MAX]
                        ],
                    }
                    for p in catalogs[t.code or ""][:SEND_PAGE_MAX]
                ],
            }
        )
    return json.dumps(rows, ensure_ascii=False)


def _pages(raw: Any, pages: list[PlanPage], review: set[str]) -> list[PlanPage]:
    """모델이 고른 페이지 · 블록 — 그 템플릿에 있는 것만, 홈은 꼭"""
    by_key = {p.key: p for p in pages}
    out: list[PlanPage] = []
    seen: set[str] = set()
    for item in raw if isinstance(raw, list) else []:
        key = item.get("key") if isinstance(item, dict) else None
        page = by_key.get(key) if isinstance(key, str) else None
        if page is None or page.key in seen:
            continue
        refs = {b.ref: b for b in page.blocks}
        picked: list[PlanBlock] = []
        for ref in item.get("blocks") or []:
            block = refs.pop(ref, None) if isinstance(ref, str) else None
            if block:
                mark = block.review or ref in review
                picked.append(block.model_copy(update={"review": mark}))
        if not picked:
            continue
        seen.add(page.key)
        out.append(PlanPage(key=page.key, title=page.title, blocks=picked[:BLOCK_MAX]))
        if len(out) >= PAGE_MAX:
            break
    if "home" not in seen and "home" in by_key:
        home = by_key["home"]
        out.insert(0, home.model_copy(update={"blocks": home.blocks[:BLOCK_MAX]}))
    return out[:PAGE_MAX]


def parse_plan(
    content: str, templates: list[Template], catalogs: dict[str, list[PlanPage]]
) -> list[TemplatePlan]:
    """모델 답 → 템플릿 구성안 (최대 3개). 쓸 것이 없으면 ValueError"""
    raw = _json(content).get("templates")
    if not isinstance(raw, list):
        raise ValueError("템플릿 목록이 없어요.")
    by_code = {t.code: t for t in templates}
    out: list[TemplatePlan] = []
    for item in raw:
        if not isinstance(item, dict):
            continue
        template = by_code.get(item.get("code"))
        if template is None or any(p.code == template.code for p in out):
            continue
        review = {r for r in item.get("review") or [] if isinstance(r, str)}
        pages = _pages(item.get("pages"), catalogs[template.code or ""], review)
        if len(pages) < 1:
            continue
        reason = item.get("reason")
        out.append(
            TemplatePlan(
                template_id=str(template.id),
                code=template.code or "",
                name=template.name,
                reason=reason.strip()[:REASON_MAX]
                if isinstance(reason, str) and reason.strip()
                else "사장님 소개에 어울리는 템플릿이에요.",
                pages=pages,
            )
        )
        if len(out) >= PLAN_COUNT:
            break
    if not out:
        raise ValueError("쓸 수 있는 구성안이 없어요.")
    return out


def rule_plan(
    industry: str,
    templates: list[Template],
    catalogs: dict[str, list[PlanPage]],
) -> list[TemplatePlan]:
    """기본 구성안 — 업종이 같은 템플릿부터, 홈과 메뉴 맨 위 페이지 몇 개"""
    by_id = {str(t.id): t for t in templates}
    plans = []
    for rec in ai_template.rule_based(industry, templates, PLAN_COUNT):
        template = by_id[rec.template_id]
        pages = catalogs[template.code or ""]
        tops = {
            p["key"] for p in template_pages(template.code or "") if not p.get("parent")
        }
        picked = [p for p in pages if p.key == "home"]
        picked += [p for p in pages if p.key != "home" and p.key in tops][
            :RULE_PAGE_MAX
        ]
        plans.append(
            TemplatePlan(
                template_id=rec.template_id,
                code=template.code or "",
                name=template.name,
                reason=rec.reason,
                pages=[
                    p.model_copy(update={"blocks": p.blocks[:BLOCK_MAX]})
                    for p in picked
                ],
            )
        )
    return plans


async def plan(
    db: AsyncSession, tenant_id: uuid.UUID, user: User, request: PlanRequest
) -> PlanResponse:
    usage = await _usable(db, tenant_id)
    templates = await candidates(db, tenant_id)
    catalogs = {t.code or "": catalog(t.code or "") for t in templates}
    templates = [t for t in templates if catalogs[t.code or ""]]
    catalogs = {k: v for k, v in catalogs.items() if v}
    industry = request.brief.industry

    def fallback() -> PlanResponse:
        return PlanResponse(
            plans=rule_plan(industry, templates, catalogs),
            catalogs=catalogs,
            usage=usage,
            source="rule",
        )

    if not templates:
        return fallback()
    await ai_service.ensure_not_abusing(tenant_id)
    messages = build_start_plan_messages(
        brief_json=_brief(request.brief, request.answers),
        candidates_json=_send(templates, catalogs),
    )
    try:
        content, tokens = await _ask(messages)
    except Exception:  # noqa: BLE001 - 시간 초과 · 모델 장애 · 키 없음
        logger.warning("AI 처음 만들기 구성안 실패 — 기본 구성안으로", exc_info=True)
        return fallback()
    _log(db, tenant_id, user, ACTION_PLAN, tokens)
    await db.commit()
    try:
        plans = parse_plan(content, templates, catalogs)
    except (ValueError, TypeError):
        logger.warning("AI 처음 만들기 구성안 형식 오류 — 기본 구성안으로")
        return fallback()
    # AI 가 3개보다 덜 고르면 남은 자리는 기본 추천으로 채운다
    picked = {p.code for p in plans}
    rest = [t for t in templates if t.code not in picked]
    if len(plans) < PLAN_COUNT and rest:
        plans += rule_plan(industry, rest, catalogs)[: PLAN_COUNT - len(plans)]
    return PlanResponse(plans=plans, catalogs=catalogs, usage=usage, source="ai")


__all__ = [
    "ACTION_BUILD",
    "MSG_USED_UP",
    "catalog",
    "parse_plan",
    "parse_questions",
    "plan",
    "questions",
    "rule_plan",
    "rule_questions",
    "start_limit",
    "start_usage",
]
