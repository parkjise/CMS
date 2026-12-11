# 멀티 테넌트 대응형 가변 CMS 관리자 시스템
## 상세 기술 기획서 (Technical Product Specification)

**문서 버전:** v1.5  
**작성일:** 2026-05-24  
**최종 수정:** 2026-11-04 (구현 동기화: T-036-A ~ T-131 반영, API · DB · 요금제 코드 대조 — 10.1) / 2026-10-25 (v1.5: SaaS 운영 시스템 추가 — 결제·온보딩·도메인·구독 관리 섹션 15 / 방문자 인증 섹션 16 추가 / 코드형 템플릿·샘플 콘텐츠 11.7~11.11 추가)  
**대상 독자:** 개발팀 내부 (풀스택 개발자, 백엔드 엔지니어, DBA)  
**문서 분류:** 기밀 (Internal Only)

---

## 목차

1. [프로젝트 개요](#1-프로젝트-개요)
2. [시스템 아키텍처](#2-시스템-아키텍처)
3. [비즈니스 모델 및 수익 구조](#3-비즈니스-모델-및-수익-구조)
4. [화면 설계 (Wireframe Specification)](#4-화면-설계-wireframe-specification)
5. [API 기술 스펙](#5-api-기술-스펙)
6. [데이터베이스 스키마 설계](#6-데이터베이스-스키마-설계)
7. [핵심 기능 상세 구현 가이드](#7-핵심-기능-상세-구현-가이드)
8. [비기능 요구사항 (NFR)](#8-비기능-요구사항-nfr)
9. [개발 환경 및 기술 스택](#9-개발-환경-및-기술-스택)
10. [오픈 이슈 및 결정 필요 사항](#10-오픈-이슈-및-결정-필요-사항)
11. [템플릿 선택 시스템](#11-템플릿-선택-시스템-multi-template-architecture)
12. [인라인 편집 모드](#12-인라인-편집-모드-live-edit-mode)
13. [AI 편집 어시스턴트](#13-ai-편집-어시스턴트-ai-edit-assistant)
14. [슈퍼 어드민 시스템](#14-슈퍼-어드민-시스템-super-admin-system)
15. [SaaS 운영 시스템](#15-saas-운영-시스템-결제-온보딩-도메인-구독-관리)
16. [테넌트 사이트 방문자 인증](#16-테넌트-사이트-방문자-인증-site-member-auth)

**별도 문서:** 게시판 관리 모듈 — `docs/CMS_Board_Module_Spec_v1.1.md` (T-139 ~ T-219, 2026-11-18 Phase 18 완료)

---

## 1. 프로젝트 개요

### 1.1 배경 및 목적

소상공인(병원, 펜션, 스타트업 등)은 홈페이지 운영 시 다음 3가지 공통 고통(Pain Point)을 가진다.

| # | Pain Point | 기존 해결 방식의 한계 |
|---|---|---|
| 1 | 텍스트·이미지 수정 시마다 개발사에 의뢰 | 수정 단가 발생, 평균 2~5일 소요 |
| 2 | SNS·카카오톡 채널 직접 연결 불가 | 별도 플러그인 구매 또는 외주 필요 |
| 3 | 고객 문의 관리 시스템 부재 | 이메일·DM 수동 확인, 누락 빈번 |

본 시스템은 **"하나의 관리자 코드베이스로 N개의 클라이언트 사이트"**를 운영하는 멀티 테넌트 SaaS CMS를 구축하여 위 문제를 해결한다.

### 1.2 핵심 설계 원칙

- **One-Code, Multiple Webs**: 마스터 템플릿 1개 → 테넌트별 기능 On/Off
- **Zero-Coding for End User**: 모든 노출 콘텐츠는 DB → 관리자 UI → 실시간 반영
- **Tenant Isolation**: 테넌트 간 데이터 완전 격리 (Row-Level Security 적용)

### 1.3 용어 정의

| 용어 | 정의 |
|---|---|
| 테넌트(Tenant) | 시스템을 사용하는 개별 사업체 (예: OO의원, 강원펜션) |
| 템플릿 타입(Template Type) | 테넌트 업종 분류 (HOSPITAL / PENSION / RESTAURANT / STARTUP / GENERAL — RESTAURANT 는 T-301) |
| 섹션(Section) | 홈페이지 메인 화면을 구성하는 독립적 콘텐츠 블록 |
| 슈퍼 어드민 | 시스템 전체를 관리하는 운영사(우리 회사) 계정 |
| 테넌트 어드민 | 개별 사업체의 홈페이지 관리자 계정 |

---

## 2. 시스템 아키텍처

### 2.1 전체 시스템 구성도

```
┌──────────────────────────────────────────────────────────────────────┐
│                    CLIENT LAYER  (pnpm 모노레포)                       │
│                                                                      │
│  ┌─────────────────────────┐   ┌──────────────────────────────────┐  │
│  │  apps/admin             │   │  apps/client                     │  │
│  │  관리자 페이지            │   │  고객 홈페이지 (테넌트별)           │  │
│  │  React 19 + Vite        │   │  Next.js 15 (SSR/SSG)            │  │
│  │  TypeScript  :3001      │   │  TypeScript  :3000               │  │
│  └─────────────────────────┘   └──────────────────────────────────┘  │
│  ┌───────────────────────────────────────────────────────────────┐   │
│  │  packages/ui  공통 컴포넌트  |  packages/types  공통 TS 타입   │   │
│  └───────────────────────────────────────────────────────────────┘   │
└─────────────────────────────┬────────────────────────────────────────┘
                              │ HTTPS / REST API
┌─────────────────────────────▼────────────────────────────────────────┐
│                      API GATEWAY (Nginx)                              │
│   /api/admin/* → Admin API  |  /api/public/* → Public API            │
│              Rate Limiting / SSL Termination / Routing                │
└──────────────┬───────────────────────────────────┬────────────────────┘
               │                                   │
┌──────────────▼──────────────┐   ┌───────────────▼────────────────────┐
│  CMS Admin API               │   │  Public Site API                   │
│  FastAPI (Python 3.13)       │   │  FastAPI (Python 3.13)             │
│  - 관리자 CRUD API            │   │  - 공개 콘텐츠 Read API              │
│  - 파일 업로드 + 이미지 최적화  │   │  - 문의 폼 Submit API               │
│  - 알림 발송 트리거            │   │  - SEO 메타 제공 API                │
│  - AI Manager 연동            │   │                                    │
│  :8000                       │   │  :8001                             │
└──────────────┬───────────────┘   └───────────────┬────────────────────┘
               │                                   │
┌──────────────▼───────────────────────────────────▼────────────────────┐
│                    ASYNC WORKER LAYER                                  │
│              Celery 5.x + Redis  (비동기 작업 큐)                        │
│   알림톡/SMS 발송  |  이미지 최적화  |  AI 문의 분류  |  월간 리포트       │
└──────────────────────────────────┬─────────────────────────────────────┘
                                   │
┌──────────────────────────────────▼─────────────────────────────────────┐
│                           DATABASE LAYER                                │
│  ┌──────────────────┐  ┌────────────────┐  ┌──────────────────────┐    │
│  │  PostgreSQL 17   │  │  Redis 8.x     │  │  MinIO / S3          │    │
│  │  RLS 적용         │  │  캐시/세션/    │  │  이미지 스토리지       │    │
│  │  (메인 RDB)       │  │  Pub/Sub/큐    │  │  CDN 연동             │    │
│  └──────────────────┘  └────────────────┘  └──────────────────────┘    │
└─────────────────────────────────────────────────────────────────────────┘
                                   │
┌──────────────────────────────────▼─────────────────────────────────────┐
│                         EXTERNAL SERVICES                               │
│     [카카오 알림톡]  [네이버 클라우드 SENS]  [OpenAI API / AI Manager]    │
└─────────────────────────────────────────────────────────────────────────┘
```

### 2.2 멀티 테넌트 격리 전략

**방식: Shared Database, Shared Schema + Row-Level Security**

모든 테이블에 `tenant_id` 컬럼을 두고, PostgreSQL의 Row-Level Security(RLS) 정책으로 테넌트 간 데이터 접근을 DB 레벨에서 차단한다.

```sql
-- RLS 정책 예시
ALTER TABLE site_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY tenant_isolation ON site_settings
  USING (tenant_id = current_setting('app.current_tenant_id')::uuid);
```

API 서버는 모든 요청 처리 전 DB 세션에 RLS 컨텍스트를 설정한다.

```python
# app/db/session.py  - RLS 미들웨어
from sqlalchemy.ext.asyncio import AsyncSession

async def set_rls_context(db: AsyncSession, tenant_id: str, is_super_admin: bool = False):
    """모든 API 요청 진입점에서 호출 - RLS 테넌트 격리 적용"""
    await db.execute(
        text("SET LOCAL app.current_tenant_id = :tid"),
        {"tid": str(tenant_id)}
    )
    await db.execute(
        text("SET LOCAL app.is_super_admin = :flag"),
        {"flag": "true" if is_super_admin else "false"}
    )

# FastAPI 의존성으로 자동 적용
async def get_db_with_rls(
    current_user = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
) -> AsyncSession:
    await set_rls_context(db, current_user.tenant_id, current_user.is_super_admin)
    yield db
```

> **구현 (2026-10-27, RLS 실제 적용):**
> - **앱 DB 계정 분리** — 앱은 일반 권한 계정 `cms_app`(슈퍼유저 · BYPASSRLS 아님)으로 접속한다(`DATABASE_URL`). 이전에는 소유자 슈퍼유저로 접속해 RLS 가 통째로 무시됐다. 테이블 구조 변경 · 계정 생성 · 시드는 소유자 계정(`MIGRATION_DATABASE_URL`). 계정은 `scripts/init_db_roles.py` 가 만든다 (DML 권한만, 이후 테이블도 자동 부여, `alembic_version` 은 읽기만, 재실행 안전).
> - **컨텍스트 수명** — `set_rls_context` · `set_super_admin_context` 는 세션(`session.info`)에 값을 두고, 세션 이벤트(`after_begin`)가 **트랜잭션마다** `set_config(..., true)` 로 다시 적용한다. 세션은 commit 때 커넥션을 풀에 돌려주므로 커넥션에 남기는 방식은 commit 뒤 사라지고, 반대로 세션 단위로 남기면 다음 요청에 새어 나간다. 이중 안전장치로 풀에서 커넥션을 꺼낼 때 컨텍스트를 초기화한다(`install_rls_reset`).
> - 컨텍스트가 없으면 테넌트 테이블은 0건 — 공개 API 는 slug 로 테넌트를 찾은 뒤 `set_rls_context`, 여러 테넌트를 다루는 로그인 · 슈퍼 어드민 · Celery 작업은 `set_super_admin_context` 만 쓴다(직접 `set_config` 금지).
> - **Celery 태스크 실행** (T-177) — 태스크의 비동기 본문은 `asyncio.run()` 이 아니라 `app/workers/runner.py` 의 `run_async()` 로 실행한다. 태스크마다 이벤트 루프가 새로 생기므로, 끝날 때 같은 루프에서 DB 풀 · Redis 연결을 닫지 않으면 커넥션이 닫힌 루프에 묶여 `idle in transaction` 으로 쌓이고 다음 태스크가 실패한다.
> - 테스트도 `cms_app` 으로 요청을 처리해 DB 수준 격리를 검증한다(`tests/test_rls_enforcement.py`).

### 2.3 인증 아키텍처

```
[로그인 요청] → [JWT Access Token 발급 (15분)]
                + [Refresh Token 발급 (7일, HttpOnly Cookie)]
                
[API 요청]    → Authorization: Bearer {access_token}
             → 미들웨어: 토큰 검증 → tenant_id 추출 → RLS 세션 설정
             
[토큰 만료]   → /auth/refresh 엔드포인트 → 새 Access Token 발급
```

---

## 3. 비즈니스 모델 및 수익 구조

### 3.1 타겟 고객 세그먼트

| 세그먼트 | 예시 업종 | 주요 니즈 | 예상 월 지불 의향 |
|---|---|---|---|
| 소형 병의원 | 의원, 치과, 한의원 | 예약 문의 관리, SEO | 15~30만원 |
| 숙박업 | 펜션, 게스트하우스, 풀빌라 | 예약 문의, 갤러리 | 10~20만원 |
| 스타트업 | 초기 창업팀, 1인 기업 | 빠른 런칭, 제휴 문의 | 5~15만원 |
| 일반 소상공인 | 음식점, 미용실, 학원 | 기본 소개 + SNS 연동 | 3~10만원 |

### 3.2 요금제 플랜 구조

| 구분 | BASIC | STANDARD | PREMIUM |
|---|---|---|---|
| **월 요금** | 39,000원 | 89,000원 | 189,000원 |
| 페이지 섹션 수 | 5개 고정 | 10개 + 순서 변경 | 무제한 + 드래그 정렬 |
| 이미지 스토리지 | 1GB | 5GB | 20GB |
| 문의 보관 기간 | 30일 | 180일 | 무제한 |
| 알림톡/SMS | ❌ | 월 100건 | 무제한 |
| SEO 마법사 | 기본 (제목/설명) | 고급 (키워드 + 시트맵) | 풀옵션 + 분석 리포트 |
| SNS 연동 채널 수 | 2개 | 4개 | 무제한 |
| 기술 지원 | 이메일 (5영업일) | 이메일 (1영업일) | 전담 슬랙 채널 |
| **추천 대상** | 개인사업자 초기 | 활성 운영 업체 | 마케팅 집중 업체 |

> **FREE 요금제 (내부용, 2026-11-04 결정):** 코드에 `FREE` 값을 유지한다 (요금 0원 · 섹션 5개 고정 · 문구 추천 월 5회 · 대화형 편집 불가). 고객 요금제 화면에는 노출하지 않는다.
>
> **금액 기준 (T-126):** 백엔드는 `services/payment.py` `PLAN_MONTHLY_PRICE` 하나를 쓰고, 관리자 화면 `apps/admin/src/lib/plans.ts` 와 같은지 테스트가 비교한다. 구독별 `monthly_amount` 는 가입 · 플랜 변경 때 저장되므로 금액을 바꿔도 기존 구독에는 자동으로 적용되지 않는다.

### 3.3 수익 시뮬레이션

**목표: 12개월 내 손익분기점 달성**

| 시점 | BASIC | STANDARD | PREMIUM | 월 MRR |
|---|---|---|---|---|
| M+3 | 30 | 10 | 2 | 약 235만원 |
| M+6 | 80 | 35 | 8 | 약 790만원 |
| M+12 | 200 | 100 | 30 | 약 2,190만원 |

**추가 수익원:**
- 초기 구축비: 템플릿 셋업 + 도메인 연결 + 초기 콘텐츠 세팅 = 30~100만원 (1회)
- 알림톡 초과 발송: 건당 8.5원 (네이버 클라우드 SMS API 원가 이상 마진)
- 디자인 커스터마이징: 별도 견적 (서브 에이전시 구조)

### 3.4 CAC & LTV 목표

| 지표 | 목표값 | 비고 |
|---|---|---|
| CAC (고객 획득 비용) | ≤ 15만원 | SEO + 네이버 플레이스 중심 |
| LTV (고객 생애 가치) | ≥ 180만원 | 평균 24개월 유지 가정 |
| LTV/CAC | ≥ 12x | SaaS 건전성 지표 |
| Churn Rate 목표 | ≤ 4%/월 | 초기 목표 |

---

## 4. 화면 설계 (Wireframe Specification)

> **범례:**  
> `[BTN]` = 버튼 컴포넌트  
> `[INP]` = 텍스트 입력 필드  
> `[TGL]` = 토글 스위치  
> `[DRP]` = 드롭다운 셀렉트  
> `[TAB]` = 탭 컴포넌트  
> `※` = 개발 구현 주의사항

---

### 테넌트 관리자 공통 디자인 (2026-11-05)

- 테넌트 관리자(`/admin/*`)와 서브페이지는 Liner Navy 스타일을 공유한다. 기본 포인트는 `#003866`, 활성 메뉴 배경은 `#f0f7ff`, 흰색 헤더·사이드바와 파스텔 통계 카드를 사용한다.
- 높이 64px 헤더에 메뉴 접기/펴기, 경로별 브레드크럼, 메뉴 검색(⌘/Ctrl+K), 다크·라이트 모드 전환, 화면 설정, 내 홈페이지 링크와 계정·실제 요금제를 표시한다.
- 헤더·사이드바는 고정하고 배너를 포함한 본문만 스크롤한다. 페이지 경로 변경 시 본문은 맨 위로 이동한다.
- 데스크톱 메뉴는 전체(256px)·아이콘(80px) 형태를 전환한다. 아이콘 메뉴에 마우스를 올리거나 키보드로 포커스하면 오른쪽에 메뉴 이름·하위 메뉴가 나타나며, 메뉴로 포인터를 옮겨 선택할 수 있다. Escape로 닫는다. 모바일은 헤더 메뉴에서 전체 내비게이션을 열며 기존 하단 탭도 유지한다.
- 화면 설정에서 테마·사이드바 형태를 변경하거나 초기화한다. 두 설정은 브라우저의 `cms-admin-appearance`에 저장한다.
- 검색과 사이드바는 동일한 메뉴 정의·기능 플래그를 사용한다. 기존 편집 권한·구독 차단 정책을 유지한다. 고객 홈페이지와 슈퍼관리자는 변경 범위에 포함하지 않는다.
- **사이트 관리 (T-221)** — 대시보드 바로 아래 2뎁스 메뉴: 사이트 기본정보(`/admin/site/info`) · 메뉴 관리(`/menu`) · 약관 · 정책 관리(`/policies`) · SEO 설정(`/seo`) · AEO 설정(`/aeo`) · GEO 설정(`/geo`). 검색 설정 3개는 `SEO_WIZARD` 기능 플래그를 따른다. 예전 주소 `/admin/seo` · `/admin/policies` · `/admin/content?tab=settings` 는 새 주소로 넘긴다. 기본정보는 T-222 에서 브랜드 · 사업자 · 요일별 운영시간 · 항목별 공개 선택으로 확장 (숨긴 값은 공개 API · 홈페이지 · 구조화 데이터에서 제외). 메뉴 관리는 T-223 에서 3단계 트리 · 연결 유형(페이지 / 게시판 / 외부 URL / 묶음) · 홈페이지 드롭다운으로 확장. 약관 · 정책은 T-224 에서 버전(초안 → 예약/공개 → 보관) · 시행일 예약 · 버전 이력 · 동의 기록(`consent_records`)으로 확장. 상세: `docs/CMS_Site_Management_Spec_v1.0.md`

### AD-01: 대시보드 (Dashboard)

**URL:** `/admin/dashboard`  
**접근 권한:** TENANT_ADMIN, SUPER_ADMIN  
**목적:** 사이트 운영 현황 요약 및 주요 메뉴 허브

```
┌────────────────────────────────────────────────────────────────────┐
│  🏥 OO의원 관리자           [내 사이트 바로가기 ↗]  [로그아웃]      │
│  현재 플랜: STANDARD   템플릿: HOSPITAL                            │
├──────────────────────────────────────────────────────────────────┤
│                                                                    │
│  [사이드바 네비게이션]         [메인 콘텐츠 영역]                      │
│  ┌────────────────┐           ┌──────────────────────────────────┐│
│  │ 📊 대시보드    │◀현재      │  ┌──────────┐  ┌──────────────┐  ││
│  │ 🖼️  콘텐츠 편집│           │  │  오늘 방문│  │  신규 문의   │  ││
│  │ 🔗 SNS 연동   │           │  │   124 명  │  │   3 건 🔴   │  ││
│  │ 📋 문의 관리  │           │  └──────────┘  └──────────────┘  ││
│  │ ⚙️  SEO 설정  │           │  ┌──────────┐  ┌──────────────┐  ││
│  │ 🔔 알림 설정  │           │  │ 이번주 방문│  │  미처리 문의  │  ││
│  │ 💳 요금제     │           │  │   891 명  │  │   7 건 🟡   │  ││
│  └────────────────┘           │  └──────────┘  └──────────────┘  ││
│                               │                                    ││
│                               │  방문자 추이 (최근 7일)             ││
│                               │  ┌────────────────────────────┐   ││
│                               │  │  Line Chart                │   ││
│                               │  │  (일별 방문자 수, 간략히)    │   ││
│                               │  └────────────────────────────┘   ││
│                               │                                    ││
│                               │  최근 미확인 문의                   ││
│                               │  ┌────────────────────────────┐   ││
│                               │  │ 🔴 [홍길동] 진료 문의 - 5분전│   ││
│                               │  │ 🔴 [이영희] 예약 문의 - 1시간│   ││
│                               │  │ 🟡 [박철수] 일반 문의 - 3시간│   ││
│                               │  │           [전체보기 →]      │   ││
│                               │  └────────────────────────────┘   ││
│                               └──────────────────────────────────┘│
└────────────────────────────────────────────────────────────────────┘
```

**컴포넌트 상세:**

| 컴포넌트 | 데이터 소스 | 갱신 주기 | 비고 |
|---|---|---|---|
| 오늘 방문자 | `site_analytics.daily_visits` | 1시간 캐시 (Redis) | UA 파싱 또는 GA4 연동 |
| 신규 문의 건수 | `inquiries WHERE status='PENDING'` | 실시간 (SSE) | 빨간 배지 노출 |
| 이번주 방문자 | `site_analytics` 7일 합산 | 1시간 캐시 | |
| 미확인 문의 목록 | `inquiries` 최근 5건 | 30초 폴링 또는 SSE | |
| Line Chart | `site_analytics` 7일 데이터 | 1시간 캐시 | Chart.js / Recharts |

**※ 구현 주의사항:**
- 방문자 데이터는 자체 수집 vs GA4 Reporting API 중 결정 필요 (→ 10. 오픈 이슈 #1)
  - **구현 (T-297, 2026-12-08):** 자체 수집. 홈페이지의 콘텐츠 성과 이벤트(`POST /api/public/analytics/site/{slug}/events`, sendBeacon)가 페이지 · 게시판 · 공지 조회를 셀 때 `site_analytics`(페이지뷰 · 순방문자 · 모바일 조회 · 유입 경로)도 Redis 카운터로 올리고 매시 정각 DB 에 모은다(어제 · 오늘). 추적 거부(DNT · GPC) · 검색 로봇 · 로그인한 사업체 계정은 세지 않고, 순방문자는 IP 원문 대신 하루마다 바뀌는 비밀값 해시로 센다. 날짜는 한국 날짜. 옛 1px 비콘(`/api/public/analytics/pageview`)은 삭제
- 미확인 문의 실시간성: SSE(Server-Sent Events) 권장, WebSocket은 오버스펙

---

### AD-02: 콘텐츠 편집기 (Visual & Section Editor)

**URL:** `/admin/content`  
**접근 권한:** TENANT_ADMIN  
**목적:** 비개발자가 메인 화면 섹션·텍스트·이미지를 직접 수정

**[미리보기] (T-206):** 섹션 편집 화면의 저장 바 [미리보기] → 저장하지 않은 내용을 `POST /api/v1/sections/{id}/preview` 로 10분 보관(Redis, 저장과 같은 검사) → 새 탭 `/{slug}/preview?draft={token}` 에 지금 템플릿으로 그 섹션이 있는 페이지를 그린다. 숨긴 섹션도 미리보기에서는 보인다. 실제 홈페이지 · DB 는 그대로.

#### AD-02-A: 섹션 목록 및 순서 관리

```
┌────────────────────────────────────────────────────────────────────┐
│  콘텐츠 편집                              [미리보기] [변경사항 저장]  │
├──────────────────────────────────────────────────────────────────┤
│  [TAB: 섹션 관리] [TAB: 공통 설정]                                  │
│                                                                    │
│  섹션 순서를 드래그하여 변경할 수 있습니다.                           │
│                                                                    │
│  ┌──────────────────────────────────────────────────────────────┐  │
│  │  ≡  📸 메인 비주얼 (히어로 배너)          [TGL: ON ]  [편집▼] │  │
│  ├──────────────────────────────────────────────────────────────┤  │
│  │  ≡  🏥 병원 소개                          [TGL: ON ]  [편집▼] │  │
│  ├──────────────────────────────────────────────────────────────┤  │
│  │  ≡  🩺 진료 과목                          [TGL: ON ]  [편집▼] │  │
│  ├──────────────────────────────────────────────────────────────┤  │
│  │  ≡  🗓️  온라인 예약 안내                  [TGL: OFF]  [편집▼] │  │
│  │       └─ ⚠️ 비활성화됨 - 홈페이지에 표시되지 않습니다          │  │
│  ├──────────────────────────────────────────────────────────────┤  │
│  │  ≡  📍 오시는 길 (지도)                   [TGL: ON ]  [편집▼] │  │
│  ├──────────────────────────────────────────────────────────────┤  │
│  │  ≡  📝 고객 문의                          [TGL: ON ]  [편집▼] │  │
│  └──────────────────────────────────────────────────────────────┘  │
│                                                                    │
│  [+ 섹션 추가] ← STANDARD 이상 플랜                                │
└────────────────────────────────────────────────────────────────────┘
```

**드래그 앤 드롭 구현 스펙:**
- 라이브러리: `@dnd-kit/core` + `@dnd-kit/sortable` (React DnD 대비 접근성 우수)
- 순서 저장: 드롭 완료 이벤트 → `PATCH /api/v1/sections/order` (배열 인덱스 전송)
- 낙관적 업데이트(Optimistic Update) 적용: UI 즉시 반영 후 API 응답 검증

**구현 메모 — [TAB: 공통 설정] (T-036-A · T-036-B):** 사업체 정보(대표 전화 · 이메일 · 주소 · 상세 주소 · 평일 / 토요일 영업시간 · 안내 · 주차 · 대표자 · 사업자등록번호) · 로고 · 파비콘 · 상단 메뉴(이름 · 보이기 · 코드형은 순서, 테마형은 섹션 순서를 따름). `?tab=settings` 로 이 탭을 바로 연다 (T-125-F). 값은 테마형 · 코드형 푸터 · 로고 · 파비콘 · JSON-LD 와 오시는 길(11.9)에 쓰이며, 영업시간은 자유 입력이라 JSON-LD `openingHours` 에 넣지 않는다. → T-221 에서 사이트 관리 → 사이트 기본정보(`/admin/site/info`)로 옮겼고, T-222 에서 요일별 운영시간(JSON-LD `openingHoursSpecification`) · 공개 항목 선택 등으로 확장 (사이트 관리 기획서 3장).

#### AD-02-B: 섹션 개별 편집 (메인 비주얼 예시)

```
┌────────────────────────────────────────────────────────────────────┐
│  ← 섹션 목록으로   |  ■ 메인 비주얼 섹션 편집          [TGL: ON]  │
├──────────────────────────────────────────────────────────────────┤
│                                                                    │
│  [TAB: 기본 설정] [TAB: 모바일 설정] [TAB: 고급 설정]               │
│                                                                    │
│  ┌─── 기본 설정 ────────────────────────────────────────────────┐  │
│  │                                                              │  │
│  │  메인 타이틀 *                                                │  │
│  │  [INP: 강남 최고의 통증의학과, OO의원          ] 18/40자     │  │
│  │  ※ 40자 초과 시 저장 불가, 실시간 카운터 표시                │  │
│  │                                                              │  │
│  │  서브 카피 문구                                               │  │
│  │  [INP: 비수술적 치료로 당신의 관절 건강을 지킵니다.   ]       │  │
│  │                                                 22/80자      │  │
│  │                                                              │  │
│  │  배경 이미지 *                                                │  │
│  │  ┌─────────────────────────────────────────────────────┐    │  │
│  │  │              드래그 앤 드롭 영역                      │    │  │
│  │  │    🖼️  이미지를 여기에 끌어다 놓거나                   │    │  │
│  │  │    [파일 선택] 버튼을 클릭하세요                       │    │  │
│  │  │    권장: 1920×1080px / JPG, PNG, WebP / 최대 20MB   │    │  │
│  │  └─────────────────────────────────────────────────────┘    │  │
│  │  현재 파일: [main_banner_v3.jpg] [미리보기] [삭제]            │  │
│  │  ✅ 자동 최적화 완료: 원본 8.2MB → WebP 변환 후 340KB        │  │
│  │                                                              │  │
│  │  CTA 버튼 설정                                                │  │
│  │  버튼 문구:  [INP: 온라인 상담하기                  ]         │  │
│  │  링크 URL:   [INP: /contact                        ]         │  │
│  │  버튼 스타일: [DRP: 채워진 버튼 ▾]                            │  │
│  │  새 창 열기: [TGL: OFF]                                       │  │
│  │                                                              │  │
│  └──────────────────────────────────────────────────────────────┘  │
│                                                                    │
│  [취소]                                    [변경사항 저장]          │
└────────────────────────────────────────────────────────────────────┘
```

**이미지 업로드 처리 플로우:**

```
[사용자 파일 선택]
      ↓
[프론트엔드: 파일 타입 검증] → 실패: "JPG, PNG, WebP, GIF만 가능합니다" 토스트
      ↓ 성공
[프론트엔드: 파일 크기 확인]
  - 20MB 초과: "파일이 너무 큽니다 (최대 20MB)" 에러 표시
  - 5MB 이하: 그대로 업로드
  - 5MB 초과 ~ 20MB 이하: "이미지가 큽니다. 자동으로 최적화됩니다." 안내
      ↓
[POST /api/v1/upload/image]
      ↓
[서버: Pillow 처리]
  1. 메타데이터 확인 (exif 기반 실제 크기)
  2. 최대 1920px로 리사이즈 (비율 유지)
  3. WebP 변환 (quality: 82)
  4. 원본 파일도 별도 보존 (복구용) — 미구현, 최적화본만 저장 (10.2 #13)
      ↓
[MinIO/S3 업로드]
  - 경로: /{tenant_id}/{folder}/{uuid}.webp (folder 예: sections · seo)
      ↓
[DB 업데이트: section_settings.image_url]
      ↓
[응답: {original_size, optimized_size, url}]
      ↓
[프론트엔드: 최적화 결과 토스트 표시]
"✅ 8.2MB → 340KB로 최적화되었습니다."
```

**구현 메모 — AD-02-B:**
- **모바일 설정 탭 (T-037-D):** 휴대폰에서 숨기기(767px 이하, 편집 모드에서는 보임) · 배경 사진 섹션의 휴대폰용 배경. 없으면 PC 사진을 쓴다.
- **버튼 (T-088-A):** 버튼 스타일(채워진 · 테두리) · 새 창 열기가 관리자 · 편집 모드 팝업 · 홈페이지에서 일치한다. 새 창은 `noopener`.
- **목록 칸 편집기 (T-037-E):** 슬라이드 · 카드 · 갤러리 등 목록 칸은 항목 카드로 추가 · 삭제 · 순서 변경. 저장 형식은 그대로 JSON, 목록 안 목록은 JSON 글자로 고친다. 게시판 샘플 글(BOARD · NOTICE_LATEST)은 제외.
- **사진 칸 (T-125-B):** 사진 하나인 칸(`image_url` · `bg_image_url` 등)도 주소 입력 대신 업로드.

---

### AD-03: SNS 및 채널 연동 설정

**URL:** `/admin/sns`  
**접근 권한:** TENANT_ADMIN

```
┌────────────────────────────────────────────────────────────────────┐
│  SNS 및 채널 연동 설정                                               │
│  홈페이지 하단(푸터) 및 플로팅 버튼에 자동으로 적용됩니다.              │
├──────────────────────────────────────────────────────────────────┤
│                                                                    │
│  ┌─── SNS 채널 연동 ────────────────────────────────────────────┐  │
│  │                                                              │  │
│  │  📷 인스타그램                              [TGL: ON ]        │  │
│  │  [INP: https://instagram.com/my_hospital   ]  [연결 테스트]  │  │
│  │  ✅ 연결됨 (@my_hospital, 팔로워 1,240명)                     │  │
│  │                                                              │  │
│  │  📝 네이버 블로그                           [TGL: ON ]        │  │
│  │  [INP: https://blog.naver.com/my_hospital  ]  [연결 테스트]  │  │
│  │  ✅ 연결됨                                                    │  │
│  │                                                              │  │
│  │  💬 카카오톡 채널                           [TGL: ON ]        │  │
│  │  [INP: https://pf.kakao.com/_xAbCdE        ]  [연결 테스트]  │  │
│  │  ✅ 연결됨 (OO의원 카카오톡 채널)                              │  │
│  │                                                              │  │
│  │  ▶️  유튜브                                 [TGL: OFF]        │  │
│  │  [INP:                                     ]  [연결 테스트]  │  │
│  │  - URL을 입력하고 토글을 켜면 활성화됩니다.                     │  │
│  │                                                              │  │
│  │  📘 페이스북                               [TGL: OFF]        │  │
│  │  [INP:                                     ]  [연결 테스트]  │  │
│  │                                                              │  │
│  └──────────────────────────────────────────────────────────────┘  │
│                                                                    │
│  ┌─── 노출 위치 설정 ────────────────────────────────────────────┐  │
│  │  ☑ 푸터(Footer)에 아이콘 노출                                 │  │
│  │  ☑ 플로팅 버튼으로 노출 (카카오톡만)                           │  │
│  │  플로팅 버튼 위치: [DRP: 우측 하단 ▾]                          │  │
│  └──────────────────────────────────────────────────────────────┘  │
│                                                                    │
│  ┌─── 알림 채널 설정 ────────────────────────────────────────────┐  │
│  │  새 문의 접수 시 알림 수신:                                     │  │
│  │  ☑ 카카오 알림톡 / [INP: 010-XXXX-XXXX  ]  [인증]             │  │
│  │  ☑ SMS (대체 발송)                                            │  │
│  │  ☐ 이메일 / [INP: admin@hospital.com     ]                    │  │
│  │                                                              │  │
│  │  알림 발송 테스트: [테스트 알림 발송]                           │  │
│  │  이번 달 발송 현황: 47건 / 100건 (STANDARD 플랜)               │  │
│  └──────────────────────────────────────────────────────────────┘  │
│                                                                    │
│  [취소]                                    [설정 저장]              │
└────────────────────────────────────────────────────────────────────┘
```

**알림 받을 번호 [인증] (T-204):**
- [인증] → 그 번호로 6자리 문자 (`POST /api/v1/notification-settings/phone/send-code`) → 입력 · [확인] (`/phone/verify`) → "인증됨". 3분 · 오입력 5회 · 재전송 60초 · 하루 5회, 월 알림 한도에 세지 않는다.
- 번호를 새로 넣거나 바꾸면 인증해야 저장된다 — 저장 요청에 `phone_verification_id` (그 번호 · 30분 이내 · 1회용), 없으면 400 `PHONE_NOT_VERIFIED`.
- 인증 전부터 있던 번호는 "인증 필요"로 보이지만 알림은 계속 간다. 인증하면 `notification_settings.recipient_phone_verified_at` 에 시각.

**"연결 테스트" 동작:**
- URL 형식 검증 (정규식)
- `HEAD` 요청으로 URL 유효성 확인 (타임아웃 3초)
- 인스타그램은 공식 API(oAuth 연동 시) 팔로워 수 표시 가능, 기본은 URL 유효성만 확인

---

### AD-04: 문의/예약 데이터 관리

**URL:** `/admin/inquiries`  
**접근 권한:** TENANT_ADMIN

```
┌────────────────────────────────────────────────────────────────────┐
│  문의 / 예약 관리                         [엑셀 내보내기] [새로고침] │
├──────────────────────────────────────────────────────────────────┤
│  필터:                                                             │
│  [DRP: 기간 선택 ▾] [DRP: 문의 유형 ▾] [DRP: 처리 상태 ▾] [검색]   │
│   2026.05.01~05.24    전체              전체              [INP: 이름]│
├──────────────────────────────────────────────────────────────────┤
│                                                                    │
│  총 47건 (대기: 3건 🔴, 확인중: 4건 🟡, 완료: 40건 ✅)              │
│                                                                    │
│  ┌─────┬─────────┬──────────┬───────────┬──────────┬───────┬────┐ │
│  │  #  │ 유형    │ 이름/업체 │ 연락처     │ 접수일시  │ 상태  │ 상세│ │
│  ├─────┼─────────┼──────────┼───────────┼──────────┼───────┼────┤ │
│  │ 47  │ 📋 진료  │ 홍길동   │ 010-1234  │ 05/24    │[DRP▾] │[보기]│ │
│  │     │         │          │ -5678     │ 14:23    │🔴대기  │    │ │
│  ├─────┼─────────┼──────────┼───────────┼──────────┼───────┼────┤ │
│  │ 46  │ 📅 예약  │ 이영희   │ 010-9876  │ 05/24    │[DRP▾] │[보기]│ │
│  │     │         │          │ -5432     │ 11:05    │🔴대기  │    │ │
│  ├─────┼─────────┼──────────┼───────────┼──────────┼───────┼────┤ │
│  │ 45  │ 💼 제휴  │ (주)헬스  │ 02-123    │ 05/23    │[DRP▾] │[보기]│ │
│  │     │         │ 케어      │ -4567     │ 16:40    │🟡확인중│    │ │
│  └─────┴─────────┴──────────┴───────────┴──────────┴───────┴────┘ │
│                                                                    │
│  [이전] [1] [2] [3] ... [5] [다음]           페이지당: [DRP: 20▾] │
└────────────────────────────────────────────────────────────────────┘
```

**상세보기 모달 (AD-04-M):**

```
┌────────────────────────────────────────────────────────────────────┐
│  문의 상세 #47                                           [×] 닫기  │
├──────────────────────────────────────────────────────────────────┤
│  접수일시: 2026-05-24 14:23:11                                     │
│  문의 유형: 진료 문의                  처리 상태: [DRP: 대기 ▾]      │
│                                                                    │
│  ┌─── 문의자 정보 ──────────────────────────────────────────────┐  │
│  │  이름: 홍길동                                                │  │
│  │  연락처: 010-1234-5678              [클립보드 복사]            │  │
│  │  이메일: hong@email.com (선택 입력)                           │  │
│  └──────────────────────────────────────────────────────────────┘  │
│                                                                    │
│  ┌─── 문의 내용 ──────────────────────────────────────────────┐    │
│  │  허리 통증이 3주째 지속되고 있습니다. MRI 촬영 없이도        │    │
│  │  진료가 가능한지 궁금합니다. 평일 오전에 예약 가능할까요?    │    │
│  └──────────────────────────────────────────────────────────────┘  │
│                                                                    │
│  ┌─── 관리자 메모 ──────────────────────────────────────────────┐  │
│  │  [TEXTAREA: 내부 메모를 입력하세요 (고객에게 노출 안 됨)]     │  │
│  │                                                              │  │
│  └──────────────────────────────────────────────────────────────┘  │
│                                                                    │
│  [삭제]                              [저장]  [알림톡으로 답장 →]    │
└────────────────────────────────────────────────────────────────────┘
```

**[알림톡으로 답장 →] (T-203):**
- 누르면 모달 안에 답장 입력란이 열린다 — 받는 사람(문의자 이름 · 연락처), 답장 내용(최대 1,000자, 글자 수), 카카오톡 미리보기, [취소] [보내기].
- `POST /api/v1/inquiries/{id}/reply` `{message}` → `{inquiry, channel: KAKAO|SMS, test_mode}`. 알림톡(틀 `INQUIRY_REPLY_V1`)을 먼저, 카카오 알림 기능이 꺼졌거나 실패하면 문자(90바이트 넘으면 LMS).
- 문의 알림과 같은 월 발송 한도를 쓴다 — BASIC 불가 · STANDARD 100건, 넘으면 422 `PLAN_LIMIT_EXCEEDED`. 둘 다 실패하면 502, 기록하지 않는다.
- 보내면 `inquiries.reply_message` · `reply_channel` · `replied_at` 에 마지막 답장을 남기고, 대기 · 처리중이면 완료로 바꾼다. 상세에 "MM/DD HH:mm 알림톡으로 답장함" + 내용.
- `NOTIFICATION_MODE=test` 면 실제로 보내지 않고 기록만 — 안내 토스트에 "테스트 모드 — 실제로 발송되지 않았습니다".

---

### AD-05: SEO 설정 마법사

**URL:** `/admin/site/seo` (T-221 사이트 관리로 이동, 예전 `/admin/seo` 는 넘김)  
**접근 권한:** TENANT_ADMIN (BASIC: 제한 기능)

```
┌────────────────────────────────────────────────────────────────────┐
│  SEO 설정 마법사   🔍 네이버·구글 검색 노출을 직접 관리하세요.        │
├──────────────────────────────────────────────────────────────────┤
│  [TAB: 기본 SEO] [TAB: 소셜 미리보기] [TAB: 사이트맵] [TAB: 분석]   │
│                                                                    │
│  ┌─── 기본 SEO 설정 ─────────────────────────────────────────────┐  │
│  │                                                              │  │
│  │  페이지 제목 (Title Tag) *                                    │  │
│  │  [INP: 강남 통증의학과 OO의원 - 비수술 관절·척추 치료    ]     │  │
│  │  검색결과에 표시되는 제목입니다.          38/60자 ✅           │  │
│  │                                                              │  │
│  │  메타 설명 (Meta Description)                                 │  │
│  │  [TEXTAREA: 강남역 2번 출구 도보 3분. 비수술적 치료로        │  │
│  │   허리·무릎·어깨 통증을 해결합니다. 초진 예약 문의.    ]       │  │
│  │  검색결과 제목 아래에 표시됩니다.         62/160자 ✅          │  │
│  │                                                              │  │
│  │  대표 키워드 (최대 5개)                                       │  │
│  │  [강남 통증의학과] [×]  [허리 비수술] [×]  [관절 치료] [×]   │  │
│  │  [+ 키워드 추가]                                              │  │
│  │                                                              │  │
│  │  검색결과 미리보기:                                           │  │
│  │  ┌───────────────────────────────────────────────────────┐  │  │
│  │  │  강남 통증의학과 OO의원 - 비수술 관절·척추 치료          │  │  │
│  │  │  https://my-hospital.com                               │  │  │
│  │  │  강남역 2번 출구 도보 3분. 비수술적 치료로 허리·무릎·   │  │  │
│  │  │  어깨 통증을 해결합니다. 초진 예약 문의.                │  │  │
│  │  └───────────────────────────────────────────────────────┘  │  │
│  │                                                              │  │
│  └──────────────────────────────────────────────────────────────┘  │
│                                                                    │
│  [설정 저장]                    [구글 서치 콘솔에 수동 제출하기 ↗]    │
└────────────────────────────────────────────────────────────────────┘
```

---

## 5. API 기술 스펙

### 5.1 API 공통 규격

**Base URL:** `/api/v1` (공개 API `/api/public`, 슈퍼 어드민 `/api/super/v1`, 결제 웹훅 `/api/webhook`)

**공통 요청 헤더:**

```
Authorization: Bearer {jwt_access_token}
Content-Type: application/json
Accept-Language: ko-KR
```

**공통 응답 형식:**

```json
{
  "success": true,
  "data": { ... },
  "meta": {
    "timestamp": "2026-05-24T14:23:00Z",
    "version": "1.0"
  }
}
```

**공통 에러 응답:**

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "메인 타이틀은 40자를 초과할 수 없습니다.",
    "field": "main_title",
    "details": []
  }
}
```

**에러 코드 정의:**

| HTTP Status | Error Code | 설명 |
|---|---|---|
| 400 | `VALIDATION_ERROR` | 입력값 검증 실패 |
| 401 | `UNAUTHORIZED` | 토큰 없음 또는 만료 |
| 403 | `FORBIDDEN` | 권한 없음 (다른 테넌트 접근 시도) |
| 404 | `NOT_FOUND` | 리소스 없음 |
| 409 | `CONFLICT` | 중복 데이터 |
| 413 | `FILE_TOO_LARGE` | 업로드 파일 초과 (20MB) |
| 422 | `PLAN_LIMIT_EXCEEDED` | 요금제 한도 초과 |
| 429 | `RATE_LIMIT_EXCEEDED` | API 호출 한도 초과 |
| 500 | `INTERNAL_ERROR` | 서버 내부 오류 |

> **구현 (2026-10-27, 전체 API 통일):** 모든 API 오류가 위 형식으로 응답한다 (`app/core/errors.py`). 엔드포인트는 `HTTPException` 을 그대로 쓰고 공통 처리기가 바꾼다 — `detail` 이 코드(`"NOT_FOUND"`)면 코드 + 한국어 기본 문구, 문장이면 그 문장 + 상태별 코드, `{code, message, field}` 객체면 그대로. 입력 검증 실패는 FastAPI 기본 422 대신 **400 `VALIDATION_ERROR`**(첫 오류 `field` · 한국어 문구, 전체는 `details`), 요청 한도 초과(slowapi)는 429, 처리하지 못한 예외는 내부 정보 없이 500. 응답 헤더(`WWW-Authenticate` · `Retry-After`)는 유지. 업무 코드(`TOO_MANY_FILES` · `INVALID_CONTEXT` · `RECAPTCHA_FAILED` 등)는 그대로 `code` 로 나간다. 프론트는 `error.message` 를 보여주고(관리자 `pickErrorMessage` · 슈퍼 어드민 `apiErrorMessage`), 필드 오류는 `error.details` 로 폼에 표시(`applyFieldErrors`).

---

### 5.2 인증 API

#### POST /auth/login
관리자 로그인

**Request:**
```json
{
  "email": "admin@hospital.com",
  "password": "hashed_or_plain",
  "tenant_slug": "oo-hospital"
}
```

**Response 200:**
```json
{
  "success": true,
  "data": {
    "access_token": "eyJhbGciOiJIUzI1NiJ9...",
    "token_type": "Bearer",
    "expires_in": 900,
    "user": {
      "id": "usr_uuid",
      "email": "admin@hospital.com",
      "role": "TENANT_ADMIN",
      "tenant_id": "ten_uuid",
      "tenant_name": "OO의원"
    }
  }
}
```
※ Refresh Token은 HttpOnly Cookie로 별도 발급

#### POST /auth/refresh
Access Token 갱신. Refresh Token은 Cookie에서 자동 추출.

**Response 200:** access_token 새로 발급

#### POST /auth/logout
Refresh Token 쿠키 삭제 + Redis 블랙리스트 등록

**구현 메모 (T-043-B):** `POST /auth/refresh` 응답에 내 정보(`user`)를 포함해 첫 화면의 `/auth/me` 왕복을 없앴다.

---

### 5.3 섹션/콘텐츠 API

#### GET /sections
현재 테넌트의 섹션 목록 조회

**Response 200:** `data` 는 섹션 배열. 각 항목은 아래 형식
```json
{
  "id": "sec_uuid_1",
  "tenant_id": "ten_uuid",
  "section_type": "HERO_BANNER",
  "label": "메인 비주얼",
  "display_order": 0,
  "is_active": true,
  "page_key": "home",
  "settings": [
    { "field_key": "main_title", "field_value": "강남 최고의 통증의학과, OO의원", "value_type": "STRING", "is_sample": false },
    { "field_key": "cta_style", "field_value": "filled", "value_type": "STRING", "is_sample": false },
    { "field_key": "cta_new_tab", "field_value": "false", "value_type": "STRING", "is_sample": false }
  ],
  "created_at": "2026-05-24T14:23:00Z",
  "updated_at": "2026-05-24T14:23:00Z"
}
```

#### GET /sections/limits · POST /sections · DELETE /sections/{id}
요금제 한도 · 추가할 수 있는 종류 조회, 섹션 추가 · 소프트 삭제 (T-037-A). FREE · BASIC 은 추가 · 삭제 불가.

#### PATCH /sections/{id}
섹션 수정 (부분 업데이트)

**Request:**
```json
{
  "label": "메인 비주얼",
  "is_active": true,
  "settings": [
    { "field_key": "main_title", "field_value": "새로운 타이틀", "value_type": "STRING" }
  ]
}
```

**Validation Rules:**
| 필드 | 최대 길이 | 서버 검사 | 비고 |
|---|---|---|---|
| main_title | 40자 | 예 | 공백 포함 |
| sub_copy | 80자 | 예 | 바뀐 칸만 검사 (T-127) |
| cta_text | 20자 | 예 | 바뀐 칸만 검사 (T-127) |
| cta_url | 200자 | 예 | 주소 안전 검사 + 글자 수, 바뀐 칸만 검사 (T-127) |

#### PATCH /sections/order
섹션 순서 일괄 변경

**Request:**
```json
{
  "sections": [
    { "id": "sec_uuid_1", "display_order": 0 },
    { "id": "sec_uuid_3", "display_order": 1 },
    { "id": "sec_uuid_2", "display_order": 2 }
  ]
}
```

#### PATCH /sections/{id}/toggle
섹션 활성화/비활성화

**Request:**
```json
{ "is_active": false }
```

**구현 메모 — 섹션 설정 값:**
- `cta_style`(`filled` · `outline`) · `cta_new_tab` (T-088-A)
- `mobile_hidden`(true / false 로 정리, 다른 값 400) · `mobile_image_url`(주소 검사). 메인 슬라이더는 슬라이드별 `mobile_image_url` (T-037-D · T-037-E)
- 목록 칸 안의 `*_url` 도 주소를 검사한다 — 위험한 주소는 400 + 몇 번째 항목인지 (관리자 저장 · 편집 모드 저장, T-037-E)

**구현 메모 — 공통 설정 API (T-036-A · T-036-B):**
- `GET/PUT /api/v1/site-settings` — 생략 = 그대로, `""` = 지우기. 전화 · 이메일 · 사업자번호 형식과 글자 수를 검사(400 + 칸 이름), 사업자번호는 `123-45-67890` 으로 정리, 저장 시 홈페이지 캐시 비움. 공개 사이트 응답에 `site_settings` 포함.
- `GET/PUT /api/v1/site-settings/menu` — 지금 템플릿의 기본 메뉴(테마형: 노출 중인 홈 섹션 / 코드형: 템플릿 페이지) + 저장값. 지금 템플릿에 없는 key · 중복은 400, 이름 20자, 빈 이름 = 기본 이름. 다른 템플릿용 저장값은 남겨 템플릿을 되돌리면 다시 쓴다.

---

### 5.4 파일 업로드 API

#### POST /upload/image
이미지 업로드 및 자동 최적화

**Request:** `multipart/form-data`
| 필드 | 타입 | 설명 |
|---|---|---|
| file | File | 이미지 파일 (JPG/PNG/WebP/GIF) |
| context | string | 사용 위치 (`hero`, `gallery`, `intro`, `services`, `team`, `portfolio`, `seo`, `site`) |
| section_id | string | 연결할 섹션 ID |

**Response 200:**
```json
{
  "success": true,
  "data": {
    "id": "file_uuid",
    "url": "https://cdn.cms.com/ten_uuid/hero/uuid.webp",
    "original_size_kb": 8192,
    "optimized_size_kb": 340,
    "width": 1920,
    "height": 1080,
    "format": "webp"
  }
}
```

**처리 파이프라인:**
```
multipart → FastAPI UploadFile → Pillow 최적화 처리 → MinIO 업로드 → DB 기록 → CDN URL 반환
```

> **스토리지 공개 범위:** 버킷 안 파일(`{tenant_id}/{context}/…` 업로드 · 갤러리 · 썸네일 · `templates/…` 샘플)은 모두 공개 홈페이지 이미지라 버킷 전체 익명 읽기(`s3:GetObject`)를 허용한다. 목록 조회(`ListBucket`)는 허용하지 않고, 파일 이름은 UUID. 버킷 생성 · 정책은 `scripts/init_minio.py`(설정값 사용, 여러 번 실행해도 안전) — 이전 정책은 쓰지 않는 `public/*` 경로만 열려 있어 업로드 이미지가 403 이었다 (2026-10-27 수정)

**Pillow 이미지 처리 설정:**
```python
# app/services/image.py
from PIL import Image
import io

def optimize_image(file_bytes: bytes) -> tuple[bytes, dict]:
    """이미지 최적화: 리사이즈 + WebP 변환"""
    original_size = len(file_bytes)

    with Image.open(io.BytesIO(file_bytes)) as img:
        # EXIF 기반 회전 보정
        img = ImageOps.exif_transpose(img)

        # RGBA → RGB 변환 (WebP 투명도 이슈 방지)
        if img.mode in ("RGBA", "P"):
            img = img.convert("RGB")

        # 비율 유지, 최대 1920px (원본보다 확대 금지)
        img.thumbnail((1920, 1920), Image.LANCZOS)

        # WebP 변환 (quality 82 = 용량/품질 최적 균형)
        output = io.BytesIO()
        img.save(output, format="WEBP", quality=82, optimize=True)
        optimized_bytes = output.getvalue()

    return optimized_bytes, {
        "original_size": original_size,
        "optimized_size": len(optimized_bytes),
        "width": img.width,
        "height": img.height,
        "format": "webp"
    }
```

**구현 메모:**
- `context` 추가: `site`(로고 · 파비콘, T-036-A) · `seo`(공유 이미지, T-037-C) — 둘은 `section_id` 없이 올리고, 섹션 용도는 `section_id` 필수(400). 30일 미사용 이미지 정리는 `seo_settings.og_image_url` 을 사용 중으로 본다.
- `GET /api/v1/billing/storage` — 사용량 · 요금제 한도 bytes (업로드 한도 검사와 같은 계산, T-037-C).

---

### 5.5 문의 API

#### GET /inquiries
문의 목록 조회 (페이지네이션)

**Query Parameters:**
| 파라미터 | 타입 | 기본값 | 설명 |
|---|---|---|---|
| page | integer | 1 | 페이지 번호 |
| limit | integer | 20 | 페이지당 개수 (최대 100) |
| status | string | all | `PENDING`, `IN_PROGRESS`, `DONE` |
| inquiry_type | string | all | `GENERAL`, `CONSULT`, `RESERVATION`, `PARTNERSHIP`, `SYMPTOM` |
| is_read | boolean | - | 읽음 여부 |
| search | string | - | 검색어 |

| from_date | date | - | 접수 시작일 YYYY-MM-DD (한국 날짜) |
| to_date | date | - | 접수 종료일 YYYY-MM-DD (그날 전체 포함) |

시작일이 종료일보다 늦으면 400. `GET /inquiries/export` 도 같은 기간 조건을 받는다 (T-127).

**Response 200:**
```json
{
  "success": true,
  "data": {
    "total": 47,
    "page": 1,
    "limit": 20,
    "items": [
      {
        "id": "inq_uuid",
        "inquiry_type": "CONSULT",
        "name": "홍길동",
        "phone": "010-1234-5678",
        "email": "hong@email.com",
        "message": "허리 통증이 3주째...",
        "status": "PENDING",
        "admin_memo": null,
        "created_at": "2026-05-24T14:23:11Z",
        "updated_at": "2026-05-24T14:23:11Z"
      }
    ]
  }
}
```

#### GET /inquiries/{id} · PATCH /inquiries/{id} · DELETE /inquiries/{id} · GET /inquiries/export
문의 상태 변경 및 메모 저장

**Request:**
```json
{
  "status": "IN_PROGRESS",
  "admin_memo": "5/25 오전에 콜백 예정"
}
```

#### POST /api/public/inquiries?tenant_slug={slug} (인증 불필요)
홈페이지에서 고객 문의 제출

**Request:**
```json
{
  "inquiry_type": "CONSULT",
  "name": "홍길동",
  "phone": "010-1234-5678",
  "email": "hong@email.com",
  "message": "허리 통증 관련 문의드립니다."
}
```

**Validation:**
- phone: 한국 휴대폰 번호 정규식 `^01[016789]-?\d{3,4}-?\d{4}$`
- message: 10자 이상 1,000자 이하
- 스팸 방지: reCAPTCHA v3 (score ≥ 0.5) + IP 기준 1분 3회 제한

**Response 200:**
```json
{
  "success": true,
  "data": { "inquiry_id": "inq_uuid", "message": "문의가 접수되었습니다." }
}
```

**문의 접수 후 사이드 이펙트:**
1. DB INSERT
2. 테넌트 알림 설정 확인
3. 알림톡/SMS 발송 트리거 (비동기 큐)
4. SSE로 관리자 대시보드에 실시간 알림

---

### 5.6 SNS 설정 API

#### GET /sns-settings
현재 SNS 연동 설정 조회

#### PUT /sns-settings
SNS 설정 전체 저장

**Request:**
```json
{
  "instagram_url": "https://instagram.com/my_hospital",
  "kakao_url": "https://pf.kakao.com/_xAbCdE",
  "facebook_url": null,
  "youtube_url": null,
  "blog_url": null,
  "naver_url": null,
  "show_in_footer": true,
  "show_floating": true,
  "floating_position": "BOTTOM_RIGHT"
}
```

알림 수신 설정은 별도 API `GET/PUT /notification-settings`, `POST /notification-settings/test` 를 쓴다.

#### POST /sns-settings/test-url
URL 유효성 테스트

**Request:** `{ "url": "https://instagram.com/my_hospital" }`  
**Response:** `{ "valid": true, "status_code": 200, "response_time_ms": 234 }`

**구현 메모 — 노출 위치 (T-038-A):** 조회 · 저장 · 공개 사이트 응답에 `show_in_footer` · `show_floating` · `floating_position`(`BOTTOM_RIGHT` · `BOTTOM_LEFT`) 포함. 채널 수 한도는 저장 후 **주소가 있는** 채널 수로 확인한다. 코드형 템플릿은 SNS 설정을 쓰지 않는다.

---

### 5.7 SEO API

#### GET /seo-settings

#### PUT /seo-settings
**Request:**
```json
{
  "meta_title": "강남 통증의학과 OO의원 - 비수술 관절·척추 치료",
  "meta_description": "강남역 2번 출구 도보 3분...",
  "keywords": ["강남 통증의학과", "허리 비수술", "관절 치료"],
  "og_image_url": "https://...",
  "robots_txt": "User-agent: *\nAllow: /",
  "google_analytics_id": "G-XXXXXXX",
  "naver_site_verification": "...",
  "google_site_verification": "..."
}
```

**구현 메모 — 소셜 · 대표 주소 · 검색 노출 (T-129):**
- `og_title`(60자) · `og_description`(200자) — 비어 있으면 검색용 제목 · 설명을 쓴다.
- `canonical_url` — `https://` 주소만, 빈 값은 지우기. 메인은 그 주소, 서브 페이지는 경로를 붙인다 (`https://a.com/about`). 회원 화면에는 넣지 않는다.
- `robots` — `index,follow`(기본) · `noindex,follow` · `index,nofollow` · `noindex,nofollow`. 테마형 · 코드형 공통 메타 태그. `robots_txt` 와는 별개 칸.
- 저장은 보낸 칸만 바꾸고, `null` 은 지운다 (이전에는 `null` 을 무시해 칸을 비울 수 없었다).

**구현 메모 — 대표 키워드 (T-040-A):**
- `PUT /api/v1/seo-settings` 의 `keywords` — 공백 정리 · 빈 값 · 중복 제거, 최대 5개 · 1개 30자(넘으면 400), 생략 = 그대로, `[]` = 모두 지움.
- BASIC 이 키워드를 바꾸면 422 `PLAN_LIMIT_EXCEEDED`. 요금제를 내려도 저장된 키워드는 지우지 않고 계속 쓴다.
- `GET /api/v1/seo-settings/limits` — 허용 여부 · 개수 · 글자 수 (요금제 판단은 서버).
- 공개 응답 → JSON-LD `keywords`, 요청에 키워드가 없는 AI 문구 추천에도 쓴다.

---

## 6. 데이터베이스 스키마 설계

**DBMS:** PostgreSQL 17  
**Encoding:** UTF-8  
**Timezone:** Asia/Seoul  
**명명 규칙:** snake_case, 복수형 테이블명

### 6.1 ERD 개요

```
tenants (1) ──< users (N)
tenants (1) ──< sections (N)
tenants (1) ──  site_settings (1)     ← 사업체 공통 정보 · 상단 메뉴
tenants (1) ──  sns_channel_settings (1)
tenants (1) ──< inquiries (N)
tenants (1) ──< site_analytics (N)
tenants (1) ──< notification_settings (1)
tenants (1) ──< seo_settings (1)
inquiries (1) ──< inquiry_attachments (N)
```

---

### 6.2 핵심 테이블 DDL

#### tenants (테넌트 마스터)

```sql
CREATE TABLE tenants (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug            VARCHAR(100) UNIQUE NOT NULL,  -- URL 식별자 (예: oo-hospital)
  name            VARCHAR(200) NOT NULL,
  template_type   VARCHAR(20) NOT NULL
                  CHECK (template_type IN ('HOSPITAL','PENSION','RESTAURANT','STARTUP','GENERAL')),
  plan_type       VARCHAR(20) NOT NULL DEFAULT 'BASIC'
                  CHECK (plan_type IN ('BASIC','STANDARD','PREMIUM')),
  plan_expires_at TIMESTAMPTZ,
  custom_domain   VARCHAR(255),                  -- 연결된 커스텀 도메인
  is_active       BOOLEAN NOT NULL DEFAULT true,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_tenants_slug ON tenants(slug);
CREATE INDEX idx_tenants_is_active ON tenants(is_active);
```

#### users (관리자 계정)

```sql
-- 실제 스키마 기준 (2026-11-04 대조)
CREATE TABLE users (
  id                       UUID NOT NULL DEFAULT gen_random_uuid(),
  tenant_id                UUID,
  email                    VARCHAR(255) NOT NULL,
  password_hash            VARCHAR(255) NOT NULL,
  role                     VARCHAR(50) NOT NULL DEFAULT 'TENANT_ADMIN',
  last_login_at            TIMESTAMPTZ,
  is_active                BOOLEAN NOT NULL DEFAULT true,
  created_at               TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at               TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at               TIMESTAMPTZ,
  totp_secret              VARCHAR(64),
  totp_enabled             BOOLEAN NOT NULL DEFAULT false,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, email)
);

CREATE INDEX idx_users_tenant_id ON users(tenant_id);
CREATE INDEX idx_users_email ON users(email);

-- RLS 적용
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
CREATE POLICY users_tenant_isolation ON users
  USING (tenant_id = current_setting('app.current_tenant_id', true)::uuid
         OR current_setting('app.is_super_admin', true) = 'true');
```

#### sections (섹션 정의)

```sql
CREATE TABLE sections (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  section_type    VARCHAR(50) NOT NULL,
                  -- HERO_BANNER, INTRO, SERVICES, GALLERY,
                  -- RESERVATION, CONTACT, MAP, PORTFOLIO, TEAM, FAQ
  label           VARCHAR(100) NOT NULL,          -- 관리자 표시명
  display_order   SMALLINT NOT NULL DEFAULT 0,
  is_active       BOOLEAN NOT NULL DEFAULT true,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_sections_tenant_order ON sections(tenant_id, display_order);

ALTER TABLE sections ENABLE ROW LEVEL SECURITY;
CREATE POLICY sections_tenant_isolation ON sections
  USING (tenant_id = current_setting('app.current_tenant_id', true)::uuid);
```

#### section_settings (섹션 콘텐츠 - Key-Value)

```sql
-- 실제 스키마 기준 (2026-11-04 대조)
CREATE TABLE section_settings (
  id                       UUID NOT NULL DEFAULT gen_random_uuid(),
  tenant_id                UUID NOT NULL,
  section_id               UUID NOT NULL,
  field_key                VARCHAR(100) NOT NULL,
  field_value              TEXT,
  value_type               VARCHAR(20) NOT NULL DEFAULT 'STRING',
  created_at               TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at               TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  is_sample                BOOLEAN NOT NULL DEFAULT false,
  PRIMARY KEY (id),
  UNIQUE (section_id, field_key)
);

CREATE INDEX idx_section_settings_section ON section_settings(section_id);

ALTER TABLE section_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY section_settings_tenant_isolation ON section_settings
  USING (tenant_id = current_setting('app.current_tenant_id', true)::uuid);
```

**section_settings 데이터 예시 (HERO_BANNER):**

| section_id | field_key | field_value | value_type |
|---|---|---|---|
| sec_uuid | main_title | 강남 최고의 통증의학과 | STRING |
| sec_uuid | sub_copy | 비수술적 치료로... | STRING |
| sec_uuid | bg_image_url | https://cdn.../hero.webp | URL |
| sec_uuid | cta_text | 온라인 상담하기 | STRING |
| sec_uuid | cta_url | /contact | STRING |
| sec_uuid | cta_style | filled | STRING |
| sec_uuid | cta_new_tab | false | STRING |

`value_type` 은 `STRING` · `RICH_TEXT` 등 문자열이며 DB CHECK 제약은 없다.

#### inquiries (문의 데이터)

```sql
-- 실제 스키마 기준 (2026-11-04 대조)
CREATE TABLE inquiries (
  id                       UUID NOT NULL DEFAULT gen_random_uuid(),
  tenant_id                UUID NOT NULL,
  inquiry_type             VARCHAR(50) NOT NULL DEFAULT 'GENERAL',
  name                     VARCHAR(100) NOT NULL,
  phone                    VARCHAR(20) NOT NULL,
  email                    VARCHAR(255),
  message                  TEXT NOT NULL,
  status                   VARCHAR(50) NOT NULL DEFAULT 'PENDING',
  is_read                  BOOLEAN NOT NULL DEFAULT false,
  created_at               TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at               TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at               TIMESTAMPTZ,
  admin_memo               TEXT,
  ip_address               VARCHAR(45),
  user_agent               VARCHAR(500),
  is_notified              BOOLEAN NOT NULL DEFAULT false,
  subject                  VARCHAR(200),
  is_board                 BOOLEAN NOT NULL DEFAULT false,
  is_secret                BOOLEAN NOT NULL DEFAULT false,
  password_hash            VARCHAR(255),
  answer                   TEXT,
  answered_at              TIMESTAMPTZ,
  reserved_date            DATE,
  reserved_time            VARCHAR(5),
  member_id                UUID,
  detail                   JSONB NOT NULL DEFAULT '{}',
  PRIMARY KEY (id)
);

-- 값 제약 (마이그레이션 0034, T-131)
-- tenants.template_type: HOSPITAL · PENSION · RESTAURANT · STARTUP · GENERAL (RESTAURANT 는 0082, T-301)
-- tenants.plan_type: FREE · BASIC · STANDARD · PREMIUM
-- users.role: SUPER_ADMIN · TENANT_ADMIN · TENANT_VIEWER
-- inquiries.inquiry_type: GENERAL · CONSULT · RESERVATION · PARTNERSHIP · SYMPTOM
-- inquiries.status: PENDING · IN_PROGRESS · DONE · SPAM
CREATE INDEX idx_inquiries_tenant_status ON inquiries(tenant_id, status);
CREATE INDEX idx_inquiries_tenant_created ON inquiries(tenant_id, created_at DESC);

ALTER TABLE inquiries ENABLE ROW LEVEL SECURITY;
CREATE POLICY inquiries_tenant_isolation ON inquiries
  USING (tenant_id = current_setting('app.current_tenant_id', true)::uuid);
```

#### sns_channel_settings (SNS 연동)

```sql
CREATE TABLE sns_channel_settings (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       UUID NOT NULL UNIQUE,     -- 테넌트당 1행
  kakao_url       VARCHAR(500),
  instagram_url   VARCHAR(500),
  facebook_url    VARCHAR(500),
  youtube_url     VARCHAR(500),
  blog_url        VARCHAR(500),
  naver_url       VARCHAR(500),
  show_in_footer  BOOLEAN NOT NULL DEFAULT true,
  show_floating   BOOLEAN NOT NULL DEFAULT true,
  floating_position VARCHAR(20) NOT NULL DEFAULT 'BOTTOM_RIGHT'
                  CHECK (floating_position IN ('BOTTOM_RIGHT','BOTTOM_LEFT')),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE sns_channel_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY sns_settings_tenant_isolation ON sns_channel_settings
  USING (tenant_id = current_setting('app.current_tenant_id', true)::uuid);
```

#### notification_settings (알림 설정)

```sql
-- 실제 스키마 기준 (2026-11-04 대조)
CREATE TABLE notification_settings (
  id                       UUID NOT NULL DEFAULT gen_random_uuid(),
  tenant_id                UUID NOT NULL,
  alimtalk_enabled         BOOLEAN NOT NULL DEFAULT false,
  sms_enabled              BOOLEAN NOT NULL DEFAULT false,
  email_enabled            BOOLEAN NOT NULL DEFAULT false,
  recipient_phone          VARCHAR(20),
  recipient_email          VARCHAR(255),
  created_at               TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at               TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  monthly_kakao_count      INTEGER NOT NULL DEFAULT 0,
  monthly_reset_at         DATE NOT NULL DEFAULT CURRENT_DATE,
  PRIMARY KEY (id),
  UNIQUE (tenant_id)
);
```

#### seo_settings (SEO 메타 설정)

```sql
-- 실제 스키마 기준 (2026-11-04 대조)
CREATE TABLE seo_settings (
  id                       UUID NOT NULL DEFAULT gen_random_uuid(),
  tenant_id                UUID NOT NULL,
  meta_title               VARCHAR(200),
  meta_description         VARCHAR(500),
  og_image_url             VARCHAR(500),
  og_title                 VARCHAR(60),
  og_description           VARCHAR(200),
  canonical_url            VARCHAR(500),
  robots                   VARCHAR(20) NOT NULL DEFAULT 'index,follow',
  robots_txt               TEXT,
  google_analytics_id      VARCHAR(50),
  naver_site_verification  VARCHAR(100),
  created_at               TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at               TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  google_site_verification VARCHAR(100),
  keywords                 VARCHAR(30)[] NOT NULL DEFAULT '{}'[],
  PRIMARY KEY (id),
  UNIQUE (tenant_id)
);
```

#### site_analytics (방문 통계)

```sql
-- 실제 스키마 기준 (2026-11-04 대조)
CREATE TABLE site_analytics (
  id                       UUID NOT NULL DEFAULT gen_random_uuid(),
  tenant_id                UUID NOT NULL,
  date                     DATE NOT NULL,
  page_views               INTEGER NOT NULL DEFAULT 0,
  unique_visitors          INTEGER NOT NULL DEFAULT 0,
  bounce_rate              DOUBLE PRECISION,
  avg_session_duration     INTEGER,
  created_at               TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at               TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  mobile_views             INTEGER NOT NULL DEFAULT 0,
  referrers                JSONB NOT NULL DEFAULT '{}',
  PRIMARY KEY (id),
  UNIQUE (tenant_id, date)
);

CREATE INDEX idx_analytics_tenant_date ON site_analytics(tenant_id, date DESC);
```

> 수집 (T-297): 콘텐츠 성과 이벤트가 조회를 셀 때 함께 올린다 — 위 대시보드 구현 메모 참조. `date` 는 한국 날짜, `bounce_rate` · `avg_session_duration` 은 아직 채우지 않는다.

#### uploaded_files (파일 메타데이터)

```sql
-- 실제 스키마 기준 (2026-11-04 대조)
CREATE TABLE uploaded_files (
  id                       UUID NOT NULL DEFAULT gen_random_uuid(),
  tenant_id                UUID NOT NULL,
  file_name                VARCHAR(255) NOT NULL,
  file_url                 VARCHAR(500) NOT NULL,
  file_size                INTEGER NOT NULL,
  mime_type                VARCHAR(100) NOT NULL,
  uploaded_by              UUID,
  created_at               TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at               TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  thumbnail_url            VARCHAR(500),
  PRIMARY KEY (id)
);

-- 스토리지 사용량 조회용
CREATE INDEX idx_files_tenant ON uploaded_files(tenant_id);
```

#### site_settings (사업체 공통 정보 — T-036-A · T-036-B)

```sql
-- 마이그레이션 0030 · 0031 · 0059(T-222 기본정보 확장), RLS 적용, 테넌트당 1행
CREATE TABLE site_settings (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       UUID NOT NULL UNIQUE,
  phone           VARCHAR(20),
  email           VARCHAR(255),
  address         VARCHAR(200),
  address_detail  VARCHAR(100),
  hours_weekday   VARCHAR(100),
  hours_saturday  VARCHAR(100),
  hours_note      VARCHAR(200),
  parking         VARCHAR(200),
  ceo             VARCHAR(50),
  business_number VARCHAR(12),
  logo_url        VARCHAR(500),
  favicon_url     VARCHAR(500),
  -- T-222: 사이트명 · 회사명 · 통신판매업 · 업태 · 종목 · 고객센터 · 팩스 · 우편번호 · 임시 운영 안내 · 개인정보 보호책임자 · 문의 이메일 · 저작권
  site_name VARCHAR(100), company_name VARCHAR(100), mail_order_number VARCHAR(50),
  business_type VARCHAR(50), business_item VARCHAR(100), cs_phone VARCHAR(20), fax VARCHAR(20),
  postal_code VARCHAR(10), hours_temp_note VARCHAR(200), privacy_officer VARCHAR(50),
  privacy_email VARCHAR(255), copyright VARCHAR(200),
  weekly_hours    JSONB,        -- {mon..sun: {status, open, close, break_start, break_end}}, 비면 hours_weekday · hours_saturday
  hidden_fields   JSONB,        -- 숨긴 공개 항목 묶음 키, 비면 모두 공개 (사이트 관리 기획서 3장)
  menu_items      JSONB,        -- 예전 방식 [{key, label, visible}] + T-223 템플릿별 트리 {scope, nodes, known} (사이트 관리 기획서 4장)
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

#### policy_versions · consent_records (약관 버전 · 동의 기록 — T-224)

```sql
-- 마이그레이션 0060, RLS 적용, 해지 사업체 파기 대상
CREATE TABLE policy_versions (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id     UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  kind          VARCHAR(20) NOT NULL,   -- terms | privacy
  version       INTEGER NOT NULL,       -- 문서마다 1, 2, 3 …
  status        VARCHAR(20) NOT NULL,   -- draft | scheduled | published | archived
  body          TEXT NOT NULL,
  summary       VARCHAR(500),           -- 변경 내용 요약 (공개 · 예약에 필수)
  effective_at  TIMESTAMPTZ,            -- 시행일 (예약 · 공개)
  published_at  TIMESTAMPTZ,
  archived_at   TIMESTAMPTZ,
  created_by    UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, kind, version)
);
-- 문서마다 공개본 하나 · 작업 중(draft · scheduled) 하나 (부분 유니크 인덱스)

CREATE TABLE consent_records (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id          UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  kind               VARCHAR(20) NOT NULL,      -- terms | privacy
  policy_version_id  UUID REFERENCES policy_versions(id) ON DELETE SET NULL,  -- 기본 문안이면 NULL
  version            INTEGER,
  subject_type       VARCHAR(20) NOT NULL,      -- member | board_post | inquiry
  subject_id         UUID,
  agreed             BOOLEAN NOT NULL,
  source             VARCHAR(50) NOT NULL,      -- member_join · member_join_social · board_write · inquiry · consult_board
  created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

#### ai_reports (AI 월간 리포트 — T-073-A)

```sql
-- 마이그레이션 0028, RLS 적용
CREATE TABLE ai_reports (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       UUID NOT NULL,
  period          DATE NOT NULL,
  kind            VARCHAR(10) NOT NULL CHECK (kind IN ('AUTO','MANUAL')),
  source          VARCHAR(10) NOT NULL CHECK (source IN ('ai','rule')),
  summary         TEXT NOT NULL,
  metrics         JSONB NOT NULL,
  strengths       JSONB NOT NULL,
  improvements    JSONB NOT NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

#### gallery_items · inquiry_attachments · member_social_accounts

```sql
-- 실제 스키마 기준 (2026-11-04 대조)
CREATE TABLE gallery_items (
  id                       UUID NOT NULL DEFAULT gen_random_uuid(),
  tenant_id                UUID NOT NULL,
  section_id               UUID NOT NULL,
  file_id                  UUID NOT NULL,
  image_url                VARCHAR(500) NOT NULL,
  storage_key              VARCHAR(500) NOT NULL,
  caption                  VARCHAR(200),
  display_order            INTEGER NOT NULL DEFAULT 0,
  created_at               TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at               TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (id)
);

CREATE TABLE inquiry_attachments (
  id                       UUID NOT NULL DEFAULT gen_random_uuid(),
  tenant_id                UUID NOT NULL,
  inquiry_id               UUID NOT NULL,
  file_url                 VARCHAR(500) NOT NULL,
  file_name                VARCHAR(255) NOT NULL,
  file_size                INTEGER NOT NULL,
  created_at               TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at               TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (id)
);

CREATE TABLE member_social_accounts (
  id                       UUID NOT NULL DEFAULT gen_random_uuid(),
  tenant_id                UUID NOT NULL,
  member_id                UUID NOT NULL,
  provider                 VARCHAR(20) NOT NULL,
  provider_user_id         VARCHAR(200) NOT NULL,
  email                    VARCHAR(255),
  created_at               TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at               TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at               TIMESTAMPTZ,
  PRIMARY KEY (id)
);
```

### 6.3 데이터 보관 정책

| 데이터 | BASIC | STANDARD | PREMIUM | 비고 |
|---|---|---|---|---|
| 문의 데이터 | 30일 후 삭제 | 180일 후 삭제 | 영구 보관 | 배치 job 매일 02:00 실행 |
| 업로드 파일 | 1GB 한도 | 5GB 한도 | 20GB 한도 | 초과 시 업로드 차단 |
| 방문 통계 | 3개월 | 12개월 | 36개월 | |
| 문의 접수 IP · 브라우저 정보 | 90일 후 삭제 | 90일 후 삭제 | 90일 후 삭제 | 스팸 판단용, 배치 job 매일 02:15. 관리자 화면 · 내보내기에 노출하지 않음 (T-128) |

---

## 7. 핵심 기능 상세 구현 가이드

### 7.1 카카오 알림톡 발송

**사전 조건:**
- 카카오 비즈니스 채널 개설 (카카오 파트너스 가입 필요)
- 알림톡 템플릿 심사 완료 (심사 기간 3~7 영업일)
- 네이버 클라우드 Simple & Easy Notification Service (SENS) API 사용 권장

**알림톡 템플릿 (심사 제출용):**
```
[#{사이트명}] 새 문의 접수 알림

#{이름} 고객님께서 #{문의유형} 문의를 남겨주셨습니다.

📞 연락처: #{연락처}
🕐 접수시각: #{접수시각}

[관리자 페이지에서 확인하기]
```

**문의 답장 템플릿 `INQUIRY_REPLY_V1` (심사 제출용, T-203):**
```
[#{사이트명}] 문의 답변 안내

#{이름}님, 남겨주신 문의에 답변드립니다.

#{답변}
```
- 사전 조건: 사업자등록 → 카카오톡 채널 비즈니스 인증 (사업자 없이는 알림톡 불가). 문자(SENS SMS)는 개인 번호로도 가능.

**발송 로직 (비동기 큐):**

```python
# app/workers/notification.py  (Celery 태스크)
from celery import shared_task
from app.services.notification import NotificationService
from app.db.session import get_sync_session

@shared_task(
    bind=True,
    max_retries=3,
    default_retry_delay=2,  # 초 (지수 백오프: 2, 4, 8초)
    autoretry_for=(Exception,),
    retry_backoff=True
)
def send_inquiry_alert(self, tenant_id: str, inquiry_id: str):
    """문의 접수 알림 비동기 발송 태스크"""
    with get_sync_session() as db:
        service = NotificationService(db)
        settings = service.get_notification_settings(tenant_id)
        inquiry  = service.get_inquiry(inquiry_id)

        # 플랜별 월 발송 한도 확인
        service.check_monthly_limit(tenant_id, settings)

        kakao_success = False
        if settings.use_kakao and settings.kakao_phone:
            kakao_success = service.send_kakao_alimtalk(
                to=settings.kakao_phone,
                template_code="INQUIRY_ALERT_V1",
                variables={
                    "사이트명": settings.tenant_name,
                    "이름": inquiry.name,
                    "문의유형": service.translate_type(inquiry.type),
                    "연락처": service.mask_phone(inquiry.phone),  # 010-****-5678
                    "접수시각": service.format_kr_time(inquiry.created_at),
                }
            )
            if kakao_success:
                service.increment_monthly_count(tenant_id)

        # 카카오 실패 시 SMS 대체 발송
        if settings.use_sms and not kakao_success:
            service.send_sms(
                to=settings.sms_phone,
                message=f"[{settings.tenant_name}] 새 문의: {inquiry.name} ({inquiry.phone})"
            )

        service.mark_notified(inquiry_id)


# app/api/routers/inquiries.py  (문의 접수 엔드포인트)
@router.post("/", status_code=201)
async def create_inquiry(body: InquiryCreate, tenant_id: str):
    inquiry = await inquiry_service.create(tenant_id, body)

    # Celery 비동기 큐에 알림 태스크 추가 (논블로킹)
    send_inquiry_alert.apply_async(
        args=[str(tenant_id), str(inquiry.id)],
        countdown=0  # 즉시 실행
    )

    # Redis Pub/Sub으로 SSE 실시간 알림 전송
    await redis.publish(
        f"tenant:{tenant_id}:new_inquiry",
        json.dumps({"type": "NEW_INQUIRY", "inquiry_id": str(inquiry.id)})
    )

    return {"inquiry_id": str(inquiry.id), "message": "문의가 접수되었습니다."}
```

### 7.2 섹션 순서 변경 (낙관적 업데이트)

```javascript
// React 컴포넌트 (DnD Kit 사용)
const SectionList = () => {
  const [sections, setSections] = useState(initialSections);

  const handleDragEnd = async (event) => {
    const { active, over } = event;
    if (active.id === over.id) return;

    // 1. UI 즉시 업데이트 (낙관적)
    const oldIndex = sections.findIndex(s => s.id === active.id);
    const newIndex = sections.findIndex(s => s.id === over.id);
    const reordered = arrayMove(sections, oldIndex, newIndex);
    setSections(reordered);

    // 2. API 비동기 저장
    try {
      await api.patch('/sections/order', {
        order: reordered.map((s, idx) => ({ id: s.id, order: idx + 1 }))
      });
      toast.success('순서가 저장되었습니다.');
    } catch (err) {
      // 3. 실패 시 원래 순서로 롤백
      setSections(sections);
      toast.error('순서 저장에 실패했습니다. 다시 시도해주세요.');
    }
  };
  
  // ... DndContext, SortableContext 렌더링
};
```

### 7.3 실시간 문의 알림 (SSE)

```python
# app/api/routers/notifications.py
import asyncio, json
from fastapi import APIRouter, Depends
from fastapi.responses import StreamingResponse
from app.core.redis import get_redis
from app.core.auth import get_current_user

router = APIRouter()

@router.get("/stream")
async def notification_stream(
    current_user = Depends(get_current_user),
    redis = Depends(get_redis)
):
    """SSE: 실시간 문의 알림 스트림"""
    tenant_id = str(current_user.tenant_id)
    channel   = f"tenant:{tenant_id}:new_inquiry"

    async def event_generator():
        pubsub = redis.pubsub()
        await pubsub.subscribe(channel)
        try:
            while True:
                # Redis 메시지 폴링
                message = await pubsub.get_message(ignore_subscribe_messages=True)
                if message:
                    yield f"data: {message['data'].decode()}

"

                # 30초마다 heartbeat (Nginx 커넥션 타임아웃 방지)
                await asyncio.sleep(0.5)
                yield ": heartbeat

"

        except asyncio.CancelledError:
            # 클라이언트 연결 종료 시 구독 해제
            await pubsub.unsubscribe(channel)
            await pubsub.close()

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",   # Nginx 버퍼링 비활성화
        }
    )
```

**구현 메모 — 보기 전용 계정 (T-130):** `TENANT_VIEWER` 는 테넌트 API 를 조회만 한다. `api/v1/router.py` 의 공통 검사(`require_tenant_write`)가 쓰기 요청을 403 으로 막으므로 새 API 도 자동 적용된다 (본인 로그인 · 로그아웃, 공지 읽음 표시, 개인 화면 설정 `/me/preferences/` (T-181)는 예외). 관리자 화면은 안내를 띄우고 입력칸 · 저장 버튼을 잠그며(회원 예약 처리 버튼 · 템플릿 적용 · 롤백 · 색상 조정 · AI 추천 포함, 템플릿 미리보기는 가능), 홈페이지에서는 편집 모드 버튼이 없다. 계정은 슈퍼 어드민 테넌트 상세에서 추가한다. 다른 사업체 계정으로 홈페이지를 볼 때도 편집 모드 · 글쓰기 · 수정 버튼과 초안 복구 안내가 나오지 않고, 그 사업체의 로그인 화면에서 다시 로그인할 수 있다 (T-144).

**구현 메모 (T-043-A):** 기다리는 메시지가 없으면 keepalive 를 20초마다 1번만 보낸다. 예전에는 쉬지 않고 보내 2초에 약 230KB 가 나갔다. 대시보드는 첫 화면을 그린 뒤 연결한다.

---

## 8. 비기능 요구사항 (NFR)

### 8.1 성능 목표

| 항목 | 목표값 | 측정 방법 |
|---|---|---|
| 관리자 페이지 초기 로드 | ≤ 2초 (LCP) | Lighthouse |
| API 응답 시간 (P95) | ≤ 300ms | APM 모니터링 |
| 이미지 최적화 처리 | ≤ 5초 (20MB 기준) | 서버 로그 |
| 알림톡 발송 지연 | ≤ 30초 (문의 접수 후) | 큐 모니터링 |
| 동시 접속 테넌트 | ≥ 500 | 부하 테스트 |

**구현 결과 — 관리자 화면 (T-043-A · T-043-B):** Lighthouse 모바일 · 로그인 상태 기준으로 관리자 10개 화면 모두 성능 90 이상 · 접근성 100 · 화면 밀림(CLS) 0.1 미만 (대시보드 91, 로컬 측정). 측정은 `apps/admin` 의 `pnpm lighthouse`.

### 8.2 보안 요구사항

| 항목 | 요구사항 |
|---|---|
| 비밀번호 저장 | bcrypt rounds=12 |
| SQL Injection | Parameterized Query 필수 (ORM 사용 권장) |
| XSS | 모든 사용자 입력 Sanitize (DOMPurify) |
| CSRF | SameSite=Strict Cookie + CORS origin 화이트리스트 |
| 파일 업로드 | MIME 타입 검증 (magic bytes 기반) + 확장자 검증 |
| Rate Limiting | IP당 API 100req/min, 업로드 10req/min |
| 민감 정보 | 연락처 로그 마스킹 (`010-****-5678`) |
| HTTPS | 전 구간 강제 (HSTS 적용) |

### 8.3 가용성 및 장애 대응

- **목표 가용성:** 99.5% (월 3.6시간 허용 다운타임)
- **데이터 백업:** PostgreSQL WAL + 일 1회 전체 스냅샷 → S3 보관 (30일)
- **장애 대응:** 알림톡 발송 실패 시 SMS 자동 대체 발송
- **CDN:** 이미지는 CloudFront/Cloudflare 통해 전세계 배포, 원본 서버 부하 감소

---

## 9. 개발 환경 및 기술 스택

### 9.1 기술 스택 상세

> **검증 기준:** 정식(stable) 릴리즈 버전 + React 19 호환 확인 완료 기준으로 선정 (2026-05-24 기준)

#### 프론트엔드 (모노레포: pnpm workspaces)

| 앱/패키지 | 기술 | 버전 | 포트 | React 19 호환 | 선택 이유 |
|---|---|---|---|---|---|
| **apps/admin** (관리자) | React | **19.x** | 3001 | ✅ 정식 | SPA로 충분, 빠른 개발 |
| | Vite | **7.x** | | ✅ | 최신 빌드 툴, HMR 최적화 |
| | TypeScript | **5.9.x** | | ✅ | 최신 안정 버전 |
| | TailwindCSS | **4.x** | | ✅ | Vite 플러그인 통합, 설정 대폭 간소화 |
| | **@dnd-kit/react** | **0.4.x** | | ⚠️ | 유일한 예외: 0.x지만 React 19 대응 공식 버전. `--legacy-peer-deps` 설치 |
| | TanStack Query | **5.x** | | ✅ | React 19 완전 호환 확인 |
| | Zustand | **5.x** | | ✅ | React 19 peer dependency 공식 지원 |
| **apps/client** (고객 홈) | Next.js | **15.x** | 3000 | ✅ | React 19 기본 탑재, SSR/SEO 필수 |
| | TypeScript | **5.9.x** | | ✅ | |
| | TailwindCSS | **4.x** | | ✅ | |
| **packages/ui** | React 공통 컴포넌트 | - | - | ✅ | 어드민·클라이언트 공유 |
| **packages/types** | TypeScript 인터페이스 | - | - | ✅ | API 타입 프론트-백 공유 |

> **⚠️ @dnd-kit/react 설치 방법:**
> ```bash
> pnpm add @dnd-kit/react @dnd-kit/helpers --legacy-peer-deps
> ```
> 0.x 버전이지만 현재 React 19 대응 유일한 공식 옵션. API 변경 가능성이 있으므로 버전 고정 권장.
> 대안: 섹션 순서 변경이 단순 리스트 정렬이므로 `mousedown` + 상태 배열 교체로 직접 구현도 고려 가능.

#### 백엔드 (Python)

| 계층 | 기술 | 버전 | 선택 이유 |
|---|---|---|---|
| **웹 프레임워크** | FastAPI | **0.115.x** | 자동 OpenAPI 문서, async 네이티브, Pydantic v2 통합 |
| **데이터 검증** | Pydantic | **2.x** | 요청/응답 타입 검증, 직렬화, 성능 개선 |
| **ORM** | SQLAlchemy | **2.x** | 성숙한 생태계, async 지원, RLS 호환 |
| **DB 마이그레이션** | Alembic | **1.x** | SQLAlchemy 공식 마이그레이션 툴 |
| **비동기 작업 큐** | Celery | **5.x** | 알림톡/AI 작업 비동기 처리, Redis 브로커 |
| **이미지 최적화** | Pillow | **11.x** | WebP 변환, 리사이즈, 최신 안정 버전 |
| **AI 연동** | LangChain / OpenAI SDK | **최신** | AI Manager 코드베이스 공유 |
| **런타임** | Python | **3.13** | 최신 안정 버전, 성능 개선 |
| **패키지 관리** | Poetry | **2.x** | 의존성 고정, 가상환경 통합 |
| **ASGI 서버** | Uvicorn + Gunicorn | **최신** | 프로덕션 멀티워커 배포 |

#### 인프라 / 데이터베이스 / 모니터링

| 계층 | 기술 | 버전 | 선택 이유 |
|---|---|---|---|
| **데이터베이스** | PostgreSQL | **17** | 최신 안정, RLS·JSONB·UUID 기본 지원 |
| **캐시/큐/PubSub** | Redis | **8.x** | Celery 브로커 + SSE Pub/Sub + 세션 캐시 |
| **스토리지** | MinIO / AWS S3 | **최신** | S3 호환, 자체 호스팅 가능 |
| **컨테이너** | Docker + Docker Compose | **최신** | 개발 환경 통합 |
| **프로덕션 배포** | AWS ECS / Fargate | | 컨테이너 오케스트레이션 |
| **API Gateway** | Nginx | **1.28** | SSL, 라우팅, Rate Limiting |
| **에러 추적** | Sentry | **최신** | Python + JS 통합 지원 |
| **메트릭** | Grafana + Prometheus | **최신** | 서버/API 모니터링 |

### 9.2 개발 환경 설정

**모노레포 디렉토리 구조:**

```
cms-project/
├── apps/
│   ├── admin/               ← React 19 + Vite (관리자 페이지)
│   │   ├── src/
│   │   ├── vite.config.ts
│   │   └── package.json
│   ├── client/              ← Next.js 15 (고객 홈페이지)
│   │   ├── app/
│   │   ├── next.config.ts
│   │   └── package.json
│   └── backend/             ← FastAPI (Python)
│       ├── app/
│       │   ├── api/         ← 라우터 (routers/)
│       │   ├── models/      ← SQLAlchemy 모델
│       │   ├── schemas/     ← Pydantic 스키마
│       │   ├── services/    ← 비즈니스 로직
│       │   ├── workers/     ← Celery 태스크
│       │   └── main.py
│       ├── alembic/         ← DB 마이그레이션
│       ├── pyproject.toml   ← Poetry 의존성
│       └── Dockerfile
├── packages/
│   ├── ui/                  ← 공통 React 컴포넌트
│   └── types/               ← 공통 TypeScript 타입
├── docker-compose.yml
└── pnpm-workspace.yaml
```

**로컬 개발 환경 초기 설정:**

```bash
# 전제 조건: Docker, Node.js 22.x (모노레포 프론트 빌드용), pnpm, Python 3.13, Poetry 2.x

# 1. 저장소 클론
git clone https://github.com/company/cms-project.git
cd cms-project

# 2. 프론트엔드 의존성 설치 (모노레포 전체)
pnpm install

# 3. 백엔드 의존성 설치
cd apps/backend
poetry install
cd ../..

# 4. 환경변수 설정
cp apps/backend/.env.example apps/backend/.env
cp apps/admin/.env.example apps/admin/.env.local
cp apps/client/.env.example apps/client/.env.local

# 5. 인프라 실행 (PostgreSQL, Redis, MinIO)
docker compose up -d postgres redis minio

# 6. DB 마이그레이션 및 초기 데이터 시드
cd apps/backend
poetry run alembic upgrade head
poetry run python scripts/seed.py
poetry run python scripts/init_minio.py   # 이미지 버킷 + 공개 읽기 정책
cd ../..

# 7. 개발 서버 전체 실행
# 터미널 1: 백엔드
cd apps/backend && poetry run uvicorn app.main:app --reload --port 8000

# 터미널 2: 관리자 프론트
cd apps/admin && pnpm dev          # :3001

# 터미널 3: 고객 홈페이지
cd apps/client && pnpm dev         # :3000

# 터미널 4: Celery 워커 (알림/AI 작업)
cd apps/backend && poetry run celery -A app.workers worker --loglevel=info
```

### 9.3 환경변수 목록

**apps/backend/.env:**

```env
# 서버
ENVIRONMENT=development
BACKEND_PORT=8000
ALLOWED_ORIGINS=http://localhost:3000,http://localhost:3001

# 데이터베이스
DATABASE_URL=postgresql+asyncpg://cms_user:password@localhost:5432/cms_db
DATABASE_URL_SYNC=postgresql://cms_user:password@localhost:5432/cms_db  # Alembic용

# Redis
REDIS_URL=redis://localhost:6379/0
CELERY_BROKER_URL=redis://localhost:6379/1
CELERY_RESULT_BACKEND=redis://localhost:6379/2

# JWT
JWT_SECRET=your-super-secret-key-min-32chars
JWT_ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=15
REFRESH_TOKEN_EXPIRE_DAYS=7

# MinIO / S3
MINIO_ENDPOINT=localhost:9000
MINIO_ACCESS_KEY=minioadmin
MINIO_SECRET_KEY=minioadmin
MINIO_BUCKET=cms-media
MINIO_SECURE=false
CDN_BASE_URL=http://localhost:9000/cms-media

# 카카오 알림톡 (네이버 클라우드 SENS)
NCLOUD_ACCESS_KEY=your-ncloud-access-key
NCLOUD_SECRET_KEY=your-ncloud-secret-key
NCLOUD_SENS_SERVICE_ID=ncp:sms:xxx
KAKAO_CHANNEL_ID=xxx
KAKAO_TEMPLATE_CODE_INQUIRY=INQUIRY_ALERT_V1

# AI Manager 연동
OPENAI_API_KEY=sk-xxx
AI_BASE_URL=                               # OpenAI 호환 주소, 비우면 OpenAI (T-251 — 개발 시험만 Gemini)
AI_MODEL=gpt-4o-mini                       # 모델 이름
AI_MANAGER_BASE_URL=http://localhost:9000  # AI Manager 서비스 URL
AI_AUTO_CLASSIFY=true                      # 문의 자동 분류 활성화

# reCAPTCHA
RECAPTCHA_SECRET_KEY=your-secret-key

# Sentry
SENTRY_DSN=https://xxx@sentry.io/xxx
```

**apps/admin/.env.local:**

```env
VITE_API_BASE_URL=http://localhost:8000/api
VITE_SENTRY_DSN=https://xxx@sentry.io/xxx
```

**apps/client/.env.local:**

```env
NEXT_PUBLIC_API_BASE_URL=http://localhost:8001/api
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

---

## 10. 오픈 이슈 및 결정 필요 사항

| # | 이슈 | 옵션 A | 옵션 B | 결정 기한 | 담당 |
|---|---|---|---|---|---|
| 1 | 방문자 통계 수집 방식 | 자체 수집 (Nginx 로그 파싱) | GA4 Reporting API 연동 | 1주차 | 백엔드 |
| 2 | 이미지 CDN | AWS CloudFront | Cloudflare CDN | 1주차 | 인프라 |
| 3 | 카카오 알림톡 채널 | 자체 비즈채널 개설 | 네이버 클라우드 SENS 위탁 | 즉시 | PM |
| 4 | 섹션 유형 추가 기준 | 요청 기반 추가 | 초기 고정 세트 (8종) | 2주차 | 전체 |
| 5 | 인스타그램 API 연동 | Instagram Basic Display API | URL 유효성만 확인 | 2주차 | 프론트 |
| 6 | BASIC 플랜 섹션 수 제한 | 서버에서 강제 차단 | 프론트 UI만 제한 | 1주차 | 백엔드 |

### 10.1 코드 대조 결과 (2026-11-04)

대조에서 찾은 항목은 모두 처리했다 — PREMIUM 189,000원 · FREE 내부용 유지(T-126), 문의 기간 필터 · 섹션 글자 수(T-127), 문의 IP · 브라우저 정보(T-128), SEO 칸(T-129), TENANT_VIEWER(T-130), DB 값 제약 · 문의 인덱스(T-131). 4장 화면과 13~16장은 10.2 에서 대조했다.


### 10.2 나머지 코드 대조 결과 (2026-11-04, 4장 · 13~16장 · T-132)

코드를 읽어 확인했고 운영 환경에서 재현하지는 않았다. **고치지 않은 상태** — 처리하면 이 표에서 뺀다.

**오픈 전 필수** (번호는 고정 — 처리: #1 · #4 · #8 T-134, #3 · #14 T-136, #2 · #10 T-137, #9 T-138, #15 공지 관리 T-139)

| # | 기획 | 지금 코드 | 영향 |
|---|---|---|---|
| 5 | 15.2 · 15.7 D+30 데이터 완전 삭제 | ✅ **처리 (T-198, 2026-11-11 결정)** — 해지는 구독 기간 끝 + 30일, 정지(체험 종료 카드 없음 · 결제 실패)는 + 90일. 7일 전 예고 메일, 예고 뒤 7일이 지나야 매일 03:15 실제 삭제. 결제 · 요금제 변경 기록 · 구독(빌링키 제외) · 사업체 이름 · 해지일은 전자상거래법 5년 보관. 그 사이 다시 결제하면 건너뜀. CLAUDE.md 6 예외 | 5년 지난 결제 기록 정리는 후속 |
| 6 | 15.2 · 15.4 카카오 · 삭제 메일 | 구독 안내 메일은 T-134. 데이터 삭제 예고(7일 전) · 완료 메일은 T-198 로 처리. 만료 안내 카카오 알림톡은 아직 없다 | 카카오 안내만 누락 |
| 7 | 16.3 약관 [보기] | ✅ **처리 (T-200 · T-224 버전 · 동의 기록)** — 관리자 "약관 · 방침"에서 이용약관 · 개인정보처리방침을 쓰고 고친다(비어 있으면 사업체 정보 · 요금제 · 보관 기간을 채운 기본 문안). 홈페이지 `/{slug}/terms` · `/privacy`(테마형 · dyna), 푸터 링크, 가입(공통 · dyna) · 상담 · 예약의 [보기] | 🧑 기본 문안은 예시 — 오픈 전 법률 확인 |

**기능이 동작하지 않음 · 화면 누락**

| # | 기획 | 지금 코드 |
|---|---|---|
| 11 | 15.2 사이트 접근 차단 | ✅ **처리 (T-201)** — 차단된 사이트는 모든 주소에서 "홈페이지를 잠시 쉬고 있어요" 안내(사업체 이름 · 대표 전화, 검색 제외). 없는 주소 · 파기된 사업체는 그대로 404. 관리자 로그인 · 미리보기는 그대로 |
| 12 | 14.1 · 14.2 템플릿 관리 · SA-02 · SA-06 | ~~슈퍼 어드민에 템플릿 관리 화면 없음~~ (T-208 처리 — 공개 · 숨김, 이름 · 플랜 · 색 수정, 새 테마형 추가). ~~SA-02 만료일 · 방문자 · 문의 수 칸 · 업종 필터 · 정렬~~ (T-205 처리 — 방문자 · 문의는 최근 30일). SA-06 [유예처리] 없음 |
| 13 | AD-02 · AD-03 · AD-04 · AD-08 | AD-02 ~~[미리보기]~~ (T-206 처리 — 섹션 편집 저장 바, 저장 전 내용을 홈페이지 모습으로 10분) · 이미지 원본 보존 없음. AD-03 ~~수신 번호 [인증]~~ (T-204 처리 — 문자 인증, 새 번호는 인증해야 저장). AD-04 ~~페이지당 개수 · [새로고침] · 상태별 건수~~ (T-202 처리 — 상태 탭 건수 · 새로고침과 기준 시각 · 페이지당 10/20/50/100), ~~[알림톡으로 답장]~~ (T-203 처리 — test 모드, 실제 발송은 사업자등록 · 알림톡 틀 검수 뒤 키만 넣으면 됨). ~~AD-08 카드 [삭제]~~ (T-207 처리 — 자동 결제 중에는 삭제 불가, 카드사 · 끝 4자리 표시) |


---

## 11. 템플릿 선택 시스템 (Multi-Template Architecture)

### 11.1 개념 설계

고객(테넌트 어드민)이 코드 없이 홈페이지 디자인 전체를 교체할 수 있는 시스템.
**핵심 원칙: 템플릿 전환 시 콘텐츠(텍스트·이미지)는 100% 유지, 디자인(색상·폰트·레이아웃)만 교체.**
> 예외: 고객이 명시적으로 "샘플로 교체"를 고른 경우만 콘텐츠를 템플릿 샘플로 바꾼다 (11.8). 처음 적용할 때는 템플릿 샘플 콘텐츠로 시작한다.
> 템플릿은 공용 컴포넌트를 쓰는 **테마형**과 전용 마크업·스타일(SCSS 또는 Tailwind)을 쓰는 **코드형**이 있다 (11.7).

```
템플릿 = CSS 변수 세트 + 섹션 레이아웃 구조 JSON

[템플릿 A → 템플릿 B 전환 시]
  ✅ 유지: 메인 타이틀, 서브 카피, 이미지, 문의 데이터
  🔄 교체: 색상 팔레트, 폰트 조합, 섹션 레이아웃 구조, 애니메이션 스타일
```

### 11.2 기본 제공 템플릿 목록 (업종별 초기 세트)

| 템플릿 ID | 템플릿명 | 추천 업종 | 디자인 컨셉 | 레이아웃 특징 |
|---|---|---|---|---|
| `TPL_MODERN_MINIMAL` | 모던 미니멀 | 스타트업, IT | 여백 중심, 다크/라이트 | 풀스크린 히어로 + 카드 그리드 |
| `TPL_WARM_TRUST` | 따뜻한 신뢰감 | 병원, 한의원 | 웜톤, 부드러운 곡선 | 사이드 텍스트 + 이미지 분할 |
| `TPL_NATURE_FRESH` | 자연 프레시 | 펜션, 카페, 식당 | 그린 계열, 자연 소재 | 매거진형 풀블리드 이미지 |
| `TPL_PROFESSIONAL` | 프로페셔널 | 법무사, 세무사, 컨설팅 | 네이비·골드, 격식체 | 좌측 사이드바 + 본문 |
| `TPL_VIBRANT_YOUTH` | 바이브런트 | 학원, 미용실, 피트니스 | 강렬한 원색, 역동적 | 비대칭 그리드 + 강조 타이포 |
| `TPL_CLEAN_SHOP` | 클린 쇼핑 | 소매점, 온라인몰 | 화이트 베이스, 상품 중심 | 상품 갤러리 + 플로팅 CTA |

> 초기 6종 제공, 이후 사용자 요청 기반으로 분기별 2종씩 추가 예정.

### 11.3 템플릿 데이터 구조

#### TypeScript 인터페이스 (`packages/types/template.ts`)

```typescript
export interface Template {
  id: string                          // "TPL_MODERN_MINIMAL"
  name: string                        // "모던 미니멀"
  description: string                 // 템플릿 설명
  thumbnail_url: string               // 관리자 선택 화면용 미리보기 이미지
  preview_url: string                 // 전체 미리보기 URL
  industry_tags: TemplateIndustry[]   // 추천 업종 태그
  css_variables: CSSVariableSet       // 색상·폰트 변수
  section_layout: SectionLayoutConfig // 섹션 기본 구조
  is_premium: boolean                 // STANDARD 이상 플랜 전용 여부
  created_at: string
}

export interface CSSVariableSet {
  // 색상
  color_primary: string       // "#2563eb"
  color_secondary: string     // "#64748b"
  color_accent: string        // "#f59e0b"
  color_background: string    // "#ffffff"
  color_surface: string       // "#f8fafc"
  color_text_primary: string  // "#0f172a"
  color_text_secondary: string // "#64748b"

  // 폰트
  font_heading: string        // "'Noto Sans KR', sans-serif"
  font_body: string           // "'Noto Sans KR', sans-serif"
  font_size_base: string      // "16px"
  font_weight_heading: string // "700"

  // 형태
  border_radius_base: string  // "8px"
  border_radius_card: string  // "16px"
  shadow_card: string         // "0 4px 24px rgba(0,0,0,0.08)"

  // 간격
  spacing_section: string     // "120px"
  spacing_container: string   // "1200px"
}

export interface SectionLayoutConfig {
  hero_style: 'fullscreen' | 'split' | 'centered' | 'magazine'
  card_style: 'grid' | 'list' | 'masonry' | 'carousel'
  nav_style: 'sticky' | 'transparent' | 'sidebar'
  footer_style: 'minimal' | 'full' | 'centered'
}

export type TemplateIndustry =
  | 'HOSPITAL' | 'PENSION' | 'STARTUP'
  | 'RESTAURANT' | 'SHOP' | 'EDUCATION' | 'GENERAL'
```

### 11.4 DB 스키마 추가

#### templates (템플릿 마스터)

```sql
-- 실제 스키마 기준 (2026-11-04 대조) — 코드형 칸은 11.10
CREATE TABLE templates (
  id                       UUID NOT NULL DEFAULT gen_random_uuid(),
  template_type            VARCHAR(50) NOT NULL,
  name                     VARCHAR(100) NOT NULL,
  description              TEXT,
  thumbnail_url            VARCHAR(500),
  css_variables            JSONB NOT NULL DEFAULT '{}',
  section_layouts          JSONB NOT NULL DEFAULT '[]',
  is_active                BOOLEAN NOT NULL DEFAULT true,
  created_at               TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at               TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  min_plan                 VARCHAR(50) NOT NULL DEFAULT 'BASIC',
  PRIMARY KEY (id),
  UNIQUE (code)
);

-- 테넌트별 커스터마이징 오버라이드 저장
CREATE TABLE tenant_template_overrides (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       UUID UNIQUE NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  template_id     VARCHAR(50) NOT NULL REFERENCES templates(id),
  -- 고객이 커스터마이징한 CSS 변수 (원본 템플릿에서 변경된 값만 저장)
  css_overrides   JSONB NOT NULL DEFAULT '{}',
  applied_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 템플릿 변경 이력 (롤백용)
-- 실제 스키마 기준 (2026-11-04 대조) — content_snapshot 은 11.10
CREATE TABLE template_change_history (
  id                       UUID NOT NULL DEFAULT gen_random_uuid(),
  tenant_id                UUID NOT NULL,
  template_id              UUID NOT NULL,
  changed_by               UUID,
  before_css               JSONB,
  after_css                JSONB NOT NULL DEFAULT '{}',
  changed_at               TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (id)
);

CREATE INDEX idx_template_history_tenant ON template_change_history(tenant_id, changed_at DESC);
```

### 11.5 API 스펙

#### GET /templates
사용 가능한 템플릿 목록 조회

**Query Parameters:**
| 파라미터 | 타입 | 설명 |
|---|---|---|
| industry | string | 업종 필터 (`HOSPITAL`, `PENSION` 등) |
| plan | string | 현재 플랜 (`BASIC`이면 is_premium=false만 반환) |

**Response 200:**
```json
{
  "success": true,
  "data": {
    "current_template_id": "TPL_WARM_TRUST",
    "templates": [
      {
        "id": "TPL_MODERN_MINIMAL",
        "name": "모던 미니멀",
        "thumbnail_url": "https://cdn.../tpl_modern_thumb.webp",
        "preview_url": "https://preview.cms.com/tpl/modern-minimal",
        "industry_tags": ["STARTUP", "HOSPITAL"],
        "is_premium": false,
        "is_current": false
      }
    ]
  }
}
```

#### POST /templates/apply
템플릿 적용 (콘텐츠 유지, 디자인만 교체)

**Request:**
```json
{
  "template_id": "TPL_MODERN_MINIMAL",
  "content_mode": "keep"      // keep(기본, 콘텐츠 보존) | replace_with_sample (11.8 — 확인 모달 필수)
}
```

**처리 순서:**
1. 현재 상태 스냅샷 → `template_change_history` INSERT (롤백 대비)
2. `tenant_template_overrides` UPSERT (css_overrides 초기화)
3. `tenants.template_type` 업데이트
4. CDN 캐시 퍼지 트리거
5. 응답 반환

**Response 200:**
```json
{
  "success": true,
  "data": {
    "applied_template_id": "TPL_MODERN_MINIMAL",
    "rollback_available": true,
    "rollback_expires_at": "2026-05-31T14:23:00Z"  // 7일간 롤백 가능
  }
}
```

#### POST /templates/rollback
이전 템플릿으로 롤백

#### PATCH /templates/customize
CSS 변수 개별 커스터마이징 (색상 피커, 폰트 선택)

**Request:**
```json
{
  "css_overrides": {
    "color_primary": "#e53e3e",
    "font_heading": "'Pretendard', sans-serif"
  }
}
```

### 11.6 화면 설계 (AD-06: 템플릿 선택기)

**URL:** `/admin/templates`

```
┌────────────────────────────────────────────────────────────────────┐
│  템플릿 선택                                                         │
│  디자인을 바꿔도 입력하신 내용(텍스트·이미지)은 그대로 유지됩니다.     │
├──────────────────────────────────────────────────────────────────┤
│  필터: [전체▾]  [병원 추천] [펜션 추천] [스타트업 추천]               │
│                                                                    │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐             │
│  │  [미리보기]   │  │  [미리보기]   │  │  [미리보기]   │             │
│  │  썸네일 이미지│  │  썸네일 이미지│  │  썸네일 이미지│             │
│  │              │  │              │  │  🔒 STANDARD │             │
│  ├──────────────┤  ├──────────────┤  ├──────────────┤             │
│  │ ✅ 현재 적용  │  │ 모던 미니멀   │  │ 바이브런트    │             │
│  │ 따뜻한 신뢰감 │  │              │  │ (업그레이드 필요)│            │
│  │ [전체 미리보기]│  │[전체 미리보기]│  │[전체 미리보기]│             │
│  │              │  │ [이 템플릿    │  │              │             │
│  │              │  │  적용하기]    │  │              │             │
│  └──────────────┘  └──────────────┘  └──────────────┘             │
│                                                                    │
│  ┌─── 현재 템플릿 커스터마이징 ─────────────────────────────────┐   │
│  │  메인 색상   [🎨 색상 피커: #c8553d        ]                 │   │
│  │  강조 색상   [🎨 색상 피커: #f59e0b        ]                 │   │
│  │  제목 폰트   [DRP: Noto Sans KR ▾         ]                 │   │
│  │  본문 폰트   [DRP: Noto Sans KR ▾         ]                 │   │
│  │                          [기본값으로 초기화] [변경 저장]      │   │
│  └──────────────────────────────────────────────────────────────┘  │
│                                                                    │
│  이전 템플릿으로 돌아가기: [↩ 롤백 가능 - 3일 후 만료]               │
└────────────────────────────────────────────────────────────────────┘
```

**"전체 미리보기" 동작:**
- 별도 탭으로 `https://preview.cms.com/{tenant_slug}?tpl={template_id}` 오픈
- 실제 테넌트 콘텐츠 + 선택한 템플릿 CSS 조합으로 렌더링
- 쿠키/세션 없이 공개 접근 가능 (미리보기 전용 엔드포인트)

### 11.7 코드형 템플릿 & 스타일링 방식 선택 (Template Engine)

> **추가일:** 2026-10-25 — 디자인 목업(`docs/mockups/design-templates/dyna`)을 실제 테넌트 홈페이지에 입히기 위한 확장.

기존 6종(11.2)은 **공용 섹션 컴포넌트 + CSS 변수만 교체**하는 "테마형" 템플릿이다.
여기에 템플릿마다 **자기 마크업·스타일을 갖는 "코드형" 템플릿**을 추가하고, 스타일 작성 방식을 템플릿 단위로 고른다.

| 구분 | 테마형 (기존) | 코드형 (신규) |
|---|---|---|
| 마크업 | 공용 `components/sections/*` | 템플릿 전용 `templates/{key}/components/*` |
| 스타일 | Tailwind + CSS 변수 | `styling: 'scss'` 또는 `'tailwind'` 중 선택 |
| 바뀌는 범위 | 색상·폰트 | 색상·폰트 + 레이아웃·마크업·애니메이션 전체 |
| 예시 | `TPL_WARM_TRUST` 등 6종 | `TPL_DYNA` (목업 이식, 이름은 오픈 이슈 #25) |

> **이름 규칙 (2026-12-11, T-313):** 코드형 템플릿 코드 · 폴더 이름에는 업종 단어(HOSPITAL · RESTAURANT 등)를 쓰지 않는다 — 브랜드형 이름(`TPL_DYNA` · `dyna`, `TPL_OLIVA` · `oliva`). 어느 업종에 추천할지는 `template_type` 으로만 정한다(다이나 = GENERAL 범용, 올리바 = RESTAURANT). 옛 이름 `TPL_HOSPITAL_A` · `TPL_RESTAURANT_OLIVA` 와 저장된 샘플 이미지 주소는 마이그레이션 0085 가 바꾼다.

> **판매 목록 (2026-12-11, T-312):** 판매는 코드형만 — 관리자 템플릿 화면(AD-06)과 AI 템플릿 추천은 코드형만 보여 주고, 지금 쓰는 테마형은 목록에 남긴다. 목록 API · 테마형 적용 · 슈퍼 어드민 관리는 그대로.

#### 디렉토리 구조 (`apps/client`)

```
apps/client/templates/
├── registry.ts                  ← 템플릿 키 → 매니페스트·컴포넌트 지연 로드 맵
├── shared/                      ← 모든 템플릿이 지키는 계약 · 공용 화면
│   ├── contracts.ts             ← 섹션 props·페이지 props 타입
│   ├── Template*.tsx            ← 인라인 편집 래퍼 재사용 (섹션 12)
│   ├── board/ · member/         ← 게시판 · 방문자 회원 화면 (T-302, 모든 코드형 템플릿 공용)
│   ├── policy/ · popup/         ← 약관 문서 · 관리자 팝업 + popupGate (T-302)
│   ├── connect/                 ← 연결 섹션 화면 CONTENT_LIST · BOARD_LATEST (T-304, dyna 에서 옮김)
│   └── styles/                  ← 공용 화면 SCSS(board · member · policy · popup · connect) · _mixins · _breakpoints · 아이콘 축소본
├── dyna/                  ← 코드형 · SCSS (목업 이식)
│   ├── manifest.ts              ← TemplateManifest
│   ├── sample-content.ts        ← 처음 적용 시 넣을 샘플 문구·이미지 (11.8)
│   ├── components/              ← Header · HeroSlider · BrandIntro … (목업 partial 1:1)
│   └── styles/                  ← 목업 SCSS (BEM 클래스 유지)
├── oliva/            ← 코드형 · SCSS · 음식점 업종 (T-303 메인 · T-304 서브, 목업 oliva)
└── {다른 키}/                   ← 코드형 · Tailwind 도 같은 구조 (styles/ 대신 클래스 직접 사용)
```

#### TemplateManifest (`packages/types/template.ts` 추가)

```typescript
export interface TemplateManifest {
  key: string                       // 'dyna'
  id: string                        // 'TPL_DYNA' (templates.id)
  renderer: 'theme' | 'code'        // 테마형(공용 컴포넌트) | 코드형(전용 컴포넌트)
  styling: 'tailwind' | 'scss'      // 코드형일 때 스타일 작성 방식
  version: string                   // '1.0.0' — 샘플 콘텐츠·마크업 변경 추적
  pages: TemplatePage[]             // 이 템플릿이 제공하는 페이지 (11.9)
  sections: SectionType[]           // 지원 섹션 타입 — 없는 타입은 렌더링 생략 + 관리자에 '미지원' 표시
  css_variables: CSSVariableSet     // 기본 토큰 (11.3 과 동일 키)
}
```

#### 공통 계약 (스타일 방식과 무관하게 지킬 것)

1. **데이터 계약 동일:** 모든 템플릿 컴포넌트는 같은 `SectionProps`(섹션 settings)를 받는다. 관리자 편집(AD-02)·인라인 편집(12)·AI 어시스턴트(13)는 템플릿 종류를 몰라도 동작한다.
2. **토큰 이름 동일:** 색·폰트·모서리는 `--color-primary`, `--font-heading`, `--border-radius-base` 등 `theme.ts` KEY_MAP 의 CSS 변수만 읽는다. SCSS 템플릿도 색상 값을 하드코딩하지 않고 `var(--…)` 를 쓴다 → AD-06 색상 피커가 두 방식 모두에 적용된다. (외부 브랜드 고정색 — 카카오/네이버 버튼 등 — 만 예외)
3. **스타일 격리 (필수, 두 겹):**
   - 템플릿 스타일은 전부 `[data-template="{key}"]` 루트 아래로 스코프한다. 페이지 루트에 `data-template` 속성을 렌더링한다.
   - 템플릿 컴포넌트·스타일은 `registry.ts` 에서 템플릿별 동적 import 로 나눠, 해당 테넌트가 쓰는 템플릿 청크만 내려받는다.
   - Tailwind 의 preflight(기본 초기화)는 `@layer base` 에 두고 SCSS 템플릿 스타일은 그보다 뒤 레이어(`@layer template`)에 둬서 덮어쓰기 순서를 고정한다.
4. **편집 가능 요소:** 텍스트·이미지는 `EditableText` / `EditableImage` 로 감싼다 (BEM 클래스는 `className` 으로 그대로 전달).
5. **접근성·반응형 기준은 목업 그대로:** 1440 / 390 폭에서 가로 스크롤 없음, 키보드 조작 가능.

6. **공용 화면 (T-302):** 게시판 · 회원 · 약관 · 팝업은 `templates/shared` 의 화면과 SCSS 를 모든 코드형 템플릿이 함께 쓴다. 템플릿은 자기 `_scoped.scss` 에서 `shared/styles/{board,member,policy,popup,connect}/*` 를 `@use` 하고, 공용 화면이 기대하는 `.page-container` · `.sr-only` 와 아이콘 축소본(`shared/styles/remixicon-subset.css`)을 준비한다. 색 · 글꼴은 위 2번 CSS 변수로 템플릿마다 달라진다. 공용 폴더는 특정 템플릿 폴더를 불러오지 않는다 (테스트로 검사).

7. **oliva (T-303):** 템플릿 코드 `TPL_OLIVA`, 업종 RESTAURANT, 전용 라우트 `app/(code)/tpl-oliva`. 메인 11개 섹션 = HERO_SLIDER(아치형 사진 `hero_photos` · 인용 글, 팝업 · 편집 · 움직임 줄이기면 멈춤) · CONTENT_BLOCK `layout`(service-bar · menu-showcase · handmade-story · seasonal-table · wine-selection · space-gallery · guest-review) · INTRO · RESERVATION(날짜 · 시간 · 인원 → 예약 페이지로 `date · time · guests`) · MAP(사업체 주소 · 전화 · 운영 시간이 먼저, SNS 는 주소가 있는 것만). 목업 변수(--color-bg 등)는 공통 토큰(--color-primary 등)에서 받아 관리자 색상 설정이 적용된다.
   - **서브 페이지 (T-304):** 상단 메뉴 = 우리의 이야기(story) · 메뉴(menu) · 공간(space) · 오시는 길(location) · 소식(notice), 예약 · 문의(reservation)는 메뉴 대신 헤더 [테이블 예약] 버튼 · 메인 예약 띠 · 서브 예약 안내로 들어간다. 지금 페이지 메뉴는 밑줄(aria-current), 좁은 화면 드로어는 이탈리아어 이름을 함께.
   - 각 페이지 = SUB_HERO(`variant`: 없음 · menu(카테고리 바로가기) · panorama · reservation · plain) + CONTENT_BLOCK `layout` + 끝에 예약 안내(`reservation-cta`) · 오시는 길(MAP). 배치: 이야기 story-intro · kitchen-story · season-story · story-moments / 메뉴 menu-signature · menu-carte(이어진 같은 묶음끼리 모아 두 개씩 한 줄, 묶음 원어 이름이 바로가기 id, 이름 끝 '†' 는 제안 메뉴 표시) · drink-list · course-feature · dining-guide / 공간 space-materials · seat-cards · light-time · photo-collection / 오시는 길 map-detail(사업체 주소 · 전화 · 운영 시간이 먼저, 주소로 네이버 · 카카오 지도) · transit-guide · visit-checklist / 예약 booking-steps · visit-faq. 관리자 '섹션 추가'에는 배치 이름(`section_manage.LAYOUT_LABELS`)으로 보인다.
   - **예약 · 문의 폼 (BOARD `board=reservation`):** [예약 신청] = `inquiry_type=RESERVATION` + 날짜 · 시간(섹션 `times`) · `detail.guests`(섹션 `min_guests`~`max_guests`) · `detail.occasion`(음식점 문의 칸, T-301) — 로그인한 방문자는 회원 예약(식사)으로 연결. 요청사항이 비면 예약 내용을 접수 내용으로 적는다. [일반 문의] = `GENERAL` + 제목 · 내용(10자 이상). 메인 예약 띠의 `?date=&time=&guests=` 를 미리 채운다. 오른쪽 안내의 전화 · 영업시간은 사업체 정보가 먼저, 인스타그램 카드는 SNS 주소가 있을 때만.
   - 소식(BOARD `notice`) · 새 게시판 · 회원 · 약관 · 연결 섹션은 공용 화면(위 6번)을 이 템플릿 색 · 글꼴로, 위에는 사진 없는 상단(plain). `.page-container` 는 서브 상단과 같은 여백(88 · 40 · 20px).

#### 스타일링 규칙

| 항목 | SCSS 템플릿 | Tailwind 템플릿 |
|---|---|---|
| 파일 | `templates/{key}/styles/*.scss` (`sass` 패키지, Next 기본 지원) | 컴포넌트 클래스 |
| 이름 규칙 | BEM (`.block__element--modifier`), 컴포넌트 파일명 = SCSS 파일명 = BEM 블록명 | Tailwind 유틸리티 + 토큰 변수(`bg-[var(--color-primary)]`) |
| 이름 충돌 | Tailwind 유틸리티와 같은 클래스 이름 금지 (`.container`·`.grid`·`.hidden` 등 — utilities 레이어가 이김). 테스트로 자동 검사 | — |
| 린트 | stylelint (SCSS) | ESLint + prettier-plugin-tailwindcss |
| 인라인 style | 금지 (CSS 변수 주입만 예외) | 금지 (동일) |

### 11.8 템플릿 샘플 콘텐츠 (Starter Content)

템플릿에는 **처음 적용 시 그대로 쓸 수 있는 샘플 문구·이미지**가 함께 들어간다. 고객은 샘플이 채워진 완성된 홈페이지에서 출발해 자기 내용으로 바꿔 나간다.

#### 샘플 데이터 위치

- `templates/{key}/sample-content.ts` (원본) → 시드 스크립트가 `templates.sample_content` (JSONB) 로 동기화. 섹션별 `settings` 값 + 페이지별 섹션 구성을 담는다.
- 샘플 이미지는 공용 스토리지 `templates/{key}/{version}/…` 에 올리고 모든 테넌트가 같은 URL 을 참조한다. 고객이 이미지를 바꾸면 기존 규칙대로 테넌트 경로(`/{tenant_id}/sections/…`)에 새로 업로드된다 (공용 원본은 수정·삭제 불가).
- 샘플 문구는 업종 무관 중립 카피, 이미지는 상업 이용 가능한 라이선스만 사용하고 출처를 `SOURCES.md` 로 관리한다 (목업 `assets/images/unsplash/SOURCES.md` 이어받음).

#### 구현 메모 (T-120 — 공용 스토리지)

- 원본은 클라이언트 `public/templates/{key}/{version}/`. `scripts/upload_template_assets.py` 가 버킷의 `templates/{key}/{version}/…` 로 올린다 (동일 파일 건너뜀, `Cache-Control: immutable`, `templates/*` 공개 읽기 정책 추가)
- 버전 폴더마다 `SOURCES.md` 필수, '확인 필요' 가 남아 있으면 업로드 거부 (개발 환경만 `--allow-unverified`)
- `TEMPLATE_ASSET_BASE_URL`(운영 = `CDN_BASE_URL`)이 있으면 샘플 복사 시 `/templates/…` 주소를 공용 주소로 바꿔 저장. 비우면 상대 주소(클라이언트 public) 그대로. 이미 만든 테넌트 주소는 바꾸지 않으므로 `public/templates` 는 계속 둔다
- 공용 원본 보호: 스토리지 업로드 · 삭제 함수와 고아 파일 정리 작업이 `templates/` 경로를 거부

#### 적용 시점과 동작

| 시점 | 동작 |
|---|---|
| 테넌트 생성 · 온보딩에서 템플릿 선택 (15.1) | 샘플 콘텐츠를 테넌트 섹션으로 **복사** (참조 아님) |
| 템플릿 변경 — 기본값 `content_mode: 'keep'` | 기존 문구·이미지 유지 (11.1 원칙). 새 템플릿에만 있는 섹션은 샘플로 채워 추가. **코드형 템플릿은 11.12 '템플릿별 구성 보관'** — 그 템플릿에서 쓰던 구성이 있으면 그대로, 처음이면 그 템플릿 샘플 구성으로 시작 |
| 템플릿 변경 — `content_mode: 'replace_with_sample'` | 확인 모달("지금 내용이 새 템플릿 샘플로 바뀝니다") 후 전체를 샘플로 교체. 교체 전 콘텐츠는 `template_change_history.content_snapshot` 에 저장해 7일 롤백 가능 |

#### 샘플 표시

- `section_settings.is_sample = true` 로 복사되며, 고객이 해당 값을 한 번이라도 저장하면 `false` 로 바뀐다.
- 관리자 섹션 편집기(AD-02)·인라인 편집 툴바에 "샘플 문구예요 — 내 내용으로 바꿔주세요" 배지와 남은 샘플 개수를 표시한다. 대시보드(AD-01)에는 "샘플 n개 남음" 할 일 카드.
- 공개 홈페이지에는 표시하지 않는다 (방문자에게는 일반 콘텐츠).

### 11.9 템플릿 페이지 구성 (서브 페이지)

코드형 템플릿은 메인 외 서브 페이지를 가질 수 있다 (목업: 소개·연혁·오시는 길·사업 소개·공지·상담·예약·회원 화면).

- `sections.page_key` (기본 `'home'`) 로 섹션이 어느 페이지에 속하는지 구분한다. 페이지 주소는 `/{slug}/{page_key}` (예: `/{slug}/about`).
- 매니페스트 `pages` 에 페이지 키·메뉴명·기본 섹션 목록·헤더 메뉴 위치를 정의하고, 헤더/푸터 메뉴는 이 목록으로 그린다.
- 게시판형 페이지(공지·상담)와 예약 페이지는 기존 데이터 연동: 상담·예약 → 문의 API (5.5, AD-04), 회원 화면 → 섹션 16 방문자 인증. 공지 게시판 데이터 저장 방식은 오픈 이슈 #27.
- **구현 (T-123):** 페이지 섹션 `BOARD` 의 `board` 값으로 구분 — `notice` · `consult` · `reservation`. 상세·글쓰기 주소는 `/{slug}/{page}/{id}` (`/consult/write`), 목록 검색·페이지는 `?q=` · `?p=`.
  - **공지:** 섹션 JSON (`items [{ id, subject, date, pinned, body [블록] }]`) — 지금은 샘플 전용. 실제 글은 T-139 부터 게시글 테이블 — 글을 처음 공개하면 이 JSON 을 비운다 (게시판 모듈 기획서 2.2)
  - **온라인 상담:** 문의(inquiries)에 `is_board` 로 저장. 공개 API `GET /api/public/inquiries/board` (목록: 제목·가린 이름·비밀글·답변 여부·등록일, 스팸 제외 — 연락처는 절대 미노출), `GET /board/{id}` (비밀글은 `locked`), `POST /board/{id}/unlock` (작성 비밀번호 bcrypt 확인, IP당 분당 10회), `POST /board` (reCAPTCHA, 분당 3회). 답변은 AD-04 문의 상세에서 작성 → `answer` · `answered_at`, 상태 '완료'.
  - **온라인 예약:** `POST /api/public/inquiries` 에 `inquiry_type=RESERVATION` + `subject` · `reserved_date` · `reserved_time`.
  - 목업의 6자리 보안문자는 브라우저에서 만드는 장식이라 실제로는 보이지 않는 reCAPTCHA v3 로 대체한다.
- 템플릿이 제공하지 않는 페이지 키로 접근하면 404.
- **오시는 길 (T-125-F):** 주소(상세 주소 포함) · 대표전화 · 주차는 공통 설정이 먼저, 비어 있으면 섹션 값(샘플). 공통 설정 운영 시간이 있으면 '운영 시간' 줄을 추가한다. 대중교통은 공통 설정에 없는 칸이라 섹션 글자로 두고 편집 모드에서 고친다.

```typescript
export interface TemplatePage {
  key: string               // 'home' | 'about' | 'notice' …
  title: string             // 메뉴·브레드크럼 이름
  menu: 'gnb' | 'sub' | 'account' | 'none'
  parent?: string           // 하위 탭 묶음 (예: about-history → about)
  default_sections: SectionType[]
}
```

### 11.10 DB · API 변경 요약 (11.7 ~ 11.9)

```sql
-- 구현(마이그레이션 0017): templates.id 는 UUID 이므로 템플릿 코드는 code 컬럼으로 둔다
ALTER TABLE templates
  ADD COLUMN code           VARCHAR(50) UNIQUE,                     -- 'TPL_DYNA' (클라이언트 레지스트리 키)
  ADD COLUMN renderer       VARCHAR(10) NOT NULL DEFAULT 'theme',    -- theme | code
  ADD COLUMN styling        VARCHAR(10) NOT NULL DEFAULT 'tailwind', -- tailwind | scss
  ADD COLUMN version        VARCHAR(20) NOT NULL DEFAULT '1.0.0',
  ADD COLUMN sample_content JSONB NOT NULL DEFAULT '{}';         -- updated_at 은 기존 컬럼

ALTER TABLE sections         ADD COLUMN page_key  VARCHAR(50) NOT NULL DEFAULT 'home';
ALTER TABLE section_settings ADD COLUMN is_sample BOOLEAN     NOT NULL DEFAULT false;
ALTER TABLE template_change_history ADD COLUMN content_snapshot JSONB;  -- replace_with_sample 시 교체 전 콘텐츠

CREATE INDEX idx_sections_tenant_page ON sections(tenant_id, page_key, display_order);
```

- `SectionType` 추가 (목업 섹션 대응): `HERO_SLIDER`, `VIDEO_PLAYLIST`, `NOTICE_LATEST`, `SUB_HERO`, `CONTENT_BLOCK`(사진+글 계열 레이아웃 변형), `HISTORY_TIMELINE`, `BOARD`. 기존 타입(`HERO_BANNER`·`INTRO`·`SERVICES` 등)과 겹치는 섹션은 기존 타입을 그대로 쓴다.
- (T-298 구현 — 목업 2026-11 수정분 이식) `STATS` 숫자 카드 추가 (목업 `data-sect`, dyna 홈 INTRO 다음). 설정 키 `eyebrow` · `title` · `description` · `stats [{number, label, icon_url}]` — 관리자 목록 편집 · 편집 모드 모두. 카드가 5개면 목업 배치(3번째가 세로로 긴 카드), 아니면 고른 격자. 메인 전용(직접 만든 페이지에는 넣지 않음). 메인 슬라이드 항목에 `video_url`(배경 동영상 mp4 주소, 선택) — 사진 위에 소리 없이 겹쳐 지금 슬라이드일 때만 재생, 동작 줄이기 설정이면 재생하지 않음. 이미 dyna 를 쓰는 사업체는 새 섹션이 샘플(편집 불가)로 보이고, 템플릿을 내용 유지로 다시 적용하면 편집할 수 있게 복사된다. 색 · 글꼴은 청록 병원 디자인 유지(목업의 기업형 파랑 · Archivo 는 옮기지 않음 — 2026-12-09 사용자 결정), 목업에서 뺀 로딩 화면도 옮기지 않음.
- (T-314a 구현 — 2026-12-11 사용자 결정 "파랑으로 진행해줘") 다이나를 기업형(DYNATECH) 목업으로 바꿈: 색 파랑 `#0064ff`(보조 `#f0f5fa`) · 영문 Archivo(Google Fonts, Typekit 'the-seasons' 대신) · 한글 Pretendard(npm `pretendard` 글자 범위별 파일) · 본문 폭 1400px. 기본 로고는 글자 없는 표식(`logo.svg`)이고 상호는 헤더가 사업체 이름으로 그린다. 헤더: 넓은 화면은 상단 메뉴 + 마우스를 올리면 하위 메뉴(메뉴 트리가 없으면 같은 묶음 페이지 · 묶음 아래 게시판), 한 줄에 안 들어가면 메뉴를 숨긴다. 오른쪽은 회원 아이콘(로그인 · 마이페이지)과 전체 메뉴 버튼 — 전체 메뉴는 브랜드 카드(문의 페이지 버튼) · 상단 메뉴마다 카드(기본 묶음은 영문 이름) · 고객 상담 카드(대표 전화 · 업무 시간) · 아래 줄(로그인 · 약관 · 방침 · 오시는 길). 목업의 언어 선택(KO · EN · CH)은 다국어 기능이 없어 넣지 않음. 푸터 제목 '대표 고객지원' · '업무 시간', 문의 페이지가 있으면 [온라인 문의] 버튼. 숫자 카드의 숫자는 검정, 넓은 화면에서 서브 탭은 헤더 아래에 붙는다. 홈 샘플 문구 · 사진 · 메인 첫 슬라이드 영상(`movie.mp4`)도 목업 PC 문구로. 회사 · 회원 페이지는 T-314b~f.
- (T-314b 구현) 다이나 '회사소개' 묶음 6쪽: 회사개요 · CEO 인사말 · 연혁 · 비전·핵심가치 · 조직도 · 오시는 길. 회사 블록 9종을 `CONTENT_BLOCK` layout 으로 더함 — `corp-stats`(숫자 카드: icon_class · number · unit · label · text) · `corp-profile`(rows: label · value · wide — 휴대폰 표, 넓은 화면 카드) · `corp-cards`(사진 · 꼬리표 · 제목 · 설명 · 아래 글 두 칸) · `corp-cta`(제목 · 설명 · 버튼 두 개) · `corp-greeting`(사진 · 제목 · 본문(빈 줄로 문단) · 회사 · 서명) · `corp-values`(아이콘 카드) · `corp-statements`(미션 · 비전) · `corp-org`(맨 위 칸 + 부서) · `corp-location`(거점 카드 + 지도 퍼가기 주소, 사이트 공통 주소를 숨기면 지도 없음). 공통 설정 `head_style: sub`(왼쪽 작은 머리) · `tone: alt`(회색 바탕, 이어지는 회색 블록은 한 영역처럼). 아이콘 값은 Remix Icon 이름만 그린다.
- (T-314c 구현) 다이나 '사업분야' 묶음 4쪽: 사업소개 · 제품·서비스 · 기술력·경쟁력 · 인증 및 특허. `corp-cards` 에 points · specs [{label, value}] · link_label/link_url · link2_label/link2_url · `card_style: wide` · `filter: true`(꼬리표로 거르는 탭 — 편집 모드에서는 모든 카드), `corp-values` 에 `card_style: steps` · label. 새 블록 `corp-table`(columns 4칸 이름 · rows [{title, c1, c2, c3}]) · `corp-badges`(badges [{icon_class, tag, title, text, issuer}]).
- (T-314d 구현) 다이나 '포트폴리오'(주요 실적 · 프로젝트·납품 사례 · 고객사·파트너) · '홍보센터'(공지사항 게시판 · 회사소식·뉴스 · 자료실). 새 블록 `corp-mix`(kicker · title · description · items [{category_en, title, percent}] · references_title · references[] — 넓은 화면 도넛, 휴대폰 막대) · `corp-partners`(groups [{icon_class, title, partners [{name, logo_url}]}]) · `corp-downloads`(files [{icon_class, tag, title, text, file_url}] — 자료명 거르기). `corp-cards` 에 status · story [{label, value}]. 파트너 샘플은 가상의 회사 이름.
- (T-314e 구현) 다이나 '고객지원'(문의하기 · 자주 묻는 질문 · 채용정보). 새 블록 `corp-inquiry`(types[] · privacy_text · submit_label · contact_title/text/lines · note_title/text — 폼은 방문자 문의 API 로 접수, 회사명 · 문의 유형은 본문 앞에 붙임, 첨부 파일 없음) · `corp-faq`(faqs [{question, answer}] · open_first) · `corp-jobs`(jobs [{tags[], title, text, apply_label, apply_url}]). 상담 · 예약 게시판 페이지는 메뉴 밖(menu: none)으로 남김. 링크 칸(`*_url`)에 사이트 페이지 형식 `page:{페이지 키}`(소문자 · 숫자 · `-` · `/`, 예: `page:inquiry` · `page:b/news`)를 허용 — 저장 검사는 서버 `link_settings` · 관리자 `linkError`, 다이나는 방문자 화면에서 그 사이트 주소(사업체 주소 · 고객 도메인 · 미리보기)로 바꾸고 없는 페이지면 `#`. 다이나 샘플 버튼 · 카드 링크는 이 형식. 다이나 상단 메뉴: 회사소개 · 사업분야 · 포트폴리오 · 홍보센터 · 고객지원.
- `POST /templates/apply` 요청의 `preserve_content` 를 `content_mode: 'keep' | 'replace_with_sample'` (기본 `keep`) 로 교체.
- `GET /templates` 응답에 `code`, `renderer`, `styling`, `version` 추가 (`pages` 는 클라이언트 매니페스트에서 읽음).
- 공개 사이트 API(`/api/public/site/{slug}`)는 각 섹션에 `page_key` 를 담아 전체를 반환하고, 클라이언트가 페이지별로 고른다 (사이트 캐시 키를 하나로 유지). `template` 에는 `code`·`renderer`·`styling`·`version`.
- 업종 기본 템플릿 폴백(적용 이력이 없는 테넌트)은 테마형만 고른다 — 코드형은 직접 적용한 테넌트에만.
- 샘플로 교체(`replace_with_sample`)는 기존 섹션을 소프트 삭제하고 샘플을 복사한다. 롤백 시 교체 전 섹션을 되살린다 (첫 적용이라도 콘텐츠 복원 가능).
- `GET /sections` 응답 각 setting 에 `is_sample` 포함, `PATCH` 저장 시 서버가 `is_sample=false` 로 갱신.
- (T-125 구현) 공개 경량 API `GET /api/public/site/{slug}/template` → `{code, renderer}` — 사이트 캐시가 있으면 그 값을 쓰고 없으면 계산. 클라이언트 미들웨어 전용.
- (T-125 구현) 템플릿별 라우트 분기: `apps/client/middleware.ts` 가 위 API 로 테넌트 템플릿을 확인(3초 캐시 — T-125-A, 2초 타임아웃)하고 코드형이면 `/{slug}[/{page}[/{id}]]` 를 `/tpl-{key}/{slug}/...` 내부 라우트(`app/(code)/tpl-{key}/`)로 rewrite. `preview`·`login`·`sitemap.xml` 은 rewrite 하지 않고, `/tpl-*` 직접 접근은 404. 테마형 라우트(`app/[tenant_slug]/page.tsx`)는 템플릿 코드를 import 하지 않아 다른 테넌트에 템플릿 CSS·JS 가 내려가지 않는다. 템플릿 전환은 몇 초 안에 반영.
- (T-125 구현 — 모바일 성능) 코드형 템플릿 라우트는 테마형 글꼴(Noto Sans KR, `lib/fonts.ts`)을 불러오지 않는다 — 테넌트 공통 레이아웃은 `app/[tenant_slug]/TenantShell.tsx`, 글꼴은 `[tenant_slug]/layout.tsx` 에만. 템플릿 아이콘 폰트는 쓰는 아이콘만 담은 축소본(`pnpm icons:subset`, 새 아이콘을 쓰면 다시 생성 — 테스트가 누락 검사). 외부 웹폰트 CSS 는 첫 화면을 막지 않게 하이드레이션 후 적용(`templates/shared/DeferredStylesheets.tsx`), `font-display:auto` 인 키트(Typekit)는 swap 으로 바꿔 적용. 첫 화면 주인공 이미지(메인 슬라이드 · 서브 히어로)는 `fetchPriority="high"`, 스토리지(MinIO · CDN) 이미지도 Next 이미지 변환

- (T-037-F 구현) 템플릿 전환 직후 미들웨어 캐시가 이전 템플릿을 기억하는 몇 초 동안은 404 · 깨진 화면 대신 공통 안내 화면(`templates/shared/TemplateSwitching.tsx`)을 보여 주고 1초 뒤 다시 불러온다. 같은 주소 5번까지(30초 지나면 다시 셈), 넘으면 새로고침 버튼만. 안내 화면은 noindex, 없는 테넌트 · 페이지는 그대로 404.
- (T-055-A 구현) 테마형 적용(내용 유지) 시 템플릿 기본 섹션 중 그릴 수 있고 홈에 보일 섹션이 없는 종류만 시작 문구(샘플 표시)로 채운다 (`app/services/theme_content.py`). 내용 유지 적용으로 추가한 섹션은 이력에 남겨 되돌리기 때 함께 정리한다. 새 사업체의 기본 4개 섹션에도 시작 문구를 넣는다.
- (T-057-A 구현) 테마형 홈 · 미리보기는 홈 페이지 · 노출 · 그릴 수 있는 섹션만 본문과 메뉴에 쓴다 (`lib/themeSections.ts`). 메뉴 글자는 줄바꿈 금지, 넘치면 가로 스크롤. 미리보기는 "지금 내용 중 N개 섹션은 이 템플릿에서 보이지 않습니다 (내용은 지워지지 않음)" 를 안내한다.

### 11.12 코드형 템플릿 자유 구성 · 템플릿별 구성 보관 (Phase 28, 2026-12-10 사용자 결정)

> **결정:** 판매는 코드형 템플릿 중심 — 테마형은 당장 판매하지 않는다. 코드형에 테마형의 장점(블록 자유 추가 · 삭제, 데이터 연결)을 옮긴다. 테마형 기능은 그대로 두고 손대지 않는다.

**기본 페이지 자유 구성 (T-307 · T-308)**
- 기본 페이지(홈 · 소개 등)도 직접 만든 페이지처럼 **사업체 섹션을 관리자 순서(`display_order`)대로** 그린다. 매니페스트 `default_sections` 는 '처음 구성'(샘플 복사 · [기본 구성으로 되돌리기])에만 쓴다
- 그 템플릿의 블록(섹션 종류 + `CONTENT_BLOCK` 은 배치 `layout`)을 **더하기 · 복제 · 지우기 · 순서 바꾸기**. 처음 값은 그 블록의 샘플. 요금제 섹션 한도는 그대로
- 지울 수 없는 것: 서브 페이지 상단 제목 띠(`SUB_HERO`), 게시판 · 예약 섹션(`BOARD` · `RESERVATION` — 그 페이지의 기능)
- 기존 사업체: 샘플로만 그려지던 자리 · 빈 칸을 사업체 섹션 · 샘플 값(`is_sample`)으로 채워 둔다 — 화면은 그대로, 이후로는 사업체 섹션만으로 그린다. 홈페이지는 사업체 섹션이 하나도 없을 때(미리보기)만 샘플로 그린다
- [기본 구성으로 되돌리기]: 그 페이지를 템플릿 처음 구성으로 — 지금 섹션은 휴지통으로. 게시판 · 콘텐츠 연결 섹션과 **콘텐츠 데이터를 연결해 둔 블록**(`data_source.mode = content`)은 남겨 처음 구성 뒤에 둔다 (T-311)

**템플릿별 구성 보관 (T-307)**
- 섹션마다 만든 템플릿을 기록한다 — `sections.template_code`(코드형 템플릿 코드, 테마형 · 연결 섹션은 비움)
- 코드형 템플릿은 **자기 코드의 섹션 + 연결 섹션(게시판 최신 글 · 콘텐츠 목록)** 만 그린다. 테마형은 코드가 빈 섹션만. 다른 템플릿 섹션은 지우지 않고 보관 — 그 템플릿으로 돌아오면 그 구성 그대로(숨김 상태도 그대로)
- 다른 코드형 템플릿으로 바꾸면: 그 템플릿에서 쓰던 구성이 있으면 그대로, 처음이면 그 템플릿 샘플 구성으로 시작 — 같은 종류 섹션에 이전 템플릿 값이 섞여 들어가지 않는다
- 템플릿과 상관없이 남는 것: 사업체 정보(이름 · 주소 · 전화 · 로고), 콘텐츠 관리 항목, 게시판 글, 문의, 메뉴 설정, 직접 만든 페이지. 콘텐츠에 연결해 둔 고객은 새 템플릿 블록에 같은 콘텐츠를 연결하면 바로 채워진다
- 전환 확인 창: "지금 템플릿에서 쓰던 블록 N개는 보관되고, 새 템플릿 처음 구성으로 시작해요. 콘텐츠 · 게시판 · 사업체 정보는 그대로예요." 7일 되돌리기는 그대로
- **구현 (T-307):** `sections.template_code` · `archived`(0084) — 보관 = `archived` + `deleted_at` 이라 공개 · 관리자 · 초안 · 발행본 조회에서 그대로 빠진다. 전환 = 다른 템플릿 섹션 보관 → 그 템플릿 보관본 되살림 → 그 템플릿 섹션이 없는 샘플 페이지만 샘플 구성(샘플로 교체는 되살리지 않음). 확인 창 숫자 `GET /api/v1/templates/{id}/switch-impact` `{archived_count, restored_count, fresh_page_count}`. 되돌리기(롤백)는 보관 · 되살림도 반대로. 페이지 버전 되돌리기는 다른 템플릿을 쓰던 때 버전이면 409. 블록: `GET /sections/limits` 의 `addable_types`(홈은 템플릿 모든 블록, 서브 페이지는 직접 페이지와 같게) · `deletable_types` · `can_reset`, [기본 구성으로 되돌리기] `POST /api/v1/sections/reset {page_key}`. 기존 사업체는 배포 때 `scripts/fill_code_sections.py` 한 번

- **구현 (T-308):** 홈페이지 `resolveSections` — 기본 페이지도 사업체 섹션을 관리자 순서대로, 템플릿 섹션이 없는 페이지만 샘플. 관리자 섹션 목록 [기본 구성으로 되돌리기], 템플릿 적용 확인 창에 보관 · 되살림 · 처음 구성 페이지 수. 홈페이지 편집 모드 코드형 섹션 위/아래 · 숨기기(`CodeSectionControls`). 코드형 템플릿 미리보기는 그 템플릿 섹션 + 보관본(없으면 샘플)

**템플릿 블록 데이터 연결 (T-309 · T-310)** — 페이지 · 콘텐츠 기획서 PM-05 '코드형 템플릿 블록'

### 11.11 오픈 이슈 추가

| # | 이슈 | 옵션 A | 옵션 B | 결정 기한 | 담당 |
|---|---|---|---|---|---|
| 25 | 목업 템플릿 이름·ID | `TPL_DYNA` (업종+순번) | 디자인 컨셉명 (예: `TPL_CLASSIC_SERIF`) | 1주차 | PM |
| 26 | SCSS 템플릿 CSS 전달 방식 | Next 번들(동적 import 청크) — 적용 후 확인: 서버 컴포넌트 동적 import 는 청크가 나뉘지 않아 다른 테넌트에도 CSS(gzip 약 10KB)·JS 가 함께 내려옴 | **✅ 결정 (2026-10-25): 미들웨어로 템플릿별 라우트 분기** — `/{slug}` 요청을 템플릿 전용 내부 라우트로 rewrite 해 CSS·JS 를 라우트 단위로 분리 (T-125 에서 적용 — 11.10 참조) | 구현됨 | 프론트 |
| 27 | 공지 게시판 데이터 | **✅ 변경 (2026-11-05): 게시글 테이블** — T-139 적용, 게시판 모듈 기획서 참조. (이전 결정 2026-10-25: 섹션 settings JSON, T-123) | — | 결정됨 | 백엔드 |
| 28 | 샘플 콘텐츠 업데이트 전파 | 신규 적용분에만 반영 | `is_sample=true` 값은 새 버전으로 자동 갱신 | 2주차 | PM |

---

## 12. 인라인 편집 모드 (Live Edit Mode)

### 12.1 개념 및 UX 원칙

고객이 **자신의 홈페이지를 직접 보면서** 텍스트·이미지를 수정하는 방식.
관리자 페이지와 홈페이지를 오가는 불편함 없이, 홈페이지 위에서 바로 편집.

```
[편집 모드 OFF 상태 - 일반 방문자와 동일한 화면]
  → 로그인한 테넌트 어드민에게만 우측 하단 플로팅 버튼 노출
    (코드형 템플릿은 왼쪽 아래 — 오른쪽은 템플릿 퀵메뉴, T-125-A)
  → ✏️ "편집 모드 켜기"

[편집 모드 ON 상태]
  → 상단 고정 편집 툴바 노출
  → 모든 편집 가능 요소에 hover 시 파란 테두리 + 편집 아이콘
  → 텍스트 클릭: 인라인 텍스트 편집
  → 이미지 클릭: 이미지 업로드 팝업
  → 섹션 hover: 섹션 컨트롤 바 (이동/숨기기/설정)
```

### 12.2 편집 모드 화면 설계 (AD-07)

```
┌────────────────────────────────────────────────────────────────────┐
│  ✏️ 편집 모드  [템플릿 변경] [미리보기] [저장하기 💾] [편집 종료 ✕]  │  ← 고정 툴바
├──────────────────────────────────────────────────────────────────┤
│                                                                    │
│  ┌── 섹션 컨트롤 바 (섹션 hover 시 노출) ─────────────────────┐   │
│  │  ≡ 메인 비주얼 섹션        [↑ 위로] [↓ 아래로] [👁 숨기기] [⚙] │   │
│  └──────────────────────────────────────────────────────────────┘  │
│                                                                    │
│  ┌─────────────────────────────────────────────────────────────┐   │
│  │                                                             │   │
│  │  ┌─────────────────────────────────────────────────────┐   │   │
│  │  │  [편집 가능 텍스트 - 클릭하면 인라인 편집]            │   │   │
│  │  │  강남 최고의 통증의학과, OO의원        ✏️             │   │   │
│  │  └─────────────────────────────────────────────────────┘   │   │
│  │                                                             │   │
│  │  ┌─────────────────────────────────────────────────────┐   │   │
│  │  │  [이미지 - 클릭하면 업로드 팝업]                      │   │   │
│  │  │                                                     │   │   │
│  │  │              🖼️  배경 이미지                📷       │   │   │
│  │  │                                                     │   │   │
│  │  └─────────────────────────────────────────────────────┘   │   │
│  │                                                             │   │
│  │  ┌─────────────────────────────────────────────────────┐   │   │
│  │  │  비수술적 치료로 당신의 관절 건강을 지킵니다.  ✏️      │   │   │
│  │  └─────────────────────────────────────────────────────┘   │   │
│  │                                                             │   │
│  │  [온라인 상담하기] ← 버튼 클릭시 링크/문구 설정 팝업        │   │
│  │                                                             │   │
│  └─────────────────────────────────────────────────────────────┘  │
│                                                                    │
│                              ✏️ 편집 모드 켜기  ← 플로팅 버튼(OFF시) │
└────────────────────────────────────────────────────────────────────┘
```

**텍스트 인라인 편집 동작:**

```
[텍스트 클릭]
  → contenteditable="true" 활성화
  → 미니 툴바 노출: [굵게] [기울임] [색상] [글자크기] [링크]
  → 실시간 글자 수 카운터 (최대 글자 수 초과 시 빨간색)

[텍스트 외부 클릭 or Enter]
  → contenteditable="false"
  → 변경된 내용을 로컬 상태에 임시 저장 (아직 DB 저장 X)
  → 상단 툴바의 [저장하기] 버튼에 뱃지: "3개 변경사항"

[저장하기 클릭]
  → 변경된 section_settings 일괄 PATCH 요청
  → 성공 시: "저장되었습니다 ✅" 토스트
  → 실패 시: 로컬 상태 유지 + "저장 실패, 다시 시도해주세요" 토스트
```

### 12.3 기술 구현 스펙

#### 편집 모드 활성화 방식

```typescript
// 편집 모드 진입 조건:
// 1. 테넌트 어드민 로그인 상태
// 2. 플로팅 버튼 클릭 (URL ?edit=true 는 구현하지 않음)
// 3. 해당 테넌트의 사이트 접속 중

export const EDITABLE_ATTRS = {
  TEXT: 'data-editable="text"',
  IMAGE: 'data-editable="image"',
  LINK: 'data-editable="link"',
  SECTION: 'data-section-id',
} as const

// 편집 가능 컴포넌트 예시
// <h1
//   data-editable="text"
//   data-field="main_title"
//   data-section-id="sec_uuid_1"
//   data-max-length={40}
// >
//   {section.main_title}
// </h1>
```

#### 변경사항 임시 저장 구조 (Zustand)

```typescript
// apps/client/lib/editStore.ts
interface EditStore {
  isEditMode: boolean
  pendingChanges: Record<string, PendingChange>  // key: "{section_id}:{field}"
  isDirty: boolean  // 저장되지 않은 변경사항 존재 여부

  toggleEditMode: () => void
  updateField: (sectionId: string, field: string, value: string) => void
  saveAll: () => Promise<void>   // 일괄 PATCH API 호출
  discardAll: () => void         // 모든 변경사항 초기화
}

interface PendingChange {
  section_id: string
  field: string
  original_value: string   // 롤백용
  new_value: string
  changed_at: Date
}
```

저장 전 값은 `localStorage`(`cms-edit-draft`)에 초안으로 남고, **편집 모드에서만** 화면에 쓴다 — 편집 모드 밖에서도 쓰면 서버 HTML 과 첫 렌더가 달라진다 (T-125-C).

#### 페이지를 옮겨도 편집 모드 유지 (T-125-D)

코드형 템플릿 메뉴는 일반 링크라 페이지를 새로 불러온다. 편집 모드를 켜고 끌 때 탭에 기억하고(`sessionStorage` `cms-edit-mode`, 같은 탭에서만), 새 페이지에서 로그인 확인이 끝나면 `restoreEditMode()` 로 다시 켠다. 로그아웃 · 만료면 켜지 않고 기억을 지운다.

#### 페이지 이탈 방지

```typescript
// 저장되지 않은 변경사항이 있을 때 페이지 이탈 시도 시
useEffect(() => {
  if (!isDirty) return
  const handleBeforeUnload = (e: BeforeUnloadEvent) => {
    e.preventDefault()
    e.returnValue = '저장되지 않은 변경사항이 있습니다. 정말 나가시겠습니까?'
  }
  window.addEventListener('beforeunload', handleBeforeUnload)
  return () => window.removeEventListener('beforeunload', handleBeforeUnload)
}, [isDirty])
```

### 12.4 편집 가능 요소 유형별 동작 정의

| 요소 유형 | 트리거 | 편집 방식 | 저장 형태 |
|---|---|---|---|
| 단일 텍스트 (제목) | 클릭 | contenteditable 인라인 | `section_settings.main_title` |
| 멀티라인 텍스트 | 클릭 | contenteditable textarea | `section_settings.description` |
| 배경 이미지 | 클릭 | 파일 업로드 모달 | `section_settings.bg_image_url` |
| 갤러리 이미지 | 클릭 | 다중 파일 업로드 모달 | `gallery_items` 테이블 |
| 버튼 | 클릭 | 문구 + URL 입력 팝업 | `section_settings.cta_*` |
| 섹션 순서 | 드래그 | 드래그앤드롭 | `sections.display_order` |
| 섹션 노출 | 토글 | 클릭 | `sections.is_active` |

**구현 메모 — 감싸개 배치 (T-125-G):** `EditableText` 의 편집 모드 감싸개는 제목 · 문단(h1~h4 · p · div)이면 `block`, 짧은 글자(span)면 `inline-block` 이다. 편집 모드에 들어가도 화면 배치가 보기 모드와 같아야 한다.

**구현 메모 — 글자 옆 버튼 (T-125-H):** 감싸개가 줄 전체를 차지해도 AI 추천 버튼 · 글자 수는 실제 글자 옆에 둔다 (`hooks/useTextEndOffset.ts`). 글자를 가리지 않게 글자 바로 오른쪽, 자리가 없으면 줄 끝에서 글자 위로. 버튼은 absolute 라 화면 배치에 영향을 주지 않는다. 추천 창은 화면 밖으로 나가지 않게 위치를 조정한다.

**구현 메모 — 코드형 템플릿 편집 범위 (dyna):**

| 요소 | 편집 방식 | 대상 |
|---|---|---|
| 단일 칸 글자 | 인라인 (`EditableText`) | 제목 · 설명 등 |
| 목록 안 글자 (T-125-C · T-125-E) | 눌러서 고치기 (`templates/shared/TemplateListText.tsx`) — Enter · 바깥 누르기로 저장 대기, Esc 취소, 글자 수 한도, 링크로 이동 안 함 | 메인 슬라이드 제목 · 영문 카피, 서비스 카드, 브랜드 기능 이름, 영역별 소개, 기준 카드, 강점 목록, 가치 원형, 연혁 요약, 본문 문단, 영상 제목, 연혁 타임라인 사건, 사진 설명 글자(캡션), 상단 분류, 더 보기 글자 |
| 사진 (T-125-B) | 사진 위 '사진 변경'(· '휴대폰 사진') 버튼 → 업로드 창 (`templates/shared/TemplateImage.tsx`) | 메인 슬라이드, 브랜드 갤러리 · 기능 아이콘, 서비스 카드, 서브 상단, 사진 + 글 계열 섹션 |
| 사업체 정보 (T-125-F) | 편집 모드 안내 "관리자 공통 설정에서 바꿔요 · 공통 설정 열기" (`CommonSettingsHint`) | 오시는 길 주소 · 대표전화 · 운영 시간 · 주차 |

- 목록 안 항목을 고치면 그 항목만 바꾼 목록 전체를 저장 대기에 넣는다 (같은 목록을 여러 번 고쳐도 서로 덮어쓰지 않음).
- 메인 슬라이드는 편집 모드에서 자동 재생 · 끌어 넘기기를 멈춘다.
- **겹 목록 · 목록 아닌 글자 (T-125-I):** 연혁은 경로(`years.0.months.0.events.1.text`)로 그 사건 글자만 바꾼다. `caption` · `category` · `more_label` 은 목록이 아니어도 같은 방식 — `**굵게**` 표기는 평소엔 굵게, 고칠 때는 표기 그대로.
- **편집 모드에서 안 고침 (관리자 AD-02 에서 수정):** 항목 추가 · 삭제 · 순서, 연혁의 연도 · 월 숫자 · 강조 표시, 사진 설명(alt), 유튜브 썸네일, 연혁 연도 사진.
- **일부러 관리자 전용:** 메뉴 · 푸터 · 퀵메뉴 · 헤더 로고(공통 설정), 게시판 샘플 글, 링크 · 지도 · 영상 ID.

### 12.5 API 추가 스펙

#### POST /edit/batch-save
편집 모드에서 변경사항 일괄 저장

**Request:**
```json
{
  "changes": [
    {
      "section_id": "sec_uuid_1",
      "field": "main_title",
      "value": "새로운 병원 이름"
    },
    {
      "section_id": "sec_uuid_1",
      "field": "bg_image_url",
      "value": "https://cdn.cms.com/ten_uuid/hero/new.webp"
    },
    {
      "section_id": "sec_uuid_2",
      "field": "description",
      "value": "수정된 소개 문구입니다."
    }
  ]
}
```

**Response 200:**
```json
{
  "success": true,
  "data": {
    "saved_count": 3,
    "failed_count": 0,
    "cache_purged": true
  }
}
```

**구현 메모 (T-125-B · T-037-E):** 일반 칸 기본 한도는 1,000자. 이미 목록(JSON)인 칸은 20,000자 한도 · JSON 배열 검사 · 목록 형식 유지, 목록 안 `*_url` 은 주소를 검사한다.

---

## 13. AI 편집 어시스턴트 (AI Edit Assistant)

### 13.1 개념 및 차별점

**경쟁사 대비 포지셔닝:**

| | 아임웹 | Wix | **본 시스템** |
|---|---|---|---|
| 템플릿 선택 | ✅ | ✅ | ✅ |
| 인라인 편집 | ❌ | ✅ | ✅ |
| AI 문구 추천 | 일부 | 일부 | ✅ **업종 특화** |
| AI 대화형 편집 | ❌ | ❌ | ✅ **킬러 기능** |
| AI Manager 연동 | ❌ | ❌ | ✅ **독점** |

**핵심 가치:** "나 대신 홈페이지를 고쳐주는 AI 직원"

### 13.2 AI 어시스턴트 기능 범위

#### 기능 1: 문구 자동 생성 (Phase 1 - 런칭 시)

편집 모드에서 텍스트 필드 클릭 시 AI 추천 버튼 노출.

```
[메인 타이틀 편집 중]

  강남 최고의 통증의학과, OO의원  ✏️  [🤖 AI 추천]
                                            ↓
                        ┌──────────────────────────────┐
                        │  AI 추천 문구 (3가지)          │
                        │                              │
                        │  1. "15년 경력 전문의와        │
                        │      함께하는 OO의원"          │
                        │     [적용]                   │
                        │                              │
                        │  2. "강남역 3분, 비수술 척추   │
                        │      전문 OO의원"             │
                        │     [적용]                   │
                        │                              │
                        │  3. "당신의 관절 주치의,       │
                        │      OO의원"                 │
                        │     [적용]                   │
                        │                              │
                        │  [다시 생성]  [직접 입력]       │
                        └──────────────────────────────┘
```

#### 기능 2: 대화형 편집 (Phase 2 - 런칭 후 3개월)

편집 모드 우측에 AI 채팅 패널 슬라이드.

```
┌─── AI 편집 어시스턴트 ────────────────────────────┐
│  안녕하세요! 홈페이지 편집을 도와드릴게요. 🤖       │
│  원하시는 변경사항을 말씀해 주세요.                 │
├───────────────────────────────────────────────┤
│                                               │
│  👤 "메인 배너를 좀 더 전문적인 느낌으로 바꿔줘"    │
│                                               │
│  🤖 네, 현재 문구를 분석했습니다.               │
│     3가지 전문적인 버전을 제안드려요:            │
│                                               │
│     ① "대한통증학회 인증 전문의, OO의원"         │
│        [적용] [더 수정]                        │
│     ② "20년 비수술 치료 노하우, OO의원"          │
│        [적용] [더 수정]                        │
│     ③ "건강보험심사평가원 우수의원 선정"          │
│        [적용] [더 수정]                        │
│                                               │
│  👤 "전체 색상을 파란색 계열로 바꿔줘"           │
│                                               │
│  🤖 색상 테마를 신뢰감 블루 계열로 변경할게요.    │
│     미리보기를 확인해 보세요.                   │
│     [색상 미리보기 적용 중... ✅]               │
│     [이대로 저장] [원래대로]                    │
│                                               │
├───────────────────────────────────────────────┤
│  [INP: 무엇을 바꾸고 싶으신가요?        ] [전송] │
└───────────────────────────────────────────────┘
```

#### 기능 3: AI 업종 분석 및 개선 제안 (Phase 2)

```
🤖 AI 분석 리포트 (월 1회 자동 생성)

  현재 홈페이지 분석 결과:
  ✅ 강점: 연락처 정보 명확, CTA 버튼 위치 적절
  ⚠️ 개선 필요:
     - 메인 타이틀이 경쟁사 대비 차별점 없음
     - 병원 소개 섹션 텍스트가 너무 길어 이탈률 증가 예상
     - 모바일 이미지 최적화 필요

  [AI가 자동으로 개선안 적용하기]
  [개선 제안 상세 보기]
```

**구현 메모 — 월간 리포트 (T-073-A):**
- `GET/POST /api/v1/ai/reports`, `GET /api/v1/ai/reports/{id}` — 기능 플래그 `AI_MONTHLY_REPORT`(STANDARD 부터). 직접 만들기 월 한도(STANDARD 1 · PREMIUM 4, 자동 포함) 초과 422, BASIC 403, 다른 사업체 404.
- Celery beat 매달 1일 06:00 — 대상 사업체의 지난달 리포트 자동 생성 + 관리자 메일.
- 지난달 방문 · 문의 지표 + 홈페이지 규칙 점검으로 만들고, AI 키가 있으면 문장만 다듬는다. 없거나 장애면 기본 점검(`source=rule`) 그대로.
- 위 화면의 **[AI가 자동으로 개선안 적용하기]는 v1 에서 보류** — 손볼 점마다 [이 섹션 고치러 가기] 링크로 대신한다.

**구현 메모 — 템플릿 추천 (T-070-A):** `POST /api/v1/ai/recommend-templates` — 기능 플래그 `AI_TEMPLATE_RECOMMEND`(마이그레이션 0027). 업종 · 내용 · 요금제로 쓸 수 있는 템플릿 중 3개 + 이유, 1시간 저장 · [다시 추천] 은 새로. AI 키 없음 · 장애 · 이상 응답이면 업종 기준 기본 추천(`source=rule`). STANDARD 미만 403.

### 13.3 AI 어시스턴트 기술 스펙

#### 백엔드 API

**POST /ai/suggest-copy**
문구 자동 생성

**Request:**
```json
{
  "section_type": "HERO_BANNER",
  "field": "main_title",
  "current_value": "강남 최고의 통증의학과, OO의원",
  "tenant_context": {
    "template_type": "HOSPITAL",
    "business_name": "OO의원",
    "keywords": ["강남", "통증의학과", "비수술"]
  },
  "tone": "professional",    // professional / warm / energetic
  "count": 3
}
```

**FastAPI 구현:**

```python
# app/api/routers/ai.py
from langchain_openai import ChatOpenAI
from langchain.prompts import ChatPromptTemplate
from app.schemas.ai import CopySuggestRequest, CopySuggestResponse

llm = ChatOpenAI(model="gpt-4o-mini", temperature=0.8)

COPY_PROMPT = ChatPromptTemplate.from_messages([
    ("system", """당신은 한국 소상공인 홈페이지 카피라이팅 전문가입니다.
업종: {template_type}
업체명: {business_name}
핵심 키워드: {keywords}
요청 톤앤매너: {tone}

규칙:
- 최대 {max_length}자 이내
- 한국어로 작성
- 신뢰감과 전문성 강조
- 지역명 자연스럽게 포함
- JSON 배열로만 응답: ["문구1", "문구2", "문구3"]"""),
    ("human", "현재 문구 '{current_value}'를 {count}가지로 개선해주세요.")
])

@router.post("/suggest-copy", response_model=CopySuggestResponse)
async def suggest_copy(body: CopySuggestRequest, current_user = Depends(get_current_user)):
    chain = COPY_PROMPT | llm
    result = await chain.ainvoke({
        "template_type": body.tenant_context.template_type,
        "business_name": body.tenant_context.business_name,
        "keywords": ", ".join(body.tenant_context.keywords),
        "tone": body.tone,
        "max_length": 40,
        "current_value": body.current_value,
        "count": body.count
    })
    suggestions = json.loads(result.content)
    return CopySuggestResponse(suggestions=suggestions)
```

**POST /ai/chat-edit**
대화형 편집 (스트리밍 응답)

```python
@router.post("/chat-edit")
async def chat_edit(body: ChatEditRequest, current_user = Depends(get_current_user)):
    """AI 대화형 편집 - SSE 스트리밍 응답"""
    async def stream_response():
        # 현재 테넌트 사이트 상태를 컨텍스트로 주입
        site_context = await get_site_context(current_user.tenant_id)

        system_prompt = f"""
        당신은 홈페이지 편집을 도와주는 AI 어시스턴트입니다.
        현재 사이트 정보: {json.dumps(site_context, ensure_ascii=False)}

        사용자의 요청을 분석하여 다음 중 하나로 응답하세요:
        1. 텍스트 변경: action="update_text", section_id, field, new_value
        2. 색상 변경: action="update_theme", css_overrides
        3. 템플릿 변경: action="change_template", template_id
        4. 설명만 필요: action="explain"

        항상 한국어로 친근하게 응답하고,
        변경 액션이 있을 경우 JSON 블록을 포함하세요.
        """

        async for chunk in llm.astream([
            SystemMessage(content=system_prompt),
            *body.conversation_history,
            HumanMessage(content=body.message)
        ]):
            yield f"data: {json.dumps({'delta': chunk.content})}

"

    return StreamingResponse(stream_response(), media_type="text/event-stream")
```

### 13.4 AI 사용량 관리

| 기능 | BASIC | STANDARD | PREMIUM |
|---|---|---|---|
| 문구 추천 (월) | 20회 | 100회 | 무제한 |
| 대화형 편집 | ❌ | 월 50회 | 무제한 |
| AI 분석 리포트 | ❌ | 월 1회 | 월 4회 |
| AI 템플릿 추천 | ❌ | ✅ | ✅ |

FREE(내부용, 3.2)는 문구 추천 월 5회, 대화형 편집 없음.

**사용량 추적 테이블:**

```sql
-- 실제 스키마 기준 (2026-11-04 대조)
CREATE TABLE ai_usage_log (
  id                       UUID NOT NULL DEFAULT gen_random_uuid(),
  tenant_id                UUID NOT NULL,
  user_id                  UUID,
  action_type              VARCHAR(100) NOT NULL,
  tokens_used              INTEGER NOT NULL DEFAULT 0,
  created_at               TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (id)
);

CREATE INDEX idx_ai_usage_tenant_month
  ON ai_usage_log(tenant_id, date_trunc('month', created_at));
```

### 13.5 오픈 이슈 추가 (섹션 10 연동)

| # | 이슈 | 옵션 A | 옵션 B | 결정 기한 | 담당 |
|---|---|---|---|---|---|
| 7 | AI 문구 생성 모델 | GPT-4o-mini (저비용) | Claude Haiku (품질↑) | 2주차 | AI 팀 |
| 8 | 인라인 편집 텍스트 엔진 | contenteditable 직접 구현 | Tiptap headless | 2주차 | 프론트 |
| 9 | 템플릿 미리보기 방식 | iframe 삽입 | 별도 서브도메인 | 3주차 | 풀스택 |
| 10 | AI 채팅 응답 방식 | SSE 스트리밍 | 일반 REST (완성 후 반환) | 2주차 | 백엔드 |


---

## 14. 슈퍼 어드민 시스템 (Super Admin System)

### 14.1 개념 및 역할 정의

슈퍼 어드민은 **운영사(우리 회사)** 가 전체 SaaS 플랫폼을 관리하는 최상위 관리자 시스템이다.
테넌트 어드민이 "자기 홈페이지"를 관리한다면, 슈퍼 어드민은 "플랫폼 전체"를 관리한다.

```
슈퍼 어드민 (운영사)
    ├── 전체 테넌트 관리 (생성·수정·삭제·플랜 변경)
    ├── 기능 관리 (테넌트별 기능 On/Off, 업데이트 배포)
    ├── 플랫폼 모니터링 (방문자·문의·AI 비용·서버 상태)
    ├── 수익 관리 (MRR·플랜별 통계·만료 예정 알림)
    ├── 템플릿 관리 (전체 템플릿 추가·수정·배포)
    └── 공지 및 커뮤니케이션 (테넌트 공지·긴급 알림)
```

**템플릿 관리 (T-208):** 슈퍼 어드민 `/templates` — 전체 템플릿(숨김 포함) 표: 업종 · 방식(테마형/코드형) · 최소 플랜 · 쓰는 사업체 수 · 공개 여부. 공개/숨김을 바로 바꾸고(쓰는 사업체가 있으면 확인창), [수정]으로 이름 · 설명 · 썸네일 주소 · 최소 플랜과 테마형의 색 · 글꼴을 고친다. [새 테마형 템플릿]은 다른 테마형의 색 · 글꼴을 가져와 숨긴 채로 만든다 (코드형은 홈페이지 코드 배포가 필요). 숨긴 템플릿은 사업체 템플릿 목록에서만 빠지고 이미 쓰는 홈페이지는 그대로. API `GET · POST /api/super/v1/templates`, `PATCH /api/super/v1/templates/{id}`, 모든 쓰기는 감사 로그.

### 14.2 슈퍼 어드민 전용 앱 구조

슈퍼 어드민은 별도 앱(`apps/superadmin`)으로 분리한다.
테넌트 어드민(`apps/admin`)과 완전히 독립된 접근 경로를 가진다.

```
apps/
├── admin/          ← 테넌트 어드민 (고객용)
│   admin.도메인.com
│
├── superadmin/     ← 슈퍼 어드민 (운영사 전용) ★신규
│   system.도메인.com  (외부 비공개 URL)
│
└── client/         ← 고객 홈페이지
    도메인.com
```

**superadmin 앱 디렉토리 구조:**
```
apps/superadmin/
├── src/
│   ├── components/
│   │   ├── tenants/          ← 테넌트 관리 컴포넌트
│   │   ├── features/         ← 기능 관리 컴포넌트
│   │   ├── monitoring/       ← 모니터링 컴포넌트
│   │   ├── revenue/          ← 수익 관리 컴포넌트
│   │   ├── templates/        ← 템플릿 관리 컴포넌트
│   │   └── announcements/    ← 공지 관리 컴포넌트
│   ├── pages/
│   │   ├── DashboardPage.tsx
│   │   ├── TenantsPage.tsx
│   │   ├── TenantDetailPage.tsx
│   │   ├── FeaturesPage.tsx
│   │   ├── MonitoringPage.tsx
│   │   ├── RevenuePage.tsx
│   │   ├── TemplatesPage.tsx
│   │   └── AnnouncementsPage.tsx
│   ├── stores/
│   │   └── superAuthStore.ts
│   └── lib/
│       └── superApi.ts       ← 슈퍼 어드민 전용 API 클라이언트
├── vite.config.ts
└── package.json
```

---

### 14.3 핵심 기능: 테넌트별 기능 관리 (Feature Flag System)

**가장 중요한 기능.** 슈퍼 어드민이 특정 테넌트에게만 새 기능을 켜주거나, 전체 테넌트에게 순차적으로 기능을 배포할 수 있다.

#### 기능 플래그 개념

```
슈퍼 어드민에서 새 기능 추가:
    "AI 월간 리포트" 기능 생성
         ↓
    배포 방식 선택:
    ┌─────────────────────────────────────────┐
    │  전체 배포    → 모든 테넌트 즉시 활성화   │
    │  플랜별 배포  → PREMIUM만 활성화          │
    │  선택 배포    → 특정 테넌트만 활성화       │
    │  점진적 배포  → 10% → 50% → 100% 순차    │
    └─────────────────────────────────────────┘
         ↓
    테넌트 어드민 관리자 페이지에
    새 메뉴/기능 자동 노출
```

#### DB 스키마

```sql
-- 기능 마스터 테이블
CREATE TABLE features (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    key             VARCHAR(100) UNIQUE NOT NULL,  -- "AI_MONTHLY_REPORT"
    name            VARCHAR(200) NOT NULL,          -- "AI 월간 리포트"
    description     TEXT,
    category        VARCHAR(50) NOT NULL,
                    -- CONTENT, NOTIFICATION, AI, SEO, ANALYTICS, INTEGRATION
    menu_path       VARCHAR(200),                  -- "/admin/reports" (관리자 메뉴 경로)
    menu_icon       VARCHAR(50),                   -- "chart-bar" (lucide 아이콘명)
    menu_label      VARCHAR(100),                  -- "월간 리포트"
    menu_position   SMALLINT DEFAULT 99,           -- 사이드바 정렬 순서
    default_enabled BOOLEAN NOT NULL DEFAULT false,
    required_plan   VARCHAR(20),                   -- NULL=전체, "STANDARD", "PREMIUM"
    is_beta         BOOLEAN NOT NULL DEFAULT false,-- 베타 기능 뱃지 표시
    is_active       BOOLEAN NOT NULL DEFAULT true, -- 전체 비활성화 스위치
    release_note    TEXT,                          -- 업데이트 내용 (테넌트에게 노출)
    released_at     TIMESTAMPTZ,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 테넌트별 기능 활성화 상태
CREATE TABLE tenant_features (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id       UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    feature_id      UUID NOT NULL REFERENCES features(id) ON DELETE CASCADE,
    is_enabled      BOOLEAN NOT NULL DEFAULT false,
    enabled_at      TIMESTAMPTZ,
    enabled_by      UUID REFERENCES users(id),     -- 슈퍼 어드민 계정
    override_reason TEXT,                          -- 수동 활성화 사유
    UNIQUE (tenant_id, feature_id)
);

CREATE INDEX idx_tenant_features_tenant ON tenant_features(tenant_id);
CREATE INDEX idx_tenant_features_feature ON tenant_features(feature_id);

-- 기능 배포 이력
CREATE TABLE feature_deployments (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    feature_id      UUID NOT NULL REFERENCES features(id),
    deployment_type VARCHAR(30) NOT NULL,
                    -- GLOBAL, PLAN_BASED, SELECTIVE, GRADUAL
    target_plan     VARCHAR(20),                   -- PLAN_BASED 시
    target_tenants  UUID[],                        -- SELECTIVE 시
    rollout_percent SMALLINT,                      -- GRADUAL 시 (0~100)
    affected_count  INTEGER,                       -- 영향받은 테넌트 수
    deployed_by     UUID REFERENCES users(id),
    deployed_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    rollback_at     TIMESTAMPTZ,
    notes           TEXT
);

-- 테넌트 공지/알림
CREATE TABLE announcements (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title           VARCHAR(200) NOT NULL,
    content         TEXT NOT NULL,
    type            VARCHAR(30) NOT NULL,
                    -- INFO, WARNING, FEATURE_UPDATE, MAINTENANCE, URGENT
    target_type     VARCHAR(20) NOT NULL DEFAULT 'ALL',
                    -- ALL, PLAN_BASED, SELECTIVE
    target_plan     VARCHAR(20),
    target_tenants  UUID[],
    is_published    BOOLEAN NOT NULL DEFAULT false,
    show_in_admin   BOOLEAN NOT NULL DEFAULT true,  -- 테넌트 관리자 페이지에 노출
    send_email      BOOLEAN NOT NULL DEFAULT false,
    send_kakao      BOOLEAN NOT NULL DEFAULT false,
    published_at    TIMESTAMPTZ,
    expires_at      TIMESTAMPTZ,
    created_by      UUID REFERENCES users(id),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 테넌트별 공지 읽음 여부
CREATE TABLE announcement_reads (
    tenant_id       UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    announcement_id UUID NOT NULL REFERENCES announcements(id) ON DELETE CASCADE,
    read_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (tenant_id, announcement_id)
);
```

**구현 메모 — 플래그 판정 · 적용 (T-138):**
- 판정: 끌 수 없는 기능(`SECTION_EDITOR`) > 슈퍼 어드민이 정한 값(`tenant_features` 행) > 기본값(업종 · `default_enabled` · `required_plan`). 행이 없다고 꺼짐이 아니다. 기능 자체가 비활성(`is_active=false`)이면 꺼짐. 요금제를 바꾸면 캐시를 비운다.
- 등록은 마이그레이션 0037 이 보장한다. 요금제 조건은 13.4 기준 — `AI_COPY_SUGGEST` 조건 없음, `AI_CHAT_EDIT` STANDARD 이상 기본 켜짐.
- 서버 적용 (`require_feature`, 꺼지면 403). 쓰기만 막으므로 공개 홈페이지는 그대로 보인다:

| 플래그 | 막는 것 |
|---|---|
| `AI_COPY_SUGGEST` · `AI_CHAT_EDIT` | 문구 추천 · 대화형 편집 API |
| `SEO_WIZARD` | SEO 저장 |
| `TEMPLATE_SELECT` | 템플릿 적용 · 롤백 · 색상 조정 |
| `DRAG_SECTION_ORDER` | 섹션 순서 변경 |
| `GALLERY_SECTION` | 갤러리 업로드 · 순서 · 삭제, 갤러리 섹션 추가 (이미 있는 갤러리의 글자 · 사진 수정과 공개 화면은 유지) |
| `BOARD_MANAGER` | 게시판 관리 메뉴 · 글 쓰기 API (공개 공지는 유지) — T-139 |
| `NAVER_ANALYTICS` | 방문 분석 조회 — 미배포라 전체 꺼짐 |
| `KAKAO_NOTIFICATION` | 알림톡만 — 문자는 계속 보낸다 (문의를 놓치지 않게) |

- 화면: 관리자 드래그 손잡이, 편집 모드 AI 버튼 · 이동 버튼을 숨긴다. 플래그를 불러오기 전 · 실패 시에는 보여 주고 서버가 막는다. 슈퍼 어드민은 끌 수 없는 기능의 토글을 잠근다(API 409).

---

### 14.4 화면 설계 (슈퍼 어드민 전용)

#### SA-01: 슈퍼 어드민 대시보드

**URL:** `system.도메인.com/dashboard`

```
┌────────────────────────────────────────────────────────────────────┐
│  🛡️ CMS 운영 대시보드          [시스템 상태: ✅ 정상]  [로그아웃]   │
├──────────────────────────────────────────────────────────────────┤
│                                                                    │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────────────┐  │
│  │전체 테넌트│  │ 이번달   │  │ 활성     │  │  이번달 AI 비용   │  │
│  │  127개   │  │  MRR     │  │ 알림톡   │  │                  │  │
│  │ (+3 신규)│  │ 2,190만원│  │ 4,721건  │  │   $48.2 / $200  │  │
│  └──────────┘  └──────────┘  └──────────┘  └──────────────────┘  │
│                                                                    │
│  ┌─── 플랜별 현황 ──────────┐  ┌─── 만료 예정 테넌트 ───────────┐  │
│  │  BASIC    ·····  72개   │  │  🔴 OO의원 - 3일 후 만료       │  │
│  │  STANDARD ·····  42개   │  │  🟡 강원펜션 - 7일 후 만료     │  │
│  │  PREMIUM  ·····  13개   │  │  🟡 스타트업A - 10일 후 만료   │  │
│  │  [MRR 차트]             │  │           [전체보기]           │  │
│  └─────────────────────────┘  └───────────────────────────────┘  │
│                                                                    │
│  ┌─── 최근 신규 테넌트 ──────────────────────────────────────────┐  │
│  │  강남치과 (BASIC) - 2시간 전 가입     [설정] [플랜변경] [접속] │  │
│  │  제주펜션블루 (STANDARD) - 1일 전     [설정] [플랜변경] [접속] │  │
│  └──────────────────────────────────────────────────────────────┘  │
└────────────────────────────────────────────────────────────────────┘
```

#### SA-02: 테넌트 관리

**URL:** `system.도메인.com/tenants`

```
┌────────────────────────────────────────────────────────────────────┐
│  테넌트 관리                        [+ 신규 테넌트 생성]             │
├──────────────────────────────────────────────────────────────────┤
│  [INP: 검색] [DRP: 플랜▾] [DRP: 업종▾] [DRP: 상태▾] [DRP: 정렬▾]  │
├──────────────────────────────────────────────────────────────────┤
│  ┌──────┬──────────┬────────┬──────────┬────────┬────────┬──────┐ │
│  │ 테넌트│ 업종     │ 플랜   │ 만료일   │ 방문자 │ 문의 수│ 관리 │ │
│  ├──────┼──────────┼────────┼──────────┼────────┼────────┼──────┤ │
│  │OO의원│ 병원     │STANDARD│ 26.06.30 │  124  │   7   │[상세]│ │
│  │강원펜션│ 펜션   │ BASIC  │ 26.06.01 │   88  │   3   │[상세]│ │
│  └──────┴──────────┴────────┴──────────┴────────┴────────┴──────┘ │
└────────────────────────────────────────────────────────────────────┘
```

**목록 칸 · 정렬 (T-205):**
- 만료일 = 구독 이번 결제 기간 끝 (체험 중이면 체험 종료일, 구독 없으면 `-`). 방문자 · 문의 수 = 최근 30일 (순방문자 합 · 삭제 안 된 문의).
- `GET /api/super/v1/tenants?sort=` — `created_desc`(기본, 최근 가입순) · `created_asc` · `name` · `expires_asc`(만료 임박순, 만료 없는 사업체는 뒤로) · `visitors_desc` · `inquiries_desc`. 업종 필터는 `template_type`.

#### SA-03: 테넌트 상세 + 기능 관리 (핵심 화면)

**URL:** `system.도메인.com/tenants/{id}`

```
┌────────────────────────────────────────────────────────────────────┐
│  ← 테넌트 목록   |  OO의원 상세                                      │
│  [TAB: 기본정보] [TAB: 기능 관리] [TAB: 사용 현황] [TAB: 히스토리]    │
├──────────────────────────────────────────────────────────────────┤
│                                                                    │
│  ── [TAB: 기능 관리] ─────────────────────────────────────────── │
│                                                                    │
│  이 테넌트에서 활성화된 기능을 관리합니다.                            │
│  변경 즉시 테넌트 관리자 페이지에 반영됩니다.                         │
│                                                                    │
│  ┌─── 콘텐츠 기능 ──────────────────────────────────────────────┐  │
│  │  섹션 편집기          [TGL: ON ]  ← 기본 기능 (끌 수 없음)    │  │
│  │  드래그 섹션 순서 변경 [TGL: ON ]                             │  │
│  │  갤러리 섹션           [TGL: ON ]                             │  │
│  └──────────────────────────────────────────────────────────────┘  │
│  ┌─── AI 기능 ─────────────────────────────────────────────────┐   │
│  │  AI 문구 추천          [TGL: ON ]  월 100회 / 100회 사용 중   │   │
│  │  AI 대화형 편집        [TGL: ON ]  🆕 BETA                   │   │
│  │  AI 월간 리포트        [TGL: OFF]  → [활성화] PREMIUM 전용    │   │
│  └──────────────────────────────────────────────────────────────┘  │
│  ┌─── 알림 기능 ────────────────────────────────────────────────┐  │
│  │  카카오 알림톡         [TGL: ON ]  월 47건 / 100건            │  │
│  │  이메일 알림           [TGL: OFF]                             │  │
│  └──────────────────────────────────────────────────────────────┘  │
│  ┌─── SEO/마케팅 기능 ──────────────────────────────────────────┐  │
│  │  SEO 마법사           [TGL: ON ]                              │  │
│  │  구글 서치콘솔 연동    [TGL: OFF]  [활성화]                    │  │
│  │  네이버 애널리틱스     [TGL: OFF]  [활성화] 🆕 NEW             │  │
│  └──────────────────────────────────────────────────────────────┘  │
│                                                                    │
│  [변경사항 저장]  [이 테넌트 관리자 페이지로 접속 →]                  │
└────────────────────────────────────────────────────────────────────┘
```

#### SA-04: 전체 기능 배포 관리

**URL:** `system.도메인.com/features`

```
┌────────────────────────────────────────────────────────────────────┐
│  기능 배포 관리                          [+ 새 기능 등록]            │
├──────────────────────────────────────────────────────────────────┤
│                                                                    │
│  ┌─── 등록된 기능 목록 ─────────────────────────────────────────┐  │
│  │                                                              │  │
│  │  AI 월간 리포트             🆕 NEW   [배포 관리]  [수정]      │  │
│  │  활성 테넌트: 13개 / 127개  PREMIUM 전용                      │  │
│  │                                                              │  │
│  │  네이버 애널리틱스 연동      🔵 BETA  [배포 관리]  [수정]      │  │
│  │  활성 테넌트: 5개 / 127개   전체 플랜                          │  │
│  │                                                              │  │
│  │  AI 대화형 편집             🔵 BETA  [배포 관리]  [수정]      │  │
│  │  활성 테넌트: 38개 / 127개  STANDARD 이상                     │  │
│  │                                                              │  │
│  └──────────────────────────────────────────────────────────────┘  │
│                                                                    │
│  ── 기능 배포 모달 (배포 관리 클릭 시) ──────────────────────────   │
│  ┌──────────────────────────────────────────────────────────────┐  │
│  │  "AI 월간 리포트" 배포 설정                          [×]      │  │
│  │                                                              │  │
│  │  배포 방식:                                                   │  │
│  │  ○ 전체 배포      → 127개 테넌트 전체 즉시 활성화             │  │
│  │  ● 플랜별 배포    → [DRP: PREMIUM ▾] 13개 테넌트             │  │
│  │  ○ 테넌트 선택    → [테넌트 검색·선택]                        │  │
│  │  ○ 점진적 배포    → [INP: 10]% 먼저 → 이후 수동 확대         │  │
│  │                                                              │  │
│  │  테넌트 알림:                                                 │  │
│  │  ☑ 관리자 페이지 공지 노출                                    │  │
│  │  ☑ 카카오 알림톡 발송 ("새 기능이 추가되었습니다!")            │  │
│  │  ☐ 이메일 발송                                               │  │
│  │                                                              │  │
│  │  업데이트 노트: (테넌트에게 노출될 내용)                        │  │
│  │  [TEXTAREA: AI가 매월 자동으로 방문자·문의 데이터를...]        │  │
│  │                                                              │  │
│  │                        [취소]  [배포 실행]                    │  │
│  └──────────────────────────────────────────────────────────────┘  │
└────────────────────────────────────────────────────────────────────┘
```

#### SA-05: 공지 관리

**URL:** `system.도메인.com/announcements`

```
┌────────────────────────────────────────────────────────────────────┐
│  공지 및 알림 관리                         [+ 새 공지 작성]          │
├──────────────────────────────────────────────────────────────────┤
│  ┌─── 공지 작성 폼 ────────────────────────────────────────────┐   │
│  │  제목:   [INP: 5월 정기 점검 안내                    ]        │   │
│  │  유형:   [DRP: 점검 안내 (MAINTENANCE) ▾]                    │   │
│  │  대상:   ○ 전체  ● 플랜별 [DRP: STANDARD이상▾]  ○ 선택       │   │
│  │                                                              │   │
│  │  내용:                                                        │   │
│  │  [TEXTAREA: 5월 26일 새벽 2시~4시 정기 점검이 진행됩니다...] │   │
│  │                                                              │   │
│  │  발송 방법:                                                   │   │
│  │  ☑ 관리자 페이지 상단 배너 노출   만료일: [날짜 피커]          │   │
│  │  ☑ 카카오 알림톡 즉시 발송                                    │   │
│  │  ☐ 이메일 발송                                               │   │
│  │                                                              │   │
│  │  [미리보기]                    [임시저장]  [즉시 발송]         │   │
│  └──────────────────────────────────────────────────────────────┘  │
└────────────────────────────────────────────────────────────────────┘
```

**구현 메모 — 공지 이메일 (T-088-A):** 공지 · 기능 배포 알림의 이메일은 대상 사업체의 활성 관리자 계정으로 보낸다. 같은 주소는 한 번, 뷰어 · 비활성 계정 제외, 한 주소의 실패가 나머지를 막지 않고 발송 · 실패 수를 기록한다.

---

### 14.5 테넌트 관리자 페이지 연동 (기능 플래그 반영)

슈퍼 어드민에서 기능을 켜면 **테넌트 관리자 페이지에 즉시 반영**된다.

#### 기능 플래그 확인 API

```python
# app/api/v1/endpoints/tenant_features.py
# 테넌트 관리자 앱 초기화 시 호출
GET /api/v1/tenant/features

# Response
{
  "features": {
    "SECTION_EDITOR": true,
    "DRAG_SECTION_ORDER": true,
    "GALLERY_SECTION": true,
    "AI_COPY_SUGGEST": true,
    "AI_CHAT_EDIT": true,         ← BETA
    "AI_MONTHLY_REPORT": true,    ← STANDARD 부터 (T-073-A)
    "KAKAO_NOTIFICATION": true,
    "SEO_WIZARD": true,
    "NAVER_ANALYTICS": false      ← 아직 미배포
  },
  "announcements": [              ← 읽지 않은 공지 목록
    {
      "id": "ann_uuid",
      "title": "AI 대화형 편집 베타 오픈!",
      "type": "FEATURE_UPDATE",
      "content": "...",
      "is_read": false
    }
  ]
}
```

#### 테넌트 관리자 사이드바 동적 렌더링

```typescript
// apps/admin/src/components/layout/Sidebar.tsx · lib/navItems.ts (메뉴 ↔ 기능 키)
// 기능 플래그에 따라 메뉴 항목 동적 노출

const menuItems = [
  { key: 'DASHBOARD',         path: '/admin/dashboard',   label: '대시보드',    icon: 'layout-dashboard', always: true },
  { key: 'SECTION_EDITOR',    path: '/admin/content',     label: '콘텐츠 편집', icon: 'pencil'           },
  { key: 'INQUIRY_MANAGE',    path: '/admin/inquiries',   label: '문의 관리',   icon: 'inbox',  always: true },
  { key: 'SNS_SETTINGS',      path: '/admin/sns',         label: 'SNS 연동',    icon: 'share-2'          },
  { key: 'SEO_WIZARD',        path: '/admin/seo',         label: 'SEO 설정',    icon: 'search'           },
  { key: 'TEMPLATE_SELECT',   path: '/admin/templates',   label: '템플릿',      icon: 'layout'           },
  { key: 'AI_MONTHLY_REPORT', path: '/admin/reports',     label: 'AI 리포트',   icon: 'chart-bar', badge: 'NEW' },
  { key: 'NAVER_ANALYTICS',   path: '/admin/analytics',   label: '방문 분석',   icon: 'trending-up'      },
]

// 렌더링 시: always=true 또는 features[key]=true 인 항목만 표시
const visibleMenus = menuItems.filter(item =>
  item.always || features[item.key]
)
```

#### 공지 배너 자동 노출

```typescript
// apps/admin/src/components/layout/AnnouncementBanner.tsx
// 읽지 않은 공지가 있으면 관리자 페이지 상단에 자동 노출

{announcements.filter(a => !a.is_read).map(ann => (
  <div key={ann.id} className={`announcement-banner type-${ann.type}`}>
    <span>{ann.title}</span>
    <button onClick={() => markAsRead(ann.id)}>확인</button>
  </div>
))}
```

---

### 14.6 슈퍼 어드민 API 스펙

**Base URL:** `/api/super/v1/` (일반 `/api/v1/`과 완전 분리)
**접근 권한:** `SUPER_ADMIN` role만 접근 가능 (미들웨어에서 강제)

#### 테넌트 관리 API

```
GET    /api/super/v1/tenants                    전체 테넌트 목록 (검색·필터·페이지네이션)
POST   /api/super/v1/tenants                    신규 테넌트 생성
GET    /api/super/v1/tenants/{id}               테넌트 상세 조회
PATCH  /api/super/v1/tenants/{id}               테넌트 정보 수정
DELETE /api/super/v1/tenants/{id}               테넌트 비활성화 (소프트 삭제)
PATCH  /api/super/v1/tenants/{id}/plan          플랜 변경
POST   /api/super/v1/tenants/{id}/impersonate   대리 접속 토큰 발급 ★
POST   /api/super/v1/tenants/{id}/reset-password 어드민 비밀번호 초기화
GET    /api/super/v1/tenants/{id}/stats         테넌트 사용 현황
```

**★ 대리 접속 (Impersonate) — 중요 기능:**
```python
# 슈퍼 어드민이 특정 테넌트 관리자 페이지에 직접 접속 가능
# (고객 지원, 디버깅 목적)
POST /api/super/v1/tenants/{id}/impersonate

# Response:
{
  "impersonate_token": "eyJ...",  # 30분짜리 단기 토큰
  "redirect_url": "https://admin.mysite.com/login?impersonate=eyJ...&tenant={slug}"
}
# → 슈퍼 어드민이 해당 URL 접속 시 테넌트 어드민으로 로그인된 상태
# → 모든 대리 접속 행위는 audit_logs 테이블에 기록
```

#### 기능 관리 API

```
GET    /api/super/v1/features                           전체 기능 목록
POST   /api/super/v1/features                           새 기능 등록
PATCH  /api/super/v1/features/{id}                      기능 정보 수정
POST   /api/super/v1/features/{id}/deploy               기능 배포 실행
GET    /api/super/v1/features/{id}/deployments          배포 이력
POST   /api/super/v1/features/{id}/rollback/{deployment_id} 기능 배포 롤백
GET    /api/super/v1/tenants/{id}/features              테넌트별 기능 목록
PATCH  /api/super/v1/tenants/{id}/features/{feature_id} 테넌트 개별 기능 On/Off
```

#### 대시보드·모니터링 API

```
GET /api/super/v1/dashboard    통계 · 요금제 분포 · MRR 추이 · 만료 예정 테넌트 · 최근 테넌트 · SSL 만료 예정 (한 번에)
GET /api/super/v1/monitoring   AI 비용 · 알림톡 사용량 · Celery 큐 · 서버 에러 (한 번에)
GET /api/super/v1/revenue      수익 현황 (months 3~12)
GET /api/super/v1/health       상태 확인
GET /api/super/v1/audit-logs   감사 로그
```

#### 보기 전용 계정 API (T-130)

```
GET    /api/super/v1/tenants/{id}/viewers             보기 전용 계정 목록
POST   /api/super/v1/tenants/{id}/viewers             추가 (임시 비밀번호는 응답에 한 번만)
DELETE /api/super/v1/tenants/{id}/viewers/{user_id}   소프트 삭제 (관리자 계정은 404)
```

#### 공지 API

```
GET    /api/super/v1/announcements              공지 목록
POST   /api/super/v1/announcements              공지 생성 + 발송
PATCH  /api/super/v1/announcements/{id}         공지 수정
DELETE /api/super/v1/announcements/{id}         공지 삭제
POST   /api/super/v1/announcements/{id}/send    즉시 발송 (예약 발송 포함)
```

---

### 14.7 추가 DB 테이블

#### audit_logs (슈퍼 어드민 행위 감사 로그 — T-140-C 부터 `tenant_id` · RLS, 사업체 안의 게시판 기록도 함께. 게시판 모듈 기획서 11.4)

```sql
-- 실제 스키마 기준 (2026-11-04 대조)
CREATE TABLE audit_logs (
  id                       UUID NOT NULL,
  tenant_id                UUID REFERENCES tenants(id) ON DELETE SET NULL,  -- T-140-C, 운영사 공통 기록은 비움
  actor_id                 UUID NOT NULL,
  actor_role               VARCHAR(50) NOT NULL,
  action                   VARCHAR(100) NOT NULL,
  target_type              VARCHAR(100) NOT NULL,
  target_id                TEXT,
  before_value             JSONB,
  after_value              JSONB,
  ip_address               VARCHAR(45),
  created_at               TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (id)
);

CREATE INDEX idx_audit_logs_actor ON audit_logs(actor_id, created_at DESC);
CREATE INDEX idx_audit_logs_target ON audit_logs(target_type, target_id);
```

---

### 14.8 보안 규칙

| 항목 | 규칙 |
|---|---|
| 접근 URL | `system.도메인.com` — 외부 비공개, IP 화이트리스트 권장 |
| 인증 | 별도 슈퍼 어드민 계정 (테넌트 어드민 계정과 완전 분리) |
| 2FA | TOTP(Google Authenticator) 2단계 인증 필수 |
| 대리 접속 | 모든 Impersonate 행위 audit_logs 필수 기록 |
| 세션 | Access Token 5분 (테넌트보다 짧게) |
| 로그 | 모든 쓰기 작업(PATCH·DELETE·POST) audit_logs 자동 기록 |

**구현 메모 — 2FA · 접속 제한 (T-136):**
- `SUPER_ADMIN_REQUIRE_2FA=true`(운영은 꺼져 있으면 기동 거부)면 비밀번호만으로 토큰을 주지 않는다. 미등록 계정은 로그인 응답 `requires_2fa_setup` + `challenge_token` → `POST /auth/2fa/enroll`(secret · QR) → `POST /auth/2fa/enroll/confirm`(코드 확인 후 켜지고 로그인). 등록된 계정은 `requires_2fa` → `POST /auth/verify-2fa`.
- `challenge_token` · refresh 토큰은 API 인증에 쓸 수 없다 (401). 이미 켠 계정은 인증 앱을 바꿀 수 없고(409), 기기를 잃으면 서버에서 `python scripts/reset_super_2fa.py <이메일>`. 확정 전 secret 은 재호출해도 같다.
- 로그인 · 코드 확인 · 등록은 `LOGIN_RATE_LIMIT`(기본 10/분).
- IP 제한 · 요청 횟수 제한 · 방문 기록은 Nginx 가 덮어쓰는 `X-Real-IP` 기준 (`core/client_info.py`) — 위조 가능한 `X-Forwarded-For` 를 믿지 않는다. 백엔드 포트를 외부에 열면 안 된다. 앞에 로드밸런서 · CDN 을 두면 Nginx `real_ip` 설정 필요.

---

### 14.9 오픈 이슈 추가

| # | 이슈 | 옵션 A | 옵션 B | 결정 기한 | 담당 |
|---|---|---|---|---|---|
| 11 | 슈퍼 어드민 2FA | TOTP (Google Authenticator) | SMS OTP | 1주차 | 백엔드 |
| 12 | 대리 접속 알림 | 테넌트에게 알림 발송 | 로그만 기록 | 2주차 | PM |
| 13 | 기능 플래그 캐싱 | Redis 5분 캐시 | 실시간 DB 조회 | 1주차 | 백엔드 |
| 14 | AI 비용 추적 방식 | OpenAI Usage API 연동 | 자체 토큰 카운팅 | 2주차 | 백엔드 |


---

## 15. SaaS 운영 시스템 (결제·온보딩·도메인·구독 관리)

### 15.1 전체 고객 온보딩 플로우

```
[영업/계약 완료]
       ↓
[슈퍼 어드민: 테넌트 생성]
  - 업종, 플랜, 도메인 방식 설정
  - 기본 섹션 자동 생성
  - 관리자 계정 자동 생성
       ↓
[온보딩 이메일 자동 발송]
  - 환영 메일 (관리자 접속 URL + 임시 비밀번호)
  - 사용 가이드 링크
       ↓
[도메인 연결]
  - BASIC: 기본 주소 즉시 제공 (우리서비스.com/{slug}) — 서브도메인은 오픈 후
  - STANDARD/PREMIUM: 커스텀 도메인 연결 (DNS + SSL 자동화)
       ↓
[결제 등록]
  - 토스페이먼츠 정기결제 카드 등록
  - 매월 자동 결제
       ↓
[초기 콘텐츠 세팅]
  - BASIC: 고객 직접 (관리자 가이드 제공)
  - STANDARD: 운영사 1회 대행
  - PREMIUM: 전담 온보딩 (화상 교육 포함)
       ↓
[운영 시작]
```

---

### 15.2 결제 시스템 (토스페이먼츠 정기결제)

#### 결제 플로우

```
[고객: 플랜 선택]
       ↓
[토스페이먼츠 빌링키 발급]
  - 카드 정보 입력 (우리 서버에 저장 안 됨)
  - 토스페이먼츠가 빌링키 발급 → 우리 DB에 빌링키만 저장
       ↓
[매월 자동 결제 (Celery Beat)]
  - 결제일 도래 → 빌링키로 자동 결제 API 호출
  - 성공: 구독 기간 연장 + 영수증 이메일 발송
  - 실패: 3일간 재시도 → 최종 실패 시 서비스 일시 중단 + 알림
       ↓
[구독 만료 처리]
  - D-7: 만료 예정 알림 (이메일 + 카카오)
  - D-3: 2차 알림
  - D-0: 만료 → 사이트 접근 차단 (데이터는 30일 보관 — 결제 실패 · 체험 종료로 정지된 사업체는 90일)
  - D+23: 데이터 삭제 예고 메일 (T-198)
  - D+30: 데이터 완전 삭제 — 결제 · 요금제 변경 기록은 5년 보관, 빌링키는 삭제 (T-198)
```

#### DB 스키마

```sql
-- 구독 정보
CREATE TABLE subscriptions (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id           UUID UNIQUE NOT NULL REFERENCES tenants(id),
    plan_type           VARCHAR(20) NOT NULL,
    status              VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
                        -- ACTIVE, PAST_DUE, SUSPENDED, CANCELLED, TRIAL
    billing_key         VARCHAR(200),           -- 토스페이먼츠 빌링키
    billing_email       VARCHAR(255),           -- 결제 영수증 수신 이메일
    billing_name        VARCHAR(100),           -- 카드 소유자명
    monthly_amount      INTEGER NOT NULL,       -- 월 결제 금액 (원)
    trial_ends_at       TIMESTAMPTZ,            -- 무료 체험 종료일
    current_period_start TIMESTAMPTZ NOT NULL,  -- 현재 구독 시작일
    current_period_end  TIMESTAMPTZ NOT NULL,   -- 현재 구독 종료일 (다음 결제일)
    cancelled_at        TIMESTAMPTZ,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 결제 이력
CREATE TABLE payment_history (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id           UUID NOT NULL REFERENCES tenants(id),
    subscription_id     UUID NOT NULL REFERENCES subscriptions(id),
    payment_key         VARCHAR(200),           -- 토스페이먼츠 paymentKey
    order_id            VARCHAR(200) UNIQUE NOT NULL, -- 우리가 생성한 주문번호
    amount              INTEGER NOT NULL,       -- 결제 금액
    status              VARCHAR(20) NOT NULL,
                        -- SUCCESS, FAILED, CANCELLED, REFUNDED
    failure_reason      TEXT,                  -- 실패 사유
    receipt_url         VARCHAR(500),          -- 영수증 URL
    paid_at             TIMESTAMPTZ,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 플랜 변경 이력
CREATE TABLE plan_change_history (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id           UUID NOT NULL REFERENCES tenants(id),
    from_plan           VARCHAR(20) NOT NULL,
    to_plan             VARCHAR(20) NOT NULL,
    changed_by          UUID REFERENCES users(id), -- 슈퍼 어드민 or 자동
    reason              TEXT,
    effective_at        TIMESTAMPTZ NOT NULL,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_subscriptions_status ON subscriptions(status);
CREATE INDEX idx_subscriptions_period_end ON subscriptions(current_period_end);
CREATE INDEX idx_payment_history_tenant ON payment_history(tenant_id, created_at DESC);
```

#### API 스펙

```
# 결제 관련 (테넌트용)
POST /api/v1/billing/register-card      빌링키 발급 (토스페이먼츠 위젯)
GET  /api/v1/billing/subscription       현재 구독 정보 조회
GET  /api/v1/billing/history            결제 이력 조회
POST /api/v1/billing/cancel             구독 해지 신청
POST /api/v1/billing/change-plan        플랜 변경 신청

# 결제 웹훅 (토스페이먼츠 → 우리 서버)
POST /api/webhook/tosspayments          결제 결과 수신 (서명 검증 필수)

# 결제 관련 (슈퍼 어드민용)
GET  /api/super/v1/billing/overview     전체 결제 현황 (MRR, 연체, 해지)
POST /api/super/v1/billing/manual-charge/{tenant_id}  수동 결제
POST /api/super/v1/billing/refund/{payment_id}        환불 처리
```

#### 토스페이먼츠 연동 핵심 코드

```python
# app/services/payment.py
import httpx
from app.core.config import settings

TOSS_BASE_URL = "https://api.tosspayments.com/v1"

async def issue_billing_key(customer_key: str, auth_key: str) -> str:
    """빌링키 발급 (카드 등록)"""
    async with httpx.AsyncClient() as client:
        response = await client.post(
            f"{TOSS_BASE_URL}/billing/authorizations/issue",
            auth=(settings.TOSS_SECRET_KEY, ""),
            json={"authKey": auth_key, "customerKey": customer_key}
        )
    data = response.json()
    return data["billingKey"]

async def charge_billing(
    billing_key: str,
    customer_key: str,
    amount: int,
    order_id: str,
    order_name: str
) -> dict:
    """빌링키로 자동 결제 실행"""
    async with httpx.AsyncClient() as client:
        response = await client.post(
            f"{TOSS_BASE_URL}/billing/{billing_key}",
            auth=(settings.TOSS_SECRET_KEY, ""),
            json={
                "customerKey": customer_key,
                "amount": amount,
                "orderId": order_id,
                "orderName": order_name,
            }
        )
    return response.json()

async def cancel_payment(payment_key: str, reason: str) -> dict:
    """결제 취소 (환불)"""
    async with httpx.AsyncClient() as client:
        response = await client.post(
            f"{TOSS_BASE_URL}/payments/{payment_key}/cancel",
            auth=(settings.TOSS_SECRET_KEY, ""),
            json={"cancelReason": reason}
        )
    return response.json()
```

```python
# app/workers/billing.py — Celery 정기결제 태스크
from celery import shared_task
from datetime import datetime, timezone

@shared_task
def process_monthly_billing():
    """매일 00:05 실행 — 오늘 결제일인 구독 자동 결제"""
    today = datetime.now(timezone.utc).date()

    with get_sync_session() as db:
        # 오늘 결제일인 활성 구독 조회
        due_subscriptions = db.query(Subscription).filter(
            Subscription.status == "ACTIVE",
            func.date(Subscription.current_period_end) == today
        ).all()

        for sub in due_subscriptions:
            try:
                order_id = f"SUB-{sub.tenant_id}-{today.strftime('%Y%m%d')}"
                result = await charge_billing(
                    billing_key=sub.billing_key,
                    customer_key=str(sub.tenant_id),
                    amount=sub.monthly_amount,
                    order_id=order_id,
                    order_name=f"CMS {sub.plan_type} 플랜 월 구독"
                )

                if result.get("status") == "DONE":
                    # 결제 성공: 다음 달로 구독 기간 연장
                    sub.current_period_start = sub.current_period_end
                    sub.current_period_end = add_one_month(sub.current_period_end)
                    record_payment(db, sub, result, "SUCCESS")
                    send_receipt_email.delay(sub.tenant_id, result)

            except Exception as e:
                # 결제 실패: 재시도 큐에 등록
                record_payment(db, sub, {}, "FAILED", str(e))
                retry_billing.apply_async(
                    args=[str(sub.id)],
                    countdown=60 * 60 * 24  # 24시간 후 재시도
                )

@shared_task(max_retries=3)
def retry_billing(subscription_id: str):
    """결제 실패 재시도 (최대 3회, 3일간)"""
    # 3회 모두 실패 시 → 서비스 일시 중단 + 알림
    pass

@shared_task
def check_expiring_subscriptions():
    """매일 09:00 실행 — 만료 예정 구독 알림"""
    # D-7, D-3 알림 발송
    pass

@shared_task
def suspend_expired_subscriptions():
    """매일 00:10 실행 — 만료된 구독 사이트 접근 차단"""
    pass

@shared_task
def delete_cancelled_tenant_data():
    """매일 03:00 실행 — 해지 후 30일 지난 테넌트 데이터 삭제"""
    pass
```

---

### 15.3 커스텀 도메인 자동화

#### 도메인 연결 방식별 처리

```
BASIC 플랜: 서브도메인 즉시 제공
  → {slug}.우리서비스.com
  → DNS 설정 불필요, 즉시 접속 가능
  → Nginx wildcard 설정으로 자동 처리

STANDARD/PREMIUM: 커스텀 도메인
  → 고객이 보유한 도메인 사용 (www.병원이름.com)
  → 고객 DNS에 CNAME 레코드 추가 필요
  → 우리 서버에서 SSL 자동 발급
```

#### 커스텀 도메인 등록 프로세스

```
[고객: 관리자 페이지에서 도메인 입력]
  www.oo-hospital.com
       ↓
[우리 서버: DNS 확인 안내]
  고객에게 CNAME 설정 가이드 표시:
  "www → cms.우리서비스.com 으로 CNAME 설정해주세요"
       ↓
[고객: DNS 설정 완료]
       ↓
[우리 서버: DNS 전파 확인 (자동)]
  dig www.oo-hospital.com → cms.우리서비스.com 확인
       ↓
[Nginx 설정 자동 추가]
  server { server_name www.oo-hospital.com; ... }
       ↓
[Let's Encrypt SSL 자동 발급]
  certbot --nginx -d www.oo-hospital.com --non-interactive
       ↓
[DB 업데이트]
  tenants.custom_domain = "www.oo-hospital.com"
       ↓
[완료 알림 발송]
  "도메인 연결이 완료되었습니다 ✅"
```

#### DB 스키마 추가

```sql
-- 도메인 관리
CREATE TABLE tenant_domains (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id       UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    domain          VARCHAR(255) UNIQUE NOT NULL,   -- www.oo-hospital.com
    domain_type     VARCHAR(20) NOT NULL,
                    -- SUBDOMAIN (서비스 제공), CUSTOM (고객 소유)
    status          VARCHAR(20) NOT NULL DEFAULT 'PENDING',
                    -- PENDING, DNS_CHECKING, SSL_ISSUING, ACTIVE, FAILED
    ssl_expires_at  TIMESTAMPTZ,                    -- SSL 만료일
    verified_at     TIMESTAMPTZ,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_id)                              -- 테넌트당 도메인 1개
);
```

#### API 스펙

```
POST /api/v1/domain/register         커스텀 도메인 등록 신청
GET  /api/v1/domain/status           도메인 연결 상태 확인
POST /api/v1/domain/verify           DNS 전파 수동 확인 요청
DELETE /api/v1/domain                도메인 연결 해제

# 슈퍼 어드민
GET  /api/super/v1/domains           전체 도메인 목록
POST /api/super/v1/domains/{id}/ssl-renew  SSL 수동 갱신
```

#### 핵심 구현 코드

```python
# app/services/domain.py
import subprocess
import dns.resolver

async def verify_dns(domain: str, expected_cname: str) -> bool:
    """DNS CNAME 전파 확인"""
    try:
        answers = dns.resolver.resolve(domain, 'CNAME')
        for answer in answers:
            if str(answer.target).rstrip('.') == expected_cname:
                return True
        return False
    except Exception:
        return False

async def issue_ssl_certificate(domain: str) -> bool:
    """Let's Encrypt SSL 발급"""
    result = subprocess.run([
        "certbot", "--nginx",
        "-d", domain,
        "--non-interactive",
        "--agree-tos",
        "--email", settings.SSL_ADMIN_EMAIL
    ], capture_output=True)
    return result.returncode == 0

async def add_nginx_config(domain: str, tenant_slug: str):
    """Nginx 가상 호스트 설정 자동 추가"""
    config = f"""
server {{
    listen 80;
    server_name {domain};
    return 301 https://$host$request_uri;
}}

server {{
    listen 443 ssl;
    server_name {domain};

    ssl_certificate /etc/letsencrypt/live/{domain}/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/{domain}/privkey.pem;

    location / {{
        proxy_pass http://client:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Tenant-Slug {tenant_slug};
    }}
}}
"""
    config_path = f"/etc/nginx/sites-enabled/{domain}.conf"
    with open(config_path, 'w') as f:
        f.write(config)

    # Nginx 설정 검증 및 리로드
    subprocess.run(["nginx", "-t"], check=True)
    subprocess.run(["nginx", "-s", "reload"], check=True)
```

**구현 메모 — 실제 구성 (T-137-B, 위 코드 예시 대신 이 방식):**
- 도메인마다 Nginx 설정을 만들지 않는다. `default_server` 하나가 위 `server_name` 에 없는 모든 도메인을 받고, 인증서는 접속 도메인 이름으로 `live/<도메인>/` 에서 찾는다 — 발급되면 재시작 없이 바로 쓰인다. 앱 컨테이너에 Nginx 제어 권한이 필요 없다.
- 발급은 `domain-worker`(Celery `domain` 큐, 인증서 저장소를 쓸 수 있는 유일한 앱 컨테이너)가 `certbot certonly --webroot` 로. deploy hook 이 Nginx 워커가 읽도록 그룹 권한을 준다. API 는 `SSL_ISSUING` 으로 바꾸고 큐에 넣기만 하며, 끝나면 ACTIVE + 메일(화면은 상태를 다시 조회).
- DNS 확인: CNAME 또는 같은 IP (루트 도메인은 CNAME 불가). 도메인 형식 검사, 우리 서비스 주소 거부.
- 고객 도메인에는 `/api/public/` 만 연다 (그 밖의 `/api/` 404). 인증서와 Host 가 다르면 421. HSTS 는 서브도메인을 강제하지 않는다.
- 만료일은 인증서 파일에서 읽는다. 갱신은 `certbot` 서비스 + `renew_expiring_ssl`.

**구현 메모 — 제한 · 안내 (T-137-C):**
- `GET /api/v1/domain/limits` → `{custom_domain_allowed, cname_target}`. STANDARD · PREMIUM 만 등록 · 확인 가능 (그 외 422 `PLAN_LIMIT_EXCEEDED`, 화면 잠금).
- 요금제를 내려도 이미 연결된 도메인은 끊지 않는다 — 고객 사이트가 갑자기 멈추지 않게. 새 연결 · 재확인만 막는다.
- `tenant_domains.failure_code`(DNS | SSL, 마이그레이션 0036)로 실패 사유를 나눠 안내하고, 등록 전 단계와 DNS 실패에 CNAME 값을 보여 준다.
- BASIC 서브도메인(`{slug}.서비스.com`)은 오픈 후로 미룸 (사용자 결정 2026-11-04). 그때까지 `서비스.com/{slug}`.
- 실제 Let's Encrypt 발급 · 갱신은 스테이징에서 확인 필요.

**구현 메모 — 고객 도메인 접속 (T-137-A):**
- `GET /api/public/domain/{host}` — 연결이 끝난(ACTIVE) 활성 사업체의 slug. 미들웨어가 1분 저장(없는 도메인 포함). 연결 안 된 도메인 404, 백엔드 장애 503.
- 미들웨어가 `/about` 을 `/{slug}/about` 으로 내부 전환하고 `x-site-custom-host` 를 넘긴다(방문자가 보낸 값은 버림). `/{slug}/...` 로 들어오면 slug 없는 주소로 301.
- 링크: 메뉴 · 본문(`pageHref`) · 로그인 후 이동은 slug 없이. 회원 화면 안의 일부 링크는 slug 를 달고 301 로 한 번 거친다 (화면에는 같은 결과).
- 브라우저 API 는 고객 도메인에서 같은 주소의 `/api` (CORS 불필요, 쿠키는 그 도메인). Nginx 경로는 T-137-B.
- 대표 주소: 직접 정한 값 → 연결한 도메인. `/robots.txt` 는 관리자 저장값, 비면 전체 허용 + 그 도메인 사이트맵. `/sitemap.xml` 도 그 도메인 주소. 코드형 템플릿은 페이지 · 공개 게시판 · 글 주소까지, 테마형은 공개 게시판 · 글 주소까지 넣고, 메뉴에서 숨긴 곳은 뺀다 (T-140-C · T-141).
- 편집 모드: 로그인 쿠키가 메인 도메인 범위라 고객 도메인의 [관리자 로그인]은 기본 주소로 이동 (사용자 결정).
- 소셜 로그인: 콜백은 메인 하나. 고객 도메인에서 시작하면 state 에 그 도메인을 저장(요청 Host 가 사업체 연결 도메인일 때만)하고, 콜백에서 세션 대신 일회용 코드(60초, 1회용)를 만들어 `/member/handoff` 로 넘긴 뒤 `POST /auth/social/exchange` 로 그 도메인에 세션을 만든다. 신규 가입 · 계정 연결도 같다.

---

### 15.4 온보딩 이메일 자동화

#### 이메일 발송 시나리오

| 시점 | 이메일 종류 | 수신자 |
|---|---|---|
| 테넌트 생성 완료 | 환영 메일 + 접속 정보 | 테넌트 어드민 |
| 도메인 연결 완료 | 도메인 활성화 알림 | 테넌트 어드민 |
| 결제 성공 | 영수증 | 결제 담당자 |
| 결제 실패 | 결제 실패 + 카드 확인 요청 | 테넌트 어드민 |
| 구독 만료 D-7 | 만료 예정 안내 | 테넌트 어드민 |
| 구독 만료 D-3 | 재안내 | 테넌트 어드민 |
| 구독 만료 D-0 | 서비스 중단 안내 | 테넌트 어드민 |
| 구독 해지 완료 | 해지 확인 + 데이터 보관 안내 | 테넌트 어드민 |
| SSL 만료 D-30 | SSL 갱신 예정 안내 | 슈퍼 어드민 |

#### 환영 이메일 템플릿

```
제목: [CMS 서비스] OO의원님, 환영합니다 🎉

안녕하세요, OO의원 담당자님!

CMS 서비스 가입을 환영합니다.
아래 정보로 관리자 페이지에 접속하실 수 있습니다.

━━━━━━━━━━━━━━━━━━━━━━━━
관리자 페이지: https://admin.우리서비스.com
이메일: admin@oo-hospital.com
임시 비밀번호: TempPass1234!
━━━━━━━━━━━━━━━━━━━━━━━━

⚠️ 보안을 위해 첫 로그인 후 반드시 비밀번호를 변경해주세요.

현재 플랜: STANDARD
구독 시작일: 2026년 5월 24일
다음 결제일: 2026년 6월 24일 (89,000원)

[관리자 페이지 바로가기]  [사용 가이드 보기]
```

#### 기술 구현

```python
# app/services/email.py
# AWS SES 또는 Mailgun 사용

async def send_welcome_email(tenant: Tenant, temp_password: str):
    await send_email(
        to=tenant.admin_email,
        subject=f"[CMS] {tenant.name}님, 환영합니다 🎉",
        template="welcome",
        variables={
            "tenant_name": tenant.name,
            "admin_url": f"{settings.ADMIN_BASE_URL}",
            "email": tenant.admin_email,
            "temp_password": temp_password,
            "plan_type": tenant.plan_type,
            "next_billing_date": format_kr_date(tenant.subscription.current_period_end),
            "monthly_amount": f"{tenant.subscription.monthly_amount:,}원"
        }
    )

async def send_payment_receipt(tenant: Tenant, payment: PaymentHistory):
    await send_email(
        to=tenant.subscription.billing_email,
        subject=f"[CMS] {format_kr_date(payment.paid_at)} 결제 영수증",
        template="receipt",
        variables={
            "tenant_name": tenant.name,
            "amount": f"{payment.amount:,}원",
            "paid_at": format_kr_date(payment.paid_at),
            "receipt_url": payment.receipt_url,
            "plan_type": tenant.subscription.plan_type
        }
    )
```

---

### 15.5 화면 설계 (관리자 추가 화면)

#### AD-08: 구독 및 결제 관리 페이지

**URL:** `/admin/billing`

```
┌────────────────────────────────────────────────────────────────────┐
│  구독 및 결제 관리                                                   │
│  [TAB: 구독 현황] [TAB: 결제 수단] [TAB: 결제 내역] [TAB: 도메인]    │
├──────────────────────────────────────────────────────────────────┤
│                                                                    │
│  ── [TAB: 구독 현황] ───────────────────────────────────────────  │
│  ┌──────────────────────────────────────────────────────────────┐  │
│  │  현재 플랜: STANDARD                                         │  │
│  │  월 89,000원 · 다음 결제일: 2026년 6월 24일                   │  │
│  │  구독 상태: ✅ 정상                                            │  │
│  │                                                              │  │
│  │  [PREMIUM으로 업그레이드]  [구독 해지]                         │  │
│  └──────────────────────────────────────────────────────────────┘  │
│                                                                    │
│  ── [TAB: 결제 수단] ───────────────────────────────────────────  │
│  ┌──────────────────────────────────────────────────────────────┐  │
│  │  💳 신한카드 **** **** **** 1234                              │  │
│  │  유효기간: 12/28    [삭제]                                    │  │
│  │                                                              │  │
│  │  [+ 새 카드 등록]                                             │  │
│  └──────────────────────────────────────────────────────────────┘  │
│                                                                    │
│  ── [TAB: 결제 내역] ───────────────────────────────────────────  │
│  ┌──────┬────────────┬────────┬────────┬──────────────────────┐   │
│  │ 날짜 │ 플랜       │ 금액   │ 상태   │ 영수증               │   │
│  ├──────┼────────────┼────────┼────────┼──────────────────────┤   │
│  │05/24 │ STANDARD   │89,000원│ ✅성공 │ [영수증 다운로드]    │   │
│  │04/24 │ STANDARD   │89,000원│ ✅성공 │ [영수증 다운로드]    │   │
│  └──────┴────────────┴────────┴────────┴──────────────────────┘   │
│                                                                    │
│  ── [TAB: 도메인] ──────────────────────────────────────────────  │
│  ┌──────────────────────────────────────────────────────────────┐  │
│  │  현재 도메인: www.oo-hospital.com                            │  │
│  │  상태: ✅ 연결됨  SSL: 유효 (만료: 2026.08.21)               │  │
│  │                                                              │  │
│  │  기본 도메인: oo-hospital.우리서비스.com (항상 유지)           │  │
│  │                                                              │  │
│  │  커스텀 도메인 변경: [INP: 새 도메인 입력    ] [연결 신청]    │  │
│  └──────────────────────────────────────────────────────────────┘  │
└────────────────────────────────────────────────────────────────────┘
```

**결제 수단 표시 · [삭제] (T-207):**
- 카드사 · 끝 4자리만 저장해 "신한카드 **** 1234" 로 보인다 (`subscriptions.card_company` · `card_last4`, 전체 번호 · 유효기간은 저장하지 않음). 예전에 등록한 카드는 "등록된 카드".
- [삭제] `DELETE /api/v1/billing/card` — 자동 결제 중(ACTIVE · PAST_DUE)이면 409 로 막고 "카드를 변경하거나 구독을 해지한 뒤 삭제" 안내 (실수로 지워 사이트가 멈추지 않게). 해지 · 체험 · 정지 상태에서는 확인 뒤 삭제, 결제 기록은 그대로.

#### SA-06: 슈퍼 어드민 결제 현황

**URL:** `system.도메인.com/billing`

```
┌────────────────────────────────────────────────────────────────────┐
│  결제 현황 및 수익 관리                                              │
├──────────────────────────────────────────────────────────────────┤
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────────────┐  │
│  │이번달 MRR│  │ 연체 테넌│  │이번달 해지│  │  이번달 신규     │  │
│  │2,190만원 │  │   3개 🔴 │  │   2개    │  │   8개            │  │
│  └──────────┘  └──────────┘  └──────────┘  └──────────────────┘  │
│                                                                    │
│  연체 테넌트 즉시 처리:                                              │
│  ┌──────────────────────────────────────────────────────────────┐  │
│  │  🔴 OO의원 — 3일째 연체 (89,000원)   [수동결제] [유예처리]   │  │
│  │  🔴 강원펜션 — 1일째 연체 (39,000원) [수동결제] [유예처리]   │  │
│  └──────────────────────────────────────────────────────────────┘  │
└────────────────────────────────────────────────────────────────────┘
```

---

### 15.6 무료 체험(Trial) 시스템

```
신규 가입 시 14일 무료 체험 제공 (STANDARD 기능 기준)

[가입]
  → trial 상태로 테넌트 생성
  → 카드 등록 없이 14일간 전 기능 사용
  → trial_ends_at = NOW() + 14일

[Trial D-3]
  → "체험 기간이 3일 남았습니다. 카드를 등록해주세요" 알림

[Trial 종료]
  → 카드 등록 O: ACTIVE 전환 + 첫 결제
  → 카드 등록 X: 사이트 접근 차단 (데이터 7일 보관)
```

```sql
-- subscriptions 테이블 status 값
-- TRIAL     → 무료 체험 중
-- ACTIVE    → 정상 구독
-- PAST_DUE  → 결제 실패 (재시도 중)
-- SUSPENDED → 서비스 중단 (결제 3회 실패 or Trial 종료)
-- CANCELLED → 해지 완료 (데이터 보관 기간)
```

---

### 15.7 구독 해지 처리

```
[고객: 해지 신청]
       ↓
해지 사유 선택 (선택사항):
  - 가격이 비쌈
  - 원하는 기능 없음
  - 사업 종료
  - 다른 서비스로 이동
  - 기타
       ↓
해지 확인 다이얼로그:
  "해지 시 [현재 구독 기간] 까지는 계속 사용 가능합니다.
   데이터는 30일간 보관 후 완전 삭제됩니다."
       ↓
[구독 상태: CANCELLED]
  - 현재 기간 종료까지 서비스 유지
  - 이후 결제 없음
  - 해지 확인 이메일 발송
       ↓
[기간 종료 후]
  - 사이트 접근 차단
  - "구독이 종료되었습니다. 재구독하시겠습니까?" 페이지 표시
       ↓
[D+23]
  - 삭제 예고 이메일 (예고 뒤 7일이 지나야 삭제 — T-198)
       ↓
[D+30]
  - 데이터 완전 삭제 (Celery `purge_inactive_tenants`, 매일 03:15) — 결제 기록 5년 보관
  - 삭제 완료 이메일 발송
```

---

**구현 메모 — 구독 수명 (T-134):**
- **차단:** 차단은 `tenants.is_active=false` + 공개 사이트 캐시 비우기. ACTIVE 가 기간을 넘기면 SUSPENDED, 해지(CANCELLED)는 기간이 끝나면 상태 그대로 차단. PAST_DUE 는 기간과 상관없이 재시도가 끝날 때까지 두고, 마지막 성공 뒤 실패 3회면 SUSPENDED + 차단.
- **로그인 · API:** 구독 때문에 멈춘 사업체(SUSPENDED · CANCELLED)는 로그인할 수 있지만 `/api/v1/billing/*` · `tenant/features` 외의 테넌트 API 는 403 `SUBSCRIPTION_INACTIVE` — 이미 받은 토큰도 같다. 구독이 정상인데 운영사가 끈 사업체는 로그인도 거부. 관리자 화면은 결제 화면만 열린다.
- **재구독:** 카드 등록(`POST /billing/register-card`) — 기간이 남은 해지는 해지만 취소(결제 없음), 그 밖에는 바로 결제해 새 기간을 시작하고 사이트를 켠다. 결제 실패는 402 `PAYMENT_FAILED`, 상태 유지. 운영사가 끈 사업체가 구독까지 중단된 경우에도 결제하면 켜지는 점은 한계.
- **해지:** 사유는 `subscriptions.cancel_reason`(200자, 마이그레이션 0035). 소프트 삭제는 **구독 기간 종료** + 30일 — 파기 방식은 10.2 #5.
- **메일:** 결제 실패 · 만료 D-7/D-3 · 체험 D-3 · 중단 · 해지 접수 · 도메인 활성화, 대상은 활성 관리자. 메일 실패가 처리를 되돌리지 않는다.
- **웹훅:** `TOSS_WEBHOOK_SECRET` 이 비면 운영은 기동 거부 · 서명 거부, 로컬만 검증 생략.

### 15.8 환경변수 추가

```env
# apps/backend/.env

# 토스페이먼츠
TOSS_CLIENT_KEY=test_ck_...       # 클라이언트 키 (프론트엔드용)
TOSS_SECRET_KEY=test_sk_...       # 시크릿 키 (백엔드 전용, 절대 노출 금지)
TOSS_WEBHOOK_SECRET=...           # 웹훅 서명 검증 키

# 이메일 (AWS SES)
AWS_SES_REGION=ap-northeast-2
AWS_SES_FROM_EMAIL=noreply@우리서비스.com

# 도메인 자동화
DOMAIN_MODE=test                       # test | live — live 만 실제 DNS · 인증서 처리
DOMAIN_CNAME_TARGET=cms.우리서비스.com  # 고객 CNAME 대상
DOMAIN_CERT_EMAIL=ops@우리서비스.com    # 인증서 만료 안내 (운영 필수)

# 무료 체험
TRIAL_DAYS=14                          # 무료 체험 기간 (일)
```

---

### 15.9 오픈 이슈 추가

| # | 이슈 | 옵션 A | 옵션 B | 결정 기한 | 담당 |
|---|---|---|---|---|---|
| 15 | 이메일 발송 서비스 | AWS SES | Mailgun | 1주차 | 백엔드 |
| 16 | 결제 실패 유예 기간 | 3일 재시도 | 7일 재시도 | 1주차 | PM |
| 17 | 플랜 업그레이드 즉시 적용 | 즉시 + 차액 결제 | 다음 달부터 적용 | 2주차 | PM |
| 18 | 해지 후 데이터 보관 기간 | 30일 | 90일 | 1주차 | PM |
| 19 | 무료 체험 카드 등록 필요 여부 | 카드 없이 체험 | 카드 등록 후 체험 | 1주차 | PM |
| 20 | Nginx 설정 자동화 방식 | Python subprocess | Nginx API | 2주차 | 인프라 |


---

## 16. 테넌트 사이트 방문자 인증 (Site Member Auth)

> **추가일:** 2026-10-25 — 원본: `테넌트_방문자_인증_기획안.md`
> **범위:** 로그인 / 회원가입 / 이메일 찾기 / 비밀번호 찾기 / 마이페이지 / 회원 탈퇴
> **연관 섹션:** 2.2 (멀티 테넌트 격리), 2.3 (인증 아키텍처), AD-04 (문의/예약 관리), 11 (템플릿), 14.3 (기능 플래그)

### 16.0 기존 기획과의 정합 규칙

이 섹션은 테넌트 어드민 인증(섹션 2.3, 5.2)과 **별도 회원 체계**다. 기존 규칙과 겹치는 부분은 아래처럼 정리한다.

| 항목 | 테넌트 어드민 (기존) | 방문자 회원 (신규) |
|---|---|---|
| 계정 테이블 | `users` | `site_members` |
| 로그인 화면 | `admin.도메인.com/login`, `도메인.com/{slug}/login` | `도메인.com/{slug}/member/login` |
| API 경로 | `/api/v1/auth/...` | `/api/public/{tenant_slug}/auth/...`, `/api/public/{tenant_slug}/members/...` |
| JWT `role` | `TENANT_ADMIN` / `TENANT_VIEWER` | `SITE_MEMBER` (`member_id`, `tenant_id` 포함) |
| Refresh 쿠키 | `refresh_token` (도메인 `.도메인.com`) | `member_refresh_token` (테넌트 호스트 한정, 서브도메인 공유 안 함) |
| 클라이언트 스토어 | `apps/client/lib/authStore.ts` (편집 모드) | `apps/client/lib/memberStore.ts` (방문자 전용) |

- `{slug}/login` 은 이미 테넌트 어드민 로그인(CLAUDE.md 7.1)이 쓰고 있으므로, 방문자 화면은 `/{slug}/member/*` 아래에 둔다.
  - `/member/login`, `/member/join`, `/member/find-email`, `/member/find-password`, `/member/reset-password?token=`, `/member/mypage`, `/member/withdraw`
- 방문자 토큰으로 `/api/v1/*` (어드민 API) 를 호출하면 403 을 반환한다. 반대로 어드민 토큰은 방문자 API 를 쓸 수 없다.
- 응답 형식·에러 코드는 섹션 5.1 공통 규격을 따른다. 방문자 전용 코드: `INVALID_CREDENTIALS`(401), `ACCOUNT_LOCKED`(429), `ACCOUNT_INACTIVE`(403), `PHONE_NOT_VERIFIED`(400), `ACTIVE_RESERVATION_EXISTS`(409), `TOKEN_EXPIRED`(400).
- 기능 플래그 키 (섹션 14.3): `SITE_MEMBER`(회원 기능 전체), `MEMBER_SOCIAL_LOGIN`, `MEMBER_RESERVATION`(내 예약 탭). `TEMPLATE_TYPE` 기본값은 16.2 표를 따른다.
- 회원이 남긴 예약/문의는 `inquiries.member_id`(nullable FK) 로 연결해 AD-04 에서 회원 여부를 표시한다.

### 16.1 개념 정리

테넌트(소상공인)가 운영하는 홈페이지에 방문하는 **일반 고객(방문자)** 이 사용하는 인증 시스템이다.  
테넌트 어드민(관리자) 계정과는 완전히 분리된 별도 회원 체계이다.

```
OO의원.com    → 환자가 회원가입 → 진료 예약, 내 예약 확인
강원펜션.com  → 투숙객이 회원가입 → 객실 예약, 예약 내역
스타트업.com  → 관심 고객이 회원가입 → 문의, 소식 알림 수신
```

#### 핵심 원칙

- 방문자 회원 데이터는 **테넌트별 완전 격리** (OO의원 회원이 강원펜션에 자동 로그인 불가)
- 소셜 로그인 (카카오 / 네이버) 지원으로 가입 허들 최소화
- 업종에 따라 기능 구성이 달라지는 **유연한 구조** (Feature Flag 기반 On/Off)
- 테넌트 관리자(AD-04 문의 관리)와 연동: 회원이 남긴 예약/문의는 관리자 페이지에서 확인

---

### 16.2 업종별 기능 차이

| 기능 | 병원/의원 | 펜션/숙박 | 음식점/카페 (T-301) | 스타트업/일반 |
|---|---|---|---|---|
| 회원가입 | ✅ | ✅ | ✅ | ✅ |
| 소셜 로그인 (카카오/네이버) | ✅ | ✅ | ✅ | ✅ |
| 예약 신청 | ✅ 진료 예약 | ✅ 객실 예약 | ✅ 식사 예약 | ❌ |
| 예약 내역 조회 | ✅ | ✅ | ✅ | ❌ |
| 문의 내역 조회 | ✅ | ✅ | ✅ | ✅ |
| 알림 수신 설정 | ✅ 예약 확정/취소 | ✅ 예약 확정/취소 | ✅ 예약 확정/취소 | ✅ 소식/이벤트 |
| 마이페이지 | ✅ 풀 구성 | ✅ 풀 구성 | ✅ 풀 구성 | ✅ 간소화 |
| 회원 탈퇴 | ✅ | ✅ | ✅ | ✅ |

> 음식점 문의 폼 칸(T-301): 문의 유형 일반 · 예약, 인원(1~50) · 희망 좌석(상관없음 · 홀 · 룸 · 테라스) · 방문 목적(식사 · 기념일/생일 · 비즈니스 · 가족 모임). AI 문구 가이드: 맛 · 재료 · 분위기를 구체적으로, 과장 없이. schema.org 타입 `Restaurant`.
>
> 업종 구분은 테넌트 생성 시 설정한 `TEMPLATE_TYPE` (HOSPITAL / PENSION / RESTAURANT / STARTUP) 값을 기준으로  
> Feature Flag가 자동 적용되어 홈페이지 메뉴와 기능이 동적으로 렌더링된다.

---

### 16.3 회원가입

#### 화면 설계

```
┌─────────────────────────────────────────┐
│           [테넌트 로고]                   │
│                                         │
│             회원가입                     │
│  ─────────────────────────────────────  │
│                                         │
│  간편 가입                               │
│  [🟡 카카오로 시작하기 ]                  │
│  [🟢 네이버로 시작하기 ]                  │
│                                         │
│  ────────── 또는 ──────────              │
│                                         │
│  이름 *                                  │
│  [INP: 홍길동                      ]    │
│                                         │
│  이메일 *                                │
│  [INP: example@email.com           ]    │
│  ✅ 사용 가능한 이메일입니다              │
│                                         │
│  비밀번호 *                              │
│  [INP: ••••••••               ] [👁]   │
│  ✅ 8자↑  ✅ 영문  ✅ 숫자               │
│                                         │
│  비밀번호 확인 *                         │
│  [INP: ••••••••                    ]    │
│                                         │
│  휴대폰 번호 *                           │
│  [INP: 010-0000-0000    ] [인증번호 받기]│
│  [INP: 인증번호 6자리       ] [확인]     │
│  ✅ 인증 완료                            │
│                                         │
│  생년월일 (선택)                          │
│  [INP: 1990-01-01                  ]    │
│                                         │
│  ☑ 이용약관 동의 (필수)   [보기]         │
│  ☑ 개인정보처리방침 (필수) [보기]         │
│  ☐ 마케팅/이벤트 알림 수신 (선택)        │
│                                         │
│  [         가입하기         ]            │
│                                         │
│  이미 회원이신가요? [로그인]              │
│                                         │
└─────────────────────────────────────────┘
```

#### 입력 필드 검증 규칙

| 필드 | 검증 조건 | 에러 메시지 |
|---|---|---|
| 이름 | 2자 이상, 특수문자 불가 | "이름을 올바르게 입력해주세요" |
| 이메일 | 형식 검증 + 중복 확인 (1초 디바운스) | "이미 사용 중인 이메일입니다" |
| 비밀번호 | 8자 이상, 영문+숫자 포함 | "영문, 숫자를 포함하여 8자 이상 입력해주세요" |
| 비밀번호 확인 | 비밀번호 일치 여부 | "비밀번호가 일치하지 않습니다" |
| 휴대폰 | 인증 완료 필수 | "휴대폰 인증을 완료해주세요" |

#### 가입 처리 플로우

```
[가입하기 클릭]
      ↓
프론트엔드 검증 (이메일 중복, 인증 완료, 비밀번호 강도)
      ↓
POST /api/public/{tenant_slug}/auth/register
      ↓
성공:
  1. 방문자 회원 생성 (tenant_id 연결)
  2. 환영 문자/이메일 자동 발송
     → SMS_NOTIFICATION = Y 설정 시 관리자에게 "신규 회원 가입!" 알림톡 발송
  3. 자동 로그인
  4. 이전 페이지 or 마이페이지 이동

실패:
  이미 가입된 이메일 → "이미 사용 중인 이메일입니다"
  휴대폰 인증 미완료 → "휴대폰 인증을 완료해주세요"
  서버 오류 → "잠시 후 다시 시도해주세요"
```

#### 소셜 로그인 신규 가입 — 추가 정보 화면

소셜 로그인으로 신규 가입 시 휴대폰 번호만 추가 입력받는다.

```
┌─────────────────────────────────────────┐
│                                         │
│   카카오 계정으로 가입을 완료해주세요.    │
│                                         │
│   휴대폰 번호 *                          │
│   [INP: 010-0000-0000   ] [인증번호 받기]│
│   [INP: 인증번호 6자리      ] [확인]     │
│                                         │
│   ☑ 이용약관 동의 (필수)                 │
│   ☑ 개인정보처리방침 (필수)              │
│   ☐ 마케팅 알림 수신 (선택)              │
│                                         │
│   [        가입 완료하기        ]        │
│                                         │
└─────────────────────────────────────────┘
```

---

### 16.4 로그인

#### 화면 설계

```
┌─────────────────────────────────────────┐
│           [테넌트 로고]                   │
│                                         │
│              로그인                      │
│  ─────────────────────────────────────  │
│                                         │
│  [🟡 카카오로 로그인 ]                   │
│  [🟢 네이버로 로그인 ]                   │
│                                         │
│  ────────── 또는 ──────────              │
│                                         │
│  이메일                                  │
│  [INP: example@email.com           ]    │
│                                         │
│  비밀번호                                │
│  [INP: ••••••••               ] [👁]   │
│                                         │
│  [ ] 로그인 상태 유지                    │
│                                         │
│  [         로그인         ]              │
│                                         │
│  ─────────────────────────────────────  │
│  이메일 찾기  |  비밀번호 찾기            │
│                                         │
│  아직 회원이 아니신가요? [회원가입]        │
│                                         │
└─────────────────────────────────────────┘
```

#### 로그인 처리 플로우

```
[로그인 클릭]
      ↓
POST /api/public/{tenant_slug}/auth/login
      ↓
성공 → Access Token + Refresh Token 쿠키 저장
     → 이전 페이지 or 마이페이지 이동

실패 케이스:
  이메일/비밀번호 불일치
  → "이메일 또는 비밀번호를 확인해주세요"

  비활성화 계정
  → "사용이 중단된 계정입니다. 고객센터에 문의해주세요"

  5회 연속 실패
  → "30분 후에 다시 시도해주세요"
  → 버튼 비활성화 + 남은 시간 카운트다운 표시
```

#### 소셜 로그인 플로우

```
[카카오로 로그인 클릭]
      ↓
카카오 OAuth 인증 페이지 이동
      ↓
인증 완료 → 콜백 URL로 리다이렉트
      ↓
신규 유저 → 추가 정보 입력 (휴대폰 인증)
기존 유저 → 바로 로그인 완료
      ↓
이전 페이지 or 마이페이지 이동
```

---

### 16.5 이메일 찾기

#### Step 1: 정보 입력

```
┌─────────────────────────────────────────┐
│  ← 로그인으로 돌아가기                   │
│                                         │
│         이메일 찾기                      │
│  가입 시 등록한 정보로 찾을 수 있어요.    │
│  ─────────────────────────────────────  │
│                                         │
│  이름 *                                  │
│  [INP: 홍길동                      ]    │
│                                         │
│  휴대폰 번호 *                           │
│  [INP: 010-0000-0000    ] [인증번호 받기]│
│  [INP: 인증번호 입력        ] [확인]     │
│                                         │
│  [        이메일 찾기        ]           │
│                                         │
└─────────────────────────────────────────┘
```

#### Step 2: 결과 화면

```
┌─────────────────────────────────────────┐
│                                         │
│  ✅ 이메일을 찾았어요                    │
│                                         │
│  등록된 이메일                           │
│  ho****@email.com                       │
│  (보안을 위해 일부만 표시합니다)          │
│                                         │
│  [        로그인하기        ]            │
│  [     비밀번호도 찾기      ]            │
│                                         │
└─────────────────────────────────────────┘
```

가입된 정보가 없을 경우:
```
"입력하신 정보와 일치하는 계정을 찾을 수 없습니다."
[회원가입 하기]
```

---

### 16.6 비밀번호 찾기

#### Step 1: 이메일 + 휴대폰 인증

```
┌─────────────────────────────────────────┐
│  ← 로그인으로 돌아가기                   │
│                                         │
│        비밀번호 재설정                   │
│  가입한 이메일과 휴대폰으로 본인 확인 후  │
│  새 비밀번호를 설정할 수 있어요.          │
│  ─────────────────────────────────────  │
│                                         │
│  이메일 *                                │
│  [INP: 가입한 이메일 주소           ]    │
│                                         │
│  휴대폰 번호 *                           │
│  [INP: 010-0000-0000    ] [인증번호 받기]│
│  [INP: 인증번호 입력        ] [확인]     │
│  ✅ 인증 완료                            │
│                                         │
│  [     재설정 링크 보내기     ]          │
│                                         │
└─────────────────────────────────────────┘
```

#### Step 2: 이메일 발송 완료

```
┌─────────────────────────────────────────┐
│                                         │
│  📧 이메일을 확인해주세요               │
│                                         │
│  ho****@email.com 으로                  │
│  비밀번호 재설정 링크를 보냈어요.         │
│  링크는 30분간 유효합니다.               │
│                                         │
│  이메일을 받지 못하셨나요?               │
│  스팸 메일함을 확인해보세요.             │
│  [재발송하기]  ← 60초 후 활성화          │
│                                         │
│  [      로그인으로 돌아가기      ]       │
│                                         │
└─────────────────────────────────────────┘
```

#### Step 3: 새 비밀번호 설정 (링크 클릭 후)

```
┌─────────────────────────────────────────┐
│                                         │
│        새 비밀번호 설정                  │
│  ─────────────────────────────────────  │
│                                         │
│  새 비밀번호 *                           │
│  [INP: ••••••••               ] [👁]   │
│  ✅ 8자↑  ✅ 영문  ✅ 숫자               │
│                                         │
│  새 비밀번호 확인 *                      │
│  [INP: ••••••••                    ]    │
│                                         │
│  [      비밀번호 변경하기      ]         │
│                                         │
└─────────────────────────────────────────┘
```

#### Step 4: 변경 완료

```
✅ 비밀번호가 변경되었습니다.
→ 3초 후 로그인 페이지로 자동 이동
→ 보안 알림 문자/이메일 자동 발송
   "비밀번호가 변경되었습니다. 본인이 아니라면 고객센터에 문의하세요."
```

토큰 만료 / 이미 사용된 링크 접근 시:
```
"유효하지 않거나 만료된 링크입니다."
[비밀번호 찾기 다시 시도]
```

---

### 16.7 마이페이지

#### 공통 레이아웃

```
┌─────────────────────────────────────────┐
│  안녕하세요, 홍길동 님 👋    [로그아웃]  │
├─────────────────────────────────────────┤
│                                         │
│  [TAB: 내 예약]  [TAB: 문의 내역]         │
│  [TAB: 알림 설정] [TAB: 내 정보]          │
│                                         │
└─────────────────────────────────────────┘
```

> 탭 구성은 업종별 Feature Flag에 따라 동적 렌더링.  
> 스타트업/일반 업종은 [내 예약] 탭이 숨겨진다.

#### 내 예약 탭 — 병원/의원

```
┌─────────────────────────────────────────┐
│  내 예약 내역                            │
│  [DRP: 전체 ▾]  [DRP: 최근 3개월 ▾]    │
│  ─────────────────────────────────────  │
│                                         │
│  ┌─────────────────────────────────┐    │
│  │ 🟢 예약 확정                    │    │
│  │ 2026.11.05 (목) 오전 10:00     │    │
│  │ 내과 · 초진                     │    │
│  │                   [예약 취소]   │    │
│  └─────────────────────────────────┘    │
│                                         │
│  ┌─────────────────────────────────┐    │
│  │ 🔵 진료 완료                    │    │
│  │ 2026.10.15 (목) 오후 02:00     │    │
│  │ 정형외과 · 재진                 │    │
│  └─────────────────────────────────┘    │
│                                         │
│  예약 상태:                              │
│  🟡 대기중  🟢 확정  🔵 완료  🔴 취소   │
│                                         │
└─────────────────────────────────────────┘
```

#### 내 예약 탭 — 펜션/숙박

```
┌─────────────────────────────────────────┐
│  내 예약 내역                            │
│  ─────────────────────────────────────  │
│                                         │
│  ┌─────────────────────────────────┐    │
│  │ 🟢 예약 확정                    │    │
│  │ 2026.12.24 (목) ~ 12.25 (금)   │    │
│  │ 1박 · 오션뷰 A동 · 성인 2명     │    │
│  │ 결제 금액: 150,000원            │    │
│  │      [예약 상세]  [예약 취소]   │    │
│  └─────────────────────────────────┘    │
│                                         │
└─────────────────────────────────────────┘
```

#### 문의 내역 탭 (공통)

> 방문자가 남긴 문의는 테넌트 관리자의 AD-04(문의 관리) 화면과 연동된다.

```
┌─────────────────────────────────────────┐
│  문의 내역                               │
│  ─────────────────────────────────────  │
│                                         │
│  ┌─────────────────────────────────┐    │
│  │ 🟡 답변 대기                    │    │
│  │ 진료 관련 문의                  │    │
│  │ 2026.10.23 접수                 │    │
│  │                      [상세보기] │    │
│  └─────────────────────────────────┘    │
│                                         │
│  ┌─────────────────────────────────┐    │
│  │ ✅ 답변 완료                    │    │
│  │ 예약 변경 문의                  │    │
│  │ 2026.10.15 접수                 │    │
│  │                      [상세보기] │    │
│  └─────────────────────────────────┘    │
│                                         │
└─────────────────────────────────────────┘
```

#### 알림 설정 탭

```
┌─────────────────────────────────────────┐
│  알림 설정                               │
│  ─────────────────────────────────────  │
│                                         │
│  예약 확정 알림     [TGL: ON ]           │
│  예약 취소 알림     [TGL: ON ]           │
│  마케팅/이벤트 알림 [TGL: OFF]           │
│  문자 수신          [TGL: ON ]           │
│  이메일 수신        [TGL: OFF]           │
│                                         │
└─────────────────────────────────────────┘
```

#### 내 정보 탭 (공통)

```
┌─────────────────────────────────────────┐
│  내 정보                                 │
│  ─────────────────────────────────────  │
│                                         │
│  이름       홍길동              [수정]   │
│  이메일     hong@email.com  (변경불가)   │
│  연락처     010-1234-5678       [수정]   │
│  생년월일   1990-01-01          [수정]   │
│  가입일     2026.10.24                  │
│                                         │
│  ─────────────────────────────────────  │
│  비밀번호 변경                  [변경]   │
│                                         │
│  연결된 소셜 계정                        │
│   🟡 카카오  연결됨                      │
│   🟢 네이버  미연결          [연결하기]  │
│                                         │
│  ─────────────────────────────────────  │
│  [         회원 탈퇴         ]           │
│                                         │
└─────────────────────────────────────────┘
```

---

### 16.8 회원 탈퇴

```
┌─────────────────────────────────────────┐
│  회원 탈퇴                               │
│  ─────────────────────────────────────  │
│                                         │
│  ⚠️ 탈퇴 전 확인해주세요.               │
│                                         │
│  탈퇴 시 아래 데이터가 삭제됩니다.       │
│   · 예약 내역 전체                       │
│   · 문의 내역 전체                       │
│   · 알림 설정 전체                       │
│                                         │
│  진행 중인 예약이 있을 경우               │
│  탈퇴가 제한될 수 있습니다.              │
│                                         │
│  탈퇴 사유 (선택)                        │
│  [DRP: 사유를 선택해주세요 ▾        ]    │
│    서비스 이용 불편  ·  개인정보 보호     │
│    사업체 이용 안 함  ·  기타             │
│                                         │
│  비밀번호 확인 *  (소셜 가입자는 생략)   │
│  [INP: ••••••••                    ]    │
│                                         │
│  [취소]              [탈퇴하기]          │
│                                         │
└─────────────────────────────────────────┘
```

탈퇴 처리:
- 소프트 삭제 (`deleted_at` 기록)
- 탈퇴 확인 문자/이메일 발송
- 진행 중 예약 존재 시 탈퇴 차단 + 안내

관리자 연동 (T-115, AD-04 · AD-01):
- 관리자 문의 목록 `member_id`(회원 배지), 상세 `member`(이름 · 이메일 · 연락처 · 가입일 · 활성) · `reservation`(유형 · 상태 · 일시 · `next_statuses`)
- `PATCH /api/v1/inquiries/{id}/reservation {status: CONFIRMED|COMPLETED|CANCELLED}` — 대기 → 확정/취소, 확정 → 완료/취소 (그 외 409, 비회원 문의 400). 문의 상태 동기화: 확정 → IN_PROGRESS, 완료 · 취소 → DONE (취소는 관리자 메모 `[관리자 취소]`)
- 확정 · 취소 시 회원 알림: `notify_reservation_confirmed/cancelled` 가 켜진 회원에게 문자(`sms_agree`) · 메일(`email_agree`) — 관리자 알림 월 한도와 별개
- 대시보드 `stats.members = {new_members_week, total_members}` (SITE_MEMBER OFF 면 null → 카드 숨김)

구현 메모 (T-111):
- `DELETE /members/me` 요청 `{password?, reason?: INCONVENIENT|PRIVACY|NOT_USING|OTHER, reason_detail?}` — 비밀번호가 있는 회원만 확인 (틀리면 401), 진행 중 예약(대기 · 확정 · 예약 시각 전) 있으면 409 `ACTIVE_RESERVATION_EXISTS`
- **개인정보 즉시 익명화** (개인정보보호법): 이름 `탈퇴회원`, 이메일 `withdrawn-{id}@deleted.invalid`, 연락처 · 생년월일 · 비밀번호 · 소셜 ID 삭제, 수신 동의 해제. 사유는 `withdrawal_reason` 에 보관
- 예약 · 소셜 연결 소프트 삭제, 미사용 재설정 링크 무효, 문의는 사업체 기록으로 남기고 `member_id` 연결만 해제
- 탈퇴 안내 메일 + 문자는 익명화 전 원래 연락처로. 남은 토큰은 모두 거부, 같은 이메일 즉시 재가입 가능 (#22)

---

### 16.9 DB 스키마

```sql
-- 테넌트 사이트 방문자 회원
-- 실제 스키마 기준 (2026-11-04 대조)
CREATE TABLE site_members (
  id                       UUID NOT NULL DEFAULT gen_random_uuid(),
  tenant_id                UUID NOT NULL,
  email                    VARCHAR(255) NOT NULL,
  password_hash            VARCHAR(255),
  name                     VARCHAR(100) NOT NULL,
  phone                    VARCHAR(20),
  birth_date               DATE,
  social_provider          VARCHAR(20),
  social_id                VARCHAR(200),
  is_active                BOOLEAN NOT NULL DEFAULT true,
  marketing_agree          BOOLEAN NOT NULL DEFAULT false,
  sms_agree                BOOLEAN NOT NULL DEFAULT true,
  email_agree              BOOLEAN NOT NULL DEFAULT false,
  notify_reservation_confirmed BOOLEAN NOT NULL DEFAULT true,
  notify_reservation_cancelled BOOLEAN NOT NULL DEFAULT true,
  last_login_at            TIMESTAMPTZ,
  failed_login_count       INTEGER NOT NULL DEFAULT 0,
  locked_until             TIMESTAMPTZ,
  created_at               TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at               TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at               TIMESTAMPTZ,
  password_changed_at      TIMESTAMPTZ,
  withdrawal_reason        VARCHAR(500),
  PRIMARY KEY (id)
);

-- (T-107) 테넌트별 이메일 · 소셜 계정 중복 불가 — 탈퇴 회원 제외 부분 유니크
-- 재가입 허용 기간(즉시 / 30일, 오픈 이슈 #22)은 서비스에서 판단
CREATE UNIQUE INDEX uq_site_members_tenant_email
    ON site_members(tenant_id, email) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX uq_site_members_tenant_social
    ON site_members(tenant_id, social_provider, social_id)
    WHERE deleted_at IS NULL AND social_id IS NOT NULL;
CREATE INDEX ix_site_members_tenant_id ON site_members(tenant_id);
CREATE INDEX idx_site_members_phone    ON site_members(tenant_id, phone);

-- 방문자 예약 내역
CREATE TABLE member_reservations (
    id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id        UUID NOT NULL REFERENCES tenants(id),
    member_id        UUID NOT NULL REFERENCES site_members(id),
    inquiry_id       UUID REFERENCES inquiries(id) ON DELETE SET NULL,
    reservation_type VARCHAR(30) NOT NULL,
                     -- MEDICAL(진료), LODGING(숙박), DINING(식사, T-301), GENERAL(일반)
    status           VARCHAR(20) NOT NULL DEFAULT 'PENDING',
                     -- PENDING(대기), CONFIRMED(확정), COMPLETED(완료), CANCELLED(취소)
    reserved_at      TIMESTAMPTZ,
    memo             TEXT,
    detail           JSONB NOT NULL DEFAULT '{}', -- 업종별 항목 (진료과·초진/재진, 객실·인원·금액 등)
    created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at       TIMESTAMPTZ
);

CREATE INDEX idx_member_reservations_member
    ON member_reservations(member_id, created_at DESC);

-- 휴대폰 인증 코드
CREATE TABLE phone_verifications (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    phone       VARCHAR(20) NOT NULL,
    tenant_id   UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,  -- (T-107) NOT NULL: RLS 대상
    code        VARCHAR(6) NOT NULL,
    purpose     VARCHAR(20) NOT NULL,
                -- REGISTER, FIND_EMAIL, RESET_PW
    expires_at  TIMESTAMPTZ NOT NULL,          -- 발급 후 3분
    verified_at TIMESTAMPTZ,
    attempt_count INT NOT NULL DEFAULT 0,      -- 오입력 5회 초과 시 코드 무효화
    used_at     TIMESTAMPTZ,                   -- (T-108) 가입 등에 사용한 시각 — 1회용
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 비밀번호 재설정 토큰
CREATE TABLE member_password_reset_tokens (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id   UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,  -- (T-107) 추가: RLS 대상
    member_id   UUID NOT NULL REFERENCES site_members(id) ON DELETE CASCADE,
    token_hash  VARCHAR(64) UNIQUE NOT NULL,   -- 토큰 원문의 SHA-256 (hex)
    expires_at  TIMESTAMPTZ NOT NULL,          -- 발급 후 30분
    used_at     TIMESTAMPTZ,                   -- 1회용
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
-- 토큰 원문은 메일 링크에만 담고 DB 에는 SHA-256 해시만 저장한다 (DB 유출 시 재사용 방지)

-- 회원이 남긴 문의·예약 연결 (비회원은 NULL)
ALTER TABLE inquiries ADD COLUMN member_id UUID
    REFERENCES site_members(id) ON DELETE SET NULL;

-- RLS: 섹션 2.2 패턴 동일 적용
ALTER TABLE site_members ENABLE ROW LEVEL SECURITY;
CREATE POLICY site_members_tenant_isolation ON site_members
  USING (
    tenant_id = current_setting('app.current_tenant_id', true)::uuid
    OR current_setting('app.is_super_admin', true) = 'true'
  );
-- (T-107) 네 테이블 모두 ENABLE + FORCE ROW LEVEL SECURITY + 같은 정책 (마이그레이션 0019)
```

---

### 16.10 API 스펙

모든 방문자 API는 `/api/public/{tenant_slug}/` 하위에 위치하며 테넌트별로 격리된다.

#### 인증 API

| 메서드 | 엔드포인트 | 설명 | 인증 필요 |
|---|---|---|---|
| POST | `/auth/register` | 일반 회원가입 | ❌ |
| GET  | `/auth/social/{provider}/authorize` | (T-110) 소셜 로그인 주소 + state | ❌ |
| POST | `/auth/social` | 소셜 로그인/가입 처리 | ❌ |
| POST | `/auth/social/complete` | (T-110) 소셜 신규 가입 추가 정보 | ❌ |
| POST | `/auth/login` | 로그인 | ❌ |
| POST | `/auth/logout` | 로그아웃 | ✅ |
| POST | `/auth/refresh` | 토큰 갱신 | ❌ |
| GET  | `/auth/check-email` | 이메일 중복 확인 | ❌ |
| POST | `/auth/phone/send` | 휴대폰 인증번호 발송 | ❌ |
| POST | `/auth/phone/verify` | 인증번호 확인 | ❌ |
| POST | `/auth/find-email` | 이메일 찾기 | ❌ |
| POST | `/auth/forgot-password` | 비밀번호 재설정 링크 발송 | ❌ |
| GET  | `/auth/reset-password/check` | (T-109 추가) 재설정 링크 유효 확인 — 화면 진입 전 | ❌ |
| POST | `/auth/reset-password` | 새 비밀번호 저장 | ❌ |

#### 마이페이지 API

| 메서드 | 엔드포인트 | 설명 | 인증 필요 |
|---|---|---|---|
| GET    | `/members/me` | 내 정보 조회 | ✅ |
| PATCH  | `/members/me` | 내 정보 수정 | ✅ |
| PATCH  | `/members/me/password` | 비밀번호 변경 | ✅ |
| PATCH  | `/members/me/notification` | 알림 설정 변경 | ✅ |
| GET    | `/members/reservations` | 예약 내역 조회 | ✅ |
| GET    | `/members/inquiries` | 문의 내역 조회 | ✅ |
| DELETE | `/members/me` | 회원 탈퇴 | ✅ |

#### 구현 메모 (T-108)

- 경로: `app/api/public/member_auth.py` (`/api/public/{tenant_slug}/auth/*`), 서비스 `app/services/member_auth.py`
- 토큰: access 15분 (`role=SITE_MEMBER`, `sub`·`member_id`, `tenant_id`), refresh 7일 (`type=member_refresh` — 어드민 `/api/v1/auth/refresh` 에 쓸 수 없음). refresh 는 사용할 때마다 회전하고 이전 토큰은 Redis 블랙리스트(`member_blacklist:{sha256}`)
- `member_refresh_token` 쿠키: HttpOnly · SameSite=Lax · 도메인 미지정(호스트 한정) · **`Path=/api/public/{slug}`** (공용 도메인에서 같은 호스트의 다른 테넌트 API 로 보내지 않음). 로그인 요청 `remember_me=true` 면 7일, 아니면 세션 쿠키 (가입 직후 자동 로그인도 세션 쿠키)
- 가입: `phone_verification_id` 필수 — 같은 테넌트 · `REGISTER` · 인증 완료 30분 이내 · 같은 번호 · 미사용(`used_at`). 성공 시 201 + 자동 로그인, Celery 로 환영 메일 + 관리자 신규 회원 알림톡(실패 시 SMS, 월 한도 차감)
- 이메일은 소문자로 저장·비교. 탈퇴 회원 이메일은 즉시 재가입 가능 (오픈 이슈 #22 — 옵션 A 로 결정)
- 로그인 잠금: 계정 기준 5회 연속 실패 → 30분. 429 `ACCOUNT_LOCKED` + `details[0].retry_after_seconds` + `Retry-After` 헤더. IP 기준은 Rate Limit(10회/분)로 대응. `check-email` 은 디바운스 호출을 고려해 30회/분
- 에러는 공통 형식(5.1 — 2026-10-27 부터 전체 API) — 입력 검증 실패도 400 `VALIDATION_ERROR` + 한국어 메시지 + `field`
- 방문자 토큰으로 어드민 API 호출 시 403, 어드민 토큰으로 방문자 API 호출 시 403, 다른 테넌트 토큰 403

#### 구현 메모 (T-109)

- 서비스: `app/services/member_verification.py` (휴대폰 인증), `app/services/member_recovery.py` (계정 찾기 · 재설정)
- `phone/send` → `{verification_id, expires_at, resend_after_seconds, debug_code}`. 6자리 코드(`secrets`) · 3분 · 같은 번호 하루(한국 시간) 5회(`PHONE_SEND_LIMIT` 429) · 재요청 60초(`RATE_LIMIT_EXCEEDED` 429 + `retry_after_seconds`) · 문자 실패 시 503 `SMS_SEND_FAILED`. 계정 유무와 관계없이 발송. `debug_code` 는 운영이 아니고 알림 test 모드일 때만 (로컬 화면 개발용)
- `phone/verify` → 오입력 400 `INVALID_CODE` + `remaining_attempts`, 5회 초과 400 `CODE_ATTEMPTS_EXCEEDED`, 만료 400 `CODE_EXPIRED`, 다른 테넌트·없는 id 404
- 인증 완료 건은 30분 안에 용도(REGISTER / FIND_EMAIL / RESET_PW)에 맞게 1회 사용 (`used_at`). 가입 · 이메일 찾기 성공 시 소모, 재설정 링크는 재발송을 위해 소모하지 않음
- `find-email` 요청 `{name, phone_verification_id}` → `{accounts: [{masked_email, social_provider, created_at}]}` (같은 번호 여러 계정 · 탈퇴 제외). 없으면 404 (인증은 남아 이름 오타 시 재시도 가능)
- `forgot-password` 요청 `{email, phone_verification_id}` → 계정 유무와 관계없이 같은 응답 `{masked_email, expires_in_minutes: 30, resend_after_seconds: 60}`. 이메일·번호가 일치하는 회원에게만 메일. 재발송 60초는 이메일 기준(계정 유무 무관). 새 링크 발급 시 이전 미사용 링크 무효
- `reset-password` 성공 시 잠금 해제 · `password_changed_at` 기록 → **이전에 발급된 access/refresh 토큰 모두 거부** (토큰 `iat` 비교) · 보안 알림 메일 + 문자(수신 동의와 무관)
- 마스킹: 아이디 앞 2자리 외 `*` (2자 이하는 첫 글자만) — `hongil@email.com` → `ho****@email.com`
- 인증 문자는 관리자 알림 월 한도에서 차감하지 않음

#### 구현 메모 (T-110)

- 서비스: `app/services/social_providers.py` (카카오 · 네이버 OAuth), `app/services/member_social.py` (로그인 · 가입 · 연결)
- 추가 API: `GET /auth/social/{provider}/authorize?return_to=` (로그인 주소), `POST /auth/social/complete` (신규 가입 추가 정보), `GET /members/me/social` · `POST /members/me/social/{provider}/authorize` · `DELETE /members/me/social/{provider}` (연결 · 해제)
- 운영사 공용 앱 1개 (오픈 이슈 #24 — 옵션 A 결정). 콜백 주소는 메인 도메인 `/member/social/callback` 하나 (`SOCIAL_REDIRECT_URI`, 카카오 · 네이버 콘솔에 등록)
- `state` = `{slug}.{난수}` — 공용 콜백 페이지가 테넌트를 찾는 용도로 slug 를 붙이고, 난수는 Redis 10분 · 1회용으로 테넌트 · 공급자 · 모드(login/link) 와 대조 (CSRF · 다른 테넌트 재사용 차단). 콜백 요청의 `provider` 는 생략 가능 (state 값 사용)
- `POST /auth/social` 응답 `status`: `LOGGED_IN`(토큰 + refresh 쿠키) / `SIGNUP_REQUIRED`(`signup_token` 30분, `email_required`, `suggested_name`) / `LINKED`. 소셜 access token 은 응답에 담지 않음
- 같은 이메일의 기존 회원이 있으면 **자동 연결하지 않고** 409 `SOCIAL_EMAIL_EXISTS` (로그인 후 마이페이지에서 연결) — 계정 탈취 방지. 카카오 미인증 이메일은 없는 것으로 취급
- 신규 가입은 휴대폰 인증(REGISTER) + 약관 필수, 네이버가 주는 휴대폰 번호는 쓰지 않음. 소셜 가입 회원은 비밀번호 없음
- 연결 정보는 `member_social_accounts` (회원 1명에 카카오 · 네이버 동시 연결, 해제는 소프트 삭제). `site_members.social_provider/social_id` 는 가입 방식 기록
- 마지막 로그인 수단(비밀번호 없음 + 다른 소셜 없음)은 해제 불가 409 `LAST_LOGIN_METHOD`
- 기능 플래그 `MEMBER_SOCIAL_LOGIN` OFF → 소셜 API 403 `FEATURE_DISABLED` (마이그레이션 0022 가 등록 · 기존 테넌트 켜기)
- `SOCIAL_MODE=test`(기본) 는 외부 호출 없이 가짜 계정 (`stub_user` 로 같은 계정 재현) — 로컬 화면 개발용

#### 구현 메모 (T-111)

- 경로: `app/api/public/member_me.py`, 서비스 `member_profile.py` (내 정보 · 비밀번호 · 알림 · 탈퇴) · `member_activity.py` (예약 · 문의)
- `GET/PATCH /members/me` — 응답에 `has_password` · `social_accounts`. 이메일 변경은 400, 연락처 변경은 새 번호 휴대폰 인증(`MYPAGE` 용도) 필수
- `PATCH /members/me/password` — 현재 비밀번호 확인 (소셜 가입자 첫 설정은 휴대폰 인증 `MYPAGE`). 다른 기기 토큰은 무효, 응답에 이 기기용 새 access token + refresh 쿠키. 보안 알림
- `GET/PATCH /members/me/notification` — 보낸 항목만 변경
- `GET /members/reservations?status=&months=3|6|12` · `POST /members/reservations/{id}/cancel` — 대기 · 확정이면서 예약 시각 전만 취소 (그 외 409 `RESERVATION_NOT_CANCELLABLE`), 연결된 문의 관리자 메모에 `[회원 취소]` 기록 + 관리자 실시간 알림
- `GET /members/inquiries` (+ `/{id}`) — 내가 남긴 문의 · 상담 글 · 예약, `answered`(답변 있음 또는 처리 완료), 상세에 답변
- 로그인한 방문자가 공개 접수 API(문의 · 상담 게시판 · 예약)를 호출하면 `inquiries.member_id` 기록, 예약은 `member_reservations` 생성 — 업종(HOSPITAL → MEDICAL, PENSION → LODGING, RESTAURANT → DINING(문의 칸 인원 · 좌석 · 방문 목적을 `detail` 에 복사, T-301), 그 외 GENERAL), `reserved_at` 은 희망 날짜 · 시각(한국 시간). 비회원 접수는 그대로 (#23 옵션 A)

#### 구현 메모 (T-113 — 홈페이지 화면)

- 화면: `app/[tenant_slug]/member/{login,join,join-social,find-email,find-password,reset-password}` — 모든 테넌트 공통(Tailwind · 테마 색상 변수). 미들웨어는 `/{slug}/member/*` 를 코드형 템플릿 라우트로 rewrite 하지 않음. dyna 전용 디자인은 T-124 (아래 구현 메모)
- 상태: `lib/memberStore.ts` — access token 은 메모리에만, 새로고침 시 refresh 쿠키로 복원. 로그인한 적 있는 테넌트만 `localStorage member_session:{slug}` 표시를 보고 복원 호출 (비회원 방문마다 401 요청 방지 — 토큰은 저장하지 않음)
- API 호출은 TanStack Query 훅(`hooks/member/useMemberAuth.ts`), 검증은 zod(`lib/memberSchemas.ts` — 서버와 같은 규칙 · 문구)
- 헤더 계정 메뉴: 비로그인 `로그인 · 회원가입` / 로그인 `마이페이지 · 로그아웃` (테마 Navbar · dyna 헤더 공통 `MemberAccountLinks`)
- 추가 API: `GET /auth/options` → `{social_login, providers}` (소셜 버튼 노출, 기능 플래그 `MEMBER_SOCIAL_LOGIN`). `forgot-password` 응답 `debug_reset_url` 은 로컬 개발(운영 아님 + 알림 test 모드)에서만
- 로그인 후 이동: `?next=` (같은 사이트 상대 경로만) → 없으면 마이페이지

#### 구현 메모 (T-114 — 마이페이지 화면)

- 화면: `app/[tenant_slug]/member/mypage?tab=reservations|inquiries|notifications|profile`, `member/withdraw` — 비로그인이면 `login?next=` 로 이동
- 탭 구성: `GET /auth/options.reservations` 가 false 면 "내 예약" 탭과 예약 알림 항목을 숨긴다. 지금은 업종 기준(HOSPITAL · PENSION · RESTAURANT = true), T-115 에서 `MEMBER_RESERVATION` 플래그로 교체
- 예약 카드: MEDICAL(일시 · 진료과 · 초진/재진) / LODGING(체크인 ~ 체크아웃(`detail.nights`) · 객실 · 인원 · 금액) / DINING(일시 · 인원 · 좌석 · 방문 목적, 비면 제목) / GENERAL(제목 · 일시), 상태 배지 4종, 대기 · 확정이면서 예약 시각 전만 취소 버튼
- 알림 설정은 토글 즉시 저장(낙관적 업데이트, 실패 시 되돌림). 내 정보 수정 · 비밀번호 변경(새 토큰 적용) · 소셜 연결/해제(`?linked=` 안내)
- 인증 호출은 401 이면 refresh 후 1회 재시도, 실패하면 세션 정리
- 탈퇴 성공 → 완료 화면 후 자동 로그아웃 (서버 세션 · 쿠키는 이미 종료)

#### 구현 메모 (T-115 — 기능 플래그 · 관리자 연동)

- 플래그: `SITE_MEMBER`(회원 기능 전체, 기본 ON) · `MEMBER_SOCIAL_LOGIN`(기본 ON) · `MEMBER_RESERVATION`(HOSPITAL · PENSION · RESTAURANT 만 기본 ON). 하위 기능은 SITE_MEMBER 가 켜져 있을 때만 유효. 마이그레이션 0024 가 등록 + 기존 테넌트 업종별 활성화, 슈퍼 어드민 SA-04 "기능 관리" 탭의 "방문자 회원" 분류에서 테넌트별 ON/OFF
- 판정 규칙: 슈퍼 어드민이 정한 값(tenant_features 행)이 우선, 행이 없으면 업종 기본값 (`app/services/member_features.py`)
- **테넌트 생성 시 기본 기능 켜기** (`feature_service.apply_defaults`) — `default_enabled` · `required_plan` · 업종별 회원 기능. (이전에는 시드에서만 켜져 슈퍼 어드민이 만든 테넌트는 모든 기능 OFF)
- SITE_MEMBER OFF: 방문자 인증 · 마이페이지 · 소셜 API 403 `FEATURE_DISABLED`(`GET /auth/options` 만 예외 — `enabled=false`), 공개 사이트 `member.enabled=false` → 헤더 회원 메뉴 숨김, `/{slug}/member/*` 는 미들웨어가 404 (경량 조회 `GET /site/{slug}/template` 에 `member_enabled`). MEMBER_RESERVATION OFF: 내 예약 · 예약 취소 API 403, 마이페이지 "내 예약" 탭 숨김. 회원 데이터는 그대로 (다시 켜면 복구)
- 기능 변경 시 공개 사이트 캐시(`site:{slug}`)도 비움 — 토글 · 배포 · 롤백
- 공개 사이트 API 응답 `member: {enabled, reservations, social_login}`
- 홈페이지 접수 폼(예약 · 상담 · 문의)은 로그인한 방문자의 access token 을 보낸다 (만료 직전이면 refresh 후) → `inquiries.member_id` · 내 예약 연결

#### 구현 메모 (T-124 — dyna 회원 화면)

- 화면 로직은 headless 훅(`hooks/member/useMemberForms.ts` · `useMypage.ts`) 하나 — 공통 Tailwind 화면과 템플릿 전용 화면이 함께 사용. 템플릿은 마크업 · SCSS 만 다르다
- `templates/memberPages.ts` 의 `MEMBER_SCREEN_TEMPLATES` 에 등록된 템플릿(현재 dyna)만 미들웨어가 `/{slug}/member/{page}` 를 템플릿 라우트로 rewrite. 나머지는 공통 화면. 새 코드형 템플릿은 회원 화면을 만들고 여기에 등록
- 템플릿 회원 화면: 서브 비주얼(SubHero) + 회원 화면, `noindex`, 인라인 편집 툴바 없음. 로그인 확인(`RequireMember`) 대상은 마이페이지 · 탈퇴, 탈퇴 완료 화면은 확인 밖
- 목업과 의도적으로 다른 점: 로그인 데모 안내 줄 제거, 회원가입 하단 SNS 가입 버튼(16.3), 오류 문구는 이 기획서 기준, 문의 내역은 상세 링크 대신 펼쳐 보기

#### 응답 형식 예시

```json
// POST /auth/login 성공
{
  "success": true,
  "data": {
    "access_token": "eyJ...",
    "member": {
      "id": "uuid",
      "name": "홍길동",
      "email": "hong@email.com"
    }
  }
}

// 실패 공통
{
  "success": false,
  "error": {
    "code": "INVALID_CREDENTIALS",
    "message": "이메일 또는 비밀번호를 확인해주세요"
  }
}
```

---

### 16.11 보안 체크리스트

| 항목 | 처리 방식 |
|---|---|
| 비밀번호 저장 | bcrypt rounds=12 |
| 연속 로그인 실패 | 계정 기준 5회 → 30분 잠금 (IP 는 Rate Limit 으로 대응, T-108) |
| Rate Limiting | 인증 API IP당 10회/분 |
| 이메일 마스킹 | 앞 2자리 외 `*` 처리 |
| 재설정 토큰 | 무작위 토큰(`secrets.token_urlsafe`), DB 에는 SHA-256 해시만, 30분 만료, 1회용 |
| 계정 존재 여부 노출 방지 | 없는 이메일도 "링크를 보냈어요" 동일 응답 |
| 비밀번호 변경 보안 알림 | 변경 시 기존 이메일 + 문자로 알림 자동 발송 |
| 휴대폰 인증 | 3분 만료, 1일 5회 제한 (스팸 방지) |
| 소셜 로그인 토큰 | 서버에서만 처리, 클라이언트 노출 금지 |
| HTTPS | 전 구간 강제 적용 |
| 테넌트 격리 | 모든 API에 tenant_slug 기반 RLS 적용 |

### 16.12 오픈 이슈 추가

| # | 이슈 | 옵션 A | 옵션 B | 결정 기한 | 담당 |
|---|---|---|---|---|---|
| 21 | 휴대폰 인증 발송 채널 | 네이버 클라우드 SENS SMS (7.1 재사용) | 별도 본인인증(PASS) 연동 | **✅ 결정 (2026-10-26): 옵션 A SENS SMS** (T-109) — PASS 는 계약 후 검토 | 백엔드 |
| 22 | 탈퇴 회원 재가입 | 같은 이메일 즉시 재가입 허용 | 30일 후 허용 | **✅ 결정 (2026-10-26): 옵션 A 즉시 허용** (T-108) — 30일 제한이 필요하면 서비스 검사 1곳 추가 | PM |
| 23 | 비회원 예약/문의 | 비회원 허용 유지 (현행) | 회원 전용으로 전환 (테넌트 설정) | **✅ 결정 (2026-10-26): 옵션 A 유지** (T-111) — 로그인 시 회원 접수로 연결 | PM |
| 24 | 소셜 로그인 앱 키 | 운영사 공용 앱 1개 | 테넌트별 앱 등록 | **✅ 결정 (2026-10-26): 옵션 A 공용 앱** (T-110) — 콜백 1개 + state 로 테넌트 구분 | 백엔드 |


---

*본 문서는 시스템 개발 과정에서 지속적으로 업데이트됩니다.*  
*변경 이력은 Git commit log로 관리합니다.*  
*문의: 개발팀 내부 슬랙 채널 `#cms-admin-dev`*
