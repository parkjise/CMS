"""
초기 데이터 삽입 스크립트.
alembic upgrade head 후 한 번 실행: poetry run python scripts/seed.py
"""

import asyncio
import sys
import uuid
from datetime import datetime, timedelta
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent.parent))

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.security import hash_password
from app.db.session import create_owner_sessionmaker, set_super_admin_context
from app.models.billing import Subscription
from app.models.feature import Feature, TenantFeature
from app.models.site_member import MemberReservation, SiteMember
from app.data.template_samples import load_sample
from app.models.section import Section, SectionSetting
from app.models.template import Template
from app.models.tenant import Tenant
from app.models.user import User
from app.services.payment import PLAN_MONTHLY_PRICE

# 기본 템플릿 6종 (T-056). css_variables / min_plan / template_type(추천 업종) 값은
# 클라이언트 정의(apps/client/lib/templates/*.ts)와 반드시 일치시킨다.
# fmt: off
TEMPLATES = [
    {
        "template_type": "STARTUP",
        "name": "모던 미니멀",
        "description": "다크 계열과 풀스크린 히어로로 강렬한 첫인상을 주는 미니멀 템플릿",
        "thumbnail_url": "/templates/modern-minimal.svg",
        "css_variables": {
            "primary": "#6366f1",
            "primary_hover": "#4f46e5",
            "on_primary": "#ffffff",
            "secondary": "#1e293b",
            "accent": "#818cf8",
            "background": "#0f172a",
            "surface": "#1e293b",
            "text_primary": "#f1f5f9",
            "text_secondary": "#94a3b8",
            "border": "#334155",
            "font_heading": "Pretendard",
            "font_body": "Pretendard",
            "border_radius": "4px",
        },
        "section_layouts": ["HERO_BANNER", "INTRO", "SERVICES", "PORTFOLIO", "CONTACT"],
        "min_plan": "BASIC",
    },
    {
        "template_type": "HOSPITAL",
        "name": "웜 트러스트",
        "description": "따뜻한 색감과 분할 레이아웃으로 신뢰감을 전하는 템플릿",
        "thumbnail_url": "/templates/warm-trust.svg",
        "css_variables": {
            "primary": "#d97706",
            "primary_hover": "#b45309",
            "on_primary": "#ffffff",
            "secondary": "#fde68a",
            "accent": "#ea580c",
            "background": "#fffaf3",
            "surface": "#ffffff",
            "text_primary": "#1c1917",
            "text_secondary": "#78716c",
            "border": "#e7e5e4",
            "font_heading": "Noto Sans KR",
            "font_body": "Noto Sans KR",
            "border_radius": "10px",
        },
        "section_layouts": ["HERO_BANNER", "INTRO", "SERVICES", "TEAM", "FAQ", "CONTACT"],
        "min_plan": "BASIC",
    },
    {
        "template_type": "PENSION",
        "name": "네이처 프레시",
        "description": "싱그러운 그린 컬러와 매거진형 구성으로 자연스러움을 강조하는 템플릿",
        "thumbnail_url": "/templates/nature-fresh.svg",
        "css_variables": {
            "primary": "#16a34a",
            "primary_hover": "#15803d",
            "on_primary": "#ffffff",
            "secondary": "#dcfce7",
            "accent": "#65a30d",
            "background": "#f7fdf9",
            "surface": "#ffffff",
            "text_primary": "#14342b",
            "text_secondary": "#4b5d54",
            "border": "#d7e8de",
            "font_heading": "Noto Serif KR",
            "font_body": "Noto Sans KR",
            "border_radius": "6px",
        },
        "section_layouts": ["HERO_BANNER", "INTRO", "GALLERY", "RESERVATION", "FAQ", "MAP"],
        "min_plan": "BASIC",
    },
    {
        "template_type": "GENERAL",
        "name": "프로페셔널",
        "description": "네이비와 골드의 격조 있는 배색과 사이드바 구성의 전문가형 템플릿",
        "thumbnail_url": "/templates/professional.svg",
        "css_variables": {
            "primary": "#1e3a5f",
            "primary_hover": "#152b47",
            "on_primary": "#ffffff",
            "secondary": "#eef2f7",
            "accent": "#c9a227",
            "background": "#f8fafc",
            "surface": "#ffffff",
            "text_primary": "#0f172a",
            "text_secondary": "#475569",
            "border": "#e2e8f0",
            "font_heading": "Pretendard",
            "font_body": "Pretendard",
            "border_radius": "2px",
        },
        "section_layouts": ["HERO_BANNER", "INTRO", "SERVICES", "TEAM", "CONTACT", "MAP"],
        "min_plan": "STANDARD",
    },
    {
        "template_type": "STARTUP",
        "name": "바이브런트 유스",
        "description": "선명한 원색과 비대칭 그리드로 젊고 활기찬 분위기를 내는 템플릿",
        "thumbnail_url": "/templates/vibrant-youth.svg",
        "css_variables": {
            "primary": "#ec4899",
            "primary_hover": "#db2777",
            "on_primary": "#ffffff",
            "secondary": "#8b5cf6",
            "accent": "#f59e0b",
            "background": "#fffdf7",
            "surface": "#ffffff",
            "text_primary": "#18181b",
            "text_secondary": "#52525b",
            "border": "#ececf1",
            "font_heading": "Pretendard",
            "font_body": "Pretendard",
            "border_radius": "16px",
        },
        "section_layouts": ["HERO_BANNER", "INTRO", "SERVICES", "PORTFOLIO", "TEAM", "CONTACT"],
        "min_plan": "STANDARD",
    },
    {
        "template_type": "GENERAL",
        "name": "클린 샵",
        "description": "화이트 배경과 상품 중심 구성으로 제품을 돋보이게 하는 템플릿",
        "thumbnail_url": "/templates/clean-shop.svg",
        "css_variables": {
            "primary": "#111827",
            "primary_hover": "#000000",
            "on_primary": "#ffffff",
            "secondary": "#f3f4f6",
            "accent": "#2563eb",
            "background": "#ffffff",
            "surface": "#f9fafb",
            "text_primary": "#111827",
            "text_secondary": "#6b7280",
            "border": "#e5e7eb",
            "font_heading": "Pretendard",
            "font_body": "Pretendard",
            "border_radius": "8px",
        },
        "section_layouts": ["HERO_BANNER", "INTRO", "SERVICES", "GALLERY", "CONTACT"],
        "min_plan": "BASIC",
    },
]
# fmt: on

# 코드형 템플릿 (기획서 11.7, T-117).
# code 는 클라이언트 templates/registry 의 manifest.id 와 같아야 하고,
# css_variables 는 manifest.css_variables 와 일치시킨다.
# sample_content 는 app/data/templates/{code}.json (클라이언트 sample-content.json 복사본).
# fmt: off
CODE_TEMPLATES = [
    {
        "code": "TPL_DYNA",
        "renderer": "code",
        "styling": "scss",
        "version": "1.0.0",
        "template_type": "GENERAL",
        "name": "다이나",
        "description": "큰 비주얼 슬라이드와 숫자 카드로 회사를 소개하는 범용 템플릿",
        "thumbnail_url": "/templates/dyna/1.0.0/head_slide1.jpg",
        "css_variables": {
            "primary": "#0064ff",
            "primary_hover": "#0052cc",
            "on_primary": "#ffffff",
            "secondary": "#f0f5fa",
            "accent": "#0064ff",
            "background": "#ffffff",
            "surface": "#f8fafc",
            "text_primary": "#0f172a",
            "text_secondary": "#475569",
            "border": "#e2e8f0",
            "font_heading": (
                "'Archivo', 'Pretendard Variable', 'Pretendard', system-ui, sans-serif"
            ),
            "font_body": (
                "'Archivo', 'Pretendard Variable', 'Pretendard', system-ui, sans-serif"
            ),
            "border_radius_base": "8px",
            "border_radius_card": "14px",
        },
        "section_layouts": [
            "HERO_SLIDER", "INTRO", "STATS", "SERVICES", "VIDEO_PLAYLIST",
            "NOTICE_LATEST",
        ],
        "min_plan": "BASIC",
        "sample_content": load_sample("TPL_DYNA"),
    },
    # 레스토랑 (Phase 26, T-303) — 음식점 업종, 목업 oliva
    {
        "code": "TPL_OLIVA",
        "renderer": "code",
        "styling": "scss",
        "version": "1.0.0",
        "template_type": "RESTAURANT",
        "name": "올리바",
        "description": "아치형 사진과 크림 · 올리브 색의 이탈리안 레스토랑 템플릿",
        "thumbnail_url": "/templates/oliva/1.0.0/dining-room.webp",
        "css_variables": {
            "primary": "#303c2b",
            "primary_hover": "#242d20",
            "on_primary": "#fffcf3",
            "secondary": "#ebe5d7",
            "accent": "#747767",
            "background": "#f5f1e7",
            "surface": "#ebe5d7",
            "text_primary": "#303c2b",
            "text_secondary": "#747767",
            "border": "#cdcdbd",
            "font_heading": "'Cormorant Garamond', 'Noto Serif KR', Georgia, serif",
            "font_body": (
                "'Noto Sans KR', -apple-system, BlinkMacSystemFont,"
                " 'Segoe UI', Roboto, sans-serif"
            ),
            "border_radius_base": "0px",
            "border_radius_card": "0px",
        },
        "section_layouts": [
            "HERO_SLIDER", "CONTENT_BLOCK", "INTRO", "CONTENT_BLOCK",
            "CONTENT_BLOCK", "CONTENT_BLOCK", "CONTENT_BLOCK", "CONTENT_BLOCK",
            "CONTENT_BLOCK", "RESERVATION", "MAP",
        ],
        "min_plan": "BASIC",
        "sample_content": load_sample("TPL_OLIVA"),
    },
    # 병원 (Phase 31, T-318a) — 병원 업종, 목업 luma (가상 브랜드 ALBA DENTAL)
    {
        "code": "TPL_LUMA",
        "renderer": "code",
        "styling": "scss",
        "version": "1.0.0",
        "template_type": "HOSPITAL",
        "name": "루마",
        "description": (
            "큰 인물 사진과 인디고 색, 의료진 · 공간 소개가 있는 병원 템플릿"
        ),
        "thumbnail_url": "/templates/luma/1.0.0/hero.webp",
        "css_variables": {
            "primary": "#493c75",
            "primary_hover": "#1f1a33",
            "on_primary": "#ffffff",
            "secondary": "#f4f2f8",
            "accent": "#493c75",
            "background": "#ffffff",
            "surface": "#f8f9fa",
            "text_primary": "#1c1c1c",
            "text_secondary": "#71717a",
            "border": "#e5e7eb",
            "font_heading": (
                "'Pretendard Variable', Pretendard, -apple-system,"
                " BlinkMacSystemFont, system-ui, sans-serif"
            ),
            "font_body": (
                "'Pretendard Variable', Pretendard, -apple-system,"
                " BlinkMacSystemFont, system-ui, sans-serif"
            ),
            "border_radius_base": "999px",
            "border_radius_card": "20px",
        },
        "section_layouts": [
            "HERO_SLIDER", "CONTENT_BLOCK", "INTRO", "CONTENT_BLOCK",
            "CONTENT_BLOCK", "CONTENT_BLOCK", "CONTENT_BLOCK", "MAP",
            "CONTENT_BLOCK", "RESERVATION",
        ],
        "min_plan": "BASIC",
        "sample_content": load_sample("TPL_LUMA"),
    },
]
# fmt: on


# 초기 기능 세트 (T-086). key는 UPPER_SNAKE_CASE, 클라이언트 featureStore와 일치.
# fmt: off
FEATURES = [
    {"key": "SECTION_EDITOR", "name": "섹션 편집기", "category": "CONTENT",
     "menu_path": "/admin/content", "menu_icon": "layout", "menu_label": "콘텐츠 관리",
     "menu_position": 10, "default_enabled": True},
    {"key": "DRAG_SECTION_ORDER", "name": "섹션 순서 변경", "category": "CONTENT",
     "menu_position": 11, "default_enabled": True},
    {"key": "GALLERY_SECTION", "name": "갤러리 섹션", "category": "CONTENT",
     "menu_path": "/admin/gallery", "menu_icon": "image", "menu_label": "갤러리",
     "menu_position": 12, "default_enabled": True},
    {"key": "BOARD_MANAGER", "name": "게시판 관리", "category": "CONTENT",
     "menu_path": "/admin/boards", "menu_icon": "clipboard-list",
     "menu_label": "게시판 관리", "menu_position": 14, "default_enabled": True},
    {"key": "KAKAO_NOTIFICATION", "name": "카카오 알림톡", "category": "NOTIFICATION",
     "menu_path": "/admin/notifications", "menu_icon": "bell",
     "menu_label": "알림 설정", "menu_position": 20, "default_enabled": True},
    {"key": "SEO_WIZARD", "name": "SEO 마법사", "category": "SEO",
     "menu_path": "/admin/seo", "menu_icon": "search", "menu_label": "SEO 설정",
     "menu_position": 30, "default_enabled": True},
    {"key": "TEMPLATE_SELECT", "name": "템플릿 선택", "category": "CONTENT",
     "menu_path": "/admin/templates", "menu_icon": "palette", "menu_label": "템플릿",
     "menu_position": 13, "default_enabled": True},
    {"key": "AI_COPY_SUGGEST", "name": "AI 문구 추천", "category": "AI",
     "menu_position": 40, "default_enabled": True},
    {"key": "AI_CHAT_EDIT", "name": "AI 채팅 편집", "category": "AI",
     "menu_position": 41, "default_enabled": True, "required_plan": "STANDARD",
     "is_beta": True},
    {"key": "AI_TEMPLATE_RECOMMEND", "name": "AI 템플릿 추천", "category": "AI",
     "menu_position": 43, "default_enabled": True, "required_plan": "STANDARD"},
    {"key": "AI_MONTHLY_REPORT", "name": "AI 월간 리포트", "category": "AI",
     "menu_path": "/admin/reports", "menu_icon": "chart-bar",
     "menu_label": "월간 리포트", "menu_position": 42,
     "default_enabled": True, "required_plan": "STANDARD"},
    # AI 보조 (관리자 화면 개선 · AI 보조 기획서 2.0) — 메뉴 없이 버튼만, 문구 추천 한도 공유
    {"key": "AI_SITE_ASSIST", "name": "AI 사이트 문구 보조", "category": "AI",
     "menu_position": 44, "default_enabled": False},
    {"key": "AI_BOARD_ASSIST", "name": "AI 게시판 보조", "category": "AI",
     "menu_position": 45, "default_enabled": False},
    # 페이지 직접 추가 (페이지 관리 기획서, T-237) — 처음엔 꺼 둔다
    {"key": "CUSTOM_PAGES", "name": "페이지 직접 추가", "category": "CONTENT",
     "menu_position": 15, "default_enabled": False},
    # 콘텐츠 관리 (콘텐츠 관리 기획서, T-253) — STANDARD 이상은 처음부터 켜짐 (T-366)
    {"key": "CONTENT_MANAGE", "name": "콘텐츠 관리", "category": "CONTENT",
     "menu_position": 16, "default_enabled": True, "required_plan": "STANDARD"},
    # 다국어 페이지 (T-284, CM-08) — 처음엔 꺼 둔다
    {"key": "SITE_LANGUAGES", "name": "다국어 페이지", "category": "CONTENT",
     "menu_position": 17, "default_enabled": False},
    {"key": "NAVER_ANALYTICS", "name": "네이버 애널리틱스", "category": "ANALYTICS",
     "menu_position": 50, "default_enabled": False, "is_active": False},
]
# fmt: on


async def seed_features(db: AsyncSession) -> None:
    """없는 기능만 key 기준으로 넣는다.

    마이그레이션 0024 가 회원 기능 3개를 먼저 넣으므로 '하나라도 있으면 건너뜀' 이면
    새 DB 에서 섹션 편집기 · SEO · 템플릿 등 기본 기능이 통째로 빠진다 (T-037-A 에서 발견).
    """
    existing = set((await db.execute(select(Feature.key))).scalars().all())
    missing = [f for f in FEATURES if f["key"] not in existing]
    if not missing:
        print("ℹ️  기능 데이터 이미 존재 — 건너뜀")
        return

    for f in missing:
        db.add(Feature(**f))
    await db.commit()
    print(f"✅ 기능 {len(missing)}개 삽입 완료")


async def enable_default_features_for_tenant(
    db: AsyncSession, tenant_id: uuid.UUID
) -> None:
    """default_enabled 기능을 특정 테넌트에 활성화 (테스트 편의)."""
    features = (
        (
            await db.execute(
                select(Feature).where(
                    Feature.default_enabled.is_(True), Feature.is_active.is_(True)
                )
            )
        )
        .scalars()
        .all()
    )
    for f in features:
        db.add(
            TenantFeature(
                tenant_id=tenant_id,
                feature_id=f.id,
                is_enabled=True,
                enabled_at=datetime.now(),
            )
        )
    await db.commit()


async def seed_templates(db: AsyncSession) -> None:
    existing = await db.execute(select(Template))
    if existing.scalars().first():
        print("ℹ️  템플릿 데이터 이미 존재 — 테마형 건너뜀")
    else:
        for t in TEMPLATES:
            db.add(Template(**t))
        await db.commit()
        print(f"✅ 템플릿 {len(TEMPLATES)}개 삽입 완료")
    await seed_code_templates(db)


async def seed_code_templates(db: AsyncSession) -> None:
    """코드형 템플릿을 code 기준으로 추가하거나 최신 정의로 동기화한다.

    기존 DB 에도 반영되도록 매번 실행한다. 샘플이 바뀌어도 이미 테넌트에 복사된
    콘텐츠는 바뀌지 않는다 (새로 적용하는 테넌트부터 반영 — 오픈 이슈 #28).
    """
    added = updated = 0
    for t in CODE_TEMPLATES:
        found = await db.execute(select(Template).where(Template.code == t["code"]))
        template = found.scalars().first()
        if template is None:
            db.add(Template(**t))
            added += 1
            continue
        for key, value in t.items():
            if getattr(template, key) != value:
                setattr(template, key, value)
                updated += 1
    await db.commit()
    print(f"✅ 코드형 템플릿 추가 {added}개 · 변경 필드 {updated}개")


async def seed_super_admin(db: AsyncSession) -> None:
    existing = await db.execute(select(User).where(User.role == "SUPER_ADMIN"))
    if existing.scalars().first():
        print("ℹ️  슈퍼 어드민 계정 이미 존재 — 건너뜀")
        return

    if not settings.super_admin_password:
        print("⚠️  SUPER_ADMIN_PASSWORD 환경변수 미설정 — 슈퍼 어드민 생성 건너뜀")
        return

    db.add(
        User(
            email=settings.super_admin_email,
            password_hash=hash_password(settings.super_admin_password),
            role="SUPER_ADMIN",
            tenant_id=None,
        )
    )
    await db.commit()
    print(f"✅ 슈퍼 어드민 계정 생성: {settings.super_admin_email}")


# E2E 용 테넌트 — (슬러그, 이름, 관리자 이메일), 비밀번호는 모두 password123
# other-tenant: tenant-isolation.spec 의 "다른 사업체" (T-078-A)
TEST_TENANTS: list[tuple[str, str, str]] = [
    ("test-tenant", "테스트 사업체", "admin@test-tenant.com"),
    ("other-tenant", "다른 사업체", "admin@other-tenant.com"),
]
TEST_TENANT_PASSWORD = "password123"


async def seed_test_tenant(
    db: AsyncSession,
    slug: str = "test-tenant",
    name: str = "테스트 사업체",
    email: str = "admin@test-tenant.com",
) -> None:
    existing = await db.execute(select(Tenant).where(Tenant.slug == slug))
    if existing.scalars().first():
        print(f"ℹ️  테스트 테넌트 {slug} 이미 존재 — 건너뜀")
        return

    tenant = Tenant(
        slug=slug,
        name=name,
        template_type="GENERAL",
        plan_type="STANDARD",
        is_active=True,
    )
    db.add(tenant)
    await db.flush()  # tenant.id 획득

    db.add(
        User(
            tenant_id=tenant.id,
            email=email,
            password_hash=hash_password(TEST_TENANT_PASSWORD),
            role="TENANT_ADMIN",
        )
    )
    await db.commit()
    await enable_default_features_for_tenant(db, tenant.id)
    await seed_test_subscription(db, tenant.id)
    print(f"✅ 테스트 테넌트 생성: {slug} ({email} / {TEST_TENANT_PASSWORD})")


# test-tenant E2E 용 섹션 — 없으면 만들고 있으면 그대로 (값도 건드리지 않음)
# - CONTACT: inquiry.spec 문의 접수 (T-051-A)
# - HERO_BANNER · GALLERY: editmode.spec 인라인 편집 · 갤러리 업로드 (T-066-A)
# (섹션 타입, 라벨, 순서, 설정값, 값 형식)
TEST_SECTIONS: list[tuple[str, str, int, dict[str, str], dict[str, str]]] = [
    (
        "HERO_BANNER",
        "메인 배너",
        0,
        {
            "main_title": "테스트 사업체에 오신 것을 환영합니다",
            "sub_copy": "E2E 테스트용 홈",
        },
        {},
    ),
    (
        "GALLERY",
        "갤러리",
        50,
        {"section_title": "갤러리", "gallery_items": "[]"},
        {"gallery_items": "JSON"},
    ),
    (
        "CONTACT",
        "문의하기",
        100,
        {
            "section_title": "문의하기",
            "description": "궁금한 점을 남겨 주시면 빠르게 답변드립니다.",
        },
        {},
    ),
]


async def seed_test_sections(db: AsyncSession, slug: str = "test-tenant") -> None:
    """테스트 테넌트 홈에 E2E 가 쓰는 섹션 타입이 없으면 하나씩 만든다."""
    tenant = (
        await db.execute(select(Tenant).where(Tenant.slug == slug))
    ).scalar_one_or_none()
    if tenant is None:
        return
    created = []
    for section_type, label, order, settings, value_types in TEST_SECTIONS:
        existing = await db.execute(
            select(Section.id).where(
                Section.tenant_id == tenant.id,
                Section.section_type == section_type,
                Section.deleted_at.is_(None),
            )
        )
        if existing.first():
            continue
        section = Section(
            tenant_id=tenant.id,
            section_type=section_type,
            label=label,
            display_order=order,
            is_active=True,
        )
        db.add(section)
        await db.flush()
        for key, value in settings.items():
            db.add(
                SectionSetting(
                    tenant_id=tenant.id,
                    section_id=section.id,
                    field_key=key,
                    field_value=value,
                    value_type=value_types.get(key, "STRING"),
                )
            )
        created.append(section_type)
    await db.commit()
    # 공개 화면은 발행본만 (T-275) — 시드한 섹션을 바로 발행 (바뀐 것 없으면 그대로)
    from app.services import page_version

    published = await page_version.publish_pages(
        db,
        tenant.id,
        memo="시드 — 자동 발행",
        source=page_version.SOURCE_AUTO,
    )
    await db.commit()
    if published:
        print(f"✅ 테스트 테넌트 발행: {', '.join(published)}")
    if created:
        print(f"✅ 테스트 테넌트 섹션 생성: {', '.join(created)}")
    else:
        print("ℹ️  테스트 테넌트 E2E 섹션 이미 존재 — 건너뜀")


async def seed_test_subscription(db: AsyncSession, tenant_id: uuid.UUID) -> None:
    """테스트 테넌트에 ACTIVE 구독 1개 생성 (T-095)."""
    now = datetime.now()
    db.add(
        Subscription(
            tenant_id=tenant_id,
            plan_type="STANDARD",
            status="ACTIVE",
            billing_email="admin@test-tenant.com",
            billing_name="테스트 사업체",
            monthly_amount=PLAN_MONTHLY_PRICE["STANDARD"],
            current_period_start=now,
            current_period_end=now + timedelta(days=30),
        )
    )
    await db.commit()
    print("✅ 테스트 구독 생성: STANDARD / ACTIVE")


# 방문자 회원 (T-107, 기획서 16.9) — 테스트 테넌트에 가입 방식별 회원 + 업종별 예약
SITE_MEMBER_PASSWORD = "member1234"
SITE_MEMBERS = [
    {
        "email": "hong@example.com",
        "name": "홍길동",
        "phone": "010-1111-2222",
        "with_password": True,
        "marketing_agree": True,
        "email_agree": True,
    },
    {
        "email": "kim@example.com",
        "name": "김카카오",
        "phone": "010-3333-4444",
        "social_provider": "KAKAO",
        "social_id": "kakao-seed-0001",
    },
    {
        "email": "lee@example.com",
        "name": "이네이버",
        "phone": "010-5555-6666",
        "social_provider": "NAVER",
        "social_id": "naver-seed-0001",
        "sms_agree": False,
    },
]
# (회원 이메일, 예약 유형, 상태, 며칠 뒤, 메모, 업종별 항목)
SITE_MEMBER_RESERVATIONS = [
    (
        "hong@example.com",
        "MEDICAL",
        "CONFIRMED",
        3,
        "첫 방문 상담",
        {"department": "내과", "visit_type": "FIRST"},
    ),
    (
        "hong@example.com",
        "GENERAL",
        "COMPLETED",
        -10,
        None,
        {"subject": "서류 발급 문의"},
    ),
    (
        "kim@example.com",
        "LODGING",
        "PENDING",
        14,
        "늦은 체크인 예정",
        {"room": "오션뷰 디럭스", "guests": 2, "nights": 2, "amount": 320000},
    ),
    (
        "lee@example.com",
        "MEDICAL",
        "CANCELLED",
        1,
        None,
        {"department": "정형외과", "visit_type": "REVISIT"},
    ),
]


async def seed_site_members(db: AsyncSession) -> None:
    """테스트 테넌트 방문자 회원 3명(이메일·카카오·네이버) + 예약 4건."""
    tenant = (
        await db.execute(select(Tenant).where(Tenant.slug == "test-tenant"))
    ).scalar_one_or_none()
    if tenant is None:
        print("ℹ️  테스트 테넌트 없음 — 방문자 회원 건너뜀")
        return
    exists = await db.execute(
        select(SiteMember.id).where(SiteMember.tenant_id == tenant.id).limit(1)
    )
    if exists.first():
        print("ℹ️  방문자 회원 이미 존재 — 건너뜀")
        return

    members: dict[str, SiteMember] = {}
    for spec in SITE_MEMBERS:
        data = dict(spec)
        with_password = data.pop("with_password", False)
        member = SiteMember(
            tenant_id=tenant.id,
            password_hash=(
                hash_password(SITE_MEMBER_PASSWORD) if with_password else None
            ),
            **data,
        )
        db.add(member)
        members[member.email] = member
    await db.flush()

    now = datetime.now().astimezone()
    for email, rtype, status, days, memo, detail in SITE_MEMBER_RESERVATIONS:
        db.add(
            MemberReservation(
                tenant_id=tenant.id,
                member_id=members[email].id,
                reservation_type=rtype,
                status=status,
                reserved_at=now + timedelta(days=days),
                memo=memo,
                detail=detail,
            )
        )
    await db.commit()
    print(
        f"✅ 방문자 회원 {len(SITE_MEMBERS)}명 · 예약 "
        f"{len(SITE_MEMBER_RESERVATIONS)}건 생성 "
        f"(hong@example.com / {SITE_MEMBER_PASSWORD})"
    )


async def main(templates_only: bool = False) -> None:
    # templates는 RLS 없이 super admin 컨텍스트로 삽입
    # 시드는 소유자 계정으로 (앱 계정은 일반 권한 — init_db_roles.py)
    async with create_owner_sessionmaker()() as db:
        await set_super_admin_context(db)
        await seed_templates(db)
        if templates_only:
            # 업데이트 배포 — 코드형 템플릿 정의 · 샘플만 저장소 파일과 맞춘다 (T-322)
            return
        await seed_features(db)
        await seed_super_admin(db)
        for slug, name, email in TEST_TENANTS:
            await seed_test_tenant(db, slug, name, email)
            await seed_test_sections(db, slug)
        await seed_site_members(db)

    print("\n🎉 시드 데이터 삽입 완료")


if __name__ == "__main__":
    asyncio.run(main(templates_only="--templates-only" in sys.argv))
