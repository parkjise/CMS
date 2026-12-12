"""구글 서치 콘솔 연결 (T-316) — 관리자만, 콜백은 구글이 브라우저를 돌려보내는 곳."""

from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import RedirectResponse
from slowapi import Limiter
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.client_info import rate_limit_key
from app.core.deps import get_current_user, get_db, get_db_with_rls, get_tenant_id
from app.models.user import User
from app.schemas.common import ApiResponse
from app.schemas.search_console import (
    SearchConsoleSite,
    SearchConsoleSiteChoose,
    SearchConsoleSites,
    SearchConsoleStart,
    SearchConsoleStatus,
    SearchConsoleSyncResult,
)
from app.services import search_console as svc

router = APIRouter(prefix="/search-console", tags=["search-console"])
# 구글이 돌려보내는 주소 — 관리자 로그인 토큰이 없다 (state 로 사업체 확인)
callback_router = APIRouter(prefix="/search-console", tags=["search-console"])

# 지금 받기는 구글 API 한도를 쓴다 — 분당 3회. 테스트는 conftest 에서 끈다
_limiter = Limiter(key_func=rate_limit_key)


def _raise(exc: svc.SearchConsoleError) -> HTTPException:
    return HTTPException(
        status_code=exc.status_code,
        detail={"code": exc.code, "message": exc.message},
    )


@router.get("", response_model=ApiResponse[SearchConsoleStatus])
async def get_status(
    db: AsyncSession = Depends(get_db_with_rls),
    tenant_id: UUID = Depends(get_tenant_id),
):
    return ApiResponse.ok(SearchConsoleStatus(**await svc.status(db, tenant_id)))


@router.post("/connect", response_model=ApiResponse[SearchConsoleStart])
async def start_connect(
    current_user: User = Depends(get_current_user),
    tenant_id: UUID = Depends(get_tenant_id),
):
    try:
        url = await svc.start(tenant_id, current_user.id)
    except svc.SearchConsoleError as exc:
        raise _raise(exc) from exc
    return ApiResponse.ok(SearchConsoleStart(auth_url=url))


@router.get("/sites", response_model=ApiResponse[SearchConsoleSites])
async def get_sites(
    db: AsyncSession = Depends(get_db_with_rls),
    tenant_id: UUID = Depends(get_tenant_id),
):
    try:
        sites = await svc.sites_for(db, tenant_id)
    except svc.SearchConsoleError as exc:
        raise _raise(exc) from exc
    return ApiResponse.ok(
        SearchConsoleSites(
            sites=[SearchConsoleSite(**s) for s in sites],
            homepage_url=await svc.homepage_for(db, tenant_id),
        )
    )


@router.put("/site", response_model=ApiResponse[SearchConsoleStatus])
async def choose_site(
    body: SearchConsoleSiteChoose,
    db: AsyncSession = Depends(get_db_with_rls),
    current_user: User = Depends(get_current_user),
    tenant_id: UUID = Depends(get_tenant_id),
):
    try:
        await svc.choose_site(db, tenant_id, body.site_url, current_user)
    except svc.SearchConsoleError as exc:
        raise _raise(exc) from exc
    return ApiResponse.ok(SearchConsoleStatus(**await svc.status(db, tenant_id)))


@router.post("/sync", response_model=ApiResponse[SearchConsoleSyncResult])
@_limiter.limit("3/minute")
async def sync_now(
    request: Request,
    db: AsyncSession = Depends(get_db_with_rls),
    tenant_id: UUID = Depends(get_tenant_id),
):
    try:
        saved = await svc.sync(db, tenant_id)
    except svc.SearchConsoleError as exc:
        raise _raise(exc) from exc
    return ApiResponse.ok(SearchConsoleSyncResult(saved=saved))


@router.delete("", response_model=ApiResponse[SearchConsoleStatus])
async def disconnect(
    db: AsyncSession = Depends(get_db_with_rls),
    current_user: User = Depends(get_current_user),
    tenant_id: UUID = Depends(get_tenant_id),
):
    await svc.disconnect(db, tenant_id, current_user)
    return ApiResponse.ok(SearchConsoleStatus(**await svc.status(db, tenant_id)))


@callback_router.get("/callback", include_in_schema=False)
async def oauth_callback(
    code: str | None = None,
    state: str | None = None,
    error: str | None = None,
    db: AsyncSession = Depends(get_db),
):
    _, url = await svc.callback(db, code, state, error)
    return RedirectResponse(url, status_code=302)
