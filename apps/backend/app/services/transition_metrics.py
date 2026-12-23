"""템플릿 전환 출시 지표 (T-365b, 전환 기획서 7장 '출시 후 기록').

전환안은 만료 7일 뒤 지워지므로 만들 때 · 적용할 때 · 되돌릴 때 숫자를 변경 기록
(`audit_logs`)에 남기고, 슈퍼 어드민 모니터링은 그 기록으로 계산한다. 새 표는 없다.

- 전환 완료율 = 적용한 전환안 / 만든 전환안
- 직접 바꾼 블록 비율 = 직접 고른 디자인 블록 / 전환안 블록
- AI 추천 유지율 = 적용할 때 남아 있던 AI 추천 / AI 가 추천한 블록
- 전환당 AI 비용 = 적용한 전환안의 AI 토큰 → 추정 비용(USD) / 적용 수
- 되돌리기 사유 = 관리자가 고른 사유 (고르지 않으면 '고르지 않음')

글 · 블록 내용은 남기지 않는다 — 숫자와 사유 코드 · 짧은 메모만.
"""

import uuid
from datetime import UTC, datetime, timedelta
from typing import Any

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.audit import log_action
from app.models.audit import AuditLog
from app.models.template import TemplateTransitionPlan
from app.models.user import User
from app.services import ai as ai_service
from app.services import transition_ai
from app.services import transition_plan as plan_service

ACTION_CREATED = "TRANSITION_PLAN_CREATED"
ACTION_APPLIED = "TRANSITION_APPLIED"
ACTION_ROLLBACK = "TEMPLATE_ROLLBACK"
TARGET_PLAN = "transition_plan"
TARGET_TEMPLATE = "template"

# 되돌리기 사유 (관리자 확인 창의 보기와 같은 순서)
ROLLBACK_REASONS: dict[str, str] = {
    "design": "디자인이 마음에 들지 않아요",
    "content": "내용이 빠지거나 틀려요",
    "layout": "배치가 이상해요",
    "other": "기타",
}
REASON_NONE = "none"
NONE_LABEL = "고르지 않음"
NOTE_MAX = 200

AI_DONE = (transition_ai.OUTCOME_RECOMMENDED, transition_ai.OUTCOME_CACHED)


async def record_created(
    db: AsyncSession, user: User, tenant_id: uuid.UUID, plan: TemplateTransitionPlan
) -> None:
    await log_action(
        db,
        user,
        action=ACTION_CREATED,
        target_type=TARGET_PLAN,
        target_id=plan.id,
        after={
            "from_template_id": _str(plan.from_template_id),
            "template_id": _str(plan.template_id),
        },
        tenant_id=tenant_id,
    )


async def _ai_logs(
    db: AsyncSession, tenant_id: uuid.UUID, plan_id: uuid.UUID
) -> list[dict]:
    rows = await db.execute(
        select(AuditLog.after_value).where(
            AuditLog.tenant_id == tenant_id,
            AuditLog.action == transition_ai.AUDIT_ACTION,
            AuditLog.target_id == str(plan_id),
        )
    )
    return [r or {} for r in rows.scalars()]


async def applied_snapshot(
    db: AsyncSession, tenant_id: uuid.UUID, plan: TemplateTransitionPlan
) -> dict[str, Any]:
    """적용한 전환안의 숫자 — 블록 수 · 직접 고름 · AI 추천 · AI 토큰"""
    choices = plan.manual_choices or {}
    blocks = len(plan_service._rows(plan.result or {}))
    logs = await _ai_logs(db, tenant_id, plan.id)
    recommended = {
        str(p.get("section_id"))
        for log in logs
        if log.get("outcome") in AI_DONE
        for p in log.get("picks") or []
        if p.get("section_id")
    }
    kept = set(plan_service.ai_picks(choices)) & recommended
    return {
        "from_template_id": _str(plan.from_template_id),
        "template_id": _str(plan.template_id),
        "blocks": blocks,
        "manual_blocks": len(plan_service._manual_layouts(choices)),
        "ai_recommended": len(recommended),
        "ai_kept": len(kept),
        "ai_tokens": sum(int(log.get("tokens") or 0) for log in logs),
    }


async def record_applied(
    db: AsyncSession, user: User, tenant_id: uuid.UUID, plan: TemplateTransitionPlan
) -> None:
    """적용 기록 — 같은 키로 다시 보내 앞 결과를 돌려줄 때는 또 남기지 않는다"""
    done = await db.scalar(
        select(AuditLog.id).where(
            AuditLog.tenant_id == tenant_id,
            AuditLog.action == ACTION_APPLIED,
            AuditLog.target_id == str(plan.id),
        )
    )
    if done is not None:
        return
    await log_action(
        db,
        user,
        action=ACTION_APPLIED,
        target_type=TARGET_PLAN,
        target_id=plan.id,
        after=await applied_snapshot(db, tenant_id, plan),
        tenant_id=tenant_id,
    )


async def record_rollback(
    db: AsyncSession,
    user: User,
    tenant_id: uuid.UUID,
    reason: str | None,
    note: str | None,
) -> None:
    await log_action(
        db,
        user,
        action=ACTION_ROLLBACK,
        target_type=TARGET_TEMPLATE,
        after={
            "reason": reason or REASON_NONE,
            "note": (note or "").strip()[:NOTE_MAX] or None,
        },
        tenant_id=tenant_id,
    )


def _str(value: uuid.UUID | None) -> str | None:
    return str(value) if value is not None else None


def _ratio(part: int, whole: int) -> float | None:
    return round(part / whole, 4) if whole else None


async def summary(db: AsyncSession, days: int) -> dict[str, Any]:
    """최근 days 일 전체 사업체 — 슈퍼 어드민 모니터링 (슈퍼 관리자 RLS 로 부른다)"""
    since = datetime.now(UTC) - timedelta(days=days)
    rows = (
        await db.execute(
            select(AuditLog.action, AuditLog.after_value)
            .where(
                AuditLog.created_at >= since,
                AuditLog.action.in_((ACTION_CREATED, ACTION_APPLIED, ACTION_ROLLBACK)),
            )
            .order_by(AuditLog.created_at)
        )
    ).all()
    created = applied = rollbacks = 0
    blocks = manual = recommended = kept = tokens = 0
    reasons = {key: 0 for key in (*ROLLBACK_REASONS, REASON_NONE)}
    notes: list[str] = []
    for action, value in rows:
        value = value or {}
        if action == ACTION_CREATED:
            created += 1
        elif action == ACTION_APPLIED:
            applied += 1
            blocks += int(value.get("blocks") or 0)
            manual += int(value.get("manual_blocks") or 0)
            recommended += int(value.get("ai_recommended") or 0)
            kept += int(value.get("ai_kept") or 0)
            tokens += int(value.get("ai_tokens") or 0)
        else:
            rollbacks += 1
            reason = value.get("reason")
            reasons[reason if reason in reasons else REASON_NONE] += 1
            if value.get("note"):
                notes.append(str(value["note"]))
    cost = ai_service.estimate_cost_usd(tokens)
    return {
        "days": days,
        "plans_created": created,
        "applied": applied,
        "completion_rate": _ratio(applied, created),
        "blocks": blocks,
        "manual_blocks": manual,
        "manual_ratio": _ratio(manual, blocks),
        "ai_recommended": recommended,
        "ai_kept": kept,
        "ai_keep_rate": _ratio(kept, recommended),
        "ai_tokens": tokens,
        "ai_cost_usd": cost,
        "ai_cost_per_transition_usd": round(cost / applied, 6) if applied else None,
        "rollbacks": rollbacks,
        "rollback_reasons": [
            {"reason": key, "label": ROLLBACK_REASONS.get(key, NONE_LABEL), "count": n}
            for key, n in reasons.items()
        ],
        # 최근 메모 몇 개 — 사유를 '기타'로 고른 까닭
        "rollback_notes": notes[-5:],
    }
