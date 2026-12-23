"""T-085 슈퍼 어드민 테넌트 관리 서비스."""

import secrets
import uuid
from datetime import UTC, datetime, timedelta

from fastapi import HTTPException, status
from sqlalchemy import ColumnElement, case, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.security import create_access_token, hash_password
from app.models.ai import AiUsageLog
from app.models.analytics import SiteAnalytics
from app.models.audit import AuditLog
from app.models.billing import Subscription
from app.models.file import UploadedFile
from app.models.inquiry import Inquiry
from app.models.template import Template, TenantTemplateOverride
from app.models.tenant import Tenant
from app.models.user import User
from app.schemas.super_tenant import TenantSort

# 신규 테넌트 기본 섹션 (section_type, label)
DEFAULT_SECTIONS: list[tuple[str, str]] = [
    ("HERO_BANNER", "메인 배너"),
    ("INTRO", "소개"),
    ("SERVICES", "서비스"),
    ("CONTACT", "문의"),
]

IMPERSONATE_EXPIRE_MINUTES = 30
TENANT_VIEWER_ROLE = "TENANT_VIEWER"


async def _get_tenant(db: AsyncSession, tenant_id: uuid.UUID) -> Tenant:
    tenant = await db.get(Tenant, tenant_id)
    if not tenant or tenant.deleted_at is not None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="테넌트를 찾을 수 없습니다."
        )
    return tenant


async def _admin_emails(db: AsyncSession, tenant_id: uuid.UUID) -> list[str]:
    rows = await db.execute(
        select(User.email).where(
            User.tenant_id == tenant_id,
            User.role == "TENANT_ADMIN",
            User.deleted_at.is_(None),
        )
    )
    return [r[0] for r in rows.all()]


async def _primary_admin(db: AsyncSession, tenant_id: uuid.UUID) -> User | None:
    result = await db.execute(
        select(User)
        .where(
            User.tenant_id == tenant_id,
            User.role == "TENANT_ADMIN",
            User.deleted_at.is_(None),
        )
        .order_by(User.created_at)
        .limit(1)
    )
    return result.scalar_one_or_none()


# 사업체 목록에서 방문자 · 문의 수를 세는 기간 (T-205, SA-02)
LIST_STATS_DAYS = 30


def _list_columns() -> tuple[ColumnElement, ColumnElement, ColumnElement]:
    """만료일(체험이면 체험 종료) · 최근 30일 방문자 · 문의 수 — 사업체별 하위 쿼리."""
    since = datetime.now(UTC) - timedelta(days=LIST_STATS_DAYS)
    expires = (
        select(
            case(
                (Subscription.status == "TRIAL", Subscription.trial_ends_at),
                else_=Subscription.current_period_end,
            )
        )
        .where(Subscription.tenant_id == Tenant.id)
        .scalar_subquery()
        .label("expires_at")
    )
    visitors = (
        select(func.coalesce(func.sum(SiteAnalytics.unique_visitors), 0))
        .where(
            SiteAnalytics.tenant_id == Tenant.id,
            SiteAnalytics.date >= since.date(),
        )
        .scalar_subquery()
        .label("visitors_30d")
    )
    inquiries = (
        select(func.count(Inquiry.id))
        .where(
            Inquiry.tenant_id == Tenant.id,
            Inquiry.deleted_at.is_(None),
            Inquiry.created_at >= since,
        )
        .scalar_subquery()
        .label("inquiries_30d")
    )
    return expires, visitors, inquiries


async def list_tenants(
    db: AsyncSession,
    *,
    q: str | None = None,
    plan_type: str | None = None,
    template_type: str | None = None,
    is_active: bool | None = None,
    sort: TenantSort = "created_desc",
    page: int = 1,
    limit: int = 20,
) -> tuple[list[dict], int]:
    """사업체 목록 — 각 항목은 Tenant 칸 + 만료일 · 30일 방문자 · 문의 수."""
    conditions: list[ColumnElement[bool]] = [Tenant.deleted_at.is_(None)]
    if q:
        like = f"%{q}%"
        conditions.append(Tenant.name.ilike(like) | Tenant.slug.ilike(like))
    if plan_type:
        conditions.append(Tenant.plan_type == plan_type)
    if template_type:
        conditions.append(Tenant.template_type == template_type)
    if is_active is not None:
        conditions.append(Tenant.is_active.is_(is_active))

    total = int(
        (
            await db.execute(
                select(func.count()).select_from(Tenant).where(*conditions)
            )
        ).scalar_one()
    )
    expires, visitors, inquiries = _list_columns()
    orders: dict[str, list[ColumnElement]] = {
        "created_desc": [Tenant.created_at.desc()],
        "created_asc": [Tenant.created_at.asc()],
        "name": [Tenant.name.asc()],
        # 만료일 없는(구독 없음) 사업체는 뒤로
        "expires_asc": [expires.asc().nulls_last()],
        "visitors_desc": [visitors.desc()],
        "inquiries_desc": [inquiries.desc()],
    }
    rows = await db.execute(
        select(Tenant, expires, visitors, inquiries)
        .where(*conditions)
        .order_by(*orders[sort], Tenant.created_at.desc(), Tenant.id)
        .offset((page - 1) * limit)
        .limit(limit)
    )
    return [
        {
            "tenant": tenant,
            "expires_at": expires_at,
            "visitors_30d": int(visitor_count or 0),
            "inquiries_30d": int(inquiry_count or 0),
        }
        for tenant, expires_at, visitor_count, inquiry_count in rows.all()
    ], total


async def create_tenant(
    db: AsyncSession,
    *,
    name: str,
    slug: str,
    template_type: str,
    plan_type: str,
    admin_email: str,
    admin_password: str,
    template_code: str | None = None,
) -> Tenant:
    existing = await db.execute(select(Tenant).where(Tenant.slug == slug))
    if existing.scalar_one_or_none():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="이미 사용 중인 slug입니다.",
        )

    tenant = Tenant(
        id=uuid.uuid4(),
        name=name,
        slug=slug,
        template_type=template_type,
        plan_type=plan_type,
        is_active=True,
    )
    db.add(tenant)
    await db.flush()

    db.add(
        User(
            id=uuid.uuid4(),
            tenant_id=tenant.id,
            email=admin_email,
            password_hash=hash_password(admin_password),
            role="TENANT_ADMIN",
            is_active=True,
        )
    )
    start_template: Template | None = None
    if template_code:
        start_template = (
            await db.execute(
                select(Template).where(
                    Template.code == template_code, Template.is_active.is_(True)
                )
            )
        ).scalar_one_or_none()
        if start_template is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="시작 템플릿을 찾을 수 없습니다.",
            )

    if start_template is not None:
        # 템플릿 샘플 콘텐츠로 완성된 홈페이지에서 시작 (기획서 11.8)
        from app.services.template import copy_sample_sections

        db.add(
            TenantTemplateOverride(
                tenant_id=tenant.id,
                template_id=start_template.id,
                css_overrides={},
            )
        )
        await copy_sample_sections(db, tenant.id, start_template)
        from app.services import code_layout, sample_brand

        # 예시 문장의 가상 상호 → 이 사업체 이름 (T-372)
        await sample_brand.rebrand_samples(
            db, tenant.id, code_layout.owner_code(start_template)
        )
    else:
        # 시작 템플릿이 없어도 홈이 비지 않게 — 시작 문구(샘플 표시) (T-055-A)
        from app.services.section_manage import add_starter_section

        for order, (section_type, label) in enumerate(DEFAULT_SECTIONS):
            await add_starter_section(db, tenant.id, section_type, label, order)

    # 기본 기능 켜기 (T-115) — default_enabled · 요금제 · 업종별 회원 기능
    from app.services import feature as feature_service

    await feature_service.apply_defaults(db, tenant)

    await db.commit()
    await db.refresh(tenant)
    # 새 사업체 기본 섹션을 바로 발행 — 처음부터 홈페이지가 비지 않게 (T-275)
    from app.services import page_version

    await page_version.publish_isolated(tenant.id, memo="새 사업체 — 자동 발행")

    # 무료 체험 구독 자동 생성 (T-099) — 카드 없이 14일 전 기능 사용
    from app.services import payment as payment_service

    await payment_service.start_trial(db, tenant.id, plan_type)

    # 환영 메일 발송 (T-098) — 브로커 미가용 시에도 생성 흐름을 막지 않는다.
    _enqueue_email(
        to=admin_email,
        subject=f"[CMS] {name}님, 환영합니다 🎉",
        template="welcome",
        variables={
            "tenant_name": name,
            "admin_url": settings.admin_base_url,
            "admin_email": admin_email,
            "temp_password": admin_password,
            "plan_type": plan_type,
        },
    )
    return tenant


def _enqueue_email(*, to: str, subject: str, template: str, variables: dict) -> None:
    try:
        from app.workers.email import send_email_async

        send_email_async.delay(to, subject, template, variables)
    except Exception:
        pass


async def update_tenant(
    db: AsyncSession,
    tenant_id: uuid.UUID,
    *,
    name: str | None,
    template_type: str | None,
    custom_domain: str | None,
    is_active: bool | None,
) -> tuple[Tenant, dict, dict]:
    """(tenant, before, after) 반환 — audit 기록용."""
    tenant = await _get_tenant(db, tenant_id)
    before = {
        "name": tenant.name,
        "template_type": tenant.template_type,
        "custom_domain": tenant.custom_domain,
        "is_active": tenant.is_active,
    }
    if name is not None:
        tenant.name = name
    if template_type is not None:
        tenant.template_type = template_type
    if custom_domain is not None:
        tenant.custom_domain = custom_domain
    if is_active is not None:
        tenant.is_active = is_active
    await db.commit()
    await db.refresh(tenant)
    after = {
        "name": tenant.name,
        "template_type": tenant.template_type,
        "custom_domain": tenant.custom_domain,
        "is_active": tenant.is_active,
    }
    return tenant, before, after


async def change_plan(
    db: AsyncSession,
    tenant_id: uuid.UUID,
    plan_type: str,
    plan_expires_at: datetime | None,
) -> tuple[Tenant, dict, dict]:
    tenant = await _get_tenant(db, tenant_id)
    before = {"plan_type": tenant.plan_type}
    tenant.plan_type = plan_type
    tenant.plan_expires_at = plan_expires_at
    await db.commit()
    await db.refresh(tenant)
    from app.services import feature as feature_service

    await feature_service.invalidate_cache(tenant_id)  # 요금제로 기본값이 달라진다
    return tenant, before, {"plan_type": plan_type}


async def soft_delete_tenant(db: AsyncSession, tenant_id: uuid.UUID) -> Tenant:
    tenant = await _get_tenant(db, tenant_id)
    tenant.deleted_at = datetime.now()
    tenant.is_active = False
    await db.commit()
    await db.refresh(tenant)
    return tenant


async def reset_admin_password(
    db: AsyncSession, tenant_id: uuid.UUID
) -> tuple[str, str]:
    """(admin_email, temporary_password) 반환."""
    await _get_tenant(db, tenant_id)
    admin = await _primary_admin(db, tenant_id)
    if not admin:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="테넌트 관리자 계정이 없습니다.",
        )
    temp_password = secrets.token_urlsafe(9)
    admin.password_hash = hash_password(temp_password)
    await db.commit()
    return admin.email, temp_password


async def list_viewers(db: AsyncSession, tenant_id: uuid.UUID) -> list[User]:
    await _get_tenant(db, tenant_id)
    result = await db.execute(
        select(User)
        .where(
            User.tenant_id == tenant_id,
            User.role == TENANT_VIEWER_ROLE,
            User.deleted_at.is_(None),
        )
        .order_by(User.created_at)
    )
    return list(result.scalars().all())


async def create_viewer(
    db: AsyncSession, tenant_id: uuid.UUID, email: str
) -> tuple[User, str]:
    """보기 전용 계정 추가 (T-130) — (계정, 임시 비밀번호). 지운 계정이면 되살린다."""
    await _get_tenant(db, tenant_id)
    existing = (
        await db.execute(
            select(User).where(User.tenant_id == tenant_id, User.email == email)
        )
    ).scalar_one_or_none()
    if existing and existing.deleted_at is None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="이 사업체에 이미 있는 이메일입니다.",
        )
    temp_password = secrets.token_urlsafe(9)
    if existing:
        # 지운 관리자 계정이어도 권한은 보기 전용으로만 되살린다
        existing.role = TENANT_VIEWER_ROLE
        existing.deleted_at = None
        existing.is_active = True
        existing.password_hash = hash_password(temp_password)
        viewer = existing
    else:
        viewer = User(
            id=uuid.uuid4(),
            tenant_id=tenant_id,
            email=email,
            password_hash=hash_password(temp_password),
            role=TENANT_VIEWER_ROLE,
            is_active=True,
        )
        db.add(viewer)
    await db.commit()
    await db.refresh(viewer)
    return viewer, temp_password


async def remove_viewer(
    db: AsyncSession, tenant_id: uuid.UUID, user_id: uuid.UUID
) -> None:
    """보기 전용 계정만 소프트 삭제 — 관리자 계정은 이 경로로 지울 수 없다."""
    viewer = (
        await db.execute(
            select(User).where(
                User.id == user_id,
                User.tenant_id == tenant_id,
                User.role == TENANT_VIEWER_ROLE,
                User.deleted_at.is_(None),
            )
        )
    ).scalar_one_or_none()
    if not viewer:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="NOT_FOUND")
    viewer.deleted_at = datetime.now(UTC)
    viewer.is_active = False
    await db.commit()


async def get_stats(db: AsyncSession, tenant_id: uuid.UUID) -> dict:
    await _get_tenant(db, tenant_id)

    pv, uv = (
        await db.execute(
            select(
                func.coalesce(func.sum(SiteAnalytics.page_views), 0),
                func.coalesce(func.sum(SiteAnalytics.unique_visitors), 0),
            ).where(SiteAnalytics.tenant_id == tenant_id)
        )
    ).one()

    inquiries = int(
        (
            await db.execute(
                select(func.count())
                .select_from(Inquiry)
                .where(Inquiry.tenant_id == tenant_id, Inquiry.deleted_at.is_(None))
            )
        ).scalar_one()
    )
    ai_usage = int(
        (
            await db.execute(
                select(func.count())
                .select_from(AiUsageLog)
                .where(AiUsageLog.tenant_id == tenant_id)
            )
        ).scalar_one()
    )
    storage = int(
        (
            await db.execute(
                select(func.coalesce(func.sum(UploadedFile.file_size), 0)).where(
                    UploadedFile.tenant_id == tenant_id
                )
            )
        ).scalar_one()
    )

    return {
        "page_views": int(pv),
        "unique_visitors": int(uv),
        "inquiries": inquiries,
        "ai_usage": ai_usage,
        "storage_bytes": storage,
    }


async def create_impersonate_token(
    db: AsyncSession, tenant_id: uuid.UUID
) -> tuple[str, str, int]:
    """(token, redirect_url, expires_in_seconds) 반환."""
    tenant = await _get_tenant(db, tenant_id)
    admin = await _primary_admin(db, tenant_id)
    if not admin:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="테넌트 관리자 계정이 없습니다.",
        )
    jti = str(uuid.uuid4())
    token = create_access_token(
        user_id=admin.id,
        tenant_id=tenant_id,
        role="TENANT_ADMIN",
        expires_minutes=IMPERSONATE_EXPIRE_MINUTES,
        extra_claims={"impersonated": True, "jti": jti},
    )
    # 대리 접속 토큰을 Redis에 30분 TTL로 등록 (만료 후 자동 무효화 / 추적)
    await _register_impersonate_token(jti, tenant_id)

    base = settings.admin_base_url.rstrip("/")
    redirect_url = f"{base}/login?impersonate={token}&tenant={tenant.slug}"
    return token, redirect_url, IMPERSONATE_EXPIRE_MINUTES * 60


async def _register_impersonate_token(jti: str, tenant_id: uuid.UUID) -> None:
    try:
        from app.core.redis import get_redis

        redis = await get_redis()
        await redis.setex(
            f"impersonate:{jti}", IMPERSONATE_EXPIRE_MINUTES * 60, str(tenant_id)
        )
    except Exception:
        # Redis 미가용은 대리 접속 자체(JWT exp 기반)를 막지 않는다.
        pass


async def list_audit_logs(
    db: AsyncSession,
    tenant_id: uuid.UUID,
    *,
    page: int = 1,
    limit: int = 20,
) -> tuple[list[AuditLog], int]:
    """해당 테넌트의 감사 로그 — 운영사 조치(대상) + 사업체 안의 기록. 최신순."""
    await _get_tenant(db, tenant_id)
    about_tenant = or_(
        AuditLog.target_id == str(tenant_id), AuditLog.tenant_id == tenant_id
    )
    total = int(
        (
            await db.execute(
                select(func.count()).select_from(AuditLog).where(about_tenant)
            )
        ).scalar_one()
    )
    rows = await db.execute(
        select(AuditLog)
        .where(about_tenant)
        .order_by(AuditLog.created_at.desc())
        .offset((page - 1) * limit)
        .limit(limit)
    )
    return list(rows.scalars().all()), total


async def list_all_audit_logs(
    db: AsyncSession,
    *,
    action: str | None = None,
    page: int = 1,
    limit: int = 50,
) -> tuple[list[AuditLog], int]:
    """전체 감사 로그 (액션 필터 옵션). 최신순. T-094 슈퍼 어드민 감사 조회."""
    conditions = []
    if action:
        conditions.append(AuditLog.action == action)

    total = int(
        (
            await db.execute(
                select(func.count()).select_from(AuditLog).where(*conditions)
            )
        ).scalar_one()
    )
    rows = await db.execute(
        select(AuditLog)
        .where(*conditions)
        .order_by(AuditLog.created_at.desc())
        .offset((page - 1) * limit)
        .limit(limit)
    )
    return list(rows.scalars().all()), total
