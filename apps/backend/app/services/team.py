"""팀원 · 역할 · 승인 흐름 (T-286, 계획서 V3-22 · 원본 CM-07 ① · G-3).

- 팀원: 관리자가 이메일 · 역할로 계정을 만들고(임시 비밀번호는 한 번만 보여 줌),
  역할을 바꾸고, 지운다(소프트 삭제). 자기 자신 · 마지막 관리자는 바꾸거나 지울 수 없다
- 승인 흐름(`site_settings.approval_flow`): 켜면 발행은 발행자 · 관리자만 — 작성자 ·
  검토자는 초안까지(검토 요청 · 승인은 V3-23). 끄면 지금처럼 바로 발행
"""

import secrets
import uuid
from datetime import UTC, datetime

from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core import roles
from app.core.security import hash_password
from app.models.site import SiteSetting
from app.models.user import User

MSG_PUBLISH_FORBIDDEN = (
    "승인 흐름이 켜져 있어 발행은 발행자 · 관리자만 할 수 있어요. "
    "초안으로 저장해 주세요."
)
MSG_ROLE = "줄 수 없는 역할이에요."
MSG_EMAIL_TAKEN = "이 사업체에 이미 있는 이메일이에요."
MSG_SELF = "자기 자신의 역할은 바꾸거나 지울 수 없어요."
MSG_LAST_ADMIN = "관리자가 한 명은 있어야 해요."
MSG_NOT_FOUND = "팀원을 찾을 수 없습니다."


def _forbidden(message: str, code: str = "FORBIDDEN") -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail={"code": code, "message": message},
    )


async def _setting(db: AsyncSession, tenant_id: uuid.UUID) -> SiteSetting | None:
    return (
        await db.execute(select(SiteSetting).where(SiteSetting.tenant_id == tenant_id))
    ).scalar_one_or_none()


async def approval_flow(db: AsyncSession, tenant_id: uuid.UUID) -> bool:
    setting = await _setting(db, tenant_id)
    return bool(setting and setting.approval_flow)


async def can_publish(db: AsyncSession, user: User) -> bool:
    if user.tenant_id is None:
        return True
    return roles.can_publish(user.role, await approval_flow(db, user.tenant_id))


async def ensure_can_publish(db: AsyncSession, user: User) -> None:
    """발행 · 발행 취소 · 공개 콘텐츠 바꾸기 — 승인 흐름이면 발행자 · 관리자만 (403)."""
    if user.tenant_id is None:
        return
    flow = await approval_flow(db, user.tenant_id)
    if not roles.can_publish(user.role, flow):
        raise _forbidden(MSG_PUBLISH_FORBIDDEN, "PUBLISH_FORBIDDEN")


async def approval_view(db: AsyncSession, user: User) -> dict:
    """모든 역할이 보는 승인 흐름 · 내 권한 — 화면이 버튼을 잠근다."""
    assert user.tenant_id is not None
    flow = await approval_flow(db, user.tenant_id)
    return {
        "enabled": flow,
        "role": user.role,
        "can_publish": roles.can_publish(user.role, flow),
        "can_review": roles.can_review(user.role),
        "is_admin": roles.is_admin(user.role),
    }


async def set_approval(db: AsyncSession, user: User, enabled: bool) -> dict:
    assert user.tenant_id is not None
    setting = await _setting(db, user.tenant_id)
    if setting is None:
        setting = SiteSetting(tenant_id=user.tenant_id)
        db.add(setting)
    setting.approval_flow = enabled
    await db.commit()
    return await approval_view(db, user)


# ── 팀원 ──────────────────────────────────────────────────────────────────


def _member(user: User) -> dict:
    return {
        "id": user.id,
        "email": user.email,
        "role": user.role,
        "role_label": roles.TEAM_ROLES.get(user.role, user.role),
        "is_active": user.is_active,
        "last_login_at": user.last_login_at,
        "created_at": user.created_at,
    }


async def _members(db: AsyncSession, tenant_id: uuid.UUID) -> list[User]:
    return list(
        (
            await db.execute(
                select(User)
                .where(
                    User.tenant_id == tenant_id,
                    User.deleted_at.is_(None),
                    User.role.in_(list(roles.TEAM_ROLES)),
                )
                .order_by(User.created_at)
            )
        ).scalars()
    )


async def list_members(db: AsyncSession, tenant_id: uuid.UUID) -> list[dict]:
    return [_member(u) for u in await _members(db, tenant_id)]


def _check_role(role: str) -> None:
    if role not in roles.TEAM_ROLES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"code": "VALIDATION_ERROR", "message": MSG_ROLE, "field": "role"},
        )


async def add_member(
    db: AsyncSession, tenant_id: uuid.UUID, email: str, role: str
) -> tuple[dict, str]:
    """(팀원, 임시 비밀번호) — 지운 계정이면 그 역할로 되살린다."""
    _check_role(role)
    email = email.strip().lower()
    existing = (
        await db.execute(
            select(User).where(
                User.tenant_id == tenant_id, func.lower(User.email) == email
            )
        )
    ).scalar_one_or_none()
    if existing is not None and existing.deleted_at is None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={"code": "CONFLICT", "message": MSG_EMAIL_TAKEN, "field": "email"},
        )
    temp_password = secrets.token_urlsafe(9)
    if existing is not None:
        existing.role = role
        existing.deleted_at = None
        existing.is_active = True
        existing.password_hash = hash_password(temp_password)
        member = existing
    else:
        member = User(
            id=uuid.uuid4(),
            tenant_id=tenant_id,
            email=email,
            password_hash=hash_password(temp_password),
            role=role,
            is_active=True,
        )
        db.add(member)
    await db.commit()
    await db.refresh(member)
    return _member(member), temp_password


async def _get_member(
    db: AsyncSession, tenant_id: uuid.UUID, member_id: uuid.UUID
) -> User:
    member = (
        await db.execute(
            select(User).where(
                User.id == member_id,
                User.tenant_id == tenant_id,
                User.deleted_at.is_(None),
                User.role.in_(list(roles.TEAM_ROLES)),
            )
        )
    ).scalar_one_or_none()
    if member is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=MSG_NOT_FOUND)
    return member


async def _ensure_other_admin(
    db: AsyncSession, tenant_id: uuid.UUID, member: User
) -> None:
    if member.role != roles.ADMIN:
        return
    others = [
        u
        for u in await _members(db, tenant_id)
        if u.role == roles.ADMIN and u.id != member.id and u.is_active
    ]
    if not others:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={"code": "CONFLICT", "message": MSG_LAST_ADMIN},
        )


async def change_role(
    db: AsyncSession, actor: User, member_id: uuid.UUID, role: str
) -> dict:
    assert actor.tenant_id is not None
    _check_role(role)
    member = await _get_member(db, actor.tenant_id, member_id)
    if member.id == actor.id:
        raise _forbidden(MSG_SELF)
    if role != roles.ADMIN:
        await _ensure_other_admin(db, actor.tenant_id, member)
    member.role = role
    member.updated_at = datetime.now(UTC)
    await db.commit()
    await db.refresh(member)
    return _member(member)


async def remove_member(db: AsyncSession, actor: User, member_id: uuid.UUID) -> None:
    assert actor.tenant_id is not None
    member = await _get_member(db, actor.tenant_id, member_id)
    if member.id == actor.id:
        raise _forbidden(MSG_SELF)
    await _ensure_other_admin(db, actor.tenant_id, member)
    member.deleted_at = datetime.now(UTC)
    member.is_active = False
    await db.commit()
