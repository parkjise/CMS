"""콘텐츠 성과 이벤트 수집 · 일별 집계 (T-290, 계획서 V3-26 · 원본 CM-09 ①).

수집 (홈페이지 → `POST /api/public/site/{slug}/events`, 한 번에 최대 20개):
- view: 페이지를 열었을 때(page) · 콘텐츠 목록에 항목이 보였을 때(content_item)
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

집계: Redis 카운터 → 매시 정각 content_metrics_daily (오늘 · 어제), 보관 기간은
site_analytics 와 같다(요금제별, workers/scheduled.py).
"""

import hashlib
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
from app.services.analytics import classify_referrer

logger = logging.getLogger(__name__)

KIND_PAGE = "page"
KIND_CONTENT = "content_item"
KINDS = (KIND_PAGE, KIND_CONTENT)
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
    return datetime.now(UTC).date()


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
        if kind == KIND_PAGE and not _PAGE_KEY_RE.match(key):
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
    events = await _known(db, tenant_id, events)
    if not events:
        return 0
    day = _today()
    visitor = visitor_hash(await _salt(day), ip, user_agent)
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
    return len(events)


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
