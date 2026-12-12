"""콘텐츠 성과 이벤트 수집 · 일별 집계 (T-290, 계획서 V3-26 · 원본 CM-09 ①).

수집 (홈페이지 → `POST /api/public/site/{slug}/events`, 한 번에 최대 20개):
- view: 페이지를 열었을 때(page) · 콘텐츠 목록에 항목이 보였을 때(content_item) ·
  테마형 게시판 · 공지 화면을 열었을 때(site — 사이트 전체 숫자에만)
- click: CTA 버튼 · 링크(page) · 콘텐츠 항목 링크(content_item)
- conversion: 문의 접수 성공(page)

개인정보 (⚠ 원본 CM-09 · 개인정보 최소 수집):
- 원본 이벤트 · IP · 브라우저 정보 · 쿠키는 저장하지 않는다. DB 에는 날짜 · 대상별
  숫자만
- 방문자 수: IP + 브라우저를 '하루마다 새로 만드는 비밀값'과 섞은 해시를 Redis
  HyperLogLog 에만 넣는다 — 되돌릴 수 없고, 다음 날엔 비밀값이 바뀌어 같은 사람을
  이어 볼 수 없다
- 추적 거부(DNT: 1 · Sec-GPC: 1)면 세지 않는다. 검색 로봇도 세지 않는다
- 유입 경로는 naver · google 같은 분류 이름만 (주소 원문은 버린다)
- 없는 페이지 · 공개되지 않은 콘텐츠는 세지 않는다(아무 이름으로 칸을 늘릴 수 없게)
- IP 마다 1분에 120개까지

사이트 전체 방문 (T-297): page · site 조회는 site_analytics 카운터도 올린다
(services/analytics.record_pageview — 대시보드 · 분석 화면 · AI 리포트). 페이지 표에
없는 page 조회(코드형 템플릿의 게시판 · 공지 화면)도 사이트 방문으로는 센다.

집계: Redis 카운터 → 매시 정각 content_metrics_daily (오늘 · 어제), 보관 기간은
site_analytics 와 같다(요금제별, workers/scheduled.py).
"""

import hashlib
import json
import logging
import re
import secrets
from collections.abc import Awaitable
from datetime import UTC, date, datetime, timedelta
from typing import Any, cast
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.redis import get_redis
from app.models.analytics import ContentMetricDaily
from app.models.content import ContentItem
from app.models.page import Page
from app.models.tenant import Tenant
from app.services.analytics import SITE_TZ, classify_referrer, record_pageview

logger = logging.getLogger(__name__)

KIND_PAGE = "page"
KIND_CONTENT = "content_item"
# 페이지 표에 없는 화면(게시판 · 공지) — 사이트 전체 조회에만 센다 (T-297)
KIND_SITE = "site"
KINDS = (KIND_PAGE, KIND_CONTENT, KIND_SITE)
TYPES = ("view", "click", "conversion")
HOME = "home"
EVENTS_MAX = 20
RATE_PER_MINUTE = 120
KEY_MAX = 200
# Redis 보관 — 하루 + 넉넉히 (매시 정각에 DB 로 옮긴다)
_TTL = 60 * 60 * 48
_PREFIX = "cm"

_BOT_RE = re.compile(
    r"bot|crawl|spider|slurp|bingpreview|facebookexternalhit|headless|lighthouse",
    re.IGNORECASE,
)
_PAGE_KEY_RE = re.compile(r"^[a-z0-9][a-z0-9/_-]{0,199}$")


def _today() -> date:
    return datetime.now(SITE_TZ).date()


def _k(*parts: Any) -> str:
    return ":".join([_PREFIX, *(str(p) for p in parts)])


def opted_out(headers: dict[str, str]) -> bool:
    """추적 거부 — DNT: 1 · Sec-GPC: 1."""
    return headers.get("dnt") == "1" or headers.get("sec-gpc") == "1"


def is_bot(user_agent: str) -> bool:
    return not user_agent or bool(_BOT_RE.search(user_agent))


async def _salt(day: date) -> str:
    """하루마다 새로 만드는 비밀값 — 처음 쓰는 쪽이 만들고 이틀 뒤 사라진다."""
    redis = await get_redis()
    key = _k("salt", day.isoformat())
    await redis.set(key, secrets.token_hex(16), nx=True, ex=_TTL)
    return str(await redis.get(key))


def visitor_hash(salt: str, ip: str, user_agent: str) -> str:
    return hashlib.sha256(f"{salt}|{ip}|{user_agent}".encode()).hexdigest()


async def _rate_ok(ip: str) -> bool:
    redis = await get_redis()
    minute = datetime.now(UTC).strftime("%Y%m%d%H%M")
    key = _k("rate", hashlib.sha256(ip.encode()).hexdigest()[:16], minute)
    count = await redis.incr(key)
    if count == 1:
        await redis.expire(key, 90)
    return int(count) <= RATE_PER_MINUTE


def clean_events(raw: list[dict]) -> list[dict]:
    """모양이 맞는 이벤트만 — 종류 · 대상 · 이름 확인, 같은 것은 한 번."""
    out: list[dict] = []
    seen: set[tuple[str, str, str]] = set()
    for event in raw[:EVENTS_MAX]:
        kind = event.get("kind")
        kind_of = event.get("type")
        key = str(event.get("key") or "").strip().strip("/").lower()
        if kind not in KINDS or kind_of not in TYPES or not key or len(key) > KEY_MAX:
            continue
        if kind in (KIND_PAGE, KIND_SITE) and not _PAGE_KEY_RE.match(key):
            continue
        if kind == KIND_SITE and kind_of != "view":
            continue
        if kind == KIND_CONTENT:
            try:
                key = str(UUID(key))
            except ValueError:
                continue
            if kind_of == "conversion":
                continue
        mark = (kind_of, kind, key)
        if mark in seen:
            continue
        seen.add(mark)
        out.append({"type": kind_of, "kind": kind, "key": key})
    return out


async def _known(db: AsyncSession, tenant_id: UUID, events: list[dict]) -> list[dict]:
    """있는 페이지 · 공개된 콘텐츠만."""
    page_keys = {e["key"] for e in events if e["kind"] == KIND_PAGE} - {HOME}
    item_ids = {UUID(e["key"]) for e in events if e["kind"] == KIND_CONTENT}
    pages: set[str] = {HOME}
    if page_keys:
        rows = await db.execute(
            select(Page.page_key).where(
                Page.tenant_id == tenant_id,
                Page.page_key.in_(page_keys),
                Page.deleted_at.is_(None),
            )
        )
        pages |= {k for (k,) in rows.all()}
    items: set[str] = set()
    if item_ids:
        rows = await db.execute(
            select(ContentItem.id).where(
                ContentItem.tenant_id == tenant_id,
                ContentItem.id.in_(item_ids),
                ContentItem.deleted_at.is_(None),
                ContentItem.status == "PUBLISHED",
            )
        )
        items = {str(i) for (i,) in rows.all()}
    return [
        e
        for e in events
        if (e["kind"] == KIND_PAGE and e["key"] in pages)
        or (e["kind"] == KIND_CONTENT and e["key"] in items)
    ]


async def record(
    db: AsyncSession,
    tenant_id: UUID,
    raw_events: list[dict],
    *,
    ip: str,
    user_agent: str,
    headers: dict[str, str],
    referrer: str = "",
) -> int:
    """이벤트 → Redis 카운터. 센 개수를 돌려준다(추적 거부 · 로봇 · 한도면 0)."""
    if opted_out(headers) or is_bot(user_agent):
        return 0
    events = clean_events(raw_events)
    if not events or not await _rate_ok(ip):
        return 0
    # 사이트 전체 조회 — 페이지 표에 없는 화면(코드형 템플릿의 게시판 · 공지 등)도
    # 사이트 방문이라 센다. 이름 모양은 clean_events 가 이미 확인했다
    site_only = sum(1 for e in events if e["kind"] == KIND_SITE)
    site_views = sum(
        1 for e in events if e["type"] == "view" and e["kind"] in (KIND_PAGE, KIND_SITE)
    )
    events = await _known(db, tenant_id, [e for e in events if e["kind"] != KIND_SITE])
    if not events and not site_views:
        return 0
    day = _today()
    visitor = visitor_hash(await _salt(day), ip, user_agent)
    if site_views:
        await record_pageview(
            str(tenant_id), visitor, user_agent, referrer, views=site_views
        )
    if not events:
        return site_only
    source = classify_referrer(referrer)
    base = (str(tenant_id), day.isoformat())
    redis = await get_redis()
    async with redis.pipeline() as pipe:
        pipe.sadd(_k("tenants", day.isoformat()), str(tenant_id))
        pipe.expire(_k("tenants", day.isoformat()), _TTL)
        for e in events:
            target = f"{e['kind']}|{e['key']}"
            counter = _k(*base, e["type"])
            pipe.hincrby(counter, target, 1)
            pipe.expire(counter, _TTL)
            if e["type"] == "view":
                uv = _k(*base, "uv", target)
                pipe.pfadd(uv, visitor)
                pipe.expire(uv, _TTL)
                if e["kind"] == KIND_PAGE:
                    ref = _k(*base, "ref", target)
                    pipe.hincrby(ref, source, 1)
                    pipe.expire(ref, _TTL)
        await pipe.execute()
    return len(events) + site_only


# ── 집계 (Celery, 매시 정각) ──────────────────────────────────────────────


async def _hash(key: str) -> dict[str, int]:
    redis = await get_redis()
    raw = await cast(Awaitable[dict[Any, Any]], redis.hgetall(key))
    return {str(k): int(v) for k, v in (raw or {}).items()}


async def flush_tenant(db: AsyncSession, tenant_id: str, day: date) -> int:
    """그날 카운터 → content_metrics_daily (덮어쓰기 — 카운터가 그날 누적이라)."""
    base = (tenant_id, day.isoformat())
    views = await _hash(_k(*base, "view"))
    clicks = await _hash(_k(*base, "click"))
    conversions = await _hash(_k(*base, "conversion"))
    redis = await get_redis()
    rows = 0
    for target in set(views) | set(clicks) | set(conversions):
        kind, _, key = target.partition("|")
        visitors = int(await redis.pfcount(_k(*base, "uv", target)) or 0)
        referrers = await _hash(_k(*base, "ref", target)) if kind == KIND_PAGE else {}
        values = {
            "views": views.get(target, 0),
            "visitors": visitors,
            "clicks": clicks.get(target, 0),
            "conversions": conversions.get(target, 0),
            "referrers": referrers,
            "updated_at": func.now(),
        }
        stmt = pg_insert(ContentMetricDaily).values(
            tenant_id=UUID(tenant_id),
            date=day,
            target_kind=kind,
            target_key=key,
            **values,
        )
        await db.execute(
            stmt.on_conflict_do_update(
                constraint="uq_content_metrics_daily_target", set_=values
            )
        )
        rows += 1
    return rows


def _is_uuid(raw: Any) -> bool:
    try:
        UUID(str(raw))
    except ValueError:
        return False
    return True


async def flush_all(db: AsyncSession) -> int:
    """오늘 · 어제 — 자정 직전 이벤트가 빠지지 않게."""
    redis = await get_redis()
    total = 0
    today = _today()
    for day in (today - timedelta(days=1), today):
        tenants = await cast(
            Awaitable[set[Any]], redis.smembers(_k("tenants", day.isoformat()))
        )
        # 그 사이 지워진 사업체는 건너뛴다 (한 곳 때문에 전체가 멈추지 않게)
        ids = {UUID(t) for t in tenants or set() if _is_uuid(t)}
        alive = (
            {
                str(i)
                for (i,) in (
                    await db.execute(select(Tenant.id).where(Tenant.id.in_(ids)))
                ).all()
            }
            if ids
            else set()
        )
        for tenant_id in alive:
            total += await flush_tenant(db, tenant_id, day)
    await db.commit()
    return total


# ── 조회 (관리자) ─────────────────────────────────────────────────────────


async def daily(
    db: AsyncSession,
    tenant_id: UUID,
    start: date,
    end: date,
    *,
    target_kind: str | None = None,
    target_key: str | None = None,
) -> list[dict]:
    """기간 안의 일별 합계 (대상을 고르면 그 대상만) — 날짜 순."""
    conditions = [
        ContentMetricDaily.tenant_id == tenant_id,
        ContentMetricDaily.date >= start,
        ContentMetricDaily.date <= end,
    ]
    if target_kind:
        conditions.append(ContentMetricDaily.target_kind == target_kind)
    if target_key:
        conditions.append(ContentMetricDaily.target_key == target_key)
    rows = await db.execute(
        select(
            ContentMetricDaily.date,
            func.sum(ContentMetricDaily.views),
            func.sum(ContentMetricDaily.visitors),
            func.sum(ContentMetricDaily.clicks),
            func.sum(ContentMetricDaily.conversions),
        )
        .where(*conditions)
        .group_by(ContentMetricDaily.date)
        .order_by(ContentMetricDaily.date)
    )
    return [
        {
            "date": d,
            "views": int(v or 0),
            "visitors": int(u or 0),
            "clicks": int(c or 0),
            "conversions": int(cv or 0),
        }
        for d, v, u, c, cv in rows.all()
    ]


# ── 성과 화면 (T-291, CM-09 ②) ────────────────────────────────────────────

TOP_LIMIT = 5
SUGGESTIONS_MAX = 5
SUGGESTION_LEN = 300
ACTION_SUGGEST = "assist_performance"
MSG_NO_DATA = "아직 모인 성과가 없어요. 방문이 쌓이면 다시 시도해 주세요."
MSG_AI_FAILED = "AI 가 지금 답하지 못해요. 잠시 뒤 다시 시도해 주세요."


def _rate(part: int, whole: int) -> float | None:
    return round(part / whole * 100, 1) if whole else None


def _change(now: int, before: int) -> float | None:
    """앞 기간 대비 증감률(%) — 앞 기간이 0이면 비교하지 않는다."""
    return round((now - before) / before * 100, 1) if before else None


async def _totals(
    db: AsyncSession, tenant_id: UUID, start: date, end: date
) -> dict[str, int]:
    row = (
        await db.execute(
            select(
                func.coalesce(func.sum(ContentMetricDaily.views), 0),
                func.coalesce(func.sum(ContentMetricDaily.visitors), 0),
                func.coalesce(func.sum(ContentMetricDaily.clicks), 0),
                func.coalesce(func.sum(ContentMetricDaily.conversions), 0),
            ).where(
                ContentMetricDaily.tenant_id == tenant_id,
                ContentMetricDaily.target_kind == KIND_PAGE,
                ContentMetricDaily.date >= start,
                ContentMetricDaily.date <= end,
            )
        )
    ).one()
    views, visitors, clicks, conversions = (int(v) for v in row)
    return {
        "views": views,
        "visitors": visitors,
        "clicks": clicks,
        "conversions": conversions,
    }


async def _top(
    db: AsyncSession, tenant_id: UUID, kind: str, start: date, end: date
) -> list[dict]:
    rows = (
        await db.execute(
            select(
                ContentMetricDaily.target_key,
                func.sum(ContentMetricDaily.views).label("views"),
                func.sum(ContentMetricDaily.visitors),
                func.sum(ContentMetricDaily.clicks),
                func.sum(ContentMetricDaily.conversions),
            )
            .where(
                ContentMetricDaily.tenant_id == tenant_id,
                ContentMetricDaily.target_kind == kind,
                ContentMetricDaily.date >= start,
                ContentMetricDaily.date <= end,
            )
            .group_by(ContentMetricDaily.target_key)
            .order_by(func.sum(ContentMetricDaily.views).desc())
            .limit(TOP_LIMIT)
        )
    ).all()
    keys = [r[0] for r in rows]
    titles: dict[str, str] = {}
    if kind == KIND_CONTENT and keys:
        ids = [UUID(k) for k in keys if _is_uuid(k)]
        found = await db.execute(
            select(ContentItem.id, ContentItem.title).where(
                ContentItem.tenant_id == tenant_id, ContentItem.id.in_(ids)
            )
        )
        titles = {str(i): t for i, t in found.all()}
    elif keys:
        found = await db.execute(
            select(Page.page_key, Page.title).where(
                Page.tenant_id == tenant_id, Page.page_key.in_(keys)
            )
        )
        titles = {k: t for k, t in found.all()}
        titles.setdefault(HOME, "홈")
    out = []
    for key, views, visitors, clicks, conversions in rows:
        views, clicks = int(views or 0), int(clicks or 0)
        out.append(
            {
                "kind": kind,
                "key": key,
                "title": titles.get(key)
                or ("삭제된 콘텐츠" if kind == KIND_CONTENT else key),
                "views": views,
                "visitors": int(visitors or 0),
                "clicks": clicks,
                "conversions": int(conversions or 0),
                "ctr": _rate(clicks, views),
            }
        )
    return out


async def _referrers(
    db: AsyncSession, tenant_id: UUID, start: date, end: date
) -> dict[str, int]:
    rows = await db.execute(
        select(ContentMetricDaily.referrers).where(
            ContentMetricDaily.tenant_id == tenant_id,
            ContentMetricDaily.target_kind == KIND_PAGE,
            ContentMetricDaily.date >= start,
            ContentMetricDaily.date <= end,
        )
    )
    total: dict[str, int] = {}
    for (refs,) in rows.all():
        for source, count in (refs or {}).items():
            total[source] = total.get(source, 0) + int(count)
    return dict(sorted(total.items(), key=lambda kv: -kv[1]))


# 검색 노출 · CTR — 구글 서치 콘솔 연결 전에는 예시 데이터 (원본 CM-09 · G-5)
SEARCH_SAMPLE = {
    "sample": True,
    "note": "구글 서치 콘솔을 연결하기 전이라 예시 데이터예요. 실제 수치가 아니에요.",
    "impressions": 1240,
    "clicks": 46,
    "ctr": 3.7,
    "position": 12.4,
    "queries": [
        {"query": "동네 이름 + 업종", "impressions": 420, "clicks": 21, "ctr": 5.0},
        {"query": "업종 추천", "impressions": 310, "clicks": 9, "ctr": 2.9},
        {"query": "가게 이름", "impressions": 180, "clicks": 12, "ctr": 6.7},
    ],
}


SEARCH_WAITING_NOTE = (
    "구글 서치 콘솔을 연결했어요. 첫 데이터는 하루 안에 들어와요"
    " — 그때까지는 예시 데이터예요."
)


async def _search(db: AsyncSession, tenant_id: UUID, start: date, end: date) -> dict:
    """검색 노출 — 서치 콘솔 데이터가 있으면 실제 숫자, 없으면 예시 (T-316)."""
    from app.services import search_console

    real = await search_console.summary(db, tenant_id, start, end)
    if real is not None:
        return real
    conn = await search_console.get_connection(db, tenant_id)
    if conn is not None and conn.status == search_console.STATUS_CONNECTED:
        return {**SEARCH_SAMPLE, "note": SEARCH_WAITING_NOTE}
    return SEARCH_SAMPLE


async def overview(
    db: AsyncSession, tenant_id: UUID, days: int, *, today: date | None = None
) -> dict:
    """기간 성과 · 앞 기간 비교 · 일별 · 인기 TOP · 유입 · 검색 노출.

    검색 노출은 서치 콘솔 데이터, 없으면 예시.
    """
    end = today or _today()
    start = end - timedelta(days=days - 1)
    prev_end = start - timedelta(days=1)
    prev_start = prev_end - timedelta(days=days - 1)
    now = await _totals(db, tenant_id, start, end)
    before = await _totals(db, tenant_id, prev_start, prev_end)
    totals = {
        **now,
        "ctr": _rate(now["clicks"], now["views"]),
        "conversion_rate": _rate(now["conversions"], now["visitors"]),
    }
    previous = {
        **before,
        "ctr": _rate(before["clicks"], before["views"]),
        "conversion_rate": _rate(before["conversions"], before["visitors"]),
    }
    by_day = {
        r["date"]: r
        for r in await daily(db, tenant_id, start, end, target_kind=KIND_PAGE)
    }
    series = []
    for i in range(days):
        d = start + timedelta(days=i)
        r = by_day.get(d, {})
        series.append(
            {
                "date": d,
                "views": r.get("views", 0),
                "visitors": r.get("visitors", 0),
                "clicks": r.get("clicks", 0),
                "conversions": r.get("conversions", 0),
            }
        )
    return {
        "range": {
            "start": start,
            "end": end,
            "prev_start": prev_start,
            "prev_end": prev_end,
            "days": days,
        },
        "totals": totals,
        "previous": previous,
        "change": {k: _change(now[k], before[k]) for k in now},
        "daily": series,
        "top_contents": await _top(db, tenant_id, KIND_CONTENT, start, end),
        "top_pages": await _top(db, tenant_id, KIND_PAGE, start, end),
        "referrers": await _referrers(db, tenant_id, start, end),
        "search": await _search(db, tenant_id, start, end),
        "has_data": now["views"] > 0 or before["views"] > 0,
    }


def _suggest_messages(facts: dict, template_type: str) -> list:
    from langchain_core.messages import HumanMessage, SystemMessage

    from app.services.ai_prompts import industry_guidance

    system = (
        "한국 소상공인 홈페이지의 콘텐츠 성과를 보고 개선점을 제안하는 도우미.\n"
        f"업종 가이드: {industry_guidance(template_type or 'GENERAL')}\n"
        "규칙:\n"
        "- 사용자 메시지의 '성과'(JSON)에 있는 숫자만 근거로 쓴다. 없는 수치를 지어내지"
        " 않는다. 검색 노출 숫자는 예시라 근거로 쓰지 않는다.\n"
        "- 바로 해 볼 수 있는 작은 행동으로 (제목 · 요약 바꾸기, CTA 문구 · 위치,"
        " 콘텐츠 보강 등).\n"
        '- JSON 객체 하나로만: {"suggestions": [{"target": "대상 이름(페이지 · 콘텐츠'
        ' 제목, 사이트 전체면 \'사이트 전체\')", "reason": "근거가 된 숫자",'
        f' "action": "할 일"}}]}} — 최대 {SUGGESTIONS_MAX}개'
    )
    return [
        SystemMessage(content=system),
        HumanMessage(content="성과:\n" + json.dumps(facts, ensure_ascii=False)),
    ]


def parse_suggestions(content: str) -> list[dict]:
    text = re.sub(r"^```(?:json)?\s*|\s*```$", "", content.strip(), flags=re.I)
    try:
        parsed = json.loads(text)
    except json.JSONDecodeError as exc:
        raise ValueError("JSON 아님") from exc
    raw = parsed.get("suggestions") if isinstance(parsed, dict) else None
    out = []
    for row in raw if isinstance(raw, list) else []:
        if not isinstance(row, dict):
            continue
        item = {
            k: " ".join(str(row.get(k) or "").split())[:SUGGESTION_LEN]
            for k in ("target", "reason", "action")
        }
        if item["action"]:
            out.append(item)
    if not out:
        raise ValueError("제안 없음")
    return out[:SUGGESTIONS_MAX]


async def suggestions(
    db: AsyncSession, tenant_id: UUID, user_id: UUID, days: int
) -> dict:
    """AI 개선 제안 — 성과 숫자만 보낸다(개인 정보 없음). 제안일 뿐 저장 안 함."""
    from fastapi import HTTPException

    from app.models.ai import AiUsageLog
    from app.services import ai as ai_service

    data = await overview(db, tenant_id, days)
    if not data["totals"]["views"]:
        raise HTTPException(
            status_code=400,
            detail={"code": "VALIDATION_ERROR", "message": MSG_NO_DATA},
        )
    await ai_service.ensure_not_abusing(tenant_id)
    tenant = (
        await db.execute(select(Tenant).where(Tenant.id == tenant_id))
    ).scalar_one()
    limit = ai_service.monthly_limit(tenant.plan_type)
    used = await ai_service.copy_quota_used(db, tenant_id)
    if limit is not None and used >= limit:
        raise HTTPException(
            status_code=422,
            detail={
                "code": "PLAN_LIMIT_EXCEEDED",
                "message": "이번 달 AI 문구 추천 사용 한도를 초과했습니다.",
            },
        )
    facts = {
        "기간_일": days,
        "합계": data["totals"],
        "앞_기간": data["previous"],
        "인기_콘텐츠": data["top_contents"],
        "인기_페이지": data["top_pages"],
        "유입": data["referrers"],
    }
    messages = _suggest_messages(
        json.loads(json.dumps(facts, default=str)), tenant.template_type
    )
    tokens = 0
    result: list[dict] | None = None
    try:
        for _ in range(ai_service.MAX_PARSE_RETRIES + 1):
            content, spent = await ai_service._call_model(messages)
            tokens += spent
            try:
                result = parse_suggestions(content)
                break
            except ValueError:
                continue
    except Exception:  # noqa: BLE001 - 모델 장애 · 키 없음
        logger.warning("성과 AI 제안 실패 tenant=%s", tenant_id, exc_info=True)
    if tokens:
        db.add(
            AiUsageLog(
                tenant_id=tenant_id,
                user_id=user_id,
                action_type=ACTION_SUGGEST,
                tokens_used=tokens,
            )
        )
        await db.commit()
    if result is None:
        raise HTTPException(
            status_code=502,
            detail={"code": "AI_UNAVAILABLE", "message": MSG_AI_FAILED},
        )
    return {"suggestions": result, "days": days}
