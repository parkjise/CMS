import uuid
from datetime import datetime

from pydantic import BaseModel, EmailStr


class LoginRequest(BaseModel):
    email: EmailStr
    password: str
    tenant_slug: str


class SuperLoginRequest(BaseModel):
    email: EmailStr
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"


class UserResponse(BaseModel):
    id: uuid.UUID
    tenant_id: uuid.UUID | None
    email: str
    role: str
    last_login_at: datetime | None
    is_active: bool
    created_at: datetime
    # 사업체 주소 (T-319a) — 홈페이지에서 로그인하고 들어온 관리자도 미리보기 주소를
    # 만들 수 있게. 슈퍼 어드민은 None
    tenant_slug: str | None = None
    # 사업체 이름 (T-324) — 관리자 상단에 주소 대신
    tenant_name: str | None = None

    model_config = {"from_attributes": True}


class LoginResponse(BaseModel):
    user: UserResponse
    access_token: str
    token_type: str = "bearer"


class RefreshResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    # 화면을 처음 열 때 /me 왕복 없이 바로 쓰도록 (T-043-B)
    # — refresh 가 이미 사용자를 읽는다
    user: UserResponse | None = None


# ── 슈퍼 어드민 2FA (T-094) ───────────────────────────────────────────────
class SuperLoginResponse(BaseModel):
    """2FA 미사용 시 access_token 발급, 사용 시 challenge_token 반환."""

    requires_2fa: bool
    # 2FA 필수인데 아직 등록 전 — challenge_token 으로 등록부터 (T-136)
    requires_2fa_setup: bool = False
    user: UserResponse | None = None
    access_token: str | None = None
    challenge_token: str | None = None
    token_type: str = "bearer"


class Verify2faRequest(BaseModel):
    challenge_token: str
    code: str


class TotpSetupResponse(BaseModel):
    secret: str
    otpauth_uri: str


class TotpConfirmRequest(BaseModel):
    code: str


class TotpEnrollRequest(BaseModel):
    challenge_token: str
