"""팀원 · 승인 흐름 (T-286, CM-07 ① · G-3) — `/team`."""

import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, EmailStr, Field


class ApprovalView(BaseModel):
    # 승인 흐름 — 켜면 발행은 발행자 · 관리자만
    enabled: bool
    role: str
    can_publish: bool
    can_review: bool
    is_admin: bool


class ApprovalUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    enabled: bool


class TeamMember(BaseModel):
    id: uuid.UUID
    email: str
    role: str
    role_label: str
    is_active: bool
    last_login_at: datetime | None = None
    created_at: datetime


class TeamMemberCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    email: EmailStr = Field(max_length=255)
    role: str = Field(max_length=50)


class TeamMemberCreated(BaseModel):
    member: TeamMember
    # 한 번만 보여 준다 — 팀원에게 전하고 첫 로그인 뒤 바꾸게
    temp_password: str


class TeamMemberUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    role: str = Field(max_length=50)
