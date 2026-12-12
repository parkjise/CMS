import re
from collections.abc import AsyncGenerator
from uuid import UUID

from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core import member_errors as errors
from app.core import roles
from app.core.member_errors import MemberAuthError
from app.core.security import SITE_MEMBER_ROLE, decode_token, issued_before
from app.db.session import AsyncSessionLocal, set_rls_context, set_super_admin_context
from app.models.site_member import SiteMember
from app.models.tenant import Tenant
from app.models.user import User

bearer = HTTPBearer(auto_error=False)

# SUPER_ADMIN은 tenant_id가 없으므로 RLS 우회용 플레이스홀더 사용
_ZERO_UUID = UUID("00000000-0000-0000-0000-000000000000")


async def get_db() -> AsyncGenerator[AsyncSession, None]:
    async with AsyncSessionLocal() as session:
        yield session


def _extract_token(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer),
) -> str:
    if not credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail="UNAUTHORIZED"
        )
    return credentials.credentials


def get_current_user_payload(token: str = Depends(_extract_token)) -> dict:
    try:
        payload = decode_token(token)
    except ValueError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail="UNAUTHORIZED"
        )
    # 2FA 대기 · refresh 토큰은 API 를 쓸 수 없다 — 2FA 우회 차단 (T-136)
    if payload.get("pending_2fa") or payload.get("type"):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail="UNAUTHORIZED"
        )
    # 방문자 회원 토큰으로는 어드민 API 를 쓸 수 없다 (기획서 16.0)
    if payload.get("role") == SITE_MEMBER_ROLE:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="FORBIDDEN")
    return payload


async def get_db_with_rls(
    payload: dict = Depends(get_current_user_payload),
) -> AsyncGenerator[AsyncSession, None]:
    is_super_admin: bool = payload.get("is_super_admin", False)
    tenant_id_str: str | None = payload.get("tenant_id")
    tenant_id = UUID(tenant_id_str) if tenant_id_str else _ZERO_UUID

    async with AsyncSessionLocal() as session:
        await set_rls_context(session, tenant_id, is_super_admin)
        yield session


async def get_current_user(
    payload: dict = Depends(get_current_user_payload),
) -> User:
    """JWT payload → DB에서 User 객체 조회 (계정 활성 여부 재확인)"""
    from app.services.auth import get_user_by_id

    user_id = UUID(payload["sub"])

    async with AsyncSessionLocal() as db:
        # 인증 흐름이므로 RLS 우회
        await set_super_admin_context(db)
        user = await get_user_by_id(db, user_id)

    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail="UNAUTHORIZED"
        )
    return user


# 구독이 멈춘 사업체가 쓸 수 있는 API — 재구독 · 화면 초기화 (T-134)
_INACTIVE_TENANT_ALLOWED = re.compile(r"/api/v1/(billing/|tenant/features$)")


async def require_tenant_active(
    request: Request, user: User = Depends(get_current_user)
) -> None:
    """차단된 사업체는 결제 외 테넌트 API 를 쓸 수 없다 — 이미 받은 토큰도 (T-134)."""
    if user.tenant_id is None or _INACTIVE_TENANT_ALLOWED.search(request.url.path):
        return
    async with AsyncSessionLocal() as db:
        await set_super_admin_context(db)
        active = (
            await db.execute(
                select(Tenant.is_active).where(Tenant.id == user.tenant_id)
            )
        ).scalar_one_or_none()
    if active is False:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={
                "code": "SUBSCRIPTION_INACTIVE",
                "message": "구독이 중단되었습니다. 결제 수단을 등록해 주세요.",
            },
        )


TENANT_VIEWER_ROLE = "TENANT_VIEWER"
_READ_METHODS = frozenset({"GET", "HEAD", "OPTIONS"})
# 뷰어도 할 수 있는 본인 동작 — 공지 읽음 표시, 개인 화면 설정 (T-181)
_VIEWER_ALLOWED_WRITE = re.compile(r"/announcements/[^/]+/read$|/me/preferences/")


async def require_tenant_write(
    request: Request, user: User = Depends(get_current_user)
) -> None:
    """보기 전용 계정(TENANT_VIEWER)은 테넌트 API 를 조회만 (T-130).

    라우터 단위로 걸어 새 쓰기 API 도 자동 적용된다 (api/v1/router.py).
    """
    if user.role != TENANT_VIEWER_ROLE or request.method in _READ_METHODS:
        return
    if _VIEWER_ALLOWED_WRITE.search(request.url.path):
        return
    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail={
            "code": "FORBIDDEN",
            "message": "보기 전용 계정은 내용을 변경할 수 없습니다.",
        },
    )


# 콘텐츠 역할(작성자 · 검토자 · 발행자, T-286)이 바꿀 수 있는 곳 — 콘텐츠 · 페이지 ·
# 섹션 · 인라인 편집 · 사진 · 게시판 글 · AI 보조 · 문의 답변, 본인 설정 · 공지 읽음
_CONTENT_WRITE = re.compile(
    r"^/api/v1/(contents|pages|sections|edit|upload|gallery|boards|posts|ai|inquiries|reviews|schedules)"
    r"(/|$)|/announcements/[^/]+/read$|/me/preferences/"
)
# 관리자만 보는 곳 — 결제 · 도메인 · 팀원 · 감사 기록 · 구글 서치 콘솔 연결(T-316)
_ADMIN_READ = re.compile(
    r"^/api/v1/(billing|domain|domains|team|audit-logs|search-console)(/|$)"
)
_TEAM_PUBLIC_READ = re.compile(r"^/api/v1/team/approval$")


async def require_role_scope(
    request: Request, user: User = Depends(get_current_user)
) -> None:
    """콘텐츠 역할(T-286)은 콘텐츠 · 페이지만 바꾸고 결제 · 팀원 화면은 못 본다.

    관리자 · 보기 전용은 여기서 막지 않는다(보기 전용은 require_tenant_write).
    """
    if user.role not in roles.CONTENT_ROLES:
        return
    path = request.url.path
    if request.method in _READ_METHODS:
        if _ADMIN_READ.search(path) and not _TEAM_PUBLIC_READ.search(path):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail={"code": "FORBIDDEN", "message": MSG_ADMIN_ONLY},
            )
        return
    if _CONTENT_WRITE.search(path):
        return
    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail={"code": "FORBIDDEN", "message": MSG_ADMIN_ONLY},
    )


MSG_ADMIN_ONLY = "관리자만 바꿀 수 있어요. 관리자에게 요청해 주세요."


async def get_tenant_id(
    user: User = Depends(get_current_user),
) -> UUID:
    """테넌트 API 용 — 로그인 사용자의 테넌트 ID (T-082-B).

    슈퍼 어드민 계정은 테넌트가 없어(tenant_id NULL) 테넌트 API 를 쓸 수 없다
    — 슈퍼 어드민은 /api/super 를 쓴다. get_current_user 는 요청마다 한 번만 실행된다.
    """
    if user.tenant_id is None:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="FORBIDDEN")
    return user.tenant_id


async def get_super_admin(
    user: User = Depends(get_current_user),
) -> User:
    if user.role != "SUPER_ADMIN":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="FORBIDDEN")
    return user


def require_feature(feature_key: str):
    """기능 플래그가 켜진 테넌트만 접근을 허용하는 의존성 (CLAUDE.md 섹션 8.2)."""

    async def checker(
        tenant_id: UUID = Depends(get_tenant_id),
        db: AsyncSession = Depends(get_db_with_rls),
    ) -> None:
        from app.services import feature as feature_service

        enabled = await feature_service.is_enabled(db, tenant_id, feature_key)
        if not enabled:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="이 기능은 현재 비활성화되어 있습니다.",
            )

    return checker


# ── 방문자 회원 (T-108, 기획서 16.0) ──────────────────────────────────────


async def get_member_tenant(tenant_slug: str) -> Tenant:
    """URL 의 tenant_slug → 운영 중인 테넌트. 없으면 404."""
    from app.services import member_auth as member_auth_service

    async with AsyncSessionLocal() as db:
        # 테넌트 식별 단계 — tenants 조회만 RLS 우회 (get_current_user 와 동일)
        await set_super_admin_context(db)
        tenant = await member_auth_service.get_active_tenant(db, tenant_slug)
    if tenant is None:
        raise MemberAuthError(404, "NOT_FOUND", errors.TENANT_NOT_FOUND)
    return tenant


async def get_member_db(
    tenant: Tenant = Depends(get_member_tenant),
) -> AsyncGenerator[AsyncSession, None]:
    """방문자 API 세션 — URL 테넌트로 RLS 컨텍스트 설정."""
    async with AsyncSessionLocal() as session:
        await set_rls_context(session, tenant.id)
        yield session


async def get_current_member(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer),
    tenant: Tenant = Depends(get_member_tenant),
    db: AsyncSession = Depends(get_member_db),
) -> SiteMember:
    """방문자 access token 검증. 어드민 토큰·다른 테넌트 토큰은 403."""
    from app.services import member_auth as member_auth_service

    if not credentials:
        raise MemberAuthError(401, "UNAUTHORIZED", errors.UNAUTHORIZED)
    try:
        payload = decode_token(credentials.credentials)
    except ValueError:
        raise MemberAuthError(401, "UNAUTHORIZED", errors.UNAUTHORIZED)
    if payload.get("role") != SITE_MEMBER_ROLE or payload.get("type"):
        raise MemberAuthError(403, "FORBIDDEN", errors.FORBIDDEN)
    if payload.get("tenant_id") != str(tenant.id):
        raise MemberAuthError(403, "FORBIDDEN", errors.FORBIDDEN)

    member = await member_auth_service.get_active_member(
        db, tenant.id, UUID(payload["sub"])
    )
    # 비밀번호 변경 전에 발급된 access token 도 거부 (T-109)
    if member is None or issued_before(payload, member.password_changed_at):
        raise MemberAuthError(401, "UNAUTHORIZED", errors.UNAUTHORIZED)
    return member


def optional_member_payload(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer),
) -> dict | None:
    """공개 접수 API — 방문자 토큰이 있으면 payload, 없거나 잘못되면 비회원 (T-111)."""
    if not credentials:
        return None
    try:
        payload = decode_token(credentials.credentials)
    except ValueError:
        return None
    if payload.get("role") != SITE_MEMBER_ROLE or payload.get("type"):
        return None
    return payload


async def require_site_member(
    tenant: Tenant = Depends(get_member_tenant),
    db: AsyncSession = Depends(get_member_db),
) -> None:
    """기능 플래그 SITE_MEMBER OFF 테넌트는 방문자 회원 API 전체 403 (T-115)."""
    from app.services import member_features

    await member_features.ensure(db, tenant, member_features.SITE_MEMBER)
