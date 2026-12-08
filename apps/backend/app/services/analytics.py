"""사이트 전체 방문 통계 (site_analytics) — 대시보드 · 분석 화면 · AI 리포트가 읽는다.

수집은 따로 받지 않는다 (T-297): 홈페이지의 콘텐츠 성과 이벤트(`/events`)가 조회를
보낼 때 content_metrics.record 가 여기 `record_pageview` 를 부른다. 그래서 추적 거부 ·
로봇 · 요청 한도 · 로그인한 관리자 제외 규칙이 그대로 같고, 순방문자는 IP 원문이 아니라
'하루마다 바뀌는 비밀값' 해시로 센다. 날짜는 한국 날짜.
"""

import re
import uuid
from collections.abc import Awaitable
from datetime import date, datetime, timedelta
from typing import Any, cast
from uuid import UUID
from zoneinfo import ZoneInfo

from sqlalchemy import func, select
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.redis import get_redis
from app.models.analytics import SiteAnalytics

_KEY_TTL = 60 * 60 * 36  # 36시간 (당일 + 12시간 여유)
_PV_PREFIX = "analytics:pv"
_UV_PREFIX = "analytics:uv"
_MV_PREFIX = "analytics:mv"  # 모바일 페이지뷰
_REF_PREFIX = "analytics:ref"  # 유입 경로별 카운트 (hash)

_MOBILE_RE = re.compile(
    r"Mobi|Android|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini",
    re.IGNORECASE,
)

# 유입 경로 분류 (호스트 부분 문자열 → 소스 라벨)
_REFERRER_SOURCES: list[tuple[str, str]] = [
    ("naver.", "naver"),
    ("google.", "google"),
    ("instagram.", "instagram"),
    ("facebook.", "facebook"),
    ("fb.", "facebook"),
    ("youtube.", "youtube"),
    ("youtu.be", "youtube"),
    ("kakao", "kakao"),
    ("daum.", "daum"),
]

# 플랜별 분석 데이터 조회 최대 일수 (BASIC은 7일만)
ANALYTICS_MAX_DAYS: dict[str, int] = {
    "FREE": 7,
    "BASIC": 7,
    "STANDARD": 90,
    "PREMIUM": 90,
}
_DEFAULT_MAX_DAYS = 7


# 하루의 경계 — 한국 사업체라 한국 날짜로 센다 (UTC 면 아침 9시에 날이 바뀐다)
SITE_TZ = ZoneInfo("Asia/Seoul")


def site_today() -> date:
    return datetime.now(SITE_TZ).date()


def _date_str() -> str:
    return site_today().isoformat()


def _pv_key(tenant_id: str, date_str: str) -> str:
    return f"{_PV_PREFIX}:{tenant_id}:{date_str}"


def _uv_key(tenant_id: str, date_str: str) -> str:
    return f"{_UV_PREFIX}:{tenant_id}:{date_str}"


def _mv_key(tenant_id: str, date_str: str) -> str:
    return f"{_MV_PREFIX}:{tenant_id}:{date_str}"


def _ref_key(tenant_id: str, date_str: str) -> str:
    return f"{_REF_PREFIX}:{tenant_id}:{date_str}"


def is_mobile(user_agent: str) -> bool:
    return bool(_MOBILE_RE.search(user_agent))


def classify_referrer(referrer: str) -> str:
    """Referer 헤더 → 유입 경로 소스 라벨. 비어 있으면 'direct'."""
    if not referrer or not referrer.strip():
        return "direct"
    host = referrer.lower()
    for needle, label in _REFERRER_SOURCES:
        if needle in host:
            return label
    return "other"


async def record_pageview(
    tenant_id: str,
    visitor: str,
    user_agent: str = "",
    referrer: str = "",
    *,
    views: int = 1,
) -> None:
    """사이트 조회 `views` 번 — visitor 는 하루 비밀값 해시 (IP 원문 금지)."""
    if views < 1:
        return
    today = _date_str()
    pv_key = _pv_key(tenant_id, today)
    uv_key = _uv_key(tenant_id, today)
    mv_key = _mv_key(tenant_id, today)
    ref_key = _ref_key(tenant_id, today)
    source = classify_referrer(referrer)

    redis = await get_redis()
    async with redis.pipeline() as pipe:
        pipe.incrby(pv_key, views)
        pipe.expire(pv_key, _KEY_TTL)
        pipe.pfadd(uv_key, visitor)
        pipe.expire(uv_key, _KEY_TTL)
        if is_mobile(user_agent):
            pipe.incrby(mv_key, views)
            pipe.expire(mv_key, _KEY_TTL)
        pipe.hincrby(ref_key, source, views)
        pipe.expire(ref_key, _KEY_TTL)
        await pipe.execute()


async def flush_tenant_to_db(
    db: AsyncSession,
    tenant_id: UUID,
    date_str: str,
) -> None:
    """Redis 카운터 → PostgreSQL site_analytics upsert"""
    tid_str = str(tenant_id)
    redis = await get_redis()

    pv = int(await redis.get(_pv_key(tid_str, date_str)) or 0)
    uv = int(await redis.pfcount(_uv_key(tid_str, date_str)) or 0)
    mv = int(await redis.get(_mv_key(tid_str, date_str)) or 0)
    # redis 타입 표기가 동기/비동기 겸용이라 비동기 결과로 명시
    ref_raw = await cast(
        Awaitable[dict[Any, Any]], redis.hgetall(_ref_key(tid_str, date_str))
    )
    referrers = {str(k): int(v) for k, v in (ref_raw or {}).items()}

    if pv == 0:
        return

    target_date = date.fromisoformat(date_str)
    stmt = (
        pg_insert(SiteAnalytics)
        .values(
            id=uuid.uuid4(),
            tenant_id=tenant_id,
            date=target_date,
            page_views=pv,
            unique_visitors=uv,
            mobile_views=mv,
            referrers=referrers,
        )
        .on_conflict_do_update(
            index_elements=["tenant_id", "date"],
            set_={
                "page_views": pv,
                "unique_visitors": uv,
                "mobile_views": mv,
                "referrers": referrers,
            },
        )
    )
    await db.execute(stmt)
    await db.commit()


async def flush_all_to_db(db: AsyncSession) -> int:
    """모든 테넌트의 어제 · 오늘 카운터를 DB에 기록 (자정 직전 조회가 빠지지 않게).

    처리한 (사업체, 날짜) 수를 돌려준다.
    """
    redis = await get_redis()
    today = site_today()
    flushed = 0
    for day in (today - timedelta(days=1), today):
        date_str = day.isoformat()
        async for key in redis.scan_iter(f"{_PV_PREFIX}:*:{date_str}"):
            # key = "analytics:pv:{tenant_id}:{date}"
            parts = key.split(":")
            if len(parts) < 4:
                continue
            try:
                tenant_id = UUID(parts[2])
            except ValueError:
                continue
            await flush_tenant_to_db(db, tenant_id, date_str)
            flushed += 1

    return flushed


async def get_summary(db: AsyncSession, tenant_id: UUID) -> dict:
    """오늘 + 이번 주 통계 (Redis 우선, DB 보완)"""
    redis = await get_redis()
    today = _date_str()
    tid_str = str(tenant_id)

    redis_pv = int(await redis.get(_pv_key(tid_str, today)) or 0)
    redis_uv = int(await redis.pfcount(_uv_key(tid_str, today)) or 0)

    week_start = site_today() - timedelta(days=site_today().weekday())
    week_result = await db.execute(
        select(
            func.sum(SiteAnalytics.page_views),
            func.sum(SiteAnalytics.unique_visitors),
        ).where(
            SiteAnalytics.tenant_id == tenant_id,
            SiteAnalytics.date >= week_start,
        )
    )
    week_pv, week_uv = week_result.one()

    return {
        "today_page_views": redis_pv,
        "today_unique_visitors": redis_uv,
        "week_page_views": int(week_pv or 0),
        "week_unique_visitors": int(week_uv or 0),
    }


def max_days_for_plan(plan_type: str) -> int:
    return ANALYTICS_MAX_DAYS.get((plan_type or "").upper(), _DEFAULT_MAX_DAYS)


async def get_timeseries(
    db: AsyncSession,
    tenant_id: UUID,
    plan_type: str,
    requested_days: int,
) -> dict:
    """방문자 추이 + 모바일 비율 + 상위 유입 경로. 플랜별 최대 일수로 클램프."""
    max_days = max_days_for_plan(plan_type)
    days = max(1, min(requested_days, max_days))
    start = site_today() - timedelta(days=days - 1)

    rows = (
        (
            await db.execute(
                select(SiteAnalytics)
                .where(
                    SiteAnalytics.tenant_id == tenant_id,
                    SiteAnalytics.date >= start,
                )
                .order_by(SiteAnalytics.date)
            )
        )
        .scalars()
        .all()
    )

    # 날짜별 시계열 (데이터 없는 날은 0으로 채움)
    by_date = {r.date.isoformat(): r for r in rows}
    series = []
    total_views = 0
    mobile_views = 0
    referrer_totals: dict[str, int] = {}
    for offset in range(days):
        d = (start + timedelta(days=offset)).isoformat()
        row = by_date.get(d)
        pv = row.page_views if row else 0
        uv = row.unique_visitors if row else 0
        series.append({"date": d, "page_views": pv, "unique_visitors": uv})
        if row:
            total_views += row.page_views
            mobile_views += row.mobile_views
            for source, count in (row.referrers or {}).items():
                referrer_totals[source] = referrer_totals.get(source, 0) + int(count)

    desktop_views = max(total_views - mobile_views, 0)
    top_referrers = [
        {"source": s, "count": c}
        for s, c in sorted(referrer_totals.items(), key=lambda kv: kv[1], reverse=True)
    ]

    return {
        "days": days,
        "max_days": max_days,
        "series": series,
        "mobile_ratio": {
            "mobile": mobile_views,
            "desktop": desktop_views,
            "total": total_views,
        },
        "top_referrers": top_referrers,
    }
