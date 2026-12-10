"""페이지 접근 권한 (T-305, Phase 27 — 와이어프레임 PM-02 '공개 및 접근 권한').

- PUBLIC: 누구나 (기본값, 지금까지와 같음)
- MEMBERS: 이 사업체에 로그인한 방문자 회원만 — 회원 기능이 꺼지면 아무도 못 본다
- PASSWORD: 페이지 비밀번호를 아는 사람만 — 맞히면 2시간짜리 열람 토큰

공개 사이트 데이터(`/public/site/{slug}`)는 모든 페이지 섹션을 한 번에 캐시해 내려주므로
잠긴 페이지의 섹션은 거기서 빼고, 권한을 확인한 요청에만 따로 준다 (`/page-sections`).
홈 · 언어 홈 · 게시판이 들어간 템플릿 페이지(공지 · 상담 · 예약)는 잠글 수 없다
— 게시판 글은 게시판 권한(회원만 읽기)으로 따로 막는다.
"""

import hashlib
from datetime import UTC, datetime, timedelta
from uuid import UUID

from fastapi import HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials
from jose import JWTError, jwt
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.security import ALGORITHM, hash_password, verify_password
from app.data.template_samples import load_sample
from app.models.page import Page
from app.models.template import Template
from app.models.tenant import Tenant
from app.services import board_access, member_features
from app.services import template as template_service

PUBLIC = "PUBLIC"
MEMBERS = "MEMBERS"
PASSWORD = "PASSWORD"
LEVELS = (PUBLIC, MEMBERS, PASSWORD)

PASSWORD_MIN = 4
PASSWORD_MAX = 20
TOKEN_TYPE = "page_access"
TOKEN_HOURS = 2
# 비밀번호 페이지 열람 토큰 — 회원 토큰(Authorization)과 따로 보낸다
TOKEN_HEADER = "X-Page-Access"
_HOME = "home"
_DEFAULT_LOCALE = "ko"
_BOARD = "BOARD"

MSG_HOME = "홈 페이지는 누구나 볼 수 있어야 해요."
MSG_BOARD_PAGE = (
    "게시판 · 예약이 들어간 페이지는 잠글 수 없어요. "
    "게시판 관리에서 '회원만 읽기'를 써 주세요."
)
MSG_MEMBER_OFF = "방문자 회원 기능이 꺼져 있어 '회원만'을 고를 수 없어요."
MSG_PASSWORD_REQUIRED = "페이지 비밀번호를 입력해 주세요."
MSG_PASSWORD_LENGTH = f"비밀번호는 {PASSWORD_MIN}~{PASSWORD_MAX}자로 입력해 주세요."
MSG_LOGIN = "회원만 볼 수 있는 페이지예요. 로그인해 주세요."
MSG_FORBIDDEN = "이 페이지를 볼 수 있는 권한이 없어요."
MSG_PASSWORD_NEEDED = "비밀번호를 입력해야 볼 수 있는 페이지예요."
MSG_WRONG_PASSWORD = "비밀번호가 맞지 않아요."
MSG_NOT_PASSWORD_PAGE = "비밀번호로 여는 페이지가 아니에요."


def _invalid(message: str, field: str) -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_400_BAD_REQUEST,
        detail={"code": "VALIDATION_ERROR", "message": message, "field": field},
    )


def _error(code: int, message: str) -> HTTPException:
    name = "UNAUTHORIZED" if code == status.HTTP_401_UNAUTHORIZED else "FORBIDDEN"
    return HTTPException(status_code=code, detail={"code": name, "message": message})


def is_locked(page: Page) -> bool:
    return (page.access_level or PUBLIC) != PUBLIC


async def board_page_keys(db: AsyncSession, tenant_id: UUID) -> set[str]:
    """지금 코드형 템플릿에서 게시판(BOARD) 섹션이 들어간 기본 페이지 주소."""
    override = await template_service.get_current_override(db, tenant_id)
    template = await db.get(Template, override.template_id) if override else None
    if template is None or template.renderer != "code" or not template.code:
        return set()
    pages = load_sample(template.code).get("pages") or {}
    return {
        key
        for key, page in pages.items()
        if any(
            s.get("section_type") == _BOARD
            for s in (page.get("sections") if isinstance(page, dict) else page) or []
        )
    }


def lock_problem(page: Page, board_keys: set[str]) -> str | None:
    """잠글 수 없는 이유 — 잠글 수 있으면 None."""
    if page.page_key == _HOME or (
        page.locale != _DEFAULT_LOCALE and page.page_key == page.locale
    ):
        return MSG_HOME
    if page.origin == "TEMPLATE" and page.page_key in board_keys:
        return MSG_BOARD_PAGE
    return None


def snapshot(page: Page) -> dict:
    """변경 기록용 — 비밀번호는 남기지 않는다."""
    return {
        "page_key": page.page_key,
        "access_level": page.access_level,
        "has_password": bool(page.access_password_hash),
    }


async def apply(
    db: AsyncSession,
    tenant_id: UUID,
    page: Page,
    level: str | None,
    password: str | None,
) -> bool:
    """접근 권한 저장 — 바뀌었으면 True. level None 이면 비밀번호만 바꿀 수 있다."""
    target = level or page.access_level or PUBLIC
    if level is None and password is None:
        return False
    if target != PUBLIC:
        problem = lock_problem(page, await board_page_keys(db, tenant_id))
        if problem:
            raise _invalid(problem, "access_level")
    if target == MEMBERS and level == MEMBERS:
        tenant = await db.get(Tenant, tenant_id)
        if tenant is None or not (await member_features.flags_for(db, tenant)).enabled:
            raise _invalid(MSG_MEMBER_OFF, "access_level")
    new_hash = page.access_password_hash if target == PASSWORD else None
    if target == PASSWORD:
        if password:
            if not PASSWORD_MIN <= len(password) <= PASSWORD_MAX:
                raise _invalid(MSG_PASSWORD_LENGTH, "access_password")
            new_hash = hash_password(password)
        elif not new_hash:
            raise _invalid(MSG_PASSWORD_REQUIRED, "access_password")
    changed = target != page.access_level or new_hash != page.access_password_hash
    page.access_level = target
    page.access_password_hash = new_hash
    return changed


# ── 홈페이지 열람 ────────────────────────────────────────────────────────


def _fingerprint(password_hash: str) -> str:
    """비밀번호를 바꾸면 이전 열람 토큰이 안 맞게 — 해시의 해시 앞부분."""
    return hashlib.sha256(password_hash.encode()).hexdigest()[:16]


def create_unlock_token(page: Page) -> str:
    payload = {
        "type": TOKEN_TYPE,
        "tenant_id": str(page.tenant_id),
        "page_id": str(page.id),
        "fp": _fingerprint(page.access_password_hash or ""),
        "exp": datetime.now(UTC) + timedelta(hours=TOKEN_HOURS),
    }
    return jwt.encode(payload, settings.app_secret_key, algorithm=ALGORITHM)


def unlock(page: Page, password: str) -> str:
    """비밀번호가 맞으면 열람 토큰 — 아니면 401."""
    if page.access_level != PASSWORD or not page.access_password_hash:
        raise _invalid(MSG_NOT_PASSWORD_PAGE, "page_key")
    if not verify_password(password, page.access_password_hash):
        raise _error(status.HTTP_401_UNAUTHORIZED, MSG_WRONG_PASSWORD)
    return create_unlock_token(page)


def _token_ok(page: Page, token: str | None) -> bool:
    if not token or not page.access_password_hash:
        return False
    try:
        payload = jwt.decode(token, settings.app_secret_key, algorithms=[ALGORITHM])
    except JWTError:
        return False
    return (
        payload.get("type") == TOKEN_TYPE
        and payload.get("tenant_id") == str(page.tenant_id)
        and payload.get("page_id") == str(page.id)
        and payload.get("fp") == _fingerprint(page.access_password_hash)
    )


async def ensure_can_view(
    db: AsyncSession,
    page: Page,
    credentials: HTTPAuthorizationCredentials | None,
    page_token: str | None,
) -> None:
    """잠긴 페이지 열람 — 회원만은 회원 토큰, 비밀번호는 열람 토큰. 아니면 401 · 403."""
    level = page.access_level or PUBLIC
    if level == MEMBERS:
        await board_access.member_from_token(
            db, page.tenant_id, credentials, MSG_LOGIN, MSG_FORBIDDEN
        )
    elif level == PASSWORD and not _token_ok(page, page_token):
        raise _error(status.HTTP_401_UNAUTHORIZED, MSG_PASSWORD_NEEDED)
