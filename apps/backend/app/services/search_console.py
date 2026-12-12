"""구글 서치 콘솔 연결 · 검색 데이터 받기 (T-316, 계획서 v2.0 G-5 · 원본 CM-09).

고객이 자기 구글 계정으로 서치 콘솔 읽기 권한(webmasters.readonly)을 준다 (OAuth).

흐름
1. start: state(난수, Redis 10분 · 1회용)에 사업체 · 관리자 저장 → 구글 동의 화면 주소
2. callback: state 확인 → 서버에서 코드 교환 → refresh token 암호화 저장 · 구글 이메일
   → 사이트가 하나만 맞으면 바로 고르고, 아니면 SITE_REQUIRED (관리자 화면에서 고른다)
3. sync: refresh token 으로 access token → 최근 며칠 검색 데이터(합계 · 검색어 · 페이지)
   를 search_console_daily 에 덮어쓴다. 매일 Celery 가 연결된 사업체 모두 돈다
4. disconnect: 구글에 토큰 반납(실패해도 진행) → 토큰 지우고 deleted_at

test 모드(SEARCH_CONSOLE_MODE=test)는 구글을 부르지 않는다 — 동의 화면 대신 콜백으로
바로 돌아오고, 가짜 계정 · 사이트 · 검색 데이터를 쓴다 (개발 · E2E).
"""

import json
import secrets
from dataclasses import dataclass
from datetime import UTC, date, datetime, timedelta
from typing import Any
from urllib.parse import quote, urlencode
from uuid import UUID

import httpx
from sqlalchemy import delete, func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.audit import log_action
from app.core.config import settings
from app.core.crypto import decrypt_secret, encrypt_secret
from app.core.redis import get_redis
from app.db.session import set_rls_context
from app.models.search_console import (
    KIND_PAGE,
    KIND_QUERY,
    KIND_TOTAL,
    STATUS_CONNECTED,
    STATUS_REAUTH_REQUIRED,
    STATUS_SITE_REQUIRED,
    SearchConsoleConnection,
    SearchConsoleDaily,
)
from app.models.tenant import Tenant
from app.models.user import User

AUDIT_TARGET = "search_console"

SCOPES = "openid email https://www.googleapis.com/auth/webmasters.readonly"
AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth"
TOKEN_URL = "https://oauth2.googleapis.com/token"
REVOKE_URL = "https://oauth2.googleapis.com/revoke"
USERINFO_URL = "https://openidconnect.googleapis.com/v1/userinfo"
SITES_URL = "https://www.googleapis.com/webmasters/v3/sites"

STATE_TTL_SECONDS = 600
_STATE_PREFIX = "search_console_state:"
# 처음 연결하면 지난 90일, 그 뒤로는 마지막 받은 날 앞 4일부터 다시 받는다
# (구글 데이터는 2~3일 늦게 확정된다)
FIRST_SYNC_DAYS = 90
RESYNC_OVERLAP_DAYS = 4
# 구글은 16개월까지만 보관 — 그보다 오래된 우리 숫자도 지운다
KEEP_DAYS = 480
ROW_LIMIT = 5000
TOP_QUERIES = 5
# 읽기 권한이 있는 사이트만 (확인 안 된 사용자 제외)
_USABLE_PERMISSIONS = {"siteOwner", "siteFullUser", "siteRestrictedUser"}
# 테스트에서 HTTP 를 바꿔 끼운다 (httpx.MockTransport)
transport: httpx.AsyncBaseTransport | None = None

TEST_EMAIL = "search-console-test@example.com"

MSG_NOT_CONFIGURED = (
    "구글 서치 콘솔 연결이 아직 준비되지 않았어요. 운영사에 문의해 주세요."
)
MSG_STATE_INVALID = "연결 요청이 만료됐어요. 다시 [구글로 연결]을 눌러 주세요."
MSG_NOT_CONNECTED = "구글 서치 콘솔이 연결되어 있지 않아요."
MSG_SITE_NOT_ALLOWED = "이 구글 계정으로 볼 수 있는 서치 콘솔 사이트가 아니에요."
MSG_REAUTH = "구글에서 권한이 끊겼어요. 다시 연결해 주세요."
MSG_GOOGLE_FAILED = (
    "구글 서치 콘솔에서 데이터를 받지 못했어요. 잠시 뒤 다시 시도해 주세요."
)


class SearchConsoleError(Exception):
    """연결 · 동기화 실패 — code 는 API 오류 코드, message 는 고객에게 보일 문구."""

    def __init__(self, code: str, message: str, status_code: int = 400) -> None:
        super().__init__(message)
        self.code = code
        self.message = message
        self.status_code = status_code


class ReauthRequired(SearchConsoleError):
    def __init__(self) -> None:
        super().__init__("REAUTH_REQUIRED", MSG_REAUTH, 409)


@dataclass
class CallbackResult:
    ok: bool
    reason: str | None = None


def _now() -> datetime:
    return datetime.now(UTC)


def _today() -> date:
    return _now().date()


def is_test_mode() -> bool:
    return settings.search_console_mode != "live"


def is_configured() -> bool:
    if is_test_mode():
        return True
    return bool(settings.google_sc_client_id and settings.google_sc_client_secret)


def _admin_return(status: str, reason: str | None = None) -> str:
    query = {"search_console": status}
    if reason:
        query["reason"] = reason
    return f"{settings.admin_base_url}/admin/site/seo?{urlencode(query)}"


def homepage_url(tenant: Tenant) -> str:
    """서치 콘솔 사이트와 맞춰 볼 홈페이지 주소 (끝에 /)."""
    if tenant.custom_domain:
        return f"https://{tenant.custom_domain.strip().lower()}/"
    return f"{settings.client_base_url.rstrip('/')}/{tenant.slug}/"


async def homepage_for(db: AsyncSession, tenant_id: UUID) -> str:
    tenant = await db.get(Tenant, tenant_id)
    assert tenant is not None
    return homepage_url(tenant)


def site_covers(site_url: str, home: str) -> bool:
    """서치 콘솔 사이트가 홈페이지를 포함하는지 — 주소 접두어 · 도메인 사이트."""
    if site_url.startswith("sc-domain:"):
        domain = site_url.removeprefix("sc-domain:").lower()
        host = home.split("://", 1)[-1].split("/", 1)[0].split(":", 1)[0].lower()
        return host == domain or host.endswith("." + domain)
    prefix = site_url if site_url.endswith("/") else site_url + "/"
    return home.lower().startswith(prefix.lower())


def page_filter(site_url: str, tenant: Tenant) -> str | None:
    """여러 사업체가 함께 쓰는 공용 주소 사이트면 이 사업체 페이지만 (정규식).

    자기 도메인 · `…/{slug}/` 사이트면 거르지 않는다.
    """
    if tenant.custom_domain:
        return None
    home = homepage_url(tenant)
    prefix = site_url if site_url.endswith("/") else site_url + "/"
    if not site_url.startswith("sc-domain:") and prefix.lower() == home.lower():
        return None
    return f"^https?://[^/]+/{tenant.slug}(/|\\?|#|$)"


# ── 구글 HTTP ────────────────────────────────────────────────────────────────


async def _post_form(url: str, data: dict[str, str]) -> httpx.Response:
    async with httpx.AsyncClient(timeout=15.0, transport=transport) as client:
        return await client.post(url, data=data)


async def _exchange_code(code: str) -> dict[str, Any]:
    if is_test_mode():
        return {
            "access_token": "test-access",
            "refresh_token": "test-refresh",
            "email": TEST_EMAIL,
        }
    res = await _post_form(
        TOKEN_URL,
        {
            "code": code,
            "client_id": settings.google_sc_client_id,
            "client_secret": settings.google_sc_client_secret,
            "redirect_uri": settings.google_sc_redirect_uri,
            "grant_type": "authorization_code",
        },
    )
    if res.status_code != 200:
        raise SearchConsoleError("GOOGLE_FAILED", MSG_GOOGLE_FAILED, 502)
    body = res.json()
    async with httpx.AsyncClient(timeout=15.0, transport=transport) as client:
        info = await client.get(
            USERINFO_URL,
            headers={"Authorization": f"Bearer {body['access_token']}"},
        )
    body["email"] = info.json().get("email") if info.status_code == 200 else None
    return body


async def _access_token(refresh_token: str) -> str:
    if is_test_mode():
        if refresh_token == "revoked":  # 테스트용 — 구글에서 권한을 거둔 경우
            raise ReauthRequired()
        return "test-access"
    res = await _post_form(
        TOKEN_URL,
        {
            "refresh_token": refresh_token,
            "client_id": settings.google_sc_client_id,
            "client_secret": settings.google_sc_client_secret,
            "grant_type": "refresh_token",
        },
    )
    if res.status_code in (400, 401) and "invalid_grant" in res.text:
        raise ReauthRequired()
    if res.status_code != 200:
        raise SearchConsoleError("GOOGLE_FAILED", MSG_GOOGLE_FAILED, 502)
    return str(res.json()["access_token"])


async def _google_get(access: str, url: str) -> dict[str, Any]:
    async with httpx.AsyncClient(timeout=15.0, transport=transport) as client:
        res = await client.get(url, headers={"Authorization": f"Bearer {access}"})
    if res.status_code == 401:
        raise ReauthRequired()
    if res.status_code != 200:
        raise SearchConsoleError("GOOGLE_FAILED", MSG_GOOGLE_FAILED, 502)
    return dict(res.json())


async def _google_query(
    access: str, site_url: str, body: dict[str, Any]
) -> list[dict[str, Any]]:
    url = f"{SITES_URL}/{quote(site_url, safe='')}/searchAnalytics/query"
    async with httpx.AsyncClient(timeout=30.0, transport=transport) as client:
        res = await client.post(
            url, json=body, headers={"Authorization": f"Bearer {access}"}
        )
    if res.status_code == 401:
        raise ReauthRequired()
    if res.status_code != 200:
        raise SearchConsoleError("GOOGLE_FAILED", MSG_GOOGLE_FAILED, 502)
    return list(res.json().get("rows") or [])


def _test_sites(tenant: Tenant) -> list[dict[str, str]]:
    return [
        {"siteUrl": homepage_url(tenant), "permissionLevel": "siteOwner"},
        {"siteUrl": "sc-domain:example.com", "permissionLevel": "siteFullUser"},
    ]


def _test_rows(dimensions: list[str], start: date, end: date) -> list[dict]:
    """가짜 검색 데이터 — 날짜마다 같은 모양 (화면 · E2E 확인용)."""
    rows: list[dict] = []
    days = (end - start).days + 1
    for i in range(days):
        d = (start + timedelta(days=i)).isoformat()
        if dimensions == ["date"]:
            rows.append({"keys": [d], "impressions": 40, "clicks": 2, "position": 8.5})
        elif dimensions == ["date", "query"]:
            rows.append(
                {
                    "keys": [d, "테스트 검색어"],
                    "impressions": 25,
                    "clicks": 1,
                    "position": 6.0,
                }
            )
            rows.append(
                {
                    "keys": [d, "가게 이름"],
                    "impressions": 15,
                    "clicks": 1,
                    "position": 2.0,
                }
            )
        else:
            rows.append(
                {
                    "keys": [d, "https://example.com/"],
                    "impressions": 40,
                    "clicks": 2,
                    "position": 8.5,
                }
            )
    return rows


async def list_sites(tenant: Tenant, refresh_token: str) -> list[dict[str, Any]]:
    """이 구글 계정이 읽을 수 있는 서치 콘솔 사이트.

    홈페이지를 포함하면 recommended.
    """
    if is_test_mode():
        entries = _test_sites(tenant)
        await _access_token(refresh_token)
    else:
        access = await _access_token(refresh_token)
        entries = (await _google_get(access, SITES_URL)).get("siteEntry") or []
    home = homepage_url(tenant)
    sites = [
        {
            "site_url": e["siteUrl"],
            "permission": e.get("permissionLevel"),
            "recommended": site_covers(e["siteUrl"], home),
        }
        for e in entries
        if e.get("permissionLevel") in _USABLE_PERMISSIONS
    ]
    # 홈페이지를 포함하는 사이트 먼저, 그다음 주소 순
    return sorted(sites, key=lambda s: (not s["recommended"], s["site_url"]))


# ── 연결 ─────────────────────────────────────────────────────────────────────


async def get_connection(
    db: AsyncSession, tenant_id: UUID
) -> SearchConsoleConnection | None:
    result = await db.execute(
        select(SearchConsoleConnection).where(
            SearchConsoleConnection.tenant_id == tenant_id,
            SearchConsoleConnection.deleted_at.is_(None),
        )
    )
    return result.scalar_one_or_none()


async def start(tenant_id: UUID, user_id: UUID) -> str:
    """구글 동의 화면 주소 (test 모드는 콜백 주소)."""
    if not is_configured():
        raise SearchConsoleError("NOT_CONFIGURED", MSG_NOT_CONFIGURED, 503)
    state = secrets.token_urlsafe(24)
    redis = await get_redis()
    await redis.setex(
        _STATE_PREFIX + state,
        STATE_TTL_SECONDS,
        json.dumps({"tenant_id": str(tenant_id), "user_id": str(user_id)}),
    )
    if is_test_mode():
        params = urlencode({"code": "test-code", "state": state})
        return f"{settings.google_sc_redirect_uri}?{params}"
    query = {
        "client_id": settings.google_sc_client_id,
        "redirect_uri": settings.google_sc_redirect_uri,
        "response_type": "code",
        "scope": SCOPES,
        "access_type": "offline",
        # 다시 연결해도 refresh token 을 받도록
        "prompt": "consent",
        "include_granted_scopes": "true",
        "state": state,
    }
    return f"{AUTH_URL}?{urlencode(query)}"


async def _pop_state(state: str) -> dict[str, str] | None:
    redis = await get_redis()
    key = _STATE_PREFIX + state
    raw = await redis.get(key)
    if raw is None:
        return None
    await redis.delete(key)
    return dict(json.loads(raw))


async def callback(
    db: AsyncSession, code: str | None, state: str | None, error: str | None
) -> tuple[UUID | None, str]:
    """구글이 돌려보낸 요청 처리 → (사업체 id, 관리자 화면으로 돌아갈 주소).

    db 는 RLS 컨텍스트 없는 세션 — state 로 확인한 사업체로 RLS 를 연다.
    """
    data = await _pop_state(state) if state else None
    if data is None:
        return None, _admin_return("error", "state")
    tenant_id = UUID(data["tenant_id"])
    # 로그인 토큰 없이 구글에서 돌아온 요청 — state 의 사업체로만 RLS 를 연다
    await set_rls_context(db, tenant_id)
    if error or not code:
        # 고객이 동의 화면에서 [취소]
        return tenant_id, _admin_return("error", "denied")
    tenant = await db.get(Tenant, tenant_id)
    if tenant is None:
        return None, _admin_return("error", "state")
    try:
        tokens = await _exchange_code(code)
    except SearchConsoleError:
        return tenant_id, _admin_return("error", "google")
    refresh = tokens.get("refresh_token")
    if not refresh:
        return tenant_id, _admin_return("error", "google")

    conn = await get_connection(db, tenant_id)
    if conn is None:
        conn = SearchConsoleConnection(tenant_id=tenant_id, status=STATUS_SITE_REQUIRED)
        db.add(conn)
    conn.google_email = tokens.get("email")
    conn.refresh_token = encrypt_secret(refresh)
    conn.connected_by = UUID(data["user_id"])
    conn.last_error = None
    conn.site_url = None
    conn.status = STATUS_SITE_REQUIRED
    # 홈페이지를 포함하는 사이트가 딱 하나면 바로 고른다
    try:
        sites = await list_sites(tenant, refresh)
    except SearchConsoleError:
        sites = []
    matched = [s for s in sites if s["recommended"]]
    if len(matched) == 1:
        conn.site_url = matched[0]["site_url"]
        conn.status = STATUS_CONNECTED
    await db.commit()
    user = await db.get(User, UUID(data["user_id"]))
    if user is not None:
        await log_action(
            db,
            user,
            "SEARCH_CONSOLE_CONNECTED",
            AUDIT_TARGET,
            conn.id,
            after={"google_email": conn.google_email, "site_url": conn.site_url},
            tenant_id=tenant_id,
        )
    return tenant_id, _admin_return("connected")


async def sites_for(db: AsyncSession, tenant_id: UUID) -> list[dict[str, Any]]:
    conn, tenant = await _require(db, tenant_id)
    try:
        return await list_sites(tenant, decrypt_secret(conn.refresh_token or ""))
    except ReauthRequired:
        await _mark_reauth(db, conn)
        raise


async def choose_site(
    db: AsyncSession, tenant_id: UUID, site_url: str, actor: User
) -> None:
    sites = await sites_for(db, tenant_id)
    if site_url not in {s["site_url"] for s in sites}:
        raise SearchConsoleError("VALIDATION_ERROR", MSG_SITE_NOT_ALLOWED, 400)
    conn = await get_connection(db, tenant_id)
    assert conn is not None
    if conn.site_url != site_url:
        # 다른 사이트 숫자가 섞이지 않게 받은 데이터를 비운다
        await db.execute(
            delete(SearchConsoleDaily).where(SearchConsoleDaily.tenant_id == tenant_id)
        )
        conn.last_synced_at = None
    before = {"site_url": conn.site_url}
    conn.site_url = site_url
    conn.status = STATUS_CONNECTED
    conn.last_error = None
    await db.commit()
    await log_action(
        db,
        actor,
        "SEARCH_CONSOLE_SITE_CHOSEN",
        AUDIT_TARGET,
        conn.id,
        before=before,
        after={"site_url": site_url},
        tenant_id=tenant_id,
    )


async def disconnect(db: AsyncSession, tenant_id: UUID, actor: User) -> None:
    conn = await get_connection(db, tenant_id)
    if conn is None:
        return
    token = decrypt_secret(conn.refresh_token) if conn.refresh_token else None
    if token and not is_test_mode():
        try:
            await _post_form(REVOKE_URL, {"token": token})
        except httpx.HTTPError:
            # 반납 실패해도 우리 쪽 토큰은 지운다
            # (고객이 구글 계정 설정에서도 끊을 수 있다)
            pass
    conn.refresh_token = None
    conn.deleted_at = _now()
    # 받은 검색 숫자도 함께 비운다 — 다시 연결하면 새로 받는다
    await db.execute(
        delete(SearchConsoleDaily).where(SearchConsoleDaily.tenant_id == tenant_id)
    )
    await db.commit()
    await log_action(
        db,
        actor,
        "SEARCH_CONSOLE_DISCONNECTED",
        AUDIT_TARGET,
        conn.id,
        before={"google_email": conn.google_email, "site_url": conn.site_url},
        tenant_id=tenant_id,
    )


async def _require(
    db: AsyncSession, tenant_id: UUID
) -> tuple[SearchConsoleConnection, Tenant]:
    conn = await get_connection(db, tenant_id)
    if conn is None or not conn.refresh_token:
        raise SearchConsoleError("NOT_FOUND", MSG_NOT_CONNECTED, 404)
    tenant = await db.get(Tenant, tenant_id)
    assert tenant is not None
    return conn, tenant


async def _mark_reauth(db: AsyncSession, conn: SearchConsoleConnection) -> None:
    conn.status = STATUS_REAUTH_REQUIRED
    conn.last_error = MSG_REAUTH
    await db.commit()


async def status(db: AsyncSession, tenant_id: UUID) -> dict[str, Any]:
    conn = await get_connection(db, tenant_id)
    base = {
        "configured": is_configured(),
        "test_mode": is_test_mode(),
        "connected": False,
        "status": None,
        "google_email": None,
        "site_url": None,
        "last_synced_at": None,
        "last_error": None,
    }
    if conn is None:
        return base
    return {
        **base,
        "connected": True,
        "status": conn.status,
        "google_email": conn.google_email,
        "site_url": conn.site_url,
        "last_synced_at": conn.last_synced_at,
        "last_error": conn.last_error,
    }


# ── 데이터 받기 ──────────────────────────────────────────────────────────────


async def _rows(
    access: str,
    site_url: str,
    dimensions: list[str],
    start_d: date,
    end_d: date,
    regex: str | None,
) -> list[dict]:
    if is_test_mode():
        return _test_rows(dimensions, start_d, end_d)
    body: dict[str, Any] = {
        "startDate": start_d.isoformat(),
        "endDate": end_d.isoformat(),
        "dimensions": dimensions,
        "rowLimit": ROW_LIMIT,
        "dataState": "all",
    }
    if regex:
        body["dimensionFilterGroups"] = [
            {
                "filters": [
                    {
                        "dimension": "page",
                        "operator": "includingRegex",
                        "expression": regex,
                    }
                ]
            }
        ]
    return await _google_query(access, site_url, body)


async def sync(db: AsyncSession, tenant_id: UUID, *, today: date | None = None) -> int:
    """최근 검색 데이터를 받아 덮어쓴다 → 저장한 줄 수.

    실패하면 last_error 를 남긴다.
    """
    conn, tenant = await _require(db, tenant_id)
    if conn.status != STATUS_CONNECTED or not conn.site_url:
        raise SearchConsoleError(
            "SITE_REQUIRED", "서치 콘솔 사이트를 먼저 골라 주세요.", 409
        )
    end_d = (today or _today()) - timedelta(days=1)
    latest = await db.scalar(
        select(func.max(SearchConsoleDaily.date)).where(
            SearchConsoleDaily.tenant_id == tenant_id
        )
    )
    start_d = (
        latest - timedelta(days=RESYNC_OVERLAP_DAYS)
        if latest
        else end_d - timedelta(days=FIRST_SYNC_DAYS - 1)
    )
    site_url = conn.site_url
    regex = page_filter(site_url, tenant)
    try:
        access = await _access_token(decrypt_secret(conn.refresh_token or ""))
        batches = [
            (
                KIND_TOTAL,
                await _rows(access, site_url, ["date"], start_d, end_d, regex),
            ),
            (
                KIND_QUERY,
                await _rows(access, site_url, ["date", "query"], start_d, end_d, regex),
            ),
            (
                KIND_PAGE,
                await _rows(access, site_url, ["date", "page"], start_d, end_d, regex),
            ),
        ]
    except ReauthRequired:
        await _mark_reauth(db, conn)
        raise
    except SearchConsoleError as exc:
        conn.last_error = exc.message
        await db.commit()
        raise

    saved = 0
    now = _now()
    for kind, rows in batches:
        for row in rows:
            keys = row.get("keys") or []
            values = {
                "tenant_id": tenant_id,
                "date": date.fromisoformat(keys[0]),
                "kind": kind,
                "key": (keys[1] if len(keys) > 1 else "")[:500],
                "impressions": int(row.get("impressions") or 0),
                "clicks": int(row.get("clicks") or 0),
                "position": float(row.get("position") or 0.0),
            }
            stmt = insert(SearchConsoleDaily).values(**values)
            await db.execute(
                stmt.on_conflict_do_update(
                    constraint="uq_search_console_daily_key",
                    set_={
                        "impressions": stmt.excluded.impressions,
                        "clicks": stmt.excluded.clicks,
                        "position": stmt.excluded.position,
                        "updated_at": now,
                    },
                )
            )
            saved += 1
    # 구글이 지우는 16개월보다 오래된 숫자 — 다시 만들 수 있는 집계라 실제로 지운다
    await db.execute(
        delete(SearchConsoleDaily).where(
            SearchConsoleDaily.tenant_id == tenant_id,
            SearchConsoleDaily.date < end_d - timedelta(days=KEEP_DAYS),
        )
    )
    conn.last_synced_at = now
    conn.last_error = None
    await db.commit()
    return saved


async def sync_all(db: AsyncSession) -> dict[str, int]:
    """매일 — 연결된 사업체 모두 (RLS 우회 세션). 한 곳이 실패해도 나머지는 계속."""
    result = await db.execute(
        select(SearchConsoleConnection.tenant_id).where(
            SearchConsoleConnection.deleted_at.is_(None),
            SearchConsoleConnection.status == STATUS_CONNECTED,
        )
    )
    done = failed = 0
    for (tenant_id,) in result.all():
        try:
            await sync(db, tenant_id)
            done += 1
        except SearchConsoleError:
            await db.rollback()
            failed += 1
    return {"synced": done, "failed": failed}


# ── 콘텐츠 성과 화면 ─────────────────────────────────────────────────────────


async def summary(
    db: AsyncSession, tenant_id: UUID, start_d: date, end_d: date
) -> dict[str, Any] | None:
    """기간 검색 노출 · 클릭 · CTR · 평균 순위 · 많이 나온 검색어.

    데이터가 없으면 None.
    """
    conn = await get_connection(db, tenant_id)
    if conn is None or conn.status == STATUS_SITE_REQUIRED:
        return None
    in_range = (
        SearchConsoleDaily.tenant_id == tenant_id,
        SearchConsoleDaily.date >= start_d,
        SearchConsoleDaily.date <= end_d,
    )
    total = (
        await db.execute(
            select(
                func.coalesce(func.sum(SearchConsoleDaily.impressions), 0),
                func.coalesce(func.sum(SearchConsoleDaily.clicks), 0),
                func.coalesce(
                    func.sum(
                        SearchConsoleDaily.position * SearchConsoleDaily.impressions
                    ),
                    0.0,
                ),
                func.count(),
            ).where(*in_range, SearchConsoleDaily.kind == KIND_TOTAL)
        )
    ).one()
    impressions, clicks, weighted, rows = (
        int(total[0]),
        int(total[1]),
        total[2],
        total[3],
    )
    if rows == 0:
        return None
    query_rows = (
        await db.execute(
            select(
                SearchConsoleDaily.key,
                func.sum(SearchConsoleDaily.impressions).label("imp"),
                func.sum(SearchConsoleDaily.clicks).label("clk"),
            )
            .where(*in_range, SearchConsoleDaily.kind == KIND_QUERY)
            .group_by(SearchConsoleDaily.key)
            .order_by(func.sum(SearchConsoleDaily.impressions).desc())
            .limit(TOP_QUERIES)
        )
    ).all()
    return {
        "sample": False,
        "note": None,
        "impressions": impressions,
        "clicks": clicks,
        "ctr": round(clicks / impressions * 100, 1) if impressions else 0.0,
        "position": round(float(weighted) / impressions, 1) if impressions else 0.0,
        "queries": [
            {
                "query": key,
                "impressions": int(imp),
                "clicks": int(clk),
                "ctr": round(int(clk) / int(imp) * 100, 1) if imp else 0.0,
            }
            for key, imp, clk in query_rows
        ],
        "site_url": conn.site_url,
        "last_synced_at": conn.last_synced_at,
    }
