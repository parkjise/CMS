import os

# Override DATABASE_URL BEFORE any app module imports
# - 앱(요청 처리)은 일반 권한 계정 cms_app 으로 → RLS 가 실제로 적용된 상태에서 테스트
# - 테스트 데이터 준비 · 정리(_TestSession)는 소유자 계정 cms_user 로
os.environ["DATABASE_URL"] = (
    "postgresql+asyncpg://cms_app:cms_app_password@localhost:5432/cms_test_db"
)
os.environ["MIGRATION_DATABASE_URL"] = (
    "postgresql+asyncpg://cms_user:cms_password@localhost:5432/cms_test_db"
)
# 테스트가 만든 Celery 태스크가 실제 Redis 로 가서 개발용 워커가 실행하지 않게
# 메모리 브로커로 보낸다 — 아무도 꺼내 가지 않는다 (T-178)
os.environ["CELERY_BROKER_URL"] = "memory://"
os.environ["CELERY_RESULT_BACKEND"] = "cache+memory://"

import asyncio
import importlib.util
import uuid
from pathlib import Path

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.pool import NullPool

from app.core.security import hash_password
from app.main import app

TEST_APP_URL = os.environ["DATABASE_URL"]
TEST_OWNER_URL = os.environ["MIGRATION_DATABASE_URL"]


def _ensure_test_app_role() -> None:
    """테스트 DB 에 앱 계정을 만든다 (scripts/init_db_roles.py — 재실행 안전)."""
    path = Path(__file__).resolve().parent.parent / "scripts" / "init_db_roles.py"
    spec = importlib.util.spec_from_file_location("_init_db_roles", path)
    assert spec and spec.loader
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    asyncio.run(module.ensure_app_role(TEST_OWNER_URL, TEST_APP_URL))


_ensure_test_app_role()


TEST_DATABASE_URL = TEST_APP_URL

# 픽스처용 소유자 계정 세션 (슈퍼유저 — 데이터 준비 · 정리 · 검증 조회)
_test_engine = create_async_engine(TEST_OWNER_URL, echo=False)
_TestSession = async_sessionmaker(
    _test_engine, class_=AsyncSession, expire_on_commit=False
)

# Replace the app's connection pool with NullPool so each request gets a
# fresh connection with no stale RLS settings from previous requests.
from app.core import deps as _deps  # noqa: E402
from app.db import session as _db_session  # noqa: E402

_app_engine = create_async_engine(TEST_DATABASE_URL, poolclass=NullPool)
_db_session.install_rls_reset(_app_engine)
_nullpool_session = async_sessionmaker(
    bind=_app_engine,
    class_=AsyncSession,
    expire_on_commit=False,
    autoflush=False,
)
_db_session.engine = _app_engine
_db_session.AsyncSessionLocal = _nullpool_session
# deps.py imports AsyncSessionLocal directly (not through the module), so patch it too
_deps.AsyncSessionLocal = _nullpool_session

# Disable rate limiting during tests — all requests share 127.0.0.1 so the per-IP
# limit would be exhausted after 3 inquiry submissions across the entire test suite.
from app.api.public.member_auth import limiter as _member_limiter  # noqa: E402
from app.api.super.endpoints.auth import limiter as _super_limiter  # noqa: E402
from app.api.v1.endpoints.auth import limiter as _auth_limiter  # noqa: E402
from app.api.v1.endpoints.billing import _limiter as _billing_limiter  # noqa: E402
from app.api.v1.endpoints.inquiries import _limiter as _inquiry_limiter  # noqa: E402
from app.api.v1.endpoints.public import limiter as _page_limiter  # noqa: E402
from app.api.v1.endpoints.search_console import (  # noqa: E402
    _limiter as _search_console_limiter,
)

_inquiry_limiter.enabled = False
_auth_limiter.enabled = False
_super_limiter.enabled = False
_billing_limiter.enabled = False
_search_console_limiter.enabled = False
_member_limiter.enabled = False
_page_limiter.enabled = False


async def _bypass_session() -> AsyncSession:
    """RLS 우회 세션 생성 헬퍼"""
    session = _TestSession()
    await session.execute(text("SELECT set_config('app.is_super_admin', 'true', true)"))
    return session


@pytest.fixture
async def client():
    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="http://test",
    ) as ac:
        yield ac


@pytest.fixture
async def test_tenant():
    slug = f"test-{uuid.uuid4().hex[:8]}"
    tenant_id = uuid.uuid4()

    async with _TestSession() as session:
        await session.execute(
            text("SELECT set_config('app.is_super_admin', 'true', true)")
        )  # noqa: E501
        await session.execute(
            text(
                "INSERT INTO tenants (id, name, slug, plan_type, is_active, created_at, updated_at) "  # noqa: E501
                "VALUES (:id, :name, :slug, 'FREE', true, now(), now())"
            ),
            {"id": str(tenant_id), "name": f"Test Tenant {slug}", "slug": slug},
        )
        await session.commit()

    yield {"id": str(tenant_id), "slug": slug}

    async with _TestSession() as session:
        await session.execute(
            text("SELECT set_config('app.is_super_admin', 'true', true)")
        )  # noqa: E501
        # FK 순서 준수: section_settings → sections → users → tenants
        # (sections.tenant_id → tenants.id FK, 마이그레이션 0016)
        await session.execute(
            text("DELETE FROM section_settings WHERE tenant_id = :tid"),
            {"tid": str(tenant_id)},
        )
        await session.execute(
            text("DELETE FROM sections WHERE tenant_id = :tid"),
            {"tid": str(tenant_id)},
        )
        await session.execute(
            text("DELETE FROM users WHERE tenant_id = :tid"),
            {"tid": str(tenant_id)},
        )
        await session.execute(
            text("DELETE FROM tenants WHERE id = :tid"),
            {"tid": str(tenant_id)},
        )
        await session.commit()


@pytest.fixture
async def test_user(test_tenant: dict):
    user_id = uuid.uuid4()
    email = f"admin@{test_tenant['slug']}.com"
    password = "password123"

    async with _TestSession() as session:
        await session.execute(
            text("SELECT set_config('app.is_super_admin', 'true', true)")
        )  # noqa: E501
        await session.execute(
            text(
                "INSERT INTO users "
                "(id, tenant_id, email, password_hash, role, is_active, created_at, updated_at) "  # noqa: E501
                "VALUES (:id, :tenant_id, :email, :pw_hash, 'TENANT_ADMIN', true, now(), now())"  # noqa: E501
            ),
            {
                "id": str(user_id),
                "tenant_id": test_tenant["id"],
                "email": email,
                "pw_hash": hash_password(password),
            },
        )
        await session.commit()

    return {
        "id": str(user_id),
        "email": email,
        "password": password,
        "tenant_slug": test_tenant["slug"],
        "tenant_id": test_tenant["id"],
    }


@pytest.fixture
async def auth_headers(test_user: dict) -> dict:
    """JWT를 직접 생성하여 Bearer 헤더 반환 (rate limit 우회)"""
    from app.core.security import create_access_token

    token = create_access_token(
        user_id=uuid.UUID(test_user["id"]),
        tenant_id=uuid.UUID(test_user["tenant_id"]),
        role="TENANT_ADMIN",
    )
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture
async def test_section(test_tenant: dict) -> dict:
    section_id = uuid.uuid4()

    async with _TestSession() as session:
        await session.execute(
            text("SELECT set_config('app.is_super_admin', 'true', true)")
        )  # noqa: E501
        await session.execute(
            text(
                "INSERT INTO sections (id, tenant_id, section_type, label, display_order, is_active, created_at, updated_at) "  # noqa: E501
                "VALUES (:id, :tenant_id, 'HERO_BANNER', '메인 배너', 0, true, now(), now())"  # noqa: E501
            ),
            {"id": str(section_id), "tenant_id": test_tenant["id"]},
        )
        await session.commit()

    yield {"id": str(section_id), "tenant_id": test_tenant["id"]}

    async with _TestSession() as session:
        await session.execute(
            text("SELECT set_config('app.is_super_admin', 'true', true)")
        )  # noqa: E501
        await session.execute(
            text("DELETE FROM section_settings WHERE section_id = :sid"),
            {"sid": str(section_id)},
        )
        await session.execute(
            text("DELETE FROM sections WHERE id = :sid"),
            {"sid": str(section_id)},
        )
        await session.commit()


@pytest.fixture
async def test_analytics(test_tenant: dict) -> dict:
    """오늘 날짜 분석 데이터 삽입"""
    analytics_id = uuid.uuid4()

    async with _TestSession() as session:
        await session.execute(
            text("SELECT set_config('app.is_super_admin', 'true', true)")
        )  # noqa: E501
        await session.execute(
            text(
                "INSERT INTO site_analytics (id, tenant_id, date, page_views, unique_visitors, created_at, updated_at) "  # noqa: E501
                "VALUES (:id, :tenant_id, (now() AT TIME ZONE 'Asia/Seoul')::date, 42, 17, now(), now()) "  # noqa: E501 — 대시보드는 한국 날짜로 센다
                "ON CONFLICT (tenant_id, date) DO UPDATE SET page_views = 42, unique_visitors = 17"  # noqa: E501
            ),
            {"id": str(analytics_id), "tenant_id": test_tenant["id"]},
        )
        await session.commit()

    yield {"id": str(analytics_id), "tenant_id": test_tenant["id"]}

    async with _TestSession() as session:
        await session.execute(
            text("SELECT set_config('app.is_super_admin', 'true', true)")
        )  # noqa: E501
        await session.execute(
            text("DELETE FROM site_analytics WHERE tenant_id = :tid"),
            {"tid": test_tenant["id"]},
        )
        await session.commit()


@pytest.fixture
async def test_inquiry(test_tenant: dict) -> dict:
    inquiry_id = uuid.uuid4()

    async with _TestSession() as session:
        await session.execute(
            text("SELECT set_config('app.is_super_admin', 'true', true)")
        )  # noqa: E501
        await session.execute(
            text(
                "INSERT INTO inquiries "
                "(id, tenant_id, inquiry_type, name, phone, email, message, status, is_read, created_at, updated_at) "  # noqa: E501
                "VALUES (:id, :tenant_id, 'GENERAL', '테스트문의자', '010-1234-5678', NULL, "  # noqa: E501
                "'테스트 문의 내용입니다. 확인 부탁드립니다.', 'PENDING', false, now(), now())"  # noqa: E501
            ),
            {"id": str(inquiry_id), "tenant_id": test_tenant["id"]},
        )
        await session.commit()

    yield {"id": str(inquiry_id), "tenant_id": test_tenant["id"]}

    async with _TestSession() as session:
        await session.execute(
            text("SELECT set_config('app.is_super_admin', 'true', true)")
        )  # noqa: E501
        await session.execute(
            text("DELETE FROM inquiries WHERE id = :iid"),
            {"iid": str(inquiry_id)},
        )
        await session.commit()


async def verify_alert_phone(client, headers: dict, phone: str) -> str:
    """알림 받을 번호 문자 인증 (T-204) — 설정 저장에 보낼 phone_verification_id."""
    sent = await client.post(
        "/api/v1/notification-settings/phone/send-code",
        json={"phone": phone},
        headers=headers,
    )
    assert sent.status_code == 200, sent.text
    data = sent.json()["data"]
    verified = await client.post(
        "/api/v1/notification-settings/phone/verify",
        json={"verification_id": data["verification_id"], "code": data["debug_code"]},
        headers=headers,
    )
    assert verified.status_code == 200, verified.text
    return data["verification_id"]


async def publish_all(tenant_id) -> list[str]:
    """그 사업체의 모든 페이지 초안을 발행 (T-275) — 저장 뒤 공개 API 를 볼 때.

    섹션 저장은 초안만 바꾸고 공개 화면은 발행본만 그린다.
    """
    import uuid as _uuid

    from app.services import page_version

    return await page_version.publish_isolated(
        tenant_id if isinstance(tenant_id, _uuid.UUID) else _uuid.UUID(str(tenant_id))
    )
