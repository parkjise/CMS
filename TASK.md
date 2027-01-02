# TASK.md
# 멀티 테넌트 CMS — 전체 개발 태스크 체크리스트

> **사용법:**
> - `[ ]` = 미완료 / `[x]` = 완료 / `[~]` = 진행 중 / `[!]` = 블로킹 이슈
> - Claude에게 지시 시: `"TASK.md의 T-005 작업을 진행해줘"`
> - 완료된 태스크는 반드시 `[x]`로 업데이트
> - 각 태스크는 독립적으로 실행 가능하도록 설계됨

---

> **2026-11-09 Codex 인수인계:** T-173(PR #123)까지 main에 병합됐다. T-174 작업 브랜치 · 검증 범위 · 다음 작업은 [Codex 인수인계 기록](docs/04-report/codex-board-handoff.md)을 먼저 확인한다.

## 📊 전체 진행 현황

| 페이즈 | 태스크 수 | 완료 | 진행률 |
|---|---|---|---|
| Phase 0: 프로젝트 초기 설정 | 8 | 8 | 100% |
| Phase 1: 인프라 & DB | 2 | 2 | 100% |
| Phase 2: 인증 시스템 | 5 | 5 | 100% |
| Phase 3: 핵심 CRUD API | 10 | 10 | 100% |
| Phase 4: 파일 업로드 & 이미지 | 4 | 4 | 100% |
| Phase 5: 알림 시스템 | 5 | 5 | 100% |

| Phase 6: 관리자 프론트엔드 | 24 | 24 | 100% |
| Phase 7: 고객 홈페이지 + 홈페이지 로그인 | 11 | 11 | 100% |
| Phase 8: 템플릿 시스템 | 8 | 8 | 100% |
| Phase 9: 인라인 편집 모드 | 11 | 11 | 100% |
| Phase 10: AI 어시스턴트 | 8 | 8 | 100% |
| Phase 11: SEO & 분석 | 4 | 4 | 100% |
| Phase 12: 테스트 & 배포 | 10 | 10 | 100% |
| **Phase 13: 슈퍼 어드민 시스템** | **12** | **12** | **100%** |
| **Phase 14: SaaS 운영 시스템** | **12** | **12** | **100%** |
| **Phase 15: 방문자 인증** | **11** | **11** | **100%** |
| **Phase 16: 코드형 템플릿 & 목업 이식** | **18** | **18** | **100%** |
| **Phase 17: 기획서 대조 후속** | **15** | **15** | **100%** |
| **Phase 18: 게시판 관리 모듈** | **84** | **84** | **100%** |
| **Phase 19: 운영 안정화** | **2** | **2** | **100%** |
| **Phase 20: 사이트 관리** | **6** | **6** | **100%** |
| **Phase 21: 관리자 화면 개선 · AI 보조** | **16** | **16** | **100%** |
| **Phase 22: 페이지 관리 · 콘텐츠 연결** | **13** | **13** | **100%** |
| **Phase 23: 콘텐츠 관리 (독립)** | **12** | **12** | **100%** |
| **Phase 24: 페이지 · 콘텐츠 관리 원본 v3.0** | **28** | **28** | **100%** |
| **Phase 24-B: 페이지 관리 와이어프레임 맞추기** | **4** | **4** | **100%** |
| **Phase 24-C: 방문 통계 · 검색 성과 정리** | **1** | **1** | **100%** |
| **Phase 25: 목업 → dyna 이식** | **3** | **3** | **100%** |
| **Phase 26: 레스토랑 코드형 템플릿 (oliva)** | **4** | **4** | **100%** |
| **Phase 27: 페이지 접근 권한** | **2** | **2** | **100%** |
| **Phase 28: 코드형 템플릿 자유 구성 · 데이터 연결** | **4** | **4** | **100%** |
| **Phase 29: 범용 템플릿 정리 · 판매 목록** | **9** | **9** | **100%** |
| **Phase 31: 병원형 코드 템플릿 (luma)** | **4** | **4** | **100%** |
| **Phase 32: 관리자 QA 수정** | **32** | **32** | **100%** |
| **Phase 33: 코드형 콘텐츠 연결 보강** | **4** | **4** | **100%** |
| **Phase 34: 템플릿 전환 — 내 홈페이지 유지 · AI 추천** | **20** | **20** | **100%** |
| **Phase 35: 템플릿 전환 QA 수정** | **5** | **5** | **100%** |
| **Phase 36: 디자인 스튜디오 1단계** | **11** | **3** | **27%** |
| **Phase 39: 처음 오는 고객 흐름** | **6** | **1** | **17%** |
| **Phase 40: 디자인 판 · 피그마식 꾸미기** | **14** | **3** | **21%** |
| **합계** | **459** | **428** | **93%** |

---

## 🔔 운영 배포 전 필수 (실고객을 받기 전에 반드시)

> 개발 태스크는 모두 끝났지만, 아래가 남아 있으면 **운영 오픈 금지**. 상세: `docs/운영배포-체크리스트.md`
> (2026-10-27 등록 — 사용자 요청으로 백업은 나중에 진행하기로 함)

- [ ] **🔔 B5 DB · 업로드 이미지 백업** — 지금은 백업 장치가 없음 → 장애 · 실수 시 데이터 복구 불가
  - 추천안: AWS S3 + 30일 보관 (매일 새벽 DB 전체 · 이미지 변경분, 복원 스크립트 · 실패 알림 포함, 1~2일 작업)
  - 사용자 준비: 백업용 S3 버킷 + 그 버킷 전용 접근 키
- [ ] **🔔 B6 이미지 저장소(MinIO) 이미지 교체** — 공식 `minio/minio` Docker 이미지를 더 이상 받을 수 없음 (2026-10-27 확인)
  - ✅ 1단계 (T-199): 개발 · 운영 compose 를 Chainguard MinIO 로 — 새 서버 · 새 개발 PC 에서도 뜬다
  - 남은 2단계 (운영 준비 때): 🧑 AWS S3 로 이미지 저장 (B5 백업 · 비공개 첨부와 함께) — Chainguard 무료는 `latest` 만이라 버전 고정 불가
- [ ] **샘플 이미지 출처 확인** — dyna 메인 이미지 14장 · 아이콘 · 로고 상업 이용 여부 (`SOURCES.md`, 기획서 11.8). 확인 전에는 업로드 스크립트가 운영 업로드 거부
- [ ] **외부 서비스 실제 키** — 카카오 · 네이버 로그인, 알림톡, SMS(SENS), 이메일(SES), 토스페이먼츠, reCAPTCHA (체크리스트 1절). 운영 설정 점검이 비어 있으면 백엔드 기동 거부
- [ ] **배포 리허설** — 스테이징 서버에 체크리스트 3절 순서대로 배포 → 4절 스모크 테스트

---

## Phase 0: 프로젝트 초기 설정

> **목표:** 개발 시작 전 전체 프로젝트 뼈대 구성
> **예상 소요:** 1일

---

### T-001: 모노레포 초기 구조 생성
- **담당:** 풀스택
- **참조:** `CLAUDE.md 섹션 2 (디렉토리 구조)`
- **작업 내용:**
  - [x] 루트 `package.json` 생성 (공통 스크립트: `dev`, `build`, `test`)
  - [x] `pnpm-workspace.yaml` 생성
  ```yaml
  packages:
    - 'apps/*'
    - 'packages/*'
  ```
  - [x] `apps/admin/`, `apps/client/`, `apps/backend/` 디렉토리 생성
  - [x] `packages/ui/`, `packages/types/` 디렉토리 생성
  - [x] 루트 `.gitignore` 생성 (node_modules, .env, __pycache__, .venv 등)
  - [x] 루트 `.editorconfig` 생성
- **완료 조건:** `pnpm install` 명령이 에러 없이 실행됨

---

### T-002: packages/types 초기 설정
- **담당:** 풀스택
- **참조:** `CLAUDE.md 섹션 2`, `기획서 섹션 5 (API 스펙)`
- **작업 내용:**
  - [x] `packages/types/package.json` 생성
  - [x] `packages/types/src/api.ts` — 공통 API 응답 타입
  ```typescript
  export interface ApiResponse<T> {
    success: boolean
    data: T
    meta: { timestamp: string; version: string }
  }
  export interface ApiError {
    success: false
    error: {
      code: string
      message: string
      field?: string
      details?: unknown[]
    }
  }
  ```
  - [x] `packages/types/src/section.ts` — Section, SectionType, SectionSettings 타입
  - [x] `packages/types/src/inquiry.ts` — Inquiry, InquiryType, InquiryStatus 타입
  - [x] `packages/types/src/template.ts` — Template, CSSVariableSet, SectionLayoutConfig 타입
  - [x] `packages/types/src/user.ts` — User, UserRole 타입
  - [x] `packages/types/src/tenant.ts` — Tenant, PlanType, TemplateType 타입
  - [x] `packages/types/src/index.ts` — 전체 re-export
- **완료 조건:** `import { ApiResponse } from '@cms/types'` 정상 동작

---

### T-003: packages/ui 초기 설정
- **담당:** 프론트엔드
- **참조:** `CLAUDE.md 섹션 3 (기술 스택)`
- **작업 내용:**
  - [x] `packages/ui/package.json` 생성 (react 19 peer dependency)
  - [x] `packages/ui/src/Button.tsx` — variant(primary/secondary/ghost), size(sm/md/lg), loading 상태
  - [x] `packages/ui/src/Input.tsx` — label, error, helperText 포함
  - [x] `packages/ui/src/Textarea.tsx`
  - [x] `packages/ui/src/Modal.tsx` — Portal 기반, ESC 닫기
  - [x] `packages/ui/src/Toggle.tsx` — On/Off 토글 스위치
  - [x] `packages/ui/src/Toast.tsx` — sonner 기반 (success/error/warning/info)
  - [x] `packages/ui/src/Badge.tsx` — 상태 뱃지 (색상 variants)
  - [x] `packages/ui/src/Dropdown.tsx` — Select 컴포넌트
  - [x] `packages/ui/src/index.ts` — 전체 export
  - [x] TailwindCSS 4.x 설정 (공통 색상 토큰 정의)
- **완료 조건:** 각 컴포넌트 Storybook 또는 테스트 페이지에서 렌더링 확인

---

### T-004: apps/admin Vite + React 19 초기 설정
- **담당:** 프론트엔드
- **참조:** `CLAUDE.md 섹션 3`, `기획서 섹션 9`
- **작업 내용:**
  - [x] Vite 7 + React 19 + TypeScript 프로젝트 초기화
  - [x] TailwindCSS 4.x 설정 (`@tailwindcss/vite` 플러그인)
  - [x] 절대경로 alias 설정: `@/` → `src/`
  - [x] React Router 7.x 설치 및 기본 라우터 구성
  ```
  /login              ← 로그인 페이지
  /admin/dashboard    ← 대시보드 (AD-01)
  /admin/content      ← 콘텐츠 편집 (AD-02)
  /admin/sns          ← SNS 설정 (AD-03)
  /admin/inquiries    ← 문의 관리 (AD-04)
  /admin/seo          ← SEO 설정 (AD-05)
  /admin/templates    ← 템플릿 선택 (AD-06)
  ```
  - [x] TanStack Query 5.x QueryClient 설정 (`lib/queryClient.ts`)
  - [x] axios 인스턴스 설정 (`lib/api.ts`) — baseURL, 인터셉터(401 자동 refresh)
  - [x] Zustand authStore 설정 (`stores/authStore.ts`) — 토큰, 유저 정보
  - [x] PrivateRoute 컴포넌트 (비로그인 시 /login 리다이렉트)
  - [x] `apps/admin/.env.example` 생성
- **완료 조건:** `pnpm dev` 실행 시 :3001 에서 빈 화면 정상 렌더링

---

### T-005: apps/client Next.js 15 초기 설정
- **담당:** 프론트엔드
- **참조:** `CLAUDE.md 섹션 3`, `기획서 섹션 9`
- **작업 내용:**
  - [x] Next.js 15 + TypeScript App Router 초기화
  - [x] TailwindCSS 4.x 설정
  - [x] 절대경로 alias 설정
  - [x] 동적 라우트 구조 생성: `app/[tenant_slug]/page.tsx`
  - [x] Public API 클라이언트 설정 (`lib/api.ts`)
  - [x] 편집 모드 Zustand 스토어 초기 구조 (`lib/editStore.ts`)
  - [x] `apps/client/.env.example` 생성
  - [x] `next.config.ts` — 이미지 도메인 허용 (MinIO CDN)
- **완료 조건:** `pnpm dev` 실행 시 :3000 에서 Next.js 기본 페이지 렌더링

---

### T-006: apps/backend FastAPI 초기 설정
- **담당:** 백엔드
- **참조:** `CLAUDE.md 섹션 2, 3, 4`, `기획서 섹션 9`
- **작업 내용:**
  - [x] Poetry 프로젝트 초기화 (`pyproject.toml`)
  - [x] 의존성 설치 (fastapi, uvicorn, sqlalchemy, alembic, asyncpg, pydantic-settings, python-jose, bcrypt, Pillow, celery, redis, boto3, httpx, langchain-openai, pytest-asyncio)
  - [x] `app/main.py` — FastAPI 앱 생성, CORS 설정, 라우터 등록, 헬스체크
  ```python
  @app.get("/health")
  async def health(): return {"status": "ok"}
  ```
  - [x] `app/core/config.py` — pydantic-settings Settings 클래스 (모든 환경변수)
  - [x] `app/core/security.py` — JWT 생성/검증 함수
  - [x] `app/core/deps.py` — `get_db`, `get_db_with_rls`, `get_current_user`, `get_super_admin` 의존성
  - [x] `app/core/redis.py` — Redis 연결 풀
  - [x] `app/db/session.py` — AsyncSession 팩토리, RLS 컨텍스트 설정 함수
  - [x] `app/db/base.py` — SQLAlchemy Base, 공통 컬럼 Mixin
  - [x] `apps/backend/.env.example` 생성 (기획서 섹션 9.3 기준)
  - [x] `app/api/v1/router.py` — 전체 라우터 통합 파일 (엔드포인트는 이후 태스크에서 추가)
- **완료 조건:** `uvicorn app.main:app --reload` 실행 후 `/health` 200 응답 확인

---

### T-007: Docker Compose 로컬 인프라 설정
- **담당:** 백엔드/인프라
- **참조:** `기획서 섹션 9`, `CLAUDE.md 섹션 9`
- **작업 내용:**
  - [x] `docker-compose.yml` 작성
  ```yaml
  services:
    postgres:
      image: postgres:17
      environment:
        POSTGRES_DB: cms_db
        POSTGRES_USER: cms_user
        POSTGRES_PASSWORD: cms_password
      ports: ["5432:5432"]
      volumes: [postgres_data:/var/lib/postgresql/data]

    redis:
      image: redis:8-alpine
      ports: ["6379:6379"]

    minio:
      image: minio/minio:latest
      command: server /data --console-address ":9001"
      environment:
        MINIO_ROOT_USER: minioadmin
        MINIO_ROOT_PASSWORD: minioadmin
      ports: ["9000:9000", "9001:9001"]
      volumes: [minio_data:/data]
  ```
  - [x] MinIO 버킷 자동 생성 스크립트 (`scripts/init_minio.py`)
  - [x] `docker-compose.prod.yml` 기본 구조 (실제 값은 추후 채움)
- **완료 조건:** `docker compose up -d` 후 3개 서비스 모두 healthy 상태

---

### T-008: Alembic 마이그레이션 초기 설정
- **담당:** 백엔드
- **참조:** `기획서 섹션 6 (DB 스키마)`, `CLAUDE.md 섹션 6`
- **작업 내용:**
  - [x] `alembic init alembic` 실행
  - [x] `alembic/env.py` — async 엔진 설정, 모든 모델 import
  - [x] `alembic.ini` — DB URL 환경변수 참조로 수정
  - [x] 초기 마이그레이션 생성 (모든 테이블 한번에):
    - `tenants`, `users`, `sections`, `section_settings`
    - `inquiries`, `inquiry_attachments`
    - `sns_channel_settings`, `notification_settings`
    - `seo_settings`, `site_analytics`, `uploaded_files`
    - `templates`, `tenant_template_overrides`, `template_change_history`
    - `ai_usage_log`
  - [x] 각 테이블에 RLS 정책 적용 SQL 포함
  - [x] `scripts/seed.py` — 초기 데이터 삽입
    - 슈퍼 어드민 계정 (환경변수에서 읽기)
    - 기본 템플릿 6종 데이터
    - 테스트용 테넌트 1개 + 어드민 계정
- **완료 조건:** `alembic upgrade head` 성공, `scripts/seed.py` 실행 후 기본 데이터 확인

---

## Phase 1: 인프라 & DB 모델

> **목표:** SQLAlchemy ORM 모델 전체 작성
> **예상 소요:** 0.5일
> **선행 조건:** T-006, T-008 완료

---

### T-009: SQLAlchemy ORM 모델 전체 작성
- **담당:** 백엔드
- **참조:** `기획서 섹션 6 (전체 DDL)`
- **작업 내용:**
  - [x] `app/db/base.py` — Base Mixin (id, created_at, updated_at, tenant_id)
  - [x] `app/models/tenant.py` — Tenant 모델
  - [x] `app/models/user.py` — User 모델 (password_hash bcrypt)
  - [x] `app/models/section.py` — Section + SectionSettings 모델 (relationship 포함)
  - [x] `app/models/inquiry.py` — Inquiry + InquiryAttachment 모델
  - [x] `app/models/sns.py` — SnsChannelSettings + NotificationSettings 모델
  - [x] `app/models/seo.py` — SeoSettings 모델
  - [x] `app/models/analytics.py` — SiteAnalytics 모델
  - [x] `app/models/file.py` — UploadedFile 모델
  - [x] `app/models/template.py` — Template + TenantTemplateOverride + TemplateChangeHistory 모델
  - [x] `app/models/ai.py` — AiUsageLog 모델
  - [x] `app/models/__init__.py` — 전체 export
- **완료 조건:** `alembic revision --autogenerate` 실행 시 변경사항 없음 (모델과 DB 일치)

---

### T-010: Pydantic 스키마 전체 작성
- **담당:** 백엔드
- **참조:** `기획서 섹션 5 (API 스펙 요청/응답)`, `packages/types`
- **작업 내용:**
  - [x] `app/schemas/common.py` — 공통 응답 래퍼 (ApiResponse, ApiError, PaginationMeta)
  - [x] `app/schemas/auth.py` — LoginRequest, TokenResponse, UserResponse
  - [x] `app/schemas/section.py` — SectionResponse, SectionUpdate, SectionOrderUpdate, SectionSettingsUpdate
  - [x] `app/schemas/inquiry.py` — InquiryCreate(Public), InquiryResponse, InquiryUpdate, InquiryListResponse
  - [x] `app/schemas/sns.py` — SnsSettingsUpdate, SnsSettingsResponse
  - [x] `app/schemas/seo.py` — SeoSettingsUpdate, SeoSettingsResponse
  - [x] `app/schemas/template.py` — TemplateResponse, TemplateApplyRequest, TemplateCssOverrideUpdate
  - [x] `app/schemas/upload.py` — UploadResponse
  - [x] `app/schemas/ai.py` — CopySuggestRequest, CopySuggestResponse, ChatEditRequest
  - [x] `app/schemas/__init__.py`
- **완료 조건:** 모든 스키마 import 에러 없이 동작

---

## Phase 2: 인증 시스템

> **목표:** JWT 기반 로그인/로그아웃/토큰 갱신 완성
> **예상 소요:** 1일
> **선행 조건:** T-009, T-010 완료

---

### T-011: 인증 서비스 레이어 구현
- **담당:** 백엔드
- **참조:** `기획서 섹션 2.3 (인증 아키텍처)`, `CLAUDE.md 섹션 7`
- **작업 내용:**
  - [x] `app/services/auth.py` 작성
    - `authenticate_user(db, email, password, tenant_slug)` — 이메일+비밀번호+테넌트 슬러그 검증
    - `create_access_token(user)` → JWT (15분)
    - `create_refresh_token(user)` → JWT (7일)
    - `verify_token(token)` → payload 또는 예외
    - `get_user_by_id(db, user_id)`
  - [x] `app/core/security.py` — bcrypt 해싱/검증 함수
  - [x] `app/core/deps.py` 완성
    - `get_current_user` — Authorization 헤더 JWT 검증 → User 반환
    - `get_db_with_rls` — RLS 컨텍스트 설정
    - `get_super_admin` — role 검증 추가
- **완료 조건:** 단위 테스트 통과 (`tests/test_auth_service.py`)

---

### T-012: 인증 API 엔드포인트 구현
- **담당:** 백엔드
- **참조:** `기획서 섹션 5.2 (인증 API)`, `CLAUDE.md 섹션 7.2 (공유 도메인 쿠키)`
- **작업 내용:**
  - [x] `app/api/v1/endpoints/auth.py` 작성
    - `POST /api/v1/auth/login` — Access Token JSON 반환 + Refresh Token HttpOnly Cookie 발급
    - `POST /api/v1/auth/refresh` — Cookie의 Refresh Token으로 새 Access Token 발급 (rotation)
    - `POST /api/v1/auth/logout` — Refresh Token Cookie 삭제 + Redis 블랙리스트 등록
    - `GET /api/v1/auth/me` — Bearer 우선, fallback 쿠키 자동 인증
  - [x] `app/core/config.py`에 `COOKIE_DOMAIN`, `ADMIN_BASE_URL`, `CLIENT_BASE_URL` 추가
  - [x] Rate Limiting 적용: 로그인 IP당 10회/분
  - [x] CORS 설정: `ADMIN_BASE_URL` + `CLIENT_BASE_URL` 모두 허용 (`allow_credentials=True` 필수)
  - [x] `app/api/v1/router.py`에 auth 라우터 등록
- **완료 조건:** 관리자 로그인 후 고객 홈페이지에서 `/api/v1/auth/me` 호출 시 유저 정보 반환 (쿠키 공유 확인)

---

### T-013: 인증 API 테스트 작성
- **담당:** 백엔드
- **참조:** `CLAUDE.md 섹션 10 (테스트 규칙)`
- **작업 내용:**
  - [x] `tests/conftest.py` — DB 픽스처, 테스트 테넌트/유저 생성 픽스처
  - [x] `tests/test_auth.py`
    - 정상 로그인 테스트
    - 잘못된 비밀번호 테스트 (401)
    - 존재하지 않는 테넌트 테스트 (401)
    - 토큰 갱신 테스트
    - 로그아웃 후 토큰 무효화 테스트
- **완료 조건:** `pytest tests/test_auth.py -v` 전체 통과

---

### T-014: 관리자 로그인 페이지 UI 구현
- **담당:** 프론트엔드
- **참조:** `기획서 섹션 4`, `CLAUDE.md 섹션 7.1, 7.5`
- **작업 내용:**
  - [x] `apps/admin/src/pages/LoginPage.tsx` 작성
    - 이메일, 비밀번호, 테넌트 슬러그 입력 폼
    - react-hook-form + zod 유효성 검사
    - 로그인 실패 시 에러 메시지 표시
    - 로그인 성공 시 `/admin/dashboard` 리다이렉트
  - [x] `apps/admin/src/stores/authStore.ts` 완성
    - accessToken, user 상태
    - `login()`, `logout()`, `refreshToken()` 액션
    - `initialize()` — 앱 시작 시 `/api/v1/auth/me` 호출로 쿠키 기반 자동 로그인 확인
  - [x] axios 인터셉터 완성 — 401 응답 시 자동 토큰 refresh 후 재요청
  - [x] `apps/admin/src/hooks/useAuth.ts` — authStore 래퍼 훅
  - [x] 관리자 헤더에 [내 홈페이지 바로가기 ↗] 버튼 추가
    - 클릭 시 `CLIENT_BASE_URL/{tenant_slug}` 새 탭 오픈
    - 이미 로그인된 쿠키가 공유되므로 홈페이지에서 편집 버튼 바로 노출
- **완료 조건:** 관리자 로그인 성공 후 [내 홈페이지 바로가기] 클릭 시 홈페이지에서 ✏️ 편집 버튼 자동 노출

---

### T-015: 공통 레이아웃 컴포넌트 구현
- **담당:** 프론트엔드
- **참조:** `기획서 섹션 4 (AD-01 화면 설계)`
- **작업 내용:**
  - [x] `apps/admin/src/components/layout/AdminLayout.tsx`
    - 사이드바 네비게이션 (아이콘 + 레이블)
    - 상단 헤더 (테넌트명, 플랜 표시, 로그아웃)
    - 메인 콘텐츠 영역
    - 모바일 반응형 (햄버거 메뉴)
  - [x] `apps/admin/src/components/layout/Sidebar.tsx` — 메뉴 항목 active 상태
  - [x] PrivateRoute로 AdminLayout 감싸기
- **완료 조건:** 모든 관리자 페이지에서 사이드바/헤더 정상 노출

---

## Phase 3: 핵심 CRUD API

> **목표:** 섹션, 문의, SNS, SEO API 완성
> **예상 소요:** 3일
> **선행 조건:** T-011 완료

---

### T-016: 섹션 서비스 + API 구현 ✅
- **담당:** 백엔드
- **참조:** `기획서 섹션 5.3 (섹션/콘텐츠 API)`
- **작업 내용:**
  - [x] `app/services/section.py`
    - `get_sections(db, tenant_id)` — 순서 정렬하여 반환
    - `get_section_by_id(db, section_id)`
    - `update_section_settings(db, section_id, data)` — section_settings Key-Value 업데이트
    - `update_sections_order(db, tenant_id, order_list)` — 순서 일괄 변경
    - `toggle_section(db, section_id, is_active)`
    - `create_default_sections(db, tenant_id, template_type)` — 신규 테넌트 기본 섹션 생성
  - [x] `app/api/v1/endpoints/sections.py`
    - `GET /api/v1/sections` — 목록 조회
    - `GET /api/v1/sections/{id}` — 단건 조회
    - `PATCH /api/v1/sections/{id}` — 설정 수정 (Validation: main_title 40자 등)
    - `PATCH /api/v1/sections/order` — 순서 일괄 변경
    - `PATCH /api/v1/sections/{id}/toggle` — 활성화/비활성화
  - [x] Redis 캐시 적용 (섹션 조회 5분 캐시, 수정 시 캐시 무효화)
- **완료 조건:** `tests/test_sections.py` 전체 통과, Swagger UI 동작 확인

---

### T-017: 문의 서비스 + API 구현 ✅
- **담당:** 백엔드
- **참조:** `기획서 섹션 5.5 (문의 API)`
- **작업 내용:**
  - [x] `app/services/inquiry.py`
    - `create_inquiry(db, tenant_id, data)` — 문의 생성 + 알림 트리거
    - `get_inquiries(db, tenant_id, filters, pagination)` — 필터·페이지네이션
    - `get_inquiry_by_id(db, inquiry_id)`
    - `update_inquiry(db, inquiry_id, data)` — 상태 변경, 메모 저장
    - `get_pending_count(db, tenant_id)` — 대기 중 문의 수
  - [x] `app/api/v1/endpoints/inquiries.py`
    - `POST /api/public/inquiries` — 공개 문의 접수 (인증 불필요, reCAPTCHA 검증)
    - `GET /api/v1/inquiries` — 관리자 목록 조회 (필터, 페이지네이션)
    - `GET /api/v1/inquiries/{id}` — 상세 조회
    - `PATCH /api/v1/inquiries/{id}` — 상태/메모 수정
    - `DELETE /api/v1/inquiries/{id}` — 소프트 삭제
    - `GET /api/v1/inquiries/export` — 엑셀 다운로드 (openpyxl)
  - [x] IP 기반 Rate Limiting (1분 3회)
  - [x] 스팸 방지: reCAPTCHA v3 검증 함수
- **완료 조건:** `tests/test_inquiries.py` 전체 통과

---

### T-018: SNS 설정 API 구현 ✅
- **담당:** 백엔드
- **참조:** `기획서 섹션 5.6 (SNS 설정 API)`
- **작업 내용:**
  - [x] `app/services/sns.py`
    - `get_sns_settings(db, tenant_id)`
    - `update_sns_settings(db, tenant_id, data)`
    - `test_url_validity(url)` — httpx로 HEAD 요청, 3초 타임아웃
  - [x] `app/api/v1/endpoints/sns.py`
    - `GET /api/v1/sns-settings`
    - `PUT /api/v1/sns-settings`
    - `POST /api/v1/sns-settings/test-url`
  - [x] 플랜별 채널 수 제한 (BASIC: 2개, STANDARD: 4개, PREMIUM: 무제한)
- **완료 조건:** Swagger UI에서 SNS 설정 저장/조회 동작 확인

---

### T-019: SEO 설정 API 구현 ✅
- **담당:** 백엔드
- **참조:** `기획서 섹션 5.7 (SEO API)`
- **작업 내용:**
  - [x] `app/services/seo.py`
    - `get_seo_settings(db, tenant_id)`
    - `update_seo_settings(db, tenant_id, data)`
    - `generate_sitemap_xml(tenant_id)` — 사이트맵 XML 자동 생성
  - [x] `app/api/v1/endpoints/seo.py`
    - `GET /api/v1/seo-settings`
    - `PUT /api/v1/seo-settings`
    - `GET /api/public/sitemap/{tenant_slug}.xml` — 사이트맵 공개 엔드포인트
  - [x] 페이지 제목 60자, 메타 설명 160자 Validation
- **완료 조건:** SEO 설정 저장 후 사이트맵 XML 정상 반환 확인

---

### T-020: 공개 사이트 API 구현 ✅
- **담당:** 백엔드
- **참조:** `기획서 섹션 2.1 (Public Site API Server)`
- **작업 내용:**
  - [x] `app/api/v1/endpoints/public.py`
    - `GET /api/public/site/{tenant_slug}` — 테넌트 전체 사이트 데이터 반환
    - `GET /api/public/site/{tenant_slug}/sections` — 섹션 데이터만
  - [x] Redis 캐시 10분 (고객 홈페이지 로딩 최적화)
  - [x] 비활성 테넌트 접근 시 404 처리
- **완료 조건:** `/api/public/site/{slug}` 호출 시 전체 사이트 데이터 반환

---

### T-021: 대시보드 통계 API 구현 ✅
- **담당:** 백엔드
- **참조:** `기획서 섹션 4 (AD-01 대시보드)`
- **작업 내용:**
  - [x] `app/api/v1/endpoints/dashboard.py`
    - `GET /api/v1/dashboard/stats` — 오늘 방문자, 이번주 방문자, 신규 문의 수, 미처리 문의 수
    - `GET /api/v1/dashboard/chart` — 최근 7일 방문자 Line Chart 데이터
    - `GET /api/v1/dashboard/recent-inquiries` — 최근 미확인 문의 5건
  - [x] SSE 엔드포인트 (`GET /api/v1/notifications/stream`) — 실시간 신규 문의 알림
  - [x] Redis Pub/Sub 구독/발행 로직
- **완료 조건:** 대시보드 API 응답 데이터 형식 확인

---

### T-022: 배치 저장 API 구현 (인라인 편집용) ✅
- **담당:** 백엔드
- **참조:** `기획서 섹션 12.5 (POST /edit/batch-save)`
- **작업 내용:**
  - [x] `app/api/v1/endpoints/edit.py`
    - `POST /api/v1/edit/batch-save` — 변경사항 배열 일괄 저장
    - 각 변경사항 Validation (필드별 최대 길이 검증)
    - 부분 실패 허용 (saved_count, failed_count 반환)
    - 저장 후 Redis 캐시 퍼지
- **완료 조건:** 여러 섹션 변경사항을 한 번에 저장하는 통합 테스트 통과

---

### T-023: 슈퍼 어드민 기반 API 구조 설정 ✅
- **담당:** 백엔드
- **참조:** `기획서 섹션 14.6`, `CLAUDE.md 섹션 8.1`
- **작업 내용:**
  - [x] `app/api/super/` 디렉토리 생성 (일반 /api/v1/과 완전 분리)
  - [x] `app/api/super/router.py` — 슈퍼 어드민 라우터 통합
  - [x] `app/core/deps.py`에 `get_super_admin` 의존성 완성
    - SUPER_ADMIN role 검증 + 2FA 검증 (추후 추가)
    - 모든 슈퍼 어드민 API에 자동 적용
  - [x] `app/core/audit.py` — 감사 로그 자동 기록 함수
    ```python
    async def log_action(db, actor, action, target_type, target_id, before, after)
    ```
  - [x] `app/main.py`에 슈퍼 어드민 라우터 등록
    - prefix: `/api/super/v1`
    - 미들웨어: IP 화이트리스트 (선택, 환경변수로 관리)
- **완료 조건:** `/api/super/v1/health` 엔드포인트 SUPER_ADMIN 토큰으로만 200 응답

---

### T-024: 분석 데이터 수집 API ✅
- **담당:** 백엔드
- **참조:** `기획서 섹션 10 (오픈 이슈 #1)`, `기획서 AD-01`
- **작업 내용:**
  - [x] `app/api/v1/endpoints/analytics.py`
    - `POST /api/public/analytics/pageview` — 페이지뷰 수집 (1px 비콘 방식)
    - UA 파싱으로 모바일/데스크톱 구분
    - IP 기반 중복 제거 (Redis로 일별 유니크 방문자)
    - 1시간마다 Redis → PostgreSQL 집계 저장 (Celery 태스크)
  - [x] `GET /api/v1/analytics/summary` — 대시보드용 통계 요약
- **완료 조건:** 페이지뷰 수집 → 대시보드에서 방문자 수 정상 노출

---

### T-025: CRUD API 통합 테스트 ✅
- **담당:** 백엔드
- **참조:** `CLAUDE.md 섹션 10`
- **작업 내용:**
  - [x] `tests/test_sections.py` — 섹션 CRUD, 순서 변경, 토글 전체 테스트
  - [x] `tests/test_inquiries.py` — 문의 접수, 조회, 상태 변경, 스팸 방지 테스트
  - [x] `tests/test_public.py` — 공개 API, RLS 격리 검증 테스트
  - [x] `tests/test_rls.py` — 테넌트 A가 테넌트 B 데이터 접근 시도 → 403 확인
- **완료 조건:** `pytest tests/ -v` 전체 통과, 커버리지 70% 이상

---

## Phase 4: 파일 업로드 & 이미지 최적화

> **목표:** 이미지 업로드 + Pillow WebP 최적화 파이프라인 완성
> **예상 소요:** 1일
> **선행 조건:** T-007 (MinIO), T-009 완료

---

### T-026: 이미지 처리 서비스 구현
- **담당:** 백엔드
- **참조:** `기획서 섹션 5.4 (파일 업로드 API)`, `기획서 섹션 7 (이미지 처리 플로우)`
- **작업 내용:**
  - [x] `app/services/image.py`
    - `optimize_image(file_bytes)` — Pillow WebP 변환 (quality=82, max 1920px, EXIF 회전 보정)
    - `validate_image(file)` — MIME 타입 magic bytes 검증, 20MB 제한
    - `upload_to_storage(bytes, path)` — MinIO/S3 업로드
    - `delete_from_storage(path)` — 파일 삭제
    - `get_cdn_url(path)` — CDN URL 생성
  - [x] `app/api/v1/endpoints/upload.py`
    - `POST /api/v1/upload/image` — multipart/form-data 수신 → 최적화 → MinIO 업로드
    - 응답: `{url, original_size_kb, optimized_size_kb, width, height, format}`
    - 저장 경로: `/{tenant_id}/{context}/{section_id}/{uuid}.webp`
  - [x] `uploaded_files` 테이블 DB 기록
  - [x] 스토리지 용량 한도 체크 (플랜별: 1GB/5GB/20GB)
- **완료 조건:** 5MB 이상 JPG 업로드 시 WebP로 변환되어 용량 감소 확인

---

### T-027: 갤러리 이미지 다중 업로드
- **담당:** 백엔드
- **참조:** `기획서 섹션 12.4 (갤러리 이미지 편집)`
- **작업 내용:**
  - [x] `gallery_items` 테이블 추가 마이그레이션
  - [x] `POST /api/v1/upload/gallery` — 다중 파일 업로드 (최대 10개 동시)
  - [x] `GET /api/v1/gallery/{section_id}` — 갤러리 아이템 목록
  - [x] `DELETE /api/v1/gallery/{item_id}` — 갤러리 아이템 삭제 + 파일 삭제
  - [x] `PATCH /api/v1/gallery/order` — 갤러리 이미지 순서 변경
- **완료 조건:** 다중 이미지 업로드 후 갤러리 섹션에 정상 표시

---

### T-028: 프론트엔드 이미지 업로드 컴포넌트 ✅
- **담당:** 프론트엔드
- **참조:** `기획서 섹션 4 (AD-02-B 이미지 업로드)`
- **작업 내용:**
  - [x] `packages/ui/src/ImageUpload.tsx`
    - 드래그앤드롭 + 파일 선택 버튼
    - 업로드 진행률 표시 (axios onUploadProgress)
    - 최적화 결과 표시 ("8.2MB → 340KB로 최적화")
    - 현재 이미지 미리보기 + 삭제 버튼
  - [x] 파일 타입/크기 클라이언트 검증 (20MB 이상 즉시 에러)
- **완료 조건:** 이미지 드래그앤드롭 → 업로드 → 최적화 결과 표시

---

### T-029: Celery 이미지 후처리 태스크
- **담당:** 백엔드
- **참조:** `기획서 섹션 9 (Celery)`
- **작업 내용:**
  - [x] `app/workers/celery_app.py` — Celery 앱 초기화 (Redis 브로커)
  - [x] `app/workers/image.py`
    - `generate_thumbnail` 태스크 — 썸네일 자동 생성 (400x300)
    - `cleanup_orphan_files` 태스크 — 미사용 파일 주기적 정리 (매일 새벽 3시)
- **완료 조건:** Celery 워커 실행 후 업로드 완료 시 썸네일 자동 생성 확인

---

## Phase 5: 알림 시스템

> **목표:** 카카오 알림톡/SMS 비동기 발송 완성
> **예상 소요:** 1.5일
> **선행 조건:** T-027, T-029 완료

---

### T-030: 알림 설정 API 구현
- **담당:** 백엔드
- **참조:** `기획서 섹션 4 (AD-03 알림 채널 설정)`
- **작업 내용:**
  - [x] `app/api/v1/endpoints/notifications.py`
    - `GET /api/v1/notification-settings`
    - `PUT /api/v1/notification-settings`
    - `POST /api/v1/notification-settings/test` — 테스트 알림 발송
  - [x] 전화번호 형식 검증 (한국 휴대폰 번호 정규식)
  - [x] 월간 발송 카운터 조회 및 표시
- **완료 조건:** 알림 설정 저장 후 테스트 알림 발송 동작 확인

---

### T-031: 카카오 알림톡 / SMS 발송 서비스 구현
- **담당:** 백엔드
- **참조:** `기획서 섹션 7.1 (카카오 알림톡 발송)`
- **작업 내용:**
  - [x] `app/services/notification.py`
    - `send_kakao_alimtalk(to, template_code, variables)` — 네이버 클라우드 SENS API 호출
    - `send_sms(to, message)` — SMS 발송
    - `check_monthly_limit(tenant_id)` — 플랜별 월 한도 초과 체크
    - `increment_monthly_count(tenant_id)` — 발송 카운터 증가
    - `mask_phone(phone)` — 010-1234-5678 → 010-****-5678
  - [x] 알림톡 실패 시 SMS 자동 fallback 로직
  - [x] 네이버 클라우드 SENS API 연동 (테스트 모드/실제 모드 분리)
- **완료 조건:** 테스트 알림 발송 시 실제 카카오톡 수신 확인

---

### T-032: 알림 Celery 태스크 구현
- **담당:** 백엔드
- **참조:** `기획서 섹션 7.1 (Celery 코드)`
- **작업 내용:**
  - [x] `app/workers/notification.py`
    - `send_inquiry_alert` 태스크 — 문의 접수 알림 비동기 발송
    - 재시도 3회, 지수 백오프
    - 발송 완료 후 `inquiries.is_notified = True` 업데이트
  - [x] 문의 접수 엔드포인트에서 태스크 트리거 연동
  - [x] Redis Pub/Sub publish 연동 (SSE 실시간 알림)
- **완료 조건:** 문의 접수 → 30초 내 알림톡 수신

---

### T-033: SSE 실시간 알림 프론트엔드 연동
- **담당:** 프론트엔드
- **참조:** `기획서 섹션 7.3 (SSE 실시간 알림)`
- **작업 내용:**
  - [x] `apps/admin/src/hooks/useSSENotifications.ts`
    - EventSource 연결 (`/api/v1/notifications/stream`)
    - 신규 문의 수신 시 대시보드 카운터 자동 업데이트
    - 연결 끊김 시 자동 재연결 (3초 후)
    - 브라우저 Notification API 권한 요청 + 알림 표시
  - [x] 대시보드 미확인 문의 목록 실시간 갱신
- **완료 조건:** 새 문의 접수 시 관리자 브라우저에 실시간 알림 표시

---

### T-034: 월간 발송 한도 초기화 Celery 태스크
- **담당:** 백엔드
- **참조:** `기획서 섹션 3.2 (플랜별 알림 한도)`
- **작업 내용:**
  - [x] `app/workers/scheduled.py`
    - `reset_monthly_notification_count` — 매월 1일 00:00 전체 테넌트 카운터 초기화
    - `cleanup_old_inquiries` — 플랜별 보관 기간 초과 문의 소프트 삭제
    - `cleanup_old_analytics` — 플랜별 보관 기간 초과 통계 삭제
  - [x] Celery Beat 스케줄러 설정
- **완료 조건:** Celery Beat 실행 후 스케줄 태스크 정상 등록 확인

---

## Phase 6: 관리자 프론트엔드 (apps/admin)

> **목표:** 기획서 AD-01 ~ AD-06 화면 전체 구현
> **예상 소요:** 5일
> **선행 조건:** T-014, T-015, Phase 3 API 완료

---

### T-035: 대시보드 페이지 구현 (AD-01)
- **담당:** 프론트엔드
- **참조:** `기획서 섹션 4 (AD-01)`
- **작업 내용:**
  - [x] `apps/admin/src/pages/DashboardPage.tsx`
  - [x] 통계 카드 컴포넌트 (오늘 방문자, 이번주 방문자, 신규 문의, 미처리 문의)
  - [x] Recharts Line Chart (7일 방문자 추이)
  - [x] 미확인 문의 목록 (클릭 시 AD-04로 이동)
  - [x] `useSSENotifications` 훅 연동 (실시간 카운터 업데이트)
  - [x] 스켈레톤 로딩 UI
- **완료 조건:** 대시보드 모든 위젯 데이터 정상 노출, 실시간 알림 동작

---

### T-036: 콘텐츠 편집기 구현 - 섹션 목록 (AD-02-A)
- **담당:** 프론트엔드
- **참조:** `기획서 섹션 4 (AD-02-A)`
- **작업 내용:**
  - [x] `apps/admin/src/pages/ContentPage.tsx`
  - [x] 섹션 목록 + 활성화 토글
  - [x] `@dnd-kit/react` 드래그앤드롭 (--legacy-peer-deps)
  - [x] 낙관적 업데이트 (순서 변경 즉시 UI 반영, API 실패 시 롤백)
  - [x] 섹션 유형별 아이콘 표시
  - [x] 탭 구조: [섹션 관리] [공통 설정]
- **완료 조건:** 드래그로 섹션 순서 변경 후 새로고침해도 유지

---

### T-036-A: 공통 설정 — 사업체 정보 · 로고 · 파비콘 ★신규 ✅
- **담당:** 풀스택
- **참조:** `기획서 AD-02-A ([TAB: 공통 설정])` — 탭만 있고 "곧 제공" 안내만 있던 자리. 코드형 템플릿(다이나) 푸터 · 상담 버튼에 **샘플 전화 · 주소 · 대표자 · 사업자번호가 그대로 노출**되던 문제
- **작업 내용:**
  - [x] `site_settings` 테이블 (마이그레이션 0030, RLS) — 대표 전화 · 이메일 · 주소 · 상세 주소 · 영업시간(평일 / 토요일 / 휴무) · 주차 · 대표자 · 사업자등록번호 · 로고 · 파비콘
    - 기존 사업체: '오시는 길' 섹션에서 고객이 바꾼 값(샘플 아님)만 처음 값으로 옮김
  - [x] `GET/PUT /api/v1/site-settings` — 생략 = 그대로, "" = 지우기, 전화 · 이메일 · 사업자번호 형식 · 글자 수 검사(400 + 칸 이름), 사업자번호는 123-45-67890 으로 정리, 저장 시 홈페이지 캐시 비움
  - [x] 공개 사이트 응답 `site_settings`, 업로드 용도 `site`(로고 · 파비콘, 섹션 없이)
  - [x] 관리자 콘텐츠 편집 → 공통 설정 탭 — 사업체 정보 · 영업시간 · 로고 · 파비콘 업로드, 서버 칸 오류를 그 칸에 표시
  - [x] 코드형 템플릿 — 사업체 정보 · 카카오 링크는 샘플 대신 실제 값만, 빈 칸은 블록째 숨김(미리보기는 샘플 그대로), 지도 길찾기 링크는 주소로 자동, 로고 교체
  - [x] 테마형 템플릿 — 상단 로고, 푸터 연락처 · 주소 · 영업시간 · 사업자 정보
  - [x] 브라우저 탭 파비콘, JSON-LD `telephone` · `email` · 주소(공통 설정 우선). 영업시간은 자유 입력이라 `openingHours` 형식과 맞지 않아 넣지 않음
  - [x] 덤: SNS 설정 '노출 위치'를 저장된 값이 오기 전에 바꾸면 늦게 온 값이 덮어써 클릭이 사라지던 문제 — 불러오는 동안 막음 (E2E 간헐 실패 원인)
- **테스트:** 백엔드 10 (빈 값 · 401 · 저장 / 정리 · 그대로 / 지우기 · 전화 형식 · 형식 · 글자 수 오류 · 다른 사업체 격리 · 공개 응답 2 · 로고 업로드) + 마이그레이션 옮기기 수동 확인 / admin 4 / client 7 / E2E 1 (관리자 공통 설정 → 홈페이지 푸터 · JSON-LD · 파비콘)
- **완료 조건:** 공통 설정에 입력한 정보가 테마형 · 코드형 홈페이지 푸터 · 로고 · 파비콘 · 구조화 데이터에 반영되고, 실제 홈페이지에 샘플 사업체 정보가 나오지 않음 ✅
- **남은 것:** 없음 (상단 메뉴 T-036-B · 모바일 설정 탭 T-037-D 완료)

---

### T-036-B: 공통 설정 — 상단 메뉴 이름 · 순서 · 표시 ★신규 ✅
- **담당:** 풀스택
- **참조:** `기획서 AD-02-A ([TAB: 공통 설정])` — 메뉴가 섹션 이름(테마형) · 템플릿 페이지 이름(코드형)으로 고정돼 바꿀 수 없던 문제 (예: 병원이 '사업영역' → '진료과목')
- **작업 내용:**
  - [x] `site_settings.menu_items` (마이그레이션 0031) — 순서대로 `[{key, label, visible}]`, key 는 테마형 섹션 id · 코드형 페이지 key
  - [x] `GET/PUT /api/v1/site-settings/menu` — 지금 템플릿의 기본 메뉴(테마형: 노출 중인 홈 섹션 / 코드형: 템플릿 페이지) + 저장값. 지금 템플릿에 없는 key · 중복 400, 이름 20자, 빈 이름 = 기본 이름
    - 다른 템플릿용 저장값은 남겨 템플릿을 되돌리면 다시 쓴다. 새로 생긴 섹션 · 페이지는 기본값으로 자동 포함
  - [x] 코드형 메뉴 기본값 `app/data/templates/TPL_DYNA.menu.json` — 클라이언트 매니페스트 gnb 페이지와 같은지 클라이언트 테스트가 비교
  - [x] 관리자 공통 설정 → 상단 메뉴 카드: 이름 · 보이기, 코드형은 위 / 아래 순서, 테마형은 섹션 순서를 따른다는 안내, [기본값으로]
  - [x] 홈페이지 — 테마형 상단 메뉴(PC · 휴대폰) · 코드형 헤더 메뉴에 반영 (템플릿 샘플 미리보기는 기본 메뉴)
- **테스트:** 백엔드 9 (메뉴 파일 · 테마 후보 · 이름 / 숨기기 / 공개 응답 · 새 섹션 기본값 · 검사 400 · 401 · 코드형 순서 · 템플릿 바꿔도 값 유지) / admin 4 / client 7 (applyMenu 4 · 테마 메뉴 · 코드형 헤더 · 매니페스트 동기화) / E2E 1
- **완료 조건:** 공통 설정에서 바꾼 메뉴 이름 · 보이기 · 순서(코드형)가 홈페이지 상단 메뉴에 반영 ✅

---

### T-037: 콘텐츠 편집기 구현 - 섹션 상세 편집 (AD-02-B)
- **담당:** 프론트엔드
- **참조:** `기획서 섹션 4 (AD-02-B)`
- **작업 내용:**
  - [x] 섹션 유형별 편집 폼 컴포넌트 (6종)
    - `HeroBannerForm.tsx` — 타이틀(40자), 서브카피(80자), 배경이미지, CTA 버튼
    - `IntroForm.tsx` — 소개 텍스트, 이미지
    - `ServicesForm.tsx` — 서비스 항목 리스트 (추가/삭제)
    - `GalleryForm.tsx` — 다중 이미지 업로드
    - `MapForm.tsx` — 주소 입력 (카카오 지도 API 연동)
    - `ContactForm.tsx` — 폼 필드 설정
  - [x] 글자 수 실시간 카운터 (초과 시 빨간색)
  - [x] ImageUpload 컴포넌트 연동
  - [x] [기본 설정] [모바일 설정] 탭 구조
  - [x] 변경 시 자동 저장 방지 + [변경사항 저장] 버튼
- **완료 조건:** 각 섹션 편집 후 저장 시 홈페이지에 즉시 반영

---

### T-037-A: 섹션 추가 · 삭제 + 요금제 섹션 수 한도 ★신규 ✅
- **담당:** 풀스택
- **참조:** `기획서 AD-02-A ([+ 섹션 추가] STANDARD 이상) · 3.2 (페이지 섹션 수) · 10 오픈 이슈 #6 (서버 강제 차단으로 결정)`
- **작업 내용:**
  - [x] `app/services/section_manage.py` — 섹션 추가 · 소프트 삭제 · 한도
    - FREE · BASIC: 5개 고정 → 추가 · 삭제 422 (처음 만들어진 섹션은 그대로) / STANDARD: 홈 섹션 10개 / PREMIUM: 무제한
    - 한도 초과 `422 PLAN_LIMIT_EXCEEDED` (서버 강제), 홈 페이지 섹션만 셈 (서브 페이지 제외)
    - 추가할 수 있는 종류는 테마형 홈페이지가 그릴 수 있는 6종, 시작 문구(샘플 표시)를 넣어 맨 아래에
    - 코드형 템플릿은 매니페스트의 정해진 구성으로 그려져 추가 · 삭제 불가 (숨기기만)
    - 삭제 시 남은 섹션 순서 다시 매기기 + 홈페이지 캐시 비우기
  - [x] API: `GET /api/v1/sections/limits` (개수 · 한도 · 추가 · 삭제 가능 여부 · 이유 · 종류 — 관리자 화면은 요금제를 직접 판단하지 않음), `POST /api/v1/sections`, `DELETE /api/v1/sections/{id}`
  - [x] 관리자 AD-02 — [섹션 추가] 창(종류 · 이름), 사용량 "3 / 10개", 잠금 이유 안내, 섹션별 삭제 버튼 + 확인 창(숨기기 안내)
  - [x] 버그 수정: 새 DB 에서 기본 기능(섹션 편집기 · SEO · 템플릿 등)이 시드되지 않음 — 마이그레이션 0024 가 회원 기능을 먼저 넣어 `seed_features` 가 '이미 있음' 으로 건너뜀 → key 기준으로 빠진 기능만 채움 (CI E2E 에서 콘텐츠 편집 메뉴가 꺼져 있어 발견)
  - [x] 통합 E2E 시나리오 5 가 템플릿을 되돌리지 못해(첫 적용은 이력 없음) 뒤 시나리오가 다른 템플릿에서 돌던 문제 — 테마형끼리 바꾸고 되돌림 확인
- **테스트:** 백엔드 20 (요금제별 한도 · 11번째 422 · 삭제로 자리 생김 · 코드형 템플릿 · 다른 사업체 404 · 401 · 소프트 삭제 · 순서 재정렬) / admin 6 (MSW 로 실제 훅) / E2E 1 (관리자에서 추가 → 홈페이지 표시 → 삭제 → 사라짐)
- **완료 조건:** STANDARD 사업체가 관리자 화면에서 섹션을 추가 · 삭제하면 홈페이지에 반영, 한도 초과는 서버가 차단 ✅

---

### T-037-B: 관리자 섹션 이미지 업로드 (끌어다 놓기) ★신규 ✅
- **담당:** 프론트엔드
- **참조:** `기획서 AD-02-B (배경 이미지 드래그 앤 드롭 · 이미지 업로드 처리 플로우)`
- **작업 내용:**
  - [x] `components/content/forms/ImageUploadField.tsx` — 끌어다 놓기 · 파일 선택으로 올리기 (기존 업로드 API · WebP 최적화), 진행 표시, "8.2MB → 340KB로 최적화되었습니다" 결과 안내, 현재 이미지 미리보기 · 삭제, 주소로 넣기(접힘)
    - JPG · PNG · WebP · GIF 만, 20MB 초과 거절, 5MB 초과 "자동으로 최적화됩니다" 안내, 저장 공간 한도 등 서버 오류 안내
    - 업로드한 주소는 폼 값으로 — 저장은 기존처럼 [변경사항 저장]
  - [x] 메인 배너 배경 이미지 · 소개 이미지에 적용 (이전엔 이미지 주소를 직접 붙여 넣어야만 바꿀 수 있었음)
  - [x] SEO 공유 이미지는 제외 — 업로드가 섹션 단위이고, 30일 미사용 이미지 정리가 SEO 설정 주소를 보지 않아 지워질 위험 → T-037-C 에서 처리
- **테스트:** admin 8 (선택 · 드롭 업로드 · 형식 · 크기 · 5MB 안내 · 서버 오류 · 삭제 · 주소 입력) / E2E 1 (관리자에서 배경 이미지 업로드 → 저장 → 홈페이지 배경 반영)
- **완료 조건:** 이미지 주소를 몰라도 관리자 화면에서 배경 · 소개 이미지를 올려 바꿀 수 있음 ✅

---

### T-037-C: SEO 공유 이미지 업로드 + 저장 공간 사용량 ★신규 ✅
- **담당:** 풀스택
- **참조:** `기획서 AD-05 (소셜 미리보기) · 3.2 (이미지 스토리지 1/5/20GB)`
- **작업 내용:**
  - [x] 이미지 업로드에 `seo` 용도 — 섹션 없이 올림 (`{tenant}/seo/{file}.webp`), 섹션 용도는 섹션 필수(400)
  - [x] 30일 미사용 이미지 정리가 `seo_settings.og_image_url` 도 사용 중으로 봄 (안 고치면 공유 이미지가 30일 뒤 지워짐)
  - [x] `GET /api/v1/billing/storage` — 사용 · 요금제 한도 bytes (업로드 한도 검사와 같은 계산)
  - [x] 관리자 SEO 소셜 미리보기 — 공유 이미지를 끌어다 놓기 · 파일 선택으로 (T-037-B 업로드 칸 재사용)
  - [x] 관리자 요금제 — 이미지 스토리지 "120.0MB · 한도 5.0GB 중 2% 사용" + 진행 막대, 90% 이상 "곧 가득 찹니다" (예전엔 '—' · '곧 제공')
- **테스트:** 백엔드 9 (SEO 업로드 · 섹션 필수 · 정리 작업이 공유 이미지 보존 · 사용량 · 요금제별 한도 · 다른 사업체 제외 · 401) / admin 3 / E2E 1 (관리자 SEO 화면 업로드 → 저장 → 홈페이지 og:image)
- **완료 조건:** SEO 공유 이미지를 파일로 올리고 30일 뒤에도 유지, 요금제 화면에 실제 저장 공간 사용량 표시 ✅

---

### T-037-D: 섹션 모바일 설정 — 휴대폰에서 숨기기 · 휴대폰용 배경 ★신규 ✅
- **담당:** 풀스택
- **참조:** `기획서 AD-02-B ([TAB: 모바일 설정])` — "곧 제공" 안내만 있던 탭
- **작업 내용:**
  - [x] 섹션 설정 `mobile_hidden`(true / false 로 정리, 다른 값 400) · `mobile_image_url`(주소 검사) — 마이그레이션 없음
  - [x] 관리자 섹션 편집 → 모바일 설정 탭: 휴대폰에서 숨기기 스위치, 배경 사진 섹션(메인 배너 · 서브 상단 · 배경 블록)은 휴대폰용 배경 업로드. 섹션 목록에 "📱 휴대폰 숨김"
  - [x] 홈페이지 — 767px 이하에서 숨김 (서버가 그린 화면에 CSS 로, 깜빡임 없음)
    - 테마형: 섹션 감싸개 `data-mobile-hidden`, 편집 모드에서는 보이고 "휴대폰에서 숨김" 배지, 휴대폰 메뉴에서 뺌
    - 코드형: 섹션을 감싸지 않는 템플릿이라 앞에 표식(`data-mobile-hide`) + 다음 요소 숨김. 표식은 편집 모드에서 빠짐, `.sub-nav + section` 여백 보정
  - [x] 휴대폰용 배경 — 테마형 메인 배너(CSS 변수), 코드형 서브 상단 · 배경 블록(`<picture>` 휴대폰 source). 없으면 PC 사진
  - 코드형 메인 슬라이더 슬라이드별 휴대폰 사진 — T-037-E 에서 완료
- **테스트:** 백엔드 4 (정리 · 잘못된 값 400 · 휴대폰 사진 주소 검사 · 공개 응답) / admin 4 / client 8 / E2E 1 (관리자 모바일 설정 → 휴대폰 화면 숨김 · 휴대폰 배경, PC 그대로)
- **완료 조건:** 모바일 설정이 테마형 · 코드형 휴대폰 화면에 반영되고 PC · 편집 모드는 그대로 ✅

---

### T-037-E: 관리자 목록 칸 편집기 — 슬라이드 · 카드 · 갤러리 등 ★신규 ✅
- **담당:** 풀스택
- **참조:** `기획서 AD-02-B` — 코드형 템플릿 목록 칸 18개(슬라이드 · 카드 · 사진 · 영상 · 연혁 등)가 관리자에서 한 줄 JSON 글자로만 보이던 문제
- **작업 내용:**
  - [x] 관리자 GenericForm — 목록 칸을 항목 카드로: 추가(첫 항목과 같은 칸) · 삭제 · 위 / 아래, 칸 종류별 입력(사진 업로드 · 링크 · 여러 줄 · 체크박스 · 한 줄), 글자 목록, 목록 안 목록은 JSON 글자로. 저장 형식은 그대로 JSON
    - 칸 이름 사전(`lib/fieldLabels.ts`) — 영문 칸 이름을 읽기 쉬운 이름으로. 게시판 샘플 글(BOARD · NOTICE_LATEST)은 제외
  - [x] 메인 슬라이더 슬라이드별 휴대폰용 사진(`mobile_image_url`) — 편집기에 항상 표시, 홈페이지는 `<picture>`(display: contents — grid 배치 그대로)
  - [x] 보안: 목록 안 `*_url` 값도 주소 검사 (관리자 저장 · 편집 모드 저장) — 전엔 카드 링크 등에 `javascript:` 를 넣을 수 있었다. 위반 시 400 + 몇 번째 항목인지
- **테스트:** 백엔드 9 (검사 통과 · 무시 · 위험 주소 4종 · 목록 안 목록 · API 400 · 정상 저장) / admin 6 / client 2 / E2E 1 (관리자 슬라이드 제목 · 순서 변경 → 홈페이지 슬라이더)
- **완료 조건:** 목록 칸을 JSON 을 몰라도 관리자에서 편집 · 저장하면 홈페이지에 반영, 목록 안 주소도 검사 ✅

### T-037-F: 템플릿 전환 직후 404 · 깨진 화면 없애기 ★신규 ✅
- **담당:** 프론트엔드
- **참조:** `기획서 11.11 (#26 미들웨어 rewrite)` — 템플릿을 바꾸면 미들웨어가 몇 초(CACHE_TTL_MS 3초) 동안 이전 템플릿을 기억해, 코드형 → 다른 템플릿은 404, 테마형 → 코드형은 코드형 섹션을 테마형으로 그린 깨진 화면이 잠깐 나왔다 (T-037-E E2E 에서 발견)
- **작업 내용:**
  - [x] 공통 전환 안내 화면(`templates/shared/TemplateSwitching.tsx`) — "홈페이지를 새로 단장하는 중이에요" + 1초 뒤 다시 불러오기. 같은 주소 5번까지(30초 지나면 다시 셈), 넘거나 저장소를 못 쓰면 새로고침 버튼만 (무한 반복 방지)
  - [x] 코드형 라우트(`templates/codeRoute.tsx`) — 테넌트는 있는데 다른 템플릿이면 404 대신 안내 화면 (없는 테넌트 · 페이지는 그대로 404). 테마형 홈(`app/[tenant_slug]/page.tsx`) — 사이트가 아는 코드형 템플릿이면 안내 화면
  - [x] 안내 화면은 검색엔진 색인 제외 (noindex)
  - [x] E2E — 전환 직후 바로 방문해도 200 + 스스로 새 템플릿이 뜨는지(`visitWhileSwitching`), 기존 반복 방문(poll) 우회 제거
- **테스트:** client 9 (코드형 · 테마형 양방향 안내 + noindex, 없는 테넌트 · 페이지 404 유지, 평소 화면 그대로, 1초 뒤 다시 불러오기, 5번 제한, 30초 초기화, 저장소 차단) / E2E 시나리오 13 · 21 갱신
- **완료 조건:** 템플릿 전환 직후 어느 순간에도 404 · 깨진 화면 없이 몇 초 안에 새 템플릿 ✅

---

### T-038: SNS 연동 설정 페이지 구현 (AD-03)
- **담당:** 프론트엔드
- **참조:** `기획서 섹션 4 (AD-03)`
- **작업 내용:**
  - [x] `apps/admin/src/pages/SnsPage.tsx`
  - [x] SNS 채널 목록 (인스타그램, 네이버 블로그, 카카오, 유튜브, 페이스북)
  - [x] URL 입력 + 연결 테스트 버튼 (API 호출 후 결과 표시)
  - [x] 활성화 토글 (URL 없으면 토글 비활성화)
  - [x] 노출 위치 체크박스 (푸터, 플로팅)
  - [x] 알림 채널 설정 (카카오/SMS/이메일 + 전화번호 인증)
  - [x] 이번 달 발송 현황 프로그레스 바
- **완료 조건:** SNS 설정 저장 후 고객 홈페이지 푸터에 아이콘 자동 노출

---

### T-038-A: SNS 노출 위치 설정 ★신규 ✅
- **담당:** 풀스택
- **참조:** `기획서 AD-03 (노출 위치 설정 — 푸터 아이콘 · 카카오톡 플로팅 · 위치)`
- **작업 내용:**
  - [x] 마이그레이션 0026 — `sns_channel_settings.show_in_footer` · `show_floating` (기본 켜짐) · `floating_position` (BOTTOM_RIGHT · BOTTOM_LEFT, 기본 우측 하단, CHECK) — 기본값이 이전 동작과 같아 기존 사업체 화면 그대로
  - [x] SNS 설정 조회 · 저장 API + 공개 사이트 응답에 포함, 위치는 정해진 두 값만
  - [x] 관리자 SNS 화면 — 잠긴 placeholder 를 실제 설정으로 (체크 · 위치 선택, 카카오톡 주소 없을 때 안내)
  - [x] 홈페이지(테마형) — 푸터 아이콘 숨김, 카카오톡 플로팅 숨김 · 좌측 하단 (편집 · 맨 위로 버튼은 오른쪽 그대로). 코드형 템플릿은 SNS 설정을 쓰지 않아 제외
  - [x] 버그 수정: 관리자 SNS 화면 저장이 BASIC · STANDARD 에서 늘 400 — 빈 칸도 "" 로 보내 6칸이 모두 채널로 세어짐 → 저장 후 '주소가 있는' 채널 수로 한도 확인, 빈 칸은 없음(None)으로 저장 (E2E 에서 발견)
- **테스트:** 백엔드 10 (기본값 · 저장 · 첫 저장 · 잘못된 위치 · 공개 API · 401 · 채널 수 한도 회귀 3) / admin 4 / client 6 / E2E 1 (관리자 화면에서 끄고 위치 변경 → 홈페이지 반영)
- **완료 조건:** 관리자에서 노출 위치를 바꾸면 홈페이지에 반영, 기존 사업체 화면은 그대로 ✅

---

### T-039: 문의 관리 페이지 구현 (AD-04)
- **담당:** 프론트엔드
- **참조:** `기획서 섹션 4 (AD-04)`
- **작업 내용:**
  - [x] `apps/admin/src/pages/InquiriesPage.tsx`
  - [x] 검색 필터 (날짜 피커, 유형, 상태)
  - [x] 데이터 테이블 (정렬, 페이지네이션)
  - [x] 상태 변경 드롭다운 (인라인)
  - [x] 상세보기 모달 (AD-04-M)
    - 문의자 정보 + 연락처 클립보드 복사
    - 문의 내용 전체 노출
    - 관리자 메모 Textarea
    - [삭제] [저장] 버튼
  - [x] 엑셀 내보내기 버튼
  - [x] 미처리 문의 수 빨간 뱃지 (AD-01 대시보드와 공유)
- **완료 조건:** 문의 목록 조회, 상태 변경, 메모 저장 전체 동작

---

### T-040: SEO 설정 마법사 구현 (AD-05)
- **담당:** 프론트엔드
- **참조:** `기획서 섹션 4 (AD-05)`
- **작업 내용:**
  - [x] `apps/admin/src/pages/SeoPage.tsx`
  - [x] 탭 구조: [기본 SEO] [소셜 미리보기] [사이트맵] [분석]
  - [x] 검색결과 실시간 미리보기 (Google 스니펫 스타일)
  - [x] 글자 수 실시간 카운터 (제목 60자, 설명 160자)
  - [x] 키워드 태그 입력 (엔터로 추가, × 버튼으로 삭제)
  - [x] OG 이미지 업로드
  - [x] BASIC 플랜: 일부 기능 잠금 + 업그레이드 안내
- **완료 조건:** SEO 설정 저장 후 공개 홈페이지 메타태그 반영 확인

---

### T-040-A: SEO 대표 키워드 저장 ★신규 ✅
- **담당:** 풀스택
- **참조:** `기획서 4 (AD-05 대표 키워드 최대 5개) · 5.7 · 6 (seo_settings.keywords) · 2 요금제 표 (키워드는 STANDARD 부터)` — 화면에 입력칸만 있고 저장 · 서버 칸이 없어 화면을 나가면 사라지던 결함
- **작업 내용:**
  - [x] `seo_settings.keywords` 텍스트 배열 (마이그레이션 0029, 기본 빈 배열)
  - [x] `PUT /api/v1/seo-settings` `keywords` — 공백 정리 · 빈 값 · 중복 제거, 최대 5개 · 1개 30자 (넘으면 400), 생략 = 그대로, [] = 모두 지움
    - BASIC 이 키워드를 바꾸면 422 `PLAN_LIMIT_EXCEEDED` — 요금제를 내려도 저장된 키워드는 지우지 않고 계속 쓴다 (바꾸는 것만 막음)
  - [x] `GET /api/v1/seo-settings/limits` — 키워드 허용 여부 · 개수 · 글자 수 (요금제 판단은 서버, `/sections/limits` 와 같은 방식)
  - [x] 공개 사이트 응답 `seo_settings.keywords` → 홈페이지 JSON-LD `keywords` (T-074 에서 비워 둔 배선 연결)
  - [x] AI 문구 추천 — 요청에 키워드가 없으면 저장된 대표 키워드로 (캐시 키에도 반영)
  - [x] 관리자 SEO 화면 — 저장된 키워드 불러오기 · 함께 저장, BASIC 은 잠금 · 요금제 보기 링크 · 제목 / 설명 활용 안내
- **테스트:** 백엔드 13 (정리 · 개수 · 글자 수 · 저장 / 유지 / 지움 · 첫 저장 · BASIC 422 · 요금제 내림 · 400 · limits · 401 · 공개 응답 · AI 추천 반영) / admin 2 / client 1 / E2E 1 (관리자 키워드 저장 → 다시 열어도 유지 → 홈페이지 JSON-LD)
- **완료 조건:** STANDARD 이상 사업체가 저장한 대표 키워드가 다시 열어도 남고 홈페이지 JSON-LD · AI 문구 추천에 쓰이며, BASIC 은 잠금 안내 ✅

---

### T-041: 요금제 페이지 구현
- **담당:** 프론트엔드
- **참조:** `기획서 섹션 3.2 (요금제 플랜)`
- **작업 내용:**
  - [x] `apps/admin/src/pages/BillingPage.tsx`
  - [x] 현재 플랜 표시 + 기능 사용 현황 (문의 수, 스토리지 용량, 알림 발송 수)
  - [x] 플랜 비교 테이블 (BASIC / STANDARD / PREMIUM)
  - [x] 업그레이드 버튼 (실제 결제는 추후 구현, 현재는 문의하기 연결)
- **완료 조건:** 현재 플랜 및 사용 현황 정상 표시

---

### T-042: 공통 에러 처리 UI
- **담당:** 프론트엔드
- **참조:** `CLAUDE.md 섹션 5 (에러 코드 표준)`
- **작업 내용:**
  - [x] axios 에러 인터셉터 완성 (API 에러 코드별 토스트 메시지)
  - [x] 전역 에러 바운더리 컴포넌트
  - [x] 404/403/500 에러 페이지
  - [x] 네트워크 오프라인 감지 + 안내 배너
  - [x] 폼 필드 에러 메시지 표시 (서버 검증 에러 → 해당 필드 하이라이트)
- **완료 조건:** API 에러 발생 시 적절한 UI 피드백 표시

---

### T-043: 관리자 반응형 최적화
- **담당:** 프론트엔드
- **참조:** `기획서 섹션 8.1 (성능 목표)`
- **작업 내용:**
  - [x] 모바일 (768px 미만): 사이드바 → 하단 탭바로 전환
  - [x] 태블릿 (1024px 미만): 사이드바 축소 (아이콘만)
  - [x] 데이터 테이블 모바일: 카드 레이아웃으로 전환
  - [x] Lighthouse 성능 점수 90점 이상 목표
    - T-043-A 결과: 10개 화면 중 9개 91~96점, **대시보드 88점** → T-043-B 에서 10개 모두 90 이상 (대시보드 91 · 나머지 96~97)
- **완료 조건:** 모바일에서 모든 관리자 기능 사용 가능

---

### T-043-A: 관리자 화면 성능 · 접근성 개선 (Lighthouse) ★신규 ✅
- **담당:** 프론트엔드 (+ 백엔드 소폭)
- **참조:** `기획서 8.1 (성능 목표)` — T-043 남은 항목
- **측정:** `apps/admin/scripts/lighthouse.mjs` (`pnpm lighthouse`) — 로그인 상태 · 모바일 · 3회 중앙값, 운영처럼 같은 출처 (`VITE_API_BASE_URL=/api` + `vite preview` 프록시)

  | 화면 | 성능 전 → 후 | 화면 밀림(CLS) 전 → 후 | 접근성 전 → 후 |
  |---|---|---|---|
  | 로그인 | 96 → 96 | 0 → 0 | 94 → 100 |
  | 대시보드 | 62 → 88 | 0.31 → 0 | 90 → 100 |
  | 콘텐츠 | 85 → 92 | 0 → 0 | 100 → 100 |
  | 문의 | 90 → 94 | 0 → 0 | 95 → 100 |
  | SEO | 73 → 92 | 0.28 → 0 | 93 → 100 |
  | 방문자 분석 | 84 → 93 | 0 → 0 | 100 → 100 |
  | 템플릿 | 78 → 93 | 0.21 → 0.02 | 97 → 100 |
  | 요금제 | 67 → 93 | 0.54 → 0 | 95 → 100 |
  | 월간 리포트 · SNS | 90 → 93~94 | 0.02 → 0.02 | 100 → 100 |
- **작업 내용:**
  - [x] 화면 밀림 — 늦게 오는 데이터로 높이가 바뀌는 곳은 다 온 뒤 한 번에 그림 (대시보드 · 요금제 · 템플릿), 불러오는 자리와 본문에 다른 key (재사용되면 '움직였다'로 셈), AI 추천 카드 같은 높이 자리, SEO 폼은 그리기 전에 값 채움, 대시보드 연결 상태 글자 폭 고정
  - [x] 페이지 코드 미리 받기 — `lib/lazyPage.ts` (React.lazy 대체: 로그인 확인과 동시에 지금 주소의 페이지 코드를 받아 대기 화면 · React 19 의 최대 300ms 지연 없이 그림)
  - [x] 차트(recharts) 코드를 차트 칸에서만 따로 받기 — 페이지 글자 · 숫자가 차트 코드를 기다리지 않음
  - [x] 저장된 사용자가 같은 사람이면 `/auth/me` 를 기다리지 않고 화면을 열고 뒤에서 갱신 (재방문 시 왕복 1회 줄임)
  - [x] 대시보드 샘플 안내 개수를 `/dashboard/stats` 의 `sample_count` 로 (섹션 전체 목록 53KB 를 받지 않음)
  - [x] **버그 수정: 실시간 알림(SSE)이 keepalive 를 쉬지 않고 보내던 문제** — 2초에 약 230KB (탭 하나당 하루 약 10GB · 서버 CPU 상시 사용) → 20초마다 1번. 대시보드는 첫 화면 뒤에 연결
  - [x] 접근성 — 글자 대비 4.5:1 이상 (회색 글자 · 버튼 · 배지), 제목 순서, ARIA role
- **테스트:** 백엔드 3 (샘플 개수 · 숨김 / 지운 섹션 제외 · SSE 가 기다리며 보냄) / admin 7 (lazyPage 4 · 저장된 사용자로 바로 열기 3) + 기존 테스트 갱신 / E2E 38 전체 통과
- **완료 조건:** 모든 화면 화면 밀림 0.1 미만 ✅ · 접근성 100 ✅ · 성능 90 이상 10개 중 9개 (대시보드 88)

### T-043-B: 관리자 첫 로딩 줄이기 — 대시보드 Lighthouse 90 이상 ★신규 ✅
- **담당:** 프론트엔드 (+ 백엔드 소폭)
- **참조:** `기획서 8.1 (성능 목표)` — T-043-A 에서 남은 대시보드 88점
- **측정:** `scripts/lighthouse.mjs` 같은 방식 (모바일 · 로그인 상태 · 운영처럼 같은 출처)

  | 화면 | 성능 전 → 후 | 첫 로딩 JS (gzip) |
  |---|---|---|
  | 대시보드 | 88 → 91 (5회 중앙값) | 약 215KB → 약 160KB |
  | 로그인 | 96 → 97 | |
  | 나머지 8개 | 91~94 → 96~97 | |
- **작업 내용:**
  - [x] **차트 전용 라이브러리가 공용 첫 로딩 묶음에 섞이던 문제** — lodash · decimal.js-light · react-smooth 등 약 290KB(압축 전)를 차트 묶음으로 (`vite.config.ts` CHART_ONLY_DEPS). 모든 화면 첫 로딩이 약 30KB(gzip) 줄었다
  - [x] 로그인 화면도 따로 받기 — 폼 라이브러리(react-hook-form · zod, 약 23KB gzip)가 로그인 외 화면 첫 로딩에서 빠짐 (로그인 주소면 시작과 동시에 미리 받음)
  - [x] `/auth/refresh` 응답에 내 정보(`user`) 포함 → 첫 방문에도 `/auth/me` 왕복 없음 (없는 응답이면 예전처럼 `/me`)
  - [x] 로그인 연장을 앱 JS 를 받는 동안 미리 시작 (`index.html` 에 넣는 작은 스크립트, 관리자 화면 주소에서만). 결과는 한 번만 쓰고, 401 이면 같은 쿠키로 다시 부르지 않음
  - [x] `initialize` 를 동시에 불러도 refresh 한 번 (개발 모드 StrictMode 에서 두 번 보내던 것)
  - [x] 첫 화면 · 로그인 확인 중에 "불러오는 중…" 글자 (회전 표시만으로는 아무것도 안 보인 것으로 측정)
- **테스트:** 백엔드 1 (refresh 응답의 user) / admin 7 (refresh 의 user 로 /me 생략 · 없으면 /me · 미리 받은 결과 사용 · 401 이면 다시 안 부름 · 연결 오류면 직접 · 동시 호출 한 번 · 로그인 확인 글자) / E2E 42 전체 통과
- **완료 조건:** 관리자 10개 화면 모두 성능 90 이상 ✅ · 접근성 100 ✅ · 화면 밀림 0.1 미만 ✅

---

### T-044: 관리자 접근성 (a11y) 기본 적용
- **담당:** 프론트엔드
- **작업 내용:**
  - [x] 모든 인터랙티브 요소 키보드 접근 가능
  - [x] 이미지 alt 텍스트
  - [x] 폼 레이블 연결
  - [x] 색상 대비율 WCAG AA 준수
- **완료 조건:** axe DevTools 심각 오류 0개

---

### T-045: 관리자 프론트엔드 Vitest 테스트
- **담당:** 프론트엔드
- **작업 내용:**
  - [x] `apps/admin/src/__tests__/` 디렉토리 생성
  - [x] 인증 스토어 단위 테스트
  - [x] 섹션 편집 폼 유효성 검사 테스트
  - [x] API 목킹 (msw) 설정
- **완료 조건:** `pnpm test` 전체 통과

---

### T-046: 관리자 빌드 최적화 ✅
- **담당:** 프론트엔드
- **작업 내용:**
  - [x] Code Splitting — 페이지별 lazy loading
  - [x] 번들 크기 분석 (`vite-bundle-visualizer`)
  - [x] 초기 번들 500KB 미만 목표 (초기 gzip ~176KB)
- **완료 조건:** `pnpm build` 성공, 번들 크기 목표 달성

---

## Phase 7: 고객 홈페이지 (apps/client)

> **목표:** 테넌트별 홈페이지 SSR 렌더링 완성
> **예상 소요:** 3일
> **선행 조건:** T-020 (Public API), T-037 (섹션 컴포넌트 참조)

---

### T-047: 고객 홈페이지 기본 구조 ✅
- **담당:** 프론트엔드
- **참조:** `기획서 섹션 2.1 (앱/client)`, `기획서 섹션 11 (템플릿)`
- **작업 내용:**
  - [x] `app/[tenant_slug]/page.tsx` — SSR로 Public API 데이터 fetch
  - [x] `app/[tenant_slug]/layout.tsx` — SEO 메타태그 동적 주입
    ```typescript
    export async function generateMetadata({ params }) {
      const seo = await fetchSeoSettings(params.tenant_slug)
      return { title: seo.page_title, description: seo.meta_description, ... }
    }
    ```
  - [x] 비활성 테넌트 접근 시 404 페이지
  - [x] 로딩 스켈레톤 (`loading.tsx`)
- **완료 조건:** `/{tenant_slug}` 접속 시 해당 테넌트 홈페이지 SSR 렌더링

---

### T-048: 섹션 컴포넌트 구현 (6종) ✅
- **담당:** 프론트엔드
- **참조:** `기획서 섹션 11.2 (템플릿 목록)`, `기획서 AD-02-B`
- **작업 내용:**
  - [x] `apps/client/components/sections/HeroBanner.tsx`
  - [x] `apps/client/components/sections/Intro.tsx`
  - [x] `apps/client/components/sections/Services.tsx`
  - [x] `apps/client/components/sections/Gallery.tsx` (이미지 갤러리)
  - [x] `apps/client/components/sections/ContactForm.tsx` (문의 폼 → Public API 제출)
  - [x] `apps/client/components/sections/Map.tsx` (카카오 지도 SDK)
  - [x] 각 컴포넌트 — `data-editable`, `data-field`, `data-section-id` 속성 부착
  - [x] `SectionRenderer.tsx` — section_type에 따라 동적 컴포넌트 렌더링
- **완료 조건:** 모든 섹션 타입 정상 렌더링, 모바일 반응형

---

### T-049: 공통 레이아웃 컴포넌트 (네비게이션, 푸터, 플로팅 버튼) ✅
- **담당:** 프론트엔드
- **참조:** `CLAUDE.md 섹션 7.3 (홈페이지 편집 모드 진입 흐름)`
- **작업 내용:**
  - [x] `apps/client/components/layout/Navbar.tsx`
    - 로고, 메뉴 항목 (섹션 앵커 링크 — JS scrollIntoView)
    - 스크롤 시 sticky 전환
    - 모바일 햄버거 메뉴
  - [x] `apps/client/components/layout/Footer.tsx`
    - SNS 채널 아이콘 (설정에 따라 동적 노출)
    - 사업자 정보 (tenant.name + © 연도)
  - [x] `apps/client/components/layout/FloatingButtons.tsx`
    - 카카오톡 채널 플로팅 버튼 (SNS 설정에서 활성화 시)
    - 맨 위로 버튼 (스크롤 200px↑)
    - **인증 상태에 따라 동적 버튼 노출** ← 핵심
      ```
      isLoggedIn = false → 🔐 [관리자 로그인] 버튼 노출
                              클릭 시 /{slug}/login 이동
      isLoggedIn = true  → ✏️ [편집 모드] 버튼 노출
                              클릭 시 toggleEditMode()
      isEditMode = true  → [편집 종료] 버튼으로 교체
      ```
    - `authStore.initialize()` 호출로 쿠키 기반 자동 로그인 확인
  - [x] `EditModeBanner.tsx` (편집 모드 진입 시 상단 배너)
- **완료 조건:**
  - 비로그인: 🔐 로그인 버튼 노출 → 로그인 성공 → ✏️ 편집 버튼으로 교체
  - admin에서 로그인 후 홈페이지 접속: ✏️ 편집 버튼 바로 노출 (재로그인 불필요)

---

### T-050: CSS 변수 기반 테마 시스템 구현 ✅
- **담당:** 프론트엔드
- **참조:** `기획서 섹션 11.3 (템플릿 데이터 구조)`, `CSSVariableSet`
- **작업 내용:**
  - [x] `apps/client/lib/theme.ts` — `buildCssVarBody` + 키 정규화 + 값 sanitize
  - [x] SSR 시 `<head>`에 CSS 변수 인라인 삽입 (FOUC 방지)
    ```typescript
    // layout.tsx에서 스타일 주입
    const cssVarBody = buildCssVarBody(site?.template?.css_variables)
    // <style dangerouslySetInnerHTML={`:root { ${cssVarBody} }`} />
    ```
  - [x] TailwindCSS 4.x arbitrary 값으로 var() 연동 (`bg-[var(--color-primary)]` 등)
  - [x] 섹션 6종 + 레이아웃 4종 전체를 CSS 변수 기반으로 리팩토링
  - [x] globals.css에 풀 디자인 토큰 fallback 정의 (색/폰트/모서리/그림자/간격)
- **완료 조건:** 템플릿 변경 시 CSS 변수만 교체되어 전체 디자인 변경

---

### T-051: 고객 문의 폼 + reCAPTCHA ✅
- **담당:** 프론트엔드
- **참조:** `기획서 섹션 5.5 (POST /inquiries)`
- **작업 내용:**
  - [x] `apps/client/components/sections/ContactForm.tsx`
    - 이름, 연락처, 이메일(선택), 문의 내용 필드
    - react-hook-form + zod 유효성 검사 (인라인 에러 노출)
    - reCAPTCHA v3 비표시 검증 (`lib/recaptcha.ts`)
    - 제출 성공/실패 피드백 (sonner toast)
    - 문의 유형 선택 (GENERAL / RESERVATION / SYMPTOM)
  - [x] 문의 유형별 폼 필드 커스터마이징 (병원: 증상 선택 등) → T-051-A 에서 완료
- **완료 조건:** 문의 제출 → 관리자 알림 수신 → 관리자 페이지 목록 노출

---

### T-051-A: 업종별 문의 폼 필드 ★신규 ✅
- **담당:** 백엔드/프론트엔드
- **참조:** `기획서 섹션 16.2 (업종별 기능 차이)`
- **작업 내용:**
  - [x] 마이그레이션 0025 — `inquiries.detail` JSONB (기본 `{}`, 기존 문의 호환)
  - [x] `app/services/inquiry_fields.py` — 업종별 칸 정의 한곳 관리 · 검증 · 관리자 표시 변환
    - 병원: 진료과 · 초진/재진 · 증상(복수 선택) / 문의 유형 일반 · 예약 · 증상
    - 펜션: 체크인 · 체크아웃 · 성인 · 아동 · 희망 객실 / 문의 유형 일반 · 예약
    - 스타트업 · 일반: 회사명 · 문의 분야 / 문의 유형 일반
    - 정의에 없는 칸(다른 업종 칸 포함)은 버리고, 선택지 밖 · 형식 오류는 400 `detail.<칸>`
  - [x] 공개 API `GET /api/public/inquiries/fields?tenant_slug=` — 폼이 그릴 문의 유형 · 칸 목록
  - [x] 관리자 문의 상세 응답 `detail_items` (칸 이름 · 선택지 이름) + 상세 창 "추가 정보" 영역
  - [x] `ContactForm` — 칸 목록대로 입력칸 · zod 검증 생성, 못 받으면 일반 문의 폼으로 동작
  - [x] 홈페이지 루트 레이아웃에 sonner `<Toaster />` 마운트 (없어서 문의 접수 · 편집 모드 토스트가 화면에 안 보이던 버그)
  - [x] 시드: test-tenant 홈 CONTACT 섹션 보장 → `e2e/inquiry.spec` 활성화 (+ 업종 칸 접수 시나리오)
- **테스트:** 백엔드 37 · 시드 1 · client 9 · admin 3 · E2E 2
- **완료 조건:** 업종별 칸이 보이는 폼으로 문의 제출 → 관리자 문의 상세에서 추가 정보 확인 ✅

---

### T-052: 홈페이지 성능 최적화 ✅
- **담당:** 프론트엔드
- **참조:** `기획서 섹션 8.1 (성능 목표 LCP ≤ 2초)`
- **작업 내용:**
  - [x] 이미지 `next/image` 컴포넌트 적용 (Intro/Gallery, fill + sizes + lazy)
  - [x] 섹션 dynamic 로드 + 스켈레톤 (Map은 `next/dynamic ssr:false`, MapLoader)
  - [x] 폰트 최적화 (`next/font/google` Noto Sans KR, weight 400/700, display: swap)
    - Pretendard는 next/font/google 미지원 → 운영 시 별도 패키지로 검토
  - [~] Critical CSS 인라인 (Next.js 15 App Router 자동 적용 + theme.ts SSR `<style>`)
  - [~] Lighthouse LCP 2초 이하, CLS 0.1 이하 목표 (코드 적용 완료, 측정은 운영 환경에서)
- **완료 조건:** Lighthouse 성능 점수 90점 이상

---

### T-053: 사이트맵 + 로봇 텍스트 ✅
- **담당:** 프론트엔드/백엔드
- **참조:** `기획서 섹션 5.7 (SEO)`
- **작업 내용:**
  - [x] `app/[tenant_slug]/sitemap.ts` — 테넌트별 동적 사이트맵 (멀티테넌트 격리)
  - [x] `app/robots.ts` — robots.txt 동적 생성
  - [x] 구조화 데이터 (JSON-LD) — LocalBusiness 스키마
    - template_type → schema.org 매핑 (HOSPITAL→MedicalBusiness, PENSION→LodgingBusiness, STARTUP→Organization, GENERAL→LocalBusiness)
    - MAP 섹션의 address 자동 추출 → PostalAddress
    - SNS url 모두 → sameAs
- **완료 조건:** `/{slug}/sitemap.xml`, `/robots.txt` 정상 응답

---

### T-054: 고객 홈페이지 통합 테스트 ✅
- **담당:** 프론트엔드
- **작업 내용:**
  - [x] Playwright E2E 테스트 설정 (config + webServer 자동 시작)
  - [x] homepage.spec — 홈페이지 진입, Navbar/Footer/FloatingButtons, 404 콘텐츠
  - [x] seo.spec — JSON-LD LocalBusiness, CSS 변수 SSR, sitemap.xml, robots.txt
  - [x] inquiry.spec — 시드 CONTACT 섹션 추가 후 활성화 (T-051-A)
- **완료 조건:** E2E 테스트 전체 통과 (8 passed / 1 skipped / 0 failed)

#### 부수 변경
- `app/[tenant_slug]/sitemap.ts` → `app/[tenant_slug]/sitemap.xml/route.ts` (Route Handler)
  Next.js 15에서 dynamic 라우트의 sitemap.ts는 params를 안정적으로 전달받지 못함 → Route Handler로 전환해 XML 직접 생성

---

### T-054-A: 홈페이지 로그인 컴포넌트 구현 ★신규 ✅
- **담당:** 프론트엔드
- **참조:** `CLAUDE.md 섹션 7.1, 7.3, 7.7`
- **작업 내용:**
  - [x] `apps/client/lib/authStore.ts` 완성 (CLAUDE.md 섹션 7.7 참조)
    - `initialize()` — 페이지 로드 시 `GET /api/v1/auth/me` 호출 (쿠키 자동 전송)
    - `login()`, `logout()`, `toggleEditMode()` 액션
  - [x] `apps/client/components/auth/LoginModal.tsx`
    - LoginForm 재사용 + 백드롭/ESC/스크롤 락
    - 로그인 성공 시 모달 자동 닫기
    - 로그인 실패 시 에러 분기 (네트워크/401/429/기타)
    - [관리자 페이지로 이동 →] 링크 (`NEXT_PUBLIC_ADMIN_URL`)
  - [x] `apps/client/components/auth/LoginForm.tsx` (공통)
  - [x] `app/[tenant_slug]/login/page.tsx` (구 placeholder 교체)
    - 풀페이지 레이아웃 (var 토큰 적용)
    - 이미 로그인 시 자동 홈 리다이렉트
    - 성공 시 `/{tenant_slug}` 리다이렉트
  - [x] `app/[tenant_slug]/layout.tsx`에서 `AuthInitializer` 마운트
    - 페이지 로드 시 자동으로 쿠키 확인 → 로그인 상태 복원
  - [x] `FloatingButtons` 모달 토글 전환 (navigate 제거)
- **완료 조건:**
  - 홈페이지에서 직접 로그인 가능 (모달 또는 풀페이지)
  - admin에서 로그인 후 홈페이지 접속 시 재로그인 없이 편집 버튼 노출 (쿠키 공유)
  - 로그아웃 시 양쪽(admin, client) 모두 로그인 상태 해제

---

### T-054-B: 관리자↔홈페이지 연결 UX 구현 ★신규 ✅
- **담당:** 프론트엔드
- **참조:** `CLAUDE.md 섹션 7.4`
- **작업 내용:**
  - [x] `apps/admin` 헤더에 [내 홈페이지 열기 ↗] 버튼
    - 클릭 시 `{VITE_CLIENT_BASE_URL}/{tenant_slug}` 새 탭 오픈
    - 이미 로그인된 쿠키 공유 → 홈페이지에서 ✏️ 편집 버튼 바로 노출
    - tenantSlug 없을 때 미노출
  - [x] `apps/client` EditModeBanner에 [관리자 페이지 →] 링크
    - 클릭 시 `{NEXT_PUBLIC_ADMIN_URL}/admin/dashboard` 새 탭 오픈
  - [x] `apps/client` 편집 모드 종료 시 확인 다이얼로그
    - "저장되지 않은 변경사항이 있습니다. 어떻게 할까요?"
    - [저장 후 종료] [그냥 종료] [취소]
    - isDirty=false면 다이얼로그 생략 후 즉시 종료
    - 저장 실패 시 토스트 + 다이얼로그 유지
- **완료 조건:**
  - 관리자 페이지 ↔ 홈페이지 인라인 편집 간 자연스러운 이동
  - 어느 쪽에서 수정해도 홈페이지에 즉시 반영 확인

---

## Phase 8: 템플릿 선택 시스템

> **목표:** 템플릿 선택 + 커스터마이징 + 롤백 완성
> **예상 소요:** 2일
> **선행 조건:** T-050 완료

---

### T-055: 템플릿 서비스 + API 구현 ✅
- **담당:** 백엔드
- **참조:** `기획서 섹션 11.5 (템플릿 API)`
- **작업 내용:**
  - [x] `app/services/template.py`
    - `get_available_templates(plan_type, industry)` — 플랜·업종 필터링
    - `apply_template(db, tenant_id, template_id)` — 스냅샷 저장 + 템플릿 적용
    - `rollback_template(db, tenant_id)` — 이전 상태 복구
    - `customize_template(db, tenant_id, css_overrides)` — CSS 변수 개별 수정
  - [x] `app/api/v1/endpoints/templates.py`
    - `GET /api/v1/templates` — 목록 조회
    - `POST /api/v1/templates/apply` — 템플릿 적용
    - `POST /api/v1/templates/rollback` — 롤백
    - `PATCH /api/v1/templates/customize` — CSS 커스터마이징
    - `GET /api/public/preview/{tenant_slug}?tpl={template_id}` — 미리보기
  - [x] 템플릿 변경 이력 7일 보관 후 자동 삭제 (Celery)
- **완료 조건:** 템플릿 변경 후 홈페이지 디자인 즉시 반영, 콘텐츠 유지 확인

---

### T-055-A: 템플릿을 바꾸거나 새로 가입해도 홈페이지가 비지 않게 ★신규 ✅
- **담당:** 풀스택
- **작업 내용:**
  - [x] 버그: 코드형(다이나)용 내용으로 테마형 템플릿(일반 기본 등)을 적용하면 홈이 거의 빔 — 칸 이름이 달라 소개 · 서비스는 빈칸, 배너 · 문의는 없음
  - [x] `app/services/theme_content.py` — 테마형 적용(내용 유지) 시 템플릿 기본 섹션 중 그릴 수 있고 홈에 보일 섹션이 없는 종류만 시작 문구(샘플 표시)로 채움. 같은 종류의 빈 섹션이 있으면 새로 만들지 않고 채움, 팀 · FAQ 처럼 아직 그릴 수 없는 종류는 건너뜀
  - [x] 되돌리기와 맞춤 — 내용 유지 적용(테마형 · 코드형 모두)으로 추가한 섹션을 이력에 남겨 [되돌리기] 때 함께 정리 (예전엔 남았음)
  - [x] 홈페이지(테마형) — 값은 있는데 테마형이 읽을 칸이 하나도 없는 다른 템플릿용 섹션은 본문 · 메뉴에서 숨김 (빈 새 섹션은 편집할 수 있게 남김)
  - [x] 새 사업체(시작 템플릿 없이 생성)의 기본 4개 섹션에 시작 문구 — 예전엔 글이 없어 빈 홈페이지
  - [x] 관리자 템플릿 적용 안내 "섹션 N개를 샘플 문구로 채웠어요"
  - [x] 쓰이지 않던 업종별 기본 섹션 코드(예약 안내 · 포트폴리오 · 팀) 삭제
- **테스트:** 백엔드 4 + 기존 2 수정 (코드형 내용 → 테마형 채움 · 이미 있으면 안 채움 · 빈 섹션 채움 · 되돌리기 정리 · 새 사업체 시작 문구) / client 2 / admin 3 / E2E 1 (코드형 샘플 교체 → 테마형 적용 → 홈에 배너 · 메뉴 정상 → 두 번 되돌리면 처음 상태)
- **완료 조건:** 어떤 템플릿으로 바꾸거나 새로 가입해도 홈에 볼 내용이 나오고, 되돌리면 원래 상태 ✅

---

### T-056: 기본 템플릿 6종 CSS 변수 정의 + 시드 데이터 ✅
- **담당:** 프론트엔드 + 백엔드
- **참조:** `기획서 섹션 11.2 (템플릿 목록)`
- **작업 내용:**
  - [x] 6종 템플릿 CSS 변수 세트 정의 (`apps/client/lib/templates/`)
    - `modern-minimal.ts` — 다크 계열, 풀스크린 히어로
    - `warm-trust.ts` — 웜톤, 분할 레이아웃
    - `nature-fresh.ts` — 그린, 매거진형
    - `professional.ts` — 네이비·골드, 사이드바
    - `vibrant-youth.ts` — 원색, 비대칭 그리드
    - `clean-shop.ts` — 화이트, 상품 중심
  - [x] `scripts/seed.py`에 6종 템플릿 시드 데이터 추가
  - [x] 각 템플릿 썸네일 이미지 생성 (SVG 플레이스홀더 — 실디자인 추후)
- **완료 조건:** 템플릿 선택기에서 6종 썸네일 노출, 각 템플릿 미리보기 가능

---

### T-057: 템플릿 미리보기 시스템 ✅
- **담당:** 프론트엔드
- **참조:** `기획서 섹션 11.5 (미리보기 동작)`
- **작업 내용:**
  - [x] `app/[tenant_slug]/preview/page.tsx` — 미리보기 전용 페이지
    - `?tpl={template_id}` 쿼리 파라미터로 CSS 변수 오버라이드
    - 편집 UI 없이 순수 미리보기만 렌더링
    - 상단에 "미리보기 모드" 배너 표시
  - [x] 미리보기 URL을 관리자 페이지에서 새 탭으로 열기 (buildTemplatePreviewUrl/openTemplatePreview)
- **완료 조건:** 템플릿 선택기에서 "전체 미리보기" 클릭 시 실제 콘텐츠로 렌더링

---

### T-057-A: 테마형 미리보기 · 홈 — 메뉴 깨짐 · 하위 페이지 섹션 섞임 수정 ★신규 ✅
- **담당:** 프론트엔드
- **작업 내용:**
  - [x] 버그: 코드형 템플릿(다이나)용 내용을 가진 사업체로 테마형 템플릿(펜션 감성 등)을 미리보면 상단 메뉴에 하위 페이지 · 그릴 수 없는 섹션까지 30개가 몰려 글자가 세로로 쌓이고, 하위 페이지 섹션(오시는 길 지도 등)이 홈에 섞임 — 적용해도 같음
  - [x] `lib/themeSections.ts` — 테마형 홈 · 미리보기는 홈 페이지 · 노출 · 그릴 수 있는 섹션만 본문과 메뉴에
  - [x] 메뉴 글자 줄바꿈 금지 + 넘치면 가로 스크롤 (어떤 경우에도 세로로 쌓이지 않게)
  - [x] 미리보기 안내 "지금 내용 중 N개 섹션은 이 템플릿에서 보이지 않습니다 (내용은 지워지지 않음)"
- **테스트:** client 5 (섹션 고르기 · 숨는 섹션 수 · 메뉴 · 안내) / E2E 1 (코드형 내용으로 테마형 미리보기 → 메뉴 = 그려진 섹션, 안내 표시 → 되돌리기)
- **완료 조건:** 내용이 어떤 템플릿용이든 테마형 화면 상단 메뉴가 깨지지 않고, 안 보이는 섹션은 미리보기에서 안내 ✅

---

### T-058: 템플릿 선택기 UI 구현 (AD-06) ✅
- **담당:** 프론트엔드
- **참조:** `기획서 섹션 11.6 (AD-06 화면 설계)`
- **작업 내용:**
  - [x] `apps/admin/src/pages/TemplatesPage.tsx`
  - [x] 템플릿 카드 그리드 (썸네일, 이름, 추천 업종 태그)
  - [x] 업종 필터 탭
  - [x] 현재 적용 중 뱃지
  - [x] PREMIUM 전용 잠금 표시
  - [x] "이 템플릿 적용하기" → 확인 다이얼로그 (콘텐츠 유지 안내)
  - [x] CSS 커스터마이징 패널 (색상 피커, 폰트 선택 — 기본 입력, T-059에서 고도화)
  - [x] 롤백 버튼 + 만료일(7일) 표시
- **완료 조건:** 템플릿 선택 → 적용 → 롤백 전체 플로우 동작

---

### T-059: 색상 피커 + 폰트 선택 UI ✅
- **담당:** 프론트엔드
- **참조:** `기획서 섹션 11.6 (커스터마이징 패널)`
- **작업 내용:**
  - [x] `packages/ui/src/ColorPicker.tsx` — 16진수 입력 + 색상 팔레트 프리셋
  - [x] `packages/ui/src/FontSelector.tsx` — 한국어 웹폰트 목록 (Noto Sans KR, Pretendard, Nanum Gothic 등)
  - [x] 커스터마이징 변경 시 실시간 미리보기 (CSS 변수 즉시 적용)
  - [x] "기본값으로 초기화" 버튼
- **완료 조건:** 색상/폰트 변경 시 오른쪽 미리보기에 즉시 반영

---

### T-060: 템플릿 시스템 통합 테스트 ✅
- **담당:** 전체
- **작업 내용:**
  - [x] 템플릿 A 적용 → B 적용 → 롤백 → A로 복귀 시나리오 테스트
  - [x] 콘텐츠 보존 검증 (템플릿 변경 전후 텍스트/이미지 동일)
  - [x] 플랜 제한 테스트 (BASIC 플랜에서 PREMIUM 템플릿 접근 차단)
- **완료 조건:** 전체 시나리오 테스트 통과

---

## Phase 9: 인라인 편집 모드

> **목표:** 고객이 홈페이지 위에서 직접 편집하는 Live Edit Mode 완성
> **예상 소요:** 3일
> **선행 조건:** T-048, T-055 완료

---

### T-061: 편집 모드 Zustand 스토어 구현 ✅
- **담당:** 프론트엔드
- **참조:** `기획서 섹션 12.3 (editStore.ts)`
- **작업 내용:**
  - [x] `apps/client/lib/editStore.ts` 완성 (isEditMode + pendingChanges + SaveResult)
    - `isEditMode`, `toggleEditMode`, `enterEditMode`, `exitEditMode` 추가
    - `pendingChanges` Record (JSON 직렬화 가능)
    - `saveAll()`이 SaveResult 반환 + 백엔드 BatchSaveRequest 형식과 정합
    - 부분 실패 시 pendingChanges 보존
  - [x] 편집 모드 진입 조건 체크 (authStore.isLoggedIn 검증, 비로그인 시 no-op)
  - [x] 로컬 스토리지 임시 저장 (zustand persist 미들웨어)
  - [x] UX 결정: 복구 여부 묻기 (옵션 B) — `RestoreDraftDialog` 컴포넌트
  - [x] 부수 변경: authStore에서 isEditMode 제거, consumers(FloatingButtons/EditModeBanner) 마이그레이션
  - [x] vitest 인프라 도입 + 10개 단위 테스트 통과
  - [x] 기존 saveAll 페이로드 버그 수정 (`sections` → `changes`)
- **완료 조건:** 스토어 단위 테스트 통과 (10/10)

---

### T-062: 편집 모드 진입 + 툴바 구현 ✅
- **담당:** 프론트엔드
- **참조:** `기획서 섹션 12.2 (AD-07 화면 설계)`
- **작업 내용:**
  - [x] FloatingEditButton 역할 — 기존 `FloatingButtons`의 진입 버튼이 담당 (인증 상태 기반 동적 노출, 편집 모드 진입 시 숨김)
  - [x] `apps/client/components/edit/EditToolbar.tsx` — 편집 모드 상단 고정 바
    - 좌: [편집 모드] [템플릿 변경 ↗] [관리자 페이지 ↗]
    - 우: [저장 💾 (N)] [편집 종료]
    - 저장 버튼: 변경사항 수 뱃지 표시, N=0이면 disabled
    - 저장 결과: 성공/부분 실패 sonner 토스트
    - 편집 종료: isDirty 시 ExitConfirmDialog
  - [x] 편집 모드 ON/OFF 시 body에 `edit-mode` 클래스 토글
  - [x] 페이지 이탈 방지 (`beforeunload` 이벤트, isDirty 시만)
  - [x] EditModeBanner 삭제 → EditToolbar로 통합
  - [x] 단위 테스트 5개 (useEvent 기반)
- **완료 조건:** 편집 모드 진입 시 툴바 노출, 이탈 시 경고창 표시 (15 tests passed)

---

### T-063: EditableText 컴포넌트 구현 ✅
- **담당:** 프론트엔드
- **참조:** `기획서 섹션 12.2, 12.4`
- **작업 내용:**
  - [x] `apps/client/components/edit/EditableText.tsx`
    - 편집 모드 + 클릭 시 `contenteditable` 활성화
    - 글자 수 카운터 (maxLength prop, 우상단 작은 뱃지)
    - maxLength 초과 시 빨간 outline + commit 시 truncate
    - 외부 클릭(blur) 시 편집 종료 + `editStore.updateField` 호출
    - hover 시 파란 점선 outline (`body.edit-mode [data-editable="text"]:hover`)
    - multiline=false: Enter 키로 commit, Escape로 취소
    - paste 시 plain text만 추출
  - [x] 섹션 6종 텍스트 필드 EditableText 적용
    - HeroBanner (main_title/sub_copy/cta_text), Intro, Services, Gallery,
      ContactForm (section_title/description), Map (address/address_detail)
  - [x] 단위 테스트 8개 (state-based assertions)
  - [~] **미니 툴바 [굵게/기울임/색상/글자크기]** — plain text 저장 한계로 별도 페이즈 분리
    (백엔드 `field_value`가 VARCHAR/TEXT, rich text 도입 시 백엔드 + 모든 섹션 렌더 흐름 재설계 필요)
- **완료 조건:** 텍스트 클릭 → 인라인 편집 → 외부 클릭 시 변경사항 임시 저장 (23 tests passed)

---

### T-064: EditableImage 컴포넌트 구현 ✅
- **담당:** 프론트엔드
- **참조:** `기획서 섹션 12.4`
- **작업 내용:**
  - [x] `apps/client/components/edit/EditableImage.tsx`
    - 편집모드 + 클릭 시 ImageUploadModal 오픈, hover 시 어두운 오버레이
    - data-editable="image" + 키보드 접근(Enter/Space)
    - 업로드 완료 시 즉시 미리보기 교체 (pendingChanges 반영, optimistic update)
    - 최적화 결과 토스트 (`원본KB → 최적화KB, WebP`)
  - [x] `apps/client/components/edit/ImageUploadModal.tsx`
    - 드래그-드롭 + 파일 선택 + 미리보기 + 진행률 바
    - 백드롭/ESC/스크롤 락/ARIA
    - 클라이언트 검증 (20MB / image MIME)
  - [x] `apps/client/components/edit/HeroBgImageEditor.tsx` — Hero bg(CSS background) 전용 우상단 버튼
  - [x] `apps/client/lib/uploadImage.ts` — multipart POST + onProgress
  - [x] Intro/HeroBanner 마이그레이션 + globals.css `data-editable="image"` hover
  - [x] 갤러리 섹션 다중 이미지 업로드 → T-064-A 에서 완료
- **완료 조건:** 이미지 클릭 → 업로드 모달 → 업로드 완료 시 즉시 화면 교체 (4 tests passed)

---

### T-064-A: 갤러리 다중 이미지 편집 ★신규 ✅
- **담당:** 프론트엔드/백엔드
- **참조:** `기획서 섹션 12.4`
- **작업 내용:**
  - [x] `components/edit/EditableGallery.tsx` — 편집 모드에서 여러 장 업로드 · 삭제 · 앞/뒤 이동 · 캡션, 저장 전까지 pendingChanges (방문자 화면은 서버 렌더링 그대로)
  - [x] 관리자 `GalleryForm` — 여러 장 업로드 · 드래그(@dnd-kit) + 위/아래 버튼 순서 · 주소 직접 입력 유지
  - [x] `app/services/gallery_settings.py` — gallery_items 검사 · 정리 (최대 30장, 캡션 100자, http(s) · 사이트 경로만), 편집 모드 저장 · 관리자 저장 공통, value_type JSON
    - 편집 모드 저장의 1000자 한도에 걸려 사진 8장 정도부터 저장이 조용히 실패하던 문제 해소
  - [x] 이미지 30일 정리 작업이 갤러리 목록(JSON) 안의 주소도 사용 중으로 보도록 수정 (갤러리 사진이 30일 뒤 지워질 수 있던 버그)
  - [x] 실제 브라우저 검증 중 발견 · 수정한 기존 버그
    - 업로드가 JSON 으로 나가 400 (axios 기본 헤더가 FormData 를 JSON 으로 변환) → multipart 지정 (홈페이지 · 관리자)
    - 홈페이지 로그인이 access token 을 버려 편집 모드 저장 · 업로드 · AI · 섹션 컨트롤이 모두 401, 새로고침 시 로그아웃 → 토큰 보관 + Bearer 첨부 + 401 시 쿠키 갱신 1회 재시도 (갱신은 한 번에 하나)
    - 편집 초안 복구 창이 편집할 때마다 다시 뜨고, 로그인 확인 전에 초안을 지울 수 있던 문제 → 로드 후 한 번만
- **테스트:** 백엔드 갤러리 21 · 정리 작업 1 / client 갤러리 10 · 인증 8 · 초안 4 · 업로드 1 / admin 폼 6 · 업로드 1 / 실제 브라우저(관리자 업로드 3장 · 순서 · 저장, 홈페이지 편집 모드 추가 · 삭제 · 캡션 · 저장)
- **완료 조건:** 편집 모드에서 여러 장 업로드 → 순서 변경 → 저장 → 방문자 화면 반영, 관리자 폼에서도 동일 ✅

---

### T-065: 섹션 컨트롤 바 구현 ✅
- **담당:** 프론트엔드
- **참조:** `기획서 섹션 12.2 (섹션 컨트롤 바)`
- **작업 내용:**
  - [x] `apps/client/components/edit/SectionControls.tsx`
    - 섹션 hover 시 상단에 컨트롤 바 노출
    - [≡ 섹션명] [↑ 위로] [↓ 아래로] [👁 숨기기] [⚙ 상세 설정]
    - 순서 변경 시 PATCH `/api/v1/sections/order` 호출 (낙관적 업데이트)
    - 숨기기 시 PATCH `/api/v1/sections/{id}/toggle` 호출
  - [x] 첫 번째 섹션 [↑ 위로] 비활성화, 마지막 섹션 [↓ 아래로] 비활성화
- **완료 조건:** 섹션 이동/숨기기 동작, 새로고침 후 유지

---

### T-065-A: 인라인 편집 서식 미니 툴바 ★신규 ✅
- **담당:** 전체
- **참조:** `기획서 섹션 12.2 (미니 툴바: [굵게] [기울임] [색상] [글자크기] [링크])`
- **작업 내용:**
  - [x] `app/services/rich_text.py` — 서식 글(value_type `RICH_TEXT`) 허용 목록 정리 (nh3): b · i · br · a · 테마 클래스 span 만, 링크는 http(s) · tel · mailto · 사이트 경로 + 새 창 · noopener
    - 편집 모드 저장(`format: "rich"`) · 관리자 저장(value_type RICH_TEXT) 공통, 글자 수 한도는 태그를 뺀 글자 수
    - 연락처 · 버튼 · 주소(URL) · 이미지 · 목록 칸은 서식 거절, 서식을 모두 지우면 다시 일반 글자로
    - AI 채팅에 넘기는 사이트 정보는 글자만
  - [x] 홈페이지 `components/edit/FormatToolbar.tsx` — 굵게 · 기울임 · 색(주 색상 · 강조 · 흐리게 · 기본) · 크기(작게 · 크게 · 보통) · 링크 · 서식 지우기
    - 색 · 크기는 인라인 style 대신 테마 클래스(`rt-c-*` · `rt-s-*`) — 템플릿을 바꿔도 어울리는 색
    - 굵게 · 기울임은 직접 `<b>` · `<i>` (브라우저 execCommand 는 원래 굵은 제목에서 굵게를 해제해 저장되지 않던 문제 — 실제 브라우저 E2E 로 발견)
  - [x] `lib/richText.ts` — 표시 직전 재검사(서버 · 브라우저 공통), 편집 내용 → 저장 값 직렬화(서식 없으면 일반 글자), 태그 뺀 글자 수로 자르기
  - [x] `EditableText` 서식 지원 + 기본 섹션 7칸 · 코드형 템플릿(`TemplateText`) 글 전체에 툴바, 기존 일반 글자(꺾쇠 포함)는 글자 그대로
  - [x] 관리자 폼 (A안) — 서식 글은 글자만 보여 주고 "여기서 고치면 서식이 지워집니다" 안내, 고치지 않으면 서식 HTML 그대로 저장
- **테스트:** 백엔드 42 (XSS 15종 포함) / client 서식 38 · 툴바 12 · 저장 1 / admin 8 / E2E 2 (툴바로 굵게 · 색 → 저장 → 방문자 화면, 스크립트 주입 차단)
- **완료 조건:** 편집 모드에서 서식을 넣어 저장하면 방문자 화면에 보이고, 위험한 입력은 저장 · 표시 단계에서 제거 ✅

---

### T-065-B: 편집 모드 버튼 링크 팝업 + 미리보기 ★신규 ✅
- **담당:** 전체
- **참조:** `기획서 섹션 12.2 (상단 툴바 [미리보기]) · 12.4 (버튼: 문구 + URL 입력 팝업)`
- **작업 내용:**
  - [x] `app/services/link_settings.py` — 주소 칸(`*_url`) 검사: http(s) · tel · mailto · 사이트 안 경로 · `#` 만, 공백 · 꺾쇠 · 따옴표 거절 (편집 저장 · 관리자 저장 공통) — `javascript:` 버튼 링크 차단
  - [x] `components/edit/EditableButton.tsx` — 편집 모드에서 버튼을 누르면 문구(20자) + 링크 팝업, 적용하면 일괄 저장 대기 · 바꾼 칸만 · Esc · 밖 클릭 취소
  - [x] 상단 툴바 [미리보기] — 편집 표시 · 컨트롤을 숨기고 저장 전 내용(글 · 서식 · 버튼 · 사진 · 갤러리)을 방문자 화면처럼, [미리보기 끝내기] · Esc 로 이어서 편집
    - `editStore.isPreview` · `selectEditingUi`, 갤러리 방문자 화면을 `GalleryGrid` 로 분리해 미리보기와 공용
    - `EditableText` 가 편집 모드에서 저장 전 고친 값을 보여 줌 (이전에는 서버 값만)
  - [x] 버그 수정: 서식 있는 제목을 편집하면 한 글자 칠 때마다 입력이 지워짐 (React 19 가 `dangerouslySetInnerHTML` 새 객체마다 innerHTML 을 다시 씀 → 메모) — 실제 브라우저 E2E 로 발견
  - [x] E2E 대상 테넌트를 `E2E_TENANT` 로 바꿀 수 있게 (로컬 개발 DB 의 test-tenant 템플릿이 바뀐 경우)
- **테스트:** 백엔드 주소 검사 26 / client 미리보기 · 버튼 19 · 서식 입력 회귀 1 / E2E 2 (버튼 문구 · 링크 → 저장 → 방문자 화면, 미리보기 켜기 · 끄기)
- **완료 조건:** 편집 모드에서 버튼 문구 · 링크를 고쳐 저장하면 반영, 미리보기에서 편집 표시 없이 고친 내용 확인, 위험한 링크는 저장 안 됨 ✅

---

### T-066: 일괄 저장 + 성공/실패 처리 ✅
- **담당:** 프론트엔드
- **참조:** `기획서 섹션 12.3 (저장 플로우)`
- **작업 내용:**
  - [x] EditToolbar의 [저장하기] 클릭 → `POST /api/v1/edit/batch-save` 호출
  - [x] 저장 중 로딩 스피너
  - [x] 성공 시: "저장되었습니다 ✅" 토스트 + isDirty 초기화
  - [x] 실패 시: "저장 실패, 다시 시도해주세요" 토스트 + pendingChanges 유지
  - [x] 부분 실패 처리 (saved_count / failed_count 표시)
- **완료 조건:** 다수 변경사항 일괄 저장 후 홈페이지 즉시 반영

---

### T-067: 인라인 편집 모드 통합 테스트 ✅
- **담당:** 전체
- **작업 내용:**
  - [x] Playwright E2E: 편집 모드 진입 → 텍스트 변경 → 이미지 업로드 → 저장 플로우
        (`e2e/editmode.spec.ts` — 섹션 SSR/시드 의존으로 `test.skip` 가드, inquiry.spec.ts와 동일 관례)
  - [x] 이탈 방지 경고 테스트
  - [x] 저장 실패 시 롤백 테스트
  - [x] 컴포넌트+스토어 통합 테스트 (`__tests__/editModeIntegration.test.tsx`, 6 케이스 결정론적 검증)
- **완료 조건:** E2E 테스트 전체 통과
  - 주: 시드 백엔드 부재로 E2E 실행 불가(inquiry와 동일). 통합 테스트로 전체 플로우 검증 완료.
  - → T-066-A 에서 실제 백엔드로 활성화

---

### T-066-A: 편집 모드 E2E 실서버 활성화 ★신규 ✅
- **담당:** 전체
- **배경:** 기존 editmode.spec 은 꺼져 있었고 로그인 · 저장을 흉내(모킹)해, 실제 서버에서 편집 API 가 전부 401 이던 버그(T-064-A 에서 발견)를 못 잡았다
- **작업 내용:**
  - [x] `e2e/editmode.spec.ts` — 실제 로그인 · 저장 · 업로드 (저장 실패만 흉내), 끝나면 바꾼 값을 API 로 되돌림
    - 새로고침 후 로그인 유지 / 제목 수정 → 저장 → 방문자 화면 반영 · 편집 중 초안 창 없음 / 갤러리 업로드 → 방문자 화면 / 이탈 확인 창 / 저장 실패 안내 + 변경 유지
    - 로그인 분당 10회 · 문의 분당 3회 제한에 걸리지 않게 페이지 하나로 1회 로그인, 문의 E2E 는 실행당 1회 접수
  - [x] 시드: test-tenant 에 HERO_BANNER · GALLERY · CONTACT 섹션 보장 (`seed_test_sections`)
  - [x] E2E 로 발견 · 수정한 문제
    - **저장해도 홈페이지에 바로 안 보임** — 홈페이지(Next.js) 60초 캐시를 안 비움, 관리자 섹션 · SEO · SNS 저장은 Redis 공개 사이트 캐시(10분)도 안 비움 → 최대 11분 지연
      → `services/site_cache.py` 로 캐시 비우기 통일 (Redis + 홈페이지 `POST /api/revalidate`, 비밀 키 `REVALIDATE_SECRET`), 편집 · 관리자 섹션 · 토글 · 순서 · 템플릿 · 기능 플래그 · SEO · SNS 저장에 적용
      → 운영: `REVALIDATE_SECRET` 필수 (compose · 운영 점검), 백엔드 → `http://client:3000` 내부 호출
    - 새로고침 직후 첫 편집 요청이 항상 401 → 갱신 → 재시도 (`/auth/me` 가 쿠키만으로 200) → 페이지 로드 때 토큰부터 받기
- **테스트:** 백엔드 캐시 10 · 운영 설정 +2 / client 캐시 엔드포인트 11 · 인증 +1 / E2E 14개 3회 연속 통과 (편집 5 · 문의 1 · 홈 · SEO 8)
- **실행:** 백엔드 · 시드 · 홈페이지(`REVALIDATE_SECRET` 같은 값) 띄운 뒤 `cd apps/client && pnpm test:e2e` (CI 미포함 — DB · 백엔드 기동 설정 필요)
- **완료 조건:** editmode.spec 포함 E2E 전체가 실제 서버에서 통과, 끝난 뒤 개발 DB 원상 복구 ✅

---

## Phase 10: AI 편집 어시스턴트

> **목표:** AI 문구 추천 + 대화형 편집 어시스턴트 구현
> **예상 소요:** 3일
> **선행 조건:** Phase 9 완료, OpenAI API 키 준비

---

### T-068: AI 문구 추천 API 구현 ✅
- **담당:** 백엔드
- **참조:** `기획서 섹션 13.3 (POST /ai/suggest-copy)`
- **작업 내용:**
  - [x] `app/services/ai.py`
    - `suggest_copy(request)` — LangChain + GPT-4o-mini 프롬프트 체인
    - 업종별 프롬프트 템플릿 분리 (HOSPITAL / PENSION / STARTUP / GENERAL)
    - JSON 파싱 + 오류 처리 (재시도 1회) → 실패 시 502
  - [x] `app/api/v1/endpoints/ai.py`
    - `POST /api/v1/ai/suggest-copy` (router 등록)
    - 플랜별 월 사용량 체크 (FREE:5 / BASIC:20 / STANDARD:100 / PREMIUM:무제한)
    - `ai_usage_log` 기록 (action_type=COPY_SUGGEST, tokens_used)
  - [x] 프롬프트 버전 관리 (`app/services/ai_prompts.py`, PROMPT_VERSION)
- **완료 조건:** 병원 업종 메인 타이틀 추천 3가지 정상 반환
  - 주: 순수 로직/모킹 테스트 17개 통과. 엔드포인트 DB 테스트 2개는 Postgres 가동 시 실행.

---

### T-069: AI 대화형 편집 API 구현 (SSE 스트리밍) ✅
- **담당:** 백엔드
- **참조:** `기획서 섹션 13.3 (POST /ai/chat-edit)`
- **작업 내용:**
  - [x] `app/api/v1/endpoints/ai.py`
    - `POST /api/v1/ai/chat-edit` — SSE 스트리밍 응답 (delta/actions/done 이벤트)
    - 현재 테넌트 사이트 컨텍스트 주입 (`build_site_context`: 섹션/필드 + 템플릿)
    - 응답에 액션 JSON 블록 포함 (update_text, update_theme, change_template, explain)
    - 대화 이력 유지 (요청 `conversation_history` → system/user/assistant 메시지)
    - 플랜 게이팅 (BASIC 미지원 403 / STANDARD 월 50회 / PREMIUM 무제한)
  - [x] 액션 파싱 함수: `extract_actions` (코드펜스 + 균형괄호 스캔, 허용 액션만)
- **완료 조건:** "메인 배너를 전문적으로 바꿔줘" → 스트리밍으로 추천 문구 + 적용 액션 반환
  - 주: 순수/스트림/인증 테스트 29개 통과. 엔드포인트 DB 테스트 4개는 Postgres 가동 시 실행.

---

### T-070: AI 문구 추천 UI 구현 ✅
- **담당:** 프론트엔드
- **참조:** `기획서 섹션 13.2 (기능 1: 문구 자동 생성)`
- **작업 내용:**
  - [x] `apps/client/components/ai/CopySuggestPopover.tsx`
    - EditableText 옆 [🤖 AI 추천] 버튼 (편집 모드에서만 노출)
    - 클릭 시 팝오버: 로딩 스피너 → 3가지 추천 문구 표시
    - [적용] 클릭 시 해당 텍스트 교체 + pendingChanges 업데이트 (`applySuggestion`)
    - [다시 생성] 버튼, 바깥 클릭/Escape 닫기, section_type DOM 해석
  - [x] `apps/client/hooks/useCopySuggest.ts` — API 호출 훅 (422 한도 메시지 분기)
- **완료 조건:** 텍스트 필드 옆 AI 추천 버튼 클릭 → 추천 문구 표시 → 적용
  - 주: 훅/팝오버 테스트 10개 + 전체 53개 통과, type-check 클린.

---

### T-070-A: AI 템플릿 추천 ★신규 ✅
- **담당:** 풀스택
- **참조:** `기획서 13.4 (AI 템플릿 추천 — BASIC ❌ · STANDARD ✅ · PREMIUM ✅)` — 기획서 13~16장 대조 점검에서 찾은 미구현
- **작업 내용:**
  - [x] `POST /api/v1/ai/recommend-templates` — 업종 · 홈페이지 내용 · 요금제로 쓸 수 있는 템플릿 중 3개 + 이유 (`app/services/ai_template.py`)
    - AI 응답은 실제로 있고 잠기지 않은 후보만 (없는 번호 · 중복 · 빈 이유 버림), 1시간 저장 · [다시 추천] 은 새로
    - AI 키 없음 · 장애 · 응답 이상 → 업종 기준 기본 추천(source=rule) — 개발 · CI 에서도 항상 결과
    - STANDARD 미만 403 안내, 기능 플래그 `AI_TEMPLATE_RECOMMEND` (마이그레이션 0027 — 기존 STANDARD · PREMIUM 테넌트 켬, 시드 등록), AI 사용 기록
  - [x] 관리자 템플릿 화면 "AI 추천 템플릿" — 추천 3개 · 이유 · 미리보기 · 적용 · 다시 추천, AI / 기본 추천 표시, 지금 쓰는 템플릿 제외, 기능 꺼짐이면 요금제 안내
- **테스트:** 백엔드 8 (기본 추천 순서 · 잠긴 템플릿 제외 · AI 추천 걸러내기 · 사용 기록 · 장애 · 이상 응답 대체 · BASIC 403 · 기능 꺼짐 · 401) / admin 6 / E2E 1 (관리자 템플릿 화면 추천 3개 → 적용)
- **완료 조건:** STANDARD 이상 사업체가 템플릿 화면에서 이유가 붙은 추천을 보고 바로 미리보기 · 적용, AI 연결이 없어도 기본 추천 ✅

---

### T-071: AI 대화형 편집 패널 UI ✅
- **담당:** 프론트엔드
- **참조:** `기획서 섹션 13.2 (기능 2: 대화형 편집)`
- **작업 내용:**
  - [x] `apps/client/components/ai/AiEditPanel.tsx`
    - 우측 슬라이드 패널 (편집 툴바의 [AI 어시스턴트] 버튼으로 열기, editStore.isAiPanelOpen)
    - 대화 메시지 목록 (사용자/AI 구분)
    - SSE 스트리밍 응답 실시간 표시 (델타 누적 + 스트리밍 스피너)
    - AI 응답의 액션 버튼 (update_text [적용] / update_theme [이대로 적용][원래대로])
    - 입력창 + 전송 버튼
  - [x] `apps/client/hooks/useAiChat.ts` + `lib/aiChatStream.ts` — fetch 기반 SSE 스트리밍
        (POST라 EventSource 불가 → ReadableStream 파싱)
  - [x] 액션 처리: `lib/aiActions.ts` — `update_text`→editStore.updateField + DOM,
        `update_theme`→:root CSS 변수 (원복 지원)
- **완료 조건:** AI 채팅으로 텍스트 변경 지시 → 홈페이지 즉시 반영
  - 주: SSE/액션/패널/스토어 테스트 20개 + 전체 73개 통과, type-check 클린.

---

### T-072: AI 사용량 관리 UI ✅
- **담당:** 프론트엔드
- **참조:** `기획서 섹션 13.4 (AI 사용량 관리)`
- **작업 내용:**
  - [x] 관리자 페이지 설정 탭에 AI 사용량 현황 추가
    - 이번 달 문구 추천: N회 / 20회 (BASIC 기준)
    - 이번 달 대화형 편집: N회 / 50회
  - [x] 한도 초과 시 업그레이드 안내 모달
  - [x] `GET /api/v1/ai/usage` API 추가
- **완료 조건:** AI 사용량 현황 정상 표시, 한도 초과 시 업그레이드 안내

---

### T-073: AI 기능 통합 테스트 + 비용 최적화 ✅
- **담당:** 백엔드
- **작업 내용:**
  - [x] GPT-4o-mini 프롬프트 최적화 (토큰 최소화)
  - [x] AI 응답 캐싱 (동일 입력 1시간 Redis 캐시)
  - [x] 비용 모니터링 (월 OpenAI 비용 추적 로그)
  - [x] 비정상 사용 감지 (단시간 대량 호출 차단)
- **완료 조건:** 100회 추천 시 OpenAI 비용 1달러 이하 목표

---

### T-073-A: AI 월간 분석 리포트 ★신규 ✅
- **담당:** 풀스택
- **참조:** `기획서 13.2 (기능 3: 월간 분석 리포트) · 13.4 (BASIC ❌ · STANDARD 월 1회 · PREMIUM 월 4회)` — 기획서 13~16장 대조 점검에서 찾은 미구현
- **작업 내용:**
  - [x] `ai_reports` 테이블 (마이그레이션 0028, RLS) — 자동(AUTO, 달마다 1개) · 직접 만들기(MANUAL), 지표 · 잘 되는 점 · 손볼 점 저장
  - [x] `app/services/ai_report.py` — 지난달 방문 · 문의 지표 + 홈페이지 규칙 점검(메인 문구 · 문의 버튼 · 이미지 · 연락처 · 샘플 문구 · SEO 설명 등), 항목마다 고칠 섹션 연결
    - AI 키가 있으면 요약 · 설명 문장만 다듬기 (모르는 항목은 버림), 없거나 장애면 기본 점검(source=rule) 그대로
  - [x] `GET/POST /api/v1/ai/reports`, `GET /api/v1/ai/reports/{id}` — 직접 만들기 월 한도(STANDARD 1 · PREMIUM 4, 자동 포함) 초과 422, BASIC 403, 다른 사업체 404
  - [x] Celery beat 매달 1일 06:00 — 대상 사업체 지난달 리포트 자동 생성 + 관리자 메일 (이미 있으면 건너뜀, 사업체별 실패 격리)
  - [x] 기능 플래그 `AI_MONTHLY_REPORT` 를 기획서대로 STANDARD 부터 · 기본 켬으로 바로잡음 (시드 · 마이그레이션, 기존 STANDARD · PREMIUM 테넌트 켬)
  - [x] 관리자 "월간 리포트" 메뉴 · 화면 — 요약 · 지표(지난달 대비) · 잘 되는 점 · 손볼 점 + [이 섹션 고치러 가기], 지난 리포트 목록, [지금 분석하기] · 남은 횟수
  - 보류: "AI 가 자동으로 개선안 적용하기" — v1 은 고치러 가기 링크로 대신
- **테스트:** 백엔드 16 (규칙 점검 · 섹션 연결 · 숨김/다른 페이지 제외 · AI 다듬기 · 장애 대체 · 한도 STANDARD 1 / PREMIUM 4 · BASIC 403 · 기능 꺼짐 · 401 · 다른 사업체 404 · 자동 생성 1회 · 메일 · 대상 아님 건너뜀) / admin 6 / E2E 1 (지금 분석하기 → 손볼 점 링크로 이동)
- **완료 조건:** STANDARD 이상 사업체가 매달 리포트를 메일 · 관리자 화면으로 받고, 손볼 점에서 바로 해당 섹션 편집으로 이동 ✅


## Phase 11: SEO & 분석

> **예상 소요:** 1일
> **선행 조건:** T-048, T-053 완료

---

### T-074: 구조화 데이터 (JSON-LD) 자동 생성 ✅
- **담당:** 프론트엔드
- **참조:** `기획서 섹션 11 (업종별 템플릿)`
- **작업 내용:**
  - [x] 업종별 JSON-LD 스키마 자동 생성
    - HOSPITAL: `MedicalBusiness` 스키마
    - PENSION: `LodgingBusiness` 스키마
    - RESTAURANT: `Restaurant` 스키마
    - 기본: `LocalBusiness` 스키마
  - [x] 주소(PostalAddress)+geo(GeoCoordinates) 자동 주입, 키워드는 방어적 배선
        (※ keywords 는 T-040-A 에서 연결됨. 업체 전화 필드는 아직 없음)
- **완료 조건:** Google Rich Results Test 통과

---

### T-075: 오픈 그래프 + 소셜 미리보기 ✅
- **담당:** 프론트엔드
- **작업 내용:**
  - [x] OG 태그 동적 생성 (og:title, og:description, og:image, url, siteName, locale)
  - [x] 트위터 카드 메타태그 (이미지 유무에 따라 summary_large_image/summary)
  - [x] OG 이미지 없을 시 메인 비주얼 배너 이미지(bg_image_url) 자동 사용
- **완료 조건:** 카카오톡/페이스북 URL 공유 시 미리보기 정상 표시

---

### T-076: 방문자 분석 대시보드 ✅
- **담당:** 프론트엔드(+백엔드 데이터 수집 확장)
- **참조:** `기획서 섹션 4 (AD-01 Line Chart)`
- **작업 내용:**
  - [x] 방문자 추이 Line Chart (Recharts, 7일/30일/90일 전환)
  - [x] 모바일 비율 도넛 차트
  - [x] 상위 유입 경로 목록
  - [x] BASIC 플랜: 7일 데이터만, STANDARD 이상: 90일까지
  - [x] (백엔드) site_analytics에 mobile_views/referrers 수집 + GET /analytics/timeseries
- **완료 조건:** 방문자 데이터 수집 → 대시보드 차트 정상 표시

---

### T-077: 구글 서치 콘솔 + 네이버 사이트 등록 가이드 ✅
- **담당:** 프론트엔드(+백엔드 필드 추가)
- **작업 내용:**
  - [x] SEO 설정 페이지에 인증 코드 입력 필드 추가
    - `google-site-verification` 메타태그 자동 삽입 (신규 필드 + migration 0011)
    - `naver-site-verification` 메타태그 자동 삽입
  - [x] 단계별 등록 가이드 UI (모달 형태 — Google/Naver 탭)
- **완료 조건:** 인증 코드 입력 후 Google/Naver 사이트 인증 통과

---

## Phase 12: 테스트 & 배포

> **목표:** 전체 시스템 통합 테스트 + 프로덕션 배포 파이프라인
> **예상 소요:** 3일
> **선행 조건:** Phase 1~11 완료

---

### T-078: 전체 통합 테스트 (E2E) ✅
- **담당:** 전체
- **참조:** `apps/client/e2e/full-journey.spec.ts`, `tenant-isolation.spec.ts`
- **작업 내용:**
  - [x] Playwright E2E 시나리오 작성 (full-journey.spec.ts)
    1. [x] 슈퍼 어드민 → 신규 테넌트 생성
    2. [x] 테넌트 어드민 로그인 → 대시보드 확인
    3. [x] 섹션 편집 → 저장 → 홈페이지 반영 확인
    4. [x] 문의 제출 → 알림 수신 → 관리자 처리
    5. [x] 템플릿 변경 → 콘텐츠 유지 확인
    6. [x] 인라인 편집 → AI 추천 → 저장
  - [x] 멀티 테넌트 격리 검증 (A→B 접근 불가, tenant-isolation.spec.ts)
- **완료 조건:** 모든 E2E 시나리오 통과
  - ✅ `playwright test --list` 21개(신규 9개) 열거, type-check 통과
  - ⚠️ 실제 실행은 전체 스택 기동 후 `E2E_FULL_STACK=1`(기본 스킵, 환경 밖)
  - → T-078-A 에서 실제 API 로 다시 써 CI 에서 실행

---

### T-078-A: 통합 E2E(전체 흐름 · 테넌트 격리) 활성화 + CI ★신규 ✅
- **담당:** 전체
- **배경:** T-078 의 두 E2E 는 작성만 되고 한 번도 실행된 적 없음 — 계정 · API 경로 · 응답 모양이 실제와 달랐다
- **작업 내용:**
  - [x] `full-journey.spec.ts` 다시 씀 (7개) — 슈퍼 어드민이 사업체 생성 → 그 관리자 로그인 · 정리(비활성화) / 관리자 앱 로그인 → 대시보드 / 섹션 저장 → 홈페이지 즉시 반영 / 문의 접수 → 관리자 처리 / 템플릿 변경(콘텐츠 유지) → 롤백 / AI 추천(키 없으면 502 안내) / 슈퍼 어드민 로그인 화면
  - [x] `tenant-isolation.spec.ts` 다시 씀 (2개) — A 관리자가 B 섹션 조회 · 수정 · 숨기기 · 인라인 저장 모두 차단(404 · 저장 0건), B 문의 목록 · 상세 · 처리 차단, B 값 그대로
  - [x] 시드: 두 번째 사업체 `other-tenant` (admin@other-tenant.com / password123)
  - [x] 로그인 · 문의 요청 한도를 설정값으로 (`LOGIN_RATE_LIMIT` · `INQUIRY_RATE_LIMIT`, 운영 기본 10/분 · 3/분 그대로) — CI 에서만 올림
  - [x] CI e2e job — 프론트 3개 빌드본(next start · vite preview)으로 전체 E2E 23개
  - [x] 발견 · 수정: **AI 호출 실패(OpenAI 장애 · 키 오류)가 500** → "AI 문구 생성에 실패했습니다" 안내(502)
- **테스트:** E2E 23개 CI 와 같은 조건(빈 DB · 빌드본 · 재시도 없음)으로 3회 연속 통과 / 백엔드 AI 502 1 · 요청 한도 3
- **완료 조건:** PR CI e2e 통과

---

### T-079: 보안 점검 ✅
- **담당:** 백엔드
- **참조:** `기획서 섹션 8.2 (보안 요구사항)`, `docs/security/T-079-보안점검-체크리스트.md`
- **작업 내용:**
  - [x] SQL Injection 테스트 (SQLAlchemy parameterized query 확인)
  - [x] XSS 취약점 점검 (JSON-LD 미이스케이프 주입 수정, CSS 변수 sanitize 확인)
  - [x] CORS 화이트리스트 확인
  - [x] JWT 시크릿 키 강도 확인 (32자 이상 검증기 추가)
  - [x] 파일 업로드 MIME 타입 magic bytes 검증 확인
  - [x] Rate Limiting 동작 확인
  - [x] RLS 격리 재검증
- **완료 조건:** OWASP Top 10 체크리스트 통과 ✅ (취약점 2건 발견·수정, docs/security/ 보고서)

---

### T-080: Nginx 설정 + SSL ✅
- **담당:** 인프라
- **참조:** `nginx/nginx.conf`, `nginx/README.md`, `CLAUDE.md 섹션 7.1/8.1`
- **작업 내용:**
  - [x] `nginx/nginx.conf` 작성 (실제 아키텍처 기준 라우팅)
    - `/api/**` → FastAPI 백엔드 프록시 (단일 backend 서비스)
    - `admin.{domain}` → 테넌트 관리자(Vite) 서빙
    - `system.{domain}` → 슈퍼 어드민(Vite) 서빙
    - `{domain}` → 고객 홈페이지(Next.js) 프록시
    - 커스텀 도메인 → `sites-enabled/*.conf` 동적 include (T-100)
  - [x] SSL 인증서 설정 (Let's Encrypt + Certbot webroot 자동 갱신 서비스)
  - [x] HSTS 헤더 적용 (+ X-Content-Type-Options, X-Frame-Options 등)
  - [x] Gzip 압축 설정
  - [x] Rate Limiting (IP당 100req/min)
- **완료 조건:** HTTPS 정상 동작, SSL Labs A 등급
  - ✅ `nginx -t`(docker) + `docker compose config` 정적 검증 통과
  - ⚠️ 라이브 HTTPS 동작·SSL Labs 등급은 실도메인 배포 시 확인(환경 밖)

---

### T-081: Docker 프로덕션 이미지 빌드 ✅
- **담당:** 인프라
- **작업 내용:**
  - [x] `apps/backend/Dockerfile` — 멀티스테이지 (Python 3.13-slim + Poetry, 비루트)
  - [x] `apps/admin/Dockerfile` — Node 빌드 → Nginx 서빙 (SPA 폴백)
  - [x] `apps/superadmin/Dockerfile` — Node 빌드 → Nginx 서빙 (nginx system. 라우팅용)
  - [x] `apps/client/Dockerfile` — Next.js standalone 빌드
  - [x] `docker-compose.prod.yml` 완성 (프론트 3종 + celery worker/beat 서비스)
  - [x] 이미지 크기 최적화 (백엔드 **478MB** < 500MB 목표)
  - [x] poetry.lock 커밋(재현 가능 빌드) + 모노레포 build context 대응
- **완료 조건:** `docker compose -f docker-compose.prod.yml up` 성공
  - ✅ 4개 이미지 `docker build` 성공, backend 478MB, client 컨테이너 기동 스모크(307) 통과
  - ✅ `docker compose config` 통과 / ⚠️ 전체 `up`은 시크릿·DB 포함 실환경에서 확인

---

### T-082: CI/CD 파이프라인 (GitHub Actions) ✅
- **담당:** 인프라
- **참조:** `.github/workflows/README.md`
- **작업 내용:**
  - [x] `.github/workflows/test.yml`
    - PR/push 시 자동 실행: backend(ruff+alembic+pytest 70%) + frontend(type-check+vitest)
    - 브랜치 보호 규칙 등록 시 테스트 실패 → 머지 차단
  - [x] `.github/workflows/deploy.yml`
    - Test 성공(workflow_run, main) 후 자동 배포
    - 4개 이미지 매트릭스 빌드 → ECR 푸시(:latest+:sha) → ECS 롤링 배포
  - [x] 환경변수 GitHub Secrets 관리 (AWS/ECR/ECS, README 문서화)
- **완료 조건:** PR 머지 → 자동 배포 → 프로덕션 반영 확인
  - ✅ actionlint(docker) exit 0 — 문법·표현식·shellcheck 통과
  - ⚠️ 실제 자동 배포는 GitHub Secrets + AWS(ECR/ECS) 연결 시 동작(환경 밖)
  - ⚠️ lint 스텝은 ESLint 미설치로 제외(README 공백 명시)

---

### T-082-A: E2E 를 CI 에 추가 ★신규 ✅
- **담당:** 인프라
- **참조:** `.github/workflows/README.md` (E2E job)
- **작업 내용:**
  - [x] `test.yml` 에 `e2e` job — PostgreSQL · Redis · MinIO → 마이그레이션 → 앱 계정 → 시드 → 버킷 → 백엔드 → 홈페이지 운영 빌드 → Playwright (editmode · inquiry · homepage · seo 14개), 실패 시 결과 · 백엔드 로그 아티팩트
  - [x] `playwright.config.ts` — `E2E_WEB_COMMAND` 로 CI 는 `pnpm start` (운영 빌드)
  - [x] actionlint 통과
  - [x] CI 와 같은 조건(새 DB · 운영 빌드 · 재시도 없음)으로 로컬 재현해 발견 · 수정한 문제
    - `init_db_roles.py` · `init_minio.py` 를 문서대로(`python scripts/...`) 실행하면 `app` 을 못 찾아 실패 → seed.py 와 같이 경로 추가
    - **MinIO 공식 이미지 다운로드 불가** (첫 CI 실행에서 발견) → CI 는 Chainguard 빌드로, 운영 · 개발은 체크리스트 B6 결정 필요
    - **로그인 풀림**: 인증 갱신 응답 전에 페이지를 옮기면 서버는 옛 쿠키를 폐기했는데 브라우저는 새 쿠키를 못 받아 다음 갱신 401 → 로그아웃. 갱신된 옛 쿠키를 30초 동안 한 번 더 받아 주는 유예 추가 (로그아웃한 쿠키는 즉시 거부 유지)
- **테스트:** 인증 유예 3 / 로컬 CI 재현 E2E 14개 재시도 없이 3회 연속 통과
- **완료 조건:** PR 에서 `e2e` job 통과

---

### T-082-B: 타입 검사(mypy) 도입 ★신규 ✅
- **담당:** 백엔드 · 인프라
- **배경:** CLAUDE.md 12.4 필수 검증인데 mypy 가 설치되지 않아 한 번도 실행된 적 없음 — 첫 실행 93개 오류
- **작업 내용:**
  - [x] mypy 2.4 개발 의존성 + `pyproject.toml [tool.mypy]` (pydantic 플러그인), CI backend job 에 `mypy app/` 단계
  - [x] 오류 93 → 0
    - `get_tenant_id` 의존성 — 테넌트 API 에 "없을 수 있는" tenant_id 를 넘기던 57곳 정리
    - `affected_rows()` (UPDATE · DELETE 건수), `decrypt_secret` 타입 오버로드, 휴대폰 인증 용도 목록 단일화(서비스 쪽에 MYPAGE 누락), 목록 · 조건 타입 표기 등
  - [x] 수정하며 발견한 실제 버그
    - **슈퍼 어드민 토큰으로 테넌트 API 호출 시 RLS 우회 상태로 실행** — SNS · SEO 조회는 모든 테넌트 행이 섞여 500, 저장 API 는 tenant_id 없이 시도. → `/api/v1` 테넌트 라우터 전체에 `get_tenant_id` 적용 (403), 새 라우터도 목록에 넣으면 자동 적용
- **테스트:** 테넌트 범위 13 (슈퍼 어드민 토큰 7곳 403 · 테넌트 관리자 정상 · 무토큰 401) · 공지 대상 1
- **완료 조건:** `mypy app/` 0개 · 전체 테스트 통과 · CI 에 타입 검사 단계 ✅

---

### T-082-C: 관리자 상단 요금제 표시 수정 ★신규 ✅
- **담당:** 프론트엔드
- **작업 내용:**
  - [x] `components/layout/Header.tsx` — 모든 사업체에 'Free' 고정 표시되던 배지를 실제 구독 요금제로 (`/v1/billing/subscription`, AdminLayout 과 같은 쿼리라 요청 증가 없음)
  - [x] 요금제 이름 Free · Basic · Standard · Premium 로 정리 (Standard 누락 · 없는 Enterprise 제거), 무료 체험 중이면 "· 체험 중", 구독 정보가 없으면 숨김
- **테스트:** admin 6 (요금제 4종 · 체험 중 · 정보 없음) / 실제 브라우저 (other-tenant → "Standard")
- **완료 조건:** 상단 배지가 사업체의 실제 요금제를 표시 ✅

---

### T-083: 모니터링 설정 ✅
- **담당:** 인프라
- **참조:** `monitoring/README.md`, `apps/backend/app/core/observability.py`
- **작업 내용:**
  - [x] Sentry 프론트엔드(@sentry/react·nextjs) + 백엔드(sentry-sdk) 에러 추적
  - [x] Grafana + Prometheus 메트릭 대시보드 (CMS Overview 5패널)
    - [x] API 응답 시간 P95 (http_request_duration_seconds 히스토그램)
    - [x] DB 연결 수 (postgres-exporter)
    - [x] 큐 대기 태스크 수 (redis-exporter, Celery 큐)
    - [x] 에러율 (http_requests_total status 라벨)
  - [x] 알림 설정 (에러율 5% 초과 → Alertmanager Slack)
- **완료 조건:** Grafana 대시보드에서 시스템 지표 실시간 확인
  - ✅ 백엔드 `/metrics` 테스트 통과, promtool(5규칙)·amtool·대시보드 JSON·결합 compose 검증
  - ⚠️ 실시간 대시보드 화면 확인은 스택 기동(실환경) 시 (환경 밖)

---

## 🔖 빠른 참조

### 태스크 의존성 요약

```
T-001~T-008 (초기 설정)
    ↓
T-009~T-010 (모델/스키마)
    ↓
T-011~T-015 (인증)
    ↓
T-016~T-025 (핵심 API) ──────────── T-026~T-029 (파일 업로드)
    ↓                                       ↓
T-030~T-034 (알림)            T-035~T-046 (관리자 프론트)
    ↓                                       ↓
T-047~T-054-B (고객 홈페이지 + 홈페이지 로그인)
    ↓
T-055~T-060 (템플릿 시스템)
    ↓
T-061~T-067 (인라인 편집)
    ↓
T-068~T-073 (AI 어시스턴트)
    ↓
T-074~T-077 (SEO & 분석)
    ↓
T-078~T-083 (테스트 & 배포)
    ↓
T-084~T-094 (슈퍼 어드민 시스템)
    ↓
T-095~T-106 (SaaS 운영 시스템 — 결제·온보딩·도메인)
    ↓
T-107~T-116 (테넌트 사이트 방문자 인증)
    ↓ (T-124 는 T-113·T-114 와 함께)
T-117~T-125 (코드형 템플릿 & 목업 이식)
```

### Claude에게 지시하는 예시 문장 모음

```bash
# Phase 0 시작
"T-001 작업을 시작해줘. CLAUDE.md의 디렉토리 구조를 참조해서
모노레포 초기 구조를 생성해줘."

# API 개발
"T-016 섹션 API를 구현해줘.
기획서 섹션 5.3 스펙과 CLAUDE.md 코딩 컨벤션을 준수하고,
서비스 레이어와 엔드포인트를 모두 작성해줘."

# 프론트엔드 개발
"T-035 대시보드 페이지를 구현해줘.
기획서 AD-01 화면 설계를 참조하고,
TanStack Query로 API를 호출하며,
Recharts로 Line Chart를 그려줘."

# 테스트 작성
"T-025 작업으로 섹션 CRUD API 테스트를 작성해줘.
특히 RLS 격리 검증 테스트를 포함해줘."

# 완료 후 체크
"T-016 작업이 완료됐어.
TASK.md에서 T-016을 [x]로 업데이트하고,
다음 T-017 작업 계획을 간단히 설명해줘."
```


---

## Phase 13: 슈퍼 어드민 시스템

> **목표:** 운영사가 전체 플랫폼을 관리하는 슈퍼 어드민 완성
> **예상 소요:** 4일
> **선행 조건:** T-023 완료, Phase 6 (관리자 프론트) 완료

---

### T-084: 슈퍼 어드민 앱 초기 설정 (apps/superadmin) ✅
- **담당:** 프론트엔드(+백엔드 super-auth)
- **참조:** `기획서 섹션 14.2`, `CLAUDE.md 섹션 8.1`
- **작업 내용:**
  - [x] `apps/superadmin/` Vite 7 + React 19 프로젝트 초기화 (:3002 포트)
  - [x] `pnpm-workspace.yaml`에 `apps/superadmin` 추가 (apps/* 글롭)
  - [x] TailwindCSS 4.x, TypeScript 5.9 설정
  - [x] React Router 라우팅 구성 (login/dashboard/tenants/:id/features/announcements/monitoring/revenue + SuperAdminLayout)
    ```
    /super/login          ← 슈퍼 어드민 전용 로그인
    /super/dashboard      ← SA-01 운영 대시보드
    /super/tenants        ← SA-02 테넌트 목록
    /super/tenants/:id    ← SA-03 테넌트 상세·기능 관리
    /super/features       ← SA-04 기능 배포 관리
    /super/announcements  ← SA-05 공지 관리
    /super/monitoring     ← 모니터링
    /super/revenue        ← 수익 관리
    ```
  - [x] 슈퍼 어드민 전용 axios 인스턴스 (`lib/superApi.ts`, baseURL: `/api/super`)
  - [x] `stores/superAuthStore.ts` — 슈퍼 어드민 인증 상태
  - [x] `apps/superadmin/.env.example` 생성
  - [x] (백엔드) `POST /api/super/v1/auth/login` + `GET /auth/me` (SUPER_ADMIN 전용)
  - [x] 로그인 페이지 폼 + 검증 + 인증 연동, vitest 테스트 인프라 구축
- **완료 조건:** `pnpm dev` 시 :3002 에서 슈퍼 어드민 로그인 페이지 렌더링

---

### T-085: 테넌트 관리 API 구현 ✅
- **담당:** 백엔드
- **참조:** `기획서 섹션 14.6 (테넌트 관리 API)`
- **작업 내용:**
  - [x] `app/api/super/endpoints/tenants.py`
    - `GET /api/super/v1/tenants` — 전체 목록 (검색·플랜·업종·상태 필터, 페이지네이션)
    - `POST /api/super/v1/tenants` — 신규 테넌트 생성 + 기본 섹션 4종 자동 생성 + 어드민 계정 생성
    - `GET /api/super/v1/tenants/{id}` — 상세 조회 (admin_emails 포함)
    - `PATCH /api/super/v1/tenants/{id}` — 정보 수정 + audit_log 기록
    - `PATCH /api/super/v1/tenants/{id}/plan` — 플랜 변경 (기능 플래그 재계산은 T-086 연동)
    - `DELETE /api/super/v1/tenants/{id}` — 소프트 삭제
    - `POST /api/super/v1/tenants/{id}/reset-password` — 어드민 임시 비밀번호 발급
    - `GET /api/super/v1/tenants/{id}/stats` — 방문자·문의·AI사용량·스토리지 현황
  - [x] **대리 접속 API** (`POST /api/super/v1/tenants/{id}/impersonate`)
    - 30분짜리 단기 impersonate_token 발급
    - `audit_logs`에 IMPERSONATE_START 기록
    - 응답: `{impersonate_token, redirect_url, expires_in}`
  - [x] 모든 쓰기 API에 `audit.log_action()` 자동 호출
- **완료 조건:** 신규 테넌트 생성 → 로그인 가능, 대리 접속 토큰으로 admin 페이지 진입

---

### T-086: 기능 플래그 서비스 + API 구현
- **담당:** 백엔드
- **참조:** `기획서 섹션 14.3`, `CLAUDE.md 섹션 8.2, 8.3`
- **작업 내용:**
  - [x] `app/services/feature.py`
    - `get_tenant_features(db, tenant_id)` — Redis 캐시 5분 적용
    - `is_enabled(db, tenant_id, feature_key)` — 단일 기능 확인
    - `toggle_feature(db, tenant_id, feature_id, enabled)` — 개별 토글
    - `deploy_feature(db, feature_id, deployment_config)` — 배포 실행
      - GLOBAL: 전체 tenant_features 일괄 UPDATE
      - PLAN_BASED: 플랜 조건으로 필터링 UPDATE
      - SELECTIVE: 특정 tenant_id 배열로 UPDATE
      - GRADUAL: 전체의 N%를 랜덤 선택하여 UPDATE
    - `rollback_deployment(db, deployment_id)` — 배포 롤백
  - [x] `app/api/super/endpoints/features.py`
    - `GET /api/super/v1/features` — 전체 기능 목록 + 테넌트별 활성화 수
    - `POST /api/super/v1/features` — 새 기능 등록
    - `PATCH /api/super/v1/features/{id}` — 기능 정보 수정
    - `POST /api/super/v1/features/{id}/deploy` — 배포 실행
    - `POST /api/super/v1/features/{id}/rollback` — 롤백
    - `GET /api/super/v1/tenants/{id}/features` — 테넌트 기능 목록
    - `PATCH /api/super/v1/tenants/{id}/features/{fid}` — 개별 토글
  - [x] **테넌트용 기능 조회 API** (`GET /api/v1/tenant/features`)
    - 로그인한 테넌트의 활성 기능 목록 + 미읽은 공지 반환 (공지는 T-088 연동 예정, 현재 빈 배열)
    - Redis 캐시 5분
  - [x] `require_feature()` FastAPI 의존성 구현 (CLAUDE.md 섹션 8.2 참조)
  - [x] 초기 기능 시드 데이터 (`scripts/seed.py`에 추가)
    ```python
    기본 기능 세트:
    SECTION_EDITOR, DRAG_SECTION_ORDER, GALLERY_SECTION,
    KAKAO_NOTIFICATION, SEO_WIZARD, TEMPLATE_SELECT,
    AI_COPY_SUGGEST (STANDARD+), AI_CHAT_EDIT (STANDARD+, BETA),
    AI_MONTHLY_REPORT (PREMIUM), NAVER_ANALYTICS (미배포)
    ```
- **완료 조건:** 기능 배포 실행 → 해당 테넌트 `/api/v1/tenant/features` 응답 변경 확인

---

### T-087: 테넌트 관리자 기능 플래그 연동
- **담당:** 프론트엔드
- **참조:** `기획서 섹션 14.5`, `CLAUDE.md 섹션 8.2`
- **작업 내용:**
  - [x] `apps/admin/src/stores/featureStore.ts`
    - 앱 초기화 시 `GET /api/v1/tenant/features` 호출
    - `features` Map 상태 관리 (flags Record + isEnabled 헬퍼)
    - `isEnabled(key)` 헬퍼 함수
  - [x] `apps/admin/src/components/layout/Sidebar.tsx` 동적 메뉴 렌더링
    - `featureStore`의 `isEnabled()` 기반으로 메뉴 항목 조건부 노출 (CollapsedSidebar/BottomTabBar 동일 적용)
    - BETA 기능: 🔵 BETA 뱃지 표시
    - NEW 기능: 🆕 NEW 뱃지 표시 (7일간)
  - [x] `apps/admin/src/components/layout/AnnouncementBanner.tsx`
    - 읽지 않은 공지 상단 배너 자동 노출
    - 공지 유형별 색상 (INFO: 파랑, WARNING: 노랑, URGENT: 빨강, FEATURE_UPDATE: 초록)
    - [확인] 클릭 시 읽음 처리 (`POST /api/v1/announcements/{id}/read`, 읽음 API는 T-088 백엔드 연동)
  - [x] 비활성화된 기능 페이지 직접 URL 접근 시 → "현재 비활성화된 기능입니다" 안내 페이지 (FeatureGuard)
- **완료 조건:**
  - 슈퍼 어드민에서 기능 ON → 테넌트 관리자 페이지 새로고침 시 메뉴 자동 노출
  - 공지 발송 → 테넌트 관리자 페이지 상단 배너 즉시 노출

---

### T-088: 공지 API + 발송 시스템 구현
- **담당:** 백엔드
- **참조:** `기획서 섹션 14.6 (공지 API)`, `기획서 섹션 14.3 (announcements 테이블)`
- **작업 내용:**
  - [x] `app/api/super/endpoints/announcements.py`
    - `GET /api/super/v1/announcements` — 공지 목록
    - `POST /api/super/v1/announcements` — 공지 생성 + 즉시 or 예약 발송
    - `PATCH /api/super/v1/announcements/{id}` — 수정
    - `DELETE /api/super/v1/announcements/{id}` — 삭제
    - `POST /api/super/v1/announcements/{id}/send` — 즉시 발송 트리거
  - [x] `app/api/v1/endpoints/announcements.py` (테넌트용)
    - `GET /api/v1/announcements` — 내 공지 목록 (미읽음 포함)
    - `POST /api/v1/announcements/{id}/read` — 읽음 처리
    - (tenant_features 응답에도 미읽은 공지 연결 → T-087 배너 실동작)
  - [x] Celery 태스크: 공지 대상 테넌트에게 카카오 알림톡 일괄 발송 (이메일은 T-098 이메일 서비스로 유예), 예약 발송(5분마다)
  - [x] 만료일 지난 공지 자동 비노출 (쿼리 필터 + Celery Beat 매일 04:00 백업)
- **완료 조건:** 공지 생성 → 대상 테넌트 관리자 페이지에 배너 노출

---

### T-088-A: 공지 이메일 발송 + 메인 배너 버튼 스타일 · 새 창 열기 ★신규 ✅
- **담당:** 풀스택
- **참조:** `기획서 14.4 SA-04 · SA-05 (이메일 발송) · AD-02-B (버튼 스타일 · 새 창 열기)` — 기획서 13~16장 대조 점검에서 찾은 미구현
- **작업 내용:**
  - [x] 공지 이메일 발송 — 예전엔 스위치가 '준비 중'으로 꺼져 있고 발송 작업엔 "이메일은 나중에" 만 있었음
    - 대상 사업체의 활성 관리자 계정 이메일로 발송 (같은 주소 한 번, 뷰어 · 비활성 제외, 한 주소 실패가 나머지를 막지 않음), 발송 · 실패 수 기록
    - 공지 메일 양식 `announcement.html.j2` (제목 · 본문 이스케이프)
    - 슈퍼 어드민 공지 작성 · 기능 배포 화면 스위치 활성화 (배포 알림 공지에도 이메일 여부 전달)
  - [x] 메인 배너 버튼 스타일(채워진 · 테두리) · 새 창 열기 — 관리자 폼 · 홈페이지 편집 모드 팝업 · 홈페이지 공통 (`cta_style` · `cta_new_tab`), 새 창은 noopener
- **테스트:** 백엔드 4 (대상 관리자만 · 중복 · 꺼짐 · 실패 격리 · 양식 이스케이프) / superadmin 2 / admin 1 (+기존 1 수정) / client 3 / E2E 1 (관리자에서 테두리 · 새 창 저장 → 홈페이지 버튼)
- **완료 조건:** '준비 중' 이메일 스위치가 동작, 버튼 스타일 · 새 창 열기가 관리자 · 편집 모드 · 홈페이지에서 일치 ✅

---

### T-089: 슈퍼 어드민 대시보드 UI (SA-01)
- **담당:** 프론트엔드
- **참조:** `기획서 섹션 14.4 (SA-01)`
- **작업 내용:**
  - [x] `apps/superadmin/src/pages/DashboardPage.tsx` (+ 백엔드 집계 API `GET /api/super/v1/dashboard`)
  - [x] 통계 카드 (전체 테넌트 수, 이번달 MRR, 알림톡 발송 수, AI 사용)
  - [x] 플랜별 현황 + MRR 추이 차트 (Recharts, 6개월 코호트 근사 — 결제 스냅샷은 Phase 14)
  - [x] 만료 예정 테넌트 목록 (D-3 이내 빨강, D-7 이내 노랑)
  - [x] 최근 신규 테넌트 목록 + 빠른 액션 버튼 ([설정] [플랜변경] [접속=impersonate])
  - [x] 시스템 상태 표시 (서버·DB·Redis 실측·Celery 베스트에포트)
- **완료 조건:** 대시보드 모든 위젯 실데이터 정상 표시

---

### T-090: 테넌트 관리 UI (SA-02, SA-03)
- **담당:** 프론트엔드
- **참조:** `기획서 섹션 14.4 (SA-02, SA-03)`
- **작업 내용:**
  - [x] `apps/superadmin/src/pages/TenantsPage.tsx` (SA-02)
    - 전체 테넌트 테이블 (검색·플랜/상태 필터·페이지네이션)
    - 신규 테넌트 생성 모달
  - [x] `apps/superadmin/src/pages/TenantDetailPage.tsx` (SA-03)
    - [기본정보] 탭: 테넌트 정보 수정, 플랜 변경, 비밀번호 초기화
    - **[기능 관리] 탭**: 카테고리별 기능 토글
      - 각 기능 On/Off 토글
      - 플랜 미충족 기능: 잠금 표시 + "플랜 업그레이드 필요"
      - 변경 즉시 저장 (낙관적 업데이트 + Redis 캐시 퍼지는 백엔드 T-086)
    - [사용 현황] 탭: 방문자·문의·AI사용량·스토리지 (집계 카드)
    - [히스토리] 탭: audit_logs 조회 (신규 `GET /tenants/{id}/audit-logs`)
  - [x] **[이 테넌트 관리자 페이지로 접속 →] 버튼**
    - 대리 접속 API 호출 → redirect_url 새 탭 오픈
    - 클릭 전 확인 모달: "대리 접속 시 모든 행위가 감사 로그에 기록됩니다"
- **완료 조건:** 기능 토글 변경 후 해당 테넌트 관리자 페이지에서 즉시 반영 확인

---

### T-091: 기능 배포 관리 UI (SA-04)
- **담당:** 프론트엔드
- **참조:** `기획서 섹션 14.4 (SA-04)`
- **작업 내용:**
  - [x] `apps/superadmin/src/pages/FeaturesPage.tsx`
  - [x] 기능 목록 카드 (활성 테넌트 수, 배포 상태, BETA/NEW 뱃지)
  - [x] 새 기능 등록 폼
    - key, name, category, 메뉴 경로/아이콘/레이블, 필요 플랜, BETA 여부
  - [x] 배포 관리 모달 (SA-04 화면 설계 참조)
    - 배포 방식 선택 (전체/플랜별/선택/점진적)
    - 영향받는 테넌트 수 미리보기 (T-089 대시보드 데이터 재사용)
    - 테넌트 알림 설정 (공지 배너 + 알림톡, T-088 공지 API 연동 / 이메일은 T-098 유예)
    - 업데이트 노트 입력
  - [x] 배포 이력 조회 (신규 `GET /features/{id}/deployments`) + 롤백 버튼
- **완료 조건:** 새 기능 등록 → 플랜별 배포 → 해당 플랜 테넌트 메뉴에 자동 노출

---

### T-092: 공지 관리 UI (SA-05)
- **담당:** 프론트엔드
- **참조:** `기획서 섹션 14.4 (SA-05)`
- **작업 내용:**
  - [x] `apps/superadmin/src/pages/AnnouncementsPage.tsx`
  - [x] 공지 목록 + 발송 현황 (읽음 수 / 대상)
  - [x] 공지 작성 폼 (SA-05 화면 설계 참조)
    - 제목, 유형, 대상(전체/플랜별/선택), 내용 (textarea — Rich Text는 범위 밖)
    - 발송 방법 (배너/알림톡/이메일-T-098 유예) 체크박스
    - 만료일 설정
    - [미리보기] [즉시 발송] [임시저장]
  - [x] 공지 유형별 색상 뱃지 (INFO/WARNING/URGENT/FEATURE_UPDATE/MAINTENANCE)
- **완료 조건:** 공지 작성 → 즉시 발송 → 대상 테넌트 관리자 배너 노출 확인

---

### T-093: 모니터링 + 수익 관리 UI
- **담당:** 프론트엔드
- **참조:** `기획서 섹션 14.6 (모니터링 API)`
- **작업 내용:**
  - [x] `apps/superadmin/src/pages/MonitoringPage.tsx` (+ 백엔드 `GET /api/super/v1/monitoring`)
    - AI 비용 월별 차트 (ai_usage_logs 토큰 기반 추정)
    - 서버 에러 목록 (Sentry 미연동 → 안내 표기)
    - Celery 큐 대기 현황 (inspect 베스트에포트)
    - 알림톡 발송 현황 (월 카운트 + 추정 비용)
  - [x] `apps/superadmin/src/pages/RevenuePage.tsx` (+ 백엔드 `GET /api/super/v1/revenue`)
    - MRR 추이 차트 (3개월/6개월/12개월 토글)
    - 플랜별 테넌트 수 도넛 차트
    - 만료 예정 테넌트 목록 + 갱신 유도 알림 발송(T-088 공지 연동)
    - 신규 가입 / 해지 / 업그레이드 / 다운그레이드 현황 (audit_logs 기반)
- **완료 조건:** 수익 현황 및 AI 비용 차트 정상 표시

---

### T-094: 슈퍼 어드민 보안 강화
- **담당:** 백엔드
- **참조:** `기획서 섹션 14.8 (보안 규칙)`
- **작업 내용:**
  - [x] 슈퍼 어드민 로그인 시 TOTP 2FA 검증 추가
    - `pyotp` 라이브러리 사용
    - QR 코드 초기 설정 엔드포인트 (`POST /auth/2fa/setup`, `/auth/2fa/confirm`)
    - `POST /api/super/v1/auth/verify-2fa`
  - [x] IP 화이트리스트 미들웨어 (환경변수 `SUPER_ADMIN_ALLOWED_IPS`, T-084 미들웨어 활용)
  - [x] 슈퍼 어드민 Access Token 만료시간 5분으로 단축
  - [x] 감사 로그 조회 API (`GET /api/super/v1/audit-logs`)
  - [x] 대리 접속 토큰 Redis 30분 TTL 등록 (jti 기반 무효화 추적, JWT exp가 실제 만료)
- **완료 조건:** 2FA 없이 슈퍼 어드민 로그인 불가, 대리 접속 시 audit_log 기록 확인



---

## Phase 14: SaaS 운영 시스템

> **목표:** 결제(토스페이먼츠 정기결제)·온보딩·도메인 자동화·구독 관리 완성
> **예상 소요:** 5일
> **선행 조건:** T-023 (슈퍼 어드민 API), T-012 (인증 API) 완료
> **참조:** `기획서 섹션 15 전체`

---

### T-095: 결제 DB 스키마 + 마이그레이션
- **담당:** 백엔드
- **참조:** `기획서 섹션 15.2 (DB 스키마)`
- **작업 내용:**
  - [x] `app/models/billing.py` — Subscription, PaymentHistory, PlanChangeHistory 모델
  - [x] `app/models/domain.py` — TenantDomain 모델
  - [x] Alembic 마이그레이션 생성 및 적용 (0015, 4개 테이블 + RLS)
  - [x] `scripts/seed.py`에 테스트용 구독 데이터 추가
  - [x] `app/schemas/billing.py` — Pydantic 스키마 전체
- **완료 조건:** `alembic upgrade head` 성공, 모델 import 에러 없음

---

### T-096: 토스페이먼츠 결제 서비스 구현
- **담당:** 백엔드
- **참조:** `기획서 섹션 15.2 (토스페이먼츠 연동 핵심 코드)`
- **작업 내용:**
  - [x] `app/services/payment.py`
    - `issue_billing_key(customer_key, auth_key)` — 빌링키 발급
    - `charge_billing(billing_key, customer_key, amount, order_id, order_name)` — 자동 결제
    - `cancel_payment(payment_key, reason)` — 결제 취소·환불
    - `get_payment_status(payment_key)` — 결제 상태 조회
    - (오케스트레이션: register_card/change_plan/cancel_subscription/charge_subscription)
  - [x] 토스페이먼츠 테스트 환경 설정 (`PAYMENT_MODE=test` stub)
  - [x] `app/api/v1/endpoints/billing.py`
    - `POST /api/v1/billing/register-card` — 빌링키 발급 (카드 등록)
    - `GET  /api/v1/billing/subscription` — 현재 구독 정보
    - `GET  /api/v1/billing/history` — 결제 이력
    - `POST /api/v1/billing/cancel` — 구독 해지 신청
    - `POST /api/v1/billing/change-plan` — 플랜 변경
  - [x] `POST /api/webhook/tosspayments` — 웹훅 수신 (HMAC-SHA256 서명 검증)
  - [x] 환경변수 추가: `TOSS_CLIENT_KEY`, `TOSS_SECRET_KEY`, `TOSS_WEBHOOK_SECRET`, `PAYMENT_MODE`
- **완료 조건:** 테스트 카드로 빌링키 발급 → 수동 결제 → 결제 이력 조회 성공

---

### T-097: 정기결제 Celery 태스크 구현
- **담당:** 백엔드
- **참조:** `기획서 섹션 15.2 (Celery 정기결제 태스크)`
- **작업 내용:**
  - [x] `app/workers/billing.py`
    - `process_monthly_billing` — 매일 00:05 오늘 결제일 구독 자동 결제
    - `retry_billing` — 결제 실패 재시도 (매일 01:00, 연속 실패 3회 → SUSPENDED)
    - `check_expiring_subscriptions` — 매일 09:00 D-7, D-3 만료 예정 알림(공지 생성)
    - `suspend_expired_subscriptions` — 매일 00:10 만료 구독 접근 차단
    - `delete_cancelled_tenant_data` — 매일 03:00 해지 후 30일 데이터 소프트 삭제
  - [x] Celery Beat 스케줄 등록 (5개 태스크)
  - [x] 결제 실패 3회 시 SUSPENDED 전환 (슈퍼 어드민 이메일 알림은 T-098 유예)
- **완료 조건:** Celery Beat 실행 후 스케줄 태스크 정상 등록, 테스트 결제 실행 확인

---

### T-098: 이메일 발송 서비스 구현
- **담당:** 백엔드
- **참조:** `기획서 섹션 15.4 (온보딩 이메일 자동화)`
- **작업 내용:**
  - [x] `app/services/email.py` — AWS SES 기반 이메일 발송 (EMAIL_MODE=test stub)
    - `send_email(to, subject, template, variables)` — 기본 발송 함수
    - `send_welcome_email` — 환영 메일
    - `send_payment_receipt` — 영수증
    - `send_payment_failed` — 결제 실패 알림
    - `send_expiring_notice` — 만료 예정 알림
    - `send_cancellation_confirmed` — 해지 확인
    - `send_data_deleted` — 데이터 삭제 완료 / `send_domain_activated` — 도메인 활성화
  - [x] 이메일 HTML 템플릿 작성 (Jinja2, 7종)
  - [x] 환경변수 추가: `AWS_SES_REGION`, `AWS_SES_FROM_EMAIL`, `EMAIL_MODE`
  - [x] Celery 태스크로 비동기 처리 (`send_email_async`)
  - [x] 연동: 테넌트 생성 시 환영 메일, 결제 성공 시 영수증
- **완료 조건:** 환영 메일 실제 수신 확인, 영수증 이메일 수신 확인

---

### T-099: 무료 체험(Trial) 시스템 구현
- **담당:** 백엔드
- **참조:** `기획서 섹션 15.6 (Trial 시스템)`
- **작업 내용:**
  - [x] 테넌트 생성 시 Trial 구독 자동 생성 (14일, STANDARD 기능)
  - [x] Trial 기간 중 카드 등록 없이 전 기능 사용 가능
  - [x] Trial D-3 알림 Celery 태스크 (notify_trial_ending)
  - [x] Trial 종료 처리 (카드 O→ACTIVE+결제 / 카드 X→SUSPENDED+차단)
  - [x] `GET /api/v1/billing/trial-status` — 체험 남은 일수 반환
  - [x] 관리자 페이지 상단에 Trial 남은 일수 배너 표시 (TrialBanner)
- **완료 조건:** 신규 테넌트 생성 → 14일 Trial → 종료 시 접근 차단 시나리오 테스트

---

### T-100: 커스텀 도메인 서비스 구현
- **담당:** 백엔드/인프라
- **참조:** `기획서 섹션 15.3 (커스텀 도메인 자동화)`
- **작업 내용:**
  - [x] `app/services/domain.py` (domain_mode=test stub)
    - `verify_dns(domain, expected_cname)` — DNS CNAME 전파 확인 (dnspython)
    - `issue_ssl_certificate(domain)` — Let's Encrypt SSL 발급 (certbot subprocess)
    - `add_nginx_config(domain, tenant_slug)` — Nginx 가상 호스트 추가
    - `remove_nginx_config(domain)` — Nginx 설정 제거
    - `renew_ssl_certificate(domain)` — SSL 갱신
  - [x] `app/api/v1/endpoints/domain.py`
    - `POST /api/v1/domain/register` — 커스텀 도메인 등록 신청
    - `GET  /api/v1/domain/status` — 도메인 연결 상태 확인
    - `POST /api/v1/domain/verify` — DNS 전파 수동 확인
    - `DELETE /api/v1/domain` — 도메인 연결 해제
  - [x] `app/api/super/endpoints/domains.py`
    - `GET  /api/super/v1/domains` — 전체 도메인 목록
    - `POST /api/super/v1/domains/{id}/ssl-renew` — SSL 수동 갱신
  - [x] DNS 확인 Celery 태스크 (poll_domain_dns, 60초 폴링, 최대 24시간)
  - [x] SSL 만료 D-30 자동 갱신 Celery Beat 태스크 (renew_expiring_ssl)
  - [x] 의존성 추가: `dnspython` (certbot은 subprocess)
- **완료 조건:** 실제 도메인으로 CNAME 설정 → 자동 DNS 확인 → SSL 발급 → 접속 성공

---

### T-101: 도메인 관리 UI 구현 (AD-08 탭)
- **담당:** 프론트엔드
- **참조:** `기획서 섹션 15.5 (AD-08 도메인 탭)`
- **작업 내용:**
  - [x] `apps/admin/src/pages/BillingPage.tsx` 탭 확장 (4탭)
    - [구독 현황] 탭: 현재 플랜, 다음 결제일, 해지 버튼 + 사용량/AI/플랜비교
    - [결제 수단] 탭: 등록된 카드 표시, 카드 등록/변경
    - [결제 내역] 탭: 결제 이력 테이블, 영수증 링크
    - **[도메인] 탭**: 현재 도메인 상태, 커스텀 도메인 등록/변경
  - [x] 카드 등록 UI (RegisterCardModal → 백엔드 register-card 직접 호출; 토스 위젯 연동 지점 주석 명시)
  - [x] 도메인 연결 상태 실시간 확인 (30초 폴링)
    - PENDING → DNS_CHECKING → SSL_ISSUING → ACTIVE 단계 표시
  - [x] Trial 배너 컴포넌트 (T-099에서 구현 완료)
- **완료 조건:** 카드 등록 → 결제 내역 표시, 도메인 등록 → 상태 변화 실시간 표시

---

### T-102: 구독 해지 플로우 UI 구현
- **담당:** 프론트엔드
- **참조:** `기획서 섹션 15.7 (구독 해지 처리)`
- **작업 내용:**
  - [x] 해지 신청 다이얼로그 (CancelSubscriptionDialog)
    - 해지 사유 선택 (5가지 옵션)
    - "현재 기간까지 서비스 유지" 안내
    - "30일 후 데이터 완전 삭제" 경고
    - [해지 취소] [해지 확인] 버튼
  - [x] 해지 완료 후 재구독 CTA 배너 표시 (ReSubscribeBanner, CANCELLED)
  - [x] 구독 만료(SUSPENDED) 접속 시 → 만료 안내 페이지 + 재구독 버튼 (SubscriptionExpiredPage)
- **완료 조건:** 해지 신청 → 기간 종료 후 접근 차단 → 재구독 CTA 표시

---

### T-103: 슈퍼 어드민 결제 현황 UI (SA-06)
- **담당:** 프론트엔드
- **참조:** `기획서 섹션 15.5 (SA-06)`
- **작업 내용:**
  - [x] `apps/superadmin/src/pages/BillingOverviewPage.tsx` (+ 백엔드 `GET /api/super/v1/billing/overview`)
  - [x] 통계 카드 (MRR, 연체 수, 해지 수, 신규 수)
  - [x] 연체 테넌트 즉시 처리 (수동 결제, `POST /billing/manual-charge/{tenant_id}`)
  - [x] 환불 처리 API (`POST /billing/refund/{payment_id}`)
  - [x] MRR 추이 차트 (Recharts, T-093 revenue 재사용)
  - [x] 플랜별 테넌트 수 도넛 차트
- **완료 조건:** 결제 현황 정상 표시, 수동 결제 실행 가능

---

### T-104: 온보딩 자동화 통합 테스트
- **담당:** 전체
- **작업 내용:**
  - [x] 신규 테넌트 생성 → 환영 메일 수신 시나리오 E2E 테스트
  - [x] 카드 등록 → 자동 결제 → 영수증 수신 시나리오 테스트
  - [x] 결제 실패 → 재시도 → 3회 실패 → 서비스 중단 시나리오 테스트
  - [x] Trial → 만료 → 카드 등록 → ACTIVE 전환 시나리오 테스트
  - [x] 커스텀 도메인 등록 → DNS 확인 → SSL 발급 → 접속 확인 테스트
  - [x] 구독 해지 → 기간 종료 → 데이터 삭제 시나리오 테스트
  - (부수: 이미지 정리 테스트 순서 의존 flakiness 해소)
- **완료 조건:** 6개 시나리오 전체 통과

---

### T-105: SSL 자동 갱신 + 도메인 모니터링
- **담당:** 백엔드/인프라
- **작업 내용:**
  - [x] SSL 만료 D-30 자동 갱신 Celery Beat 태스크 (T-100 renew_expiring_ssl, 도메인별 처리)
  - [x] SSL 갱신 실패 시 슈퍼 어드민 긴급 알림 (이메일)
  - [x] `GET /api/super/v1/domains` 에 SSL 만료일 표시 (T-100 ssl_expires_at)
  - [x] 슈퍼 어드민 대시보드에 SSL 만료 예정 도메인 경고 위젯 (SslExpiringWidget)
- **완료 조건:** SSL 만료 30일 전 자동 갱신 실행 확인

---

### T-106: 결제 + 온보딩 보안 강화
- **담당:** 백엔드
- **작업 내용:**
  - [x] 토스페이먼츠 웹훅 HMAC-SHA256 서명 검증 (T-096 기구현)
  - [x] 빌링키 암호화 저장 (AES-256-GCM, 환경변수 키, enc:v1: 프리픽스)
  - [x] 결제 쓰기 API Rate Limiting (분당 5회: register-card/change-plan/cancel)
  - [x] 결제 이상 탐지 (동일 테넌트 60초 내 중복 결제 429 차단)
  - [x] PCI DSS 준수 확인 (모델·스키마에 카드번호·CVV 미저장 검증)
- **완료 조건:** 위변조 웹훅 요청 차단, 빌링키 암호화 저장 확인

---

## Phase 15: 테넌트 사이트 방문자 인증

> **목표:** 테넌트 홈페이지 방문자(고객)용 회원 체계 완성 — 로그인 / 회원가입 / 이메일 찾기 / 비밀번호 찾기 / 마이페이지 / 회원 탈퇴
> **예상 소요:** 6일
> **선행 조건:** T-020 (공개 사이트 API), T-031 (SMS 발송), T-086 (기능 플래그), T-098 (이메일 발송) 완료
> **참조:** `기획서 섹션 16 전체` (특히 16.0 기존 기획과의 정합 규칙)

---

### T-107: 방문자 회원 DB 스키마 + 마이그레이션 ✅
- **담당:** 백엔드
- **참조:** `기획서 섹션 16.9 (DB 스키마)`
- **작업 내용:**
  - [x] `app/models/site_member.py` — SiteMember, MemberReservation, PhoneVerification, MemberPasswordResetToken 모델
  - [x] `inquiries.member_id` (nullable FK → site_members) 컬럼 추가
  - [x] Alembic 마이그레이션 생성 및 적용 (4개 테이블 + RLS 정책 + 인덱스)
  - [x] `app/schemas/site_member.py` — 가입/로그인/내 정보/알림 설정/예약 Pydantic 스키마
  - [x] `scripts/seed.py`에 테스트용 방문자 회원·예약 데이터 추가 (업종별 1명 이상)
- **완료 조건:** `alembic upgrade head` / `downgrade -1` 성공, 다른 테넌트 회원 조회 시 RLS 로 0건
- **결과:** 커밋 `f979fe2`·`b925e1c`·`51d3071` (feat/T-107, feat/T-125 기준) — 마이그레이션 0019, 테스트 19건 추가 (백엔드 522건 통과 · 커버리지 78%). 기획서 16.9 대비 변경: phone_verifications · member_password_reset_tokens 에 tenant_id NOT NULL + RLS, 이메일·소셜 유니크는 탈퇴 제외 부분 인덱스(#22), 알림 설정용 notify_reservation_confirmed/cancelled 컬럼 추가, 토큰 컬럼 token_hash(SHA-256). 시드: test-tenant 회원 3명(이메일 hong@example.com / member1234 · 카카오 · 네이버 — `.test` 도메인은 이메일 검증에서 거부돼 T-108 에서 수정) + 예약 4건(MEDICAL·LODGING·GENERAL)
- ⚠️ **발견:** 로컬·테스트 DB 접속 계정 `cms_user` 가 슈퍼유저(BYPASSRLS)라 앱 전체에서 RLS 가 실제로는 적용되지 않음 (격리는 서비스 쿼리의 tenant_id 조건에 의존). T-107 테스트는 일반 권한 역할로 바꿔 정책을 검증. 운영은 일반 권한 앱 계정 분리 필요 — 별도 태스크 제안

---

### T-108: 방문자 인증 서비스 + API (가입·로그인) ✅
- **담당:** 백엔드
- **참조:** `기획서 섹션 16.3, 16.4, 16.10, 16.11`
- **작업 내용:**
  - [x] `app/services/member_auth.py` — 가입, 로그인, 로그아웃, 토큰 갱신, 이메일 중복 확인
  - [x] `app/api/public/member_auth.py` — `POST /auth/register`, `/auth/login`, `/auth/logout`, `/auth/refresh`, `GET /auth/check-email`
  - [x] JWT `role=SITE_MEMBER` 발급 + `member_refresh_token` 쿠키 (테넌트 호스트 한정)
  - [x] `get_current_member` 의존성 — 어드민 API 에 방문자 토큰 사용 시 403 (반대도 동일)
  - [x] 연속 실패 5회 → 30분 잠금 (`ACCOUNT_LOCKED`, 남은 시간 응답), 인증 API IP당 10회/분 Rate Limit
  - [x] 가입 성공 시 환영 메일 + `SMS_NOTIFICATION=Y` 테넌트는 관리자에게 신규 회원 알림톡
- **완료 조건:** 가입 → 자동 로그인 → 토큰 갱신 → 로그아웃 동작, 잠금·Rate Limit 동작
- **결과:** 커밋 `c535ff7`·`b6ec3d1`·`0018294`·`0677990` (feat/T-108, feat/T-107 기준) — 마이그레이션 0020(`phone_verifications.used_at`), 테스트 24건 추가 (백엔드 546건 통과 · 커버리지 78%). 실제 HTTP(데모 DB)로 가입 → refresh → 어드민 API 403 → 로그아웃 → refresh 401 → 시드 회원 로그인 확인. 오픈 이슈 #22 옵션 A(즉시 재가입) 결정. 방문자 API 만 공통 에러 형식(5.1) 적용 — 기존 API 의 `{"detail": ...}` 형식은 그대로 (별도 정리 필요). 남은 연동: 휴대폰 인증 발송·확인 API(T-109), `SITE_MEMBER` 기능 플래그 검사(T-115)

---

### T-109: 휴대폰 인증 + 이메일 찾기 + 비밀번호 재설정 API ✅
- **담당:** 백엔드
- **참조:** `기획서 섹션 16.5, 16.6, 16.11`
- **작업 내용:**
  - [x] `POST /auth/phone/send`, `/auth/phone/verify` — 6자리 코드, 3분 만료, 1일 5회 제한 (purpose: REGISTER / FIND_EMAIL / RESET_PW)
  - [x] `POST /auth/find-email` — 휴대폰 인증 완료 시 마스킹 이메일 반환 (앞 2자리 외 `*`)
  - [x] `POST /auth/forgot-password` — 재설정 링크 메일 발송 (토큰 해시 저장, 30분, 1회용), 계정 유무와 무관하게 동일 응답
  - [x] `POST /auth/reset-password` — 새 비밀번호 저장 + 보안 알림 메일/문자, 만료·사용 토큰은 `TOKEN_EXPIRED`
- **완료 조건:** 인증 → 이메일 찾기, 링크 발송 → 재설정 → 재사용 차단 시나리오 통과
- **결과:** 커밋 `0f25e03`·`f454b77`·`7387fd0` (feat/T-109, feat/T-108 기준) — 마이그레이션 0021(`site_members.password_changed_at`), 테스트 24건 추가 (백엔드 570건 통과 · 커버리지 78%). 실제 HTTP(데모 DB)로 발송 → 재요청 429 → 오입력 → 확인 → 이메일 찾기 → 링크 확인 → 재설정 → 재사용 TOKEN_EXPIRED → 새 비밀번호 로그인 확인. 오픈 이슈 #21 옵션 A(SENS SMS) 결정. 추가: 재설정 후 이전 토큰 전부 거부, `GET /auth/reset-password/check`, 로컬 개발용 `debug_code`

---

### T-110: 소셜 로그인 (카카오 / 네이버) ✅
- **담당:** 백엔드 + 프론트엔드
- **참조:** `기획서 섹션 16.3 (소셜 신규 가입), 16.4 (소셜 로그인 플로우)`
- **작업 내용:**
  - [x] `POST /auth/social` — 인가 코드 서버 교환, 소셜 토큰은 클라이언트에 노출 금지
  - [x] 기존 회원 → 즉시 로그인 / 신규 → 휴대폰 인증 + 약관 동의 추가 정보 (`POST /auth/social/complete` — 화면은 T-113)
  - [x] 마이페이지 소셜 계정 연결/해제 API (`/members/me/social` — 화면은 T-114)
  - [x] 기능 플래그 `MEMBER_SOCIAL_LOGIN` OFF 시 API 403 (버튼 숨김은 T-113 화면에서)
- **완료 조건:** 카카오·네이버 각각 신규 가입 / 기존 로그인 / 계정 연결 동작
- **결과:** 커밋 `9ddc9f6`·`76514a6`·`0db0c76`·`df3710a` (feat/T-110, feat/T-109 기준) — 마이그레이션 0022(`member_social_accounts` + 기능 플래그 등록·기존 테넌트 켜기), 백엔드 테스트 21건(591건 통과 · 커버리지 78%) · 클라이언트 6건(166건 통과). 카카오·네이버 실제 API 응답 형태는 MockTransport 로, 브라우저 흐름(콜백 → 추가 정보 이동 / 기존 회원 로그인 → refresh 쿠키)은 stub 모드로 확인. **실제 카카오·네이버 연동 확인은 개발자 앱 키 발급 후** (`SOCIAL_MODE=live` + 키 + 콘솔에 `SOCIAL_REDIRECT_URI` 등록). 오픈 이슈 #24 옵션 A(운영사 공용 앱) 결정

---

### T-111: 마이페이지 + 회원 탈퇴 API ✅
- **담당:** 백엔드
- **참조:** `기획서 섹션 16.7, 16.8, 16.10`
- **작업 내용:**
  - [x] `GET/PATCH /members/me` (이메일 변경 불가), `PATCH /members/me/password`, `PATCH /members/me/notification`
  - [x] `GET /members/reservations` — 상태·기간 필터, 업종별 `detail` 포함 / `POST /members/reservations/{id}/cancel`
  - [x] `GET /members/inquiries` — AD-04 문의와 `member_id` 로 연동, 답변 상태 포함
  - [x] `DELETE /members/me` — 비밀번호 확인(소셜 가입자 생략), 진행 중 예약 있으면 `ACTIVE_RESERVATION_EXISTS`, 소프트 삭제 + 탈퇴 안내 발송
- **완료 조건:** 내 정보 수정·알림 설정·예약 취소·탈퇴 동작, 탈퇴 회원 로그인 불가
  - [x] (추가) 로그인한 방문자의 문의 · 상담 글 · 예약 접수에 `member_id` 기록, 예약은 `member_reservations` 생성 (업종별 유형)
- **결과:** 커밋 `0e33765`·`205840a`·`e67ef39` (feat/T-111, feat/T-110 기준) — 마이그레이션 0023(`withdrawal_reason`), 테스트 16건 추가 (백엔드 607건 통과 · 커버리지 78%). 실제 HTTP(데모 DB)로 내 정보 · 예약(업종별 detail) · 문의 · 알림 설정 · 탈퇴(비밀번호 오류 401 / 진행 중 예약 409) 확인. 탈퇴 시 개인정보 즉시 익명화(개인정보보호법 — 법무 확인 권장), 예약 · 소셜 연결 소프트 삭제, 문의는 연결만 해제. 소셜 가입자 첫 비밀번호 · 연락처 변경은 휴대폰 인증(MYPAGE). 관리자 예약 확정 · 완료 처리는 T-115

---

### T-112: 방문자 인증 API 테스트 ✅
- **담당:** 백엔드
- **참조:** `CLAUDE.md 섹션 12.5`
- **작업 내용:**
  - [x] `tests/test_member_auth.py` — 가입·로그인·잠금·토큰 갱신·Rate Limit
  - [x] `tests/test_member_recovery.py` — 휴대폰 인증 만료/횟수, 이메일 찾기, 재설정 토큰 만료/재사용
  - [x] `tests/test_member_mypage.py` — 내 정보·알림·예약·문의·탈퇴
  - [x] 테넌트 격리 검증 — A 테넌트 회원 토큰으로 B 테넌트 API 접근 시 403, 같은 이메일 테넌트별 가입 허용
  - [x] 방문자 토큰 ↔ 어드민 API 상호 차단 검증
- **완료 조건:** 전체 통과, 커버리지 70% 이상 유지
- **결과:** 커밋 `0140672`·`85bc700` (feat/T-112, feat/T-111 기준) — 방문자 인증 테스트 총 169건 (T-107~T-111 에서 기능별로 작성한 88건 + 격리 매트릭스 81건), 백엔드 688건 통과. 매트릭스: 방문자 API 14개 × (토큰 없음 401 · 어드민 토큰 403 · 다른 테넌트 토큰 403), 어드민 · 슈퍼 어드민 GET API 31개에 방문자 토큰 거부, refresh 쿠키 상호 차단, 같은 이메일 3개 테넌트 가입 · 한 곳 탈퇴 독립. 플랜 한도 항목은 방문자 API 에 해당 없음
- ⚠️ **발견 · 수정:** 커버리지 설정에 greenlet 추적이 없어 SQLAlchemy async 이후 줄이 미실행으로 집계되고 있었음 → `[tool.coverage.run] concurrency = ["greenlet", "thread"]` 추가. **실제 전체 커버리지 93% (기존 표시 78%)**, 방문자 모듈 전부 91% 이상

---

### T-113: 홈페이지 방문자 인증 화면 (apps/client) ✅
- **담당:** 프론트엔드
- **참조:** `기획서 섹션 16.3 ~ 16.6`, 목업 `docs/mockups/design-templates/dyna/` (T-116)
- **작업 내용:**
  - [x] `apps/client/lib/memberStore.ts` — 방문자 전용 Zustand 스토어 (어드민 authStore 와 분리)
  - [x] `app/[tenant_slug]/member/login`, `join`, `find-email`, `find-password`, `reset-password` 페이지
  - [x] react-hook-form + zod 검증 (16.3 검증 규칙), 이메일 중복 1초 디바운스, 비밀번호 강도 표시
  - [x] 휴대폰 인증 컴포넌트 (발송 → 3분 타이머 → 확인), 재발송 60초 쿨다운
  - [x] 로그인 잠금 시 버튼 비활성화 + 남은 시간 카운트다운
  - [x] 성공 시 이전 페이지 또는 마이페이지 이동, 헤더에 로그인/마이페이지 메뉴 전환
  - [x] Vitest 테스트 (렌더링·검증 메시지·API 성공/실패)
  - [x] (T-110 연동) 로그인·가입 화면 카카오·네이버 버튼 — `fetchSocialAuthorizeUrl` 로 이동, `MEMBER_SOCIAL_LOGIN` OFF 면 숨김
  - [x] (T-110 연동) `/{slug}/member/join-social` 추가 정보 화면 — 콜백이 sessionStorage(`member_social_signup`)에 넣은 값으로 휴대폰 인증 + 약관 → `POST /auth/social/complete` (`email_required` 면 이메일 입력)
- **완료 조건:** 가입 → 로그인 → 이메일 찾기 → 비밀번호 재설정 흐름 E2E 통과
- **결과:** 커밋 `49dcc4c`·`c6d56d4`·`c376376`·`d5115e5` (feat/T-113, feat/T-112 기준) — 화면 6종(login · join · join-social · find-email · find-password · reset-password), 클라이언트 테스트 30건 추가(196건 통과) · 백엔드 690건 통과. Playwright E2E(데모 DB · 실제 서버): 가입(휴대폰 인증) → 자동 로그인 → 헤더 마이페이지/로그아웃 전환(dyna 헤더) → 새로고침 후 유지 → 로그아웃 → 로그인(next 이동) → 이메일 찾기 → 비밀번호 찾기 → 재설정 → 링크 재사용 차단 → 새 비밀번호 로그인 → 5회 실패 잠금 카운트다운 확인. 추가 API: `GET /auth/options`(소셜 버튼 노출), 개발용 `debug_reset_url`. 회원 화면은 모든 테넌트 공통 Tailwind 화면 — dyna 목업 디자인 적용은 T-124. 로그인 후 기본 이동(마이페이지)은 T-114 에서 화면 추가

---

### T-114: 마이페이지 + 회원 탈퇴 UI (apps/client) ✅
- **담당:** 프론트엔드
- **참조:** `기획서 섹션 16.7, 16.8`
- **작업 내용:**
  - [x] `app/[tenant_slug]/member/mypage` — 탭: 내 예약 / 문의 내역 / 알림 설정 / 내 정보 (기능 플래그로 탭 동적 렌더링)
  - [x] 내 예약 — 병원(일시·진료과·초진/재진) / 펜션(기간·객실·인원·금액) 카드 분기, 상태 배지 4종, 예약 취소
  - [x] 문의 내역 — 답변 대기/완료 배지, 상세 보기
  - [x] 알림 설정 — 토글 즉시 저장 (낙관적 업데이트)
  - [x] 내 정보 — 이름·연락처·생년월일 수정, 비밀번호 변경, 소셜 계정 연결
  - [x] `app/[tenant_slug]/member/withdraw` — 삭제 데이터 안내, 사유 선택, 비밀번호 확인, 진행 중 예약 차단 안내
  - [x] Vitest 테스트
- **완료 조건:** 업종별(HOSPITAL / PENSION / STARTUP) 탭 구성 차이 확인, 탈퇴 후 자동 로그아웃
- **결과:** 커밋 `6b0d8ce`·`720f512`·`80725c5`·`3a9bcae` (feat/T-114, feat/T-113 기준) — 클라이언트 테스트 26건 추가(222건 통과) · 백엔드 694건 통과. Playwright E2E(데모 DB): 업종 HOSPITAL · PENSION → 탭 4개(내 예약 포함, 병원 · 펜션 카드), STARTUP → 탭 3개 + 예약 알림 항목 숨김 / 비로그인 마이페이지 → 로그인(next) / 알림 토글 즉시 저장 · 새로고침 유지 / 문의 상세 답변 / 이름 수정 / 탈퇴 → 진행 중 예약 차단 → 예약 취소 → 탈퇴 완료 화면 + 자동 로그아웃(헤더 전환 · refresh 401 · 로그인 401). 예약 탭 노출은 지금은 업종 기준(`/auth/options.reservations`) — T-115 에서 `MEMBER_RESERVATION` 플래그로 교체
- ⚠️ **E2E 에서 발견 · 수정:** 탈퇴 성공 직후 세션 정리 → 로그인 확인 컴포넌트가 로그인 화면으로 먼저 이동해 완료 화면이 안 보이던 문제 (Zustand 갱신이 즉시 다시 그려짐). 완료 화면을 로그인 확인 밖으로 옮기고, 화면 전환 후 세션 정리 + 회귀 테스트 추가

---

### T-114-A: 회원 화면 테스트 간헐 실패 수정 + 카운트다운 정확도 ★신규 ✅
- **담당:** 프론트엔드
- **작업 내용:**
  - [x] 원인 재현: 홈페이지 테스트를 다른 앱 테스트와 동시에 돌리면(CI frontend 단계 `pnpm -r test` 와 같은 상황) 10번 중 4번 실패 — 탈퇴 · 휴대폰 인증 타이머 · 로그인 · 가입 화면 테스트
  - [x] `hooks/useCountdown.ts` — 1초마다 다음 타이머를 거는 방식 → 끝나는 시각 기준으로 (인증 3분 · 재발송 60초 · 잠금). 백그라운드 탭에서 타이머가 늦춰지면 실제보다 늦게 줄던 문제도 해결
  - [x] 타이머 테스트 — 1초씩 수백 번 렌더하던 것을 한 번에 시계를 앞당기도록 (5초 제한 초과 → 뒤 테스트까지 연쇄 실패하던 원인)
  - [x] 탈퇴 테스트 — 세션은 완료 화면 직후(effect)에 비우는 설계라 화면이 보인 순간에는 아직일 수 있음 → 비워질 때까지 기다림 (제품 동작은 정상)
  - [x] 테스트 공통 대기 1초 → 3초, 테스트 하나 제한 5초 → 15초 (바쁜 CI 대비)
- **테스트:** client 4 (카운트다운 — 백그라운드 탭 포함) / 같은 부하 조건 10번 반복 실패 4 → 0
- **완료 조건:** 앱 테스트를 동시에 돌려도 회원 화면 테스트가 실패하지 않음 ✅

---

### T-115: 기능 플래그 + 관리자 연동 ✅
- **담당:** 전체
- **참조:** `기획서 섹션 16.0, 16.2`, `기획서 섹션 14.3`
- **작업 내용:**
  - [x] 기능 플래그 키 `SITE_MEMBER`, `MEMBER_SOCIAL_LOGIN`, `MEMBER_RESERVATION` 시드 + `TEMPLATE_TYPE` 별 기본값
  - [x] (T-114 연동) `/auth/options.reservations` 를 업종 기준 → `MEMBER_RESERVATION` 플래그로 교체 (클라이언트 변경 없음)
  - [x] 슈퍼 어드민 SA-04 에서 테넌트별 ON/OFF
  - [x] AD-04 문의 목록에 회원/비회원 표시 + 회원 정보 보기
  - [x] AD-01 대시보드에 신규 회원 수 카드
  - [x] (T-111 연동) AD-04 에서 회원 예약 상태 변경 (대기 → 확정 → 완료, 관리자 취소) — `member_reservations.status` 와 문의 상태 동기화, 확정 · 취소 시 회원 알림 설정(`notify_reservation_*`)에 따라 문자/메일
  - [x] (T-111 연동) AD-04 문의 목록에 회원 여부 배지 (`inquiries.member_id`)
- **완료 조건:** 플래그 OFF 테넌트는 회원 메뉴·API 모두 비활성
  - [x] (추가) 테넌트 생성 시 기본 기능 켜기 — 기존에는 시드만 켜고 슈퍼 어드민이 만든 테넌트는 모든 기능 OFF 였음 (default_enabled · 요금제 · 업종)
  - [x] (추가) 홈페이지 접수 폼(예약 · 상담 · 문의)이 로그인 회원 토큰을 보내도록 — T-111 회원 연결이 실제로 동작하게
- **결과:** 커밋 `d4f8b00`·`8d942bb`·`db6b72c`·`1191d14`·`782be0d`·`1b9ffea` (feat/T-115, feat/T-114 기준) — 마이그레이션 0024, 백엔드 707건(신규 13 · 93%) · 관리자 126건 · 슈퍼어드민 49건 · 클라이언트 230건 통과. E2E(데모 DB · 실제 서버 · 슈퍼어드민 API · 관리자 화면): SITE_MEMBER OFF → 홈페이지 회원 메뉴 숨김 · /member/* 404 · 방문자 API 403 → ON 복구 / 회원이 홈페이지 예약 폼 제출(회원 토큰) → 내 예약 대기중 → 관리자 AD-04 회원 배지 · 회원 정보 · 예약 확정 → 마이페이지 확정 → 완료 처리 / 대시보드 신규 회원 카드
- ⚠️ **E2E 에서 발견 · 수정:** ① 회원 화면 404 가 스트리밍 때문에 HTTP 200 → 미들웨어에서 404 (경량 API 에 `member_enabled`) ② 관리자 예약 처리 후 상세의 "상태 변경" 선택이 이전 값(대기)으로 남아 저장 시 되돌아가던 문제 → 처리 결과로 상태 · 메모 동기화 (+ 라벨 접근성 연결) ③ 홈페이지 접수 폼이 회원 토큰을 안 보내 회원 연결이 안 되던 문제

---

### T-116: 방문자 인증 HTML 목업 (docs/mockups) ✅
- **담당:** 프론트엔드(퍼블리싱)
- **참조:** `기획서 섹션 16.3 ~ 16.8`
- **작업 내용:**
  - [x] 로그인 — 이메일 로그인, 비밀번호 보기, 로그인 상태 유지, 소셜 버튼, 이메일/비밀번호 찾기 링크
  - [x] 회원가입 — 간편 가입, 이메일 중복 확인, 비밀번호 조건 표시, 휴대폰 인증, 약관 동의
  - [x] 이메일 찾기 — 휴대폰 인증 → 마스킹 결과 / 결과 없음 화면
  - [x] 비밀번호 찾기 — 이메일 + 휴대폰 인증 → 발송 완료(재발송 60초) / 새 비밀번호 설정 / 만료 링크 화면
  - [x] 마이페이지 — 내 예약 / 문의 내역 / 알림 설정 / 내 정보 탭
  - [x] 회원 탈퇴 — 안내, 사유, 비밀번호 확인, 진행 중 예약 차단
  - [x] 1440 / 390 폭 확인, 가로 스크롤·콘솔 오류 없음
- **완료 조건:** 6개 화면 정적 목업에서 기획서 흐름 그대로 재현
---

## Phase 16: 코드형 템플릿 & 목업 이식

> **목표:** 템플릿별로 SCSS / Tailwind 를 골라 쓰는 코드형 템플릿 엔진을 만들고, 디자인 목업(`docs/mockups/design-templates/dyna`)을 첫 코드형 템플릿으로 테넌트 홈페이지에 입힌다. 처음 적용 시 템플릿 샘플 문구·이미지로 시작한다.
> **예상 소요:** 8일
> **선행 조건:** Phase 8 (템플릿 시스템), Phase 9 (인라인 편집) 완료 / 회원 화면은 T-113·T-114 와 함께 진행
> **참조:** `기획서 섹션 11.7 ~ 11.11`
> **원칙:** 목업 폴더(`docs/mockups/design-templates/dyna`)는 디자인 원본 — **읽기만 하고 수정하지 않는다.** 필요한 SCSS·이미지는 `apps/client` 로 복사해서 쓴다.

---

### T-117: 템플릿 DB · API 확장 ✅
- **담당:** 백엔드
- **참조:** `기획서 섹션 11.10`
- **작업 내용:**
  - [x] Alembic 마이그레이션 — `templates`(renderer · styling · version · sample_content · updated_at), `sections.page_key`, `section_settings.is_sample`, `template_change_history.content_snapshot`, 인덱스
  - [x] `SectionType` 추가 (HERO_SLIDER · VIDEO_PLAYLIST · NOTICE_LATEST · SUB_HERO · CONTENT_BLOCK · HISTORY_TIMELINE · BOARD) — 백엔드 enum + `packages/types`
  - [x] `POST /templates/apply` — `content_mode: keep | replace_with_sample`, 교체 전 콘텐츠 스냅샷, 롤백 시 콘텐츠 복원
  - [x] `GET /templates` 에 code · renderer · styling · version, 공개 사이트 API 섹션에 `page_key` (페이지 쿼리 대신 — 캐시 키 유지)
  - [x] 섹션 저장 시 `is_sample=false` 갱신
  - [x] pytest — apply keep / replace / rollback, page_key 조회, RLS 격리
- **완료 조건:** 마이그레이션 up/down 성공, 테스트 통과, 기존 테마형 템플릿 동작 변화 없음
- **결과:** 커밋 `39fbe88` (feat/T-117) — 마이그레이션 0017 테스트 DB up/down/up 확인, pytest 전체 480건 + 신규 12건 통과(커버리지 77.9%), 시드에 TPL_DYNA 추가. 개발 DB(cms_db)에는 아직 미적용

---

### T-118: 템플릿 엔진 — 레지스트리 · 매니페스트 · 공통 계약 ✅
- **담당:** 프론트엔드
- **참조:** `기획서 섹션 11.7`
- **작업 내용:**
  - [x] `packages/types` — `TemplateManifest`, `TemplatePage`
  - [x] `apps/client/templates/registry.ts` — 템플릿 키 → 매니페스트 + 동적 import (템플릿별 청크 분리)
  - [x] `templates/shared/contracts.ts` — 섹션·페이지 props 계약, Editable 래퍼 재사용
  - [x] `[tenant_slug]` 렌더링 분기 — `renderer: 'theme'` 은 기존 SectionRenderer, `'code'` 는 템플릿 전용 컴포넌트
  - [x] 페이지 루트에 `data-template="{key}"` 렌더링
  - [x] Vitest — 레지스트리 조회, 미지원 섹션 생략, 테마형 회귀 없음
- **완료 조건:** 빈 코드형 템플릿(테스트용)으로 렌더링 분기 동작, 기존 6종 화면 변화 없음
- **결과:** 커밋 `db86477` — Vitest 15건. 미리보기 `/{slug}/preview?tpl=TPL_DYNA` 로 확인 가능 (테넌트 template_id 연동은 T-117)

---

### T-119: SCSS 파이프라인 + 스타일 격리 ✅
- **담당:** 프론트엔드
- **참조:** `기획서 섹션 11.7 (스타일 격리 · 스타일링 규칙)`, 오픈 이슈 #26
- **작업 내용:**
  - [x] `sass` 의존성 추가, Next SCSS 설정
  - [x] CSS 레이어 순서 고정 (`@layer base` → `components` → `template` → `utilities`)
  - [x] 템플릿 SCSS 를 `[data-template]` 루트로 스코프하는 규칙 + stylelint 설정
  - [x] 두 템플릿(SCSS 1 · Tailwind 1)을 연달아 열어도 스타일이 섞이지 않는지 Playwright 확인 (테마형 Tailwind 테넌트 화면 변화 없음 확인 + 스코프·레이어·이름 충돌 자동 검사 테스트)
  - [x] CLAUDE.md 스타일 규칙 반영 확인 (템플릿 SCSS 허용 범위)
- **완료 조건:** SCSS 템플릿·Tailwind 템플릿 공존, 서로 스타일 영향 0, 빌드·린트 통과
- **결과:** 커밋 `8caa590` (+ 검사 테스트는 T-121 커밋). ⚠️ 오픈 이슈 #26 — Next 동적 import 로는 템플릿 CSS·JS 가 다른 테넌트 페이지에도 함께 내려옴 (화면 영향은 없음, 용량만). 분리 방식 재결정 필요 → T-125

---

### T-120: 샘플 콘텐츠 시스템 ✅
- **담당:** 백엔드 + 프론트엔드
- **참조:** `기획서 섹션 11.8`
- **작업 내용:**
  - [x] `templates/{key}/sample-content.json`(원본) → 백엔드 `app/data/templates/{code}.json` → 시드가 `templates.sample_content` 동기화 (불일치 시 pytest 실패)
  - [x] 샘플 이미지 공용 스토리지 업로드 스크립트 (`templates/{key}/{version}/…`) — `scripts/upload_template_assets.py` (동일 파일 건너뜀 · `--dry-run` · `templates/*` 공개 읽기 정책), `TEMPLATE_ASSET_BASE_URL` 설정 시 샘플 복사부터 공용 주소 참조 (기존 테넌트 주소 유지)
  - [ ] ⏸ `SOURCES.md` 이미지 출처 · 라이선스 확인 (사용자) — unsplash 9장은 확인됨, 메인 이미지 14장 · 아이콘 · 로고는 '확인 필요'. 확인 전에는 스크립트가 업로드 거부 (개발 환경만 `--allow-unverified`) → **운영 배포 전 필수**
  - [x] 테넌트 생성(슈퍼 어드민 '시작 템플릿') · 템플릿 적용 시 샘플 복사 (`is_sample=true`), 콘텐츠 유지 적용 시 없는 섹션만 채움
  - [x] AD-06 템플릿 변경 모달 — "내 콘텐츠 유지(기본) / 샘플로 교체" 선택 + 교체 경고
  - [x] AD-02 · 인라인 편집 툴바 '샘플' 배지, AD-01 "샘플 n개 남음" 카드
  - [x] 테스트 — 복사 · 유지 · 교체 · 롤백 / 공용 샘플 이미지 삭제 · 덮어쓰기 불가 (업로드 · 삭제 · 고아 파일 정리 모두 `templates/` 차단)
- **완료 조건:** 새 테넌트가 템플릿 샘플로 완성된 홈페이지에서 시작, 수정한 값은 샘플 표시 해제
- **진행 (1차):** 커밋 `c6999f4`·`c61a33e`·`836b01e`·`cdabccd` (feat/T-120) — 완료 조건 충족. 공용 스토리지 업로드·이미지 출처 확인만 남음 (운영 배포 전)
- **결과 (2차):** 커밋 `3dec727`·`1b99a6b` (feat/T-120) — 백엔드 734건 통과 · 커버리지 93.5% · ruff 통과 (mypy 는 개발 의존성에 없어 미실행). 로컬 MinIO 실제 업로드 30개(재실행 시 30개 건너뜀), 샘플 JSON 이미지 28개 모두 공용 주소 익명 GET 200 · `Cache-Control: immutable`. 함께 수정: 자정 직후(00:00~00:44 KST) 실패하던 휴대폰 발송 한도 테스트 (T-109). 발견 사항: 테넌트 업로드 경로(`{tenant_id}/…`)는 버킷 정책상 익명 읽기 403 — 공개 정책은 `public/*` · `templates/*` 만 (별도 확인 필요)

---

### T-121: 목업 이식 ① 공통 레이아웃 + 메인 섹션 ✅
- **담당:** 프론트엔드
- **참조:** 목업 `_template.html`, `components/header·footer·quick-menu`, `components/sections/*`
- **작업 내용:**
  - [x] `templates/dyna/` 생성 — manifest(`renderer: code`, `styling: scss`), 토큰을 `theme.ts` 변수로 연결
  - [x] 목업 SCSS(`_tokens` · `_mixins` · `_base` · 블록별) 복사 후 `[data-template]` 스코프로 정리
  - [x] Header(GNB · 모바일 메뉴 · 계정 링크) · Footer · QuickMenu
  - [x] 메인 섹션 5종 — HeroSlider(Swiper) · BrandIntro · ServiceCards · VideoPlaylist · NoticeLatest (GSAP 스크롤 애니메이션 포함)
  - [x] 텍스트·이미지 Editable 래핑, 섹션 settings 키 정의 (제목·설명 등 단일 값만 인라인 편집 — 슬라이드·카드 등 목록과 이미지는 관리자 AD-02 편집)
  - [x] 샘플 콘텐츠 — 목업 문구·이미지 그대로
- **완료 조건:** `/{slug}` 메인이 목업과 동일 (1440 / 390 스크린샷 비교), 인라인 편집으로 문구·이미지 변경 가능
- **결과:** 커밋 `48f6985` — 목업 대비 1440 / 390 스크린샷 일치, 가로 스크롤·콘솔 오류 0, Vitest 9건 + 스타일 검사 5건
- **남은 일:** 섹션 순서 바꾸기·숨기기 컨트롤(SectionControls)은 코드형 미적용 / 샘플 이미지 출처 확인 (`public/templates/dyna/1.0.0/SOURCES.md`) / Typekit 서체 도메인 등록

---

### T-122: 목업 이식 ② 서브 페이지 ✅
- **담당:** 프론트엔드
- **참조:** 목업 `about*.html`, `business.html`, `components/sub/*`, `기획서 섹션 11.9`
- **작업 내용:**
  - [x] 서브 페이지 라우트 `/{slug}/[page]` + 매니페스트 `pages` 기반 메뉴·하위 탭·브레드크럼
  - [x] SubHero(이미지형 · 텍스트형) · SubNav · 콘텐츠 블록(media-row · split-story · strength-list · area-rows · banner-split · criteria-cards · value-circles · milestone-split · photo-gallery) · HistoryTimeline · 오시는 길(MAP)
  - [x] 페이지별 샘플 콘텐츠 (소개 · 연혁 · 오시는 길 · 사업 소개)
- **완료 조건:** 서브 4개 페이지가 목업과 동일, 각 블록 문구·이미지 편집 가능
- **결과:** 커밋 `5cb97a0` (feat/T-122) — 1440·390 에서 섹션별 높이가 목업과 일치, 테스트 15건 추가(클라이언트 140건 통과). 제목·설명 등 단일 값은 인라인 편집, 문단·목록·이미지는 관리자 AD-02 편집. 실제 라우트의 없는 페이지는 404 화면이지만 HTTP 상태는 200 (기존 loading.tsx 스트리밍 동작 — T-125 점검)

---

### T-123: 목업 이식 ③ 공지 · 상담 · 예약 페이지 ✅
- **담당:** 프론트엔드 + 백엔드
- **참조:** 목업 `notice*.html`, `consult*.html`, `reservation.html`, 오픈 이슈 #27
- **작업 내용:**
  - [x] 공지 목록 · 상세 (검색 · 페이지 이동) — 데이터 저장 방식은 오픈 이슈 #27 결정에 따름
  - [x] 온라인 상담 목록 · 상세 · 글쓰기 — 문의 API(5.5) 연동, 비밀글, 답변 표시 (AD-04 답변 연동)
  - [x] 온라인 예약 신청 — 문의 API(예약 유형) 연동, reCAPTCHA(T-051) 재사용
  - [x] 목업 검사 규칙 이식 (필수 순서·짧음·형식 문구 동일 — 폼이 단순해 react-hook-form 대신 공용 검사 함수)
- **완료 조건:** 상담·예약 접수가 관리자 AD-04 에 들어오고 답변이 상세 화면에 표시
- **결과:** 커밋 `f82f498`·`18366f1`·`c892aec` (feat/T-123) — 마이그레이션 0018, 백엔드 테스트 501건·클라이언트 153건·관리자 116건 통과. 공지·상담 목록·상세는 목업과 섹션 높이 일치, 글쓰기·예약 폼은 보안문자 칸만큼(약 100px) 짧음 (reCAPTCHA 로 대체)

---

### T-124: 목업 이식 ④ 회원 화면 스타일 적용 ✅
- **담당:** 프론트엔드
- **참조:** 목업 `login · join · join-social · find-email · find-pw · reset-pw · mypage · withdraw`, T-113 · T-114
- **작업 내용:**
  - [x] T-113 · T-114 의 방문자 인증 화면 로직을 dyna 템플릿 마크업·SCSS(member-form · mypage)로 렌더링 — `templates/dyna/components/member/*`, SCSS `sub/_member-form` · `sub/_mypage` 이식
  - [x] 테마형 템플릿용 기본(Tailwind) 회원 화면과 같은 로직 공유 (화면만 템플릿별) — headless 훅 `hooks/member/useMemberForms.ts` · `useMypage.ts` 로 분리, 공통 화면도 같은 훅 사용 (마크업 변경 없음)
- **완료 조건:** dyna 테넌트의 회원 화면 8종이 목업과 동일하고 실제 API 로 동작
- **결과:** 커밋 `abeb111`·`1168053`·`db4e587` (feat/T-124, feat/T-115 기준) — 클라이언트 테스트 242건 통과(신규 11건 + 미들웨어 갱신), lint · type-check · build 통과. 미들웨어가 `MEMBER_SCREEN_TEMPLATES`(dyna) 테넌트의 `/{slug}/member/{page}` 를 템플릿 라우트로 rewrite (그 외 템플릿은 공통 화면 유지), 회원 화면은 noindex · 편집 툴바 없음. Playwright 시각 비교(목업 vs 실제, 1440 / 390, `main` 높이): find-email · find-password · reset(만료) · join-social · 마이페이지(알림 · 내 정보 · 예약) · withdraw 동일, 가로 스크롤 0. 의도된 차이: 로그인 목업의 데모 안내 줄 제거(−65px), 회원가입에 SNS 가입 버튼 추가(기획서 16.3, +130px), 오류 문구는 기획서 기준, 문의 내역은 상세 링크 대신 펼침. E2E(데모 DB · 실제 API): 빈 제출 오류 → 비밀번호 조건 3개 → 휴대폰 인증 타이머 → 전체 동의 → 가입 → 마이페이지 "안녕하세요, 이병원 님" · 헤더 전환 → 탈퇴 동의 누락 오류 → 탈퇴 완료 화면 유지 · 세션 표시 삭제

---

### T-125: 통합 검증 + 관리자 연동 ✅
- **담당:** 전체
- **작업 내용:**
  - [x] AD-06 템플릿 목록에 dyna 추가 (썸네일 · 미리보기 · 코드형/스타일 방식 표시) — 카드 배지 "전용 디자인 · 서브 페이지 포함" · "샘플 문구·이미지 포함", 미리보기 주소는 템플릿 code 사용
  - [x] 템플릿 전환 시나리오 E2E — 테마형 ↔ 코드형, keep / replace_with_sample, 롤백 (데모 환경 실제 API · 화면 확인, 미들웨어 캐시 60초 후 반영)
  - [x] Playwright 시각 비교 — 목업 vs 실제 페이지 (1440 / 390), 가로 스크롤 · 콘솔 오류 0 — 7개 페이지 × 2 폭 14건 높이 동일
  - [x] 템플릿별 라우트 분기 (오픈 이슈 #26 결정) — 미들웨어가 테넌트 템플릿을 보고 `/{slug}` 를 템플릿 전용 내부 라우트로 rewrite, 템플릿 ID 는 캐시
  - [x] 성능 — 템플릿 청크만 로드되는지 확인 ✅, Lighthouse 성능 90 이상 (T-052 기준) — 메인 모바일 57 → 10회 중앙값 92 (84~95), 데스크톱 99. 서브 페이지 모바일 87~89 (소개 · 사업)
  - [x] 접근성 — 키보드 · 스크린리더 기본 점검 (T-044 기준) — Lighthouse 접근성 93~97. 남은 항목은 목업 디자인 자체(퀵메뉴 대비 3.03, 슬라이더 점 크기) — 디자인 변경 없이 보고만
- **완료 조건:** 전체 시나리오 통과, 목업과 시각 차이 허용 범위 내
- **결과:** 커밋 `0e8b50c`·`7d290db`·`3576b5e`·`26636a3` (feat/T-125) — 백엔드 503건·클라이언트 159건·관리자 119건·슈퍼어드민 48건 통과. 테마 테넌트 페이지에 dyna CSS·JS 0 (프로덕션 빌드 확인), 없는 페이지·`/tpl-*` 직접 접근 HTTP 404. 모바일 성능 미달 원인: 슬라이더 첫 화면 이미지 크기(LCP 6~8.6초)·웹폰트 — Typekit 킷 `font-display: swap` 변경(Adobe 킷 설정) 후 재측정 필요 (1차)
- **결과 (2차 — 모바일 성능):** 커밋 `136d711`·`6830d0a`·`6eb61e4` (feat/T-125) — 클라이언트 테스트 253건 · lint · type-check · stylelint · build 통과. 원인은 이미지가 아니라 첫 화면을 막는 CSS(약 480KB)였다: ① 루트 레이아웃의 Noto Sans KR @font-face(154KB)를 테마형 라우트에만 (`TenantShell` 분리) ② Remix Icon 쓰는 38개만 축소본(CSS 138KB→2KB, woff2 189KB→3KB, `pnpm icons:subset` · fonttools 필요) ③ 웹폰트 CSS 는 하이드레이션 후 적용(preload 도 하지 않음 — 측정상 더 느림), Typekit 은 `font-display:auto` 라 LCP 카피가 숨던 것을 swap 으로 바꿔 적용(CORS 허용 확인, 글꼴 · 추적 @import 유지) ④ 서브 히어로 이미지 우선 로드, 영상 썸네일 · 스토리지(MinIO·CDN) 이미지 Next 변환. 측정(로컬 프로덕션 빌드 · Lighthouse 13 모바일 기본 시뮬레이션): 메인 FCP 5.7→1.2초 · LCP 9.2→2.9~4.3초, 테마 테넌트 88~91(변화 없음). 시각 비교 메인 · 소개 · 사업 1440/390 높이 목업과 동일, 아이콘 · 글꼴 정상. 참고: ① 로컬 측정은 첫 화면이 0.1초대라 지연 이미지 시작 시점에 따라 점수가 84 / 94 두 갈래로 갈림(운영 환경 재측정 권장) ② 실제 네트워크 제한(devtools) 측정에서는 슬라이더 자동 재생으로 새 카피가 LCP 후보가 되어 LCP 가 길게 잡힘 — 측정 방식의 특성, 디자인 유지 ③ AVIF 변환은 측정상 더 느려 되돌림 ④ 비로그인 방문 시 `/api/v1/auth/me` 401 콘솔 오류(관리자 로그인 확인, 기존 동작)

---

### T-125-A: 코드형 템플릿 편집 모드 입구 + 템플릿 변경 즉시 반영 ★신규 ✅
- **담당:** 프론트엔드
- **작업 내용:**
  - [x] 버그: 다이나(코드형) 화면에 관리자 로그인 · 편집 모드 버튼이 없어 인라인 편집에 들어갈 수 없었음 → 템플릿 라우트에 편집 입구 추가 (왼쪽 아래 — 오른쪽은 템플릿 퀵메뉴, 맨 위로 · 카카오는 퀵메뉴가 맡아 끔)
  - [x] 버그: 템플릿을 바꾸면 최대 60초 동안 이전 템플릿 화면 또는 404 (미들웨어가 템플릿 종류를 60초 메모리 캐시 — 저장 시 비울 수 없음, 템플릿 라우트는 최신 정보로 다시 확인해 어긋나면 404) → 캐시 3초
- **테스트:** client 3 (미들웨어 변경 반영 · 편집 입구 버튼) / E2E 1 (다이나 로 변경 → 몇 초 안에 그 화면 → 홈페이지 로그인 → 편집 모드 → 글 수정 · 저장 → 방문자 화면 반영 → 되돌리면 몇 초 안에 원래 화면)
- **완료 조건:** 다이나 에서도 편집 모드로 글을 고칠 수 있고, 템플릿을 바꾸면 곧바로 반영 ✅

### T-125-B: 코드형 템플릿 편집 모드에서 사진 바꾸기 ★신규 ✅
- **담당:** 백엔드 + 프론트엔드
- **작업 내용:**
  - [x] 문제: 다이나(코드형)는 편집 모드에서 글자만 고칠 수 있고 사진은 바꿀 수 없었음 (T-122 범위 — 사진은 관리자 AD-02 에서만). 관리자에서도 사진 하나인 칸(`image_url` · `bg_image_url` 등)은 주소 입력칸이라 업로드할 수 없었음
  - [x] 홈페이지: `templates/shared/TemplateImage.tsx` — 방문자 화면은 기존 ResponsiveImg 그대로, 편집 모드에서 사진 오른쪽 위 '사진 변경'(· '휴대폰 사진') 버튼 → 기존 업로드 창. 저장 전 바꾼 사진을 바로 보여 줌. 목록 안 사진은 그 항목만 바꾼 목록 전체를 저장 대기에 (같은 목록 여러 장도 서로 덮어쓰지 않음). 업로드 창은 body 로 띄움 (슬라이드 transform 에 갇히지 않게)
  - [x] 연결: 메인 슬라이드(지금 슬라이드 사진 · 휴대폰 사진 — 헤더 아래 버튼) · 브랜드 갤러리 · 서비스 카드 · 서브 상단 · StrengthList · MediaRow · BannerSplit · SplitStory · MilestoneSplit(좌우) · ValueCircles(배경 · 휴대폰) · AreaRows · CriteriaCards · PhotoGallery (썸네일은 바뀐 사진만 표시). 카드 링크 안 버튼은 페이지 이동 없이 업로드 창만
  - [x] 백엔드: 편집 모드 저장(batch-save)에서 이미 목록(JSON)인 칸은 1,000자 대신 20,000자 한도 · JSON 배열 검사 · 목록 형식 유지 (목록 안 주소 검사는 그대로)
  - [x] 관리자: GenericForm 의 사진 하나인 칸도 업로드 칸(ImageUploadField)
  - 제외: 유튜브 썸네일(영상에서 자동) · 게시판 글 사진 · 헤더 로고(공통 설정) · 기능 아이콘 · 연혁 연도 사진(장식용 aria-hidden 영역 — 관리자에서)
- **테스트:** backend 5 (긴 목록 저장 · JSON 유지 / 목록 아닌 값 거부 / 위험한 주소 거부 / 한도 초과 / 일반 칸 한도 유지) / client 8 (버튼 노출 조건 · 단일 칸 · 목록 항목 · 연속 교체 · 휴대폰 사진 · 링크 안 클릭 · 위치 class) / admin 1 / E2E 1 (다이나 편집 모드 → 메인 슬라이드 · 서비스 카드 · 서브 상단 사진 교체 → 저장 → 방문자 화면 반영)
- **완료 조건:** 코드형 템플릿 편집 모드에서 주요 사진을 바꿔 저장하면 방문자 화면에 반영, 관리자에서도 업로드로 교체 ✅

### T-125-C: 브랜드 기능 목록 인라인 편집 + 서비스 카드 버튼 흐림 수정 ★신규 ✅
- **담당:** 프론트엔드
- **작업 내용:**
  - [x] 브랜드 소개 기능 목록(`brand-intro__features`) — 이름 · 영문 이름을 눌러서 고치기(`templates/shared/TemplateListText.tsx` — Enter · 바깥 누르기로 저장 대기, Esc 취소, 글자 수 한도, 링크로 이동 안 함), 아이콘 '아이콘 변경' 버튼 (버튼은 장식용 aria-hidden 밖). 링크 주소는 관리자에서
  - [x] 버그: 서비스 카드에 마우스를 올리면 사진 영역에 blur 가 걸려 '사진 변경' 버튼도 흐려짐 → 버튼을 사진 영역 밖(카드 링크 바로 밑)으로
  - [x] 저장 전 값(localStorage 초안)은 편집 모드에서만 표시 — 편집 모드 밖에서도 쓰면 서버 HTML 과 첫 렌더가 달라 hydration 경고 (EditableText 와 같은 규칙). 목록 초안 읽기 · 바꾸기를 `templates/shared/listDraft.ts` 로 모음
- **테스트:** client 7 (목록 글자 편집 · 취소 · 한도 · 링크 이동 안 함 · 이름 + 아이콘 함께 · 편집 모드 밖 초안 미표시) / E2E 시나리오 22 확장 (카드 마우스 오버 시 버튼 흐림 없음 · 기능 이름 · 아이콘 교체 → 방문자 화면 반영) — 개발 · 운영 빌드 모두 43개 통과
- **완료 조건:** 기능 이름 · 아이콘을 편집 모드에서 바꿀 수 있고, 카드 마우스 오버 중에도 사진 변경 버튼이 선명 ✅

### T-125-D: 페이지를 옮겨도 편집 모드 유지 ★신규 ✅
- **담당:** 프론트엔드
- **작업 내용:**
  - [x] 버그: 코드형 템플릿에서 편집 모드 중 상단 메뉴로 서브 페이지에 가면 편집 모드가 풀림 — 메뉴가 일반 링크라 페이지를 새로 불러오고, 편집 모드 켜짐은 메모리에만 있었음 (저장 전 고친 내용은 초안으로 남아 있었음)
  - [x] 편집 모드를 켜고 끌 때 탭에 기억(sessionStorage `cms-edit-mode`, 같은 탭에서만 · 탭을 닫으면 끝) → 새 페이지에서 로그인 확인이 끝나면 다시 켬 (`restoreEditMode` — 첫 렌더는 서버와 같게). 로그아웃 · 만료면 켜지 않고 기억을 지움, 미리보기는 풀린 채로, 저장소를 못 쓰면 예전처럼 풀릴 뿐
- **테스트:** client 7 (기억 · 지우기 · 로그인 확인 뒤 다시 켜기 · 확인 전 보류 · 로그아웃 · 저장소 차단 · 툴바 다시 열림) / E2E 시나리오 22 — 메인 편집 모드에서 상단 메뉴로 회사소개 이동 → 툴바 그대로 → 사진 교체 · 저장. 편집 모드 E2E 도우미는 이미 편집 중이면 그대로 진행 — 개발 · 운영 빌드 모두 43개 통과
- **완료 조건:** 편집 모드 중 메뉴로 페이지를 옮겨도 편집 모드가 이어짐 ✅

### T-125-E: 목록 안 글자도 편집 모드에서 고치기 ★신규 ✅
- **담당:** 프론트엔드
- **작업 내용:**
  - [x] `TemplateListText` 확장 — 글자만 있는 목록(`["항목", …]`), 여러 줄 칸(Enter 는 줄바꿈 · 바깥 누르면 저장 대기), **굵게** 표기 칸(평소엔 굵게 · 고칠 때는 표기 그대로 — `boldMarks`). 방문자 화면에도 `data-field` · `data-section-id` (EditableText 와 같게)
  - [x] 연결: 메인 슬라이드(제목 · 영문 카피 2줄) · 서비스 카드(영문 소제목 · 제목 · 설명) · 영역별 소개(제목 · 설명) · 기준 카드(제목 · 본문) · 강점 목록 · 가치 원형 · 연혁 요약(연도 · 내용)
  - [x] 메인 슬라이드는 편집 모드에서 자동 재생 · 끌어 넘기기 멈춤 (고치는 도중 슬라이드가 바뀌지 않게), 서비스 카드 설명은 고치는 동안(focus-within)도 보이게
  - [x] `RichLine`(**굵게** · 줄바꿈 표시)을 `templates/shared/RichLine.tsx` 로 옮김 — 서버 컴포넌트가 클라이언트 컴포넌트에 그리는 함수를 넘길 수 없어 켜고 끄는 값(`boldMarks`)으로
  - 제외: 여러 문단 본문(StoryText) · 연혁 타임라인(연도 → 월 → 사건) · 영상 목록 제목 · 공지 목록 · 사진 설명(alt)
- **테스트:** client 5 (글자 목록 · 여러 줄 · 굵게 표기 · 같은 카드 글자 + 사진 · 잘못된 대상 무시) / E2E 시나리오 22 확장 (슬라이드 제목 · 카드 제목 · 강점 → 방문자 화면 반영) — 개발 · 운영 빌드 모두 43개 통과
- **완료 조건:** 위 섹션의 목록 글자를 편집 모드에서 고쳐 저장하면 방문자 화면에 반영 ✅

### T-125-F: 오시는 길은 공통 설정(사업체 정보)에서 ★신규 ✅
- **담당:** 프론트엔드
- **작업 내용:**
  - [x] 문제: 오시는 길(Location)의 주소 · 대표전화 · 주차가 섹션 값(템플릿 샘플)만 써서, 관리자 공통 설정에서 주소를 바꿔도 푸터만 바뀌고 오시는 길은 샘플 그대로
  - [x] 주소(상세 주소 포함) · 대표전화 · 주차는 공통 설정이 먼저, 비어 있으면 섹션 값(샘플) — 사용자 결정. 공통 설정 운영 시간(평일 · 토요일 · 안내)이 있으면 '운영 시간' 줄 추가 (푸터와 같은 이름). 대중교통은 공통 설정에 없는 칸이라 섹션 글자로 두고 편집 모드에서 바로 고침
  - [x] 편집 모드 안내 `templates/shared/CommonSettingsHint.tsx` — "관리자 공통 설정에서 바꿔요 · 공통 설정 열기"(방문자 · 미리보기 · 샘플 섹션에는 없음). 관리자 콘텐츠 화면이 `?tab=settings` 로 공통 설정 탭을 바로 연다 (탭 버튼 aria-pressed)
- **테스트:** client 4 (공통 설정 우선 · 샘플 대체 · 편집 모드 안내 · 방문자 화면 안내 없음) / admin 2 (?tab=settings) / E2E 시나리오 22 확장 (공통 설정 주소 · 주차 → 오시는 길 반영, 편집 모드 안내 링크 — 시나리오 시간 한도 120초) — 개발 · 운영 빌드 모두 43개 통과
- **완료 조건:** 공통 설정에서 바꾼 주소 · 전화 · 주차 · 운영 시간이 오시는 길에도 반영 ✅

### T-125-G: 편집 모드에서 제목 · 문단 배치가 깨지는 문제 ★신규 ✅
- **담당:** 프론트엔드
- **작업 내용:**
  - [x] 문제: 편집 모드에 들어가면 제목 · 부제 · 설명이 위아래가 아니라 한 줄에 옆으로 붙음 (브랜드 소개 · 서비스 카드 · 영상 섹션, 메인 높이 약 200px 줄어듦)
  - [x] 원인: `EditableText` 가 글자 수 · AI 추천 버튼용으로 씌우는 감싸개가 늘 `inline-block` — 제목 · 문단(h1~h4 · p · div)이 줄 안 글자처럼 흐름
  - [x] 감싸개를 글자 종류에 맞춤 — 제목 · 문단은 `block`, 짧은 글자(span)는 그대로 `inline-block` (`data-editable-wrap`). 메인 섹션 높이가 보기 모드와 같아짐 (편집 툴바 높이만 차이)
- **테스트:** client 6 (h1 · h2 · p · div 감싸개 block, span inline-block, 보기 모드 감싸개 없음) / E2E 시나리오 22 확장 (편집 모드에서 제목 · 문단 옆에 다음 글이 붙지 않음 — 고치기 전 서버에서 6곳 잡히는 것 확인) — 개발 · 운영 빌드 모두 43개 통과
- **완료 조건:** 편집 모드에 들어가도 화면 배치가 보기 모드와 같음 ✅

### T-125-H: 편집 모드 AI 추천 버튼을 글자 옆으로 ★신규 ✅
- **담당:** 프론트엔드
- **작업 내용:**
  - [x] 문제: T-125-G 로 제목 · 문단 감싸개가 줄 전체를 차지하면서 AI 추천 버튼 · 글자 수가 줄 오른쪽 끝으로 밀려 글자와 멀리 떨어짐
  - [x] `hooks/useTextEndOffset.ts` — 실제 글자 끝을 재서 감싸개 CSS 변수(`--edit-text-end` · `--edit-text-top`)로. 글자를 가리지 않게 글자 바로 오른쪽, 자리가 없으면 줄 끝에서 글자 위로. 버튼은 원래 absolute 라 화면 배치는 그대로
  - [x] 글자를 고치거나 폭이 바뀌면 다시 재고, 웹폰트가 늦게 적용돼도 다시 잼 (`document.fonts` `loadingdone`)
  - [x] 추천 창이 화면 밖으로 나가지 않게 위치 조정(`popoverShift`), 열린 창이 다음 버튼에 가리지 않게 앞으로
- **테스트:** client 12 (거리 · 글자 변경 · 웹폰트 · 버튼과 글자 수 위치 · 위치 계산 3 · 추천 창 위치 5) / E2E 시나리오 22 확장 (버튼이 글자 옆 또는 위 — 로컬은 test-tenant 가 다이나 라 시나리오 끝의 테마형 복귀 확인 전까지 통과, 전체는 CI) / 수동 측정: 다이나 메인 1440 · 390 글자 칸 12개 모두 글자 옆 또는 위, 추천 창 화면 안, 가로 스크롤 0
- **완료 조건:** AI 추천 버튼이 글자 바로 옆에 있고 글자를 가리지 않으며 화면 배치는 그대로 ✅

### T-125-I: 편집 모드 남은 글자 고치기 ★신규 ✅
- **담당:** 프론트엔드
- **작업 내용:**
  - [x] `TemplateListText` 확장 — 겹 목록 경로(`itemKey` 배열, 연혁 `['months', 0, 'events', 1, 'text']`), 목록이 아닌 글자 칸(`index` 생략). `listDraft` 의 `setAt` 은 그 위치만 바꾼 복사본 · 잘못된 위치는 무시
  - [x] 연결: 본문 문단(`paragraphs` — StoryText 공용, **굵게** 표기 유지) · 연혁 타임라인 사건 · 영상 목록 제목(링크 안이어도 영상을 바꾸지 않고 고침) · 사진 설명 글자(`caption`) · 상단 분류(`category`) · 더 보기 글자(`more_label`)
  - [x] 버그: 넓은 섹션(가치 원형)에서 StoryText 영문 제목 · 소제목이 편집 모드에서 한 줄로 붙고 AI 추천 버튼이 윗줄 글자를 가림 (T-125-G 때부터) → `EditableText` · `TemplateText` 의 `block` (span 이어도 감싸개 block)
  - [x] 안 쓰게 된 `RichParagraphs` 삭제
  - 제외: 항목 추가 · 삭제 · 순서, 연혁 연도 · 월 숫자 · 강조 표시, 사진 설명(alt), 링크, 영상 ID, 메뉴 · 푸터 · 퀵메뉴, 게시판 샘플 글
- **테스트:** client (겹 목록 4 · 목록 아닌 칸 2 · block 1) / E2E 시나리오 22 확장 (영상 제목 · 상단 분류 · 본문 문단 · 사진 설명 · 연혁 → 저장 → 방문자 화면) — 로컬은 test-tenant 가 다이나 라 시나리오 끝의 테마형 복귀 확인 전까지 통과, 전체는 CI / 수동 측정: 메인 · about · about-history · business 1440 · 390 섹션 높이 보기 모드와 같음, 가로 스크롤 0, 연혁 클릭 시 스크롤 그대로, 영상 제목 클릭 시 영상 그대로
- **완료 조건:** 위 글자를 편집 모드에서 고쳐 저장하면 방문자 화면에 반영되고 배치는 그대로 ✅

---

## Phase 17: 기획서 대조 후속 (10.1 미해결 목록 — 2026-11-04 결정)

### T-126: PREMIUM 요금 189,000원 · FREE 유지 ✅
- **담당:** 백엔드
- **작업 내용:**
  - [x] 버그: 기획서 · 관리자 요금제 화면은 189,000원인데 실제 결제 · MRR 은 129,000원 → 189,000원으로 (사용자 결정)
  - [x] 금액을 `services/payment.py` 하나로 — `super_dashboard` · 시드가 가져다 씀. 관리자 `plans.ts` 와 같은지 테스트로 비교
  - [x] FREE 요금제 유지 — 기획서 3.2 에 내부용으로 기록 (고객 화면 미노출)
  - 참고: 구독별 `monthly_amount` 는 저장값이라 기존 구독에는 자동 적용 안 됨. 오픈 전이라 변환 없음
- **테스트:** backend 2 (관리자 화면 금액 일치 · 대시보드가 같은 금액 사용) + 기존 2 수정 — 1,087건 통과 · 커버리지 94%
- **완료 조건:** 화면 · 결제 · MRR 의 PREMIUM 금액이 189,000원으로 같음 ✅

### T-127: 문의 기간 필터 · 섹션 글자 수 서버 검사 ✅
- **담당:** 풀스택
- **작업 내용:**
  - [x] `GET /inquiries` · `/inquiries/export` 에 `from_date` · `to_date` — 한국 날짜 기준, 종료일 하루 전체 포함, 시작일이 더 늦으면 400. 관리자 문의 화면 날짜 입력, 엑셀 내보내기도 화면의 기간을 따름
  - [x] `sub_copy` 80 · `cta_text` 20 · `cta_url` 200 서버 검사 (`services/section_limits.py`) — 관리자 저장 · 편집 모드 저장 공통, 서식 글은 태그를 뺀 글자 수. 이미 저장된 긴 글은 그 칸을 바꿀 때만 검사
  - [x] CLAUDE.md 공개 문의 API 경로 수정
- **테스트:** backend 12 (KST 경계 · 한쪽만 · 뒤집힌 기간 · 잘못된 날짜 · 내보내기 · 한도 3종 · 그대로 저장 · 편집 모드 · 서식 글) / admin 4
- **완료 조건:** 기간으로 문의를 찾아 내보낼 수 있고, 서버가 글자 수 한도를 막음 ✅

### T-128: 문의 접수 IP · 브라우저 정보 저장 ✅
- **담당:** 백엔드
- **작업 내용:**
  - [x] 마이그레이션 0032 — `inquiries.ip_address` · `user_agent`. 공개 문의 · 상담 글 접수 때 저장 (`core/client_info.py`)
  - [x] IP 는 Nginx 가 덮어쓰는 `X-Real-IP` 기준 (`X-Forwarded-For` 앞부분은 위조 가능), 형식이 틀리면 저장 안 함, 브라우저 정보는 500자까지
  - [x] 90일 뒤 자동 삭제 — Celery beat 매일 02:15 (사용자 결정). 문의 내용과 별개, PREMIUM · 소프트 삭제된 문의 포함
  - [x] 관리자 API · 엑셀 내보내기에 내보내지 않음
  - [ ] ⏸ 개인정보처리방침에 수집 항목 · 보관 기간 기재 (사용자) — 운영 배포 체크리스트 0절
- **테스트:** backend 6 (X-Real-IP 저장 · 위조 IP 무시 · 긴 UA · 상담 글 · 관리자 API 미노출 · 90일 삭제)
- **완료 조건:** 접수 정보가 저장되고 90일 뒤 지워지며 관리자 응답에 나오지 않음 ✅

### T-129: SEO 소셜 제목 · 설명 · 대표 주소 · 검색 노출 ✅
- **담당:** 풀스택
- **작업 내용:**
  - [x] 마이그레이션 0033 — `seo_settings.og_title` · `og_description` · `canonical_url` · `robots` (CHECK)
  - [x] 저장 API · 공개 사이트 응답 · 관리자 SEO 화면(소셜 미리보기 · 사이트맵 탭), 소셜 미리보기가 입력값 반영
  - [x] 홈페이지 메타 — 소셜 값이 비면 검색용 값, 검색 노출은 테마형 · 코드형 공통. 대표 주소는 페이지별로 경로를 붙임 (공통 레이아웃에 넣으면 서브 페이지가 메인을 가리켜 검색에서 빠짐)
  - [x] 버그: SEO 저장에서 `null` 을 무시해 칸을 비울 수 없던 문제 — 보낸 칸만 바꾸고 `null` 은 지우기
- **테스트:** backend 15 (저장 · 기본값 · 지우기 · 잘못된 주소 4 · 빈 주소 · 잘못된 값 3 · 401 · 공개 응답) / admin 2 / client 7
- **완료 조건:** 입력한 값이 메타 태그에 반영되고 서브 페이지 대표 주소가 메인을 가리키지 않음 ✅

### T-130: TENANT_VIEWER 보기 전용 권한 ✅
- **담당:** 풀스택
- **작업 내용:**
  - [x] 백엔드 — `require_tenant_write` 를 테넌트 라우터 공통으로: 뷰어의 쓰기 요청 403 (공지 읽음 표시 예외, auth 는 라우터 밖)
  - [x] 슈퍼 어드민 — 테넌트 상세 기본 정보 탭 "보기 전용 계정": 추가(임시 비밀번호 한 번 표시) · 목록 · 삭제, 감사 로그. 지운 이메일은 뷰어로 되살림, 관리자 계정은 이 경로로 지울 수 없음 (사용자 결정: 슈퍼 어드민에서 추가)
  - [x] 관리자 화면 — 상단 안내, 입력칸 · 저장 버튼 잠금 (`ReadOnlyFieldset` · `useCanEdit`): SNS · SEO · 콘텐츠 · 섹션 편집 · 요금제 · 템플릿 적용 · 월간 리포트 · 문의 상태 · 답변
  - [x] 홈페이지 — 편집 모드 버튼 없음, 켜기 · 되살리기 차단
- **테스트:** backend 18 (쓰기 라우트 전체 자동 순회 · 문구 · 조회 4 · 공지 읽음 · 관리자 정상 · 슈퍼 어드민 7) / admin 2 / superadmin 2 / client 4
- **완료 조건:** 뷰어는 조회만 되고 어떤 쓰기 API 도 통과하지 못하며 화면에서 안내를 봄 ✅

### T-131: DB 값 제약 · 문의 인덱스 ✅
- **담당:** 백엔드
- **작업 내용:**
  - [x] 마이그레이션 0034 — `tenants.template_type` · `plan_type`(FREE 포함) · `users.role` · `inquiries.inquiry_type` · `status` CHECK, 문의 상태 · 등록일 인덱스. 허용값 밖의 데이터가 있으면 값을 알려 주고 멈춤
  - [x] 버그: 공개 문의 `inquiry_type` · 슈퍼 어드민 `template_type` · `plan_type` 이 아무 글자나 받던 문제 — 허용값 검사 (안 하면 제약 위반이 500)
- **테스트:** backend 7 (허용값 400 · DB 거부 · 인덱스) + upgrade → downgrade → upgrade 실제 실행
- **완료 조건:** 허용값 밖의 값이 API · DB 모두에서 막힘 ✅

---

### T-132: 기획서 나머지 대조 (4장 · 13~16장) ✅
- **담당:** 문서
- **작업 내용:**
  - [x] 화면 · AI · 슈퍼 어드민 · 결제 · 도메인 · 회원 기획을 코드와 대조, 미해결은 기획서 10.2 (14건 + 보안 2건)
  - [x] 코드가 맞는 곳은 기획서 수정 — API 주소 · 이미지 경로 · 환경변수 · 잠금 기준 · 재설정 토큰 · FREE 한도 · CLAUDE.md 드래그앤드롭 버전
  - 10.2 항목은 고치지 않음 — 처리 순서 · 정책 결정 필요
- **완료 조건:** 대조하지 않은 장이 없고, 차이가 기획서에 모두 적힘 ✅

### T-133: 보기 전용 계정 화면 다듬기 ✅
- **담당:** 프론트엔드
- **작업 내용:**
  - [x] 문의 상세 회원 예약 — 상태만 보이고 확정 · 완료 · 취소 버튼 없음
  - [x] 템플릿 화면 — 적용 버튼 잠금(눌러 본 뒤 오류 안내하던 것), 롤백 · 색상 조정 · AI 추천 숨김, 미리보기는 그대로
- **테스트:** admin 4 (뷰어 · 관리자 각각)
- **완료 조건:** 뷰어가 눌러 봐야 실패를 아는 버튼이 없음 ✅

### T-134: 구독 중단 복구 · 해지 수명 · 안내 메일 ✅
- **담당:** 풀스택
- **작업 내용:**
  - [x] 재구독 복구 — 중단된 사업체 로그인 허용, 결제 화면 열림, 카드 등록 시 바로 결제 · 사이트 복구 (10.2 #1)
  - [x] 중단 · 해지 후 결제 외 API 403 (이미 받은 토큰 포함)
  - [x] 해지 — 기간 끝에 차단, 삭제는 기간 종료 + 30일, 사유 저장 (마이그레이션 0035) (#4)
  - [x] 버그: 결제 실패 다음 날 재시도 전에 중단되던 것, 평생 실패 수로 판단하던 것, 재시도 3회 실패 때 사이트가 안 막히던 것, 다시 켜도 다음 00:10 에 다시 중단되던 것
  - [x] 메일 — 결제 실패 · 만료 · 체험 종료 · 중단 · 해지 · 도메인 활성화, 결제 링크 주소 오류 수정 (#6)
  - [x] 웹훅 비밀키 없으면 운영 기동 · 서명 거부 (#8), 차단 시 캐시 비우기
  - 제외: 데이터 파기 방식(#5 — 사용자 결정 필요), 삭제 완료 메일, 카카오 알림
- **완료 조건:** 중단된 고객이 혼자 카드를 등록해 사이트를 되살릴 수 있음 ✅

### T-135: 빌드가 구글 글꼴 응답에 좌우되던 문제 ✅
- **담당:** 프론트엔드
- **원인:** `next/font/google` 이 빌드 때 구글에서 글꼴을 내려받는데, 구글이 확장자 없는 주소를 주면 `Cannot read properties of null (reading '1')` 로 빌드 실패 (Next 내부 재시도 밖). CI 에서 2회 발생, 운영 Docker 빌드도 같은 코드
- **작업 내용:**
  - [x] 같은 글꼴을 패키지로 — `@fontsource/noto-sans-kr` 5.3.1 (OFL-1.1), 400 · 700, 쓰는 라우트에서만
  - [x] 쓰이지 않던 `--font-noto-kr` 변수 · 감싸는 div 제거
- **테스트:** client 1 (`next/font/google` 재도입 방지) / 운영 빌드 전후 비교 (1440 · 390): 글꼴 · 페이지 높이 같음, 픽셀 차이 0.000%, CLS 0.001 → 0.002
- **완료 조건:** 빌드 중 구글 접속 없음 ✅

### T-136: 슈퍼 어드민 2FA · 접속 IP · 요청 횟수 제한 ✅
- **담당:** 풀스택
- **작업 내용:**
  - [x] 버그: 2FA 대기 토큰 · refresh 토큰이 API 를 통과 — 비밀번호만으로 2FA 우회 가능했음
  - [x] 2FA 필수 설정(`SUPER_ADMIN_REQUIRE_2FA`, 운영 기동 조건) · 첫 로그인 등록 · 코드 입력 화면(QR, `qrcode.react`) (10.2 #3)
  - [x] 켠 계정의 인증 앱 교체 차단, 복구 스크립트 `scripts/reset_super_2fa.py`, 2FA 감사 로그 (#14)
  - [x] 슈퍼 어드민 IP 제한 우회 수정 · 요청 횟수 제한을 방문자별로 · 방문 기록 IP — 모두 `X-Real-IP`
  - [x] 슈퍼 어드민 로그인 · 코드 확인에 요청 횟수 제한 (없었음)
- **테스트:** backend 21 / superadmin 4 / 실제 브라우저: 첫 로그인 → QR → 틀린 코드 → 맞는 코드 → 다시 로그인 시 코드 → 대시보드 (이때 동시 호출로 secret 이 어긋나는 버그를 찾아 수정)
- **완료 조건:** 비밀번호만으로 슈퍼 어드민 API 를 쓸 수 없고, 헤더 위조로 IP 제한 · 횟수 제한을 피할 수 없음 ✅

### T-137-A: 고객 도메인 앱 라우팅 ✅
- **담당:** 풀스택
- **작업 내용:**
  - [x] 도메인 → 사업체 조회 API, 미들웨어 내부 전환 · slug 주소 301
  - [x] 메뉴 · 본문 링크 · 로그인 후 이동 slug 제거, 브라우저 API 같은 주소
  - [x] 대표 주소 · robots.txt(저장값 사용, 10.2 #10) · 사이트맵 도메인별
  - [x] 고객 도메인 관리자 로그인 → 기본 주소 / 소셜 로그인 일회용 코드 넘기기
  - 남음: Nginx · 인증서 · 요금제 제한 (T-137-B · C). 회원 화면 안 일부 링크는 301 경유
- **테스트:** backend 16 / client 33 / 실제 브라우저(호스트 매핑): 코드형 · 테마형 첫 화면, /about, 301, 회원 로그인, 소셜 로그인 넘기기 → 새로고침 뒤 세션 유지. 이때 301 주소 형식 500 버그를 찾아 수정
- **완료 조건:** 앱이 고객 도메인 요청을 그 사업체 화면으로 보여 줌 ✅ (운영 접속은 T-137-B 후)

### T-137-B: 고객 도메인 Nginx · 인증서 ✅
- **담당:** 인프라 · 백엔드
- **작업 내용:**
  - [x] Nginx `default_server` — 접속 도메인으로 인증서 선택(재시작 불필요), 공개 API 만, Host 불일치 421
  - [x] `domain-worker` 컨테이너 · `domain` 큐, certbot webroot 발급 · deploy hook 권한 · 실제 만료일. API 프로세스의 certbot · nginx 실행 제거
  - [x] DNS: CNAME 또는 같은 IP, 도메인 형식 · 서비스 주소 검사
  - [x] 버그: Nginx `/` 에서 Host · X-Real-IP 가 홈페이지로 전달되지 않던 것 (proxy_set_header 상속 끊김)
  - [ ] ⏸ 실제 Let's Encrypt 발급 · 갱신 확인 — 스테이징 필요
- **테스트:** backend 21 / 실제 Nginx 1.28 컨테이너: SNI 별 인증서, 권한 전 TLS 실패 · hook 후 재시작 없이 성공, 공개 API 만 통과, 위조 X-Real-IP 덮어씀, Host 불일치 421, 인증서 없는 도메인 TLS 실패, ACME 파일 제공 / 백엔드 이미지 빌드 · certbot 실행
- **완료 조건:** 코드 · 설정 완료 ✅ — 운영 검증은 위 ⏸

### T-137-C: 고객 도메인 요금제 제한 · 안내 ✅
- **담당:** 풀스택
- **작업 내용:**
  - [x] STANDARD 이상만 등록 · 확인 (422), 제한 조회 API, 화면 잠금. 내려도 연결된 도메인은 유지
  - [x] 실패 사유 DNS · SSL (마이그레이션 0036), DNS 설정값 안내, 발급 중 표시, 연결 후 링크 · 만료일, 해제 확인
  - [x] 배포 확인: 운영은 compose 단일 서버 — ECS 경로에서는 고객 도메인이 동작하지 않음을 체크리스트에 기록
- **완료 조건:** 고객이 화면 안내만으로 DNS 를 설정하고 실패 원인을 알 수 있음 ✅

### T-138: 기능 플래그 실제 적용 ✅
- **담당:** 풀스택
- **작업 내용:**
  - [x] 판정 규칙 — 행이 없으면 기본값 · 요금제로 (전에는 꺼짐), 끌 수 없는 `SECTION_EDITOR`, 요금제 변경 시 캐시 비우기
  - [x] 마이그레이션 0037 — 기능 등록 보장, AI 요금제 조건을 기획서에 맞춤 (사용자 결정: BASIC 문구 추천 허용, 대화형 편집 STANDARD 이상 기본 켜짐)
  - [x] 서버 차단 — AI 2종 · SEO · 템플릿 · 섹션 순서 · 갤러리 · 방문 분석 · 알림톡(문자는 유지)
  - [x] 화면 — 관리자 드래그 손잡이, 편집 모드 AI · 이동 버튼, 슈퍼 어드민 토글 잠금
  - [x] 기획서에서 등록된 적 없는 `VIDEO_SECTION` 제거 (사용자 결정)
- **테스트:** backend 33 / client 8 / admin 3 / superadmin 1 / 실제 브라우저: 켜짐 ↔ 꺼짐 비교 (API 403, 손잡이 · AI 툴바 사라짐, 공개 사이트 200)
- **완료 조건:** 슈퍼 어드민 토글이 실제 동작을 바꾸고, 정상 고객의 기능은 그대로 ✅

---

## Phase 18: 게시판 관리 모듈 (`docs/CMS_Board_Module_Spec_v1.1.md` — 2026-11-05 결정)

### 시작 안내 — 이 Phase 를 처음 보는 AI 에이전트 · 개발자용

**목표:** 고객(사업자)이 코드 없이 공지 등 게시판을 만들고 글을 쓰면 자기 홈페이지에 나오게 한다. 글쓰기 → 게시판 추가 → 테마형 표시 → 필드 빌더 순서로 만든다.

**읽는 순서:**
1. `CLAUDE.md` — 공통 규칙 (플랜 승인 → worktree → 테스트 → 검증 → 커밋)
2. 이 안내 전체
3. `docs/CMS_Board_Module_Spec_v1.1.md` — 2장(현재 코드와 샘플 규칙) · 3장(단계) · 16장(결정), 그리고 태스크의 **참조** 에 적힌 장
4. 맡은 태스크와 **코드 시작점** 에 적힌 파일

**진행 상태:** 아래 표와 각 태스크의 `[x]` 가 기준이다. 머지 여부는 `git log origin/main` 으로 직접 확인한다.

| 순서 | 태스크 | 내용 | 선행 | 상태 |
|---|---|---|---|---|
| 1 | T-139 | 공지 실사용 | — | 완료 (PR #79) |
| 2 | T-140-A | 게시판 생성 · 설정 · 휴지통 | T-139 | 완료 (PR #80) |
| 3 | T-140-B | 코드형 템플릿의 새 게시판 화면 · 메뉴 | T-140-A | 완료 (PR #81) |
| 4 | T-140-C | 글 통합 관리 · 사이트맵 · 감사 로그 | T-140-B | 완료 (PR #82) |
| 5 | T-141 | 테마형 템플릿 게시판 화면 | T-140-B | 완료 (PR #83) |
| 6 | T-142-A | 필드 정의 · 값 검증 (백엔드) | T-140-A | 완료 (PR #85) |
| 7 | T-142-B | 필드 빌더 · 자동 글쓰기 폼 · 게시판 상세 탭 (B-1, PR #86), 공개 표시 (B-2, PR #87) | T-142-A | 완료 |
| 8 | T-143 | 글 본문 편집기 Tiptap — 제목 · 서식 · 글자 색 · 정렬 · 링크 · 표 | T-142-B | 완료 (PR #88) |
| 9 | T-144 | 게시판 모듈 마무리 — 완료 화면 칸 설정 버튼, 다른 사업체 계정 버튼, 고객 도메인 시험, 문서 정리 | T-143 | 완료 (PR #89) |
| 10 | T-146 | 게시판 설정 — 기본 정렬 · 페이지당 글 수 · 검색 노출, 왼쪽 메뉴 게시판 생성 | T-144 | 완료 (PR #92) |
| 11 | T-147 | 필드 관리 마무리 — 기본값 입력, 글 목록에 표시, 연락처 · 이메일 · 링크 타입 | T-146 | 완료 (PR #93) |
| 12 | T-148 | 게시판 디자인 탭 · 카드형 · 유형별 표시 (기획안 v2.2 합침) | T-147 | 완료 (PR #94) |
| 13 | T-149 | 카테고리 — 1단계 분류, 글 분류, 홈페이지 분류 탭 | T-148 | 완료 (PR #95) |
| 14 | T-150-A | 권한 탭 · 회원만 읽기 (서버 검사, 캐시 · 사이트맵 · 검색 제외) | T-149 | 완료 (PR #96) |
| 15 | T-150-B | 회원 글쓰기 · 자기 글 수정 · 삭제, 병원 업종 차단 | T-150-A | 완료 (PR #97) |
| 16 | T-151-A | 운영 설정 탭 — 비밀글 · 새 글 알림 | T-150-B | 완료 (PR #98) |
| 17 | T-151-B | 비회원 글쓰기 · 글 비밀번호 · 신고 | T-151-A | 완료 (PR #99) |
| 18 | T-152 | 게시판 마무리 — 갭 분석 보완 (쓰기 가능 여부 · 공지 보호 · 이웃 글 · 비밀번호 한도 · reCAPTCHA · 문서) | T-151-B | 완료 (PR #100) |
| 19 | T-153 | 게시판 목록 이름 · 유형 · 상태 검색 | T-152 | 완료 (PR #103) |
| 20 | T-154 | 전체 글의 게시판별 카테고리 필터 | T-153 | 완료 (PR #104) |
| 21 | T-155 | 게시판 목록 홈페이지 주소 · 설정 수정일 표시 | T-154 | 완료 (PR #105) |
| 22 | T-156 | 게시판 목록 복제 · 휴지통 이동 | T-155 | 완료 (PR #106) |
| 23 | T-157 | 첫 게시판 예시 안내 · 생성 화면 초기값 | T-156 | 완료 (PR #107) |
| 24 | T-158 | 전체 글 사용자 필드 값 표시 | T-157 | 완료 (PR #108) |
| 25 | T-159 | 디자인 탭 목록 표시 필드 선택 · 공개 목록형 표시 | T-158 | 완료 (PR #109) |
| 26 | T-160 | 갤러리 · FAQ 목록 추가 정보 표시 | T-159 | 완료 (PR #110) |
| 27 | T-161 | 전체 글 작성일 기간 필터 | T-160 | 완료 (PR #111) |
| 28 | T-162 | 카테고리 합치기 명시 동선 · 조회 갱신 | T-161 | 완료 (PR #112) |
| 29 | T-163 | 코드형 게시판 목록 중복 제목 정리 | T-162 | 완료 (PR #113) |
| 30 | T-164 | 카테고리 이름 · 표시 상태 검색 | T-163 | 완료 (PR #114) |
| 31 | T-165 | 전체 글 수정일 기간 필터 | T-164 | 완료 (PR #115) |
| 32 | T-166 | 전체 글 공개일 기간 필터 | T-165 | 완료 (PR #116) |
| 33 | T-167 | 긴 상호의 모바일 헤더 레이아웃 보완 | T-166 | 완료 (PR #117) |
| 34 | T-168 | 여러 카테고리 원자적 일괄 합치기 | T-167 | 구현 완료 (PR #118) |
| 35 | T-169 | 전체 글 작성자 이름 검색 | T-168 | 구현 완료 (PR #119) |
| 36 | T-170 | 전체 글 본문 검색 | T-169 | 구현 완료 (PR #120) |
| 37 | T-171 | 관리자 게시판별 글 표 보기 | T-170 | 구현 완료 (PR #121) |
| 38 | T-172 | 관리자 표 열 순서·크기 개인 저장 | T-171 | 구현 완료 (PR #122) |
| 39 | T-173 | 공개 목록형 추가 정보 표 보기 | T-159 · T-172 | 구현 완료 (PR #123) |
| 40 | T-174 | 공개 표 열 순서·최소 크기 설정 | T-173 | 구현 완료 (PR #124) |
| 41 | T-175 | 신고 자동 비공개 기준 설정 · 신고 알림, 홈페이지 시험 간헐 실패 수정 | T-174 | 완료 (PR #125) |
| 42 | T-176 | 테마형 공지 페이지 | T-141 | 완료 |
| 43 | T-179 | 카테고리 2단계 — A 서버 · B 관리자 화면 · C 홈페이지 탭 | T-149 · T-168 | 완료 |
| 44 | T-180 | 쓰고 있는 선택지 옮기기(매핑) | T-142-A | 완료 |
| 45 | T-181 | 관리자 열 설정 계정(서버) 저장 | T-172 | 완료 |
| 46 | T-182 | 값이 있는 칸의 유형 바꾸기 — A 서버 · B 관리자 화면 | T-180 | 완료 |
| 47 | T-183 | 새 게시판 유형별 추천 칸 | T-157 | 완료 |
| 48 | T-184 | 다른 게시판으로 글 옮기기 — A 서버 · B 관리자 화면 · 예전 주소 이동 | T-140-C | 완료 |
| 49 | T-185 | 메인 화면 최신 글 — 테마형 섹션 · 코드형 게시판 고르기 | T-141 · T-139 | 완료 |
| 50 | T-186 | 고객용 변경 기록(감사 로그) 화면 | T-140-C | 완료 |
| 51 | T-187 | 게시판 관리 UI/UX 시안 v3 적용 (Tailwind) | T-186 | 완료 |
| 52 | T-188 | 게시판 만들기 5단계 — 시안 v3 | T-187 | 완료 |
| 53 | T-189 | 게시글 예약 공개 | T-140-C | 완료 |
| 54 | T-190 | 글 자동 보관 (브라우저) | T-143 | 완료 |
| 55 | T-191 | 글 버전 이력 | T-190 | 완료 |
| 56 | T-192 | 게시판 관리 화면 폭 · 여백 맞추기 | T-187 | 완료 |
| 57 | T-193 | 이미지 정리 작업이 쓰는 중인 사진을 지우던 문제 | T-143 | 완료 |
| 58 | T-194 | 게시글 공개 첨부 파일 | T-193 | 완료 |
| 59 | T-195 | Nginx 업로드 한도 21MB | T-194 | 완료 |
| 60 | T-197 | 글 목록 📎 첨부 표시 | T-194 | 완료 |
| 61 | T-196 | 휴지통 30일 자동 영구 삭제 · [영구 삭제] (D-06) | T-140-C | 완료 |
| 62 | T-198 | 해지 · 정지 사업체 데이터 파기 (상위 10.2 #5 · #6) | T-196 | 완료 |
| 63 | T-199 | 이미지 저장소 Chainguard MinIO (B6 1단계) | T-082-A | 완료 |
| 64 | T-200 | 이용약관 · 개인정보처리방침 페이지 (상위 10.2 #7) | T-198 | 완료 |
| 65 | T-201 | 닫힌 사이트 안내 화면 (상위 10.2 #11) | T-200 | 완료 |
| 66 | T-202 | 문의 관리 상태별 건수 · 새로고침 · 페이지당 (AD-04) | T-201 | 완료 |
| 67 | T-203 | 문의 [알림톡으로 답장] — test 모드 (AD-04-M) | T-202 | 완료 |
| 68 | T-204 | 알림 받을 번호 [인증] (AD-03) | T-203 | 완료 |
| 69 | T-205 | 슈퍼 어드민 사업체 목록 칸 · 업종 필터 · 정렬 (SA-02) | T-204 | 완료 |
| 70 | T-206 | 섹션 편집 저장 전 [미리보기] (AD-02) | T-205 | 완료 |
| 71 | T-207 | 결제 수단 카드 표시 · [삭제] (AD-08) | T-206 | 완료 |
| 72 | T-208 | 슈퍼 어드민 템플릿 관리 화면 (14.1) | T-207 | 완료 |
| 73 | T-209 | 휴지통 — 지운 글도 함께 · 선택 영구 삭제 (1113 #1) | — | 완료 |
| 74 | T-210 | 게시판 만들기 — 주소 미리 확인 · 단계 바로 이동 · 오류 칸으로 · 나가기 확인 · 예시 4열 (1113 #2 #4 #5 #8 #10) | — | 완료 |
| 75 | T-211 | 게시판 만들기에서 권한 · 운영 고르기 (1113 #9) | T-210 | 완료 |
| 76 | T-212 | 게시판 상세 탭 8개 → 4개 (1113 #13) | — | 완료 |
| 77 | T-213 | 권한 — 역할 × 동작 표 (1113 #12) | T-212 | 완료 |
| 78 | T-214 | 글 관리 검색 영역 — 상세보기 펼침 (1113 #14) | T-212 | 완료 |
| 79 | T-215 | 글 표 열 넓이 끌어서 조절 (1113 #11) | — | 완료 |
| 80 | T-216 | 게시판을 2단계 메뉴에 넣기 (1113 #3) | T-212 | 완료 |
| 81 | T-217 | 게시판 유형 — 웹진형 (1113 #7) ⚠️ DB | — | 완료 |
| 82 | T-218 | 게시판 유형 — 리뷰형 (1113 #7) ⚠️ DB | T-217 | 완료 |
| 83 | T-219 | 게시판 유형 — 문의형(Q&A) (1113 #7) ⚠️ DB | T-218 | 완료 |
| 84 | T-220 | 게시판 디자인 — 기본 게시판도 변경 · 표시 옵션 | T-219 | 완료 |

**이미 정한 것 — 바꾸려면 먼저 사용자에게 묻는다:**
- 실제 글은 `boards` · `board_posts` 에 저장한다. 본문은 HTML 이 아닌 Tiptap 노드 JSON 이고, 서버가 허용 목록(`schemas/rich_body.py`)으로 다시 만든다. 이전 형식(`p` · `ul` · `image`)도 읽고 받는다 — 기존 글 · 샘플 (2026-11-05 T-143).
- 샘플 글은 섹션 JSON(`items`)에 둔다. 글을 처음 공개하면 `'[]'` 로 비운다. **칸을 삭제하면 안 된다** — 화면(`resolvePageSections`)이 템플릿 샘플로 다시 채운다.
- 상담 · 예약은 `inquiries` 에 그대로 둔다. 게시판으로 옮기지 않는다.
- 요금제: FREE · BASIC 은 기본 게시판의 글만, STANDARD 는 게시판 5개 추가, PREMIUM 은 제한 없음. 내려도 있던 게시판 · 글은 유지한다.
- 공개 API 는 `/api/public/site/{tenant_slug}/boards/...` 다. 게시판 슬러그는 사업체별이라 슬러그만으로 찾으면 안 된다.
- 기능 플래그 `BOARD_MANAGER` 를 꺼도 공개 홈페이지는 그대로다.
- 슬러그는 비우면 `board-1` 처럼 자동(휴지통 슬러그도 재사용 안 함), 복원 시 충돌하면 뒤에 번호를 붙인다. 복제는 설정만, 글은 복제하지 않는다. 유형은 글이 있어도 바꿀 수 있고 화면이 경고한다. 공지 게시판을 비활성화하면 샘플도 비운다 (2026-11-05 결정).
- 새 게시판 주소는 `/{slug}/b/{게시판}[/{글}]`, 메뉴 저장 키는 `board:{id}`. 만들 때 메뉴 기본 켬, 복제본은 메뉴에 넣지 않음. 주소를 바꾼 뒤 옛 주소 · `/b/notice` 는 404. 샘플 미리보기에는 새 게시판을 넣지 않음 (2026-11-05 결정).
- 일괄 처리는 전부 처리 또는 전부 취소, 한 번에 100개까지. 감사 로그에는 게시판 변경 · 글 휴지통 · 복원 · 일괄 처리만 남기고 본문 · IP 는 저장하지 않는다. 보는 곳은 슈퍼 어드민과 그 사업체 자기 기록(T-186 변경 기록 화면, 2026-11-11 사용자 승인). 사이트맵은 메뉴에서 숨긴 곳을 뺀다 (2026-11-05 결정).
- 테마형: 게시판은 섹션 뒤 메뉴에 붙고(순서 변경 없음), 화면은 Tailwind + 테마 변수로 6종 공통. 공지 전용 페이지는 없어 공지 글은 관리자 화면에만 남고 `/b/notice` 는 404. 편집 툴바 · 테마 템플릿 미리보기에는 넣지 않음 (2026-11-05 결정).
- 필드: 기본 게시판에는 추가 불가, 게시판당 20개, `CHECKBOX` 없이 9종, 이미지는 주소 · 칸당 한 장. 필수 칸은 공개할 때만 검사하고 한 번 공개했던 글은 있던 값을 비우는 것만 막는다. 쓰고 있는 선택지 삭제 · 값 있는 칸의 유형 변경은 409 (2026-11-05 결정).
- 일정상 오픈 전(목표 2027년 연말 — 2026-12-29 변경, 처음엔 2027-04 말)이라 기존 공지 이전 도구를 만들지 않는다. **실제 고객이 생긴 뒤에는 이 전제가 깨지므로 다시 확인한다.**

**사용자에게 아직 물어야 하는 것:**
- 휴지통 보관 기간 · 자동 파기 (D-06) — **2026-11-11 결정: 30일 뒤 실제 삭제 (T-196)**. 해지 데이터 파기(상위 기획서 10.2 #5)는 별도로 정한다.
- 방문자 글쓰기를 열기 전 법률 확인 — 병원 후기(의료법 제56조), 개인정보 고지, 게시 중단 절차 (기획서 11.3).

**코드 지도 (T-152 기준):**

| 영역 | 파일 |
|---|---|
| DB | `apps/backend/alembic/versions/0038_add_boards.py` ~ `0045_board_guest_posts_reports.py` (0041 카드형 · 0042 카테고리 · 0043 작성 회원 · 0044 비밀글 · 0045 비회원 · 신고), `app/models/board.py` |
| 백엔드 | `app/schemas/board.py` · `rich_body.py`(본문 허용 목록 · 글자↔문단), `app/services/board.py`(게시판 · 글 · 공개) · `board_field.py`(필드 · 값 검증) · `board_category.py` · `board_access.py`(회원 읽기 · 쓰기 권한) · `board_member_post.py`(회원 글쓰기) · `board_guest_post.py`(비회원 글쓰기 · 글 비밀번호) · `board_report.py`(신고) · `board_notify.py`(새 글 알림) · `recaptcha.py`, `app/api/v1/endpoints/boards.py` (관리자 + 공개) |
| 관리자 | `apps/admin/src/pages/Board*.tsx`(목록 · 생성 · 기본 정보 · 필드 · 카테고리 · 디자인 · 권한 · 운영 설정 · 홈페이지 연결 · 글) · `PostsOverviewPage.tsx` · `ReportedPostsPage.tsx`, `components/boards/RichTextEditor.tsx` · `lib/richBody.ts`, `hooks/useBoards.ts` · `useBoardFields.ts` · `useBoardCategories.ts` · `useSSENotifications.ts`(새 글 알림), `lib/boardLabels.ts` |
| 홈페이지 | `apps/client/lib/publicPosts.ts` · `memberBoard.ts`(회원 읽기 · 글쓰기) · `guestBoard.ts`(비회원 · 신고), `components/board/useMemberBoard.ts` · `useMemberPostForm.ts`(공통 동작), `templates/dyna/components/board/CustomBoard.tsx`(새 게시판) · `CustomBoardViews.tsx` · `CustomBoardMember.tsx` · `CustomBoardWrite.tsx` · `CustomBoardSecret.tsx` · `GuestPostTools.tsx` · `BoardListShell.tsx` · `BoardBody.tsx` · `NoticeBoard.tsx` · `NoticeBoardLive.tsx`, `sections/NoticeLatest.tsx`, `templates/codeRoute.tsx`(`resolveBoard`), `app/[tenant_slug]/sitemap.xml/route.ts`, 공통 `lib/boardRoute.ts`, 테마형 `app/[tenant_slug]/b/[...path]/page.tsx` · `components/board/ThemeBoard.tsx` · `components/layout/Navbar.tsx` |
| 본문 표시 | `apps/client/templates/shared/RichBody.tsx` (코드형 · 테마형 공통), 스타일은 `.board-view__content` · `.rich-body` |
| 공통 타입 | `packages/types/src/board.ts` |
| 테스트 | `apps/backend/tests/test_boards.py` · `test_board_manage.py` · `test_board_public.py` · `test_board_overview.py` · `test_board_fields.py` · `test_board_options.py` · `test_board_categories.py` · `test_board_permissions.py` · `test_board_member_posts.py` · `test_board_operation.py` · `test_board_guest_posts.py` · `test_board_wrapup.py`, `apps/admin/src/__tests__/boards.test.tsx` · `boardManage.test.tsx` · `postsOverview.test.tsx`, `apps/client/__tests__/noticeBoardLive.test.tsx` · `customBoard.test.tsx` · `boardRoute.test.tsx` · `sitemap.test.ts` · `themeBoard.test.tsx` · `menuSettings.test.tsx` · `middleware.test.ts` |

**자주 빠지는 함정 (T-139 에서 실제로 겪음):**
- **타입 검사:** admin · superadmin 에서 `tsc --noEmit` 은 아무것도 검사하지 않고 통과한다 (`tsconfig.json` 이 `files: []`). 반드시 `pnpm type-check` 를 쓴다.
- **Node 버전:** CI 는 Node 22 다. 프런트 테스트는 Node 22 로도 돌린다.
- **E2E:** 로컬은 개발 DB 를 쓰므로 CI 와 결과가 다르다. 전체 E2E 는 CI 결과를 기준으로 한다.
- **`pnpm build` 와 개발 서버:** client 를 빌드하면 실행 중인 개발 서버의 `.next` 를 덮어쓴다. 빌드 뒤 재시작한다.
- **브라우저 시험 선택자:** 글 목록의 "제목 검색" 칸이 `/제목/` 에 먼저 맞는다. 글쓰기 제목은 `input[required]` 로 찾는다. 본문은 `getByRole('textbox', { name: '내용' })`.
- **서식을 늘릴 때:** 편집기(`RichTextEditor` EXTENSIONS) · 서버 허용 목록(`rich_body.py`) · 표시(`RichBody.tsx`) · 스타일 2곳을 함께 고친다. 하나라도 빠지면 저장이 거부되거나 화면에 안 나온다.
- **시험 데이터 정리:** 사업체 전체를 지우지 말고 직접 만든 게시판만 지운다 (2026-11-05 사업체 전체를 지워 다른 글 2개까지 함께 삭제한 일이 있다). 포트를 따로 띄우면 캐시 비우기가 3000번으로만 가서 최대 60초 늦다.
- **개발 DB:** 글을 공개하면 샘플이 비워진다. 시험 전에 해당 `section_settings` 를 백업하고 시험 뒤 되돌린다.
- **캐시:** 글 · 게시판을 바꾸면 `site_cache.purge_site` 를 호출한다. 공개 글 조회는 `site:{slug}` 태그를 쓴다.
- **로그인:** 관리자 로그인에는 사이트 슬러그 칸도 필요하다.
- **게시판 시험 데이터:** 시험 계정은 STANDARD 라 새 게시판 5개에서 막힌다. 자동 주소는 `board-1` 이다. 시험 뒤 `boards` · `board_posts` · `site_settings.menu_items` 를 되돌리고 메뉴 저장 API 로 캐시를 비운다.
- **테마형 404:** `app/[tenant_slug]/loading.tsx` 때문에 페이지 · 메타에서 `notFound()` 를 해도 상태 코드는 200 이다. 실제 404 는 미들웨어(`isMissingBoardRoute`)가 만든다. 검증은 화면이 아니라 `curl` 상태 코드로 한다.
- **브라우저 시험의 hydration 경고:** Playwright 스크린샷이 입력칸에 `caret-color` 를 넣어 생긴다. 제품 문제가 아니다.
- **`custom_data` 는 그대로 공개하지 않는다:** 공개 글 상세는 `fields`(표시용 — `is_visible` 칸, 선택지는 이름)만 돌려준다. 공개 글 목록에는 칸 값이 없다.
- **감사 로그 RLS:** `audit_logs` 는 정책이 4개로 나뉜다 (읽기 · 쓰기 · 수정 · 삭제). 사업체는 자기 것만 읽고 지울 수 없다. 사업체 안의 일은 `log_action(..., tenant_id=...)` 로 남긴다.
- **코드형 템플릿을 늘릴 때:** 메뉴 후보는 템플릿과 관계없이 게시판을 더한다. 새 템플릿도 `board` 화면을 그리지 않으면 메뉴 링크가 빈 화면이 된다.

**작업 규칙:**
- 태스크 하나에 플랜 승인 · 브랜치(`feat/T-140-A`) · PR 하나씩. 플랜 승인 전에는 코드를 쓰지 않는다.
- `main` 에 직접 커밋하지 않는다. PR 생성 · 머지는 Claude 가 한다(CLAUDE.md 12.8 — DB · 로그인 · 권한 · 결제 · 배포 설정은 머지 전에 사용자 확인). 정리 전에 머지를 `git merge-base --is-ancestor` 로 확인한다.
- 끝나면 해당 태스크 `[x]`, 위 상태 표, 맨 위 진행 현황 표, 기획서 해당 장을 함께 고친다.
- 범위 밖 기능을 발견하면 만들지 말고 맨 아래 **후속 후보** 에 적는다.

### T-139: 공지 실사용 (1단계) ✅
- **담당:** 풀스택
- **작업 내용:**
  - [x] `boards` · `board_posts` 마이그레이션 0038, RLS, 기능 플래그 `BOARD_MANAGER`
  - [x] 관리자 API · 공개 API (`/api/public/site/{tenant_slug}/boards/...`), 본문 블록 검사, 캐시 비우기
  - [x] 관리자 화면 — 글 목록 · 작성 · 수정 · 삭제 · 복원 · 고정 · 공개 여부, 블록 편집기, 샘플 글 지우기
  - [x] 공지 페이지 · 메인 최신 공지를 실제 글로, 샘플 대체 규칙, 홈페이지 [글쓰기] 버튼, 글 제목 메타
  - [x] 섹션 편집에서 샘플 글 JSON · 게시판 종류 칸 숨김, 게시판 관리로 안내
  - [x] 버그: 공통 UI 클래스가 생성되지 않아 Toggle 스위치가 보이지 않던 것 (`@source`), 손상된 이미지 업로드 500 → 400
- **테스트:** backend 39 / admin 20 / client 17 / 실제 브라우저: 임시저장 · 공개 · 사진 · 고정 · 비공개 · 삭제 · 복원, 공개 화면 즉시 반영, 스크립트 글자 미실행
- **완료 조건:** 고객이 JSON 없이 공지를 쓰고 공지 · 메인에 바로 반영 ✅

### T-140-A: 게시판 생성 · 설정 · 휴지통 (2단계) ✅
- **담당:** 풀스택
- **선행:** T-139 머지
- **참조:** 기획서 3장, 4장(요금제), 5.1 · 5.4, BM-01 · BM-02 · BM-03 · BM-07, D-02 · D-03
- **코드 시작점:** `app/services/board.py`, `app/services/section_manage.py`(요금제 한도 · `PLAN_LIMIT_EXCEEDED` 방식), `apps/admin/src/pages/BoardsPage.tsx`
- **작업 내용:**
  - [x] API: 게시판 생성 · 조회 · 수정 · 복제 · 휴지통 이동 · 복원 · 한도 조회 (`/api/v1/boards`)
  - [x] 슬러그: `board-1` 처럼 자동 생성, 고급 설정에서 수정, 사업체 안 중복 · 예약어 거부, 복원 시 충돌하면 번호 추가
  - [x] 요금제 한도: `system_key` 없는 게시판만 센다. FREE · BASIC 0개, STANDARD 5개, PREMIUM 제한 없음, 초과 시 422
  - [x] 기본 게시판(`system_key` 있음)은 삭제 · 주소 · 유형 변경 409, 비활성은 허용 (샘플도 비움)
  - [x] 화면: [게시판 추가] 3단계 마법사, 게시판 설정, 게시판 휴지통, 요금제 초과 안내, 아직 홈페이지에 표시되지 않는다는 안내 (T-140-B 에서 제거)
  - [x] 유형은 `LIST` · `GALLERY` · `FAQ` 만. 복제는 설정만, 글은 복제하지 않음 (D-02). 유형 변경은 글이 있어도 허용하고 경고 (D-03)
  - [x] 버그: 다른 게시판 글을 공개해도 공지 샘플이 지워지던 것 (T-139) — 공지 게시판일 때만 비움
- **테스트:** backend 46 / admin 32 / 실제 브라우저: 마법사 · 첫 글 · 설정 · 복제 · 휴지통 · 복원 · 기본 게시판 잠금 · 공지 비활성화. 항목: 정상 / 401 / 다른 사업체 404 / 보기 전용 403 / 기능 꺼짐 403 / 요금제별 한도 / 슬러그 중복 / 기본 게시판 삭제 거부 / 복원 충돌
- **완료 조건:** STANDARD 고객이 게시판을 만들고 글을 쓸 수 있고, FREE · BASIC 은 한도 안내를 본다 (AC-01 · AC-02 · AC-07 · AC-13 · AC-21) ✅
- **범위 밖:** 홈페이지 표시 (T-140-B), 필드 수정 (T-142), 읽기 · 쓰기 권한 · 댓글 · 첨부 설정 (후속 후보)

### T-140-B: 코드형 템플릿의 새 게시판 화면 · 메뉴 (2단계) ✅
- **담당:** 풀스택
- **선행:** T-140-A
- **참조:** 기획서 5.3, 7장, 9.2, 10장
- **코드 시작점:** `apps/client/middleware.ts`, `templates/codeRoute.tsx`, `templates/dyna/Template.tsx`, `lib/menuSettings`, `apps/backend/app/services/site_settings.py`(`_menu_candidates`)
- **작업 내용:**
  - [x] 공개 API: 사이트 응답에 `boards`(사용 중인 새 게시판), 글 목록에 `thumbnail`(첫 사진) · FAQ 는 `body`. DB 변경 없음
  - [x] 주소: `/{slug}/b/{게시판}`, `/{slug}/b/{게시판}/{글}` — 미들웨어 · `codeRoute` · 메타 제목 · 대표 주소. 없는 게시판 · 글은 실제 404 응답
  - [x] dyna 화면: 목록(기존 화면 재사용) · 갤러리(12개씩) · FAQ(`<details>`, 20개씩) + SCSS(BEM). 공지 전용 문구 · 글쓰기 링크를 게시판별로
  - [x] 메뉴: 마법사의 [메뉴에 추가], 관리자 메뉴 설정 후보, 삭제 · 비활성 시 메뉴에서 빠짐, 복제본은 숨김
  - [x] 게시판 변경 시 사이트 캐시 비우기 (T-140-A 에서 구현, 이번에 메뉴 · 화면 반영 확인)
  - [x] 관리자: 휴지통 전 확인(글 수 · 메뉴), 주소 변경 경고, `NOT_SHOWN_YET` 은 테마형에서만
  - [x] 버그: 메뉴가 많으면 글자가 세로로 쪼개지던 헤더 — 한 줄에 안 들어가면 넓은 화면에서도 토글로 접음
- **테스트:** backend 14 / admin 6 / client 31 / 실제 브라우저(1024 · 1280 · 1440 · 1600 · 1920 · 모바일 390): 마법사 · 첫 글 · 유형별 목록 · 상세 · 검색 · 페이지 이동 · 메뉴 9개 · 끄기 · 주소 변경 · 휴지통 · 복원 · 내 콘텐츠 미리보기 · 한도 안내 · 공지 · 상담 · 예약 응답. 고객 도메인 링크는 단위 테스트만
- **완료 조건:** 새 게시판이 메뉴로 열리고 목록 · 상세가 보인다 (AC-08 · AC-11 · AC-14) ✅
- **범위 밖:** 테마형 (T-141), 메인 화면 최신 글 배치 · 사이트맵 (T-140-C), 게시판 전용 공개 조회 API (기획서 9.2 — 사이트 응답으로 충분해 쓰는 곳이 생길 때)

### T-140-C: 글 통합 관리 · 사이트맵 · 감사 로그 (2단계) ✅
- **담당:** 풀스택
- **선행:** T-140-B
- **참조:** 기획서 BM-05, 8.2(감사 로그), 11.4, D-09
- **코드 시작점:** `apps/admin/src/pages/PostsOverviewPage.tsx`, `apps/client/app/[tenant_slug]/sitemap.xml/route.ts`, `apps/backend/app/core/audit.py`
- **작업 내용:**
  - [x] `/admin/posts`: 전체 게시판 글 목록 · 게시판 · 상태 · 제목 필터 · 휴지통 보기 · 일괄 공개 / 비공개 / 휴지통 / 복원 (`GET /api/v1/posts`, `POST /api/v1/posts/bulk`)
  - [x] 사이트맵: 템플릿 페이지 · 공개 게시판 · 글 주소 추가, 실제 수정일, 고객 도메인 주소 유지, 메뉴에서 숨긴 곳 제외, 글 최대 5,000개
  - [x] 글 상세 검색 노출: 비공개 글은 이미 공개 주소가 404 — 테스트로 확인 (D-09)
  - [x] `audit_logs` 에 `tenant_id` · RLS (마이그레이션 0039), 게시판 생성 · 설정 변경 · 복제 · 휴지통 · 복원, 글 휴지통 · 복원, 일괄 처리 기록. 본문 · IP 는 저장하지 않음. 슈퍼 어드민 사업체 이력에 표시
- **테스트:** backend 34 / admin 10 / client 8 / 실제 브라우저 · 실제 서버: 필터 · 일괄 공개 · 휴지통 · 복원 · 다른 글이 섞인 요청 전체 취소 · 공개 화면 반영 · 사이트맵 · 감사 로그 · 슈퍼 어드민 이력. 공지 글의 샘플 비우기 · 고객 도메인 사이트맵은 단위 테스트만
- **완료 조건:** 여러 글을 한 번에 처리하고, 공개 글만 사이트맵에 나온다 ✅
- **범위 밖:** 다른 게시판으로 글 이동 (T-142 뒤 후속 후보), 내용 검색 (작성자 이름 T-169 완료) · 작성일 필터, 고객용 감사 로그 화면 (후속 후보). 글 강제 삭제는 기능 자체가 없어 D-06 결정 뒤 함께

### T-141: 테마형 템플릿 게시판 화면 (3단계) ✅
- **담당:** 풀스택
- **선행:** T-140-B
- **참조:** 기획서 2.1, 5.3
- **코드 시작점:** `apps/client/app/[tenant_slug]/b/[...path]/page.tsx`, `components/board/ThemeBoard.tsx`, `components/layout/Navbar.tsx`, `lib/boardRoute.ts`, `apps/client/middleware.ts`(`isMissingBoardRoute`), `site_settings.py`(`_menu_candidates`)
- **작업 내용:**
  - [x] 테마형 경로 `app/[tenant_slug]/b/[...path]` — 코드형 라우트로 가지 않을 때 받음. 없는 주소는 미들웨어가 실제 404
  - [x] 목록 · 갤러리 · FAQ · 상세 화면 (테마 CSS 변수, Tailwind). 찾기 · 읽기는 코드형과 `lib/boardRoute.ts` 공유
  - [x] 메뉴 후보에 게시판 추가(섹션 뒤), `Navbar` — 게시판 링크, 게시판 화면에서 섹션 메뉴 · 로고는 메인으로 (`#section-{id}`)
  - [x] 사이트맵에 테마형 게시판 · 글 주소
  - [x] 관리자: 표시 안내 제거, 마법사 [메뉴에 추가], 공지 게시판에 "지금 템플릿에는 표시되지 않습니다"
- **테스트:** backend 2 / admin 2 / client 26 / 실제 브라우저(`other-tenant`, PC · 모바일): 마법사 · 메뉴 · 유형별 목록 · 상세 · 검색 · 페이지 이동 · 섹션 복귀 · 상태 코드. 실제 전환(테마형 → 코드형 → 테마형)에서 글 · 주소 · 메뉴 숨김 유지. 고객 도메인 링크는 단위 테스트만
- **완료 조건:** 테마형 고객도 게시판을 만들어 볼 수 있고, 템플릿을 바꿔도 글이 남는다 (AC-18) ✅
- **범위 밖:** 테마형에 공지 전용 기본 페이지, 테마별 게시판 디자인, 테마형 메뉴 순서 변경

### T-142-A: 필드 정의 · 값 검증 — 백엔드 (4단계) ✅
- **담당:** 백엔드
- **선행:** T-140-A
- **참조:** 기획서 BM-04, 8.1 · 8.3 · 8.4, 11.2, D-07
- **코드 시작점:** `app/services/board_field.py`, `app/models/board.py`(`BoardField`), `app/api/v1/endpoints/boards.py`(`/fields`)
- **작업 내용:**
  - [x] `board_fields` 마이그레이션 0040, RLS, 필드 목록 · 추가 · 수정 · 삭제 · 복원 · 순서 API
  - [x] 타입 9종: TEXT · TEXTAREA · NUMBER · DATE · SELECT · MULTI_SELECT · BOOLEAN · RATING · IMAGE (`CHECKBOX` 는 BOOLEAN · MULTI_SELECT 와 같아 뺌)
  - [x] 변경 정책: `field_key` 변경 불가 · 재사용 불가, 값 있는 필드의 타입 변경 차단, 쓰고 있는 선택지 삭제 차단, 삭제는 소프트 삭제 후 복원 (기획서 8.4)
  - [x] 글 저장 시 `custom_data` 서버 검증 — 정의에 없는 키 거부, 필수 · 형식 · 옵션 검사. 일괄 공개도 같은 규칙
  - [x] 게시판 복제 시 필드 복사, 필드 변경 감사 로그
- **테스트:** backend 91 (타입별 정상 · 실패 / 정의 밖 키 / 필수 규칙 / 타입 · 선택지 변경 차단 / 삭제 후 값 유지 · 복원 / 다른 사업체 · 보기 전용 / RLS / 감사) / 실제 서버 API 흐름 확인
- **완료 조건:** API 만으로 필드를 정의하고 검증된 글을 저장한다 (AC-03 ~ AC-06 서버 쪽) ✅
- **범위 밖:** 관리자 화면 · 공개 표시 (T-142-B), 선택지 매핑 도구 · 타입 변환 도구 (후속 후보)

### T-142-B: 필드 빌더 · 자동 글쓰기 폼 — 화면 (4단계) ✅
- **담당:** 프런트엔드
- **선행:** T-142-A
- **참조:** 기획서 BM-04, BM-06, 12장
- **코드 시작점:** `apps/admin/src/pages/BoardPostEditPage.tsx`, `@dnd-kit`(순서), `react-hook-form` + `zod`, `apps/client/templates/dyna/components/board/`
- **작업 내용:**
  - [x] (B-1) 게시판 상세 탭: 글 관리 · 기본 정보 · 홈페이지 연결(`/connection`) · 필드 관리 (기획서 4장). 기능이 있는 탭만, 기본 게시판은 필드 관리 없음. 기존 주소 유지
  - [x] (B-1) `/admin/boards/:boardId/fields`: 추가 · 수정 · 삭제 · 복원 · 순서(끌기 · 위아래 버튼), 오른쪽 폼 미리보기. 칸마다 바로 저장. 삭제 · 유형 변경에 값 있는 글 수 안내
  - [x] (B-1) 글쓰기 폼을 필드 정의로 자동 생성 (제목 → 칸 → 내용), 오류는 해당 칸 아래 표시, 서버 오류도 해당 칸으로
  - [x] (B-2) 공개 글 상세 API 에 `fields` (`is_visible` · 삭제 안 한 칸만), 제목 아래 · 본문 위에 표시 — 코드형 · 테마형 모두. 선택지는 이름, 별점 ★, 예/아니오, 사진. 글 목록 표시는 후속 후보
  - [x] (B-2) 글 상세의 [수정] (로그인한 관리자에게만, `?write={게시판}&post={글}`), 공개 후 글 목록에 "홈페이지에서 보기"
- **B-1 테스트:** admin 37 / backend 2 / 실제 브라우저: 칸 4종 추가 · 순서 · 필수 오류 · 공개 · 값 불러오기 · 유형 잠금 · 삭제 안내 · 복원 · 메뉴 표시 · 휴대폰 폭
- **B-2 테스트:** backend 5 / admin 4 / client 4 / 실제 브라우저(코드형 · 테마형, PC · 모바일): 칸 6종 표시 · 숨긴 칸 제외 · HTML 글자 표시 · [수정] 이동 · 공개 후 링크
- **테스트:** 탭 이동 · 기존 주소 유지 / 필드 추가 뒤 폼 반영 / 필수 오류 표시 / 옵션 경고 / 기존 글 수정 / 보기 전용 계정
- **완료 조건:** 관리자가 칸을 바꾸면 글쓰기 폼과 홈페이지에 반영되고 기존 글은 보존된다 (AC-03 ~ AC-06)
- **범위 밖:** 병원 업종의 고객 후기 프리셋 (법률 확인 전 금지)

### T-143: 글 본문 편집기 Tiptap ✅
- **담당:** 풀스택
- **선행:** T-142-B
- **참조:** 기획서 10장, D-11(변경)
- **작업 내용:**
  - [x] 관리자 글쓰기를 Tiptap 3 으로: 큰 · 작은 제목, 굵게 · 기울임 · 밑줄 · 취소선, 글자 색, 정렬, 글머리 · 번호 목록, 인용, 구분선, 링크, 사진, 표(행 · 열 추가 · 삭제), 실행 취소
  - [x] 저장은 HTML 이 아닌 노드 JSON — 서버가 허용 목록으로 다시 만든다. 위험한 링크 · 사진 주소 거부, 모르는 속성 버림
  - [x] 코드형 · 테마형 공통 표시 `RichBody` — HTML 을 그대로 넣지 않고 태그로 그린다
  - [x] 기존 글 · 샘플(p · ul · image)은 그대로 읽고, 고쳐 저장하면 새 형식이 된다. DB 변경 없음
- **테스트:** backend 38 / admin 14 / client 12 / 실제 브라우저: 서식 전체 작성 · 공개 · 코드형 · 테마형 표시 · 다시 불러오기 · 옛 글 수정 · 사진 올리기 · 휴대폰 폭
- **완료 조건:** 고객이 서식 있는 글을 쓰고, 홈페이지에 같은 모양으로 나온다 ✅

### T-144: 게시판 모듈 마무리 ✅
- **담당:** 프런트엔드 · 문서
- **선행:** T-143
- **참조:** 기획서 BM-02, AC-19 — 기획서 전체 대조에서 나온 항목
- **작업 내용:**
  - [x] 게시판 생성 완료 화면에 [칸 설정]
  - [x] 다른 사업체 계정으로 홈페이지를 보면 편집 모드 · 글쓰기 · 수정 버튼, 초안 복구 안내를 내지 않는다. 그 초안은 지우지 않고, 그 사업체 로그인 화면에 머물러 다시 로그인할 수 있다. 사업체가 없는 운영사 계정은 기존 그대로
  - [x] 고객 도메인의 게시판 주소(목록 · 상세 · slug 주소 301 · 없는 주소 404) 시험
  - [x] 기획서 · TASK 의 낡은 문구 정리, 미구현 항목을 후속 후보로
- **테스트:** client 12 / admin 1건 보강 / 실제 서버: 다른 사업체 · 자기 사업체 계정 버튼, 고객 도메인 Host 요청 (도메인 조회만 임시 응답, 브라우저의 실제 고객 도메인 접속은 운영 배포 때 확인)
- **완료 조건:** 다른 사업체 계정에 버튼이 보이지 않고, 고객 도메인에서 새 게시판이 열린다 ✅

### T-146: 게시판 설정 — 정렬 · 글 수 · 검색 노출 ✅
- **담당:** 풀스택
- **선행:** T-144
- **참조:** 기획서 4장, BM-03
- **작업 내용:**
  - [x] 왼쪽 메뉴 `게시판 생성` — 추가할 수 없는 요금제는 요금제 안내, 보기 전용 계정은 안내
  - [x] 기본 정렬(최신 · 오래된 · 제목), 페이지당 글 수(자동 · 10 · 20 · 30) — 공지 포함. 상단 고정은 언제나 먼저
  - [x] 새 게시판의 검색 제목 · 설명 · 노출 — 코드형 · 테마형 메타, 노출을 끄면 글 화면까지 noindex · 사이트맵 제외
- **범위 밖:** 목록 컬럼 선택, 공지의 검색 설정, 소셜 공유 문구
- **완료 조건:** 고른 정렬 · 글 수가 홈페이지에 나오고, 검색 노출을 끈 게시판이 사이트맵에서 빠진다 ✅

### T-147: 필드 관리 마무리 ✅
- **담당:** 풀스택
- **선행:** T-146
- **참조:** 기획서 BM-04
- **작업 내용:**
  - [x] 칸 설정에서 기본값 입력 · 비우기 — 유형을 바꾸면 비운다
  - [x] `글 목록에 표시` — 관리자 글 관리 목록에 값 표시
  - [x] 연락처 · 이메일 · 링크 타입 — 서버 형식 검사(링크는 http · https 만), 공개 상세에서 누를 수 있게
- **범위 밖:** 공개 목록 · 전체 글에 칸 값 표시, 날짜시간 · 금액 · 파일 타입
- **완료 조건:** 고른 기본값이 새 글에 채워지고, 표시한 칸의 값이 글 목록에 나온다 ✅

### T-148: 게시판 디자인 · 카드형 ✅
- **담당:** 풀스택
- **선행:** T-147
- **참조:** 기획서 BM-08, D-13 (기획안 v2.2)
- **작업 내용:**
  - [x] 기획안 v2.2 를 기획서에 합침 — 메뉴 4장, 범위 D-13
  - [x] `게시판 디자인` 탭 — 유형 카드, 유형별 표시 설정. 유형은 홈페이지 연결에서, 정렬 · 글 수는 기본 정보에서 옮김
  - [x] 카드형 — 코드형 · 테마형 화면, 요약, 고른 칸 값 (마이그레이션 0041)
  - [x] 갤러리 · FAQ · 목록형에 디자인 값 적용
- **범위 밖:** 실시간 미리보기, 초안 · 발행 · 버전, 컬럼 너비 · 카드 스타일 · 배지 색, 조회수
- **완료 조건:** 고른 유형과 표시 설정이 코드형 · 테마형 홈페이지에 나온다 ✅

### T-149: 카테고리 ✅
- **담당:** 풀스택
- **선행:** T-148
- **참조:** 기획서 BM-09 (기획안 v2.2 BRD-005)
- **작업 내용:**
  - [x] 표 `board_categories` · 글의 `category_id` (마이그레이션 0042, RLS)
  - [x] `카테고리` 탭 — 추가 · 이름 · 숨김 · 순서 · 삭제(글을 옮길 곳 선택, 휴지통 글 포함). 기본 게시판은 없음
  - [x] 글쓰기 · 수정의 카테고리 칸, 글 관리 목록의 분류 이름 · 걸러 보기
  - [x] 홈페이지 분류 탭 `?c=` — 코드형 · 테마형, 검색 · 페이지 이동에 유지. 게시판 복제 때 분류도 복제
- **범위 밖:** 2단계 분류 · 합치기 · 분류 검색 · 코드, 전체 글의 분류 필터, 글 상세의 분류 표시
- **완료 조건:** 분류를 만들어 글에 붙이면 홈페이지에서 분류 탭으로 걸러 볼 수 있다 ✅

### T-150-A: 권한 탭 · 회원만 읽기 ✅
- **담당:** 풀스택
- **선행:** T-149
- **참조:** 기획서 BM-10 · 11.1 (기획안 v2.2 BRD-006)
- **작업 내용:**
  - [x] `권한` 탭 — 글 읽기 누구나 · 회원만, 글쓰기는 관리자만 표시. 회원 기능이 꺼졌으면 고를 수 없고 경고
  - [x] 공개 글 목록 · 상세 API 에서 방문자 회원 토큰 검사 (401 · 403), 응답 캐시 금지
  - [x] 홈페이지 서버는 글을 읽지 않고, 브라우저가 로그인 확인 뒤 읽는다 — 코드형 · 테마형, 로그인 안내 · 돌아올 주소
  - [x] 사이트맵(백엔드 · 홈페이지) · 검색(noindex)에서 제외
- **범위 밖:** 회원 글쓰기 (T-150-B), 편집자 역할 · 승인 · 권한 테스트
- **완료 조건:** 회원만 게시판의 글이 로그인한 회원에게만 보이고, 공개 캐시 · 사이트맵 · 검색에 남지 않는다 ✅

### T-150-B: 회원 글쓰기 ✅
- **담당:** 풀스택
- **선행:** T-150-A
- **참조:** 기획서 BM-10 · 9.2 · D-14
- **작업 내용:**
  - [x] 권한 탭 글쓰기 `관리자만` · `회원도`, 고를 수 없는 이유 표시 (병원 업종 · 회원 기능 꺼짐 · 필수 칸)
  - [x] 홈페이지 회원 글쓰기 · 고치기 · 삭제 API — 작성 회원 칸 (마이그레이션 0043), 자기 글만, 1시간 10개
  - [x] 홈페이지 [글쓰기] · 글쓰기 화면 · 내 글 [수정] [삭제] — 코드형 · 테마형
  - [x] 관리자 글 목록에 `회원 작성 · 이름`
- **범위 밖:** 비회원 글쓰기 · 신규 글 알림 · 신고 (T-151), 승인 뒤 공개, 홈페이지 폼의 추가 칸 · 사진
- **완료 조건:** `회원도` 게시판에서 회원이 글을 쓰고 자기 글만 고치거나 지울 수 있고, 병원 업종은 서버가 막는다 ✅

### T-151-A: 운영 설정 — 비밀글 · 새 글 알림 ✅
- **담당:** 풀스택
- **선행:** T-150-B
- **참조:** 기획서 BM-11 (기획안 v2.2 BRD-007)
- **작업 내용:**
  - [x] `운영 설정` 탭 — 비밀글 허용 · 새 글 알림
  - [x] 비밀글 (마이그레이션 0044) — 목록 제목만, 상세는 쓴 회원 · 관리자만, 캐시 · 사이트맵 제외. 회원 · 관리자 글쓰기의 비밀글 선택
  - [x] 회원 새 글 실시간 알림 (관리자 화면, 문의 알림과 같은 채널)
- **범위 밖:** 비회원 글쓰기 · 신고 (T-151-B), 알림톡 · 메일 알림, 댓글 · 첨부
- **완료 조건:** 비밀글 내용이 쓴 회원 · 관리자에게만 보이고, 켠 게시판의 새 글이 관리자 화면에 알림으로 뜬다 ✅

### T-151-B: 비회원 글쓰기 · 신고 ✅
- **담당:** 풀스택
- **선행:** T-151-A
- **참조:** 기획서 BM-11 · D-08
- **작업 내용:**
  - [x] 운영 설정 `비회원 글쓰기 허용` — 병원 업종 · 필수 칸 차단
  - [x] 비회원 글쓰기 (이름 · 글 비밀번호 bcrypt · 동의 · reCAPTCHA · IP 1시간 5개), 글 비밀번호로 고치기 · 지우기 · 비밀글 열기 (틀린 횟수 제한) — 마이그레이션 0045
  - [x] 신고 (한 사람 한 번, 3건 자동 비공개) · 관리자 `신고된 글` 처리 · 감사 로그
  - [x] 코드형 · 테마형 화면, 관리자 글 목록 `비회원 · 이름`
- **범위 밖:** 댓글 · 첨부, 승인 뒤 공개, 알림톡 · 메일, 금칙어 필터, 신고 알림
- **완료 조건:** 비회원이 글을 쓰고 비밀번호로만 고치거나 지울 수 있고, 신고된 글을 관리자가 처리한다 ✅
- **후속:** 댓글 · 첨부(비공개 저장소), 초안 · 발행 · 버전, 승인, 편집자 역할, 조회수, 업종별 시작 구성(병원은 고객 후기 제외)
- **법률 확인은 오픈 전 필수 (기획서 11.3, D-14):** 의료법 제56조에 따른 병원 차단 범위, 개인정보 수집 고지, 권리 침해 신고 · 게시 중단 절차

### T-152: 게시판 마무리 — 갭 분석 보완 ✅
- **담당:** 풀스택
- **선행:** T-151-B
- **참조:** 기획안 v2.2 대조 (조정 범위 약 93%), 기획서 BM-10 · BM-11 · 11장
- **작업 내용:**
  - [x] 공개 사이트의 `write_access` · `allow_guest` 를 실제로 열리는지로 (병원 업종 · 회원 기능 꺼짐 · 회원만 읽기면 끔) — 홈페이지가 막힐 [글쓰기] · 비회원 폼을 그리지 않게
  - [x] 기본 게시판(공지)의 운영 설정 · 비밀글을 서버에서 막음 (409)
  - [x] 공개 글 상세의 이전 · 다음 글을 DB 창 함수로 — 게시판 글 id 를 전부 읽지 않음
  - [x] 틀린 글 비밀번호를 글마다가 아니라 사업체 · IP 마다 셈
  - [x] reCAPTCHA: 비회원 글쓰기는 그 폼의 토큰만(action), Google 장애는 503 안내
  - [x] TASK · 기획서 문서 드리프트 정리, BM-02 기본 필드는 후속으로 표시
- **범위 밖:** 신고 자동 비공개 기준 조정 (후속 후보)
- **완료 조건:** 갭 분석의 실제 갭 1~6 해소, 문서가 코드와 맞는다 ✅

### T-153: 게시판 목록 검색 · 필터 ✅
- **담당:** Codex / 관리자 프런트엔드
- **선행:** T-152
- **참조:** BM-01, 사용자 요청(2026-11-06): 테마형 공지 페이지는 스킵하고 다음 작업 진행
- **작업 내용:**
  - [x] 이름 검색 · 유형(목록/갤러리/FAQ/카드) · 사용 상태 복합 필터
  - [x] URL 조건 복원 · 결과 수 · 검색 초기화 · 결과 없음 안내
  - [x] 필터와 관계없이 기존 글쓰기 · 수정 바로가기 유지
  - [x] 기획서 · Codex 인수인계 문서 갱신
- **완료 조건:** 게시판을 이름 · 유형 · 상태로 찾아 글 관리 · 설정으로 이동할 수 있다.
- **범위 밖:** 테마형 공지 페이지(사용자 스킵), 목록 URL · 수정일 칸 · 복제 · 삭제, 서버 검색 API
- **검증:** 관리자 전체 475개 통과, 타입 검사 · 빌드 통과, lint 오류 0(기존 경고 5). 실제 브라우저 미확인. 상세는 `docs/04-report/codex-board-handoff.md` 참조.

### T-154: 전체 글 카테고리 필터 ✅
- **담당:** Codex / 관리자 · 백엔드
- **선행:** T-153
- **참조:** BM-05, 사용자 진행 승인 (2026-11-06)
- **작업 내용:**
  - [x] 전체 글 API에 `category_id` UUID 조건 추가 — 기존 사업체 · 게시판 · 검색 · 상태 · 휴지통 조건과 함께 적용
  - [x] 게시판 선택 시 해당 카테고리만 표시, 숨김 표시 · 로딩 · 오류 재시도 · 빈 카테고리 안내
  - [x] 게시판 변경 시 카테고리 초기화, 필터 변경 시 페이지 · 글 선택 초기화, 이전 결과를 기다리는 동안 글 선택 방지
  - [x] API · 관리자 회귀 테스트, 기획서 · Codex 인수인계 갱신
- **완료 조건:** 전체 글을 게시판별 카테고리로 찾고 제목 · 상태 · 휴지통과 함께 사용할 수 있다.
- **범위 밖:** 카테고리 2단계 · 합치기, 테마형 공지 페이지(계속 스킵), 날짜 · 내용 검색 (작성자 이름 T-169 완료)
- **검증:** `docs/04-report/codex-board-handoff.md`의 T-154 기록 참조.

### T-155: 게시판 목록 홈페이지 주소 · 설정 수정일 ✅
- **담당:** Codex / 관리자 · 백엔드 응답 · 공통 타입
- **선행:** T-154
- **참조:** BM-01, 사용자 다음 작업 진행 요청 (2026-11-06)
- **작업 내용:**
  - [x] 목록에 공유 도메인 기준 홈페이지 주소와 새 창 열기 링크 추가 — 기본 공지는 `/notice`, 새 게시판은 `/b/{slug}`
  - [x] 사용 안 함 게시판 · 테마형 기본 공지 · 템플릿 확인 전 기본 공지는 주소만 표시, 사업체 slug 없으면 확인 불가 안내
  - [x] API · 공통 Board 타입에 기존 DB `updated_at` 추가, 목록에 게시판 설정 수정일 표시(브라우저 시간대)
  - [x] 날짜가 없거나 잘못됐을 때 현재 날짜로 대신하지 않음, 글 관리 · 설정 링크와 검색 유지
  - [x] 테스트 · 기획서 · Codex 인수인계 기록 갱신
- **완료 조건:** 목록에서 홈페이지 주소와 게시판 자체 설정 수정일을 확인할 수 있다.
- **범위 밖:** 목록 복제 · 삭제, 고객 도메인 우선 주소 표시, 테마형 공지 페이지(계속 스킵), 글 최근 수정일 집계
- **검증:** `docs/04-report/codex-board-handoff.md`의 T-155 기록 참조.

### T-156: 게시판 목록 복제 · 휴지통 이동 ✅
- **담당:** Codex / 관리자 프런트엔드
- **선행:** T-155
- **참조:** BM-01, 사용자 다음 작업 진행 요청 (2026-11-06)
- **작업 내용:**
  - [x] 목록에서 기존 복제 API 호출, 설정 · 칸만 복제 후 복사본 설정 화면으로 이동
  - [x] 이름 · 글 수 · 홈페이지 메뉴/주소 영향을 확인한 뒤 기존 휴지통 API 호출, 검색 조건을 유지하며 목록 갱신
  - [x] 보기 전용에는 작업 버튼 숨김, 기본 게시판 삭제 금지, 복제 요금제 한도 확인
  - [x] 처리 중 모든 행의 복제 · 삭제 버튼 잠금, API 실패 안내와 원본 목록 유지
  - [x] 전용 회귀 테스트 · 기획서 · Codex 인수인계 갱신
- **완료 조건:** 설정 화면을 거치지 않고 목록에서 복제하거나 휴지통으로 옮길 수 있다.
- **범위 밖:** 영구 삭제 · 자동 파기, 예제 게시판 생성, 테마형 공지 페이지(계속 스킵). 서버 API · DB · 권한 정책 변경 없음.
- **검증:** `docs/04-report/codex-board-handoff.md` T-156 기록 참조.

### T-157: 첫 게시판 예시 안내 ✅
- **담당:** Codex / 관리자 프런트엔드
- **선행:** T-156
- **참조:** BM-01 빈 화면, 사용자 다음 작업 진행 요청 (2026-11-07)
- **작업 내용:**
  - [x] 추가 게시판이 없으면 기본 공지 유무와 관계없이 소식 · 사진 모음 · 자주 묻는 질문 · 채용 안내 예시 표시
  - [x] 보기 전용 · 한도 초과 · 조회 미확인/오류에는 예시 생성 링크를 두지 않음
  - [x] 허용된 `example` ID만 생성 화면의 이름 · 설명 · 유형에 반영, 알 수 없는 값은 기본 폼
  - [x] 기존 생성 단계에서 수정 · 검토 후 만들기로 저장 — 자동 생성 요청 · 예제 글 · 추가 필드 없음
  - [x] 기존 추가 게시판이 있으면 검색 결과 없음과 첫 생성 안내를 구분, 테스트 · 기획서 · 인수인계 갱신
- **완료 조건:** 처음 쓰는 고객이 예시를 고르고 수정한 뒤 기존 생성 절차로 게시판을 만들 수 있다.
- **범위 밖:** 업종별 프리셋, 유형별 기본 필드 자동 추가, 샘플 글 자동 생성, 테마형 공지 페이지(계속 스킵). 서버 API · DB · 권한 정책 변경 없음.
- **검증:** `docs/04-report/codex-board-handoff.md` T-157 기록 참조.

### T-158: 전체 글 사용자 필드 값 표시 ✅
- **담당:** Codex / 관리자 프런트엔드
- **선행:** T-157
- **참조:** BM-04 · BM-05, 사용자 다음 작업 진행 요청 (2026-11-07)
- **작업 내용:**
  - [x] 전체 글과 글 휴지통의 제목 아래에 해당 게시판의 `show_in_list` 필드 값 표시
  - [x] 게시판 ID별 기존 필드 쿼리 캐시 공유, 값 없는 행은 추가 조회 생략
  - [x] 표시 해제 · 삭제 · 정의 없는 값 · 빈 값 제외, 홈페이지 비표시 여부와 관리자 표시 구분
  - [x] 선택지 이름 · 숫자 0 · 아니오 · 별점 · 사진 있음 등 기존 표시 규칙 재사용
  - [x] 필드 로딩 · 실패/재시도 처리, 글 링크와 필터 · 일괄 작업 유지, 테스트 · 문서 반영
- **완료 조건:** 여러 게시판을 섞어 보아도 각 글의 필드 정의로 선택한 값만 읽을 수 있다.
- **범위 밖:** BM-03 목록 컬럼 설정 UI, 공개 목록의 필드 표시 확대, 필드 검색/정렬. 서버 API · DB · 권한 정책 변경 없음. 테마형 공지는 계속 스킵.
- **검증:** `docs/04-report/codex-board-handoff.md` T-158 기록 참조.

### T-159: 목록 표시 필드 선택 · 공개 목록형 표시 ✅
- **담당:** Codex / 관리자 · 홈페이지 · 백엔드
- **선행:** T-158
- **참조:** BM-03 · BM-04 · BM-08, 사용자 다음 작업 진행 요청 (2026-11-07)
- **작업 내용:**
  - [x] 새 게시판의 목록형 · 카드형 디자인 탭에서 목록에 표시할 추가 정보 선택, 필드별 즉시 저장 정책 유지
  - [x] 홈페이지 비표시 칸은 관리자 전용임을 안내, 이름 · 순서 · 공개 여부는 필드 관리로 연결
  - [x] 공개 목록 API의 목록형 `list_fields` 추가, 표시 선택 · 홈페이지 표시 · 삭제 · 빈 값 선별
  - [x] 코드형 · 테마형 목록 제목 아래 값 표시, 사진/링크는 글자, 긴 값 줄바꿈, 비밀글 값 제외
  - [x] 저장 실패/재시도 · 보기 전용 · 중복 요청 방지와 기존 카드형/다른 유형 회귀 검증, 문서 갱신
- **완료 조건:** 디자인 탭에서 고른 추가 정보가 기존 관리자 목록과 목록형/카드형 홈페이지에 각 표시 정책대로 나온다.
- **범위 밖:** 독립 표 열 · 열 너비/순서 설정, 공개 갤러리/FAQ 필드 표시, 필드 검색/정렬. DB 스키마 · 인증/권한 정책 변경 없음. 테마형 공지는 계속 스킵.
- **검증:** `docs/04-report/codex-board-handoff.md` T-159 기록 참조.

### T-160: 갤러리 · FAQ 목록 추가 정보 표시 ✅
- **담당:** Codex / 관리자 · 홈페이지 · 백엔드
- **선행:** T-159
- **참조:** BM-03 · BM-08, 사용자 다음 작업 진행 요청 (2026-11-07)
- **작업 내용:**
  - [x] 디자인 탭의 기존 필드 선택을 갤러리 · FAQ에도 제공, 기본 게시판 제외와 즉시 저장 정책 유지
  - [x] 공개 `list_fields`를 갤러리 · FAQ까지 확대, 홈페이지/목록 표시 · 삭제 · 빈 값 · 선택지 이름 처리 유지
  - [x] 코드형 · 테마형 갤러리 제목 아래, FAQ 질문 아래(펼치기 전에도)에 추가 정보 표시
  - [x] 긴 값 줄바꿈, 사진/링크는 글자, 모든 유형의 비밀글 값 제외 검증
  - [x] 목록형 · 카드형 회귀 및 관리자 유형별 노출 검증, 기획서 · 인수인계 기록 갱신
- **완료 조건:** 기존 표시 설정이 네 게시판 유형의 홈페이지에 일관되게 적용된다.
- **범위 밖:** 독립 표 열/너비/순서, 공개 검색 조건 확장. DB · 로그인 · 권한 정책 변경 없음. 테마형 공지는 계속 스킵.
- **검증:** `docs/04-report/codex-board-handoff.md` T-160 기록 참조.

### T-161: 전체 글 작성일 기간 필터 ✅
- **담당:** Codex / 관리자 · 백엔드
- **선행:** T-160
- **참조:** BM-05, 사용자 다음 작업 진행 요청 (2026-11-07)
- **작업 내용:**
  - [x] 전체 글에서 시작일/종료일과 제목 검색을 함께 적용, 기간만 초기화 가능
  - [x] 브라우저 시간대의 날짜를 시작 포함/다음 날 자정 제외인 UTC 조회 범위로 변환, 서머타임 고려
  - [x] 기존 게시판 · 분류 · 상태 · 휴지통 조건과 조합, 기간 적용/해제 시 페이지와 선택 초기화
  - [x] API `created_from`/`created_before` 시간대 있는 시각 검사, 잘못된 범위 거부, 목록과 total에 같은 조건 적용
  - [x] 최초 저장일 기준(공개/수정일과 구분), 경계값 · 단일 날짜 · 페이지 수 · 다른 사업체 격리 · 뷰어 조회 시험
- **완료 조건:** 관리자가 작성일로 글을 찾고 종료일 마지막 순간의 글도 놓치지 않는다.
- **범위 밖:** 내용/작성자 검색, 수정일/공개일 필터, DB · 로그인 · 권한 정책 변경. 테마형 공지는 계속 스킵.
- **검증:** `docs/04-report/codex-board-handoff.md` T-161 기록 참조.

### T-162: 카테고리 합치기 동선 ✅
- **담당:** Codex / 관리자 프런트엔드
- **선행:** T-161
- **참조:** BM-09, 사용자 다음 작업 진행 요청 (2026-11-07)
- **작업 내용:**
  - [x] 카테고리별 합치기 버튼과 대상 선택/확인 화면, 같은 게시판의 다른 분류만 선택
  - [x] 기존 DELETE+move_to API 재사용, 휴지통만 있는 원본도 대상 선택 가능
  - [x] 원본 카테고리 삭제 · 휴지통 글 이동 · 숨김 대상의 홈페이지 영향 안내
  - [x] 실패 시 선택 유지/재시도, 처리 중 중복 실행/닫기/대상 변경 방지, 보기 전용 작업 숨김
  - [x] 기존 분류 삭제/합치기 성공 시 게시판별 조회와 전체 글 캐시 함께 무효화, 사라진 분류 필터 해제, 테스트 · 문서 갱신
- **완료 조건:** 원본/대상을 확인하고 카테고리를 합친 뒤 최신 분류와 글 목록을 볼 수 있다.
- **범위 밖:** 2단계 분류, 여러 원본 일괄 합치기, 서버 API · DB · 로그인 · 권한 정책 변경. 테마형 공지는 계속 스킵.
- **검증:** `docs/04-report/codex-board-handoff.md` T-162 기록 참조.

### T-163: 코드형 게시판 목록 중복 제목 정리 ✅
- **담당:** Codex / 홈페이지 프런트엔드
- **선행:** T-162
- **참조:** T-140-B 후속 후보, 사용자 다음 작업 진행 요청 (2026-11-07)
- **작업 내용:**
  - [x] 코드형 추가 게시판은 히어로 제목을 유지하고 목록의 반복 제목을 시각적으로 숨김
  - [x] 목록/갤러리/FAQ/카드 및 회원 목록이 공유하는 목록 컴포넌트에 적용
  - [x] 제목 노드와 aria-labelledby를 유지해 목록 영역의 접근성 이름 보존
  - [x] 게시판 설명 · 검색 · 카테고리 · 글쓰기 · 페이지 이동 유지, 기본 공지/테마형의 제목은 그대로 표시
  - [x] 유형별/빈 목록/기본 공지/테마형 회귀 시험, 기획서 · 인수인계 기록 갱신
- **완료 조건:** 코드형 추가 게시판 목록에서 게시판 이름이 화면에 두 번 반복되지 않는다.
- **범위 밖:** 로그인 안내 · 글쓰기/상세 제목 재설계, 공지/테마형 제목 변경, 서버 API · DB · 권한 정책 변경. 테마형 공지 페이지는 계속 스킵.
- **검증:** `docs/04-report/codex-board-handoff.md` T-163 기록 참조.

### T-164: 카테고리 이름 · 표시 상태 검색 ✅
- **담당:** Codex / 관리자 프런트엔드
- **선행:** T-163
- **참조:** BM-09, 사용자 다음 작업 진행 요청 (2026-11-07)
- **작업 내용:**
  - [x] 이름 부분 검색(앞뒤 공백 · 대소문자 무시), 홈페이지 표시/숨김 복합 필터, 전체/결과 수와 초기화
  - [x] 검색 결과 없음과 분류 자체가 없는 상태 구분, 기존 전체 목록 응답으로 즉시 검색
  - [x] 검색 조건 적용 중 드래그 · 키보드 · 위아래 순서 변경 잠금, 초기화 후 전체 순서로 처리
  - [x] 필터 밖 분류도 합치기/삭제 이동 대상에 유지, 전체 수 기준 생성 한도 유지
  - [x] 조회 갱신 후 조건 유지/재필터, 다른 게시판 이동 시 초기화, 보기 전용 조회 및 기존 변경 동작 검증
- **완료 조건:** 관리자가 카테고리를 이름/표시 상태로 찾고 필터 밖 분류의 순서를 바꾸지 않는다.
- **범위 밖:** 2단계 분류, 여러 원본 일괄 합치기, URL 검색 조건 저장. 서버 API · DB · 로그인 · 권한 정책 변경 없음. 테마형 공지는 계속 스킵.
- **검증:** `docs/04-report/codex-board-handoff.md` T-164 기록 참조.

### T-165: 전체 글 수정일 기간 필터 ✅
- **담당:** Codex / 관리자 · 백엔드
- **선행:** T-164
- **참조:** BM-05, 사용자 다음 작업 진행 요청 (2026-11-07)
- **작업 내용:**
  - [x] 날짜 기준 작성일/수정일 선택, 검색을 누를 때만 기준/기간/제목 적용
  - [x] 기준 전환 적용 시 이전 날짜 조건 제거, 기간 초기화 시 양쪽 조건 제거
  - [x] 기존 달력 날짜 변환 재사용, 브라우저 시간대 · 종료일 포함 · 단일 경계 지원
  - [x] API updated_from/updated_before 시간대 검사와 역전 거부, 기존 필터/목록/total에 동일 조건 적용
  - [x] 페이지/글 선택 초기화, 휴지통/보기 전용 · 작성일 회귀 · 날짜 교차/테넌트 격리 검증
- **완료 조건:** 관리자가 최초 작성일과 마지막 수정일을 구분해 글을 찾을 수 있다.
- **범위 밖:** 공개일 필터, 본문 검색 (작성자 이름 T-169 완료), DB · 로그인 · 권한 정책 변경. 테마형 공지는 계속 스킵.
- **검증:** `docs/04-report/codex-board-handoff.md` T-165 기록 참조.

### T-166: 전체 글 공개일 기간 필터 ✅
- **담당:** Codex / 관리자 · 백엔드
- **선행:** T-165
- **참조:** BM-05, 사용자 다음 작업 진행 요청 (2026-11-07)
- **작업 내용:**
  - [x] 날짜 기준에 공개일 추가, 최초 공개 시각/미공개 글 제외/현재 상태와 구분 안내
  - [x] 검색 시 이전 기준 조건 제거, 기간 초기화는 세 기준 모두 제거, 기존 달력 날짜 변환 재사용
  - [x] API published_from/published_before 시간대 검사, 시작 포함/끝 제외, 역전/같은 경계 거부
  - [x] 기간 경계/미공개 글 제외, 목록/total/페이지/분류/상태 조합, 최초 공개 유지/휴지통 검증
  - [x] 기준 전환/오류/초기화/뷰어/테넌트 격리 및 작성일·수정일 회귀 시험, 기획서/인수인계 갱신
  - [x] CI에서 재발한 기존 지연 글꼴 CSS의 해제 뒤 DOM 접근 수정, 취소/늦은 응답 회귀 시험
- **완료 조건:** 관리자가 최초 공개 시각으로 글을 찾고 현재 공개 상태와 구분한다.
- **범위 밖:** 본문 검색 (작성자 이름 T-169 완료), 공개 시각 변경/예약 발행, DB · 로그인 · 권한 정책 변경. 테마형 공지는 계속 스킵.
- **검증:** `docs/04-report/codex-board-handoff.md` T-166 기록 참조.

### T-167: 긴 상호의 모바일 헤더 레이아웃 보완 ✅
- **담당:** Codex / 홈페이지 프런트엔드
- **선행:** T-166
- **참조:** T-140-B 후속 후보, 사용자 다음 작업 진행 요청 (2026-11-08)
- **작업 내용:**
  - [x] 상호 전용 span과 말줄임, 전체 이름/홈 링크/제목 속성 유지
  - [x] 작은 화면/접힌 헤더의 상호 영역 축소 허용, 로고 이미지와 메뉴 버튼의 축소 방지
  - [x] 펼친 데스크톱 상호 너비 유지로 기존 메뉴 overflow 측정/접기 보존
  - [x] 실제 SCSS 기반 Chromium 레이아웃 19개, 320px 기존 넘침 재현과 390px 캡처 확인
  - [x] 실제 Header의 로고 유무/전체 상호/계정 상태 단위 시험 및 기존 헤더 동작 회귀, 문서 갱신
- **완료 조건:** 긴 상호에서도 모바일 헤더의 계정 링크와 메뉴 버튼이 화면 안에 한 줄로 유지된다.
- **범위 밖:** 임의로 긴 계정 링크 문구/커스텀 로고 크기, 헤더 재설계, 서버 API · DB · 로그인 · 권한 정책 변경. 테마형 공지는 계속 스킵.
- **검증:** `docs/04-report/codex-board-handoff.md` T-167 기록 참조.

### T-168: 여러 카테고리 원자적 일괄 합치기 ✅
- **담당:** Codex / 관리자 · 백엔드
- **선행:** T-167
- **참조:** BM-09, 사용자 다음 작업 진행 요청 (2026-11-08)
- **작업 내용:**
  - [x] 원본 2~29개와 다른 대상 하나 선택/영향 확인, 숨김 대상·휴지통 글 이동 안내
  - [x] POST categories/merge API, UUID/중복/대상 중첩/같은 게시판/삭제 여부 전체 검증
  - [x] 분류 행 잠금, 글 이동·원본 소프트 삭제·감사 기록을 단일 커밋으로 처리, 캐시 갱신
  - [x] 처리 중 변경/닫기/중복 실행 방지, 실패 시 선택 유지/재시도, 목록 변경 시 부분 실행 차단
  - [x] 검색 밖 전체 분류 제공, 뷰어/기본 게시판/기능 플래그 보호, 실패 롤백·조회 갱신 시험
- **완료 조건:** 여러 원본을 한 대상에 전부 합치거나 전부 취소하며 일부만 삭제/이동하지 않는다.
- **범위 밖:** 2단계 분류, 여러 대상 분배, DB · 로그인 · 권한 정책 변경. 테마형 공지는 계속 스킵.
- **검증:** `docs/04-report/codex-board-handoff.md` T-168 기록 참조.

### T-169: 전체 글 작성자 이름 검색 ✅

- [x] 전체 글/글 휴지통에 회원·비회원 작성자 이름 입력과 검색 적용/빈 값 해제.
- [x] GET /api/v1/posts의 author(최대 100자)로 목록에 표시되는 회원 이름·비회원 이름 부분 검색. 앞뒤 공백 제거, 대소문자 무시, %/_/역슬래시는 글자 그대로.
- [x] 기존 탈퇴 회원 이름 표시 정책 유지. 관리자 계정 이름·이메일·전화번호·본문은 검색하지 않는다.
- [x] 제목·게시판·분류·상태·세 날짜·휴지통과 교집합, total/페이지 동일 조건. 사업체/RLS·뷰어 조회 정책 유지.
- [x] 검색 시 페이지/글 선택 초기화, 입력만으로 조회하지 않음, 기간 초기화는 작성자 유지.
- **검증:** `docs/04-report/codex-board-handoff.md` T-169 기록 참조.

### T-170: 전체 글 본문 검색 ✅

- [x] GET /api/v1/posts의 body_q(최대 100자), 앞뒤 공백 제거/빈 값 해제/대소문자 무시/LIKE 특수문자 글자 검색.
- [x] Tiptap 문단·제목과 중첩 목록/인용/표의 문단, 이전 p/ul 본문 지원. 같은 문단의 서식으로 나뉜 글자는 순서대로 연결하고 줄/문단/목록 항목 경계는 유지.
- [x] 사진 주소·대체 글자·링크 주소·서식 속성·JSON 키는 검색 대상에서 제외. 원문을 응답에 추가하지 않음.
- [x] 제목·작성자·게시판·분류·상태·날짜·휴지통 조건과 교집합, DB에서 total/페이지 동일 조건 처리, RLS/뷰어 조회 유지.
- [x] 입력만으로 요청하지 않음, 검색 시 페이지/선택 초기화, 빈 값 해제와 기간 초기화 시 본문 조건 유지.
- **검증:** `docs/04-report/codex-board-handoff.md` T-170 기록 참조.

### T-171: 관리자 게시판별 글 표 보기 ✅

- [x] 추가 게시판의 글 관리에 추가 정보 표시 방식(기본 제목 아래/표 개별 열) 제공. 화면을 새로 열면 기본 보기이며 서버 설정을 저장하지 않음.
- [x] 같은 게시판의 목록 표시/미삭제 필드만 display_order 순서로 열을 구성. 0/아니오/선택지 이름/사진·URL 글자/빈 값 표시와 관리자 전용 칸 유지.
- [x] 두 보기가 기존 제목·상태·작성자·분류·날짜/수정 링크와 작업 핸들러를 공유. 고정/공개/삭제/복원·뷰어 정책 유지.
- [x] 필드 로딩 잠금/오류·재시도/없음 안내, 갱신 후 남은 칸이 없으면 기본 보기. 화면 전환은 검색·페이지·요청을 바꾸지 않음.
- [x] 키보드로 접근하는 가로 스크롤 표, 긴 값 줄바꿈. 실제 페이지 컴포넌트의 브라우저 픽스처에서 390/1280px 페이지 넘침 없음 확인.
- **범위 밖:** 열 너비·순서 저장, 전체 글/공개 홈페이지 표 보기, DB/API·로그인·권한 정책 변경.
- **검증:** `docs/04-report/codex-board-handoff.md` T-171 기록 참조.

### T-172: 관리자 표 열 순서·크기 개인 저장 ✅

- [x] 관리자 게시판별 표의 추가 정보 열 앞/뒤 이동과 좁게/보통/넓게 최소 크기 선택. 제목/작업 열은 유지.
- [x] 현재 사업체·계정·게시판별로 브라우저에 필드 ID 순서와 크기만 저장. 이름/글 값은 저장하지 않음. 서버/홈페이지/제목 아래 순서와 독립.
- [x] 초기화, 기본 필드 순서/크기 복귀, 사라진 열 제외·새 열 뒤에 추가, 저장 데이터 형식 검증과 최근 100개 범위 제한.
- [x] 저장 실패 시 화면 선택 유지/안내·재시도, 계정 정보 없을 때 저장 차단, 뷰어 개인 보기 허용과 기존 쓰기 권한 유지.
- [x] 관리자 전체 테스트와 브라우저 픽스처에서 390/1280px, 크기 변경/새로고침 후 복원/초기화 확인.
- **범위 밖:** 서버 동기화/공유 설정, 픽셀 직접 입력/드래그, 전체 글/공개 홈페이지 표 설정, DB/API·로그인·권한 변경.
- **검증:** `docs/04-report/codex-board-handoff.md` T-172 기록 참조.

### T-173: 공개 목록형 추가 정보 표 보기 ✅

- [x] 추가 목록형 게시판 디자인에서 홈페이지 추가 정보를 제목 아래/표의 개별 열로 저장. 기존 JSON 설정 사용, 기본 공지 제외.
- [x] 읽기 권한 확인 후 공개·목록 표시 칸의 key/label/field_type만 목록 응답 list_columns로 제공. 빈 결과에도 열 정의 유지, 숨김/삭제 칸 제외.
- [x] 코드형/테마형 공통 표: 기존 제목 링크·고정/비밀 표시·날짜 설정, 0/아니오/사진·URL 글자·빈 값 — 처리. 비밀글 값은 서버와 화면에서 제외.
- [x] 검색·분류·페이지·회원 읽기/캐시 규칙 유지. 이전 API/표시 칸 없음은 제목 아래 보기로 복귀. 다른 유형은 기존 표시 유지.
- [x] 서버/관리자/홈페이지 테스트와 타입·빌드·린트 통과. 공유 표/스타일 브라우저 픽스처 390/1280px 네 조합 확인.
- **범위 밖:** 공개 열 너비/순서, 관리자 개인 설정 서버 동기화, DB 스키마·로그인·권한 정책 변경.
- **검증:** `docs/04-report/codex-board-handoff.md` T-173 기록 참조.

### T-175: 신고 자동 비공개 기준 · 신고 알림 ✅ (Claude, 2026-11-09)

- [x] 운영 설정 `신고가 몇 건 모이면 글을 숨길까요` — 자동으로 숨기지 않음(알림만) · 3 · 5(기본) · 10건. `boards.settings.operation.report_hide_count`, 그 밖의 값은 400. 저장하지 않은 게시판은 5건 (예전 3건 → 서로 다른 IP 3곳으로 아무 글이나 숨길 수 있던 위험 완화)
- [x] 신고될 때마다 관리자 화면 실시간 알림 (`new_report`, 게시판 이름 · 제목 · 자동 숨김 여부만 — 사유 · 신고자 없음). 알림이 실패해도 신고는 저장
- [x] 홈페이지 시험 간헐 실패 수정 — `DeferredStylesheets` 가 시험 환경이 정리된 뒤(document 없음) 늦게 붙이려다 처리 안 된 오류로 CI 를 실패시키던 것 (PR #102 frontend 실패의 원인). 응답이 없거나 화면이 사라졌으면 붙이지 않음, 재현 시험 추가
- **범위 밖:** 신고 사유별 기준, 신고자 신뢰도, 메일 · 알림톡 알림. DB 변경 · 로그인 · 권한 정책 변경 없음

### T-176: 테마형 공지 페이지 ✅ (Claude, 2026-11-10)

- **참조:** T-141 범위 밖 · 후속 후보, 사용자 다음 작업 진행 요청 (2026-11-09)
- **코드 시작점:** `apps/client/app/[tenant_slug]/notice/[[...path]]/page.tsx`, `components/board/ThemeBoardRoute.tsx`, `lib/publicPosts.ts`(`boardPageKey`), `middleware.ts`(`isMissingBoardRoute`), `services/board.py`(`list_public_boards(include_notice)`), `site_settings.py`(`_menu_candidates`)
- [x] 테마형도 공지를 코드형과 같은 `/{slug}/notice` · `/{slug}/notice/{글}` 로 — 템플릿을 바꿔도 주소 · 검색 결과가 그대로. 목록 · 상세 · 검색 · 페이지 이동은 테마형 게시판 화면 재사용
- [x] 테마형이면 공개 사이트 응답 `boards` · 메뉴 후보(`board:{id}`)에 공지 게시판 포함 — 코드형은 템플릿 공지 페이지 그대로(포함 안 함). 사용 안 함이면 빠짐
- [x] 사이트맵에 테마형 공지 · 공지 글 (메뉴에서 숨기면 뺌). `/b/notice` 는 계속 404, 없는 글 · `write` · `edit` 주소는 미들웨어에서 404
- [x] 관리자: "지금 템플릿에는 표시되지 않습니다" 표시 제거, 테마형에서도 공지 열기 · 홈페이지에서 보기 링크, 홈페이지 연결 탭 메뉴 켜고 끄기가 테마형 키(`board:{id}`)로
- **테스트:** backend 3 / client 9 / admin 4 (기존 3 수정). 실제 서버(개발 DB 복사본): 병원 A 로 바꿔 공지 작성 → 일반 기본으로 되돌린 뒤 목록 · 상세 · 검색 · 메뉴 · 사이트맵 · 404 주소 확인
- **범위 밖:** 처음부터 테마형인 고객의 공지 게시판 만들기(지금은 코드형을 거친 고객만 공지가 있다), 테마형 메뉴 순서 변경. DB · 로그인 · 권한 정책 변경 없음

### T-174: 공개 표 열 순서·최소 크기 설정 ✅

- [x] 추가 목록형 디자인의 표 모드에서 공개 표시 칸의 앞/뒤 이동, 좁게/보통/넓게 최소 너비(128/160/256px), 초기화 제공.
- [x] 기존 디자인 저장 버튼으로 게시판 공통 설정 저장. 변경만으로 요청하지 않으며 실패 후 선택 유지/재시도. 기존 뷰어 잠금 적용.
- [x] 기존 design JSON에 키/크기만 최대 20개 저장. 잘못된 키/크기/중복/한도 초과 거부, 이름/글 값 저장 없음.
- [x] 공개·목록 표시 미삭제 필드만 저장 순서로 선별하고 새 칸은 기존 필드 순서로 뒤에 추가. 원시 저장 키는 공개 사이트 응답에 내보내지 않고 읽기 확인 뒤 목록 API로만 제공.
- [x] 코드형·테마형 모두 헤더/값에 같은 크기 적용, 제목·작성일 순서와 기존 표시/회원·비밀글 규칙 유지. 이전 열 응답은 보통 크기.
- [x] 관련 서버/관리자/홈페이지 테스트, 타입·빌드·린트 및 실제 부모 목록 컴포넌트의 브라우저 픽스처 네 조합 확인.
- **범위 밖:** 픽셀 직접 입력/드래그, 다른 유형/전체 글 표, 관리자 개인 열 설정 서버 동기화, DB 스키마·로그인·권한 정책 변경.
- **검증:** `docs/04-report/codex-board-handoff.md` T-174 기록 참조.

### T-179: 카테고리 2단계 ✅ (Claude, 2026-11-10)

- **참조:** 후속 후보 · BM-09 "2단계(상위 · 하위)는 후속", 사용자 순서대로 진행 요청 · 플랜 승인(DB 변경 머지 포함) (2026-11-10)
- **정한 것:** 2단계까지만(하위의 하위 없음). 글은 상위 · 하위 어디에나 붙인다. 상위로 걸러 보면 하위 글도 함께. 이름은 상위가 달라도 게시판 안에서 하나, 한도는 전체 30개 그대로. 하위가 있는 분류는 다른 분류 아래로 옮기기 · 삭제 · 합치기 불가(하위도 함께 합치면 가능). 숨긴 상위의 하위도 홈페이지 탭에서 빠진다. 순서는 형제끼리. 지금 분류는 모두 1단계로 남는다
- **T-179-A 서버** ✅ — 코드 시작점: `services/board_category.py`(`_check_parent` · `post_in_category`), 마이그레이션 `0046_board_category_parent.py`
  - [x] `board_categories.parent_id` (비어 있으면 1단계, 인덱스), 모델 · 스키마(`CategoryCreate` · `CategoryUpdate` · `CategoryResponse` · `PublicCategory`)에 `parent_id`
  - [x] 만들기 · 수정에서 상위 검사(같은 게시판 · 지우지 않은 1단계 · 자기 자신 아님 · 하위가 있으면 옮기기 불가). 상위를 바꾸면 새 형제의 맨 뒤로
  - [x] 하위가 있는 분류 삭제 409, 합치기는 하위가 남는 원본이 있으면 409
  - [x] 관리자 게시판별 글 · 전체 글 · 공개 글 목록의 분류 조건이 하위 분류 글까지 포함
  - [x] 공개 사이트 `categories` 에 `parent_id`, 숨긴 상위의 하위는 뺌. 게시판 복제 때 상하위 유지. 감사 기록에 `parent_id`
  - **테스트:** backend 8 (만들기 · 목록, 상위 규칙 6가지, 옮기기 · 되돌리기, 삭제 · 합치기 차단, 상위 필터 3곳 + 공개, 숨김 상위, 복제, 뷰어)
- **T-179-B 관리자 화면** ✅ — 코드 시작점: `apps/admin/src/lib/categoryTree.ts`, `pages/BoardCategoriesPage.tsx`
  - [x] 카테고리 탭: 상위 바로 아래 하위를 들여 보여 줌(`↳`, `하위 N개`), 추가 폼에 `상위 카테고리`(1단계만), 이름 바꾸기 폼에서 상위 변경 · 1단계로 되돌리기
  - [x] 순서: 위아래 · 끌기는 형제 안에서만(다른 상위로 끌면 안내), 서버에는 상위 → 하위 펼친 전체 순서
  - [x] 하위가 있는 분류: 상위 변경 칸 잠금 · 합치기 버튼 끔 · 삭제 창에서 하위 이름을 알려 주고 삭제 버튼 없음
  - [x] 글쓰기 · 글 목록 · 전체 글 · 합치기 · 삭제 이동 대상에 `상위 › 하위` 이름, 상위 뒤에 하위 순서
  - **테스트:** admin 11 (트리 정렬 · 이름 · 형제 이동 4, 카테고리 탭 6, 글쓰기 고르기 1), 기존 2개 파일은 목록 안에서 찾도록 수정
- **T-179-C 홈페이지** ✅ — 코드 시작점: `apps/client/lib/categoryTabs.ts`, `templates/dyna/components/board/BoardCategoryTabs.tsx`, `components/board/ThemeBoard.tsx`
  - [x] 첫 줄은 `전체` + 상위만. 상위나 그 하위를 고르면 둘째 줄에 `전체`(= 상위 주소) + 하위, 하위를 고르면 상위 탭도 켜짐. 하위 없는 상위는 둘째 줄 없음. 주소는 그대로 `?c={id}`
  - [x] 코드형(dyna, `board-tabs__list--sub` 작은 탭 · 점선 구분) · 테마형 모두. 방문자 글쓰기 고르기는 `상위 › 하위`
  - **테스트:** client 9 (탭 계산 · 글쓰기 고르기 4, 코드형 4, 테마형 1)
- **범위 밖:** 분류 코드, 3단계 이상, 끌어서 상위 바꾸기

### T-180: 쓰고 있는 선택지 옮기기 ✅ (Claude, 2026-11-10)

- **참조:** 후속 후보 · 기획서 8.4 "선택 옵션 수정 — 기존 값이 쓰이는 경우 경고 · 매핑 제공", 사용자 순서대로 진행 요청 · 플랜 승인 (2026-11-10)
- **코드 시작점:** `services/board_field.py`(`choice_counts` · `remap_choice`), `components/boards/ChoiceRemapDialog.tsx`, `FieldEditorForm.tsx`
- [x] 칸 목록 응답에 `choice_counts` — 선택지마다 그 값을 쓰는 글 수(휴지통 포함). 따로 API 를 두지 않고 기존 목록에 붙였다
- [x] `POST /boards/{id}/fields/{field_id}/choices/remap` `{source, target}` — target 이 null 이면 값 비우기. 같은 게시판 글(휴지통 포함)을 잠그고 한 번에 바꾸며, 감사 기록 `BOARD_FIELD_CHOICE_REMAPPED`(원본 · 대상 · 글 수, 글 내용 없음)와 같은 커밋. 홈페이지 캐시 갱신
- [x] 다중 선택은 글의 목록 안에서만 바꾸고 겹치면 하나로, 비면 칸 값을 지움. 필수 칸은 값 비우기 409. 선택지 칸이 아니면 400, 없는 선택지 · 같은 선택지 400, 삭제한 칸 404
- [x] 관리자 칸 편집: 쓰고 있는 선택지에 `글 N개` · [옮기기]. 쓰고 있는 선택지를 지우면 오류 대신 옮기기 창 → 옮긴 뒤 화면에서 빠지고 [칸 저장]으로 지움. 확인 문구에 영향 글 수 · 바뀌는 값, 값 비우기는 되돌릴 수 없다고 안내
- **테스트:** backend 14 (글 수, 단일 옮기기 → 지우기, 다중 합치기 · 비우기, 단일 비우기, 감사 기록, 잘못된 요청 5, 필수 칸, 선택지 아님 · 삭제한 칸, 다른 게시판, 다른 사업체 · 로그인 · 뷰어), admin 6
- **범위 밖:** 값 있는 칸의 타입 변환, 되돌리기 버튼(반대로 다시 옮기면 됨 — 값 비우기는 제외). 옮기면 글의 수정일이 바뀐다. DB 구조 · 로그인 · 권한 정책 변경 없음

### T-181: 관리자 열 설정 계정(서버) 저장 ✅ (Claude, 2026-11-10)

- **참조:** 후속 후보 "관리자 개인 열 설정 서버 동기화(BM-03)", 사용자 순서대로 진행 요청 · 플랜 승인(DB 변경 머지 포함) (2026-11-10)
- **코드 시작점:** `services/preference.py`, `api/v1/endpoints/preferences.py`, 마이그레이션 `0047_admin_user_preferences.py`, `apps/admin/src/hooks/usePostTableLayoutSync.ts`
- [x] 표 `admin_user_preferences`(tenant_id · user_id · key · value JSON, 계정마다 key 하나, 테넌트 격리 RLS) — 나중에 다른 개인 화면 설정에도 쓴다
- [x] `GET` · `PUT` · `DELETE /api/v1/me/preferences/post-table/{board_id}` — 로그인한 본인 것만, 같은 사업체 게시판만(아니면 404), `BOARD_MANAGER` 기능. 값은 칸 ID 순서(20개 · 중복 없음) · 크기(좁게 · 보통 · 넓게)만, 다른 속성 거부. 초기화는 소프트 삭제, 다시 저장하면 되살림
- [x] 보기 전용 계정도 자기 열 설정은 저장(`/me/preferences/` 만 쓰기 허용 — 다른 쓰기는 그대로 403)
- [x] 관리자: 바꾸면 화면 · 이 브라우저에 바로, 계정에는 0.4초 뒤 마지막 설정만. 계정에 설정이 있으면 그것을 쓰고, 없는데 이 브라우저에 있으면 한 번 옮김. 불러오기 · 저장 실패는 안내 + [계정에 다시 저장], 화면 · 브라우저 설정은 유지. 초기화는 계정 설정도 지움
- **테스트:** backend 15 (저장 · 덮어쓰기, 초기화 · 되살리기, 계정 · 게시판 분리, 잘못된 값 8, 없는 · 다른 사업체 게시판, 로그인, 뷰어, RLS), admin 8 (불러오기, 마지막 설정 한 번 저장, 브라우저 설정 옮기기, 초기화, 저장 실패 · 다시 저장, 불러오기 실패, 뷰어, 응답 형식 검사)
- **범위 밖:** 여러 탭 실시간 동기화, 픽셀 너비. 로그인 · 결제 · 배포 변경 없음

### T-182: 값이 있는 칸의 유형 바꾸기 ✅ (Claude, 2026-11-10)

- **참조:** 후속 후보 · 기획서 8.4 "필드 타입 변경 — 데이터 마이그레이션 도구는 후속", 사용자 다음 작업 진행 요청 · 플랜 승인 (2026-11-10)
- **정한 것:** 미리보기와 실행이 같은 계산. 바꿀 수 없는 글이 있으면 중단(기본) 또는 그 값만 비우기(필수 칸 불가). 휴지통 글 포함, 글 · 칸 · 감사 기록 한 커밋. 사진 칸으로는 못 바꾸고, 사진 칸은 짧은 글 · 긴 글 · 링크로만. 기본값도 함께 바꾸고 안 되면 비움
- **변환 규칙:** 선택지 ↔ 선택지는 선택지 그대로(여러 개 → 하나는 하나만 고른 글만), 숫자 ↔ 별점(1~5 정수), 그 밖에는 글자로 바꾼 뒤 새 유형으로 읽음(선택지는 이름, 예/아니오는 "예"/"아니오", 숫자는 쉼표 허용, 날짜는 `2026.1.5` · `2026/1/5` 도). 글 → 선택지는 서로 다른 값으로 선택지 자동 생성(여러 개는 쉼표로 나눔, 50개 넘으면 409)
- **T-182-A 서버** ✅ — 코드 시작점: `services/field_convert.py`
  - [x] `POST /boards/{id}/fields/{field_id}/convert/preview` `{field_type}` — 전체 · 가능 · 불가 수, 바뀌는 예 5개, 바꿀 수 없는 글 20개(제목 · 값 · 이유), 만들 선택지, 기본값 유지 여부. 저장하지 않음
  - [x] `POST .../convert` `{field_type, clear_failed}` — 글을 잠그고 바꿈, 불가가 있는데 `clear_failed` 가 아니면 409, 필수 칸 비우기 409. 감사 기록 `BOARD_FIELD_TYPE_CONVERTED`(전 · 후 유형, 바꾼 · 비운 글 수), 홈페이지 캐시 갱신. 응답에 바뀐 칸(글 수 · 선택지별 글 수 포함)
  - **테스트:** backend 23 (미리보기 무변경, 중단, 비우기 · 감사, 필수 칸, 글 → 하나 고르기 · 기본값, 글 → 여러 개, 선택지 50개 초과, 여러 개 → 하나 · 글자, 하나 → 여러 개, 규칙 8가지, 긴 글 → 짧은 글, 막힌 유형 3, 휴지통 · 빈 칸, 다른 게시판 · 사업체 · 로그인 · 뷰어)
- **T-182-B 관리자 화면** ✅ — 코드 시작점: `apps/admin/src/components/boards/FieldEditorForm.tsx`, `FieldConvertDialog.tsx`
  - [x] 값이 있는 칸의 잠긴 유형 옆 [유형 바꾸기] → 새 유형(지금 유형 · 사진 제외, 사진 칸은 짧은 글 · 긴 글 · 링크만) → 미리보기(가능 · 불가 수, 바뀌는 예, 만들 선택지, 기본값 비움 안내)
  - [x] 바꿀 수 없는 글 목록(글 수정 링크 · 값 · 이유, 20개 넘으면 "외 N개"), 비우기 체크(필수 칸은 잠금) 전에는 [유형 바꾸기] 잠금. 성공하면 결과 알림 후 편집을 닫고 새 칸으로
  - **테스트:** admin 5 (미리보기 · 링크 · 비우기 체크, 바꾸기 요청 · 편집 닫기, 필수 칸, 미리보기 실패 · 기본값 안내, 사진 칸 대상)
- **범위 밖:** 바꿀 수 없는 글을 하나씩 고치는 화면(글 수정 링크만), 칸 합치기 · 다른 게시판으로 옮기기, 되돌리기 버튼. DB 구조 · 로그인 · 권한 정책 변경 없음

### T-183: 새 게시판 유형별 추천 칸 ✅ (Claude, 2026-11-10)

- **참조:** 후속 후보 · 기획서 BM-02 "타입별 기본 필드 로딩 — 후속", 사용자 다음 작업 진행 요청 · 플랜 승인 (2026-11-10)
- **코드 시작점:** `services/board_presets.py`(`PRESETS`), `apps/admin/src/pages/BoardNewPage.tsx`
- [x] 추천 칸 정의는 서버에: 일반 목록 · FAQ 없음, 갤러리 촬영일(날짜) · 장소(짧은 글), 카드형 근무 형태(하나 고르기: 정규직 · 계약직 · 아르바이트 · 인턴, 목록 표시) · 근무지 · 마감일(날짜, 목록 표시) · 지원 링크(링크). 모두 필수 아님(회원 · 비회원 글쓰기를 막지 않게)
- [x] `GET /api/v1/boards/presets` — 유형마다 추천 칸. `POST /boards` 의 `preset_fields` — 그 유형의 키만(아니면 400, 게시판도 안 만듦), 겹치면 하나, 정의 순서로 게시판과 같은 커밋에 칸 생성
- [x] 관리자 만들기 2단계: 유형을 고르면 추천 칸이 모두 체크된 채 나오고, 체크를 풀면 뺀다(유형마다 선택 기억). 예시(채용 안내 등)로 시작해도 같다. 못 불러오면 안내하고 칸 없이 만든다. 완료 화면에 만든 추천 칸 수
- **테스트:** backend 7 (목록, 함께 만들기 · 순서 · 선택지 · 목록 표시 · 값 저장, 없이 만들기, 다른 유형 키 3, 뷰어 · 로그인), admin 3 + 기존 1 수정
- **범위 밖:** 업종별 프리셋(P2 · 병원 후기 법률 확인), 추천 칸 목록 고객 편집. DB · 로그인 · 권한 변경 없음

### T-184: 다른 게시판으로 글 옮기기 ✅ (Claude, 2026-11-10)

- **참조:** 후속 후보 "다른 게시판으로 글 이동" · 기획서 BM-05 · BM-06 "게시글 이동", 사용자 플랜 승인 (2026-11-10)
- **코드 시작점:** `services/post_move.py`, `apps/admin/src/components/boards/PostMoveDialog.tsx`, `apps/client/middleware.ts`(`movedPostPath`)
- [x] **T-184-A 서버** — `POST /posts/move/preview` · `/posts/move`. 이름 · 유형이 같은 칸만 값이 따라가고 선택지는 이름으로 맞춘다. 빠진 값은 감사 기록(`POST_MOVED` before)에. 공개 글은 받을 게시판 필수 칸, 공지는 관리자 글만(비밀 · 회원 · 비회원 글 차단), 같은 게시판 차단 — 하나라도 걸리면 409 전체 취소. 분류는 받을 게시판의 것만. 공지 공개 글이 생기면 샘플 비움. 글 변경 · 감사 한 커밋
- [x] 공개 `GET /public/site/{slug}/posts/{id}/location` — 사용 중인 게시판의 공개 글만, 게시판 주소만
- [x] **T-184-B 관리자 화면** — 전체 글 선택 줄 [다른 게시판으로], 글 수정 화면 [게시판 옮기기](옮긴 게시판의 수정 화면으로). 받을 게시판 · 분류를 고르면 미리보기, 옮길 수 없는 글이 있으면 막음
- [x] **홈페이지** — 미들웨어가 옮긴 글의 예전 주소를 새 주소로 301 (테마형은 글이 없을 때만, 코드형은 글 id 모양 주소마다 위치 확인, 고객 도메인은 slug 없이, 확인 실패면 그대로)
- **테스트:** backend 14 (미리보기 · 실행 · 감사, 선택지 이름 불일치, 같은 이름 다른 유형, 여러 게시판, 필수 칸, 같은 게시판, 공지 차단 · 샘플, 다른 게시판 분류, 휴지통 · 없는 글, 없는 게시판, 다른 사업체, 검증 · 로그인, 위치 2), admin 9, client 8
- **범위 밖:** 칸 연결을 직접 고르는 화면(지금은 이름 · 유형 자동), 게시판별 글 목록에서 여러 개 고르기. DB · 로그인 · 권한 변경 없음

### T-185: 메인 화면 최신 글 ✅ (Claude, 2026-11-11)

- **참조:** 후속 후보 "메인 화면에 다른 게시판 최신 글 배치" · 게시판 기획서 2.2 "메인 최신 글", 사용자 플랜 승인 (2026-11-11)
- **코드 시작점:** `services/board_latest.py`, `apps/admin/src/components/content/forms/LatestBoardFields.tsx`, `apps/client/lib/latestBoard.ts` · `components/sections/BoardLatest.tsx`
- [x] **서버** — 섹션 칸 `latest_board`(게시판 id) · `post_count`(3~8) 검사: 이 사업체의 지우지 않은 새 게시판 · 공지만, 회원만 읽기는 400. 빈 값 허용. `BOARD_LATEST` 를 테마형 추가 가능 섹션에(시작 문구는 제목만, 게시판 없음 — 테마 전환 때는 만들지 않음)
- [x] **관리자 화면** — 테마형 [섹션 추가] "최신 글" 폼(제목 · 게시판 · 개수), 코드형 최신 공지 폼에 게시판 · 개수(기본 공지 · 4개). 고른 게시판이 사라지면 다시 고르라고 알림
- [x] **홈페이지** — 테마형 최신 글 섹션(공개 글 최신순, 전체 보기, 고객 도메인이면 slug 없이). 게시판이 없거나 · 운영 중이 아니거나 · 회원만 읽기면 본문 · 메뉴에서 빠지고, 공개 글이 없으면 그리지 않음. 코드형 dyna 최신 공지는 고른 게시판의 글 · 링크로(찾을 수 없으면 공지)
- **테스트:** backend 13 (추가 · 시작 문구, 저장 · 정리, 빈 값, 개수 범위 3, 없는 게시판 2, 다른 사업체, 휴지통, 회원만, 코드형 섹션, 다른 섹션 무관) + 추가 가능 목록 1 수정, admin 4, client 8
- **범위 밖:** 여러 게시판을 섞은 최신 글, 사진 카드형 최신 글, 코드형 템플릿에 섹션 추가. DB · 로그인 · 권한 변경 없음

### T-186: 고객용 변경 기록 화면 ✅ (Claude, 2026-11-11)

- **참조:** 후속 후보 "고객용 감사 로그 화면" · 게시판 기획서 11.4, 사용자 플랜 승인 (2026-11-11 — 사업체도 자기 기록을 본다)
- **코드 시작점:** `services/tenant_audit.py`, `api/v1/endpoints/audit_logs.py`, `apps/admin/src/pages/AuditLogsPage.tsx` · `lib/auditLabels.ts`
- [x] **서버** — `GET /api/v1/audit-logs?kind=board|post|setup&page&limit` 자기 사업체 기록만 최신순. 내보내는 값은 한 일 · 대상 종류 · 한 사람(계정 이메일, 운영사 계정은 "운영사", 지운 계정은 "삭제된 계정") · 게시판 이름 · 대상 이름(글 제목 · 칸 · 카테고리) · 개수. IP · 이전 · 이후 원본 값은 내보내지 않음. 보기 전용 계정도 읽음
- [x] **관리자 화면** — [게시판 관리] → **변경 기록** (`/admin/boards/history`): 날짜 · 한 일 · 대상 · 한 사람 표, 종류 필터(전체 · 게시판 · 글 · 칸 · 카테고리), 20개씩 페이지. 모르는 기록은 원래 이름으로
- **테스트:** backend 11 (로그인, 실제 게시판 추가 기록, IP · 원본 값 숨김, 다른 사업체 · 운영사 조치 제외, 글 제목 · 개수, 옮긴 게시판 이름, 종류 필터, 잘못된 종류, 페이지 · 최신순, 한 사람 표시, 보기 전용), admin 5
- **알아 둘 점:** 슈퍼 어드민 대리 접속은 그 사업체 관리자 계정으로 기록돼 화면에서 구분되지 않는다 (구분하려면 기록에 칸 추가 — DB 변경이라 따로 결정)
- **범위 밖:** 기간 검색, 기록 내보내기, 섹션 · SEO 등 게시판 밖 변경 기록(지금은 남기지 않음). DB · 로그인 변경 없음

### T-187: 게시판 관리 UI/UX 시안 v3 적용 ✅ (Claude, 2026-11-11)

- **참조:** `CMS_게시판관리_UIUX_디자인시안_v3.html` (사용자 제공, 사이드바 · 헤더 제외), Codex 초안(오래된 브랜치 위 작업 · 별도 CSS)을 최신 main 위에 Tailwind 로 다시 적용 — 사용자 결정 (2026-11-11)
- **코드 시작점:** `components/boards/boardStyles.ts`(공통 Tailwind 묶음) · `BoardPageTitle.tsx` · `BoardDetailHeader.tsx` · `BoardDesignPreview.tsx`, `lib/boardWorkspace.ts`, `pages/BoardWorkspacePage.tsx`
- [x] **메뉴** — 게시판 관리 하위: 목록 · 만들기 · 디자인 · 필드 · 게시글 관리 · 카테고리 · 권한 · 휴지통 · 환경설정 · 신고된 글 · 변경 기록. 게시판별 메뉴는 마지막으로 작업한 게시판(탭 세션)의 그 화면으로, 칸 · 카테고리 · 권한 · 운영은 새 게시판만. 게시판별 화면에서는 그 화면을 여는 메뉴가 켜짐
- [x] **공통** — 제목 옆 물음표 도움말(들어온 뒤 10초 표시, 마우스 · 포커스로 다시, Escape 닫기), `← 게시판 관리` 링크 제거, 상세 화면에 "작업 중인 게시판" 고르기 · 주소 · 운영 상태
- [x] **게시판 목록** — 요약 카드 4개(전체 · 운영 중 · 전체 게시글 · 비활성), 상태 탭(숫자), 이름 · 주소 검색, 유형 필터, 표(유형 아이콘 · 홈페이지 주소 · 글 수 · 상태 · 수정일 · 설정 · 복제 · 휴지통), 새 게시판 여러 개 휴지통 이동, 10개씩 페이지, 도움말 띠
- [x] **디자인** — 왼쪽 설정(유형 카드) · 오른쪽 PC · 태블릿 · 모바일 샘플 미리보기(저장 전 값 반영)
- [x] **필드** — 기본 · 시스템 필드 6개(삭제 불가)와 사용자 정의 필드 구분, 0개 안내, 오른쪽 글쓰기 폼 미리보기
- [x] **그 밖** — 만들기 단계 표시 · 안내 패널, 휴지통 표, 게시글 관리 · 신고된 글 · 변경 기록 · 글쓰기 제목 형식, 카드 모양 통일
- **테스트:** admin 688 (새 11: 하위 메뉴 이동 4 · 메뉴 켜짐 1 · 도움말 2 · 목록 요약 · 페이지 · 여러 개 휴지통 3 · 미리보기 1, 바뀐 화면에 맞춘 기존 테스트 수정). 실제 화면 캡처(1440 · 390px)로 목록 · 디자인 · 필드 · 게시글 · 만들기 · 휴지통 확인
- **알아 둘 점:** 강조색은 시안의 보라색 대신 관리자 화면 색상 설정(blue-*)을 따른다. 시안의 승인 대기 · 댓글 · 첨부 같은 없는 기능은 화면에 넣지 않았다. 지운 글 목록은 따로 만들지 않고 게시글 관리의 '휴지통' 상태로 안내
- **범위 밖:** 사이드바 · 헤더 디자인, 서버 · DB 변경 없음

### T-188: 게시판 만들기 5단계 ✅ (Claude, 2026-11-11)

- **참조:** UI/UX 시안 v3 의 게시판 만들기 화면, 사용자 요청 (2026-11-11)
- **코드 시작점:** `apps/admin/src/pages/BoardNewPage.tsx`, `lib/boardLabels.ts` `BASE_FIELDS`
- [x] 단계: 기본 정보(이름 · 주소 이름 · 설명 · 바로 사용 · 상단 메뉴) → 유형 · 디자인(유형 카드) → 필드 구성(기본 필드 6개 + 유형별 추천 칸) → 권한 · 운영(처음 값 안내: 누구나 읽기 · 관리자 글쓰기 · 비밀글 · 알림 · 비회원 꺼짐) → 검토(요약) → [게시판 만들기]
- [x] 단계 표시(✓), 오른쪽 안내 패널, 제목 옆 [취소] (입력이 있으면 확인 뒤 목록으로)
- 서버로 보내는 값은 그대로 (이름 · 설명 · 주소 · 유형 · 상태 · 메뉴 · 추천 칸). 권한 · 운영은 만든 뒤 각 탭에서 바꾼다
- **테스트:** admin 689 (마법사 테스트를 5단계에 맞춰 고침, 취소 1 추가). 실제 화면 캡처로 다섯 단계 확인

### T-189: 게시글 예약 공개 ✅ (Claude, 2026-11-11)

- **참조:** 후속 후보 "예약 발행" · 기획서 BM-06, 사용자 플랜 승인 (2026-11-11)
- **코드 시작점:** `apps/backend/app/services/board.py` (`_published_now` · `_check_schedule` · `release_scheduled_posts`), `apps/admin/src/pages/BoardPostEditPage.tsx`, `lib/postStatus.ts`
- [x] 글 저장 API 가 `published_at` 을 받는다 — 공개 상태만, 지금보다 뒤 · 1년 안, 시간대 없는 값은 거절. 수정에서 null 은 예약을 풀고 지금 공개
- [x] 공개 조건에 "공개 시각이 지남" — 게시판 글 목록 · 상세 · 이전/다음 글 · 예전 주소 이동 · 사이트맵 · 신고
- [x] 공개를 거두면(임시저장 · 비공개) 예약도 풀린다. 일괄 공개는 예약 시각을 그대로 둔다
- [x] 공지 샘플은 예약 글이 실제로 공개될 때 비운다. 5분마다 `release_scheduled_posts` 가 막 공개된 글의 사업체 캐시를 비운다 (최근 10분 창)
- [x] 글쓰기: "공개 시각" 지금 바로 / 예약(날짜 · 시각) — 아직 공개된 적 없는 글 · 예약 글만. 버튼 [예약 공개]
- [x] 글 목록 · 게시글 관리: "예약 · MM/DD HH:mm" 태그
- **테스트:** backend 9 (공개 화면 전체 숨김 → 시각 지나면 보임, 지난 시각 · 1년 초과 · 공개 아님 · 시간대 없음 거절, 지금 공개, 다시 예약 · 공개 거두기, 일괄 공개, 캐시 비우기 작업) / admin 6 (예약 저장 · 시각 검사 · 임시저장 · 예약 풀기 · 공개된 글 · 목록 태그)
- **범위 밖:** DB 변경 없음 (기존 `published_at` 사용). 방문자 글은 예약 없음. 이미 공개된 글을 다시 예약하기, 공개 시각 알림

### T-190: 글 자동 보관 ✅ (Claude, 2026-11-11)

- **참조:** 후속 후보 "자동 저장" · 기획서 BM-06, 사용자 플랜 승인 (2026-11-11)
- **코드 시작점:** `apps/admin/src/lib/postDraft.ts`, `pages/BoardPostEditPage.tsx`
- **정한 것:** 서버가 아닌 **브라우저(localStorage)** 에 보관한다 — 공개 글을 서버에 자동 저장하면 쓰다 만 내용이 홈페이지에 나간다. 다른 컴퓨터에서는 이어 쓸 수 없다
- [x] 글쓰기 · 수정에서 입력을 멈추고 2초 뒤 제목 · 본문 · 추가 칸 · 분류 · 상단 고정 · 비밀글을 보관 (키 `cms-post-draft:{게시판}:{글|new}`). 저장 버튼 옆 "자동 보관됨 HH:mm"
- [x] 손대지 않은 글은 보관하지 않는다 — 편집기가 처음 알린 내용을 기준으로 비교
- [x] 다시 열면 "저장하지 않은 내용이 있어요" [이어서 쓰기] · [버리기]. 고르기 전에는 새로 보관하지 않아 보관본을 덮지 않는다
- [x] 저장에 성공하면 보관본 삭제. 보관한 뒤 다른 곳에서 저장한 글(수정일이 더 나중)이면 묻지 않고 삭제. 보기 전용 계정은 보관 · 안내 없음
- **테스트:** admin 6 (보관 · 손대지 않으면 보관 안 함 · 이어서 쓰기 뒤 저장 · 버리기 · 낡은 보관본 · 보기 전용). 실제 브라우저: 입력 → 새로고침 → 이어서 쓰기로 제목 · 본문 복원, 손대지 않은 화면은 보관 0개
- **범위 밖:** 서버 저장 · 기기 간 이어 쓰기, 예약 공개 시각 보관. DB · 백엔드 변경 없음

### T-191: 글 버전 이력 ✅ (Claude, 2026-11-11)

- **참조:** 후속 후보 "버전 이력" · 기획서 BM-06, 사용자 플랜 · DB 변경 승인 (2026-11-11)
- **코드 시작점:** `apps/backend/app/services/post_version.py`, `alembic/versions/0048_board_post_versions.py`, `apps/admin/src/components/boards/PostVersionsPanel.tsx`
- [x] DB: `board_post_versions` (제목 · 본문 · 칸 값 · 분류 · 상태 · 상단 고정 · 비밀글 · `saved_at` · `edited_by`), 테넌트 격리 RLS, 글이 실제로 지워지면 함께 삭제
- [x] 관리자가 글을 고쳐 저장할 때 고치기 직전 내용을 남긴다 — 바뀐 것이 없으면 남기지 않음, 글마다 최근 20개 (오래된 것은 실제 삭제 — 복구용 사본)
- [x] API: `GET /api/v1/boards/{id}/posts/{id}/versions` (최근 것부터) · `.../versions/{id}` (본문 포함). 바꾼 사람은 이메일, 지운 계정은 "삭제된 계정"
- [x] 글 수정 화면 아래 "이전 버전 (N)" — 펼치면 목록, 누르면 본문 미리보기, [이 버전으로 되돌리기]는 편집 칸만 채우고 저장해야 바뀐다. 보기 전용 계정은 보기만
- **테스트:** backend 6 (직전 내용 기록 · 바뀐 것 없으면 기록 안 함 · 최근 N개만 · 지운 계정 · 다른 사업체 404 · 없는 버전 404 · 로그인 필요) / admin 5 (목록 · 미리보기, 되돌리기 뒤 저장, 빈 목록, 보기 전용, 새 글)
- **범위 밖:** 방문자 · 비회원 · 회원이 고친 글, 일괄 처리 · 글 옮기기는 기록하지 않음. 두 버전 비교(diff), 공개 시각 되돌리기

### T-192: 게시판 관리 화면 폭 · 여백을 다른 관리자 화면과 같게 ✅ (Claude, 2026-11-11)

- **참조:** 사용자 요청 (2026-11-11) — 게시판 관리 페이지 콘텐츠 영역 폭 · 여백이 다른 페이지와 다르다
- **코드 시작점:** `apps/admin/src/components/boards/boardStyles.ts` `PAGE`
- [x] 바깥 틀을 다른 화면(대시보드 · SEO · 템플릿 등)과 같은 `space-y-6 p-6 md:p-8` 로 — 최대 폭 1480px · 가운데 정렬 제거 (게시판 목록 · 만들기 · 디자인 · 필드 · 휴지통 · 글 관리 · 신고 · 변경 기록 · 각 설정 탭)
- [x] 글쓰기 화면 `max-w-5xl`, 설정 · 권한 · 운영 · 홈페이지 연결 · 카테고리 폼의 `max-w-4xl` 제거
- [x] 제목 크기를 다른 화면과 같은 `text-2xl` 로 (26px → 24px)
- **테스트:** admin 706 그대로 통과. 1920px 화면 캡처로 대시보드와 좌우 끝(288px · 1888px)이 같은지 확인
- **범위 밖:** 화면 안 구성(카드 · 표)은 그대로

### T-193: 이미지 정리 작업이 쓰는 중인 사진을 지우던 문제 ✅ (Claude, 2026-11-11)

- **참조:** T-194(파일 첨부) 준비 중 발견 — 매일 03:00 `cleanup_orphan_files`
- **코드 시작점:** `apps/backend/app/workers/image.py` `_cleanup_orphan_files`
- **원인:** 30일 지난 "안 쓰는" 업로드 파일을 고를 때 갤러리 · 섹션 설정 · SEO 공유 이미지만 확인했다. 로고 · 파비콘(`site_settings`), 게시글 본문 · 사진 칸(`board_posts.body` · `custom_data`), 이전 버전(`board_post_versions`) 의 사진은 쓰는 중이어도 30일 뒤 저장소에서 지워질 수 있었다
- [x] 위 세 곳을 사용 중으로 본다 — 게시글 · 이전 버전은 같은 사업체 것만, 휴지통 글도 포함 (되살릴 수 있으므로)
- **테스트:** backend 1 (로고 · 파비콘 · 본문 · 사진 칸 · 휴지통 글 · 이전 버전 사진은 남고, 안 쓰는 파일만 삭제 — 고치기 전 코드에서는 실패 확인). 개발 DB 확인: 가장 오래된 업로드가 15일이라 실제로 지워진 파일 없음
- **범위 밖:** DB 구조 변경 없음

### T-194: 게시글 공개 첨부 파일 ✅ (Claude, 2026-11-11)

- **참조:** 후속 후보 "일반 파일 첨부" · 기획서 BM-06, 사용자 승인 (2026-11-11 "추천대로" — 새 테이블 포함)
- **코드 시작점:** `apps/backend/app/services/board_attachment.py`, `alembic/versions/0049_board_post_attachments.py`, `apps/admin/src/components/boards/PostAttachmentsField.tsx`
- [x] DB: `board_post_attachments` (글 ↔ `uploaded_files` 연결 · 순서, 빼면 소프트 삭제), 테넌트 격리 RLS
- [x] `POST /api/v1/boards/{id}/attachments` — PDF · HWP · HWPX · 워드 · 엑셀 · 파워포인트 · ZIP · JPG · PNG · GIF, 하나에 20MB. 확장자와 파일 앞부분 서명이 맞아야 한다(실행 파일 · 바꾼 확장자 거부). 파일 이름에서 경로 · 제어 문자 제거
- [x] 저장소에 `Content-Disposition` 으로 원래 이름(한글 포함 RFC 5987)을 함께 저장 — 내려받으면 원래 이름. `uploaded_files` 에 기록해 요금제 저장 용량에 함께 센다
- [x] 글 저장 · 수정에 `attachment_ids` (최대 5개, 이 순서). 다른 사업체 파일 · 본문 사진 id 거부. 보내지 않으면 그대로
- [x] 비밀글 · 회원만 읽는 게시판에는 붙일 수 없다 — 저장소가 익명 읽기라 주소를 알면 누구나 받기 때문. 첨부가 있는 글을 비밀글로 바꾸는 것도 거부
- [x] 미사용 정리: 글에 붙은 파일은 지우지 않고(휴지통 글 포함), 붙이지 않았거나 뺀 파일은 올린 지 30일 뒤 정리
- [x] 관리자 글쓰기: "첨부 파일" — 고르면 바로 올리고 목록 · 크기 · [빼기], 저장해야 붙는다. 막힌 게시판은 이유 안내
- [x] 홈페이지 글 상세 아래 "첨부 파일" 목록 — 테마형 · 코드형(dyna 공지 · 새 게시판). 잠긴 비밀글은 보이지 않음
- **테스트:** backend 12 (원래 이름 · 용량 집계, 나쁜 파일 3종 · 20MB 초과, 이름 정리, 붙이기 · 순서 · 빼기 · 모두 빼기, 공개 상세, 5개 초과 · 모르는 파일, 본문 사진 거부, 비밀글 · 회원 게시판, 미사용 정리) / admin 5 / client 4
- **범위 밖:** 비공개 첨부(회원만 · 서명 URL — B6 S3 전환과 함께), 방문자 · 회원 글 첨부, 이전 버전에 첨부 기록, 내려받기 횟수

### T-195: Nginx 업로드 한도 21MB ✅ (Claude, 2026-11-11)

- **참조:** T-194 PR 남은 것, 사용자 승인 (2026-11-11 — 배포 설정)
- [x] `nginx/nginx.conf` `client_max_body_size 20m` → `21m` — 앱의 파일 상한은 그대로 20MB, multipart 경계 · 헤더 여유분 때문에 정확히 20MB 파일이 Nginx 에서 413 으로 막히던 것
- **확인:** `nginx -t` 는 로컬에 인증서가 없어 그 줄에서 멈추는 것 외 문법 오류 없음. 운영 반영은 다음 배포 때

### T-197: 글 목록 📎 첨부 표시 ✅ (Claude, 2026-11-11)

- **참조:** T-195 홈페이지 점검 중 개선 아이디어, 사용자 요청 (2026-11-11 "표시 넣어줘")
- **코드 시작점:** `apps/backend/app/services/board_attachment.py` `posts_with_attachments`, `apps/client/components/board/AttachmentMark.tsx`
- [x] 관리자 글 목록 · 공개 글 목록 응답에 `has_attachments` — 한 번에 모아 조회, 비밀글은 표시하지 않음
- [x] 홈페이지: 테마형(목록 · 표 · 카드 · 갤러리 · FAQ) · dyna(공지 · 새 게시판 목록 · 표) 제목 옆 클립 (스크린 리더 "첨부 파일")
- [x] 관리자: 글 관리 제목 옆 클립, 게시글 관리 줄에 "📎 첨부"
- **테스트:** backend 1 (관리자 · 홈페이지 목록 표시) / admin 1 / client 2
- **범위 밖:** 메인 화면 최신 글 섹션

### T-196: 휴지통 30일 자동 영구 삭제 · [영구 삭제] ✅ (Claude, 2026-11-11)

- **참조:** D-06 결정 (2026-11-11 사용자 — 30일, 소프트 삭제 원칙 예외 승인), 기획서 BM-07
- **코드 시작점:** `apps/backend/app/services/board_trash.py`, `app/workers/scheduled.py` `purge_board_trash`, `apps/admin/src/lib/trash.ts`
- [x] 매일 04:30 휴지통에 30일 넘게 있던 게시판 · 글을 모든 사업체에서 실제 삭제 — 게시판째 지우면 글 · 필드 · 카테고리 함께(CASCADE), 글은 이전 버전 · 신고 · 첨부 연결 함께. 사진 · 첨부 파일은 미사용 정리가 저장소에서 지움
- [x] `DELETE /api/v1/boards/{id}/permanent` · `.../posts/{id}/permanent` — 휴지통에 있는 것만 (사용 중인 글 409 · 게시판 404), 보기 전용 계정 불가
- [x] 변경 기록 `BOARD_PURGED` · `POST_PURGED` (제목만), 자동은 "자동 정리"
- [x] 휴지통 목록에 `purge_at` · `deleted_by`(낱개 · 일괄 삭제 기록에서 찾음) — 관리자 게시판 휴지통 표 "N일 뒤 영구 삭제" · 지운 사람 · [영구 삭제], 글 관리 · 게시글 관리 휴지통 줄에 같은 안내, 글 관리 휴지통 줄 [영구 삭제]
- [x] CLAUDE.md 6장에 소프트 삭제 예외 기록, 기획서 D-06 결정
- **테스트:** backend 8 (30일 넘은 것만 · 29일은 남음 · 이전 버전 함께, 게시판째 글 함께, 변경 기록 "자동 정리", 영구 삭제는 휴지통에만, 게시판 영구 삭제, 다른 사업체 404, 휴지통 글 · 게시판 남은 기간 · 지운 사람) / admin 5
- **범위 밖:** 해지 사업체 데이터 파기(상위 기획서 10.2 #5), 게시글 관리 화면의 일괄 영구 삭제

### T-198: 해지 · 정지 사업체 데이터 파기 ✅ (Claude, 2026-11-11)

- **참조:** 상위 기획서 10.2 #5 · #6 · 15.2 · 15.7, 사용자 결정 · 플랜 승인 (2026-11-11 — 기본안, DB 칸 2개, 결제자 이름 · 이메일 5년 보관)
- **코드 시작점:** `apps/backend/app/services/tenant_purge.py`, `app/workers/billing.py` `purge_inactive_tenants`, `alembic/versions/0050_tenant_data_purge.py`
- [x] DB: `tenants.purge_notified_at` · `data_purged_at`
- [x] 파기일: 해지(CANCELLED) 구독 기간 끝 + 30일, 정지(SUSPENDED · PAST_DUE) + 90일. 다시 결제해 ACTIVE · TRIAL 이면 건너뜀
- [x] 매일 03:15 — 파기일 7일 전 관리자에게 예고 메일(한 번만), 예고 뒤 7일이 지나야 파기 (늦게 예고하면 파기도 늦춤)
- [x] 파기: `PURGE_TABLES` 33개 표에서 그 사업체 행 실제 삭제(관리자 계정 포함), 저장소 `{tenant_id}/` 폴더 통째로, 도메인 인증서(실서비스 모드), 캐시. 사업체 행은 이름만 남기고 주소를 `deleted-…` 로 풀어 다시 쓸 수 있게
- [x] 남김: 결제 · 요금제 변경 기록 · 구독(빌링키는 지움, 요금제 변경의 `changed_by` 는 비움) — 전자상거래법 5년. 운영사 변경 기록 `TENANT_DATA_PURGED`
- [x] 완료 메일, 슈퍼 어드민 사업체 목록 "데이터 파기됨 · 날짜"
- [x] CLAUDE.md 6 예외 · `tenant_id` 새 표는 `PURGE_TABLES`/`KEPT_TABLES` 에 넣는 규칙, 상위 기획서 10.2 #5 · #6 · 15.2 · 15.7, 운영 체크리스트에 개인정보처리방침 문구 (🧑)
- **테스트:** backend 8 (파기일 계산, 예고 한 번 · 예고 7일 뒤 파기, 늦은 예고, 정지 90일, 다시 결제하면 건너뜀, 33개 표 삭제 · 결제 기록 유지 · 빌링키 삭제 · 저장소 이 사업체만 · 다른 사업체 그대로 · 운영사 기록, 한 번만, 모든 tenant 표가 파기 · 보관 목록에 있는지) / superadmin 1
- **범위 밖:** 5년 지난 결제 기록 정리, 만료 안내 카카오 알림톡(#6 나머지)

### T-199: 이미지 저장소를 Chainguard MinIO 로 (B6 1단계) ✅ (Claude, 2026-11-11)

- **참조:** 운영 배포 체크리스트 B6, 사용자 승인 (2026-11-11 — Chainguard 먼저, S3 는 운영 준비 때)
- [x] `docker-compose.yml` · `docker-compose.prod.yml` MinIO 이미지 `minio/minio:latest` → `cgr.dev/chainguard/minio:latest` (CI 와 같음). 실행 명령 · 상태 확인(`mc ready local`) · 포트 그대로
- [x] 비루트(uid 65532) 실행 — 예전 공식 이미지로 만든 볼륨은 한 번 `chown -R 65532:65532` (compose 주석에 명령)
- [x] 개발 PC 실제 전환 — 볼륨을 먼저 복사해 두고 권한 변경 뒤 새 이미지로, 업로드 · 홈페이지 이미지 확인
- **확인:** 복사한 볼륨에서 기존 파일 353개 그대로 · 공개 읽기 · 한글 이름 올리기(내려받기 이름 유지) · 지우기, 빈 볼륨에서 시작 · `init_minio.py` · 익명 읽기
- **범위 밖:** S3 전환(B6 2단계) · B5 백업

### T-200: 이용약관 · 개인정보처리방침 페이지 ✅ (Claude, 2026-11-11)

- **참조:** 상위 기획서 10.2 #7 · 16.3, 사용자 플랜 · DB 변경 승인 (2026-11-11)
- **코드 시작점:** `apps/backend/app/services/site_policy.py`, `app/templates/policies/*.txt`, `apps/admin/src/pages/PoliciesPage.tsx`, `apps/client/components/policy/`, `templates/dyna/components/PolicyView.tsx`
- [x] DB: `site_settings.terms_body` · `privacy_body` · `policies_updated_at` (0051)
- [x] 기본 문안 — 사업체 이름 · 대표자 · 연락처 · 주소(사이트 설정), 문의 보관 기간(요금제), 접속 정보 90일, 운영 종료 후 30일 파기를 채운다. 비어 있으면 그때그때 만든다
- [x] 관리자 API `GET /api/v1/site-settings/policies` · `PUT .../policies/{terms|privacy}` (빈 글 = 기본 문안으로), 공개 API `GET /api/public/site/{slug}/policies/{kind}`. 저장하면 홈페이지 캐시를 비운다
- [x] 관리자 "약관 · 방침" 메뉴 — 두 문서 편집 · 저장 · 기본 문안으로 되돌리기 · 홈페이지에서 보기, 법률 확인 안내. 보기 전용 계정은 보기만
- [x] 홈페이지 `/{slug}/terms` · `/privacy` — 테마형(새 페이지) · dyna(템플릿 라우트, 서브 히어로 + 본문). 테마형 푸터 링크 추가, dyna 푸터 `#` → 실제 주소
- [x] [보기]: 테마형 가입 · 소셜 가입, dyna 가입 · 소셜 가입(약관 · 방침 각각) · 상담 · 예약(방침) — 새 탭
- **테스트:** backend 6 (기본 문안에 사이트 정보 · 요금제별 보관 기간, 저장 · 공개 · 되돌리기, 너무 긴 글 · 없는 종류, 로그인 · 보기 전용, 사업체 격리, 공개 404) / admin 4 / client 7. 실제 화면: dyna 방침 페이지 · 푸터 · 상담 · 가입 [보기] 주소 확인
- **범위 밖:** 약관 변경 알림 · 버전별 동의 기록, 홈페이지 문의 폼(ContactForm) 동의 칸 — 법률 확인 뒤

### T-201: 닫힌 사이트 안내 화면 ✅ (Claude, 2026-11-12)

- **참조:** 상위 기획서 10.2 #11 · 15.2, 사용자 요청 (2026-11-12 "추천대로")
- **코드 시작점:** `apps/backend/app/api/v1/endpoints/public.py` `get_site_availability`, `apps/client/middleware.ts`, `app/[tenant_slug]/paused/page.tsx`
- [x] 공개 API `GET /api/public/site/{slug}/availability` — ACTIVE · PAUSED, 사업체 이름 · 대표 전화. 없는 주소 · 삭제 · 파기된 사업체는 404
- [x] 미들웨어: 사이트 조회가 404 면 열려 있는지 묻고, 닫힌 사이트는 모든 주소를 `/{slug}/paused` 안내 화면으로 (캐시). 관리자 로그인 · 미리보기 · 사이트맵은 묻지 않음, 열린 사이트의 `/paused` 는 404
- [x] 안내 화면: "홈페이지를 잠시 쉬고 있어요" · 사업체 이름 · 전화 버튼, 검색 제외(noindex)
- **테스트:** backend 3 (열림 · 전화, 닫힘, 없음 · 파기 · 삭제 404) / client 5 (미들웨어: 닫힌 사이트 모든 주소 · 없는 사이트 · 열린 사이트의 안내 주소, 안내 화면 2). 실제 화면: 임시 닫힌 사업체로 홈 · 서브 · 게시판 주소 모두 안내, 없는 주소는 404 화면 확인 (임시 데이터 삭제)
- **범위 밖:** 상태 코드 503 (스트리밍 페이지라 200 + noindex)

### T-202: 문의 관리 — 상태별 건수 · 새로고침 · 페이지당 개수 ✅ (Claude, 2026-11-12)

- **참조:** 상위 기획서 10.2 #13 (AD-04), 사용자 요청 (2026-11-12)
- **코드 시작점:** `apps/backend/app/services/inquiry.py` `get_inquiries`, `apps/admin/src/components/inquiries/InquiryStatusTabs.tsx`
- [x] 문의 목록 응답에 `status_counts` — 상태 조건만 빼고 기간 · 유형 · 읽음 · 검색 조건 안에서 대기 · 처리중 · 완료 · 스팸 건수
- [x] 관리자: 상태 탭(전체 · 대기 · 처리중 · 완료 · 스팸 + 건수, 고르면 1쪽부터), [새로고침](목록 · 미처리 건수 다시 읽기, "HH:mm 기준"), 페이지당 10 · 20 · 50 · 100
- **테스트:** backend 1 (상태 조건과 무관 · 다른 조건은 따름) / admin 4. 실제 화면: 탭 건수 · 대기 탭 21건 · 새로고침 확인
- **범위 밖:** [알림톡으로 답장] — T-203 에서 test 모드로 처리

### T-203: 문의 [알림톡으로 답장] — test 모드 ✅ (Claude, 2026-11-12)

- **참조:** 상위 기획서 AD-04-M · 7.1 · 10.2 #13, 사용자 결정 (2026-11-12 — 사업자등록 전이라 실제 키 없이 test 모드로 먼저)
- **코드 시작점:** `apps/backend/app/services/notification.py` `send_inquiry_reply`, `apps/admin/src/components/inquiries/InquiryReplyPanel.tsx`
- [x] DB: `inquiries.reply_message` · `reply_channel`(KAKAO | SMS) · `replied_at` (마이그레이션 0052) — 마지막 답장
- [x] `POST /api/v1/inquiries/{id}/reply` — 알림톡(`INQUIRY_REPLY_V1`) → 꺼짐 · 실패면 문자(90바이트 넘으면 장문 LMS). 문의 알림과 같은 월 한도(BASIC 불가 · STANDARD 100건) 422, 둘 다 실패 502(기록 안 함). 대기 · 처리중이면 완료로, 읽음 처리
- [x] 관리자 문의 상세: [알림톡으로 답장 →] → 받는 사람 · 내용(1,000자, 글자 수) · 카톡 미리보기 · [보내기]. 보낸 뒤 "MM/DD HH:mm 알림톡으로 답장함" 기록, test 모드면 "실제로 발송되지 않았습니다" 안내
- [x] 공용 `Modal`(`packages/ui`): 화면보다 길면 제목은 두고 내용만 스크롤 — 답장 기록 + 입력란이 열리면 [보내기]가 화면 밖으로 밀려 누를 수 없던 문제 (모든 모달 공통)
- **테스트:** backend 18 (알림톡 · 기록 · 완료, 꺼짐 → 문자, 알림톡 실패 → 문자, 둘 다 실패, 스팸 유지, 마지막 답장, BASIC · 월 한도 422, 빈 · 공백 · 1,001자 400, 1,000자, 401, 404, 보기 전용 403, 다른 사업체 404, SMS/LMS 구분) / admin 3. 실제 화면: 대기 문의에 답장 → 테스트 모드 안내 · 완료 · 기록, 다시 답장 → 마지막 기록 갱신 (개발 데이터 되돌림)
- **범위 밖 · 🧑:** 실제 발송 — 사업자등록 → 카카오 채널 비즈 인증 → SENS 에 `INQUIRY_REPLY_V1` 틀 검수 (문구는 기획서 7.1). 답장 여러 번 이력(지금은 마지막 1건)

### T-204: 알림 받을 번호 [인증] ✅ (Claude, 2026-11-12)

- **참조:** 상위 기획서 AD-03 · 10.2 #13
- **코드 시작점:** `apps/backend/app/services/notification_settings.py` `update_settings`, `apps/admin/src/components/sns/AlertPhoneField.tsx`
- [x] DB: `notification_settings.recipient_phone_verified_at` (마이그레이션 0053)
- [x] `POST /api/v1/notification-settings/phone/send-code` · `/phone/verify` — 방문자 휴대폰 인증(`member_verification`)을 용도 `ADMIN_ALERT` 로 재사용 (6자리 · 3분 · 오입력 5회 · 60초 · 하루 5회, 월 알림 한도와 별개). test 모드면 응답에 개발용 인증번호
- [x] 설정 저장: 번호를 바꾸거나 다시 인증할 때 `phone_verification_id` 필수 — 그 번호 · `ADMIN_ALERT` · 30분 이내 · 1회용. 없으면 400 `PHONE_NOT_VERIFIED`(field `recipient_phone`), 저장 안 함. 같은 번호(인증 전 기존 번호 포함)는 그대로 저장 — 알림이 끊기지 않게
- [x] 관리자 SNS 설정 › 알림 채널: 번호 옆 [인증] → 인증번호 입력 · [확인] · 재전송 대기, "인증됨 / 인증 필요" 표시, 인증 안 한 새 번호는 저장 전에 안내
- **테스트:** backend 18 (발송 · 문구 · 용도, 월 한도 미포함, 재요청 429, 형식 400, 401, 보기 전용 403, 틀림 · 만료, 다른 사업체 404, 저장: 인증 · 미인증 · 확인 안 함 · 다른 번호 · 1회용 · 방문자 용도 거부 · 기존 번호 유지 · 기존 번호 인증 · 실패 시 미저장) + 기존 설정 테스트 인증 추가 / admin 4. 실제 화면: 미인증 저장 안내 → 인증 → 저장 → 새로고침 후 인증됨 (개발 데이터 되돌림)
- **범위 밖:** 운영 실제 문자 — SENS 키 (개인 번호로도 가능, 운영 체크리스트)

### T-205: 슈퍼 어드민 사업체 목록 — 만료일 · 방문자 · 문의 수 · 업종 필터 · 정렬 ✅ (Claude, 2026-11-12)

- **참조:** 상위 기획서 SA-02 · 10.2 #12
- **코드 시작점:** `apps/backend/app/services/super_tenant.py` `list_tenants`, `apps/superadmin/src/pages/TenantsPage.tsx`
- [x] 목록 응답에 `expires_at`(구독 이번 기간 끝, 체험 중이면 체험 종료 · 구독 없으면 null) · `visitors_30d`(최근 30일 순방문자 합) · `inquiries_30d`(최근 30일 문의, 삭제 제외) — DB 변경 없이 사업체별 하위 쿼리
- [x] `sort`: `created_desc`(기본) · `created_asc` · `name` · `expires_asc`(만료 없는 사업체는 뒤로) · `visitors_desc` · `inquiries_desc`, 그 밖의 값은 400
- [x] 슈퍼 어드민: 업종 필터(병원 · 펜션 · 스타트업 · 일반) · 정렬 선택, 칸 업종 · 플랜 · 만료일 · 방문자(30일) · 문의(30일). 필터 · 정렬을 바꾸면 1쪽부터
- **테스트:** backend 11 (계산 칸 — 30일 밖 · 삭제 문의 제외, 체험 종료일 · 구독 없음, 정렬 6가지, 기본 최신순, 잘못된 정렬 400, 업종 필터 + 쪽 넘김, 사업체 관리자 403) / superadmin 2. 실제 데이터: 개발 DB 사업체 5곳 정렬별 조회 확인
- **범위 밖:** 템플릿 관리 화면 · SA-06 [유예처리] (10.2 #12 나머지)

### T-206: 섹션 편집 저장 전 [미리보기] ✅ (Claude, 2026-11-12)

- **참조:** 상위 기획서 AD-02 · 10.2 #13
- **코드 시작점:** `apps/backend/app/services/section_draft.py`, `apps/admin/src/pages/SectionEditorPage.tsx`, `apps/client/app/[tenant_slug]/preview/page.tsx` `SectionDraftPreview`
- [x] `POST /api/v1/sections/{id}/preview` `{settings}` — 저장과 같은 검사 · 정리(`section.validate_settings`, 최신 글 게시판 검사) 뒤 Redis 에 10분 보관, `{token, page_key, expires_in}`. DB 에 쓰지 않는다
- [x] `GET /api/public/site/{slug}/draft/{token}` — 그 섹션 설정만 덮은 사이트(숨긴 섹션도 보이게), 캐시 안 함. 토큰 없음 · 만료 · 다른 사업체 주소는 404
- [x] 홈페이지 `/{slug}/preview?draft=` — 지금 템플릿(코드형은 섹션이 있는 페이지, 테마형은 홈)으로 그림, 안의 링크도 미리보기 유지. 배너 "저장 전 미리보기 — 아직 홈페이지에 반영되지 않았습니다 (10분)". 시간이 지나면 다시 누르라는 안내
- [x] 관리자 섹션 편집(기본 · 모바일 설정) 저장 바에 [미리보기] — 누르는 순간 새 탭(팝업 차단 방지), 실패하면 탭을 닫고 안내, 탭이 막히면 저장하지 않고 팝업 허용 안내
- **테스트:** backend 13 (미리보기 · 저장 안 됨 · 실제 홈 그대로, 숨긴 섹션 표시, 저장과 같은 검사 400, 서식 글 정리, 404, 401, 보기 전용 403, 다른 사업체 404, 공개: 없는 토큰 · 다른 사업체 주소 · 만료 404, 긴 토큰) / admin 3 / client 1. 실제 화면: 회사소개 서브 배너 제목을 바꿔 [미리보기] → 새 탭 회사소개 페이지에 바뀐 제목 · 실제 홈페이지는 그대로
- **범위 밖:** 업로드 이미지 원본 보관 (10.2 #13 나머지), 홈페이지 인라인 편집 모드는 이미 화면에서 바로 보며 고친다

### T-207: 결제 수단 카드 표시 · [삭제] ✅ (Claude, 2026-11-12)

- **참조:** 상위 기획서 AD-08 · 10.2 #13, 사용자 결정 (2026-11-12 — 자동 결제 중에는 삭제 불가 · 카드사와 끝 4자리 표시)
- **코드 시작점:** `apps/backend/app/services/payment.py` `delete_card` · `issue_billing_key`, `apps/admin/src/components/billing/tabs/PaymentMethodTab.tsx`
- [x] DB: `subscriptions.card_company` · `card_last4` (마이그레이션 0054) — 토스 빌링키 발급 응답에서 카드사 · 끝 4자리만, 전체 번호는 저장 안 함. 예전 등록 카드는 비어 있고 다시 등록하면 채워짐
- [x] 구독 응답에 `has_card`(빌링키는 싣지 않음) · `card_company` · `card_last4`
- [x] `DELETE /api/v1/billing/card` — 해지 · 체험 · 정지 상태에서만 빌링키 · 카드 표시를 지움(결제 기록 · 구독 상태는 그대로). 자동 결제 중(ACTIVE · PAST_DUE)이면 409, 카드 없으면 404, 분당 5회. 사업체 파기 때도 카드 표시를 함께 지움
- [x] 관리자 결제 수단: "신한카드 **** 1234" 표시, [삭제](확인창) — 자동 결제 중이면 잠그고 "카드 변경 또는 해지 뒤 삭제" 안내
- [x] 함께: `boardPostsTable.test.tsx` CI 시간 초과 — 무거운 파일이라 CI 에서 로컬의 5배쯤 느림(16초/21개), 파일 제한 시간을 20초로
- **테스트:** backend 15 (카드 표시 · 빌링키 미노출, 토스 응답 파싱, 끝 4자리 검사, 끝 4자리 칸 길이, 자동 결제 중 409 · 연체 409, 해지 · 체험 · 정지 삭제(결제 기록 유지), 없으면 404 · 구독 없음 404, 401, 보기 전용 403, 다른 사업체, 삭제 후 재등록) / admin 5. 실제 화면: test 모드 카드 등록 → 자동 결제 중 [삭제] 잠김 · 안내 → 해지 상태로 바꿔 삭제 → [카드 등록] (개발 데이터 되돌림)
- **범위 밖:** 토스 쪽 빌링키 폐기 API 호출 (우리 비밀키 없이는 결제에 쓸 수 없어 로컬에서만 지움)

### T-208: 슈퍼 어드민 템플릿 관리 화면 ✅ (Claude, 2026-11-13)

- **참조:** 상위 기획서 14.1 (템플릿 관리 — 추가 · 수정 · 배포) · 10.2 #12
- **코드 시작점:** `apps/backend/app/services/super_template.py`, `apps/superadmin/src/pages/TemplatesPage.tsx`
- [x] `GET /api/super/v1/templates` — 숨긴 것까지 전부, 업종 · 이름 순, 쓰는 사업체 수(적용 기록, 삭제 · 파기 제외)
- [x] `POST` — 새 **테마형** 템플릿 (색 · 글꼴은 다른 테마형에서 가져오고 고침, 처음엔 숨김). 코드형은 홈페이지 코드 배포가 필요해 만들지 않음
- [x] `PATCH /{id}` — 이름 · 설명 · 썸네일 · 최소 플랜 · 공개 여부, 테마형만 색 · 글꼴. 색이 바뀌면 쓰는 사업체 홈페이지 캐시를 비움. 비울 수 없는 칸의 null 은 무시
- [x] 검사: 색 · 글꼴 키는 영소문자, 값은 100자 · `; { } < > \\ /* url( expression(` 금지(:root 에 그대로 들어감), 40개까지. 썸네일은 `/...` 또는 http(s). 같은 이름 409. 모든 쓰기는 감사 로그(TEMPLATE_CREATED · TEMPLATE_UPDATED)
- [x] 숨겨도(is_active=false) 사업체 템플릿 목록에서만 빠지고, 이미 쓰는 사업체 홈페이지는 그대로 (공개 사이트는 적용 기록의 템플릿을 그대로 읽음)
- [x] 슈퍼 어드민 메뉴 "템플릿 관리": 표(업종 · 방식 · 최소 플랜 · 쓰는 사업체 · 공개/숨김), 쓰는 사업체가 있는 템플릿을 숨길 때 확인창, [새 테마형 템플릿] · [수정] 창(코드형은 색 · 글꼴 없이)
- **테스트:** backend 21 (목록 · 숨김 · 쓰는 수, 사업체 관리자 403 · 401, 만들기 · 가져오기 · 감사, 숨긴 템플릿은 사업체 목록에 없음, 위험한 색 값 4종 400, 썸네일 400, 색 없음 400, 같은 이름 409, 코드형에서 가져오기 400, 수정 · 공개 · 감사, null 무시, 숨겨도 홈페이지 그대로, 코드형 색 400, 이름 중복 409, 404, 403) / superadmin 5. 실제 화면: 개발 DB 템플릿 7개 표시 → 새 테마형(primary 색 변경) 숨김으로 만들기 → 공개 → 수정 창 (확인용 템플릿 삭제)
- **범위 밖:** 템플릿 삭제(숨김으로 대신), 썸네일 파일 올리기(주소 입력), 코드형 템플릿 추가(홈페이지 코드 배포)

### 1113 게시판 관리 수정 묶음 (T-209 ~ T-219)

**출처:** `docs/mockups/기획/게시판관리/1113수정.txt` (사용자, 2026-11-13). 권한 표 · 글 관리 화면 모양은 같은 폴더의 `CMS_게시판관리_와이어프레임_v2.html` (`permissionsPage` · `postsPage` 함수).
**담당:** Claude (2026-11-16 사용자 결정 — 순서대로 진행).
**사용자 결정 (2026-11-13):** 상세 탭 4개로 합침 · 유형은 웹진형 · 리뷰형 · 문의형 모두 추가. 답을 안 받은 두 개는 추천안으로 둠 — 열 넓이는 끌어서 조절(T-215), 회원 · 글 엑셀 가져오기는 이번 묶음에서 빼고 뒤로(아래 "범위 밖").
**공통 규칙:** 한 태스크 = 한 PR, `CLAUDE.md` 12장(worktree · 테스트 · 검증 · 커밋 형식). 실제 DELETE 는 T-196 휴지통 예외만. 서버 검사 없이 화면만 막지 않는다. ⚠️ DB 표시가 있는 태스크는 마이그레이션 PR 을 사용자 확인 뒤 머지한다.
**질문에 대한 답 (코드 확인 결과 — 작업 아님):**
- #4 주소 이름 `notice` 가 안 되는 이유: `notice` · `consult` · `reservation` 은 기본 게시판(공지사항 · 온라인 상담 · 예약)이 쓰는 주소이고, `new` · `trash` · `write` · `settings` · `posts` 는 관리자 · 홈페이지 주소와 겹친다 (`services/board.py` `RESERVED_BOARD_SLUGS`). 지금은 서버만 알고 있어 마지막 [만들기] 에서야 오류가 난다 → T-210 에서 이유와 함께 첫 단계에서 알려 준다.
- #6 회원 · 글 엑셀 가져오기: 지금 없다. 회원 정보는 개인정보 · 비밀번호 처리 정책이 먼저라 이번 묶음 밖.
- #7 웹진 · 문의 · 리뷰형이 없던 이유: 2단계(게시판 모듈 기획서 7장)에서 목록 · 갤러리 · FAQ(+카드)만 만들기로 했다. 웹진은 P2, Q&A 는 온라인 상담과 겹쳐 P1 이었다 → 사용자 결정으로 T-217 ~ T-219.
- #8 만들다가 다른 메뉴로 가면: 입력한 내용이 경고 없이 사라진다 ([취소] 버튼만 확인창). → T-210.
- #9 권한 · 운영을 못 고르는 이유: T-188 에서 단계를 줄이려고 "누구나 읽기 · 관리자 글쓰기" 고정, 만든 뒤 바꾸게 했다. 필드 구성은 추천 칸 체크로 고를 수 있다. → T-211.
- #11 열 넓이: 표 보기 → [열 순서·크기] 에서 좁게 · 보통 · 넓게 3단계로 이미 바꿀 수 있다 (T-172 · T-181). → T-215 에서 끌어서 조절 추가.
- #3 콘텐츠 중간에 넣기: 홈 화면에는 "최신 글" 섹션(T-185)을 원하는 위치에 넣어 게시판 글을 보여 줄 수 있다. 게시판 전체를 다른 페이지 중간에 넣는 것은 이번 범위 밖. 2단계 메뉴는 T-216.

#### T-209: 휴지통 — 지운 글도 함께 · 선택 영구 삭제 ✅ (Claude, 2026-11-16)
- **선행:** — / **참조:** 1113 #1, 게시판 모듈 기획서 BM-07 · D-06, T-196
- **지금:** 왼쪽 메뉴 휴지통(`pages/BoardTrashPage.tsx`)은 지운 **게시판**만 보인다. 지운 글은 각 게시판 글 관리의 상태 선택 "휴지통" 안에 숨어 있다. 행마다 [영구 삭제]는 이미 있다.
- **할 일:** 휴지통 화면에 [게시판] [글] 탭. 글 탭은 모든 게시판의 지운 글(`GET /api/v1/posts?trash=true` — `list_all_posts` 가 이미 지원)을 게시판 이름 · 지운 사람 · 남은 기간(`purge_at`)과 함께 표로, 행마다 [복원] [영구 삭제], 체크박스로 [선택 영구 삭제] · [선택 복원]. 확인창 문구에 "되돌릴 수 없음" 과 개수.
- **서버:** 여러 건 영구 삭제가 필요하면 `DELETE /api/v1/posts/permanent` `{ids}` 하나로 (사업체 범위 · 휴지통에 있는 것만 · 최대 100개 · 감사 로그는 `board_trash.purge_post` 그대로). 보기 전용 계정 403.
- **테스트:** backend — 휴지통 아닌 글은 지우지 않음, 다른 사업체 글 404/무시, 100개 초과 400, 감사 로그. admin — 탭 전환, 선택 영구 삭제 확인창, 빈 휴지통 안내.
- **완료 조건:** 왼쪽 휴지통 한 곳에서 지운 게시판 · 글을 모두 찾고 복원 · 영구 삭제할 수 있다.
- [x] 휴지통 [게시판] [글] 탭 (`?tab=posts`), 글 탭은 `GET /api/v1/posts?trash=true` — 게시판 이름(그 게시판 글 관리로 링크) · 지운 날 · 지운 사람 · 남은 기간, 행마다 [복원](`/posts/bulk` RESTORE) · [영구 삭제], 쪽마다 전체 선택 · [선택 복원] · [선택 영구 삭제](개수 확인창), 20개씩 쪽 넘김
- [x] `POST /api/v1/posts/purge` `{post_ids}` (1 ~ 100개) — 이 사업체 휴지통 글만, 하나라도 아니면 404 · 아무것도 안 지움, 글마다 감사 로그 `POST_PURGED` (`board_trash.purge_posts`). DELETE 에 본문을 싣지 않으려고 POST 로
- **테스트:** backend 6 (여러 개 영구 삭제 · 감사 로그, 살아 있는 글 섞이면 404 · 그대로, 다른 사업체 404, 0개 · 101개 400, 보기 전용 403, 401) / admin 5 (글 탭 표시, 탭 전환, 선택 영구 삭제 확인 · 요청, 행 복원 · 취소한 영구 삭제, 보기 전용). 실제 화면: 임시 게시판 글 2개를 지워 [글] 탭에서 선택 영구 삭제 (7 → 5행, 임시 게시판 영구 삭제)

#### T-210: 게시판 만들기 — 주소 미리 확인 · 단계 바로 이동 · 오류 칸으로 · 나가기 확인 · 예시 4열 ✅ (Claude, 2026-11-16)
- **선행:** — / **참조:** 1113 #2 #4 #5 #8 #10, T-188 / **코드 시작점:** `apps/admin/src/pages/BoardNewPage.tsx`, `lib/boardLabels.ts` `boardSlugError`, `components/boards/BoardExamples.tsx`
- **할 일:**
  1. **주소 이름 미리 확인 (#4):** 서버에 `GET /api/v1/boards/slug-check?slug=` → `{available, reason}` (형식 · 예약어 · 이미 사용 중 — 서비스의 검사 함수를 그대로 써서 [만들기] 와 같은 결과). 1단계에서 입력을 멈추면(0.4초) 확인해 칸 아래에 보여 준다. 예약어는 이유까지: `notice` → "기본 '공지사항' 게시판이 쓰는 주소예요. 예: news, notice-2", `posts` → "관리자 · 홈페이지 주소와 겹쳐요". 서버 메시지(`MSG_SLUG_RESERVED`)도 이유를 담게.
  2. **단계 바로 이동 (#10):** 위 단계 표시(`ol`)에서 지나간 단계는 눌러서 이동. 5단계 검토의 각 줄 옆에 [수정] → 그 단계로.
  3. **오류 칸으로 (#2):** [만들기] 실패 시 오류의 칸(`error.field` 또는 409 주소 오류)에 맞는 단계로 이동하고 그 칸 아래에 문구 · 포커스. 토스트만 띄우지 않는다.
  4. **나가기 확인 (#8):** 무언가 입력했으면 왼쪽 메뉴 등 다른 화면으로 갈 때 확인창(React Router `useBlocker`), 새로고침 · 탭 닫기는 `beforeunload`. 만들기 완료 후에는 묻지 않는다.
  5. **예시 4열 (#5):** 게시판 목록의 "이런 게시판으로 시작해 보세요" 를 넓은 화면 4열(`lg:grid-cols-4`, 작은 화면 2열 · 휴대폰 1열).
- **테스트:** backend — slug-check 형식 · 예약어(이유) · 사용 중 · 사용 가능, 다른 사업체 같은 주소는 사용 가능. admin — 예약어 입력 시 이유 표시, 지나간 단계 클릭 이동, 검토 [수정], 409 시 1단계로 이동 · 칸 오류, 입력 후 다른 메뉴 이동 확인창, 예시 4열 클래스.

- [x] `GET /api/v1/boards/slug-check?slug=` → `{available, reason}` — `board.check_slug_available` (형식 → 쓸 수 없는 이름 → 이 사업체에서 사용 중, [만들기] 와 같은 검사). 쓸 수 없는 이름은 `RESERVED_SLUG_REASONS` 의 이유 + 대신 쓸 예(`notice-2`). 주소 오류(쓸 수 없음 · 사용 중)는 `{code: CONFLICT, message, field: "slug"}`
- [x] 만들기 1단계: 주소 입력을 0.4초 멈추면 확인해 칸 아래에 이유, 쓸 수 없으면 [다음 단계] 막음. 가 본 단계는 위 단계 표시가 버튼(`n단계 … 로 이동`), 검토 줄마다 [수정]. [만들기] 가 주소 · 이름 오류면 1단계로 돌아가 칸 아래 문구 + 주소 칸 포커스(토스트 없음). 입력한 뒤 다른 화면으로 가면 확인창(`useBlocker`), 창 닫기는 `beforeunload`, [취소] · 만든 뒤에는 묻지 않음
- [x] 게시판 목록 예시 넓은 화면 4열 (`lg:grid-cols-4`)
- **테스트:** backend 13 (쓸 수 없는 이름 409 의 이유 · 예 · `field`, 사용 중 `field`, 확인 API: 사용 가능 · 이름 3종 이유 · 형식 5종 · 사용 중 · 다른 사업체 주소는 사용 가능 · 401) / admin 6 (이유 표시 · 다음 막힘, 단계 표시 · 검토 [수정] 이동, 409 시 1단계 · 칸 오류 · 토스트 없음, 나가기 확인 · 취소하면 남음, 입력 없으면 묻지 않음, 예시 4열). 기존 마법사 · 예시 테스트는 `useBlocker` 때문에 데이터 라우터(`createMemoryRouter`)로 렌더

#### T-211: 게시판 만들기에서 권한 · 운영 고르기 ✅ (Claude, 2026-11-16)
- **선행:** T-210 / **참조:** 1113 #9, T-150 · T-151
- **할 일:** 4단계(권한 · 운영)를 고정 안내 대신 선택으로 — 글 읽기(누구나 / 회원만), 글쓰기(관리자만 / 회원도), 비회원 글쓰기, 비밀글. 권한 탭과 같은 문구 · 같은 막힘 조건(회원 기능 꺼짐 · 병원 업종이면 회원/비회원 글쓰기 불가 — 권한 탭의 `usePermissionOptions` 재사용). 기본값은 지금과 같다(누구나 읽기 · 관리자 글쓰기).
- **서버:** `BoardCreate` 에 `permissions` · `operation` (선택, 없으면 기본값). 막힌 조합은 권한 수정 API 와 같은 검사로 400 — **화면만 막지 않는다**.
- **테스트:** backend — 지정한 권한으로 생성, 병원 업종 회원 글쓰기 400, 회원 기능 꺼짐 400, 생략 시 기본값. admin — 선택이 검토 요약과 요청에 반영, 막힌 선택지 비활성 + 이유.

- [x] `POST /boards` 에 `permissions` · `operation` (선택) — 만든 직후 같은 커밋 안에서 권한 탭과 같은 검사(`_check_permissions`, 비회원 글쓰기는 `member_write_blocked`), 막히면 409 · rollback 으로 게시판도 추천 칸도 안 만듦 (`board._apply_initial_access`)
- [x] `GET /api/v1/boards/permission-options` — 게시판이 없을 때의 사업체 단위 막힘 이유 (`board_access.tenant_read_blocked` · `tenant_write_blocked`, 게시판별 함수도 이것을 씀)
- [x] 만들기 4단계: 글 읽기 · 글쓰기 선택 카드(권한 구역과 같은 문구 — `lib/boardPermissions.ts` 로 옮겨 함께 씀, 막히면 비활성 + 이유), 비회원 글쓰기 · 비밀글(회원도일 때만, 관리자만으로 되돌리면 꺼짐) · 새 글 알림. 검토의 권한 줄은 고른 값 요약
- **테스트:** backend 8 (생략 시 기본값, 고른 값 저장, 비회원 글쓰기, 회원 기능 꺼짐 409 · 안 만듦, 병원 업종 회원/비회원 글쓰기 409 · 안 만듦, 잘못된 값 400, 사업체 단위 선택 가능 여부) / admin 3 (선택 → 검토 요약 · 요청, 병원 업종 비활성 · 이유, 관리자만으로 되돌리면 비밀글 꺼짐) + 기존 5단계 테스트 요청값 갱신

#### T-212: 게시판 상세 탭 8개 → 4개 ✅ (Claude, 2026-11-16)
- **선행:** — / **참조:** 1113 #13, 사용자 결정 2026-11-13 / **코드 시작점:** `components/boards/BoardDetailHeader.tsx`, `router.tsx`, `pages/Board*Page.tsx`
- **할 일:** 탭을 4개로 — **글 관리 / 필드 · 카테고리 / 디자인 / 설정**.
  - 필드 · 카테고리: 한 화면에 두 구역(필드 위, 카테고리 아래) 또는 화면 안 작은 전환 — 각 구역 저장은 지금처럼 따로.
  - 설정: 기본 정보 · 권한 · 운영 설정 · 홈페이지 연결을 한 화면의 구역으로, 왼쪽(넓은 화면) 또는 위(좁은 화면)에 구역 바로가기. 구역마다 [저장] 은 지금처럼 따로 (한 번에 저장으로 바꾸지 않는다 — 서버 API 그대로).
  - 예전 주소(`/settings` `/permissions` `/operation` `/connection` `/fields` `/categories`)는 새 화면의 해당 구역으로 이동(`#permissions` 등) — 북마크 · 감사 로그 링크(`lib/reportLinks.ts` 등)가 깨지지 않게.
- **테스트:** admin — 탭 4개 · 현재 탭 표시, 예전 주소 6개가 새 구역으로, 구역별 저장 요청이 지금과 같음, 보기 전용 잠금 유지. 기존 탭별 테스트는 새 구조에 맞게 고친다(동작 기대값은 유지).

- [x] 탭: 글 관리 / 필드 · 카테고리(기본 게시판은 없음) / 디자인 / 설정 (`BoardDetailHeader`)
- [x] 설정(`/settings`, `pages/BoardSetupPage.tsx`): 구역 기본 정보 · 권한 · 운영 설정 · 홈페이지 연결(기본 게시판은 기본 정보 · 연결만), 위에 구역 바로가기, 구역마다 저장은 지금처럼 따로. 필드 · 카테고리(`/fields`, `pages/BoardStructurePage.tsx`): 구역 필드 · 카테고리
- [x] 예전 주소 `/permissions` `/operation` `/connection` → `/settings#구역`, `/categories` → `/fields#categories` (`BoardSectionRedirect`), `#구역` 으로 들어오면 그 구역으로 스크롤. 왼쪽 하위 메뉴(필드 관리 · 카테고리 관리 · 권한 관리 · 환경설정)도 같은 길로
- [x] 각 화면은 구역(`Board…Section`) + 한 구역 화면(`Board…Page`, 테스트 · 단독 확인용)으로 나눔. 운영 설정 안내 "권한 탭에서" → "위 권한에서"
- **테스트:** admin 9 (설정 구역 4개 · 바로가기 · 제목, 기본 게시판 2개, 필드 · 카테고리 구역, 기본 게시판 안내, 예전 주소 4개 이동) + 탭 테스트 갱신. 실제 화면: 임시 게시판 `/permissions` → `/settings#permissions` 권한 구역, 탭 4개, 필드 · 카테고리 (임시 게시판 영구 삭제)

#### T-213: 권한 — 역할 × 동작 표 ✅ (Claude, 2026-11-16)
- **선행:** T-212 / **참조:** 1113 #12, 와이어프레임 v2 `permissionsPage`
- **할 일:** 설정의 권한 구역 맨 위에 표 — 행: 관리자 · 회원 · 비회원, 열: 읽기 · 쓰기 · 수정 · 삭제. 값은 지금 설정(`permissions.read/write`, `operation.allow_guest`)에서 계산해 **실시간**으로 바뀐다 — 관리자: 모두 ✓, 회원: 읽기 ✓ · 쓰기(회원도일 때 ✓) · 수정/삭제("본인 글"), 비회원: 읽기(누구나일 때 ✓) · 쓰기(비회원 글쓰기일 때 ✓) · 수정/삭제("글 비밀번호"). 아래 기존 선택 카드는 유지(표는 요약, 저장 값은 그대로).
- **모양 (#12 요청):** 검은 동그라미(●) 대신 **초록 원형 체크 배지**(lucide `CircleCheck` 또는 `Check` 를 `bg-emerald-50 text-emerald-600 rounded-full`), 불가는 회색 `—`, "본인 글" 등은 작은 회색 알약. 색만으로 구분하지 않게 `aria-label`("가능" · "불가").
- **테스트:** admin — 선택을 바꾸면 표가 바뀜(회원도 → 회원 쓰기 ✓, 회원만 읽기 → 비회원 읽기 —), 접근성 라벨.

- [x] `components/boards/PermissionMatrix.tsx` — 관리자 · 회원 · 비회원 × 읽기 · 쓰기 · 수정 · 삭제, 설정 › 권한 구역 맨 위. 고른 값(저장 전 포함)과 저장된 비회원 글쓰기로 계산. 가능 = 초록 원형 체크 배지(`aria-label="가능"`), 불가 = 회색 —(`불가`), 조건부 = "본인 글" · "글 비밀번호" 알약
- **테스트:** admin 5 (기본값, 회원 글쓰기 → 본인 글, 회원만 읽기 · 비회원 글쓰기 → 글 비밀번호, 표 이름 · 열 제목, 권한 구역에서 고르면 저장 전에 바로 바뀜). 실제 화면: [회원도] 를 누르면 회원 행이 바로 ✓ · 본인 글로

#### T-214: 글 관리 검색 영역 — 상세보기 펼침 ✅ (Claude, 2026-11-16)
- **선행:** T-212 / **참조:** 1113 #14, 와이어프레임 v2 `postsPage` (흰 카드 안에 도구줄 + 표) / **코드 시작점:** `pages/BoardPostsPage.tsx`
- **할 일:**
  - 검색 영역은 처음엔 **한 줄**: 왼쪽에 제목 검색 · 상태 · 카테고리, **오른쪽 끝에 [상세보기] [초기화] [휴지통] [검색]**.
  - [상세보기] 를 누르면 **둘째 줄**이 펼쳐진다: 작성자 · 본문 검색 · 작성일 기간(시작 ~ 끝). 다시 누르면 접힘. 둘째 줄에 값이 있으면 버튼에 개수 표시(예: "상세보기 2").
  - [초기화]: 모든 조건 비우고 1쪽. [휴지통]: 상태 선택의 "휴지통" 대신 별도 토글 버튼(켜지면 강조, 휴지통 글만).
  - 검색 영역과 글 표를 와이어프레임처럼 한 흰 카드 안에 둔다.
- **서버:** 게시판별 글 목록(`GET /boards/{id}/posts`)에 `author` · `body_q` · `created_from` · `created_before` 추가 — 전체 글(`list_all_posts`)이 쓰는 같은 조건 코드를 재사용.
- **테스트:** backend — 새 조건 각각 · 함께, 다른 게시판 글 제외. admin — 처음 한 줄, 상세보기 펼침/접힘, 값 개수 표시, 초기화, 휴지통 토글이 `trash=true`, 버튼이 오른쪽.

- [x] `GET /boards/{id}/posts` 에 `author` · `body_q` · `created_from` · `created_before` — 전체 글과 같은 조건 코드(`board._search_conditions` · `_check_created_range`, 기간이 거꾸로면 400)
- [x] `components/boards/PostSearchBar.tsx` — 글 표와 한 카드 맨 위. 한 줄: 제목 · 상태 · 카테고리, 오른쪽 끝 [상세보기] [초기화] [휴지통] [검색]. [상세보기] 펼침(`aria-expanded`) 둘째 줄: 작성자 · 본문 검색 · 작성일 시작 ~ 끝(한국 날짜, `postDateFilters`), 접어도 조건 수를 버튼에("상세보기 2"). [휴지통] 은 토글(`aria-pressed`, 켜면 상태 선택 잠금) — 상태 선택의 "휴지통" 은 뺌. [초기화] 는 모든 조건 비우고 1쪽
- **테스트:** backend 5 (작성자, 본문, 작성일 한국 날짜 경계, 조건 함께 · 다른 게시판 제외, 기간 거꾸로 400) / admin 5 (처음 한 줄 · 버튼 순서, 펼침 · 조건 수, 검색 값 · 1쪽, 초기화, 휴지통 토글 · 상태 잠금) + 기존 상태 · 검색 테스트를 휴지통 버튼으로 갱신. 실제 화면: 본문 "지하 주차장" 검색 → 주차 안내만 (임시 게시판 영구 삭제)

#### T-215: 글 표 열 넓이 끌어서 조절 ✅ (Claude, 2026-11-16)
- **선행:** — (T-214 와 같은 파일이라 그 뒤 권장) / **참조:** 1113 #11, T-172 · T-181 / **코드 시작점:** `stores/postTableLayoutStore.ts`, `components/boards/PostTableLayoutControls.tsx`
- **할 일:** 표 보기에서 열 제목 오른쪽 경계를 끌어 넓이 조절(최소 96px · 최대 640px), 놓으면 지금처럼 계정에 저장(`/me/preferences/post-table/{boardId}` — 값에 `widths: {key: px}` 추가, 기존 `sizes` 는 그대로 읽음). 키보드: 경계에 포커스 후 ←/→ 16px. 더블클릭은 원래 크기.
- **테스트:** admin — 끌기 후 넓이 · 저장 요청, 최소/최대, 키보드, 예전 `sizes` 만 있는 저장값 호환. (`boardPostsTable.test.tsx` 는 무거우니 새 파일로)

- [x] 계정 설정 `PostTableLayout.widths` (칸 ID → 96 ~ 640px, 20개) — 서버 `schemas/preference.py`, 화면 `postTableLayoutStore` (`toTableLayout` · `tableColumnWidth` · `clampColumnWidth`). 넓이가 없으면 칸을 두지 않아 예전 저장값과 모양이 같다
- [x] `components/boards/ColumnResizeHandle.tsx` — 표 보기 열 제목 오른쪽 경계(`role="separator"`). 끄는 동안 화면만, 놓으면 저장(실제 그려진 넓이에서 시작), ←/→ 16px, 더블클릭은 원래 크기. 넓이는 끌어서 정한 동적 px 라 `style` (예외), 없으면 지금처럼 크기 클래스
- [x] 열 순서를 바꿔도 넓이는 남고, 열 크기(좁게 · 보통 · 넓게)를 고르면 그 열의 넓이는 지운다. 열 제목 이름에 손잡이 이름이 섞이지 않게 `aria-label`
- **테스트:** backend 2 (넓이 저장 · 예전 값은 빈 넓이, 범위 밖 · 글자 · 21개 400) / admin 6 (`columnResize.test.tsx` — 끌기 미리보기 · 저장, 최소 · 최대, 안 움직이면 저장 안 함, 키보드 · 더블클릭, 저장값 해석, 순서 · 크기 설정과 함께). 실제 화면: 메모 열을 150px 끌어 211 → 357px, 계정에 저장 (임시 게시판 · 설정 삭제)

#### T-216: 게시판을 2단계 메뉴에 넣기 ✅ (Claude, 2026-11-16)
- **선행:** T-212 / **참조:** 1113 #3, 코드형 `templates/dyna/manifest.ts` (`menu: 'sub'`, `parent`), `components/sub/SubNav.tsx`
- **할 일:** 설정 › 홈페이지 연결에 "메뉴 위치": 상단 메뉴(지금) / **[페이지 묶음] 아래**(예: 회사소개 아래). 고르면 그 묶음의 하위 탭(SubNav)에 게시판이 나오고 상단 메뉴에서는 빠진다. 값은 `boards.settings.menu_parent` (페이지 키, DB 칸 추가 없음 — `settings` JSON). 고를 수 있는 묶음은 지금 템플릿 manifest 의 `menu: 'gnb'` 페이지.
- **테마형 템플릿:** 2단계 메뉴가 없으므로 선택지를 숨기고 "이 템플릿은 상단 메뉴만" 안내. 템플릿을 바꿔 묶음이 없어지면 상단 메뉴로 돌아간다(저장 값은 둠).
- **테스트:** backend — 없는 묶음 키 400, 저장 · 공개 사이트 응답에 포함. client — 묶음 아래 게시판이 SubNav 탭에 나오고 GNB 에 없음, 묶음이 없는 템플릿에서는 GNB. admin — 선택 · 안내.

- [x] `boards.settings.menu_parent` (DB 칸 추가 없음) — `PATCH /boards/{id}` `menu_parent` (`""` 이면 상단 메뉴), 게시판 응답 · 공개 사이트 `boards` 에 포함. 고를 수 있는 묶음은 `GET /boards/menu-parents` (`services/board_menu.py` — 지금 코드형 템플릿의 `{code}.menu.json`, 테마형은 빈 목록). 없는 묶음 · 테마형 · 기본 게시판 400, 모양이 틀리면 400
- [x] 상단 메뉴 후보(`site_settings._menu_candidates`)에서 묶음 아래 게시판을 뺀다 — 관리자 상단 메뉴 설정 · 홈페이지 메뉴가 같다
- [x] 홈페이지(dyna): 묶음 아래 게시판은 상단 메뉴에서 빠지고 그 묶음 하위 탭(SubNav) 끝에, 게시판 화면에도 같은 하위 탭. 템플릿에 없는 묶음이면 상단 메뉴로
- [x] 관리자 설정 › 홈페이지 연결 "메뉴 위치" — 상단 메뉴 / {페이지} 아래 (하위 탭), 고르면 바로 저장. 테마형이면 "상단 메뉴만" 안내, 묶음이 지금 템플릿에 없으면 안내
- **테스트:** backend 11 (묶음 목록 · 테마형 빈 목록, 저장 → 상단 메뉴 후보에서 빠짐 · 공개 응답 · "" 로 되돌림, 없는 묶음 · 테마형 400, 모양 4종 400, 기본값) / client 4 (하위 탭 끝 · 상단 메뉴 제외, 게시판 화면 하위 탭, 하위 페이지 없던 묶음, 없는 묶음은 상단 메뉴) / admin 3 (고르면 저장 · 안내, 테마형 안내, 없는 묶음 안내). 실제 화면: 보도자료를 회사소개 아래로 → 홈페이지 상단 메뉴에서 빠지고 회사소개 하위 탭 끝, 게시판 화면에도 같은 탭 (임시 게시판 영구 삭제)

#### T-217: 게시판 유형 — 웹진형 ⚠️ DB ✅ (Claude, 2026-11-17)
- **선행:** — / **참조:** 1113 #7, 게시판 모듈 기획서 7장(웹진: 이미지 + 요약 리스트)
- **DB:** `boards.board_type` CHECK 에 `WEBZINE` 추가 (마이그레이션, 칸 추가 없음) — **머지 전 사용자 확인**.
- **할 일:** 유형 `WEBZINE` — 목록은 왼쪽 썸네일(본문 첫 사진, 없으면 빈 칸) + 제목 + 요약(본문 앞 120자) + 작성일. 추천 칸(`GET /boards/presets`): 태그. 디자인 탭 옵션: 썸네일 비율 · 요약 길이. 코드형(dyna) · 테마형 공개 화면 모두, 관리자 미리보기(`BoardDesignPreview`)와 만들기 2단계 선택지 · 아이콘.
- **테스트:** backend — 생성 · 유형 변경 · 프리셋. client — 썸네일 · 요약 · 사진 없는 글. admin — 유형 선택 · 미리보기.

- [x] 마이그레이션 0055 — `ck_boards_type` 에 `WEBZINE` (되돌리면 웹진형은 목록형으로, 글은 그대로)
- [x] 공개 목록: 웹진형도 `summary`(디자인 `summary_length` 60 · 120 · 200자, 기본 120) · `thumbnail` · `list_fields`, 비밀글은 제목만. 페이지당 10개
- [x] 추천 칸: 태그(목록 표시). 디자인 탭: 사진 비율 · 요약 길이 · 사진 · 요약 · 작성일 (한 줄 개수 없음)
- [x] 홈페이지 dyna(`board-webzine` BEM + `_board-webzine.scss`) · 테마형 — 왼쪽 썸네일(사진 없으면 빈 칸) + 제목 · 요약 · 목록 칸 · 작성일, 모바일은 사진이 위
- [x] 관리자: 유형 선택지 · 아이콘 · 스케치(만들기 2단계 · 디자인), 미리보기 웹진 줄. 카드 · 웹진 스위치가 옆으로 붙던 것 세로로
- **테스트:** backend 3 (웹진 요약 · 썸네일 · 비밀글, 요약 길이 · 잘못된 길이 400, 추천 칸) + 기존 목록 칸 테스트에 WEBZINE / client 4 (dyna 목록 · 비밀글 빈 칸, 테마형 표시 · 끈 항목) / admin 1 (유형 · 설정 · 저장). 실제 화면: 관리자 만들기 · 디자인, 홈페이지 PC · 모바일 (임시 게시판 영구 삭제). 개발 DB 0055 적용

#### T-218: 게시판 유형 — 리뷰형 ⚠️ DB ✅ (Claude, 2026-11-18)
- **선행:** T-217 / **참조:** 1113 #7, 메모 "게시판 법률 확인은 오픈 전에"(후기 기능은 개발, **병원 업종은 서버에서 차단**)
- **DB:** CHECK 에 `REVIEW` 추가 — **머지 전 사용자 확인**.
- **할 일:** 유형 `REVIEW` — 별점(1~5, 추천 칸 `rating` 필수 · NUMBER 1~5 검증) + 후기 글. 목록에 별 · 평균 별점 · 개수. 병원 업종(`template_type == HOSPITAL`)은 만들기 · 유형 변경 모두 서버 400 + 화면 안내. 방문자 글쓰기 권한은 T-150 · T-151 규칙 그대로.
- **테스트:** backend — 병원 업종 400(생성 · 변경), 별점 범위 검증, 평균. client — 별 표시 · 평균. admin — 병원이면 선택지 비활성 + 이유.

- [x] 마이그레이션 0056 — `ck_boards_type` 에 `REVIEW` (되돌리면 목록형, 글 · 별점 칸은 그대로)
- [x] **계획에서 바꾼 점:** 별점 칸을 "필수"로 두면 T-151 규칙(필수 칸이 있으면 회원 · 비회원 글쓰기 불가) 때문에 방문자가 후기를 못 쓴다 → 별점 칸(`rating`, RATING, 목록 표시)은 **필수 표시 없이 늘 만들고**(추천 칸 `always`, 체크 해제 불가), 대신 **서버가 리뷰형 공개 글마다 별점을 요구**한다(`board_field.resolve_custom_data` — 관리자 · 회원 · 비회원 모두, 임시저장은 예외). 다른 유형에서 리뷰형으로 바꾸면 별점 칸이 없을 때 만든다
- [x] 홈페이지 글쓰기 폼에 별 고르기(`StarRatingInput` — 라디오 1~5, 리뷰형만). 회원 · 비회원 글쓰기 · 고치기 API 에 `rating`(1~5), 고치기 화면 값 `rating`
- [x] 공개 목록 `rating_summary`(공개 중인 글의 평균 · 개수), 요약(본문 앞 120자). 홈페이지 dyna(`board-review` · `board-rating`, `_board-review.scss`) · 테마형 — 목록 위 ★ 평균 · 후기 수, 글마다 별 · 제목 · 요약 · 남은 목록 칸 · 작성일
- [x] 병원 업종: 만들기 · 유형 변경 서버 400(`board_type`, 의료법 안내). `GET /boards/type-options` 로 관리자 만들기 · 디자인의 리뷰형 선택지를 끄고 이유 표시
- [x] 관리자: 유형 선택지 · 아이콘(Star) · 스케치, 디자인(요약 · 작성일), 미리보기(평균 · 별)
- **테스트:** backend 9 (별점 칸 자동 · 필수 아님, 비회원 별점 없음 · 범위 400 · 고치기, 관리자 공개 400 · 임시저장 허용, 평균 · 개수 · 공개 글만, 다른 유형 무시, 유형 바꾸면 별점 칸 하나, type-options, 병원 만들기 · 바꾸기 400) + 추천 칸 `always` / client 6 (별 고르기 코드형 · 테마형 · 다른 유형 없음, 목록 평균 · 별 · 남은 칸, 후기 없음, 테마형) / admin 3 (별점 칸 고정 · 전송, 병원 비활성 + 이유 — 만들기 · 디자인). 실제 화면: 관리자 만들기(별점 칸 고정) → 관리자 글 3개 + 비회원 글쓰기(별 안 고르면 안내 → 4점) → 평균 4.0 · 4개, 홈페이지 목록 (임시 게시판 영구 삭제). 개발 DB 0056 적용

#### T-219: 게시판 유형 — 문의형(Q&A) ⚠️ DB ✅ (Claude, 2026-11-18)
- **선행:** T-218 / **참조:** 1113 #7, 게시판 모듈 기획서 7장(Q&A: 질문 · 답변 · 처리 상태)
- **주의:** 지금의 "온라인 상담"(문의 관리 `inquiries`, 상담 게시판 답변 T-123)과 기능이 겹친다. 이 유형은 **일반 게시판 글에 관리자 답변**을 다는 것이고 문의 관리로 옮기지 않는다 (게시판 모듈 기획서 452줄 정책 유지). 화면 안내에 "개인 상담은 온라인 상담을 쓰세요" 한 줄.
- **DB:** CHECK 에 `QNA` 추가 + `board_posts.answer` (Text) · `answered_at` · `answered_by` 칸 추가 — **머지 전 사용자 확인**. 사업체 파기 목록(`tenant_purge.PURGE_TABLES`)은 이미 `board_posts` 포함.
- **할 일:** 관리자 글 수정 화면에 "답변" 칸(QNA 게시판만) — 저장하면 처리 상태 "답변 완료". 공개 목록에 "답변 대기 / 완료" 배지, 상세에 답변. 비밀글이면 답변도 같은 비밀(작성자 · 관리자만).
- **테스트:** backend — 답변 저장 · 상태, 비밀글 답변 가림, 다른 유형 게시판에 답변 400. client — 배지 · 답변 표시 · 비밀글. admin — 답변 칸은 QNA 만.

- [x] 마이그레이션 0057 — `ck_boards_type` 에 `QNA`, `board_posts.answer`(Text) · `answered_at` · `answered_by`(FK 없음, `author_id` 와 같다). 되돌리면 문의형은 목록형, 답변은 지워진다
- [x] `PUT /boards/{id}/posts/{post_id}/answer` — 빈 글자면 답변을 지워 "답변 대기". 문의형이 아니면 400(`answer`), 휴지통 글 404. 글 저장과 따로 저장해 글 버전 이력 · 자동 보관과 섞이지 않는다
- [x] 공개 목록 `answered`(문의형만, 비밀글도 상태는 보임), 상세 `answer` · `answered_at`(잠긴 비밀글이면 답변 비움), 비회원 비밀번호 확인 응답에도 답변
- [x] 홈페이지: dyna 는 목록형 화면 + `board-list__answer` 배지, 상세는 상담 상세(T-123)와 같은 답변 상자(`board-view__answer`). 테마형도 배지 · 답변 상자(`PostAnswer`). 비밀글을 비밀번호 · 회원으로 열면 답변도 보인다
- [x] 관리자: 글 고치기 화면 아래 "관리자 답변"(`PostAnswerPanel` — 상태 · 저장 · 지우기, 비밀글 · 온라인 상담 안내), 글 목록에 답변 대기 · 완료, 유형 선택지 · 아이콘 · 미리보기 배지
- **테스트:** backend 5 (답변 저장 · 상태 · 지우기, 비밀글 답변 가림 → 비밀번호로 보임, 다른 유형 400 · 상태 없음, 5000자 넘음 400 · 401, 휴지통 글 404) / client 5 (dyna 배지 · 상세 답변 · 잠긴 비밀글, 테마형, 비회원 비밀글 열면 답변) / admin 4 (답변 저장 · 지우기, 비밀글 안내 · 실패, 보기 전용, 미리보기). 실제 화면: 비회원 질문 3개 → 관리자 고치기 화면에서 답변 → 홈페이지 배지 · 상세 답변 상자, 비밀글은 비밀번호 전 답변 안 보임 (임시 게시판 영구 삭제). 개발 DB 0057 적용

#### T-220: 게시판 디자인 — 기본 게시판도 변경 · 표시 옵션 ✅ (Claude, 2026-11-19)
- **계기:** 공지사항 디자인 화면에 정렬 · 글 수만 있어 덜 만든 화면처럼 보였다. 사용자 결정 — 공지도 디자인을 바꾸고, 안내 · 미리보기 · 시안 v3 의 표시 옵션까지
- [x] 서버: 공지의 유형 잠금(409) 대신 리뷰형 · 문의형만 400(`board_type`) — 별점 칸 · 방문자 글쓰기가 없다. `type-options` 에 `system_blocked`. 디자인은 이미 저장되던 값
- [x] `design` 에 `show_pin_badge` · `show_total` · `show_search` · `show_pagination` (기본 켜짐, JSON 이라 마이그레이션 없음)
- [x] 공개 사이트 응답 `notice_board` (코드형만 — 테마형은 `boards` 안에 공지가 있다). dyna 공지 페이지는 실제 글이 있으면 목록형이 아닌 유형을 `CustomBoardList` 로(섹션 제목은 보이게), 목록형은 작성일 · 표시 옵션을 따른다. 샘플은 목록형 그대로
- [x] 관리자: 공지에서도 유형 카드 · 유형별 옵션, 막힌 유형은 흐리게 + 이유, 안내 한 줄(샘플이 남아 있으면 목록형으로 보인다), 미리보기는 고른 유형. 목록 표시 카드에 표시 옵션 스위치 4개 — 미리보기 반영
- [x] 홈페이지: dyna(`BoardToolbar` · `BoardListShell` · 목록 · 표 · 갤러리 · 카드 · 웹진 배지)와 테마형(`ThemeBoard`)이 표시 옵션을 따른다
- **테스트:** backend 4 (공지 유형 · 디자인 저장, 리뷰형 · 문의형 400 + `system_blocked`, 코드형 `notice_board` · 테마형 없음) / admin 2 (공지 유형 변경 · 막힌 유형 · 안내, 표시 옵션 미리보기 · 저장) / client 9 (코드형 · 테마형 × 목록 · 카드 · 웹진 기본 · 끔, 공지 갤러리 · 샘플 · 목록형 옵션). 실제 화면: 공지 디자인 화면 · 갤러리 저장 → 공개 응답 확인 후 원래대로, 임시 웹진 게시판 2개로 켜짐 · 꺼짐 홈페이지 확인 (임시 게시판 영구 삭제). 공지 실제 글 화면은 개발 DB 샘플을 지우게 되어 단위 테스트로만

**범위 밖 (1113 묶음):** 회원 · 글 엑셀 가져오기(#6 — 개인정보 정책 먼저, 사용자와 다시 정함), 게시판 전체를 다른 페이지 중간에 넣기(#3 — 지금은 최신 글 섹션).

### 후속 후보 (번호 없음 — 시작할 때 사용자와 정하고 번호를 붙인다)
- 글 휴지통 전용 화면 (BM-07 — 삭제 주체 · 남은 기간 · 영구 삭제는 T-196 완료)
- 댓글, 금칙어 · 스팸 문구 필터 (방문자 글쓰기 · 비회원 수정 · 신고는 T-150-B · T-151-B 에서 완료. 오픈 전 법률 확인은 기획서 11.3)
- 비공개 파일 첨부 (별도 버킷 + 서명 URL — 지금 버킷은 익명 읽기 공개. 공개 첨부는 T-194 완료, B6 S3 전환과 함께)
- 콘텐츠 운영자 역할 · 게시판별 세부 권한 (지금 역할은 `TENANT_ADMIN` · `TENANT_VIEWER` 뿐)
- 두 버전 비교(diff) · 방문자 글 버전 (예약 공개 T-189 · 자동 보관 T-190 · 버전 이력 T-191 완료)
- Q&A · 웹진 · 1:1 유형, 업종별 프리셋, AI 글쓰기, 승인 흐름, 다국어, 분석

---

## Phase 19: 운영 안정화 (실제 운영에서 생길 문제를 미리 고친다)

### T-177: Celery 작업의 DB 연결 누수 ✅ (Claude, 2026-11-10)

- **참조:** T-176 실서버 확인 중 Postgres 연결 한도 초과(Celery 워커가 94개를 붙잡고 있었음), 사용자 다음 작업 진행 요청 (2026-11-10)
- **코드 시작점:** `apps/backend/app/workers/runner.py`(`run_async`)
- **원인:** 태스크마다 `asyncio.run()` 으로 이벤트 루프를 새로 만드는데 DB 풀 · Redis 연결은 프로세스 전체가 공유 — 앞 태스크의 커넥션이 닫힌 루프에 묶여 남고, 다음 태스크가 닫으려다 `Event loop is closed` · `attached to a different loop` 로 실패. DB 쪽 커넥션은 끝내 닫히지 않아 `idle in transaction` 으로 쌓였다 (같은 워커 프로세스에서 두 번째 태스크부터 실패하기도 함)
- [x] `run_async(coro)` — 태스크 본문이 끝나면(실패해도) 같은 루프 안에서 `engine.dispose()` · `close_redis()`
- [x] `app/workers/` 9개 파일의 `asyncio.run(...)` 29곳을 `run_async(...)` 로 교체 (태스크 내용 변경 없음)
- [x] `app/workers/` 에 `asyncio.run(` 이 다시 생기지 않게 지키는 테스트
- **테스트:** backend 4 (정리 호출 · 실패해도 정리 · 연속 3회 실행 뒤 풀 비어 있음 · 재발 방지). 실제 워커: 고치기 전 30개 태스크에 `idle in transaction` 15 → 27 · 일부 태스크 실패, 고친 뒤 60개 태스크 전부 성공 · 남은 연결 0
- **범위 밖:** 백엔드 테스트가 만든 태스크가 개발용 Celery 워커로 실제 전달돼 실행되는 문제 (→ T-178). DB · 로그인 · 권한 · 결제 로직 · 배포 설정 변경 없음

### T-178: 테스트 태스크가 개발용 워커로 나가지 않게 ✅ (Claude, 2026-11-10)

- **참조:** T-177 범위 밖, 사용자 순서대로 진행 요청 (2026-11-10)
- **코드 시작점:** `apps/backend/tests/conftest.py` (맨 위 환경변수)
- **원인:** 테스트는 Celery 브로커를 바꾸지 않아, 앱의 `.delay()` 가 로컬 Redis 로 실제 태스크를 보냈다. 개발용 워커가 이를 꺼내 개발 DB 에서 실행 — 한 번 돌릴 때 약 70개 (문의 알림 · 메일 · 썸네일 · 도메인 확인 등)
- [x] 테스트에서는 `CELERY_BROKER_URL=memory://` · `CELERY_RESULT_BACKEND=cache+memory://` — 태스크는 프로세스 안 메모리 큐에만 쌓이고 아무도 실행하지 않는다
- **테스트:** backend 2 (브로커 · 결과 저장소가 메모리, `.delay()` 가 메모리 전송). 실제: 전체 테스트를 돌리는 동안 개발용 워커가 받은 태스크 0개 (이전 73개)
- **범위 밖:** 앱 코드 · CI 설정 변경 없음

---

## Phase 20: 사이트 관리 (`docs/CMS_Site_Management_Spec_v1.0.md` — 2026-11-19 결정)

> 와이어프레임 `docs/mockups/기획/사이트관리/CMS_Site_Management_Plan_Wireframes.html` 의 6개 화면.
> 순서: T-221(메뉴 · AEO · GEO) → T-222 → T-223 → T-224 → T-225. T-222 ~ T-224 는 DB 변경이 있어 머지 전 사용자 확인.

### T-221: 사이트 관리 메뉴 신설 + AEO · GEO 설정 ✅ (Claude, 2026-11-19)

- **참조:** 사용자 요청 "대시보드 메뉴 밑에 사이트 관리 메뉴 추가, 와이어프레임 참고" · AEO · GEO 까지 이번에 구현 (2026-11-19)
- **코드 시작점:** `apps/admin/src/components/layout/navigation.ts`(`ADMIN_NAVIGATION` 사이트 관리), `apps/admin/src/pages/AeoPage.tsx` · `GeoPage.tsx`, `apps/backend/app/services/seo.py`(AEO · GEO)
- [x] 대시보드 아래 '사이트 관리' 2뎁스 — 기본정보 · 메뉴 · 약관 · 정책 · SEO · AEO · GEO, 검색 설정 3개는 `SEO_WIZARD` 로 거름 · 2뎁스 뱃지
- [x] 기존 화면 이동: 콘텐츠 편집 '공통 설정' 탭 → 기본정보 · 메뉴 관리, `/admin/seo` · `/admin/policies` → `/admin/site/*` (예전 주소 넘김, 홈페이지 편집 모드 링크 · 리포트 링크 · 모바일 하단 메뉴 갱신)
- [x] AEO: FAQ 게시판 글 = 질문 · 답변, 게시판별 FAQPage 구조화 데이터 켜기 · 검사 결과 · 생성 결과 미리보기, 홈페이지 FAQ 목록에 FAQPage JSON-LD
- [x] GEO: 기업 소개 · 주제 · 공식 프로필 · 출처(관리용) · AI 크롤러 정책, robots.txt 에 더하기(SEO 규칙과 겹치면 경고 · 건너뜀), 사업체 JSON-LD description · knowsAbout · sameAs
- [x] 저장 막대 · 나가기 확인 (AEO · GEO)
- [x] DB: `seo_settings.aeo` · `geo` JSONB (마이그레이션 0058)
- **테스트:** backend 25 (본문 글자 · AEO 목록 · 저장 · 공개 표시 · 검증 · 권한 · 기능 플래그 · GEO 정리 · 공개 응답 · 검증), admin 신규 16 + 사이드바 · 기존 화면 수정, client 신규 9 + FAQ 화면 2 · robots 1. 실제 화면: 메뉴 · 넘김 4개 · AEO 저장 · 나가기 확인 · GEO 저장 · 모바일 폭 · 홈페이지 JSON-LD 2종 확인
- **범위 밖:** 기본정보 칸 확장(T-222) · 메뉴 트리(T-223) · 약관 버전(T-224) · SEO 보완(T-225)

### T-222: 사이트 기본정보 확장 · 공개 항목 선택 ✅ (Claude, 2026-11-19)

- **코드 시작점:** `apps/admin/src/components/content/SiteSettingsForm.tsx`, `apps/backend/app/services/site_settings.py`(`public_view`), `apps/client/lib/siteHours.ts`
- [x] 와이어프레임 01 · 03 의 칸 추가 (사이트명 · 회사명 · 통신판매업 · 업태/종목 · 고객센터 · 팩스 · 우편번호 · 요일별 운영시간 · 임시 운영 안내 · 개인정보 책임자 · 문의 이메일 · 저작권)
- [x] 요일별 운영시간 — 영업 · 휴무 · 24시간, 점심시간, 다음 날 새벽 종료, 모든 요일에 복사. 표가 비면 예전 평일 · 토요일 글 그대로
- [x] 항목별 공개 선택 · 푸터 미리보기 — 숨긴 값은 공개 API · HTML · 구조화 데이터 · 약관 기본 문안 · 사이트 닫힘 화면에서 제외, 섹션 값(오시는 길 주소 · 지도 · 좌표)으로 대신 채우지 않음
- [x] 사이트명 = 홈페이지 이름(헤더 · 제목 · 메타), 회사명 = 푸터 · 약관 · JSON-LD `legalName`, 요일별 시간 = `openingHoursSpecification`
- [x] 저장 막대 · 나가기 확인
- [x] DB: `site_settings` 칸 12개 + `weekly_hours` · `hidden_fields` JSONB (마이그레이션 0059)
- **테스트:** backend 13 (새 칸 저장 · 휴무/24시간 정리 · 익일 종료 · 표 지우기 · 칸 검증 · 시간 검증 · 숨김 정리 · 기본 공개 · 사이트명 · 숨김 제외 · 닫힘 화면 · 약관 문안 · 캐시 비우기), admin 11 (기존 3 고침), client 14 + E2E 시나리오 18 숨김 확인. 실제 화면: 입력 · 저장 · 나가기 확인 · 요일 오류 · 모바일 폭 · 홈페이지 푸터 · JSON-LD · 숨김 시 HTML 노출 없음 · 약관 문안
- **범위 밖:** 주소 검색(외부 API) · 템플릿별 필수 공개 항목 강제 · 사업자 실제 확인

### T-223: 메뉴 관리 트리 · 연결 유형 ✅ (Claude, 2026-11-19)

- **코드 시작점:** `apps/admin/src/components/site/MenuTreeEditor.tsx` · `lib/menuTree.ts`, `apps/backend/app/services/site_settings.py`(메뉴 트리 · `public_menu`), `apps/client/lib/menuTree.ts`
- [x] 3단계 트리 · 위/아래 순서 · 상위 메뉴 고르기(순환 · 단계 초과 금지), 연결 유형(페이지 / 게시판 / 외부 URL / 묶음) · 새 창(`rel="noopener noreferrer"`) · 보이기
- [x] 비공개 · 지운 연결 대상 경고(관리자) + 홈페이지 메뉴에서 자동 제외, 하위 메뉴가 있는 메뉴 삭제 시 위로 옮기기/함께 삭제 선택
- [x] DB 변경 없음 — `site_settings.menu_items` 안에 템플릿별 트리 `{scope, nodes, known}`. 저장 전에는 지금 메뉴(예전 이름 · 숨김 · 순서, 코드형 하위 페이지 → 하위 메뉴)를 트리로 보여 주고 홈페이지는 그대로
- [x] 저장 뒤 새로 만든 섹션 · 게시판은 메뉴 끝에 자동, 게시판 복사본 · '메뉴에 넣지 않음'은 제외, 템플릿 기본 메뉴로 되돌리기(`DELETE /site-settings/menu`)
- [x] 홈페이지: 테마형 Navbar · dyna Header 드롭다운(마우스 · 키보드), 3단계는 들여쓰기, 휴대폰 메뉴 들여쓰기 · 사이트맵에서 숨긴 메뉴 제외
- [x] 게시판 화면의 '상단 메뉴에 표시'도 트리 기준, 저장 막대 · 나가기 확인
- **테스트:** backend 메뉴 13 (전환 · 저장 · 공개 트리 · 사용 안 함/지운 대상 · 빈 묶음 · 새 섹션/게시판 붙이기 · 복사본 · 검증 11가지 · 다른 사업체 게시판 · 되돌리기 · 템플릿 전환) + 게시판 메뉴 테스트 수정, admin 14 + 게시판 연결 3 수정, client 9 + 메뉴 파일 동기화 수정, E2E 시나리오 20 트리로. 실제 화면: 트리 불러오기 · 묶음 만들어 옮기기 · 외부 URL 새 창 · 나가기 확인 · 저장 · 홈페이지 드롭다운(마우스 · 키보드) · 휴대폰 메뉴 · 관리자/홈페이지 모바일 폭
- **범위 밖:** 끌어서 옮기기(위 · 아래 버튼 + 상위 메뉴로 대신), 메뉴별 접근 권한, 새 페이지 만들기

### T-224: 약관 · 정책 버전 · 예약 · 동의 기록 ✅ (Claude, 2026-11-20)

- **코드 시작점:** `apps/backend/app/services/site_policy.py`(버전 · `release_due_policies` · `record_consents`), `apps/admin/src/pages/PoliciesPage.tsx`, `apps/client/lib/fetchSitePolicy.ts`
- [x] 초안 → 예약/공개 → 보관, 공개본은 새 초안으로만 수정(작업 중 버전은 하나), 예약 취소 → 초안, 시행일 예약 작업(5분마다, `SKIP LOCKED` · 여러 번 돌아도 같은 결과, Celery 재시도)
- [x] 변경 요약(공개 · 예약에 필수) · 버전 이력(본문 보기), 시행일은 한국 시간 · 1년 안
- [x] 동의 기록 `consent_records` — 회원가입(약관 · 개인정보, 소셜 포함) · 방문자 글쓰기(개인정보) · 상담 · 예약 · 간편상담(체크박스가 있는 화면만) 저장과 같은 트랜잭션, 지금 공개 버전(기본 문안이면 버전 없음), 새 버전이 나와도 덮어쓰지 않음
- [x] 홈페이지: 버전 · 시행일 표시, 이전 버전 목록 · `?v=` 로 보관본 보기(초안 · 예약 · 없는 버전은 404)
- [x] DB: `policy_versions` · `consent_records` (RLS, 해지 파기 목록), 이미 고친 글은 v1 공개본으로 옮김 (마이그레이션 0060)
- **테스트:** backend 신규 15 (버전 흐름 · 이력 · 작업 중 하나 · 요약 필수 · 검증 · 비공개 초안 · 예약/취소 · 1년 · 지난 날짜 · 예약 시행 작업 두 번 · 동의 기록 버전 · 덮어쓰지 않음 · 문의 동의 있음/없음) + 기존 약관 테스트 고침 + 가입 · 방문자 글 동의 확인, admin 9, client 13 + 상담 · 예약 동의 보냄 확인. 실제 화면: 새 버전 · 초안 저장 · 바로 공개 · 시행일 예약 · 예약 취소 · 이력 · 홈페이지 버전 · 이전 버전 보기 · 없는 버전 404 · 관리자 모바일 폭
- **범위 밖:** 추가 문서 종류(개인정보 수집 · 이용 동의 · 마케팅 수신 동의) · [정책 등록] · 가입 설정 연결, 재동의, 동의 기록 조회 화면, 기본 문의 폼(체크박스 없음)의 동의 기록, 법률 판단

### T-225: SEO 설정 보완 ✅ (Claude, 2026-11-20)

- **코드 시작점:** `apps/admin/src/pages/SeoPage.tsx`, `apps/admin/src/components/seo/GoogleSnippetPreview.tsx` · `SitemapCheck.tsx`, `apps/admin/src/lib/sitemapCheck.ts`
- [x] 검색 결과 미리보기 — 빈 제목(사업체 이름) · 빈 설명(본문에서 고름) · 잘림 · 검색 숨김 안내, 주소는 대표 주소 → 연결한 도메인 → 기본 주소
- [x] 사이트맵 결과 확인 — 안내 주소를 실제 홈페이지 사이트맵(`/{slug}/sitemap.xml`, 연결한 도메인은 `/sitemap.xml`)으로, [생성 결과 확인]으로 주소 수 · 목록, robots.txt [규칙 보기](GEO 크롤러 포함). 홈페이지 사이트맵에 `Access-Control-Allow-Origin: *`, 예전 백엔드 주소 `/api/public/sitemap/{slug}.xml` 은 홈페이지 사이트맵으로 307
- [x] 저장 막대 · 나가기 확인 통일 — 탭별 저장 버튼 4개 → 아래 저장 막대 하나(탭을 옮겨도 고친 내용 유지), 글자 수 초과면 저장 막음, 제목 'SEO 마법사' → 'SEO 설정'
- **테스트:** admin SEO 16 (기존 키워드 · 메타 칸 4 + 저장 막대 · 취소 · 글자 수 · 실패 · 나가기 · 보기 전용 · 미리보기 2 · 사이트맵 4), client 사이트맵 CORS 1, backend 예전 주소 307. 실제 화면: 저장 · 탭 이동 유지 · 나가기 확인 · 사이트맵 결과 · 규칙 보기 · 모바일 폭

### T-226: 사이트 · 게시판 관리 QA 반영 ✅ (Claude, 2026-11-21)

- **출처:** `docs/qa/게시판관리.md` (2026-11-21) — 13건 중 코드로 확인된 것만. 결제 · 도메인 404(구독 · 도메인 없는 테스트 사업체, 화면은 이미 '없음' 처리), 메뉴 순서 버튼 라벨(이미 있음), 사이트맵 결과 칸(이미 있음)은 제외
- [x] 카테고리 · 권한 메뉴 → 합친 화면의 그 구역으로: 위 구역 내용이 늦게 불러와져도 2초 동안 다시 맞춤(사용자가 움직이면 멈춤), 사이드바도 `#categories` · `#permissions` 면 그 메뉴를 켬
- [x] 게시판 디자인 저장 — 바꾼 게 없으면 꺼짐, 저장 뒤 다시 꺼짐
- [x] AEO — FAQ 게시판이 없으면 저장 막대 숨김
- [x] 이미지 칸 `주소로 넣기` → `{칸 이름} 주소로 넣기` (로고 · 파비콘 구분)
- [x] 게시글 관리 날짜 안내는 접어 두기, 신고된 글 0건 화면에 [신고 숨김 기준 설정하기]
- **남은 제안 (별도 기획):** 게시판 설정 통합 저장, 게시판 메뉴 11 → 5개, 저장하고 이동 확인창, 약관 새 버전 임시 작성, AI 보조 기능 (QA 문서 2 · 3장)
- **테스트:** admin 구역 스크롤 1 · 디자인 저장 1 추가, AEO · 신고 · 이미지 칸 · 사이드바 구역 검사 보강. 실제 화면(미리보기 빌드): 카테고리 · 권한 · 운영 이동과 사이드바 켜짐, 디자인 저장, AEO, 신고 0건, 이미지 칸 이름

---

## Phase 21: 관리자 화면 개선 · AI 보조 (`docs/CMS_Admin_UX_AI_Plan_v1.0.md` — 2026-11-21 기획)

> 출처: QA 리포트 `docs/qa/게시판관리.md` 2 · 3장. 버그는 T-226 ✅.
> 순서: 화면 개선 T-227 → (T-228 · T-230) / T-229 는 사용자 확인 뒤 (모두 ✅). AI 는 화면 T-231-A → T-232-A → T-233-A → T-234-A, 서버 T-231-B → T-232-B ~ T-234-B.
> DB 변경 없음. 머지 전 확인: T-229(메뉴 정책) · T-231-B(새 기능 플래그 · AI 호출 증가).
> **시작 안내:** 기획서의 해당 절(U-x · A-x)을 먼저 읽는다. 각 태스크는 PR 하나. 공통 규칙(AI 2.0)을 어기는 구현 — 자동 저장 · 방문자 글 전송 · 새 사용 한도 — 은 하지 않는다.

### T-227: 나가기 확인 창 — 저장하고 이동 (U-1) ✅ (Claude, 2026-11-22)

- **코드 시작점:** `apps/admin/src/hooks/useLeaveGuard.ts`, `apps/admin/src/components/site/SaveBar.tsx`, 사이트 관리 6개 화면 · `SeoPage.tsx` · `BoardDesignPage.tsx`
- [x] 공통 모달 [저장하고 이동] / [저장하지 않고 이동] / [계속 편집], 저장 실패면 남기 · 저장을 막는 값이면 [저장하고 이동] 끔 · 보기 전용은 [저장하고 이동] 없음
- [x] 훅 대신 컴포넌트 `<LeaveGuard>` (`components/site/LeaveGuard.tsx`, 예전 `useLeaveGuard` 삭제) — 사이트 기본정보 · 메뉴 · 약관 · SEO(글자 수 초과면 막음) · AEO · GEO · 게시판 디자인 · 게시판 만들기(저장 없이 두 가지, [취소]도 같은 창)
- [x] 각 화면 저장을 성공 여부를 돌려주는 `async` 로 (`mutateAsync`), 이동을 고른 뒤 새로고침하면 다시 묻지 않음
- **테스트:** admin 확인 창 8 (계속 편집 · Escape · 저장 없이 · 저장 성공 · 실패 · 막힘 · 저장 없는 화면 · 보기 전용 · 바꾼 것 없음), SEO · 게시판 만들기 기존 테스트를 확인 창으로. 실제 화면(미리보기 빌드): 기본정보 계속 편집 · 저장하고 이동 · 저장하지 않고 이동, 모바일 폭
- **완료 조건:** `window.confirm` 을 쓰는 나가기 확인이 남지 않음 (창 닫기 `beforeunload` 는 브라우저 기본 그대로)

### T-228: 게시판 설정 한 번에 저장 · 영구 삭제 확인 (U-2 · U-8) ✅ (Claude, 2026-11-23)

- **코드 시작점:** `apps/admin/src/pages/BoardSetupPage.tsx`, `BoardSettingsPage.tsx` · `BoardPermissionsPage.tsx` · `BoardOperationPage.tsx` · `BoardConnectionPage.tsx`(구역), `BoardSectionNav.tsx`, `BoardTrashPage.tsx`
- [x] 구역별 [저장] → 아래 저장 막대 하나, 바뀐 구역 값을 합쳐 `PATCH /v1/boards/{id}` 한 번 (메뉴 위치 즉시 저장도 막대로) — 값 다루기는 `lib/boardSetup.ts`, 구역은 제어 컴포넌트(`BoardBasicFields` 등)로, 한 구역만 보던 `Board*Page` 는 지움
- [x] 구역 제목 · 바로가기 칩에 `수정됨` 점, 오류 `field` 로 그 구역 · 칸 표시, 나가기 확인(T-227)
- [x] 영향 안내 — 회원만 · 검색 노출 끔 · 사용 안 함 · 주소 변경 (AEO 연결 FAQ 게시판이면 구조화 데이터도)
- [x] 휴지통 게시판 [영구 삭제] 모달 — 지워질 글 · 필드 · 카테고리 · 첨부 수(`GET /boards/{id}/purge-preview` 추가), 게시판 이름을 입력해야 켜짐
- **테스트:** backend 미리보기 4 (수 · 살아 있는 게시판 404 · 다른 사업체 404 · 로그인), admin 새 10 (값 다루기 5 · 한 번에 저장 · 되돌리기 · 주소 오류 · 나가기 · 보기 전용) + 영구 삭제 2, 권한 · 운영 · 메뉴 위치 · 기본 정보 · 연결 기존 테스트를 합친 화면으로. 실제 화면(미리보기 빌드): 세 구역 고쳐 PATCH 한 번 · 수정됨 · 영향 안내, 모바일 폭 (확인용으로 바꾼 개발 DB 값은 되돌림)
- **결정:** '상단 메뉴에 표시'는 사이트 메뉴 설정 API 라 바로 적용으로 두고 안내 (한 요청에 묶을 수 없음)

### T-229: 게시판 관리 메뉴 정리 (U-3) ✅ (Claude, 2026-11-23 — 사용자가 6개안 선택)

- **코드 시작점:** `apps/admin/src/components/layout/navigation.ts`, `apps/admin/src/lib/boardWorkspace.ts`, `apps/admin/src/pages/BoardsPage.tsx`
- [x] 하위 메뉴 11 → 6 (목록 · 만들기 · 게시글 관리 · 신고된 글 · 휴지통 · 변경 기록), 신고된 글에 처리 안 한 신고 수 배지(펼친 왼쪽 메뉴)
- [x] 예전 주소 `/admin/boards/{design|fields|categories|permissions|operation|settings}` 는 지금처럼 마지막 게시판으로 (링크 호환 — 라우트 그대로)
- [x] 게시판 목록 행에 [디자인] 바로가기, 게시판별 탭은 게시판 목록을 켬(글 탭은 게시글 관리), T-226 의 `#구역` 메뉴 켜기는 메뉴가 없어져 지움. 접힌 사이드바 · 휴대폰 메뉴는 같은 목록, 브레드크럼은 그대로
- [x] 게시판 기획서 4.x 메뉴 갱신 (T-187 결정 변경 기록)
- **테스트:** 사이드바 6개 · 켜짐(설정 · 디자인 · 필드 → 게시판 목록, 신고된 글) · 신고 수 배지, 목록 행 디자인 링크, 예전 주소는 기존 테스트(BoardWorkspacePage)
- **범위 밖:** 새 신고가 들어오는 순간 배지 갱신(알림은 뜨고, 배지는 화면을 옮기거나 다시 볼 때 갱신)

### T-230: 사이트 관리 작은 개선 (U-4 ~ U-7) ✅ (Claude, 2026-11-23)

- **코드 시작점:** `apps/admin/src/components/layout/navigation.ts`, `apps/admin/src/pages/PoliciesPage.tsx`, `apps/admin/src/components/content/SiteSettingsForm.tsx`, `apps/admin/src/pages/GeoPage.tsx`
- [x] SEO · AEO · GEO 메뉴 툴팁(`SITE_HINTS`) · 화면 제목 아래 한 줄 설명 (메뉴 3개 유지)
- [x] 약관 [새 버전 만들기] → 저장할 때 초안 생성 (`POST draft` → `PUT draft`), [취소]는 흔적 없음, 본문 저장 실패해도 고친 글 유지, [바뀐 곳 보기] 줄 단위 비교(`lib/lineDiff.ts`, 먼 같은 줄은 접음 — T-234 도 쓴다)
- [x] 기본정보 '아직 비어 있는 항목' 칩(누르면 그 칸), 1280px 이상에서 푸터 미리보기 오른쪽 고정
- [x] GEO [SEO 설정에서 바꾸기] 링크 · 입력한 항목 수 (점수 없음)
- **테스트:** admin 새 13 (약관 취소 · 첫 저장 초안 생성 순서 · 실패해도 유지 · 비교, 줄 비교 4, 빈 항목 칩 · 미리보기, GEO 한 줄 · 링크 · 수, 메뉴 툴팁). 실제 화면(미리보기 빌드): 빈 항목 칩 · 미리보기 고정, 새 버전 → 바뀐 곳 보기 → 취소 시 서버 요청 없음, GEO, 모바일 폭

> **AI 는 화면 먼저 (2026-11-23 사용자 결정):** 각 AI 태스크를 화면(-A)과 서버(-B)로 나눈다. -A 는 버튼 · 서랍 · 적용 흐름을 실제 코드로 만들되 기능 스위치(`AI_SITE_ASSIST` · `AI_BOARD_ASSIST`)가 켜진 사업체에만 보인다 — 스위치는 -B 에서 만들므로 그전에는 어떤 고객에게도 안 보인다. 개발 서버에서 `?ai-preview` 를 붙이면 예시 결과로 눌러 볼 수 있다 (운영 빌드에서는 꺼짐). 서버 응답 모양은 기획서 2장 그대로라 -B 는 서버만 붙인다.

### T-231-A: AI 보조 화면 — 공통 서랍 + SEO · GEO 채우기 (A-1) ✅ (Claude, 2026-11-23)

- **코드:** `apps/admin/src/components/ai/AiDrawer.tsx` · `AiFillAssist.tsx`, `apps/admin/src/hooks/useAiAssist.ts`, `apps/admin/src/lib/aiAssist.ts` · `aiAssistPreview.ts`(개발 미리보기 예시), `SeoPage.tsx` · `GeoPage.tsx`
- [x] 공통 서랍 — 넓은 화면 오른쪽 · 휴대폰 아래, 'AI 가 만든 초안' 안내, 남은 횟수, 닫기 · 다시 만들기 · 적용, Escape · 바깥 클릭 닫기
- [x] [✨ 사이트 정보로 채우기] — 말투(신뢰감 · 친근함 · 전문적), 결과 칸마다 골라 적용(지금 값이 있는 칸은 처음엔 고르지 않음 · 지금 값 함께 표시), 숫자가 있으면 확인 안내, 적용하면 폼에 채워 저장 막대가 켜짐
- [x] SEO 기본 탭: 메타 제목 · 설명 · 대표 키워드(키워드 잠긴 요금제는 뺌, 개수 한도로 자름), GEO 기업 · 브랜드 정보: 기업 소개 · 주제 키워드(10개로 자름)
- [x] 기능 스위치 `AI_SITE_ASSIST` 가 꺼졌거나 보기 전용이면 버튼 없음, 개발 서버 `?ai-preview` 미리보기 (운영 빌드는 미리보기 코드 · 예시 파일이 빠짐 — 빌드로 확인), 서랍은 열 때마다 새로 시작
- **테스트:** admin 5 (스위치 꺼짐 · 보기 전용 · 말투 → 요청 · 고르기 · 적용 · 다시 열면 새로 · 사용 횟수 · 숫자 안내 · 한도 초과 안내 · 미리보기 모드). 실제 화면(개발 빌드 `?ai-preview`): SEO · GEO 만들기 → 적용 → 저장 막대, 휴대폰 아래 서랍, 서버 AI 요청 0건

### T-231-B: AI 보조 서버 — 공통 엔드포인트 + seo · geo (A-1) ✅ (Claude, 2026-11-24) — ⚠️ 머지 전 확인

- **코드:** `apps/backend/app/services/ai_assist.py`(공통 흐름 · 결과 검증 · 사이트 정보), `app/schemas/ai_assist.py`, `app/services/ai_prompts.py`(`build_assist_messages`), `app/services/ai.py`(`copy_quota_used`), `app/api/v1/endpoints/ai.py`, `alembic/versions/0061_register_ai_assist_features.py`, `scripts/seed.py`
- [x] `POST /api/v1/ai/assist/{kind}` `{tone}` → `{result, usage}` — 모델 답을 결과 스키마로 검증(한 번 다시 묻고 → 502), 저장 API 규칙으로 자르기(메타 제목 60 · 설명 160 · 키워드 5개 각 30자, GEO 소개 500 · 주제 10개 각 30자), 모르는 kind 404
- [x] 한도는 'AI 문구 추천' 월 한도를 함께 씀(`COPY_SUGGEST` + `assist_*` — 문구 추천 · 사용 현황도 합친 수), 분당 제한 · 같은 입력 1시간 캐시(사용량 그대로) · `ai_usage_log.action_type = assist_{kind}`
- [x] 기능 플래그 `AI_SITE_ASSIST` · `AI_BOARD_ASSIST` — 데이터 마이그레이션 0061(표 구조 그대로, features 에 줄만) · 시드, **처음엔 꺼짐**(슈퍼 어드민이 사업체마다 켬, 슈퍼 어드민 기능 목록에 자동으로 보임). 꺼졌으면 403, 보기 전용 403
- [x] `seo` · `geo` — 서버가 사이트명 · 회사명 · 업태 · 종목 · 지역(시 · 구까지) · 운영시간 요약 · 주차 · 공개 섹션 제목 · 지금 SEO/GEO 값을 읽어 만든다. 연락처 · 상세 주소는 보내지 않음. 키워드를 못 쓰는 요금제는 키워드 빈 목록
- **테스트:** backend 21 (자르기 · 키워드 요금제 · 틀린 모양 · 지역 · 운영시간, 로그인 · 스위치 꺼짐 403 · 모르는 kind 404 · 보기 전용 403 · 사이트 정보 프롬프트 · 공유 한도 · 캐시 · 재시도 · 502 두 가지 · 한도 초과 422 · 말투 검증). 마이그레이션 0061 올림 · 내림 · 올림(테스트 DB)
- **결정:** 기본 꺼짐 — 켜는 순간 고객 화면에 AI 버튼이 생기고 AI 호출이 늘어서. 모두 켤지는 사용자 결정

### T-232-A: AI 게시판 구성 추천 화면 (A-2) ✅ (Claude, 2026-11-24)

- **코드:** `apps/admin/src/components/ai/BoardSuggestAssist.tsx`(버튼 + 서랍), `hooks/useBoardSuggestion.ts`(고른 필드 · 카테고리 차례로 만들기), `lib/boardSuggestion.ts`(같은 이름 건너뛰기 · 칸 요청 만들기), `lib/aiAssist.ts`(`board` kind · 입력 `AssistInputs`), `BoardNewPage.tsx`, `BoardStructurePage.tsx`
- [x] 마법사 1단계 [✨ AI 로 구성 추천받기] — 목적 문장(200자) → 유형 · 이름 · 설명 · 필드 · 카테고리 · 권한 · 운영(까닭 한 줄) 미리보기, 항목마다 골라 [적용하고 검토하기] → 2 ~ 4단계를 채우고 검토 단계로. 이름이 이미 있으면 이름 · 설명은 처음엔 고르지 않음, 고를 수 없는 유형(`type-options`)은 유형을 그대로 두고 알림, 회원 권한이 막힌 사업체는 그 칸을 처음 값으로
- [x] 추천 필드 · 카테고리는 3단계에 따로 보이고(빼기 가능) 게시판을 만든 뒤 차례로 만든다 — 기본 필드 · 함께 만들 추천 칸과 이름이 같으면 건너뜀, 일부 실패해도 게시판은 만들고 완료 화면에 실패 수
- [x] 필드 · 카테고리 화면 [✨ 필드 · 카테고리 추천] — 게시판 설명으로 목적 칸 시작, `board_id` 를 함께 보냄, 이미 있는 이름(띄어쓰기 · 대소문자 무시)은 고를 수 없음, 고른 것만 [고른 것 추가]
- [x] `AI_BOARD_ASSIST` 꺼짐 · 보기 전용이면 버튼 없음, 개발 서버 `?ai-preview` 예시(목적 낱말로 후기 · FAQ · 채용 · 소식 중 하나)
- **테스트:** admin 8 (같은 이름 · 선택지 값 2, 스위치 꺼짐 · 마법사 채움 → 만들기 요청 순서 · 막힌 유형 · 일부 실패, 필드 화면 중복 건너뜀 · 보기 전용). 실제 화면(개발 빌드 `?ai-preview`): 채용 추천 → 검토 → 만들기(필드 2 · 카테고리 3 생성, 같은 이름 2개 건너뜀), 필드 · 카테고리 서랍, 휴대폰 아래 서랍. 확인용 게시판은 영구 삭제
- **결정:** 권한 · 운영은 4단계 값으로 채운다 (마법사가 4단계에서 권한을 고르므로 — 만들기 전 검토 · 수정 가능, 만든 뒤에도 설정에서 바꿈)

### T-232-B: AI 게시판 구성 추천 서버 — `board` kind ✅ (Claude, 2026-11-24)

- **코드:** `apps/backend/app/services/ai_assist.py`(`build_board_context` · `_board_result`), `app/schemas/ai_assist.py`(`AssistRequest` · `BoardAssistResult`), `app/services/ai_prompts.py`(board 형식)
- [x] `POST /ai/assist/board` `{purpose, board_id?}` — 목적(200자, 비면 400) · 업종 · 사이트명 · 업태 · 종목 · 있는 게시판 이름 · 고를 수 있는 유형 · 회원 읽기/글쓰기 가능 여부를 읽어 유형 · 이름 · 설명 · 필드 8 · 카테고리 10 · 권한 · 운영 · 까닭. 기능 스위치 `AI_BOARD_ASSIST`
- [x] 서버가 고침(까닭에 덧붙임): 막힌 유형(병원 리뷰형) · 모르는 유형 → 목록형, 회원 기능을 못 쓰면 회원 읽기 → 누구나 · 회원 글쓰기 → 관리자, **리뷰형 비회원 글쓰기 끔**, 회원 글쓰기가 아니면 비회원 글쓰기 끔
- [x] 필드: 기존 칸 유형만 · 고르기 칸은 선택지가 있을 때만 · 별점(리뷰형이 늘 만듦) · 제목 등 원래 칸 · 이미 있는 이름(띄어쓰기 · 대소문자 무시)은 건너뜀. 카테고리 30자 · 중복 · 있는 이름 건너뜀
- [x] `board_id` 가 있으면 그 게시판 유형 그대로, 있는 필드 · 카테고리를 알려 주고 같은 이름은 뺌 (다른 사업체 · 없는 게시판 404)
- **테스트:** backend 13 (리뷰 비회원 끔 · 비회원은 회원 글쓰기만 · 막힌 유형 · 모르는 유형 · 회원 기능 막힘 · 필드 · 카테고리 자르기 · 있는 게시판 유형 유지 · 이름 필수, 게시판 스위치 따로 403 · 목적 400 · 병원 리뷰형 없음 · 있는 게시판에 새 것만 · 없는 게시판 404)

### T-233-A: AI 공지 · FAQ 글 초안 화면 (A-3) ✅ (Claude, 2026-11-24)

- **코드:** `apps/admin/src/components/ai/PostDraftAssist.tsx`(버튼 + 서랍), `lib/aiPostDraft.ts`(초안 → 편집기 노드), `components/boards/RichTextEditor.tsx`(`ref.insertNodes` · 툴바 끝 자리), `lib/aiAssist.ts`(`post` kind), `BoardPostEditPage.tsx`, `AeoPage.tsx`
- [x] 편집기 툴바 끝 [✨ AI 초안] — 메모(500자) → 제목 후보 3 · 본문(문단 · 글머리 목록), FAQ 게시판은 질문 · 답변. 요청 `{memo, board_id}`
- [x] 고른 제목은 제목 칸에(지금 제목이 있으면 처음엔 그대로), 본문은 노드 JSON 으로 — 꺾쇠 · `**` 는 글자 그대로(HTML 로 읽지 않음). 본문이 있으면 '뒤에 붙이기 · 바꾸기 · 그대로 두기', 실행 취소로 되돌림. 저장은 관리자가
- [x] 숫자가 있으면 '숫자 · 날짜가 메모와 같은지 확인' 안내, AEO 카드 [✨ 질문 초안] → FAQ 글쓰기(`?ai-draft`)로 가며 서랍을 엶
- [x] `AI_BOARD_ASSIST` 꺼짐 · 보기 전용이면 버튼 없음, 개발 서버 `?ai-preview` 예시(메모가 묻는 말이면 FAQ 예시)
- **테스트:** admin 9 (노드 변환 · HTML 글자 그대로 · 붙이기 · 바꾸기, 스위치 꺼짐 · 빈 글 → 저장 요청 · 쓰던 글 바꾸기 · 넣을 것 없음, AEO → FAQ 질문 · 답변 · AEO 스위치 꺼짐). 실제 화면(개발 빌드 `?ai-preview`): 공지 초안 붙이기 → 실행 취소, AEO 질문 초안 → FAQ 서랍 → 질문 · 답변, 휴대폰 아래 서랍, 서버 AI 요청 0건. 운영 빌드에 예시 없음. 확인용 FAQ 게시판은 영구 삭제
- **결정:** '붙이기'는 커서 위치 대신 본문 끝 (기획서의 "지금 본문 뒤에 붙일까요" 문구 그대로)
- **범위 밖:** 다국어 번역 (A-6)

### T-233-B: AI 글 초안 서버 — `post` kind ✅ (Claude, 2026-11-24)

- **코드:** `apps/backend/app/services/ai_assist.py`(`build_post_context` · `_post_result`), `app/schemas/ai_assist.py`(`PostAssistResult` · 문단/목록 칸), `app/services/ai_prompts.py`(post · post_faq 형식)
- [x] `POST /ai/assist/post` `{memo, board_id}` — 메모(500자, 비면 400) · 게시판(없으면 400, 다른 사업체 · 없는 게시판 404) 이름 · 유형 · 업종 · 사업체 이름 · 사업체 전화 · 이메일(사이트 기본정보) → 제목 3 · 본문(문단 · 목록만). FAQ 게시판은 질문 하나 · 답변. 기능 스위치 `AI_BOARD_ASSIST`
- [x] 자르기: 제목 200자 · 중복 제거, 본문 12칸 · 문단 1000자(줄바꿈 유지) · 목록 10줄 × 200자, 모르는 칸(제목 · 표 등) · 빈 칸 뺌. 모델이 question/answer 나 글 하나로 줘도 받음. 주소는 보내지 않음
- **테스트:** backend 10 (제목 · 본문, 자르기 · 모르는 칸, FAQ 질문 하나, question/answer · 글 하나 본문, 제목 · 본문 필수 2, 메모 · 게시판 필수 · 없는 게시판, 공지 프롬프트(메모 · 사업체 이름 · 전화, 주소 없음), FAQ 형식, 게시판 스위치 따로)

### T-234-A: AI 약관 변경 요약 화면 (A-4) ✅ (Claude, 2026-11-24)

- **선행:** T-230 (줄 단위 비교 `lib/lineDiff.ts`)
- **코드:** `apps/admin/src/components/ai/PolicySummaryAssist.tsx`(버튼 + 서랍), `lib/aiAssist.ts`(`policy_summary` kind · `toSummaryLine`), `PoliciesPage.tsx`
- [x] '변경 내용 요약' 칸 오른쪽 [✨ 바뀐 곳으로 요약] — 요청 `{kind, body}`(편집 중인 본문, 저장 전이어도), 서랍에 더한 줄 · 뺀 줄 수와 "약관 전체는 보내지 않아요"
- [x] 법적 확인 안내 늘 표시, 결과 1 ~ 3줄은 한 줄로 이어 500자로 잘라 칸에 채움(지금 요약이 있으면 '지금: …'), 저장 · 공개는 관리자가
- [x] 공개본(없으면 기본 문안)과 본문이 같으면 버튼 끔, `AI_SITE_ASSIST` 꺼짐 · 보기 전용이면 버튼 없음, 개발 서버 `?ai-preview` 예시
- **테스트:** admin 3 (한 줄로 잇기 · 자르기, 스위치 꺼짐, 바뀐 게 없으면 끔 → 고치면 본문 보냄 · 줄 수 · 지금 요약 · 칸 채움 · 저장 요청 없음). 실제 화면(개발 빌드 `?ai-preview`): 초안 고침 → 요약 → 칸 채움 → 변경 취소, 휴대폰 아래 서랍, 서버 AI 요청 · 저장 0건. 운영 빌드에 예시 없음
- **결정:** 서버로는 편집 중인 본문을 보내고, 공개본과의 비교 · 바뀐 줄만 모델에 보내기는 서버(T-234-B)가 한다 — 저장 전 본문도 요약할 수 있게, 공개본은 서버 값만 믿게

### T-234-B: AI 약관 요약 서버 — `policy_summary` kind ✅ (Claude, 2026-11-24)

- **코드:** `apps/backend/app/services/ai_assist.py`(`build_policy_context` · `changed_lines` · `_summary_result`), `app/schemas/ai_assist.py`(`PolicySummaryResult`), `app/services/ai_prompts.py`(policy_summary 형식)
- [x] `POST /ai/assist/policy_summary` `{kind, body}` — 공개본(없으면 기본 문안)은 서버가 읽고, 편집 중인 본문과 줄 단위로 비교해 **바뀐 줄만** `+ ` · `- ` 로 보냄(빈 줄 제외, 200줄 · 6000자까지, 넘으면 보내지 않은 줄 수만). 문서 종류 없으면 400, 바뀐 게 없으면 400. 기능 스위치 `AI_SITE_ASSIST`
- [x] 요약 1 ~ 3줄 · 500자로 자르고, 비면 한 번 다시 묻기. 법적 효력 해석은 하지 말라고 프롬프트에
- **테스트:** backend 5 (바뀐 줄만 · 표시, 긴 변경 자르기, 요약 줄 · 글자 자르기 · 빈 요약, 문서 · 변경 필수, 바뀐 줄만 보내고 첫 줄은 안 보냄)
- **보류 (법률 확인 뒤):** 업종 맞춤 약관 문안(A-5), 신고 글 AI 분석(A-7)

### T-235: 개발 배포 화면 로그인 유지 — 쿠키 SameSite 설정 ✅ (Claude, 2026-11-24 — 사용자 결정)

- **배경:** 개발 배포 화면(GitHub Pages)과 API(터널)가 다른 사이트라, `SameSite=Lax` 로그인 유지 쿠키를 브라우저가 보내지 않아 새로고침하면 로그인이 풀림. 같은 날 터널 감시 스크립트(`~/cms-tunnel/watch.sh`)가 배포 화면 API 주소를 망가뜨린 것도 고침(저장소 밖)
- [x] `COOKIE_SAMESITE` (lax 기본 · strict · none) — none 이면 Secure 쿠키, 로그아웃 때 지우는 쿠키도 같은 속성. 운영(APP_ENV=production)에서 none 이면 기동하지 않음
- [x] `.env.example` 에 키 추가. 개발 서버 `.env` 는 `COOKIE_SAMESITE=none`
- **테스트:** backend 기본 lax · none 이면 Secure(발급 · 삭제), 운영 none 거부
- **범위 밖:** 홈페이지 회원 쿠키(같은 사이트라 그대로)

### T-236: 관리자 화면 하위 경로 배포 — GitHub Pages 다시 빌드 ✅ (Claude, 2026-11-24)

- **배경:** 개발 배포 화면(GitHub Pages `/CMS/admin/`)을 최신 main 으로 다시 빌드하니 모든 화면이 404 — 예전 빌드는 라우터 `basename` 을 빌드 때만 임시로 넣었던 것. 배포는 바로 예전 빌드로 되돌림
- [x] `lib/appPath.ts` — `vite --base` 값(`BASE_URL`)으로 라우터 `basename`, 라우터 밖 이동(로그아웃 · 오류 · 구독 만료 8곳)은 `appPath()` 로 하위 경로를 붙임, 첫 화면 미리 불러오기는 `routePath()` 로 뗌. 보통 빌드(`/`)는 그대로
- **테스트:** admin 2 (하위 경로 없음 · /CMS/admin 붙이고 떼기). 하위 경로 빌드를 로컬에서 띄워 로그인 화면 확인

### T-251: AI 접속 주소 · 모델 설정 — 개발에서 Gemini 로 시험 ✅ (Claude, 2026-11-26 — 사용자 결정)

- **배경:** AI 호출이 OpenAI · `gpt-4o-mini` 로 고정. 사용자 결정 — 개발 시험만 Gemini 키, 운영은 OpenAI 그대로
- [x] `AI_BASE_URL`(비우면 OpenAI) · `AI_MODEL`(기본 `gpt-4o-mini`) — `app/services/ai.py` `_llm_options()` 가 문구 추천 · AI 보조 · 채팅 편집 모두에 같은 값. 키는 `OPENAI_API_KEY` 그대로 (Gemini 의 OpenAI 호환 주소 `https://generativelanguage.googleapis.com/v1beta/openai/`)
- [x] `.env.example` 에 키 · Gemini 예시. 운영 `docker-compose.prod.yml` 은 바꾸지 않음 — 두 값이 안 들어가 기본(OpenAI)
- **테스트:** backend 2 (기본은 주소 없이 gpt-4o-mini · 주소와 모델을 바꾸면 그대로), `ChatOpenAI` 에 넣어 주소 · 모델 확인
- **알아 둘 점:** AI 사용 비용 표시는 OpenAI 단가 기준이라 Gemini 로 시험한 비용은 실제와 다름. 오픈 전 OpenAI 키로 한 번 더 확인

### T-252: AI 보조 실제 답 확인 · 게시판 추천 '전체' 카테고리 빼기 ✅ (Claude, 2026-11-27)

- **실제 확인 (Gemini `gemini-3.5-flash-lite`, test-tenant):** 사이트 검색 문구 · AI 소개 문구 · 게시판 구성 · 글 초안 · 약관 변경 요약 · 페이지 검색 문구 6가지 모두 200, 고른 칸만 폼에 채우고 저장은 안 됨. `gemini-2.5-flash` 는 새 사용자에게 막혀(404) 예시 모델을 바꿈
- [x] 게시판 구성 추천 카테고리에 '전체'가 나옴 → 홈페이지 분류 탭이 늘 붙이는 이름과 겹침. 프롬프트에 넣지 말라고 적고, 서버도 `ALL_CATEGORY_NAMES`(전체 · all, 띄어쓰기 · 대소문자 무시)를 뺌 (`app/services/ai_assist.py` · `ai_prompts.py`)
- [x] `.env.example` Gemini 예시 모델 `gemini-3.5-flash-lite`
- **테스트:** backend 1 ('전체' · '전 체' · 'ALL' 빠지고 나머지는 그대로)

## Phase 22: 페이지 관리 · 콘텐츠 연결 (`docs/CMS_Page_Content_Plan_v1.0.md` — 2026-11-24 결정)

> 결정: **고객이 페이지를 직접 추가한다.** 요금제 한도 FREE 0 · BASIC 0 · STANDARD 10 · PREMIUM 무제한, 테마형 서브 페이지 새로 만듦, 기존 "콘텐츠" 메뉴는 페이지 관리로 합침, 주소는 `/{slug}/{주소}` 한 단계, 초안/발행 분리는 오픈 뒤 (기획서 PART C 4번).
> 순서: T-237 → T-238 → (T-239 · T-240) → T-241 → T-242 → T-243. 와이어프레임 `docs/mockups/page-content/wireframes.html`.
> 머지 전 확인: T-237(DB · 새 기능 플래그) · T-238(메뉴 통합).
> **완료 보고서 (2026-11-26):** `docs/04-report/page-content.report.md` — 수용 기준 12/12, 남은 차이 3-4 · 3-7 은 일부러 미룸, 운영 배포 때 0062 · 0063 마이그레이션.
> **시작 안내:** 기획서 0장 "현재 시스템 기준"을 먼저 읽는다. 각 태스크는 PR 하나. 새 편집기 · 초안/발행 · 승인 · 다국어 · 별도 AI 센터는 만들지 않는다(기획서 '후속'). 섹션 표(`sections` · `section_settings`)는 바꾸지 않고 `page_key` 로 페이지를 잇는다.

### T-237: 페이지 서버 — `pages` 표 · API · 한도 (P1-A) ✅ (Claude, 2026-11-24) — ⚠️ 머지 전 확인

- **코드:** `apps/backend/app/models/page.py`, `app/schemas/page.py`, `app/services/page.py`, `app/api/v1/endpoints/pages.py`, `alembic/versions/0062_pages.py`, `app/data/template_samples.py`(`template_pages`), `app/services/site_settings.py`(메뉴 후보 · `rename_page_target`), `app/services/tenant_purge.py`, `scripts/seed.py`
- [x] 마이그레이션 0062: `pages` · `page_redirects` (RLS, 사업체 지우면 함께 · 해지 파기 PURGE 목록), 기존 사업체는 홈 행만 — 템플릿 기본 페이지는 서비스가 목록을 읽을 때 맞춤(`sync_template_pages`: 없는 것은 만들고, 다른 템플릿 것은 숨겼다가 되돌리면 SEO 값 그대로 살림). 그래서 템플릿 적용 코드는 고치지 않음
- [x] API `/api/v1/pages` — 목록(기본 + 직접, 휴지통, 한도, 스위치) · `check-key` · 추가 · 수정 · 복제(섹션 · 섹션 값 복사, 숨김으로, 갤러리 사진은 빼고) · 순서 · 휴지통 · 복구. 홈 · 기본 페이지 삭제 403, 기본 페이지 주소 · 상위 변경 400, 홈 숨김 400
- [x] 주소 검사: 형식(영문 소문자 · 숫자 · 하이픈 2~40자) 400 · 예약(`home` · `preview` · `login` · `member` · `paused` · `b` · `notice`) · 지금 템플릿 페이지 · 사용 중 · 휴지통 409 (`field: page_key`). 상위 페이지는 홈이 아닌 맨 위 페이지 1단계, 하위가 있으면 못 옮김
- [x] 기능 플래그 `CUSTOM_PAGES` (기본 꺼짐) — 꺼지면 목록만(쓰기 · 주소 확인 403), `PAGE_LIMITS` FREE 0 · BASIC 0 · STANDARD 10 · PREMIUM 무제한 → 422 `PLAN_LIMIT_EXCEEDED` (만들기 · 복제 · 복구 때만), 보기 전용 쓰기 403
- [x] 주소 변경: 섹션 · 하위 페이지 · 저장한 메뉴(모든 템플릿 트리 · 예전 방식)가 따라가고 이동 기록 — 예전 기록은 새 주소로 곧장, 새 주소를 쓰던 기록은 지움. 삭제는 섹션도 같은 시각으로 숨겨 복구 때 함께(먼저 지운 섹션은 그대로), 하위 페이지는 맨 위로
- [x] 메뉴 후보에 직접 만든 공개 페이지(코드형 · 테마형 모두, 스위치 꺼지면 빠짐) — 메뉴 표시 끄면 기본 메뉴 후보에서만 빠지고 고를 수는 있음, 하위 페이지는 상위 메뉴 아래
- **테스트:** backend 28 (로그인 · 스위치 꺼짐 · FREE 422 · 보기 전용 · 다른 사업체 404, 만들기 · 주소 규칙 9 · 중복 · 휴지통 주소 · 코드형 기본 페이지 · 템플릿 전환 숨김/되살림 · 한도, 고치기 · 지우기 · 주소 변경(섹션 · 메뉴 · 이동 기록 · 하위) · 기본 페이지 규칙 · 상위 규칙 · 순서, 휴지통 · 복구(한도) · 복제, 메뉴 후보 · 스위치 꺼짐). 마이그레이션 0062 올림 · 내림 · 올림(테스트 DB)
- **결정:** 다른 템플릿 페이지 주소는 막지 않음(지금 템플릿 것만) — 템플릿을 바꿀 때 겹치면 직접 만든 페이지가 남고 안내는 T-242. 공개 화면 이동(301)은 T-242

### T-238: 페이지 관리 화면 + 콘텐츠 메뉴 통합 (P1-B) ✅ (Claude, 2026-11-24) — ⚠️ 머지 전 확인

- **선행:** T-237
- **코드:** `apps/admin/src/pages/PagesPage.tsx` · `PageDetailPage.tsx`, `components/pages/`(`AddPageModal` · `PageSettingsForm` · `PageKeyField` · `ContentRedirect`), `components/content/PageSections.tsx`(예전 `ContentPage`), `hooks/usePages.ts` · `usePageKeyProblem.ts`, `lib/pageKey.ts`, `router.tsx`, `components/layout/navigation.ts` · `BottomTabBar.tsx`, `lib/navItems.ts` · `reportLinks.ts`, `SectionEditorPage.tsx`, `hooks/useSections.ts`
- [x] `/admin/pages` 목록 (PM-01): 기본/직접 · 숨김 · 주소 · 섹션 수 · 메뉴 표시, 하위 페이지 들여쓰기, 이름 · 주소 검색 · 구분 · 상태 필터, 끌어서 순서(필터 중엔 끔, 홈은 맨 앞 고정), 한도(`1 / 10`) · 막힌 이유, 직접 만든 페이지가 없으면 빈 안내, 휴지통 탭(복구), 지우기 확인(섹션 수 · 메뉴 · 주소에서 사라짐 안내), 복제
- [x] 페이지 추가 (PM-02): 이름 · 주소(입력을 멈추면 `check-key`, `/{사업체}/` 앞붙임) · 시작 방식(빈 페이지 · 기존 페이지 복제) · 상위 페이지. 빈 페이지는 **숨김으로** 만들어 채운 뒤 공개(기획서 결정 #5). 서버 주소 오류는 주소 칸에
- [x] 페이지 편집 `/admin/pages/{주소}` — [섹션] 탭(예전 콘텐츠 편집 그대로, 그 페이지 섹션만 · 섹션 추가는 홈만, 직접 만든 페이지는 T-241) · [설정] 탭(이름 · 주소 · 상위 · 공개 · 메뉴 표시 · SEO 제목 · 설명 · 검색 제외, 바뀐 칸만 보냄, 저장 막대 · 나가기 확인). 템플릿 기본 페이지는 주소 · 상위 · 메뉴 표시 없음, 홈은 공개 끄기 없음. 주소를 바꾸면 새 주소 화면으로
- [x] 메뉴 "콘텐츠 편집" → "페이지 관리"(휴대폰 아래 탭 "페이지"), 섹션 편집은 `/admin/pages/{주소}/sections/{id}`. 예전 `/admin/content` · `/admin/content/{id}` 는 새 주소로(섹션은 그 섹션의 페이지로 맞춤), `?tab=settings` 는 사이트 기본정보. 리포트 · 대시보드 샘플 링크도 새 주소
- [x] 스위치 꺼짐: 기본 페이지 목록 · 섹션만(추가 · 휴지통 · 복제 · 설정 탭 없음), 보기 전용은 읽기만
- [x] 섹션 순서 낙관적 갱신이 다른 페이지 섹션을 지우지 않게 (한 페이지 섹션만 옮김)
- **테스트:** admin 새 15 (목록 · 스위치 꺼짐 · 보기 전용 · 한도 · 필터 중 순서 끔, 추가 → 숨김으로 만들고 이동 · 주소 형식/사용 중 · 서버 주소 오류, 지우기 → 복구, 설정 바뀐 칸만 · 주소 변경 이동 · 홈 칸 · 스위치 꺼짐 · 없는 페이지, 예전 주소 2) + 경로 3, 기존 테스트를 새 메뉴 이름 · 주소로. Node 22 로도 통과. E2E 리포트 링크 주소 검사에 `pages` 추가. 실제 화면(빌드본, 개발 DB `test-tenant` 에 스위치 잠깐 켬): 목록 · 추가 · 주소 변경 · 예전 주소 · 휴지통/복구, 휴대폰 폭(가로 넘침 0) — 확인용 페이지 · 스위치는 지움
- **범위 밖:** OG 이미지 칸(공개 화면 T-239 때), 시작 방식 '추천 구성'(T-241)

### T-239: 홈페이지 — 코드형 템플릿 직접 만든 페이지 · 페이지 SEO (P2-A) ✅ (Claude, 2026-11-24)

- **선행:** T-237
- **코드:** backend `app/api/v1/endpoints/public.py`(`pages`) · `app/schemas/public_site.py`(`PublicPageResponse`) · `app/services/page.py`(`public_pages`, 예약 주소) · `app/services/site_settings.py`(숨긴 기본 페이지), client `templates/codeRoute.tsx` · `templates/shared/resolveSections.ts` · `templates/dyna/Template.tsx` · `lib/publicSite.types.ts`(`pageOf` · `pageHidden` · `customPages`) · `lib/seoMeta.ts`(`pageSeoMeta`) · `app/[tenant_slug]/sitemap.xml/route.ts`
- [x] 공개 사이트 API `pages` — 템플릿 기본 페이지(숨김 · SEO, 행이 없으면 공개) + 직접 만든 **공개** 페이지(스위치 켜진 사업체만, 숨긴 페이지는 이름도 안 보냄)
- [x] 코드형 라우트: 매니페스트에 없는 주소는 직접 만든 공개 페이지만 그림(상세 주소 없음), 숨긴 기본 페이지 404(홈 제외), 없는 주소는 템플릿 전환 안내가 아니라 404. 섹션은 그 페이지의 켜진 · 템플릿이 그릴 수 있는 섹션을 순서대로(샘플 없음), 상단 비주얼이 없으면 이름만 있는 상단(경로 가운데 칸은 묶음 페이지 이름)
- [x] 헤더 메뉴 · 하위 탭: 숨긴 기본 페이지 빼고 직접 만든 페이지 더함 (맨 위 + 메뉴 표시 → 상단 메뉴 후보, 상위가 있으면 그 묶음 하위 탭). 메뉴 후보(관리자)에서도 숨긴 기본 페이지 뺌
- [x] 페이지별 검색 설정: 제목 · 설명 · 공유 이미지(비면 사이트 값), 검색 결과 제외는 noindex — 목록 화면에만(글 · 상세 · 게시판 · 약관 · 회원 화면은 그대로). 사이트맵에 직접 만든 공개 페이지, 숨김 · 검색 제외 페이지 뺌
- [x] 예약 주소에 `terms` · `privacy` 추가 (T-237 누락 — 약관 화면과 겹침, 개발 DB 에 쓰는 페이지 없음 확인)
- **테스트:** backend 4 (공개 응답 pages · 숨긴 기본 페이지 메뉴 후보 · 스위치 꺼짐 · 예약 주소 2), client 7 (직접 페이지 라우트 · 404 3가지 · 숨긴 기본 페이지 · 예전 응답 호환, 검색 설정 2, 섹션 고르기, 사이트맵). client 전체 921 (Node 25 · 22). 실제 화면(이 브랜치 백엔드 8010 + 홈페이지 3030, 개발 DB `test-tenant` 에 스위치 · 확인용 페이지 · 기본 페이지 숨김을 잠깐): 직접 페이지 200 · 제목 · 설명 · 하위 탭, 숨긴 기본 페이지 404 · 메뉴에서 빠짐, 없는 주소 404, 사이트맵, 휴대폰 폭 — 확인 뒤 모두 되돌림
- **범위 밖:** 공유 이미지 입력 칸(관리자, 값은 이미 내려감), 주소 변경 301(T-242)

### T-240: 홈페이지 — 테마형 서브 페이지 화면 (P2-B) ✅ (Claude, 2026-11-24)

- **선행:** T-239
- **코드:** `apps/client/app/[tenant_slug]/[page_key]/page.tsx`(새 라우트), `components/layout/Navbar.tsx`(`site.pages`), `app/[tenant_slug]/page.tsx` · `components/board/ThemeBoardRoute.tsx` · `components/policy/ThemePolicyRoute.tsx`(메뉴에 페이지 넘김), `app/[tenant_slug]/sitemap.xml/route.ts`
- [x] `/{slug}/{주소}` 테마형 서브 페이지 — 테마 헤더 · 푸터 + 페이지 이름 + 그 페이지의 켜진 · 테마형이 그릴 수 있는 섹션(순서대로). 게시판 · 공지 · 약관 · 회원 · 미리보기 주소는 앞선 정적 라우트가 먼저. 없는 주소는 404, 코드형 사이트면 직접 만든 페이지일 때만 전환 안내
- [x] 메뉴: 메뉴 트리의 페이지 노드가 섹션이 아니면 페이지 주소로, 메뉴 설정 전에는 맨 위 · 메뉴 표시 페이지를 섹션 뒤 · 게시판 앞에 (하위 페이지는 메뉴 트리에서). 메인 · 게시판 · 약관 화면 메뉴 모두
- [x] 페이지별 검색 설정 · 대표 주소, 사이트맵에 테마형 직접 페이지도
- **테스트:** client 4 (테마형 라우트 섹션 고르기 · 메타, 404 · 전환 안내, 메뉴 설정 전 링크 · 메뉴 트리 링크). 전체 925 (Node 25 · 22)
- **범위 밖:** 섹션 추가(T-241) — 지금은 복제로 만든 페이지 섹션만 보인다

### T-241: 직접 만든 페이지 섹션 구성 — 섹션 라이브러리 (P3) ✅ (Claude, 2026-11-25)

- **선행:** T-238, T-239 · T-240
- **코드:** backend `app/services/section_manage.py`(`get_limits(page_key)` · `code_page_kinds` · `add_section(page_key, variant)`), `app/schemas/section.py`, `app/api/v1/endpoints/sections.py`, admin `components/content/PageSections.tsx` · `AddSectionModal.tsx`, `hooks/useSections.ts`
- [x] 섹션 한도 · 추가가 페이지마다 (`GET /sections/limits?page_key=` · `POST /sections {page_key, variant}`) — 직접 만든 페이지는 스위치가 켜지고 지우지 않은 것만(아니면 404). 페이지마다 `SECTION_LIMITS`, FREE · BASIC 고정 그대로
- [x] 넣을 수 있는 종류: 테마형은 지금 테마 섹션, 코드형은 **템플릿 샘플의 서브 페이지 섹션**(상단 비주얼 · 사진+글 배치 12가지 · 연혁 · 오시는 길 — 메인 전용 · 게시판 섹션 제외)을 샘플 값 그대로(샘플 표시). 사진+글은 배치(`variant` = layout)마다 따로, 이름은 배치 이름(사진 + 글 · 좌우 이야기 …)
- [x] 코드형 템플릿 기본 페이지는 지금처럼 정해진 구성(추가 · 삭제 불가, 숨기기만), 직접 만든 페이지는 코드형도 추가 · 삭제
- [x] 관리자 페이지 편집 [섹션] 탭에 그 페이지 한도 · [섹션 추가](종류 · 배치 고르기), 빈 페이지 안내. 스위치가 꺼져 한도가 404 면 추가 막대 없이 목록만
- **테스트:** backend 3 (테마형 직접 페이지 추가 · 시작 문구 · 페이지별 한도 · 삭제, 코드형 샘플 종류 · 배치 · 샘플 값 · 없는 배치/메인 전용 400 · 기본 페이지 422, 없는 페이지 · 스위치 꺼짐 404 · 홈은 그대로), admin 2 (그 페이지 한도로 묻고 배치 골라 넣기, 한도 404 면 추가 없음) + 기존 추가 요청 모양. admin 전체 933 (Node 25 · 22). 실제 화면(이 브랜치 백엔드 · 관리자 빌드본 · 홈페이지, 개발 DB `test-tenant`): 페이지 만들기 → 상단 비주얼 · 사진 + 글 · 좌우 이야기 추가 → 공개 → 홈페이지에 세 섹션, 기본 페이지(회사소개)는 고정 안내 — 확인용 페이지 · 섹션 · 스위치는 지움
- **결정:** 기획서의 매니페스트 `page_sections` 대신 템플릿 샘플 콘텐츠에서 종류를 뽑는다 — 샘플 값을 함께 넣을 수 있고 백엔드가 이미 가진 데이터라 클라이언트와 목록을 맞출 필요가 없다
- **범위 밖:** 관리자 미리보기 기기 폭 전환 · 새 페이지 '추천 구성' 시작 방식 (필요하면 따로). 홈페이지 편집 모드에서의 섹션 수정은 섹션이 편집 가능(`editable`)으로 그려지는 것까지만 확인

### T-242: 변경 안전장치 (P4) ✅ (Claude, 2026-11-25)

- **선행:** T-241
- **코드:** backend `app/services/page.py`(`public_redirects` · `purge_expired` · `usage` · `template_conflicts`), `app/services/template.py`(`_ensure_no_page_conflicts`), `app/api/v1/endpoints/public.py`(`page_redirects`), `app/api/v1/endpoints/pages.py`(`/usage`), `app/workers/scheduled.py` · `celery_app.py`(`purge_page_trash`), `app/services/site_settings.py`(`menu_labels_for_page`), client `middleware.ts`, admin `pages/PagesPage.tsx` · `pages/TemplatesPage.tsx` · `hooks/usePages.ts` · `hooks/useTemplates.ts`
- [x] 주소 이동 301: 공개 사이트 · 미들웨어용 템플릿 조회에 `page_redirects`(이전 → 지금, 지금 보이는 페이지로 가는 것만 · 이전 주소를 다른 페이지가 쓰면 뺌), 미들웨어가 `/{slug}/{이전}` 을 `/{slug}/{지금}` 으로 301(쿼리 유지 · 고객 도메인은 slug 없이). 예전 주소로 새 페이지를 만들거나 복제하면 그 이동 기록은 지움
- [x] 휴지통 30일: 매일 04:40 `purge_page_trash` — 30일 지난 직접 만든 페이지와 함께 숨긴 섹션(섹션 값 · 갤러리 사진 행) · 그 페이지로 가는 이동 기록을 실제 삭제 (게시판 휴지통과 같은 데이터 삭제 예외)
- [x] 템플릿 전환: 새 코드형 템플릿 기본 페이지와 주소가 같은 직접 만든 페이지(휴지통 포함)가 있으면 적용 409 + 페이지 이름 · 주소 안내 (관리자 템플릿 화면이 그 문구를 알림으로). 직접 만든 페이지는 템플릿을 바꿔도 남고, 못 그리는 섹션은 T-239 · T-240 대로 빠진다. 적용 뒤 페이지 목록도 새로 읽음
- [x] 지우기 전 안내: `GET /pages/{id}/usage` — 저장한 메뉴에서 이 페이지로 가는 메뉴 이름 · 값에 이 주소(`/{주소}`)가 든 다른 페이지 섹션, 휴지통 확인 창에 표시. 주소 변경은 이동 기록으로 링크가 그대로 열려 따로 안내하지 않음
- **테스트:** backend 4 (공개 이동 · 숨긴 대상 제외 · 예전 주소 재사용, 30일 비우기 · 최근 것 유지, 메뉴 · 섹션 링크 찾기(`/events` 는 아님), 템플릿 적용 409), client 미들웨어 3 (테마형 · 코드형 301 · 다른 · 깊은 주소 그대로), admin 휴지통 확인 창 안내. 관련 backend 143, admin 933 · client 928 (Node 25 · 22 — admin `siteSettingsForm` 1건은 전체 실행 때만 가끔 실패, 단독 3회 통과). 실제(이 브랜치 백엔드 + 홈페이지): `/test-tenant/qa-old?utm=x` → 301 `/test-tenant/qa-new?utm=x` — 확인용 값은 지움

### T-243: 콘텐츠형 게시판 · 게시판 연결 섹션 (C1) ✅ (Claude, 2026-11-25)

- **선행:** T-241
- **결정 (2026-11-25 사용자 — 추천안):** 테마형 템플릿만(코드형 최신 공지는 그대로), 칸 매핑은 고정 — 제목 · 본문 요약 · 본문 첫 사진 · 공개일 + 글 목록에 표시로 고른 칸. 연혁은 `year` 칸, 없으면 공개일의 해
- **코드:** backend `app/services/board_latest.py`(연결 칸 검사 · `board_usage`) · `app/services/board.py`(`list_section_posts` · `section_post_item`) · `app/services/board_presets.py`(`CONTENT_PRESETS`) · `app/api/v1/endpoints/boards.py` · `app/schemas/board.py` · `section.py` · `section_draft.py` · `section_manage.py`(이름 '게시판 연결') · `theme_content.py`, client `components/sections/BoardLatest.tsx` · `lib/latestBoard.ts`(`connectOptions`) · `lib/publicPosts.ts`(`fetchSectionPosts`) · `lib/themeSections.ts`, admin `components/content/forms/BoardLatestForm.tsx` · `LatestBoardFields.tsx` · `components/boards/BoardExamples.tsx` · `BoardUsageCard.tsx` · `lib/boardUsage.ts` · `pages/BoardNewPage.tsx` · `BoardSettingsPage.tsx` · `BoardsPage.tsx` · `hooks/useBoards.ts`, types `board.ts`
- [x] 게시판 만들기 "콘텐츠형" 프리셋(서비스 소개 · FAQ · 연혁 · 의료진/팀 · 후기, `GET /boards/content-presets`) — 게시판 목록 예시 아래에서 고르면 `?content=` 로 이름 · 설명 · 유형 · 칸(연도 · 직책 · 전문 분야)을 채우고 방문자 글쓰기 꺼짐(처음 값) · 상단 메뉴 빼기. 병원 업종은 후기(리뷰형) 막힘 이유만. 완료 화면에 '페이지에 연결하기'
- [x] "게시판 연결" 섹션(예전 최신 글 `BOARD_LATEST` 를 넓힘) — 게시판 · 분류(하위 포함) · 정렬(최신순 · 오래된 순 · 게시판 순서) · 개수(3~12, 코드형 최신 공지는 3~8 그대로) · 보여 주는 방식(목록 · 카드 · FAQ · 연혁) · 빈 결과 문구(100자, 비우면 숨김). 분류는 고른 게시판 것만(분류만 바꿔도 저장된 게시판으로 검사), 게시판을 바꾸면 분류 비움 (PM-05)
- [x] 공개 API `GET /public/site/{slug}/boards/{board}/section-posts` — 비밀글은 빼고, 회원만 읽는 · 지운 · 비활성 게시판은 404. 지운 게시판을 고른 섹션은 홈페이지에서 숨기고 관리자 폼에만 "연결된 게시판이 없어요"
- [x] 사용 위치 `GET /boards/{id}/usage` — 게시판 설정에 '사용 위치'(페이지 › 섹션 제목, 숨김 표시, 섹션 편집 링크), 휴지통으로 옮길 때 "섹션 N개(페이지)도 보이지 않게" 안내 (목록 · 설정 화면)
- **테스트:** backend 새 19 (연결 칸 저장 · 분류 검사 2 · 잘못된 값 4 · 코드형 무시, 섹션 글 고정 매핑 · 비밀글 빠짐 · 정렬/개수/분류/본문 · 회원 전용 404 · 지운 게시판 404 · 개수 한도, 사용 위치 · 로그인 · 다른 사업체, 프리셋 목록 · 칸과 함께 만들기 · 다른 유형 칸 400) + 개수 범위 고침, client 새 7 (방식 4 · 빈 결과 문구 · 옵션 기본값 · 12개), admin 새 11 (연결 폼 3 · 프리셋 2 · 사용 위치 5 · 기본 저장값) + 기존 목업에 `/usage`. 전체 backend · admin 943 · client 933 (Node 25 · 22). 실제 화면(이 브랜치 백엔드 8010 + 홈페이지 3030 + 관리자 빌드본, 개발 DB `other-tenant` 테마형): 프리셋으로 '연혁' 만들기 → 글 3개(비밀글 1) → 홈에 게시판 연결 섹션 · 연혁 · 오래된 순 → 홈페이지 2015 · 2020 만(비밀글 빠짐), 휴대폰 폭 가로 넘침 0, 사용 위치 · 지우기 안내 — 확인 뒤 게시판 · 글 · 섹션 모두 지움
- **범위 밖:** 코드형 템플릿 연결 섹션, 사용자 칸 매핑, 글 통합 목록의 "콘텐츠형만 보기" 필터(CM-01 — 콘텐츠형 표시를 저장하지 않음), 관리자 폼 안 미리보기(기존 [미리보기] 사용)

### T-244: 페이지 미리보기 · 목록 바로 가기 (PM-06 · PM-01, Phase 22 점검) ✅ (Claude, 2026-11-25)

- **배경:** Phase 22 점검(`docs/03-analysis/page-content.analysis.md`) — 직접 만든 페이지 섹션의 [미리보기]가 코드형은 404, 테마형은 홈을 보여 줬고, 숨김 페이지는 볼 방법이 없어 '숨김으로 준비 → 공개' 흐름(기획서 결정 #5)이 막혀 있었다
- **코드:** backend `app/services/page.py`(`public_pages(preview_key)` · `preview_key`) · `app/services/section_draft.py`(`create_page_preview`, 미리보기 토큰에 `page_key`) · `app/api/v1/endpoints/pages.py`(`POST /pages/{id}/preview`) · `public.py`(미리보기 응답에 그 페이지), client `app/[tenant_slug]/preview/page.tsx` · `lib/publicSite.types.ts`(`withPreviewPage`) · `lib/themeSections.ts`(`themePageSections`) · `app/[tenant_slug]/[page_key]/page.tsx`, admin `components/pages/PageViewButtons.tsx` · `pages/PagesPage.tsx` · `PageDetailPage.tsx` · `hooks/usePages.ts`(`usePreviewPage`) · `lib/previewUrl.ts`(`buildSitePageUrl`)
- [x] 페이지 미리보기 `POST /pages/{id}/preview` — 섹션 미리보기와 같은 10분 토큰. 미리보기 응답에만 그 숨김 직접 페이지를 함께 보내고(다른 숨김 페이지 · 실제 홈페이지는 그대로), 홈페이지 미리보기는 그 페이지를 공개처럼 그린다(숨긴 기본 페이지 포함). 섹션 [미리보기]도 같은 방식
- [x] 미리보기 화면 — 코드형은 직접 만든 페이지 주소도 그림, 테마형은 직접 페이지 제목 · 그 페이지 섹션(T-240 화면과 같은 고르기 함수)
- [x] 페이지 목록 · 편집 화면에 [미리보기] · [화면에서 편집](공개 페이지만 홈페이지 새 탭), 목록에 수정일. 보기 전용은 미리보기 없음(섹션 미리보기와 같이 서버가 막음)
- **테스트:** backend 4 (숨김 페이지는 그 미리보기에만 · 섹션 미리보기도 · 휴지통/다른 사업체 404 · 로그인), client 4 (코드형 숨김 직접 · 숨긴 기본 페이지 · 테마형 직접 페이지/404 · 홈), admin 2 + 목록 문구. 전체 admin 945 · client 937 (Node 25 · 22). 실제 화면(이 브랜치 8010 + 3030 + 관리자 빌드본, 개발 DB `test-tenant` 코드형 · `other-tenant` 테마형에 스위치 잠깐 켬): 숨김 페이지 만들기 → 섹션 추가 → 목록 [미리보기] 새 탭에 그 페이지, 홈페이지 주소는 404 — 확인 뒤 페이지 · 섹션 · 스위치 지우고 캐시 비움
- **남은 점검 항목 (후속, 우선순위 결정 필요):** ~~페이지 공유 이미지(OG) 입력 칸~~(T-245), ~~시작 방식 '템플릿 추천 구성'~~(T-247), ~~미리보기 기기 폭 전환~~(T-246), ~~페이지별 AI 검색 문구~~(T-248), ~~글 통합 목록 '콘텐츠형만 보기'~~(T-249)

### T-245: 페이지 공유 이미지 입력 칸 (PM-02 SEO, Phase 22 점검 3-2) ✅ (Claude, 2026-11-25)

- **배경:** 서버(`pages.og_image_url`) · 홈페이지(`seoMeta` 의 og:image)는 이미 값을 쓰는데 관리자 화면에 칸이 없었다
- **코드:** admin `components/pages/PageSettingsForm.tsx`(검색 노출 카드에 '공유 이미지' — 사이트 SEO 와 같은 `ImageUploadField`, 비우면 `null` 로 지워 사이트 공유 이미지 사용) · `hooks/usePages.ts`(`PageInput.og_image_url`), backend `app/workers/image.py`(안 쓰는 사진 정리가 페이지 공유 이미지를 지우지 않게 — 휴지통 페이지 포함)
- [x] 페이지 설정 > 검색 노출에 공유 이미지 올리기 · 주소로 넣기 · 지우기 (저장은 [변경사항 저장])
- [x] 30일 지난 안 쓰는 사진 정리에서 페이지 공유 이미지 제외
- [x] 홈 페이지 설정의 검색 노출 칸 정리 — 홈(`/`)은 처음부터 사이트 SEO 설정만 쓰고(사이트맵도 홈 제외) 페이지 SEO 값은 어디에도 안 쓰여서, 칸 대신 'SEO 설정' 바로 가기 안내
- **테스트:** backend 정리 테스트에 페이지 공유 이미지(휴지통 페이지) 추가 — 고치기 전 실패 확인, admin 1 (넣어 저장 · 지우면 null) + 홈 안내. 전체 admin 946 (Node 25 · 22). 실제 화면(이 브랜치 관리자 빌드본 + 개발 백엔드 · 홈페이지, 개발 DB `test-tenant` 에 스위치 잠깐): 홈은 SEO 칸 없이 안내, 회사 소개(`about`)에 1200×630 사진 올림 → 저장 → 새로 고침해도 그대로 → 홈페이지 `/test-tenant/about` 의 og:image 가 그 사진, 휴대폰 폭 가로 넘침 0 — 확인 뒤 값 · 올린 사진 · 스위치 되돌리고 캐시 비움

### T-246: 미리보기 기기 폭 전환 (PM-03, Phase 22 점검 3-3) ✅ (Claude, 2026-11-25)

- **배경:** 기획서 PM-03 "관리자 미리보기에 기기 폭 전환" — 지금은 새 탭 미리보기만 있어 휴대폰 화면을 보려면 창을 줄여야 했다
- **코드:** client `lib/previewDevice.ts`(`previewDevice` · `previewDeviceHref`) · `components/preview/PreviewDevices.tsx`(`PreviewDeviceSwitch` · `PreviewDeviceFrame`) · `app/[tenant_slug]/preview/page.tsx`
- [x] 모든 미리보기(템플릿 · 저장 전 · 페이지)의 PC 화면 아래에 PC · 태블릿 · 휴대폰 버튼 — 넓은 화면에서만(휴대폰으로 연 사람 · 틀 안에는 없음)
- [x] 태블릿(768px) · 휴대폰(390px)은 `?device=` 로 그 폭의 틀(iframe) 안에 같은 미리보기 주소(device 없이)를 띄움 — 틀 안이 실제 그 폭이라 메뉴 · 줄바꿈이 휴대폰처럼 보이고, 틀 안에서 다른 페이지로 옮겨도 미리보기가 이어진다. 주소는 물음표 뒤만 바꿔 연결 도메인에서도 그대로
- **테스트:** client 3 (PC 버튼 · 주소, 휴대폰 틀 · 태블릿 주소 · 바깥에서는 내용 안 읽음, 모르는 값은 PC) + 기존 미리보기 4 풀기 수정. 전체 client 940 (Node 25 · 22). 실제 화면(이 브랜치 홈페이지 3030 + 개발 백엔드, `test-tenant` 코드형 회사 소개 미리보기): PC 버튼 → 휴대폰 틀 안 폭 390 · 가로 넘침 0 · 틀 안 버튼 없음 → 태블릿 768 → PC 로 돌아옴, 휴대폰 폭 창에서는 버튼 없음. 개발 DB 는 건드리지 않음


### T-247: 페이지 추가 '추천 구성' (PM-02, Phase 22 점검 3-1) ✅ (Claude, 2026-11-25)

- **배경:** 기획서 PM-02 시작 방식 "빈 페이지 / 기존 페이지 복제 / 템플릿 추천 구성" 중 추천 구성만 없었다
- **코드:** backend `app/services/section_manage.py`(`page_recipes` · `add_recipe_sections` · `THEME_RECIPES`, 코드형 종류 고르기를 `_code_kind` · `_code_sample_pages` 로 나눔) · `app/services/page.py`(`recipe_options`, `create_page` 의 `recipe`) · `app/schemas/page.py`(`PageCreate.recipe` · `PageRecipe`) · `app/api/v1/endpoints/pages.py`(`GET /pages/recipes`), admin `components/pages/AddPageModal.tsx` · `hooks/usePages.ts`(`usePageRecipes`)
- [x] `GET /pages/recipes` — 지금 템플릿 기준 [{key, label, sections}]. 코드형은 템플릿 샘플의 서브 페이지 구성(넣을 수 있는 섹션 2개 이상 — 게시판 페이지 빠짐) 그대로 · 샘플 값, 테마형은 소개 페이지(소개 · 갤러리 · 문의하기, 갤러리는 스위치 켜졌을 때만) · 서비스 안내(소개 · 서비스 · 문의하기) · 오시는 길(소개 · 지도 · 문의하기) · 시작 문구. 직접 페이지는 위에 페이지 이름이 나와 메인 배너는 넣지 않음
- [x] `POST /pages` 에 `recipe` — 페이지와 섹션을 한 번에 저장, 페이지 섹션 한도까지만. 없는 구성은 400 (`field: recipe`), 페이지도 만들지 않음
- [x] 페이지 추가 창 시작 방식에 '추천 구성' — 구성 고르기 · 들어갈 섹션 목록 미리 보기, 지금 템플릿에 구성이 없으면 고를 수 없음
- **테스트:** backend 4 (테마형 구성 · 갤러리 스위치 · 만들기 순서 · 샘플 표시, 코드형 샘플 구성 · 값, 없는 구성 400 · 섹션 한도, 스위치 꺼짐 403 · 로그인), admin 2. 전체 backend 2345 · admin 948 (Node 25 · 22). 실제 화면(이 브랜치 백엔드 8010 + 홈페이지 3030 + 관리자 빌드본, 개발 DB 에 스위치 잠깐): `test-tenant` 코드형 '회사소개' 구성 → 섹션 6개 · 미리보기에 그 페이지, `other-tenant` 테마형 '서비스 안내' → 섹션 3개 · 미리보기 — 확인 뒤 페이지 · 섹션 · 스위치 지우고 캐시 비움

### T-248: 페이지별 AI 검색 제목 · 설명 초안 (PM-02 AI, Phase 22 점검 3-6) ✅ (Claude, 2026-11-26)

- **배경:** 기획서 PM-02 "페이지명 · 업종으로 SEO 제목 · 설명 초안 — `/ai/assist/seo` 를 페이지 단위로 확장" 이 없고 사이트 SEO AI 만 있었다
- **코드:** backend `app/services/ai_assist.py`(`page_seo` — `build_page_seo_context`, 섹션 제목 읽기를 `_section_titles` 로 나눔) · `app/services/ai_prompts.py`(`page_seo` 형식) · `app/schemas/ai_assist.py`(`AssistRequest.page_id` · `PageSeoAssistResult`), admin `components/pages/PageSettingsForm.tsx` · `components/ai/AiFillAssist.tsx`(`input` · `note`) · `lib/aiAssist.ts` · `lib/aiAssistPreview.ts`
- [x] `POST /ai/assist/page_seo` (`page_id`, 말투) — 사업체 정보 + 그 페이지 이름 · 그 페이지의 보이는 섹션 제목 · 지금 페이지 검색 문구로 검색 제목(60자) · 설명(160자). 다른 페이지 섹션 · 연락처는 보내지 않음. `AI_SITE_ASSIST` 스위치 · 문구 추천 한도 · 1시간 캐시 · `ai_usage_log`(`assist_page_seo`) 는 사이트 SEO AI 와 같다
- [x] 페이지 없음 400(`page_id`) · 휴지통/다른 사업체 페이지 404 · 홈 400(사이트 SEO 설정 안내)
- [x] 페이지 설정 > 검색 노출 제목 옆 [✨ 페이지 내용으로 채우기] → 서랍에서 고른 칸만 폼에 채움, 지금 값이 있는 칸은 처음에 안 고름, 저장은 [변경사항 저장]. 홈 · 보기 전용 · 스위치 꺼짐은 버튼 없음
- **테스트:** backend 5 (결과 자르기 · 빈 답, 페이지 없음/없는 페이지/홈, 다른 사업체 404, 그 페이지 섹션만 · 지금 문구 · 말투 · 한도), admin 1 + 홈 버튼 없음. 전체 admin 949 (Node 22)
- **실제 답 확인 (2026-11-27, T-251 Gemini `gemini-3.5-flash-lite`):** 회사소개 페이지에 "회사소개 - 테스트 사업체" · 그 페이지 섹션 내용으로 설명 — 정상. 오픈 전 OpenAI 키로 한 번 더

### T-249: 게시글 관리 '콘텐츠형 게시판만' 필터 (CM-01, Phase 22 점검 3-5) ✅ (Claude, 2026-11-26)

- **배경:** 기획서 CM-01 "글 통합 목록에 콘텐츠형 게시판만 보기" — 콘텐츠형 표시를 저장하지 않아 T-243 범위 밖이었다
- **결정 (2026-11-26 사용자):** DB 변경 허락 — 게시판에 `is_content` 칸
- **DB:** 마이그레이션 `0063_board_is_content` — `boards.is_content BOOLEAN NOT NULL DEFAULT false` (기존 게시판은 꺼짐, 표 구조만 더함 · RLS 그대로)
- **코드:** backend `app/models/board.py` · `app/schemas/board.py`(`BoardCreate` · `BoardUpdate` · `BoardResponse.is_content`) · `app/services/board.py`(만들기 · 고치기 · 복제 · 응답, `list_all_posts(content_only)`) · `app/api/v1/endpoints/boards.py`(`GET /posts?content=`), admin `pages/PostsOverviewPage.tsx` · `pages/BoardSettingsPage.tsx` · `pages/BoardNewPage.tsx` · `lib/boardSetup.ts` · `hooks/useBoards.ts`, types `board.ts`
- [x] 콘텐츠형 프리셋으로 만들면 `is_content` 켜짐, 게시판 설정 > 기본 정보에 '콘텐츠형 게시판' 켜기 · 끄기(한 번에 저장), 복제본도 그대로
- [x] 게시글 관리 '게시판 종류: 모든 게시판 / 콘텐츠형 게시판만' — 게시판 고르기도 콘텐츠형만, 콘텐츠형이 아닌 게시판을 골라 둔 채 켜면 게시판 · 카테고리 조건을 푼다
- **테스트:** backend 2 (만들기 · 고치기 · 감사 로그 · 다른 값만 고칠 때 그대로 · 복제 · 목록, 필터 — 상태 · 게시판 함께 · 다른 사업체 안 섞임), admin 4 (필터 · 게시판 고르기, 설정 저장 값 · 오류 칸 구역, 기본 정보 켜기, 프리셋 만들기) + 저장 값 확인 4곳에 `is_content`. 전체 backend 2352 · admin 952 (Node 22). 테스트 DB 마이그레이션 올리기 · 내리기 · 다시 올리기 확인. 실제 화면(이 브랜치 백엔드 8010 + 관리자 빌드본, 개발 DB 0063 적용 · `test-tenant`): 게시판 설정에서 켜고 저장 → 새로 고침해도 켜짐, 게시글 관리 '콘텐츠형 게시판만' → 그 게시판 글만(공지 글 빠짐) · 게시판 고르기도 그 게시판만, 휴대폰 폭 가로 넘침 0 — 확인 뒤 QA 글 2개 · 감사 로그 · 표시 · 수정 시각 되돌리고 캐시 비움
- **보완:** 게시판 감사 로그(`BOARD_UPDATED`)에 `is_content` 를 남김 — 빠져 있으면 바꿔도 '변경 없음'으로 기록됨
- **머지 뒤 할 일:** 개발 · 운영 DB `alembic upgrade head` (개발 DB 는 확인 때 0063 적용함)

## Phase 23: 콘텐츠 관리 — 독립 (`docs/CMS_Content_Management_Plan_v1.0.md` — 2026-11-27 결정)

> 결정: 와이어프레임 CM-01 ~ CM-09 의 처음 의도대로 **게시판과 다른 콘텐츠 관리**(유형 · 칸 · 항목 · 카테고리 · 태그 · 공통 블록). 이미 만든 콘텐츠형 게시판 · 게시판 연결 섹션 · 게시글 관리 필터는 그대로. 스위치 `CONTENT_MANAGE`(기본 꺼짐), 유형 수 FREE 0 · BASIC 0 · STANDARD 10 · PREMIUM 무제한, 항목은 초안 · 공개 2단계.
> 순서: T-253 → T-254 → T-255 → T-256 → T-257 → T-258 → T-259 → T-260 → T-261(남은 차이). 머지 전 확인: T-253 · T-260(DB) · T-255(메뉴).
> **완료 보고서 (2026-11-28):** `docs/04-report/content-management.report.md` — 수용 기준 11개 중 10 완전 · 1 부분(스위치 끈 뒤 관리자 안내), 남은 차이: 미리보기 초안 콘텐츠 · 관리자 안내 · 실제 AI 답 확인. 운영 배포 때 0064 · 0065 마이그레이션.
> **시작 안내:** 기획서 0 · 2장을 먼저 읽는다. 각 태스크는 PR 하나. 칸 종류 · 값 검사는 게시판 칸(`schemas/board.py` `FieldType`, `services/board_field.py` · `field_convert.py`)을 함께 쓰고 복사하지 않는다. 승인 · 예약 발행 · 다국어 · 별도 AI 센터 · 성과 분석은 만들지 않는다.

### T-253: 콘텐츠 서버 ① — 표 · 유형 · 칸 API · 스위치 · 한도 ✅ (Claude, 2026-11-27) — ⚠️ 머지 전 확인 (DB)

- **코드 시작점:** `app/models/page.py` · `services/page.py`(한도 · 스위치 모양), `models/board.py` `BoardField`, `alembic/versions/0062_pages.py`(스위치 줄 · RLS), `services/tenant_purge.py`(PURGE 목록), `scripts/seed.py`
- [x] 마이그레이션 0064: `content_types` · `content_type_fields` · `content_items` · `content_categories` · `content_tags` · `content_item_tags` (RLS, 소프트 삭제, 사업체 지우면 함께, PURGE 목록) + `features` 에 `CONTENT_MANAGE`(꺼짐)
- [x] `/contents/types` 목록 · 만들기(시작용 5개 · 빈 유형) · 고치기 · 지우기(항목 있으면 막음) · 칸 저장 · 순서, `type_key` 검사 409, `CONTENT_TYPE_LIMITS` 422, 감사 로그
- **코드:** `alembic/versions/0064_contents.py`, `app/models/content.py`, `app/schemas/content.py`, `app/services/content_type.py` · `content_presets.py`, `app/api/v1/endpoints/contents.py`, `services/board_field.py`(칸 검사 `build_options` · `clean_default` · `is_empty` 를 공개 이름으로 — 함께 쓰기), `services/tenant_purge.py`, `scripts/seed.py`
- [x] 칸은 목록 전체를 `PUT /contents/types/{id}/fields` 로 한 번에 저장 — 순서는 목록 순서, 빠진 칸은 휴지통(키는 다시 못 씀), 있던 칸 키 고정, 값이 있는 칸의 종류 바꾸기 · 고른 값이 있는 선택지 빼기 409(휴지통 항목 포함), 기본 칸 이름(`title` · `summary` 등) 400, 20칸까지, 별점(`RATING`)은 게시판 전용이라 뺌
- [x] 유형 지우기는 휴지통 밖 항목이 있으면 409, 복구 `POST /contents/types/{id}/restore`(한도 422), 감사 로그 `CONTENT_TYPE_CREATED` · `UPDATED`(칸 저장 포함, 칸 목록 이전 · 이후) · `DELETED` · `RESTORED`
- [x] 시작용 유형: 서비스 소개(가격 안내 · 링크) · 자주 묻는 질문 · 연혁(연도 필수 1900~2100 · 월 1~12) · 팀 · 의료진(직책 필수 · 전문 분야) · 고객사 · 파트너(링크)
- **테스트:** backend 30 (로그인 · 스위치 꺼짐 목록만 · FREE 422 · 보기 전용 · 다른 사업체 404, 시작용 칸 · 감사 로그 · 빈 유형 이름/키 · 키 형식 7 · 중복/휴지통 409 · 없는 시작용 · 한도(휴지통 빼고 · 복구), 고치기 · 지우기 막힘/휴지통/복구 · 순서, 칸 저장 · 순서 · 빼기 · 키 다시 안 씀 · 잘못된 칸 5 · 예약/중복 키 · 키 고정 · 없는 칸 · 값 있을 때 종류/선택지 409 · 20칸). 테스트 DB 0064 올리기 · 내리기 · 다시 올리기
- **머지 뒤 할 일:** 개발 · 운영 DB `alembic upgrade head`

### T-254: 콘텐츠 서버 ② — 항목 · 카테고리 · 태그 ✅ (Claude, 2026-11-27)

- [x] `/contents/items` 목록(검색 · 유형 · 상태 · 카테고리 · 태그 · 휴지통 · 상태별 수) · 만들기 · 고치기(칸 값 검사 400 `field: data.{칸}`) · 초안/공개(`published_at`) · 복제(초안) · 여러 개 · 순서 · 휴지통 · 복구
- [x] 카테고리 2단계(지울 때 옮기기) · 태그(같은 이름 막기 · 합치기). 사용 위치는 섹션이 생기는 T-258 에서
- **코드:** `app/services/content_item.py` · `content_taxonomy.py`, `app/schemas/content.py`(항목 · 카테고리 · 태그), `app/api/v1/endpoints/contents.py`, `app/services/content_type.py`(`get_type`), `app/workers/image.py`(안 쓰는 사진 정리에서 콘텐츠 대표 사진 · 본문 · 칸 값 제외, 휴지통 포함)
- [x] 초안은 필수 칸이 비어도 저장, 공개 · 공개 상태에서 고칠 때 필수 칸 검사(400 `field: data.{칸}`), 처음 공개 시각은 초안으로 되돌려도 그대로. 빈 칸 값은 저장 안 함, 새 항목엔 칸 기본값. 본문은 게시글과 같은 Tiptap 검사(`PostBody`), 대표 사진은 사진 칸 검사
- [x] 목록: 상태별 수(유형을 고르면 그 유형 기준) · 검색(제목 · 요약) · 카테고리(맨 위를 고르면 하위 포함) · 태그 · 휴지통. 여러 개 공개는 필수 칸이 빈 항목을 `skipped` 로 돌려줌, 유형이 휴지통인 항목은 복구 409
- [x] 태그는 항목 저장 때 이름으로 — 없으면 만들고 같은 이름(띄어쓰기 · 대소문자 무시)은 하나로. 태그 지우기는 휴지통 + 연결 끊기, 합치기는 연결을 옮기고 중복 연결은 정리
- **테스트:** backend 27 (로그인 · 스위치 403 · 다른 사업체 404/400/빈 목록, 초안/공개 · 필수 칸 · 공개 시각 유지 · 칸 값 오류 3 · 빈 값 · 본문/사진 주소 검사 · 없는 유형, 목록 수 · 필터 · 검색(%_ 글자) · 쪽, 휴지통 · 유형 휴지통일 때 복구 409, 복제(초안 · 100자 · 태그), 여러 개(필수 빈 항목 건너뜀 · 휴지통 · 복구), 순서, 카테고리 2단계 · 같은 이름 409 · 다른 유형 카테고리 400 · 하위 포함 필터 · 트리 저장(3단계 400) · 지우며 옮기기, 태그 같은 이름 하나로 · 만들기/이름/지우기 · 합치기 · 이름 규칙 3) + 사진 정리 1

### T-255: 관리자 ① — '콘텐츠 관리' 메뉴 · 유형 · 칸 (CM-03) ✅ (Claude, 2026-11-27) — ⚠️ 머지 전 확인 (메뉴)

- [x] 사이드바 '페이지 관리' 아래 '콘텐츠 관리'(`CONTENT_MANAGE` 꺼지면 없음) — 하위 메뉴는 이번엔 '콘텐츠 유형'만, 목록 · 작성은 T-256 · 카테고리 · 태그는 T-257 에서 더함. `/admin/contents` 는 목록 화면이 생길 때까지 유형으로
- [x] 유형 목록(칸 수 · 콘텐츠 수(공개) · 수정일 · 끌어서 순서) · 한도 `1 / 10` · 막힌 이유 · 휴지통 탭(복구) · 스위치 꺼짐 안내 · 콘텐츠가 남은 유형은 지우기 대신 안내
- [x] 유형 추가 창: 시작용 5개(더해지는 칸 이름) · 빈 유형(이름 · 키), 시작용 키를 이미 쓰면(휴지통 포함) 키를 직접 받음, 서버 오류는 그 칸에
- [x] 유형 편집 `/admin/contents/types/{id}`: 기본 정보(바뀐 값만) + 칸 편집기(이름 · 종류(별점 제외) · 필수 · 키(새 칸만, 비우면 자동) · 안내 문구 · 선택지 · 최솟값/최댓값 · 위/아래 · 빼기) → 목록 전체를 한 번에 저장, 서버가 알려 준 `fields.{n}` 줄에 오류
- **코드:** admin `hooks/useContentTypes.ts`, `pages/ContentTypesPage.tsx` · `ContentTypeDetailPage.tsx`, `components/contents/AddContentTypeModal.tsx` · `ContentFieldsEditor.tsx`, `components/layout/navigation.ts` · `lib/navItems.ts`(`CONTENT_MANAGE`) · `router.tsx`, `lib/errorMessages.ts`(`pickErrorField`)
- **테스트:** admin 12 (목록 · 한도 · 스위치 꺼짐 · 요금제 막힘 · 시작용 만들기 후 이동 · 키 겹침/서버 오류 칸 · 빈 유형 검사 · 남은 콘텐츠 안내 · 보기 전용, 칸 추가 · 선택지 검사 · 순서 · 보내는 값, 서버 오류 줄, 키 고정, 기본 정보 바뀐 값만). 전체 admin 964 (Node 25 · 22)

### T-256: 관리자 ② — 콘텐츠 목록 · 작성 · 수정 (CM-01 · 02) ✅ (Claude, 2026-11-28)

- [x] 목록 `/admin/contents`: 상태 탭(전체 · 공개 · 초안 · 휴지통, 수) · 검색(멈추면) · 유형(주소 `?type=`) · 카테고리(유형을 고르면) · 태그 · 쪽, 항목마다 [공개]/[초안으로] · 복제 · 휴지통 · 복구, 여러 개 고르기(공개 · 초안 · 휴지통 · 되살리기 — 필수 칸이 빈 항목 · 유형이 휴지통인 항목은 알림), 유형을 고르고 다른 조건이 없을 때 끌어서 순서(한 번에 100개까지). 사용 위치 칸은 섹션 연결(T-258) 뒤
- [x] 작성 · 수정 `/admin/contents/new?type=` · `/admin/contents/{id}`: 유형 고르기(없이 들어오면) · 제목 · 요약 · 대표 사진 · 카테고리 · 태그(Enter · 쉼표, 있는 태그 추천) · 유형 칸(게시글 칸 입력 · 검사를 함께 씀) · 본문(Tiptap). 초안은 [초안 저장] · [공개], 공개 중이면 [저장] · [초안으로 돌리기]. 공개는 필수 칸을 화면이 먼저 검사, 서버 칸 오류(`data.{칸}`)는 그 칸에. 이 브라우저에 2초 뒤 보관 → 다시 열면 [불러오기] · [버리기], 저장하지 않고 나가면 확인(`LeaveGuard`)
- [x] 메뉴 '콘텐츠 관리' 하위에 '콘텐츠 목록' · '콘텐츠 작성' 더함
- **코드:** admin `hooks/useContentItems.ts`, `pages/ContentItemsPage.tsx` · `ContentItemEditPage.tsx`, `components/contents/TagInput.tsx`, `lib/contentDraft.ts`, `components/layout/navigation.ts` · `router.tsx`
- **고친 점:** 새 콘텐츠를 저장한 뒤 그 주소로 옮길 때 '저장 안 한 변경' 확인이 먼저 막아 화면이 그대로였다 — 확인이 풀린 뒤 옮긴다
- **테스트:** admin 10 (목록 수 · 줄 내용, 상태 · 검색 · 유형 조건 · 카테고리 고르기, 여러 개 공개 · 건너뛴 알림, 복제 · 휴지통, 유형 없음 안내, 보기 전용, 유형 고르기 → 작성, 공개 필수 칸 검사 · 초안 보내는 값 · 저장 뒤 이동, 공개 중 버튼 · 서버 칸 오류, 보관본 불러오기). 전체 admin 974 (Node 25 · 22), 빌드

### T-257: 관리자 ③ — 카테고리 · 태그 (CM-05) ✅ (Claude, 2026-11-28)

- [x] `/admin/contents/taxonomy` 카테고리: 유형 고르기(`?type=`) · 2단계 트리 · 위/아래(맨 위는 하위와 함께) · 바로 위 카테고리 아래로 내리기(하위가 있으면 못 내림) · 맨 위로 올리기 · 이름 바꾸기 · 새 카테고리(맨 위 / 고른 카테고리 아래) · 지우기(하위 포함, 콘텐츠 옮길 곳 고르기 — 자기 · 자기 하위는 빼고). 끌기 대신 버튼 — 두 단계를 키보드로도 정확히 옮기려고
- [x] 태그: 목록(쓰는 콘텐츠 수) · 새 태그 · 이름 바꾸기 · 지우기(콘텐츠는 그대로) · 두 개 이상 골라 합치기(남길 태그 고르기)
- [x] 메뉴 '콘텐츠 관리' 하위에 '카테고리 · 태그'
- **코드:** admin `pages/ContentTaxonomyPage.tsx`, `hooks/useContentItems.ts`(카테고리 · 태그 쓰기 훅), `components/layout/navigation.ts` · `router.tsx`
- **테스트:** admin 7 (맨 위 옮기기 · 하위 함께, 하위로 내리기/막힘 · 맨 위로, 새 카테고리 위치 · 같은 이름 안내, 지우며 옮기기 · 자기 하위 빼기, 태그 합치기 · 남길 태그, 이름 바꾸기, 보기 전용). 전체 admin 981 (Node 25 · 22), 빌드

### T-258: 홈페이지 — '콘텐츠 연결' 섹션 · 공개 API · 사용 위치 ✅ (Claude, 2026-11-28)

- [x] 테마형 섹션 `CONTENT_LIST` '콘텐츠 연결' — 섹션 추가 목록에는 `CONTENT_MANAGE` 가 켜진 사업체만. 칸: 유형 · 카테고리(그 유형 것만, 카테고리만 바꿔도 저장된 유형으로 검사) · 태그 · 정렬(정해 둔 순서 · 최근 공개 · 제목) · 개수 3~24 · 카드/목록/FAQ/연혁/로고 줄 · 빈 결과 문구 (`services/content_section.py`, 섹션 저장 · 미리보기 저장 모두 검사)
- [x] 공개 API `GET /api/public/site/{slug}/content-types/{type_id}/items?limit=&sort=&category=&tag=&body=` — 공개 항목만, 맨 위 카테고리는 하위 포함, 칸은 게시판 공개 칸과 같은 모양(고르기 칸은 이름). 스위치 꺼짐 · 없는 유형 · 없는 사업체 404 → 홈페이지는 섹션을 그리지 않음
- [x] 사용 위치 `GET /contents/types/{id}/usage` · `/contents/items/{id}/usage`(섹션의 카테고리 · 태그 조건에 맞을 때) — 유형 지우기는 섹션이 쓰면 409(지운 섹션은 빼고), 화면은 유형 지우기 창 · 콘텐츠 휴지통 확인 창 · 콘텐츠 편집 화면 아래 '홈페이지에서 보이는 곳'(누르면 그 섹션 편집)
- [x] 콘텐츠 · 카테고리 · 태그를 바꾸면 사이트 캐시 비움(`site_cache.purge_site`)
- [x] 관리자 섹션 폼 `ContentListForm`(지운 유형 안내 · 유형을 바꾸면 카테고리 비움), 섹션 목록 아이콘 · 이름. 홈페이지 `components/sections/ContentList.tsx` — 카드(링크 칸이 있으면 새 창) · 목록 · FAQ(본문, 없으면 요약) · 연혁(연도.월) · 로고 줄
- **기획서와 다르게 한 것:** 공개 API 주소는 유형 키 대신 id — 섹션이 id 를 저장하므로 키를 바꿔도 이어진다. 콘텐츠 목록의 '사용 위치' 칸 대신 휴지통 확인 창 · 편집 화면에서 보여 줌(목록마다 섹션 조건을 계산하지 않으려고). **미리보기에서 초안 콘텐츠 보이기는 하지 않음** — 미리보기도 공개 콘텐츠만(점검 때 남은 차이로)
- **코드:** backend `services/content_section.py` · `section_manage.py` · `theme_content.py` · `section.py` · `section_draft.py` · `content_item.py` · `content_taxonomy.py` · `content_type.py`(사용 중이면 지우기 막음) · `board.py`(`open_public_tenant`) · `board_field.py`(`public_value`) · `api/v1/endpoints/contents.py` · `main.py`, admin `components/content/forms/ContentListForm.tsx` · `SectionListItem.tsx` · `components/contents/UsageList.tsx` · `pages/ContentTypesPage.tsx` · `ContentItemsPage.tsx` · `ContentItemEditPage.tsx`, client `components/sections/ContentList.tsx` · `lib/publicContents.ts` · `lib/themeSections.ts` · `SectionRenderer.tsx`, types `content.ts`
- **테스트:** backend 15 (추가 목록 스위치, 저장 · 잘못된 값 7 · 카테고리는 저장된 유형 기준, 공개 항목만 · 칸 모양 · 하위 카테고리 · 태그 · 본문 · 정렬/개수, 404 3가지, 캐시 비움, 유형/항목 사용 위치 · 조건, 사용 중 유형 지우기 409 · 지운 섹션 제외), admin 4 (폼 저장 값 · 유형 바꾸면 카테고리 비움 · 지운 유형 안내) + 휴지통 확인 창, client 9 (조건 · 기본값 · 카드 · FAQ · 연혁 · 로고 · 빈 문구 · null). 전체 admin 985 · client 949 (Node 25 · 22)

### T-259: AI — 문장 다듬기 · 태그 추천 ✅ (Claude, 2026-11-28)

- [x] `POST /ai/assist/content_polish` · `content_tags` — `AI_SITE_ASSIST` 와 `CONTENT_MANAGE` 둘 다 켜져야(아니면 403), 문구 추천 한도 · 1시간 캐시 · `ai_usage_log`(`assist_content_polish` · `assist_content_tags`)는 다른 AI 보조와 같다. 보내는 값: 유형 id(필수) · 제목(필수) · 요약 · 본문 글자(화면이 Tiptap 에서 뽑음, 3000자) · 지금 태그. 다듬기는 말투를 받고 요약 · 본문 중 하나는 있어야(400 `summary`)
- [x] 다듬기 결과: 요약 300자 + 본문(문단 · 목록, 글 초안과 같은 칸). 태그 결과: 8개까지, 있는 태그는 그 표기로 `existing: true` · 먼저, 지금 붙인 태그 · 겹치는 이름(띄어쓰기 · 대소문자 무시) · `#` 은 서버가 뺌
- [x] 콘텐츠 작성 화면 위 [✨ 문장 다듬기] · [✨ 태그 추천] → 서랍에서 고른 것만 채움(요약 · 본문 따로, 본문은 편집기를 그 내용으로), 저장은 [초안 저장] · [공개]. 스위치 꺼짐 · 보기 전용은 버튼 없음, 제목 · 내용이 없으면 누를 수 없음
- **코드:** backend `schemas/ai_assist.py`(`ContentPolishResult` · `ContentTagsResult`) · `services/ai_assist.py`(`build_content_context` · `_polish_result` · `_tags_result`) · `services/ai_prompts.py`, admin `components/ai/ContentAiAssist.tsx` · `lib/aiAssist.ts` · `lib/aiAssistPreview.ts` · `lib/richBody.ts`(`bodyToText`) · `pages/ContentItemEditPage.tsx`
- **테스트:** backend 6 (다듬기 자르기 · 빈 답, 태그 있는 것 먼저 · 지금 태그 빼기 · 빈 답, 스위치 403, 입력 검사 4, 다듬기 보내는 값 · 말투 · 한도, 태그에 있는 태그 · 지금 태그 보냄), admin 5 (본문 글자 뽑기, 버튼 숨김 · 막힘, 다듬기 보내는 값 · 고른 것만, 태그 미리 고름 · 고른 것만). 전체 admin 990 (Node 25 · 22)
- **남은 확인:** 실제 모델 답은 OpenAI(또는 개발용 Gemini) 키로 한 번 확인

### T-260: 공통 블록 (CM-04) ✅ (Claude, 2026-11-28) — ⚠️ 머지 전 확인 (DB)

- [x] 마이그레이션 0065: `content_blocks`(이름 · 섹션 종류 · 칸 값 목록, RLS · 소프트 삭제, PURGE 목록 — sections 다음) + `sections.block_id`(블록을 지우면 SET NULL)
- [x] 참조형은 값을 복사해 두고 같게 맞춘다 — 이어진 섹션을 관리자 저장(`PATCH /sections/{id}`) · 인라인 편집(`/edit/batch-save`)으로 고치면 블록 · 다른 이어진 섹션이 같은 값으로(`content_block.sync_from_section`). 홈페이지 · 미리보기 · 인라인 편집 코드는 바꾸지 않음
- [x] API `/contents/blocks` — 목록(쓰는 섹션) · 만들기(섹션 값으로, 그 섹션은 참조형으로 이어짐 · 이미 이어졌으면 409) · 이름 · 지우기(쓰는 섹션이 있으면 409) · `POST /contents/blocks/{id}/sections`(page_key · mode reference/copy — 한도 422 · 그릴 수 없는 종류 400 · 없는 페이지 404, 섹션 추가와 같은 규칙) · `POST /contents/blocks/unlink`
- [x] 관리자: 섹션 편집 화면 위 '공통 블록 … 다른 N곳에서도 쓰고 있어요' · [연결 끊고 이 섹션만 고치기] / [공통 블록으로 저장](이름), 섹션 추가 창 '공통 블록에서'(그 페이지가 그릴 수 있는 종류만 · 함께 쓰기/복사해서 쓰기), `/admin/contents/blocks` 목록(쓰는 곳 링크 · 이름 · 쓰는 블록은 지우기 대신 안내), 메뉴 '공통 블록'
- **코드:** backend `alembic/versions/0065_content_blocks.py` · `models/content.py`(`ContentBlock`) · `models/section.py`(`block_id`) · `schemas/section.py` · `schemas/content.py` · `services/content_block.py` · `api/v1/endpoints/contents.py` · `sections.py` · `edit.py` · `services/tenant_purge.py`, admin `hooks/useContentBlocks.ts` · `components/contents/SectionBlockBar.tsx` · `components/content/AddSectionModal.tsx` · `pages/ContentBlocksPage.tsx` · `pages/SectionEditorPage.tsx` · `navigation.ts` · `router.tsx`
- **테스트:** backend 7 (스위치 · 만들기 · 이어짐 · 다시 만들기 409, 참조형은 관리자 저장 · 인라인 편집 모두 따라가고 복사형은 그대로 · 블록 값, 연결 끊기 뒤 따로 · 두 번 끊기 409, 쓰는 블록 지우기 409, 이름 · 그릴 수 없는 종류 400 · 없는 블록 404 · FREE 422, 다른 사업체 404) + 해지 파기 표 목록, admin 6 (이어진 안내 · 끊기, 블록으로 저장, 스위치 꺼짐, 추가 창 종류 거르기 · 복사형, 목록 쓰는 곳 · 지우기 막힘/지우기). 테스트 DB 0065 올리기 · 내리기 · 다시 올리기. 전체 admin 996 (Node 25 · 22)
- **머지 뒤 할 일:** 개발 · 운영 DB `alembic upgrade head`

### T-261: 남은 차이 — 미리보기 초안 콘텐츠 · 스위치 꺼짐 관리자 안내 ✅ (Claude, 2026-11-28)

- [x] 섹션 [미리보기] · 페이지 미리보기(`?draft=` 토큰)에서 '콘텐츠 연결' 섹션이 초안도 함께 — 공개 API `?draft=` 가 그 사업체 토큰일 때만(다른 사업체 · 지난 토큰은 공개만), 항목 `is_draft` · 화면 '초안' 표시, 초안이 섞인 응답은 캐시 안 함. 최근 공개순에서 초안은 만든 시각으로 (점검 3-1)
- [x] 공개 API 404 코드 구분: 사업체 없음 `NOT_FOUND` · 스위치 꺼짐 `CONTENT_FEATURE_OFF` · 유형 없음(지움 포함) `CONTENT_TYPE_MISSING` → 홈페이지는 고칠 수 있는 관리자에게만 '관리자에게만 보이는 안내'(보기 전용 · 다른 사업체 계정 · 방문자는 그대로 안 보임) (점검 3-2, 기획서 7장 8번)
- **코드:** backend `services/content_section.py`(`public_items` 이유 · `include_drafts`) · `services/section_draft.py`(`draft_tenant_id`) · `api/v1/endpoints/contents.py` · `schemas/content.py`, client `lib/publicContents.ts` · `components/sections/ContentList.tsx` · `ContentListNotice.tsx` · `SectionRenderer.tsx` · `app/[tenant_slug]/preview/page.tsx`, types `content.ts`
- **테스트:** backend 2 (404 코드 4가지 · 미리보기 토큰 — 초안 포함 · 최근순 · 다른 사업체/없는/긴 토큰), client 6 (방문자 안내 없음 · 관리자 이유 2 · 보기 전용/다른 사업체 · 토큰 보내기 · 초안 표시 · 미리보기 아니면 토큰 없음). 전체 client 955 (Node 25), ContentList Node 22
- 남은 것: ~~실제 AI 답 확인(점검 3-3)~~ — 2026-11-28 개발 Gemini 키로 확인(다듬기 · 태그 정상) · 코드형 템플릿 콘텐츠 연결(3-4) → T-262 ~ T-264

### 코드형 템플릿 연결 섹션 (점검 3-4 — 2026-11-28 사용자 결정: 기본 페이지까지)

> **결정:** 코드형 템플릿(dyna)의 **기본 페이지 · 직접 만든 페이지 모두**에 '게시판 연결'(`BOARD_LATEST`) · '콘텐츠 연결'(`CONTENT_LIST`)을 더할 수 있다. 기본 페이지의 정해진 구성은 그대로(더하기 · 지우기 불가) — 연결 섹션만 더하고 지운다. 요금제 한도 · FREE · BASIC 고정은 그대로.
> **순서:** T-262(서버 · 관리자) → T-263(dyna 콘텐츠 연결) → T-264(dyna 게시판 연결). DB 변경 없음.
> **시작 안내:** 데이터 · API · 관리자 폼은 테마형 것을 그대로 쓴다(`services/content_section.py` · `board_latest.py`, admin `ContentListForm` · `BoardLatestForm`). 화면은 dyna 규칙대로 BEM + SCSS(`apps/client/templates/dyna/styles/`) — 테마형 Tailwind 컴포넌트를 그대로 넣지 않는다. 기본 페이지 그리기는 `templates/shared/resolveSections.ts`(매니페스트 자리) — 연결 섹션은 관리자 순서(display_order)대로 자리 사이에 끼운다.

### T-262: 코드형 연결 섹션 ① — 서버 · 관리자 (더하기 · 지우기) ✅ (Claude, 2026-11-28)

- [x] `GET /sections/limits`: 코드형 기본 페이지 — 더할 수 있는 종류는 연결 섹션만(콘텐츠 연결은 `CONTENT_MANAGE` 켜졌을 때), `deletable_types`(연결 섹션만), 요금제 고정 · 한도는 그대로. 코드형 직접 페이지 — 샘플 종류 + 연결 섹션
- [x] 섹션 추가: 연결 섹션은 테마형 시작 문구(코드형 샘플 값 없음), 기본 페이지 템플릿 섹션 400. 삭제: 기본 페이지 템플릿 섹션 422 '템플릿 기본 섹션은 지울 수 없습니다'
- [x] 관리자: 섹션 목록 삭제 버튼은 `deletable_types` 종류에만
- **코드:** backend `services/section_manage.py`(`LINKED_SECTION_TYPES` · `get_limits` · `add_section` · `delete_section`) · `schemas/section.py`, admin `hooks/useSections.ts` · `components/content/SectionList.tsx` · `PageSections.tsx`
- **테스트:** backend 5 (기본 페이지 종류 · 스위치, BASIC 고정, 테마형 deletable 없음, 템플릿 섹션 추가 400, 연결 섹션 추가 · 맨 뒤 · 기본 섹션 삭제 422 · 연결 섹션 삭제) + 직접 페이지 종류 · 기본 페이지 추가 갱신, admin 1
- 템플릿을 테마형 → 코드형으로 바꿔도(콘텐츠 유지) 쓰던 연결 섹션은 그대로 남아 코드형에서도 보인다(T-263 · T-264 뒤)

### T-263: 코드형 연결 섹션 ② — dyna '콘텐츠 연결' ✅ (Claude, 2026-11-28)

- [x] `resolveSections` 기본 페이지에 연결 섹션(`LINKED_SECTION_TYPES`)을 관리자 순서(display_order)대로 끼우기 — 자기보다 순서가 큰 첫 자리 앞, 없으면 맨 뒤. 샘플만 있는 자리는 앞 자리 순서를 따름. 매니페스트 `sections` 에 `CONTENT_LIST`(게시판 연결은 T-264), 공통 타입 `SectionType` 에 `CONTENT_LIST`
- [x] dyna `components/sub/ContentList.tsx` + `styles/sub/_content-list.scss` — 카드 = 게시판 갤러리형(`board-gallery`), 목록 = 웹진형(`board-webzine`), FAQ = FAQ형(`board-faq`) 스타일 그대로, 연혁 · 로고 줄 · 요약 · 초안 표시만 새 BEM. 제목(`section_title`) 인라인 편집, 미리보기 토큰(`draftToken`: 미리보기 → `CodeTemplateRenderer` → 템플릿) · 관리자 안내(T-261)
- **테스트:** client 9 (dyna 7 — 유형 없음 · 카드 클래스 · 조건 · FAQ · 연혁 · 로고 · 목록 · 빈 문구 · 초안 토큰 · 관리자 안내/실패, 자리 끼우기 2). 전체 client 964

### T-264: 코드형 연결 섹션 ③ — dyna '게시판 연결' ✅ (Claude, 2026-11-28)

- [x] dyna `components/sub/BoardConnect.tsx` — 목록 = 공지 목록(`board-list`, 날짜 · '전체 보기'), 카드 = 갤러리형, FAQ = FAQ형, 연혁 = 콘텐츠 연결과 같은 `content-list` 연혁. 글 · 전체 보기 링크는 그 게시판 페이지(`b/{slug}`)로 — 미리보기 · 고객 도메인 주소를 템플릿이 맞춤. 회원 전용 · 없는 게시판은 그리지 않음
- [x] 매니페스트 `sections` 에 `BOARD_LATEST`, `_content-list.scss` 에 '전체 보기'
- **테스트:** client 5 (게시판 없음 · 회원 전용, 목록 링크 · 날짜 · 전체 보기 · 조건, 카드 · FAQ 본문, 연혁 연도 · 공개일, 빈 문구 · 요청 실패). 전체 client 969, Node 22 관련 71
- [x] **수정 (2026-11-29, 화면 확인 중 발견):** 코드형은 공지 게시판이 공개 게시판 목록(`boards`)에 없고 `notice_board` 로 따로 온다 — 관리자 폼은 공지를 고를 수 있어, 공지를 고르면 섹션이 사라졌다. `noticeBoard` 도 함께 찾고 링크는 템플릿 공지 페이지(`notice`)로. client 테스트 +1
- **화면 확인 (2026-11-29):** 개발 DB test-tenant(dyna)에 콘텐츠 관리 켜고 회사소개 · 연혁 · 사업영역 페이지에 카드 · 게시판 목록 · 연혁 · FAQ · 로고 줄을 넣어 PC · 휴대폰 화면, 미리보기 초안 표시를 확인

---

## Phase 24: 페이지 관리 · 콘텐츠 관리 — 원본 v3.0 전체 (`docs/CMS_Page_Content_Plan_v2.0.md` — 2026-11-29 사용자 결정)

> **결정:** 사용자 원본 `docs/source/CMS_Page_Content_Management_Plan_v3.0.md` 를 **줄이지 않고** 그대로 만든다 ("축소하지 말고 그대로 진행해"). Phase 22 · 23 은 원본을 승인 없이 줄인 결과라 이 Phase 가 원본과의 차이를 모두 채운다. 결정 G-1 ~ G-8 은 계획서 G장 — 코드형에도 디자인 속성 전부(G-2), 페이지 주소 여러 단계(G-6).
> **순서:** T-265(V3-01) → … → T-292(V3-28). ⚠ 표시는 머지 전 사용자 확인 (DB · 주소 · 권한 · 개인정보).
> **시작 안내:** 각 태스크는 PR 하나. 먼저 계획서 A-2(원본 대비 현황) · E(데이터 · API · 컴포넌트) · F(위험)를 읽는다. **원본 화면 · 기능을 빼거나 미루려면 반드시 먼저 사용자에게 묻는다** — 계획서에 '후속'으로 적고 넘어가지 않는다. 공개 화면은 발행본만(E-1), 편집은 초안 표만. 기존 홈페이지 겉모습이 바뀌지 않게 옮기기(버전 1 = 발행본)부터 시험한다.

### T-265: V3-01 데이터 ① 페이지 버전 · 발행 표, 기존 섹션 → 버전 1 = 발행본 ✅ (Claude, 2026-11-29) — ⚠ DB 머지 전 확인

- [x] 마이그레이션 0066: `page_versions`(페이지별 섹션 · 칸 스냅샷 layout, 번호 페이지마다 1부터, source migration · auto · publish · rollback) · `page_publications`(발행 · 발행 취소 기록, 페이지마다 최근 행이 공개 상태, 예약용 `publish_at`) — RLS, 사업체 파기 목록
- [x] 기존 사업체: 페이지마다 지금 섹션을 버전 1 = 발행본으로 (홈페이지 겉모습 그대로)
- [x] `services/page_version.py` — 스냅샷 · 버전 만들기 · 발행 · 지금 공개본(`published_layouts`). 발행 버튼(V3-11) 전까지는 섹션이 바뀔 때(사이트 캐시 비우기) 바뀐 페이지만 자동으로 새 버전 = 발행본(`auto`), 실패해도 저장은 막지 않음
- [x] **공개 API 를 발행본으로 바꾸는 것은 V3-11(발행 버튼)과 함께** — 발행 버튼 없이 바꾸면 쓰기 경로 하나라도 놓칠 때 홈페이지가 옛 화면에 머문다. 그때까지 '발행본 = 지금 공개 화면'을 테스트로 지킨다
- **테스트:** backend 9 (마이그레이션 스냅샷 = 서비스 스냅샷, 바뀐 페이지만 새 버전 · 같은 내용 헛버전 없음 · 섹션 모두 지우면 빈 버전, 발행 취소 페이지 빠짐, 한 트랜잭션 두 번 발행 순서, 캐시 비우기가 버전 기록 · 기록 실패해도 캐시 비우기 성공, 발행본 = 공개 API 섹션, 다른 사업체 RLS). 테스트 DB 0066 올리기 · 내리기 · 다시 올리기
- **머지 뒤 할 일:** 개발 · 운영 DB `alembic upgrade head`

### T-266: V3-02 데이터 ② 섹션 style · data_source · schema_version · 위젯 계층, 콘텐츠 버전 · 참조 표 ✅ (Claude, 2026-11-29) — ⚠ DB 머지 전 확인

- [x] 마이그레이션 0067 — `sections` 에 `style`(디자인, 기기별 JSON) · `data_source`(입력 방식 · 연결 · 매핑) · `schema_version` · `parent_section_id`(위젯 계층), `page_versions.layout` 에 같은 키 기본값(헛버전 방지)
- [x] `content_versions`(항목마다 1부터, 내용 스냅샷 title · summary · body · data · 사진 · 카테고리 · 태그) + `content_items.current_version_id` · `published_version_id`. 기존 항목은 버전 1, 공개 항목은 버전 1 = 공개본
- [x] `content_references`(섹션 · 블록 → 콘텐츠 유형 · 항목 · 게시판, `mapping` 은 V3-18) — 기존 콘텐츠 연결 · 게시판 연결 섹션을 옮김. 사이트 캐시 비울 때 사업체 단위로 맞춤(빠진 참조는 휴지통), 실패해도 저장은 막지 않음
- [x] `services/content_version.py`(만들기 · 고치기 · 복제 · 여러 개 공개/초안 때 내용이 바뀌면 새 버전, 공개면 공개본 = 지금 버전) · `services/content_reference.py`(맞추기 · 대상의 사용처). 공개 API 섹션에 위젯 칸(`style` · `data_source` · `schema_version` · `parent_section_id`)
- **테스트:** backend 8 (바뀔 때만 새 버전 · 태그 포함, 공개본 포인터 · 여러 개 공개, 복제 버전 1, 0067 스냅샷 = 서비스 스냅샷, 참조 맞추기 · 유형 바꾸면 예전 참조 휴지통 · 섹션 지우면 빠짐, 블록 참조 · 잘못된 값 무시, 공개 섹션 위젯 칸, 다른 사업체 RLS) + 페이지 버전 테스트를 0066 → 0067 모양으로. 테스트 DB 0067 올리기 · 내리기 · 다시 올리기
- **머지 뒤 할 일:** 개발 · 운영 DB `alembic upgrade head`

### T-267: V3-03 PM-01 트리 · 여러 단계 주소(G-6) · 복제 · 휴지통 · 복구 · 수정자 · 상태 ✅ (Claude, 2026-11-29) — ⚠ 주소 머지 전 확인

- [x] 마이그레이션 0068: page_key 쓰는 칸 50 → 200자(pages · sections · page_redirects), `pages.updated_by`
- [x] **여러 단계 주소**: 직접 만든 페이지 주소 = 상위 주소 + '/' + slug (예: `about/team`), slug 중복은 같은 상위 안에서만, 전체 200자. 예약 주소는 맨 위 단계에서만. 상위를 홈으로 고르면 맨 위. 템플릿 기본 페이지 주소 · 상위는 고정
- [x] **트리**: 단계 제한 없음, 자기 · 자기 하위는 상위가 될 수 없음(400). 상위 · slug 를 바꾸면 하위까지 주소를 옮기고(섹션 · 메뉴 · 버전 · 발행 기록 포함) 지난 주소마다 이동 기록
- [x] **휴지통**: 하위 페이지 · 섹션도 함께, 복구 때 같이 지운 하위도 함께. 상위가 휴지통이면 하위만 복구 409, 함께 복구되는 수까지 한도 검사
- [x] 목록에 `slug` · `depth` · 수정자(`updated_by_email`) · 발행 상태(`publish_status` — 발행됨 · 발행 뒤 바뀜 · 발행 취소, V3-01 버전 비교). 주소 확인 `check-key?parent_key=&exclude=`. 복제는 같은 상위 아래 형제로
- [x] 메뉴: 페이지 메뉴 id 에 '/' 없이(`p-event_faq`, 긴 경로는 해시) — 여러 단계 주소 페이지도 메뉴에 넣고 저장
- [x] 홈페이지: 테마형 라우트 `[...page_path]`, 코드형 라우트가 전체 경로로 직접 페이지 찾기(게시판 글 상세와 구분), 미들웨어 깊이 제한 풀고 여러 단계 이전 주소 301
- [x] 관리자: 페이지 목록 트리 순서 · 깊이 들여쓰기 · 발행 상태 · 수정자 · '발행 뒤 바뀜' 필터, 같은 상위 안에서만 끌어서 순서, 하위와 함께 휴지통 경고. 추가 · 설정 폼 — 상위 페이지(여러 단계, 들여쓴 선택지) 아래 주소 미리보기 · 확인, 하위 주소도 바뀐다는 안내. 관리자 페이지 링크는 주소를 한 칸으로(`/admin/pages/event%2Ffaq`)
- **테스트:** backend 페이지 4 새로 + 트리 규칙으로 바꾼 5(여러 단계 · 순환 · 하위와 함께 옮기기 · 휴지통 · 메뉴 id), client 4 (여러 단계 직접 페이지 코드형 · 테마형, 여러 단계 301, 깊은 주소 분기) + 깊이 제한 테스트 2 를 새 규칙으로, admin 5 (트리 · 들여쓰기 · 배지 · 수정자 · 인코딩 링크, 필터, 하위 함께 휴지통 경고, 상위 아래 주소 확인, 설정 slug · 하위 안내). 전체 admin 1002 · client 975. 테스트 DB 0068 올리기 · 내리기 · 다시 올리기
- **머지 뒤 할 일:** 개발 · 운영 DB `alembic upgrade head`

### T-268: V3-04 PM-02 기본 · SEO · 고급 탭, canonical, 언어 칸(V3-20 뒤 켜짐) ✅ (Claude, 2026-12-01) — ⚠ DB 칸 추가 머지 전 확인

- [x] 마이그레이션 0069: `pages.canonical_url`(500자, 비면 사이트 대표 주소 + 경로)
- [x] API: 만들기 · 고치기 · 복제가 `canonical_url` 을 받는다(공백 없는 http(s) 주소, "" = 지우기, 아니면 400). 복제는 원본 설정을 복사한 뒤 보낸 칸(SEO · 고급 · 메뉴 · 공개)만 덮어쓴다. 공개 API 페이지에 `canonical_url`
- [x] 홈페이지: 페이지 대표 주소가 있으면 그 주소를 canonical 로(테마형 · 코드형 페이지 화면, 글 상세 · 게시판 화면은 그대로)
- [x] 관리자 페이지 설정: **기본**(이름 · 주소 · 상위 · 공개 · 메뉴 · 언어) / **SEO**(제목 · 설명 · 공유 이미지 · AI 채우기) / **고급**(대표 주소 · 검색 결과 제외) 탭, 오류 있는 탭에 표시 · 서버 오류는 그 탭을 열어 칸에. 홈은 SEO · 고급 모두 사이트 SEO 설정 안내
- [x] 관리자 새 페이지 추가: 같은 세 탭 — 메뉴 표시(기본 켬) · 바로 공개(기본 끔) · SEO · 대표 주소 · 검색 제외를 만들 때 함께. 빈 칸은 보내지 않아 새 페이지는 사이트 값, 복제는 원본 값
- [x] 언어 칸: 한국어 하나로 잠가 두고 "다국어 기능이 열리면 고를 수 있어요" — 같은 언어 안 주소 중복 검사와 함께 V3-20(T-284)에서 켠다
- **테스트:** backend 7 (대표 주소 만들기 · 지우기, 잘못된 형식 4, 복제 복사 · 덮어쓰기, 공개 API), client 1 (페이지 대표 주소 우선), admin 3 새로 (설정 탭 · 형식 검사 · 바뀐 칸만, 서버 오류 → 고급 탭, 추가 창 탭 값 함께 보내기) + 탭으로 옮긴 칸에 맞춰 기존 6 수정. 전체 admin 1005 · client 976
- **머지 뒤 할 일:** 개발 · 운영 DB `alembic upgrade head`

### T-269: V3-05 PM-03 ① 편집기 틀 — 3단 화면 · 툴바 · 트리 · 캔버스 iframe · 선택 동기화 ✅ (Claude, 2026-12-01)

- [x] API `GET /api/v1/pages/{id}/draft` — 페이지 + 그 섹션(숨김 포함, 화면 순서) · 위젯 칸 · `style` · `data_source` · `schema_version` · `parent_section_id` 한 번에. 미리보기처럼 스위치와 상관없이 기본 페이지도, 휴지통 · 다른 사업체 404
- [x] 관리자 `/admin/pages/:pageKey/design` 전체 화면(`PageDesignPage`, 관리자 틀 위 덮개라 기능 스위치 · 구독 확인 그대로) — 페이지 편집 화면 [디자인 편집]으로 들어간다
- [x] 상단 툴바(`DesignToolbar`): [뒤로] 페이지 이름 · 주소, [PC][태블릿][휴대폰](캔버스 폭 768 · 390 = 미리보기 기기 폭), [되돌리기][다시 실행](잠김 — V3-07), [미리보기](지금 기기 폭으로 새 탭), [발행](잠김 — V3-11, 그 전엔 저장 = 공개)
- [x] 좌측 트리(`LayerTree`): 페이지 → 섹션 → 위젯(섹션 설정 칸, 휴대폰 설정 · 게시판 내부 칸 제외, 이름은 `fieldLabel`) · 하위 섹션(`parent_section_id`, 순환이어도 사라지지 않게). 숨긴 섹션 눈 아이콘 · 취소선, 고른 섹션만 펼침
- [x] 중앙 캔버스(`CanvasFrame`): 페이지 미리보기 토큰으로 홈페이지 `/{slug}/preview?draft=…&design=1` 을 iframe 으로 — 배너 · 기기 버튼 없이 `DesignBridge`. 저장하면 새 토큰으로 다시 그림, 토큰이 지나면(`expired`) 새로(5초 간격 제한), 실패 시 다시 시도
- [x] **선택 동기화(postMessage `cms-design`)**: 캔버스 마우스 올림 점선 · 누르면 선택 실선, 위젯(`data-field` + `data-section-id`) → 섹션(테마형 `data-section-wrapper` · 코드형 `data-section-id` 요소 전체 상자) → 섹션 밖은 페이지. 목록 안 칸(`slides.0.title`)은 목록 위젯(`slides`)으로. 트리에서 고르면 캔버스 테두리 · 스크롤(캔버스에서 누른 선택은 되돌려 보내지 않음). 양쪽 모두 origin + 창 확인, 캔버스 안 링크 · 폼 · 가운데 클릭은 막음
- [x] 우측 속성(`InspectorPanel`): [콘텐츠] = 기존 섹션 폼(저장 → 초안 다시 읽고 캔버스 다시 그림, 선택한 요소 표시 · 그 칸으로 이동, 숨긴 섹션 안내, 보기 전용 잠금) · 페이지 선택이면 요약 + 페이지 설정 링크. [디자인] = V3-08, [데이터 연결] = V3-18 안내
- [x] 홈페이지 `next.config` — `design=1` 미리보기 응답에 `Content-Security-Policy: frame-ancestors 'self' <관리자 주소>` (운영 nginx 의 `X-Frame-Options: SAMEORIGIN` 대신 브라우저가 이것을 따름 — 관리자가 다른 서브도메인이라)
- **계획서와 다른 점:** 캔버스 주소를 `/{slug}/__design/{page}` 대신 기존 미리보기 `/{slug}/preview?…&design=1` 로 — Next 는 `_` 로 시작하는 폴더를 주소로 쓰지 않고, 미리보기 토큰 · 숨김 페이지 · 테마형/코드형 그리기를 그대로 쓰려고. 기능은 같다
- **테스트:** backend 4 (초안 — 이 페이지 섹션만 · 순서 · 숨김 · style · 계층, 스위치 꺼도 홈, 휴지통 · 다른 사업체 404, 로그인), client 12 (도우미 5 — 위젯 · 섹션 찾기 · 목록 칸 · 상자 · 메시지 · frame-ancestors, 캔버스 5 — ready · 선택 보내기 · 링크 · 폼 막기 · origin · expired · iframe 밖, 미리보기 화면 2), admin 13 (트리 · 순환, 선택 맞추기 · 목록 칸, 주소 · 메시지, 3단 · 잠긴 버튼, 기기 폭, 트리 → 캔버스, 캔버스 → 트리 · 되돌려 보내지 않음, 다른 origin 무시, 시간 지남, 저장 → 다시 그림, 숨김 · 탭 안내, 없는 페이지, 들어가기). 전체 admin 1018 · client 988, Node 22 관련 58
- **화면 확인 (2026-12-01):** 개발 DB test-tenant(dyna) 홈 — 캔버스 슬라이드 제목 클릭 → 트리 '슬라이드' · 패널 폼, 트리 '브랜드 소개' → 캔버스 테두리, 휴대폰 폭
- **발견 (기존 문제, 이번 범위 밖):** 코드형 섹션 종류가 테마형과 같은 이름(INTRO 등)이면 섹션 폼이 테마형 폼(소개 텍스트)으로 열려 코드형 칸(제목 · 갤러리 …)을 못 고친다 — 기존 섹션 편집 화면도 같다(`getFormForType`)

### T-270: V3-06 PM-03 ② 캔버스 직접 편집 · 이미지 · 링크 · 추가 · 삭제 · 복제 · 끌기 · 숨김 · 계층 이동 ✅ (Claude, 2026-12-01)

- [x] **캔버스 직접 편집**: 관리자가 준비된 캔버스에 `mode`(고칠 수 있음 · 보기 전용) 를 알리고, 고칠 수 있으면 두 번 눌러 — 글자 칸은 그 자리에서(`contentEditable`, Enter · 바깥 누름 = 저장, Esc = 취소, 여러 줄 칸 Shift+Enter, 서식 글은 HTML), 사진 칸은 [사진 바꾸기] 창(업로드 · 주소), 버튼 · 링크 안 글자는 [링크 고치기] 창(글자 + 주소, `https:// · / · # · tel: · mailto:` 만). 캔버스는 값만 보내고 저장은 관리자가 홈페이지 인라인 편집과 같은 `POST /edit/batch-save` 로(길이 · 서식 · 목록 검사, 공통 블록 동기화, 캐시 비우기). 목록 안 칸(`slides.0.title`)은 목록 전체에서 그 자리만 바꿔 저장, 같은 목록 두 자리(버튼 글자 + 주소)는 한 번에. 저장 실패 · 어긋난 경로 · 서버 거절(`failed_count`)이면 오류 안내 후 캔버스를 다시 그린다. 다시 그린 뒤엔 고른 곳으로 스크롤
- [x] 홈페이지 `EditableButton` 보기 화면에도 `data-editable="button"` · `data-field` · `data-url-field` · `data-section-id` (글자 칸처럼) — 캔버스가 버튼과 주소 칸을 찾는다
- [x] **트리 편집**: 섹션마다 눈 아이콘(숨기기 · 보이기), [⋯] · 우클릭 메뉴 — 위 · 아래로 이동, 안으로 들이기(위 섹션의 하위로) · 밖으로 내기(상위 다음으로), 복제, 삭제(확인 창). 같은 상위 안에서 끌어 순서 바꾸기(dnd-kit). 하위 섹션은 늘 보이고 위젯은 고른 섹션만 펼친다. 아래 [섹션 추가](이 페이지에 넣는 기존 추가 창). 할 수 없는 동작은 잠금(요금제 고정 · 한도 · 코드형 고정 섹션 · 순서 바꾸기 스위치 `DRAG_SECTION_ORDER`), 보기 전용은 편집 버튼 없음
- [x] API `POST /api/v1/sections/{id}/duplicate` — 원본(과 그 하위 섹션들) 바로 아래에 같은 칸 · style · data_source · 숨김 · 상위로, 이름 뒤 ' (복사)', 공통 블록 연결은 끊은 복사본. 추가와 같은 규칙(한도 422 · 넣을 수 없는 종류 400 · 다른 사업체 404)
- [x] API `PUT /api/v1/pages/{id}/structure` — 트리를 위에서 읽은 순서(상위 바로 뒤에 하위) = `display_order`, `parent_section_id` 함께. 이 페이지 섹션 전부 · 한 번씩 · 상위도 이 페이지 · 순환 없음(아니면 400), 순서 바꾸기 스위치 필요, 수정자 기록 · 캐시 비우기. 관리자는 먼저 트리를 바꾸고 실패하면 되돌린다
- [x] 섹션 삭제 때 하위 섹션은 지운 섹션의 상위로 올린다(함께 사라지지 않게)
- **계층 표시:** 홈페이지는 아직 섹션 계층을 따로 그리지 않는다 — 저장 순서가 트리 순서(상위 바로 뒤에 하위)라 화면 순서가 트리와 같다. 상위를 숨겨도 하위는 자기 숨김 값대로
- **테스트:** backend 5 (복제 — 아래 · 하위 다음 · 칸 · 디자인 · 연결 · 숨김, 한도 422 · 다른 사업체 · 없음 404 · 로그인, 구조 저장 순서 · 상위, 순환 · 빠짐 · 다른 페이지 · 중복 · 다른 페이지 상위 400 · 다른 사업체 404, 삭제 때 하위 올리기), client 7 (두 번 누른 곳 종류, 고친 값, 보기 전용 잠금, Enter 저장 · 안 바뀌면 안 보냄, Esc 되돌리기 · blur 저장 · rich, 사진 · 링크 부탁, 메시지 덧붙임 값 검사), admin 14 (목록 경로 읽기 · 쓰기, 같은 목록 묶기, 링크 주소 칸 · 주소 검사, 트리 순서 · 계층 함수, mode · 보기 전용, 글자 저장, 어긋난 경로 · 서버 거절 → 다시 그림, 링크 창, 사진 창, 눈 아이콘, 메뉴 복제 · 들이기 · 내기, 우클릭 · Esc · 한도 · 삭제 확인, 섹션 추가) + T-269 테스트를 새 트리 버튼 이름에 맞춤. 전체 admin 1032 · client 995, Node 22 관련 53, backend 관련 216
- **화면 확인 (2026-12-01):** 개발 DB test-tenant 홈 — 슬라이드 제목을 캔버스에서 고쳐 저장(되돌리고 샘플 표시 복원), 브랜드 소개 들이기 · 내기(원래 순서로), 특징 카드 링크 창(이름 · 링크 주소)

### T-271: V3-07 PM-03 ③ 자동저장 · 상태 줄 · 되돌리기/다시 실행 · 이탈 경고 · 키보드 ✅ (Claude, 2026-12-01)

- [x] **변경 기록**(`lib/designOps.ts`, `stores/designSessionStore.ts`): 편집기 변경 = 이전 · 이후 상태 — 칸 값(캔버스 글자 · 사진 · 링크 창 · 속성 폼 저장, 목록은 목록 전체가 한 칸), 순서 · 계층(트리 끌기 · 메뉴 · Alt+↑↓), 숨김. 최근 100단계, 바뀐 것 없는 변경은 안 쌓음, 새 변경이면 다시 실행 목록을 비움
- [x] **되돌리기 · 다시 실행**: 툴바 버튼(이름 · 단축키 안내) · Ctrl/⌘+Z · Ctrl/⌘+Shift+Z · Ctrl+Y — 트리 · 패널에 바로 반영하고 자동저장으로 서버에. 섹션 추가 · 복제 · 삭제는 서버가 섹션을 만들고 지워 되돌릴 수 없다 — 기다리던 변경을 먼저 저장한 뒤 하고, 끝나면 기록을 비운다(삭제 · 추가를 취소하면 그대로)
- [x] **자동저장**(`hooks/useDesignSession.ts`): 마지막 변경 1초 뒤 한 번에(순서 · 계층 → 숨김 → 칸, 같은 칸은 마지막 값만) — `PUT /pages/{id}/structure`, `PATCH /sections/{id}` (`is_active`), `POST /edit/batch-save`(50칸씩). 실패하면 상태 줄 오류 + 2 · 4 · 8초 자동 재시도, 그다음은 [다시 시도], 실패 동안 변경은 남고 캔버스는 저장된 값으로. 저장 뒤 캔버스는 다시 그림(캔버스에서 바로 고친 글자만이면 그대로). 속성 폼 저장 전에도 기다리던 변경을 먼저 저장(폼이 덮어쓰지 않게), 서버 값이 바뀌면 열린 폼을 새 값으로 다시 연다
- [x] **상태 줄**(`SaveStatusBar`): ● 저장됨 / 저장 기다리는 중(N) / 저장 중 / 저장 실패 — 이유 + [다시 시도], 초안 버전(`GET /pages/{id}/draft` 의 `version` = 마지막 페이지 버전), [변경 내역 N](이번 편집 기록 · 시각)
- [x] **이탈 경고**(`LeaveGuard`): 저장 안 된 변경이 있으면 창 닫기 · 새로고침은 브라우저 확인(beforeunload), 편집기 안 이동([뒤로] 등)은 [머무르기] · [저장하지 않고 나가기] · [저장하고 나가기]
- [x] **키보드**(`useDesignKeyboard`): 위 단축키 + Alt+↑↓ 고른 섹션 위 · 아래로, Delete · Backspace 고른 섹션 지우기(확인 창), Esc 페이지 선택. 입력칸 · 서식 편집 · 열린 창 안에서는 쓰지 않음. 캔버스 안에서 누른 키도 홈페이지가 `key` 메시지로 보내 같게(글자를 고치는 중이면 그 글자 편집이 먼저). 보기 전용은 바꾸는 단축키 · 되돌리기 없음. 트리 · 캔버스 · 패널은 Tab 으로 이동(각 버튼 · iframe 이 순서대로)
- **테스트:** backend 1 (저장 뒤 초안 버전) + 초안 응답에 version, client 2 (단축키 규칙, 캔버스 키 보내기 · 글자 편집 중 제외), admin 14 (초안 반영 앞뒤 · 서식 형식, 저장 대기 합치기 · 헛변경, 단축키 규칙, 상태 줄 · 초안 버전 · 내역, 1초 안 되돌리기 → 원래 값 하나만 · 다시 실행, 실패 → 다시 시도, 단축키 · 캔버스 키 · 입력칸 무시, Alt+↓ · Delete 확인 · Esc, 보기 전용, [뒤로] 경고 머무르기 · 저장하고 나가기, beforeunload, 폼 저장 기록 · 복제 뒤 비움, 폼이 서버 값 따라감) + T-270 테스트를 자동저장(1초 뒤)에 맞춤. 전체 admin 1045 · client 997, Node 22 관련 58
- **화면 확인 (2026-12-01):** 개발 DB test-tenant 홈 — 캔버스 글자 고침 → '저장 기다리는 중 (1)' → '저장됨' · 초안 버전, [되돌리기] → 원래 값 저장(샘플 표시 복원). 이때 열린 폼이 예전 값을 보이던 문제를 찾아 고침

### T-272: V3-08 PM-04 ① 디자인 탭 · 기기별 스타일 · 클라이언트 적용 (테마형) ✅ (Claude, 2026-12-01)

- [x] **디자인 값** `sections.style` = `{pc, tablet, mobile}` — PC 기본, 태블릿 · 휴대폰은 바꾼 칸만. 칸: 위 · 아래 여백, 최소 높이, 배경색 · 배경 사진 · 사진 어둡게, 정렬, 글자색, 제목 크기 · 굵기, 줄 간격, 열 수 · 간격(목록), 카드 테두리 · 그림자 · 모서리, 사진 위치 · 비율(사진+글), 버튼 색, 이 기기에서 숨기기. 종류별 칸: 목록 = 서비스 · 갤러리 · 콘텐츠 · 게시판 연결, 카드 = 서비스 · 콘텐츠 · 게시판, 사진 배치 = 소개, 버튼 = 메인 배너 · 문의
- [x] API `PUT /api/v1/sections/{id}/style` (`schemas/section_style.py`) — 모르는 칸 · 범위 밖 · 색(#RRGGBB) · 사진 주소(http(s) · `/`, CSS 를 깨는 글자 없이) 틀리면 400 `VALIDATION_ERROR`, 빈 칸 · 빈 기기는 빼고 저장, 다른 사업체 404, 캐시 비우기. 공개 API · 초안에 그대로
- [x] 홈페이지 `lib/widgetStyle.ts` — 디자인 → 섹션마다 스타일시트(`<style data-section-style>`), 태블릿 `max-width:1023px` · 휴대폰 `767px` 미디어 쿼리로 겹쳐 PC → 태블릿 → 휴대폰. 홈페이지에서도 모양이 맞는 값만 쓴다(섹션 id · 색 · 사진 주소 · 범위). 테마형 섹션에 표시 `data-style-grid` · `data-style-card` · `data-style-media-row` · `data-style-button`, 콘텐츠 · 게시판 카드는 목록 첫 상자
- [x] 관리자 디자인 탭(`StyleControls`, `lib/styleSchema.ts`) — 툴바 기기 = 고치는 기기, 안 바꾼 칸은 위 기기 값을 흐리게 + 'PC 값 사용 중', [↺]로 되돌림, 틀린 값은 안내만(저장 안 함). 바꾸면 캔버스에 바로(`style` 메시지 → 그 섹션 스타일시트 교체) · 1초 뒤 자동저장 · 되돌리기 기록(같은 칸을 1.5초 안에 잇달아 바꾸면 기록 하나). 코드형 템플릿이면 "다음 업데이트에서 적용" 안내(값은 저장 — T-274), 보기 전용은 잠금
- **테스트:** backend 12 (저장 · 초안 · 공개 API, 틀린 값 10가지 400, 다른 사업체 · 로그인 · 없음), client 7 (기기별 미디어 쿼리, 글자 · 목록 · 카드 · 배치 · 버튼, 배경 사진, CSS 를 깨는 값 버림, 실시간 태그 교체 · 메시지, 렌더러 스타일시트), admin 8 (기기 따르기 · 값 바꾸기 · 검사 · 종류별 칸, 바로 보내기 · 1초 저장 · 기록 하나 · 되돌리기, 휴대폰 덮어쓰기 · ↺, 틀린 값 · 종류별 칸, 코드형 안내, 보기 전용). 전체 admin 1053 · client 1004, Node 22 관련 74, backend 관련 146
- **화면 확인 (2026-12-01):** 개발 DB other-tenant(테마형) 홈 갤러리 — PC 위 여백 140 · 배경색 · 열 수 2 캔버스에 바로, 휴대폰은 PC 값 따르다 24 로 덮어씀, 저장 뒤 새로고침에도 유지. 확인 뒤 디자인 값을 비워 되돌림

### T-273: V3-09 PM-04 ② 새 위젯 텍스트 · 카드 그리드 · CTA · FAQ(직접 입력) ✅ (Claude, 2026-12-01)

- [x] 테마형 섹션 종류 `TEXT`(텍스트 — 제목 · 본문) · `CARD_GRID`(카드 그리드 — 제목 + 카드 목록: 제목 · 설명 · 사진 · 링크) · `CTA`(행동 유도 — 문구 · 설명 · 버튼) · `FAQ`(자주 묻는 질문 — 제목 + 질문 · 답변 목록, 직접 입력). 백엔드 `THEME_SECTION_TYPES` · 시작 문구(목록은 예시 항목 하나) · `theme_content.THEME_FIELDS`, 추가 · 복제 · 한도는 기존 규칙 그대로
- [x] 홈페이지 `TextWidget` · `CardGrid` · `CtaWidget` · `FaqWidget` — 제목 · 본문 · 문구는 인라인 편집 글자, 카드 · FAQ 칸에 `cards.0.title` · `faq_items.0.question` 표시(디자인 편집기 캔버스에서 바로 고침), 카드 링크는 안전한 주소만, CTA 버튼은 `EditableButton`. FAQ 는 `<details>` 아코디언(스크립트 없이)
- [x] 디자인 탭: 카드 그리드 = 열 수 · 간격 · 카드 테두리 · 그림자 · 모서리, CTA = 버튼 색, 텍스트 = 글자 · 여백 등 공통 칸, **FAQ 아코디언** = 하나만 열기(같은 `name` 의 details) · 첫 항목 열어 두기(`style.pc.faqSingle` · `faqFirstOpen`, PC 에서만 고침 — 서버 검사 칸 추가)
- [x] 관리자: 새 위젯은 범용 폼 — 본문 · 설명 같은 긴 글은 여러 줄 입력, 빈 카드 · FAQ 목록도 새 항목이 같은 칸으로, 칸 이름(질문 · 답변 · 질문 · 답변 목록), 섹션 목록 아이콘 · 이름
- **기존 테스트 바뀐 점:** 추가할 수 있는 테마형 종류에 새 4개(`test_section_manage`), 공통 블록 '테마형이 못 그리는 종류' 예시를 FAQ → TEAM(`test_content_blocks`)
- **테스트:** backend 2 (추가 목록 · 시작 문구 4종, FAQ 아코디언 디자인 저장 · 공개 API · 틀린 값 400) + 위 2개 수정, client 5 (테마형 그리기, 텍스트, 카드 사진 · 안전 링크 · 칸 표시, CTA 버튼, FAQ details · 하나만 열기 · 첫 항목), admin 5 (범용 폼, 본문 여러 줄 저장, 빈 카드 · FAQ 새 항목 칸, 디자인 칸 종류별 · FAQ PC 만). 전체 admin 1058 · client 1009, Node 22 관련 58, backend 관련 319
- 화면 확인은 개발 DB 에 섹션을 새로 만들어야 해 생략 — 렌더링 테스트로 확인

### T-274: V3-10 PM-04 ③ 코드형(dyna)에 디자인 속성 · 기기별 스타일 전부 (G-2) ✅ (Claude, 2026-12-01)

- [x] dyna 는 섹션을 감싸지 않는 템플릿(감싸면 '탭 바로 다음 섹션' 같은 SCSS 규칙이 깨짐) — 섹션 컴포넌트 맨 바깥 요소에 `data-section-root` 표시. 게시판(BOARD) 섹션은 목록 · 글 · 쓰기마다 바깥 요소가 달라 상자 없는 감싸개(`display: contents`, `data-section-contents`)로 표시하고 `_sub-nav.scss` 의 '탭 다음 섹션' 여백 규칙에 감싸개 경우를 더함
- [x] 디자인 스타일시트는 본문(main) 맨 앞에 섹션마다(`style[data-section-style]`, 섹션 사이에 끼우지 않음). `lib/widgetStyle.ts` 코드형 방식 — 템플릿 SCSS 선택자가 더 구체적이라 선언마다 `!important`, 열 수를 주면 `display:grid`
- [x] 목록 · 카드 · 사진 표시(`data-style-grid` · `data-style-card` · `data-style-media`)를 dyna 목록 9곳 · 카드 11곳 · 사진 9곳에. 사진 위치 · 비율은 테마형 소개 사진 + 코드형 `data-style-media`
- [x] 디자인 편집기 캔버스: 코드형 섹션도 맨 바깥 표시로 선택 · 테두리(게시판은 감싸개 안 요소 상자), 실시간 반영은 본문 맨 앞 태그를 바꿈(`rendererOf`)
- [x] 관리자 디자인 탭: 코드형이면 "다음 업데이트" 안내 대신 모든 섹션에 공통 칸 + 목록 · 카드 · 사진 칸(그 요소가 있을 때만 적용된다고 안내), 버튼 색 · FAQ 아코디언은 테마형 위젯 전용
- [x] **보안 보강:** 배경 사진 주소에서 `;` · `{` · `}` 도 거부(백엔드 · 관리자 · 홈페이지 — 코드형은 선언을 나눠 `!important` 를 붙이므로). T-272 에 있던 역슬래시 거부도 세 곳에서 다시 확인
- **테스트:** client 7 (코드형 루트 · !important · grid, 배경 사진 여러 선언, `; } \` 주소 버림, dyna 모든 페이지 섹션 표시(상담 게시판은 비동기라 제외), 본문 맨 앞 스타일시트, 목록 · 카드 · 사진 표시), admin 2 (코드형 칸 목록 · 주소 검사, 코드형 디자인 탭 안내 · 칸), backend 2 (`;` · 역슬래시 400). 전체 admin 1058 · client 1015, Node 22 관련 80, backend 관련 137
- **화면 확인 (2026-12-01):** 개발 DB test-tenant(dyna) 홈 브랜드 소개 — 위 여백 200 · 배경색 캔버스에 바로, 휴대폰 숨기기, 저장 뒤 새로고침에도 유지. 확인 뒤 디자인 값을 비워 되돌림

### T-275: V3-11 PM-06 ① 발행 · 발행 취소 · 발행 이력 · 인라인 편집 [발행] ✅ (Claude, 2026-12-01)

- [x] **결정 (2026-12-01 사용자):** 인라인 편집은 [저장 후 발행] 기본 + [초안만 저장], 시스템 쓰기(템플릿 바꾸기 · 되돌리기, 새 사업체 기본 섹션, 페이지 만들기 · 복제 · 휴지통 복구)는 그 페이지를 바로 발행
- [x] **공개 화면 = 발행본**: 공개 API(`/site/{slug}` · `/sections`)가 `page_version.published_layouts` 로 그린다(발행 취소 페이지는 섹션 없음). 저장 전 미리보기 · 편집기 캔버스(`/draft/{token}`)는 초안(섹션 표). 사이트 캐시 비우기의 자동 발행(`record_changes_isolated`) 끔
- [x] `page_version.publish_pages`(초안이 마지막 버전과 같으면 새 버전 없이 그 버전, 이미 공개 중이면 기록 안 함) · `publish_isolated`(시스템 쓰기 — 실패해도 저장은 막지 않음) · `unpublish_page`(이전 발행본으로 / 비공개) · `publication_history`
- [x] API `POST /pages/publish` (`page_keys` · 인라인 편집용 `section_ids`, 모르는 페이지 · 빈 요청 400), `POST /pages/{id}/unpublish` (`previous` · `hide`, 할 것 없으면 409), `GET /pages/{id}/publications` (최근 50 — 상태 · 버전 · 누가 · 메모 · 시각). 보기 전용 403, 다른 사업체 404
- [x] 관리자 `PublishControls` — [발행](안 나간 변경 점 표시) · [발행 이력](이전 발행본으로 되돌리기 · 비공개로) — 디자인 편집기 툴바(발행 전에 자동저장 먼저), 페이지 편집 화면, 섹션 편집 화면. 상태 줄에 발행 상태(발행 뒤 바뀜이면 안내) · 마지막 버전. 섹션 저장 안내 "초안에 저장했습니다. [발행]하면 홈페이지에 보여요."
- [x] 홈페이지 인라인 편집 툴바 [저장 후 발행] · [초안만 저장] — 저장 뒤 고친 섹션의 페이지를 `section_ids` 로 발행
- [x] E2E: 관리자 · API 로 섹션을 바꾼 뒤 방문자 화면을 보는 곳마다 발행(`publishSections` · `publishAllPages` 도우미, `saveFields` 는 되돌린 뒤 발행), 인라인 편집 버튼 이름 · 안내 문구
- **테스트:** backend 8 (초안 저장 → 공개 그대로 · '발행 뒤 바뀜' → 발행 · 헛 발행 없음, section_ids 발행, 미리보기는 초안, 모르는 페이지 · 빈 요청 400 · 로그인 · 보기 전용 403, 이전 발행본 · 비공개 · 409 · 이력 순서 · 다시 발행 · 다른 사업체 404, 복제 페이지 바로 공개, 캐시 비우기는 버전을 안 만들고 시스템 발행은 만든다, 발행할 때 버전이 오른다) + 공개 API 를 보던 테스트 7개에 발행 단계(`conftest.publish_all`), client 1 (초안만 저장) + 인라인 편집 테스트를 [저장 후 발행]에 맞춤, admin 5 (툴바 발행 · 먼저 자동저장, 이력 · 이전 발행본 · 비공개, 자동저장 뒤 발행 상태, 상태 줄 안내, 보기 전용). 전체 backend 2501 · admin 1063 · client 1017
- **화면 확인 (2026-12-01):** 개발 DB other-tenant 홈 — 캔버스에서 제목 고침 → 저장됨 · 공개 API 는 그대로 → [발행] → 공개 API 새 제목(버전 5) · 발행 이력. 확인 뒤 원래 제목으로 저장 · 발행. 이때 자동저장 뒤 상태 줄이 '발행됨'에 머물던 문제를 찾아 고침(페이지 목록 다시 읽기)
- **알아 둘 것:** 메뉴 후보(테마형 홈 섹션 앵커) 등 관리자용 조회는 초안을 읽는다 — 공개 메뉴가 발행 전 섹션을 가리킬 수 있음(발행하면 맞음). 홈페이지 편집 모드에서 [초안만 저장]한 변경은 방문자 화면에 안 보여 새로고침하면 발행본이 보인다 — 관리자 [미리보기]로 확인

### T-276: V3-12 PM-06 ② 버전 비교 · 롤백 · 발행 전 검사(필수 · 링크 · 참조 · 대체 텍스트) ✅ (Claude, 2026-12-01)

- [x] **버전 비교** `GET /pages/{id}/versions`(최근 것부터 — 출처 발행 · 자동 발행 · 되돌리기 · 초안 보관, 누가 · 섹션 수, 지금 공개 버전 · 초안과 같은 버전) · `GET /pages/{id}/versions/{a}/diff/{b}`(번호 또는 `draft` = 지금 초안). `page_version.diff_layouts` — 섹션은 id 로 맞추고 추가 · 삭제 · 변경, 칸 전/후(2000자에서 자름), 숨김 · 순서(목록 안 자리로 — 앞 섹션을 지워도 '순서 바뀜' 아님) · 상위 · 디자인 · 이름
- [x] **롤백** `POST /pages/{id}/rollback {version, publish=true}` — 지금 초안이 마지막 버전과 다르면 먼저 '초안 보관'(`backup`) 버전으로 남기고, 그 버전을 초안(섹션 표)으로 되돌린 뒤 발행(`rollback` 버전 · 메모 "버전 N(으)로 되돌리기"). 버전에 없는 섹션은 소프트 삭제, 지운 섹션은 되살림, 없는 섹션은 같은 id 로 다시 만듦, 칸은 통째로, 지워진 공통 블록은 연결 풂. `publish=false` 면 초안까지만. 발행 전 검사 오류가 있으면 초안까지만 되돌리고 오류를 돌려준다
- [x] **발행 전 검사** `page_check.check_pages` · `POST /pages/{id}/publish-check` — 숨긴 섹션(그 안 섹션 포함) 빼고. **오류(발행 막음):** 꼭 있어야 하는 칸 비었음(테마형 위젯 — 배너 · CTA 제목, 텍스트 제목 또는 본문, 카드 · FAQ 항목, 지도 주소), 버튼 글자만 있고 주소 없음, 지운 콘텐츠 유형 · 게시판 · 공통 블록. **경고(알리고 발행):** 연결 대상 안 고름, 공개된 항목 없음, 게시판 운영 중지, 내부 링크가 없는 · 휴지통 · 비공개 페이지(사업체 주소 포함/생략 · 게시판 등 시스템 화면 · 옛 주소 · 파일 경로는 통과), 사진 대체 텍스트 빔(대체 텍스트 칸이 있는 사진, 카드 `image_alt`, 갤러리 사진 설명). 내부 링크는 형식이 여러 가지라 틀리게 막지 않게 경고로만
- [x] `POST /pages/publish` 도 검사 — 오류가 있으면 400 `VALIDATION_ERROR`(메시지 = 첫 문제 + 개수, `details` = 전체). 시스템 자동 발행(템플릿 · 페이지 만들기 등)은 검사하지 않는다
- [x] 관리자: [발행] → 저장 → 검사 → 문제 없으면 바로, 있으면 `PublishCheckDialog`(오류는 막고 경고는 [그래도 발행], 문제마다 [고치기] = 섹션 편집). `PublishControls` 에 [버전] 링크. 새 화면 `/admin/pages/:key/versions`(`PageVersionsPage`) — 버전 목록(공개 중 · 초안과 같음 · 출처 · 누가 · 메모), 기준 ↔ 비교 고르기(처음은 공개본 ↔ 초안, 초안이 같으면 앞 버전 ↔ 마지막), [초안과 비교], 섹션 카드(칸 전/후 · 숨김 · 순서 · 디자인), [이 버전으로 되돌리기](바로 발행 기본 · 초안 보관 안내 · 검사 오류면 문제 목록). 보기 전용은 되돌리기 없음
- [x] 홈페이지 인라인 편집 [저장 후 발행] — 저장은 됐는데 발행이 막히면 "저장에 실패" 대신 "초안에 저장했지만 발행하지 못했어요. {까닭}"
- [x] 카드 그리드 카드에 사진 설명(`image_alt`, 관리자 목록 칸 · 홈페이지 `alt`) — 대체 텍스트 검사가 고칠 곳을 가리킬 수 있게
- **테스트:** backend 15 (버전 목록 · 공개/초안 표시 · 다른 사업체 404, 섹션 · 칸 비교 · 반대 방향 삭제 · 없는 버전 404 · 잘못된 번호 400, 비교 단위 3 — 앞 섹션 삭제는 순서 바뀜 아님 · 숨김 · 디자인 · 이름 · 긴 값 자름, 롤백 발행 + 초안 보관 + 섹션 소프트 삭제 + 이력 메모, 지운 섹션 되살림, 초안만, 검사 오류면 초안까지만, 없는 버전 404 · 0 · 다른 사업체 · 보기 전용 403, 오류가 발행 막음 + details, 경고 6종은 발행됨, 로그인 · 다른 사업체, 링크 규칙 · 파일 칸 제외), admin 15 (검사 경고 → 그래도 발행 · 오류면 발행 안 함 · [버전] 링크, 도우미 3, 버전 화면 9 — 목록 · 처음 비교 · 고르기 · 초안과 비교 · 되돌리기 발행/초안만/검사 오류 · 보기 전용 · 빈 목록), client 2 (발행 막힘 안내, 카드 alt). 전체 backend 2517 · admin 1078 · client 1017, Node 22 관련 81
- **개발 DB 점검 (2026-12-01):** 사업체 5곳 모든 페이지를 검사 — 처음엔 코드형 템플릿 아이콘 · 사진 파일 주소(`/templates/…/icon-01.svg`)를 깨진 링크로 잡아 파일 경로 · 사진/아이콘/영상 칸을 빼도록 고침. 남은 오류는 예전 E2E 사업체(2026-10-27) 배너 제목 빈 것 1건뿐. 새 API 를 따로 띄운 백엔드(:8001)로 other-tenant 홈에 — 버전 6개(처음 버전 `migration` 포함 → 관리자 이름 '처음 버전' 추가) · 1 ↔ 초안 비교 · 검사 문제 없음 (읽기만, 브라우저는 다른 세션이 써서 API 로 확인)
- **알아 둘 것:** 필수 칸 검사는 테마형 위젯만 — 코드형 템플릿 칸은 템플릿마다 달라 보지 않는다. 내부 링크는 경고뿐(막지 않음)

### T-277: V3-13 CM-03 ① 칸 종류 확장(리치텍스트 · 날짜 · 다중 선택 · 체크박스 · 미디어 · URL) · 유형 복제 · 비활성화 ✅ (Claude, 2026-12-01) — ⚠ DB(0070)

- [x] **칸 종류:** 날짜 · 다중 선택 · 체크박스(예/아니오) · 사진(올리기 · 주소) · URL 은 T-253 부터 있음(게시판 칸 종류 공유). 새로 **서식 글 `RICH_TEXT`** — 값은 본문과 같은 노드 목록(`rich_body.clean_body` 허용 서식만, 글자 5000자), 선택지 · 범위 · 기본값 없음, 빈 문단만이면 빈 값. 관리자 칸 종류 '서식 글'(긴 글 다음, 게시판 칸 목록에는 없음), 콘텐츠 작성 화면은 본문과 같은 편집기. 홈페이지 카드 · 목록 칸 줄은 글자만(120자), FAQ 답변 아래는 서식 그대로(테마형 · dyna). 값이 있으면 종류 바꾸기 409(기존 규칙)
- [x] **유형 복제** `POST /contents/types/{id}/duplicate {name?, type_key?}` — 칸 구성만 복사(키 · 종류 · 필수 · 도움말 · 기본값 · 선택지 · 순서), 콘텐츠 · 카테고리는 복사 안 함. 이름 '원래 이름 (복사)'(40자 안으로), 키 '키-copy' → '-copy-2' …(휴지통 키도 피함). 요금제 한도 422 · 키 충돌 409 · 휴지통 유형 404 · 감사 로그 `CONTENT_TYPE_DUPLICATED`
- [x] **비활성화** `content_types.is_active`(마이그레이션 0070, 기본 켜짐) · `PATCH /contents/types/{id} {is_active}` — 끈 유형은 새 콘텐츠 · 콘텐츠 복제 409, 있던 콘텐츠는 고칠 수 있음. 공개 API 404 `CONTENT_TYPE_INACTIVE` → 홈페이지는 관리자에게만 안내. 켜고 끌 때 사이트 캐시 비움. 발행 전 검사(T-276) 경고 `REF_INACTIVE`
- [x] 관리자: 유형 목록에 '꺼짐' 표시 · [끄기]/[켜기] · [복제](한도면 막힘), 작성할 유형 고르기에서 끈 유형 뺌, 끈 유형 작성/수정 화면 안내, 콘텐츠 연결 섹션 유형 고르기에서 끈 유형은 지금 고른 것만 '(꺼짐)' + 안내
- **테스트(동영상 · 파일 추가분):** backend 2 (동영상 주소 허용 5 · 거부 4 · 공개, 파일 올리기 · 실행 파일 400 · 꾸민 이름/주소를 서버 값으로 · 공개 값 · 모르는/틀린 값 400 · 다른 사업체), admin 1 (동영상 주소 검사 · 파일 올려 id 저장) + 칸 종류 목록, client 2 (줄 글 이름 · FAQ 재생/내려받기, 퍼가기 주소 규칙)
- **테스트:** backend 8 (복제 — 칸 · 기본값 · 선택지 복사 · 콘텐츠 안 복사 · -copy/-copy-2 · 이름 · 키 지정 · 키 충돌 409 · 감사 로그, 긴 이름 · 키 자르기, 다른 사업체 · 없는 유형 · 한도 422 · 휴지통 404, 끄기 → 공개 404 코드 · 새 콘텐츠/복제 409 · 수정 가능 · 켜기, 발행 전 검사 경고, 서식 글 저장 · 공개 값 · 기본값/선택지 무시, 글자 아님 · 모르는 노드 · 5000자 초과 400 · 빈 문단 = 빈 값, 값 있으면 종류 바꾸기 409), admin 8 (복제 · 한도면 막힘 · 켜기/꺼짐 표시 · 보기 전용, 서식 글 칸 종류, 작성 유형 목록 · 끈 유형 안내 · 서식 글 편집기, 연결 섹션 유형 고르기) + 기존 픽스처에 is_active, client 2 (서식 글 칸 줄/FAQ, 끈 유형 관리자 안내). 전체 backend 2525(+ 관련 127 재실행) · admin 1087 · client 1022, Node 22 관련 67
- [x] **동영상 · 파일 칸 (2026-12-01 사용자 결정 '동영상 · 파일 칸 추가'):** `VIDEO` — 유튜브(watch · youtu.be · shorts · embed) · 비메오 · https mp4/webm 주소만(500자). `FILE` — `POST /contents/files` 로 올림(게시판 첨부와 같은 종류 · 20MB · 저장 용량 검사), 칸 값은 `{id}` 를 보내면 서버가 그 사업체 파일의 이름 · 주소 · 크기로 채움(모르는 파일 400). 공개 값은 `{name, url, size}`(id 숨김). 올린 파일은 콘텐츠 값에 주소가 있어 정리 작업이 지우지 않음. 관리자 칸 종류 '동영상' · '파일'(사진 다음), 작성 화면 주소 칸 · [파일 올리기]. 홈페이지 카드 · 목록 줄은 '영상' · 파일 이름, FAQ 답변 아래는 재생(youtube-nocookie · 비메오 dnt · `<video>`) · 내려받기(`ContentFieldMedia`)

### T-278: V3-14 CM-03 ② 콘텐츠 참조 · 반복 그룹 칸 · 스키마 버전 · 변경 영향 분석 ✅ (Claude, 2026-12-02) — ⚠ DB(0071)

- [x] **콘텐츠 참조 `REFERENCE`** — 칸 설정 `{target_type_id, multiple}`(사업체의 휴지통 밖 유형, 자기 유형도 됨). 값은 콘텐츠 id 목록(글자 하나도 목록으로, 겹침 제거, 하나만이면 1개 · 여러 개면 20개까지). 저장 때 고른 유형의 휴지통 밖 콘텐츠인지 · 자기 자신이 아닌지 검사(400 `data.{키}`). 홈페이지는 공개 콘텐츠(미리보기면 초안도) · 켠 유형만 `{id, title, summary, thumbnail}` 로 — 한 단계만 펼쳐 서로 가리켜도(순환) 괜찮음. 참조 칸이 가리키는 유형은 휴지통으로 못 보냄(409). 값이 있으면 참조 유형 바꾸기 409, 여러 개 고른 콘텐츠가 있으면 '하나만'으로 바꾸기 409
- [x] **반복 그룹 `GROUP`** — 칸 설정 `{sub_fields: [{key, label, field_type, is_required, choices?}]}`, 그룹 칸은 1~10개 · 짧은 값만(짧은 글 · 긴 글 · 숫자 · 날짜 · 하나 고르기 · 예/아니오 · 사진 · 링크). 값은 줄 목록(30줄까지) — 빈 칸 · 빈 줄은 빠지고, 줄이 있으면 그 줄의 필수 칸 검사('N번째 줄 이름: 필수 칸입니다.'), 모르는 칸 400. 홈페이지는 줄마다 값 있는 칸(고르기는 이름). 값이 있는 그룹 칸의 종류 바꾸기 · 쓰는 선택지 빼기 409, 그룹 칸 빼기는 됨(값은 남고 안 보임)
- [x] **스키마 버전** — `content_types.schema_version` + `content_type_schemas`(유형마다 버전별 칸 구성 스냅샷 · 앞 버전과 달라진 점 · 바꾼 사람, 마이그레이션 0071 이 기존 유형을 버전 1 로). 만들기 · 복제 = 버전 1, 칸 저장 때 구성이 달라졌을 때만 +1(같은 내용 저장은 그대로). 달라진 점: 칸 추가 · 빼기 · 종류 · 이름 · 필수 · 선택지 추가/빼기 · 참조 유형 · 하나만 · 그룹 칸 추가/빼기/종류/선택지/순서 · 칸 순서 · 그 밖 설정. `GET /contents/types/{id}/schemas`. 칸 구성이 바뀌면 사이트 캐시 비움
- [x] **변경 영향 분석** `POST /contents/types/{id}/fields/impact {fields}` — 저장과 같은 검사를 SAVEPOINT 안에서 하고 되돌림(입력 오류는 저장과 같은 400). 달라진 점마다 값이 있는 콘텐츠 수(공개 수) · 필수로 바꾸면 비어 있는 콘텐츠 수 · 그 칸을 매핑한 위젯 수(`content_references.mapping`, V3-18 부터 채워짐) · 막히는 변경(저장 때 막는 규칙과 같은 함수) + 이 유형을 보여 주는 섹션 · 다음 버전 번호
- [x] 관리자: 칸 종류 '콘텐츠 참조' · '반복 그룹'(목록 끝) — 참조할 유형 · 여러 개 고르기, 그룹 칸 편집(이름 · 종류 · 필수 · 선택지 · 순서, 새 키 item_N). [칸 저장] 은 영향 분석 먼저 — 걸리는 콘텐츠 · 위젯 · 섹션 · 막힘이 있으면 '칸 저장 전 확인' 창(막히면 [그래도 저장] 없음). '칸 구성 버전 N' · [변경 이력] 창. 콘텐츠 작성: 참조 칸 = 고른 콘텐츠 칩 · 제목 찾기 · 고르기(자기 자신 · 휴지통 제외, 초안 표시, 지운 것은 '찾을 수 없는 콘텐츠'), 그룹 칸 = 줄 추가 · 빼기 · 옮기기 · 줄 필수 검사
- [x] 홈페이지: 카드 · 목록 줄은 참조 = 제목들 · 그룹 = 'N개', FAQ 답변 아래는 고른 콘텐츠 칩 · 그룹 줄(`ContentFieldMedia`, 테마형 · dyna)
- **테스트:** backend 16 (참조 — 정의 검사 · 남의 유형 · 자기 유형, 값 검사 · 겹침 · 다른 유형 · 모름 · 휴지통, 하나만 · 자기 자신 · 순환 허용, 공개 대상 · 끈 유형, 참조된 유형 휴지통 409, 유형 · 하나만 바꾸기 409 / 그룹 — 정의 검사 4, 값 정리 · 필수 · 모르는 칸 · 선택지 · 31줄 · 공개, 그룹 칸 종류 · 선택지 409 · 빼기 허용 / 버전 — 저장마다 · 같은 내용 · 달라진 점 · 이력 · 복제, 다른 사업체 / 영향 — 개수 · 위젯 · 섹션 · 저장 안 함, 막힘 · 바뀐 점 없음 · 입력 오류 400, 그룹 칸 빼기 개수 / 마이그레이션 스냅샷 = 서비스 스냅샷), admin 6 (참조 칸 · 그룹 칸 저장 모양, 영향 확인 창 · 그래도 저장, 막힘, 버전 · 이력, 작성 화면 참조 고르기 · 그룹 줄 필수 · 빈 줄 빠짐), client 1 (줄 글 · FAQ 펼침). 전체 backend 2542 · admin 1093 · client 1023 (Node 22)

### T-279: V3-15 CM-01 · 02 본문 검색 · 일괄 분류 · 서버 자동저장 · 버전 이력 · 미리보기 · SEO 메타 ✅ (Claude, 2026-12-02) — ⚠ DB(0072)

- [x] **본문 검색** — 목록 `q` 가 제목 · 요약에 더해 서식 글의 글자(`$.**.text`) · 칸의 글자 값(`$.** ? string`)까지 — 칸 이름 · 서식 이름(paragraph 등)은 안 찾는다. 검색할 때만 항목마다 `matched`(title · summary · body · fields). 관리자 목록은 '본문 · 칸에서 찾음'
- [x] **일괄 분류** `POST /contents/items/classify {ids, change_category, category_id, add_tags, remove_tag_ids}` — 카테고리는 그 유형 것만(다른 유형 항목은 skipped, 없는 카테고리 400), 태그 더하기(없는 이름은 만듦) · 빼기, 20개를 넘게 되는 항목 skipped. 바뀐 항목만 새 버전 · 캐시 비움. 관리자: 고른 콘텐츠 줄 [분류] 창 — 한 유형만 골랐을 때 카테고리, 더할 태그, 고른 콘텐츠의 태그 중 뺄 것
- [x] **서버 자동저장** `PUT /contents/items/{id}/autosave` (폼 내용, 칸 값 검사는 [저장] 때) · `DELETE …/autosave`(버리기) — `autosave` 버전으로만, 공개 내용 · 지금 버전 · 공개 버전은 그대로. 같은 사람이 이어 쓰면 그 줄을 고침, 200KB 넘으면 400. '저장한 내용보다 새 자동저장'(맨 위 버전 · 버리지 않음)이면 이력 응답 `pending_autosave` → 편집기 [불러오기][버리기](버린 줄은 memo 로 표시, 다시 안 물음). 관리자: 저장한 콘텐츠는 3초 뒤 서버, 새 콘텐츠는 지금처럼 브라우저 보관(저장한 콘텐츠의 예전 브라우저 보관본은 치움). 상태 줄 'HH:mm 자동저장 (공개 내용은 그대로)' · 실패 안내
- [x] **버전 이력** `GET /contents/items/{id}/versions` (최근부터 · 출처 · 메모 · 바꾼 사람 · 지금 · 공개 중 · 앞 버전과 바뀐 곳 이름) · `GET …/versions/{n}` (그 버전 → 지금, 바뀐 곳마다 앞뒤 글자 — 본문은 글자, 고르기는 이름, 그룹 'N줄', 참조 '콘텐츠 N개', 카테고리 · 태그는 이름) · `POST …/versions/{n}/rollback` — 그 버전 내용으로 새 `rollback` 버전(지금 칸 구성에 맞지 않는 값 · 없는 파일 · 휴지통 참조는 비우고 memo '버전 N에서 되돌림 (맞지 않는 칸 비움: …)', 지운 카테고리 · 태그는 뺌). 자동저장 버전 400 · 지금과 같으면 409 · 공개 중인데 필수 칸이 비면 409. 관리자: 목록 줄 [버전 이력] · 편집기 [버전 이력] 창 — 비교 표, [이 버전으로 되돌리기] 확인(저장 안 한 내용이 사라진다고 알림), 되돌린 뒤 편집기를 새 내용으로
- [x] **미리보기** `POST /contents/items/preview {type_id, item_id?, …폼}` — 고치는 내용을 10분 미리보기 토큰(`section_draft`)에 담고 이 유형을 보여 주는 첫 섹션의 페이지를 돌려줌(섹션이 없으면 409, 다른 유형 콘텐츠 400). 쓰다 만 칸 값은 저장 검사에 걸리면 빼고 보여 줌. 공개 콘텐츠 API 는 그 토큰이면 그 콘텐츠를 제자리에(새 것 · 목록에 없으면 맨 앞) `is_preview` 로. 관리자 [미리보기] = 새 탭 `/{slug}/preview?draft=…&page=…`, 홈페이지는 '고치는 중' 표시
- [x] **SEO 메타** `content_items.seo` JSONB(마이그레이션 0072, 기존 {}) — `{title ≤60, description ≤160, image, noindex}`, 빈 값은 저장 안 함 · 설명 줄바꿈은 한 줄로 · 이미지는 대표 사진과 같은 검사(400 `seo.image`). 넣었을 때만 버전 스냅샷에(예전 버전과 모양이 같아 헛버전 없음), 복제에도. 관리자 '검색 · 공유 (SEO)' — 비우면 제목 · 요약 · 대표 사진, 검색 결과 모양 미리보기
- 남긴 것(계획대로 뒤에서): 언어 필터 → V3-20, 상태 '검토중' · [검토 요청] → V3-23. SEO 메타를 쓰는 콘텐츠 상세 주소는 아직 없음(섹션 안에서만 보임) — 공개 API 에는 실어 두지 않음
- **테스트:** backend 11 (본문 · 칸 검색과 찾은 곳 · 칸 이름 안 찾음 / 일괄 분류 — 카테고리 · 태그 · 다른 유형 건너뜀 · 버전 · 카테고리 빼기 · 없는 카테고리 400 / 자동저장 — 공개 내용 그대로 · 같은 줄 고침 · 불러올 것 · 버리기 · 저장하면 사라짐, 입력 400 · 200KB · 404 · 401 / 이력 — 바뀐 곳 · 비교 · 되돌리기 · 같은 버전 409 · 404, 맞지 않는 값 비움 메모, 자동저장 되돌리기 400, 다른 사업체 404 / 미리보기 — 섹션 없음 409 · 제자리 · 쓰다 만 값 빠짐 · 토큰 없으면 저장 내용 · 새 것 맨 앞, 다른 유형 400 / SEO — 정리 · 버전 · 60자 · 이미지 검사 · 복제), admin 8 (찾은 곳 표시, 일괄 분류 창, 이력 비교 · 되돌리기, 자동저장 불러오기 · 버리기 · 서버 자동저장, 미리보기 새 탭, SEO 저장 · 검색 결과 모양), client 1 ('고치는 중'). 전체 backend 2553 · admin 1101 · client 1024 (Node 22)

### T-280: V3-16 CM-04 블록 직접 등록 · 종류 탭 · 복제 · 미리보기 · 버전 ✅ (Claude, 2026-12-02) — ⚠ DB(0073)

- [x] **직접 등록** — `GET /contents/blocks/kinds`(지금 템플릿이 그릴 수 있는 종류: 테마형 = 테마 섹션(갤러리 · 콘텐츠 연결은 스위치), 코드형 = 직접 페이지 종류 + 연결 섹션), `POST /contents/blocks {section_type, variant?, name}` — 처음 값은 섹션을 더할 때와 같은 시작 문구(코드형은 샘플 값). `section_id` 와 `section_type` 은 둘 중 하나만(400), 그릴 수 없는 종류 400
- [x] **블록에서 고치기** `GET /contents/blocks/{id}` · `PUT /contents/blocks/{id}/settings` — 보낸 칸만, 섹션 저장과 같은 검사(400), 참조형으로 이어진 섹션도 같은 값 · 사이트 캐시 비움. 응답에 `settings` · `version`. 관리자 `/admin/contents/blocks/{id}` — 섹션 편집과 같은 폼(사진은 블록 id 폴더), '저장하면 N곳이 함께 바뀌어요' · 쓰는 곳 링크
- [x] **종류 탭 · 카드** — [전체][배너][카드][CTA][FAQ](기타가 있으면 [기타]) · 수, 카드 = 이름 · 종류 · 버전 · 사용 N곳 · 쓰는 곳 · [수정] · 복제 · 이름 · 버전 이력 · 지우기. [블록 등록] 창(종류를 고르면 이름을 채움 → 만들고 수정 화면으로)
- [x] **복제** `POST /contents/blocks/{id}/duplicate` — 같은 값 · 이어진 섹션 없음 · 이름 뒤 '(복사본)' · 버전 1(메모 '…' 복제)
- [x] **미리보기** `POST /contents/blocks/{id}/preview {settings?}` — 저장하지 않은 값도(같은 검사), 10분 토큰의 `block_preview` → 공개 미리보기가 홈 자리에 그 블록 하나만. 관리자는 폼의 [미리보기](섹션 편집과 같은 방식, 저장 안 함)
- [x] **버전** `content_block_versions`(마이그레이션 0073, 기존 블록 = 버전 1 `migration`, RLS · 사업체 파기 목록) — 만들기 · 블록에서 고침 · 섹션 · 인라인 편집에서 고침(이어진 섹션) · 이름 바꿈 · 되돌림, 이름이나 값이 바뀔 때만 +1. `GET …/versions`(최근부터 · 출처 · 바꾼 사람 · 달라진 칸) · `POST …/versions/{n}/rollback`(이름 · 값 · 이어진 섹션 함께, 같으면 409 · 없으면 404). 관리자 버전 이력 창(달라진 칸 이름, [이 버전으로] 확인 — N곳도 함께 바뀜)
- **테스트:** backend 7 (종류 · 직접 등록 시작 문구 · 400 3가지 / 고치기 → 이어진 섹션 · 같은 값 버전 없음 · 검사 400 / 섹션에서 고침 · 이름 버전 / 되돌리기 · 409 · 404 / 복제 / 미리보기 = 홈에 블록 하나 · 저장 안 함 · 400 / 다른 사업체 404), admin 6 (종류 탭 · 사용 수, 등록 창, 복제 · 버전 되돌리기, 블록 폼 저장 · N곳 안내, 저장 전 값 미리보기, 없는 블록). 전체 backend 2561 · admin 1107 (Node 22)

### T-281: V3-17 CM-05 AI 카테고리 제안 ✅ (Claude, 2026-12-02)

- [x] **콘텐츠 하나** `POST /ai/assist/content_category {content_type_id, title, summary, text, category_id}` — 그 유형 카테고리 목록(이름 · '상위 › 하위')을 보내고 맞는 순서 최대 3개. 답의 이름은 서버가 그 유형 카테고리에 다시 맞춤(id 는 모델에 안 보냄), 목록에 없으면 '새 카테고리'(30자, '상위 › 새 이름'의 상위가 맨 위 카테고리면 그 아래), 지금 카테고리면 `current`, '전체' · '미분류' 같은 말은 버림, 카테고리 200개면 새 것 없음. 관리자 콘텐츠 편집의 [✨ 카테고리 추천] — 있는 것은 바로 고르고, 새 것은 [만들고 고르기](카테고리를 만든 뒤 고름, 콘텐츠 저장은 그 화면 버튼)
- [x] **여러 콘텐츠** `POST /ai/assist/content_classify {content_type_id, item_ids}` — 비우면 카테고리 없는 콘텐츠 최근 30개, 고르면 그 유형 · 휴지통 밖만(없으면 404, 카테고리 없는 것이 없으면 400). 저장된 제목 · 요약 120자 · 본문 200자 · 지금 카테고리를 번호로 보내고, 번호마다 하나 — 지금 그대로 · 없는 번호는 빼고, 같은 새 이름은 처음 표기 · 위치로, 새 이름은 5개까지. `asked` · `unchanged`
- [x] **적용** `POST /contents/types/{id}/categories/apply {assignments: [{item_id, category_id | new_name + parent_id}]}` — 새 카테고리 만들기 + 콘텐츠에 붙이기를 한 트랜잭션(하나라도 어긋나면 아무것도 안 바뀜 — 남의 유형 카테고리 · 세 단계 · 200개 400), 같은 이름이 이미 있으면 그것을, 다른 유형 · 휴지통 콘텐츠는 `skipped`, 바뀐 것만 새 버전 · 사이트 캐시 비움. 관리자 카테고리 · 태그 화면 [✨ AI 분류 제안](카테고리 없는 콘텐츠)과 콘텐츠 목록에서 고른 콘텐츠(한 유형 · 30개까지)의 [AI 분류 제안] — 지금 → 제안 · 까닭 · 새 카테고리 표시, 고른 줄만 [고른 N개 적용]
- AI 사용량은 'AI 문구 추천' 월 한도를 함께 씀(같은 입력 1시간 캐시), 스위치 `AI_SITE_ASSIST` + `CONTENT_MANAGE`. DB 변경 없음
- **테스트:** backend 11 (이름 맞추기 · 새 위치 · 버리는 말 · 200개 / 후보 3개 · current / 여러 콘텐츠 — 그대로 빼기 · 새 이름 통일 · 5개 / 본문 글자 / 스위치 403 / 카테고리 목록 프롬프트 · id 안 보냄 / 기본 = 카테고리 없는 것 / 고른 것 · 400 · 404 / 적용 — 한 번만 만들기 · 버전 · skipped / 전부 아니면 없음 · 400 · 404), admin 4 (버튼 · 스위치, 후보 고르기 · 지금 것 막기, 화면에서 제안 → 고른 것 적용, 스위치 끄면 없음). 전체 backend 2572 · admin 1111 (Node 22)

### T-282: V3-18 PM-05 ① 데이터 연결 탭 · 직접/연결 전환 · 필드 매핑 · 데이터 미리보기 ✅ (Claude, 2026-12-02)

- [x] **저장 모양** `sections.data_source`(T-266 에서 만든 칸, DB 변경 없음) — `{mode: content|manual, source: {kind: content_type|board, id}, category_id, tag_id, sort, limit 1~24, empty_text 100자, mapping: {위젯 자리: 데이터 칸}}`. 초안 섹션에 저장 → 홈페이지는 발행하면 바뀜(디자인 탭과 같게), 페이지 버전 · 복제에도 함께
- [x] **연결할 수 있는 위젯 · 자리** — 카드 그리드(카드 제목* · 설명 · 사진 · 사진 설명 · 링크 → `cards`, 항목마다), FAQ(질문* · 답변* → `faq_items`), 텍스트(제목 · 본문* ← 첫 항목). 콘텐츠 연결 · 게시판 연결 섹션은 [콘텐츠] 탭에서 그대로, 나머지 위젯은 '쓸 수 없어요' 안내
- [x] **데이터 소스** — 콘텐츠 유형(스위치가 켜져 있을 때, 칸: 제목 · 요약 · 본문 · 대표 사진 · 공개일 + 유형 칸) · 게시판(누구나 읽기 · 공지 포함, 칸: 제목 · 본문 요약 · 첫 사진 · 공개일 · 글 주소 + 보이는 칸). 필터 카테고리 · 태그(콘텐츠) · 정렬(콘텐츠 정해 둔 순서/최근/제목, 게시판 최신/오래된/목록 순서) · 개수. 공개(발행)한 것만, 비밀글 제외
- [x] **필드 매핑** — 자리 종류(글자 · 사진 · 링크)에 맞는 칸만: 글자 ← 글자 · 주소, 사진 ← 사진, 링크 ← 주소 · 글 주소(글 주소는 링크 자리에만). 여러 값 · 예/아니오 · 별점 · 동영상 · 파일 · 참조 · 여러 줄 칸은 까닭과 함께 막음. 처음엔 이름이 같은 칸 → 기본 칸(제목 · 요약 · 대표 사진 …) → 하나뿐인 사진 · 링크 칸 순으로 추천. 지워진 칸을 가리키면 '다시 골라 주세요'
- [x] **API** `GET /sections/{id}/data-source`(위젯 자리 · 고를 수 있는 데이터 · 칸 종류 · 추천 매핑 · 지금 연결 · 이어진 공통 블록) · `PUT …`(검사 400 — 방식 · 소스 · 꺼진 소스 · 회원 게시판 · 카테고리 · 태그 · 정렬 · 개수 · 문구 · 없는 자리 · 없는 칸 · 종류 · 필수 자리, 지원 안 하는 위젯 400, 남의 섹션 404) · `POST …/preview`(저장 안 함, 실제 결과 앞 3개)
- [x] **직접/연결 전환** — 직접 입력으로 돌려도 연결 설정은 남김(mode 만 manual), 위젯 값은 연결하는 동안에도 그대로 → 되돌리면 예전 직접 입력 값
- [x] **홈페이지** — 공개 · 초안(캔버스 · 미리보기) 사이트를 만들 때 서버가 연결한 위젯의 칸 값을 연결 결과로 바꿔 내보냄(위젯 컴포넌트는 그대로). 원본이 지워지거나 꺼지면 직접 입력 값으로. 연결한 칸은 인라인 편집 표시를 달지 않고, 결과가 없으면 빈 결과 문구, 게시판 글 주소 `post:{게시판}:{글}` 은 사이트 주소(자기 도메인이면 슬러그 없이)로
- [x] **참조 표** — 연결한 위젯도 `content_references`(섹션 → 유형 · 게시판)에 — 사용 위치 · 영향(V3-19)이 본다
- [x] **관리자** 디자인 편집기 [데이터 연결] 탭 — 직접 입력 / 콘텐츠 연결, 데이터 소스(콘텐츠 유형 · 게시판 묶음), 카테고리 · 태그 · 정렬 · 개수, 필드 매핑(자리 ← 칸, 안 맞는 칸은 흐리게 + 까닭), 빈 결과 문구, [데이터 미리보기](위젯 모양 카드), [적용](초안 저장 → 캔버스 다시 그림), 공통 블록에 이어진 섹션 안내
- 참조 순환 · 원본 변경 경고 · 영향 안내 · 연결 해제(로컬 복사)는 T-283(V3-19)
- **테스트:** backend 8 (종류 · 까닭 · 추천 / 지원 안 함 · 404 / 소스 · 칸 · 추천 / 검사 400 11가지 / 콘텐츠 카드 · 미리보기 저장 안 함 · 참조 · 직접 입력 되돌리기 / 텍스트 첫 항목 · 지운 원본은 직접 입력 / 게시판 FAQ · 글 주소 링크만 / 남의 사업체 404 · 401), admin 4 (+ 디자인 편집기 1 수정), client 6 (글 주소 · 카드 표시 · 빈 문구 · FAQ · 텍스트). 전체 backend 2580 · admin 1115 · client 1029 (Node 22)

### T-283: V3-19 PM-05 ② 참조 무결성 · 순환 방지 · 원본 변경 경고 · 영향 안내 · 연결 해제(로컬 복사) ✅ (Claude, 2026-12-02)

- [x] **원본 변경 경고** — 연결한 위젯마다 문제 목록(`GET /sections/{id}/data-source` 의 `problems`): 원본 지워짐 · 값을 못 읽음(오류), 콘텐츠 관리 꺼짐 · 유형 꺼짐 · 게시판 운영 중지 · 회원 게시판(경고 — 홈페이지는 직접 입력 값), 매핑 칸이 사라짐 · 종류가 바뀜(필수 자리 오류 · 나머지 경고), 필수 자리 비었음(오류), 고른 카테고리 · 태그 지워짐 · 빈 결과(경고). [데이터 연결] 탭 위에 빨강(발행 전 고쳐야 해요) · 노랑으로
- [x] **참조 무결성 (발행 전 검사)** — 발행 전 검사(T-276)에 위 문제를 같은 말로(오류는 발행을 막음). 연결한 위젯은 연결 결과로 바뀌는 칸(카드 · 질문 목록 · 텍스트)의 '필수 칸' 검사를 하지 않음. 연결한 콘텐츠 유형은 휴지통으로 못 보냄(쓰는 곳 409, 기존 콘텐츠 연결 섹션과 같게). 참조 표(`content_references.mapping`)에 위젯 매핑(자리 → 유형 칸 키) — 칸 저장 전 영향 분석(T-278)의 '매핑한 위젯 수'가 실제로 셈
- [x] **영향 안내** — 콘텐츠 유형 · 항목 '사용 위치'와 게시판 '사용 위치'(지우기 전 안내)에 데이터 연결한 위젯도. 공통 블록에 이어진 섹션을 섹션 편집 · 디자인 편집기에서 저장하면 "다른 N곳도 함께 바뀌어요" 확인 창(바뀌는 곳 목록 · 숨김 표시) — [취소][연결 끊고 이 섹션만 저장][N곳 모두 저장]. 디자인 편집기 [콘텐츠] 탭에도 공통 블록 안내 줄(T-260 섹션 편집과 같은 것)
- [x] **연결 해제(로컬 복사)** `POST /sections/{id}/data-source/detach` — 지금 연결 결과를 위젯 칸 값으로 복사하고 직접 입력으로(연결 설정은 남김), 위젯 칸 검사(길이 · 주소) 그대로(400), 연결 안 함 · 원본을 못 읽음 409, 공통 블록에 이어진 섹션이면 블록도 같게. 게시판 글 주소 `post:{게시판}:{글}` 은 복사 뒤에도 홈페이지가 사이트 주소로 바꿈(주소 칸 검사가 이 모양을 받음). [데이터 연결] 탭 [연결 해제하고 이 위젯만 고치기] → 확인 → [복사하고 연결 해제]
- [x] **순환 방지** — 화면 구성 그래프(섹션 → 블록 · 유형 · 게시판, 블록 → 유형 · 게시판, 유형 → 유형 참조 칸)를 따라가 연결을 저장할 때 섹션 · 블록이 자기 자신으로 돌아오는 고리를 막음(400). 콘텐츠 유형끼리 서로 가리키는 참조 칸(관련 서비스 등)은 홈페이지가 한 단계만 펼쳐 안전하므로 그대로 허용 (2026-12-02 사용자 결정)
- **테스트:** backend 7 (고리 판정 · 저장 막기 / 칸 삭제 · 종류 변경 → 오류 · 경고 · 발행 막기 · 필수 칸 검사 빼기 · 참조 매핑 · 영향 분석 위젯 수 / 빈 결과 · 지운 필터 · 꺼진 유형 · 게시판 사용 위치 · 지운 게시판 / 유형 사용 위치 · 휴지통 409 · 직접 입력이면 빠짐 / 로컬 복사 · 409 / 게시판 글 주소 복사 · 지운 게시판 409), admin 4 (문제 목록, 연결 해제, 영향 확인 없음 · 세 갈래). 전체 backend 2587 · admin 1119 (Node 22)

### T-284: V3-20 CM-08 ① 사이트 언어 · 언어별 페이지 · 주소 /{slug}/{lang}/… · hreflang · 언어별 SEO ✅ (Claude, 2026-12-02) — ⚠ DB(0074) · 주소

- [x] **DB (0074)** — `pages.locale`(기존 ko) · `pages.source_page_id`(원문, 지우면 NULL) · `site_settings.locales`(기본 `["ko"]`), 기능 스위치 `SITE_LANGUAGES` '다국어 페이지'(처음엔 꺼 둠, G-7)
- [x] **주소 (G-4)** — 기본 언어는 지금 주소 그대로, 다른 언어는 page_key 가 `{lang}`(언어 홈) · `{lang}/{원문 주소}` → `/{slug}/en/about`. 섹션 · 버전 · 발행 · 주소 이동이 지금 구조 그대로. 언어 코드(en · ja · zh)는 기본 언어 주소의 첫 단계로 못 씀(409), 예전부터 쓰던 페이지가 있으면 그 언어를 못 켬(409 — 주소를 바꾼 뒤)
- [x] **사이트 언어** `GET · PUT /site-settings/locales` — ko · en · ja · zh, 기본 언어는 늘 켜짐. 켜면 그 언어 홈(홈 섹션 복사 · 숨김 · 자동 발행)을 만듦(이미 있으면 그대로), 끄면 그 언어 페이지는 홈페이지에서만 빠짐(지우지 않음). 스위치 꺼짐 403
- [x] **언어 버전** `GET · POST /pages/{id}/translations` — 원문(기본 언어) 페이지의 섹션을 복사한 숨김 페이지 `{lang}/{원문 주소}`, 하위 페이지는 상위의 언어 버전 먼저(409), 이미 있음 409, 켜지 않은 언어 · 언어 버전에서 또 만들기 400. 언어 버전은 요금제 페이지 수에 세지 않음. 페이지 추가에서 언어를 고르면 그 언어 홈 아래로(`locale`)
- [x] **트리 규칙** — 같은 언어 페이지 아래로만(기본 언어 페이지를 언어 홈 아래로, 언어 페이지를 언어 밖으로 400), 언어 홈은 주소 · 상위 변경 400 · 지우기 409
- [x] **홈페이지** — 공개 페이지에 `id · locale · source_page_id`, 사이트에 `locales`(언어 홈이 공개된 언어만, 둘 이상일 때). 언어 페이지는 `/{slug}/{lang}/…` 로 그리고(언어 홈은 홈처럼 제목 띠 없이), `lang` 속성, 헤더 언어 바꾸기(같은 화면의 그 언어 버전 → 없으면 그 언어 홈, 휴대폰 메뉴에도), 언어 메뉴(기본 언어 메뉴 트리의 페이지를 그 언어 버전으로, 버전 없는 페이지 · 홈 섹션 메뉴는 빼고 게시판은 그대로), **hreflang**(있는 버전만, x-default = 한국어, 홈은 언어 홈끼리), 사이트맵에 언어 페이지. 언어별 SEO = 그 언어 페이지의 검색 제목 · 설명(페이지 설정 SEO 탭). 기본 언어 메뉴 · 메뉴 관리 후보에는 언어 페이지가 들어가지 않음. 코드형 템플릿도 언어 페이지 주소를 직접 만든 페이지처럼 그림(템플릿 머리글 글자는 그대로)
- [x] **관리자** — 페이지 관리 [사이트 언어 N](켜기 · 끄기 창, 켤 때 언어 홈 안내), 언어 탭(언어마다 페이지 수), 원문 줄에 언어 버전 칩(공개/숨김) · [+ English], 순서 저장은 다른 언어 페이지까지 함께. 페이지 설정 언어 칸(그 페이지 언어) · '다른 언어'(버전 목록 · [+ English 버전 만들기] · 원문 링크), 페이지 추가 언어 고르기(상위 목록은 그 언어 페이지만)
- 콘텐츠 번역 · 좌우 비교 · 번역 갱신 필요 · AI 번역은 T-285(V3-21)
- **테스트:** backend 6 (스위치 403 · 언어 홈 만들기 · 다시 켜기 · 끄기 / 언어 주소 예약 · 예전 페이지 겹침 409 / 언어 버전 트리 · 400 · 409 · 그룹 · 요금제 수 / 언어 페이지 규칙 · 언어 골라 만들기 / 공개 페이지 · locales · 끄면 빠짐), client 7 (메뉴용 · 주소용 목록 · 버전 · 언어 바꾸기 · hreflang · 언어 메뉴 · 헤더), admin 4 (언어 탭 · 칩 · 버전 만들기, 사이트 언어 저장, 언어 골라 페이지 추가, 설정 언어 · 다른 언어). 전체 backend 2594 · admin 1123 · client 1036 (Node 22)

### T-285: V3-21 CM-08 ② 콘텐츠 번역 · 좌우 비교 · 번역 갱신 필요 · AI 번역 초안 ✅ (Claude, 2026-12-02) — ⚠ DB(0075)

- [x] **DB (0075)** — `content_items.locale`(기존 ko = 원문) · `source_item_id`(원문, 지우면 NULL) · `source_version_id`(번역할 때 본 원문 버전), 원문 · 언어마다 번역 하나(부분 유니크)
- [x] **번역** = 원문과 같은 유형의 콘텐츠 한 건. 번역하는 칸: 제목 · 요약 · 본문 · 글자 칸(짧은 · 긴 · 서식 글), 나머지 칸 · 카테고리 · 태그 · 대표 사진은 저장할 때 원문 값으로. `GET /contents/translations?type_id&locale`(원문마다 없음 · 초안 · 공개 · 갱신 필요 · 바뀐 칸) · `GET · PUT · DELETE /contents/items/{id}/translations/{locale}`(좌우 비교 · 저장(없으면 만들기) · 휴지통). 다국어 스위치 꺼짐 403, 켜지 않은 언어 · 기본 언어 · 원문이 아님 · 번역하지 않는 칸 400, 공개는 필수 칸 검사
- [x] **번역 갱신 필요 · 변경 비교** — 저장할 때 지금 원문 버전을 '본 버전'으로, 그 뒤 원문의 번역하는 칸이 바뀌면 갱신 필요 + 바뀐 칸 전/후(버전 스냅샷 비교, 사진 · 숫자 · 분류만 바뀌면 아님). 다시 저장하면 해소
- [x] **원문 목록 그대로** — 콘텐츠 목록 · 유형 항목 수 · 카테고리 수 · 순서 바꾸기 · AI 분류 제안은 원문만
- [x] **홈페이지** — 언어 페이지(page_key `en/…`)의 콘텐츠 연결 섹션(테마형 · dyna)과 데이터 연결 위젯(T-282)이 그 언어로 공개한 번역을, 없으면 원문을(원문 순서 · 필터 그대로). 공개 API `…/items?locale=en`
- [x] **AI 번역 초안** `POST /ai/assist/content_translate {item_id, locale}` — 저장된 원문의 제목 · 요약 · 본문 · 글자 칸을 옮김(뜻 · 숫자 · 고유명사 유지), 원문에 있던 칸만 돌려줌, 저장은 관리자가. 문구 추천 월 한도 함께
- [x] **관리자** 콘텐츠 관리 > 다국어 콘텐츠(`/admin/contents/translations`, 스위치 `SITE_LANGUAGES`일 때 메뉴) — 유형 · 켠 언어 탭, 상태 요약 · 원문마다 상태 · 바뀐 곳 · [번역하기 · 고치기 · 갱신하기]. 좌우 비교 편집(`…/:itemId/:locale`) — 왼쪽 원문 · 오른쪽 번역(제목 · 요약 · 본문 · 글자 칸), 갱신 필요 알림 · [변경 비교](전/후), [AI 번역](초안 채우기), [초안 저장][공개][번역 지우기]
- 검토 요청 · 승인은 V3-23
- **테스트:** backend 6 (스위치 · 언어 403/400 / 글자 칸만 · 원문만 / 갱신 필요 = 글자 칸 변경만 · 전/후 · 다시 저장 / 목록 · 수 · 순서는 원문만 / 공개 API · 데이터 연결 위젯 언어 · 초안은 원문 · 지우면 원문 / AI 초안 칸 거르기), client 2 (언어 주소 · 콘텐츠 목록 locale), admin 3 (목록 상태 · 탭, 꺼짐 안내, 좌우 비교 · 변경 비교 · AI · 공개). 전체 backend 2601 · admin 1126 · client 1039 (Node 22)

### T-286: V3-22 CM-07 ① 역할 EDITOR · REVIEWER · PUBLISHER · 승인 흐름 켜기/끄기 ✅ (Claude, 2026-12-02) — ⚠ 권한 · DB(0076)

- [x] **DB (0076)** — `users.role` 허용값에 작성자 `TENANT_EDITOR` · 검토자 `TENANT_REVIEWER` · 발행자 `TENANT_PUBLISHER` 추가(관리자 · 보기 전용 그대로), `site_settings.approval_flow`(기본 꺼짐). 되돌리면 새 역할 계정은 보기 전용으로
- [x] **역할 (G-3)** — 관리자: 모두 · 발행자: 콘텐츠 · 페이지 작성 + 발행 · 검토자: 작성 + 검토(V3-23) · 작성자: 작성 · 보기 전용: 조회만. `app/core/roles.py`
- [x] **범위** — 작성자 · 검토자 · 발행자는 콘텐츠 · 페이지 · 섹션 · 인라인 편집 · 사진 · 게시판 · AI · 문의만 바꾸고(그 밖 쓰기 403 '관리자만'), 결제 · 도메인 · 팀원 · 감사 기록은 못 봄. 라우터 단위 `require_role_scope`(새 API 도 자동)
- [x] **승인 흐름** `GET · PUT /team/approval` — 켜면 발행은 발행자 · 관리자만: 페이지 발행 · 발행 취소 · 롤백 후 발행, 콘텐츠 공개 저장 · 공개 중 콘텐츠 고치기 · 일괄 공개/초안 · 버전 되돌리기, 번역 공개 · 공개 번역 고치기/지우기 → 403 `PUBLISH_FORBIDDEN`. 끄면(기본) 작성할 수 있는 역할이 바로 발행. 모든 역할이 내 권한(`can_publish` …)을 읽음
- [x] **팀원** `GET · POST /team/members` · `PATCH · DELETE /team/members/{id}` (관리자만) — 이메일 · 역할로 계정(임시 비밀번호 한 번만, 지운 계정은 그 역할로 되살림), 같은 이메일 409, 줄 수 없는 역할 400, 자기 자신 403, 마지막 관리자 409
- [x] **관리자** 팀원 · 권한 화면(`/admin/team`, 관리자 메뉴만) — 승인 흐름 토글 · 팀원 목록 · 역할 바꾸기 · 지우기 · 추가(임시 비밀번호 창) · 역할 설명. 콘텐츠 역할은 메뉴가 대시보드 · 페이지 · 콘텐츠 · 게시판 · 문의만, 머리글 역할 이름. 발행 못 하면 페이지 [발행] 대신 '발행은 발행자 · 관리자만', 발행 취소 · 롤백 후 발행 잠금, 콘텐츠는 [초안 저장]만(공개 중이면 안내), 일괄 공개 · 초안으로 숨김, 번역 [공개] 숨김
- 검토 요청 · 승인 · 반려 · 공개본/새 초안 분리는 T-287
- **테스트:** backend 4 (팀원 추가 · 중복 · 역할 · 바꾸기 · 자기 자신 · 지우기 / 관리자만 · 내 권한 / 범위 — 설정 · 결제 403, 콘텐츠 작성 / 승인 흐름 — 끄면 바로 공개, 켜면 작성자 공개 · 공개 글 고치기 · 일괄 · 페이지 발행 403, 발행자 허용, 다시 끄면 허용), admin 5 (승인 흐름 · 팀원 추가 임시 비밀번호, 역할 바꾸기 · 지우기, 역할별 메뉴, 발행 버튼 잠금 · 발행자). 전체 backend 2607 · admin 1131 (Node 22)

### T-287: V3-23 CM-07 ② 검토 요청 · 승인 · 반려 · 의견 · 이력, 공개본 · 새 초안 분리 (콘텐츠 · 페이지) ✅ (Claude, 2026-12-02) — ⚠ DB(0077)

- [x] **공개본 · 새 초안 분리 (콘텐츠)** — 발행 권한 없이(승인 흐름의 작성자 · 검토자) 공개 중인 콘텐츠를 고치면 새 버전만 만들고 공개본(`published_version_id`)은 그대로 → 홈페이지(목록 · 데이터 연결 · 번역 교체 뒤)는 공개본 스냅샷. 항목에 `has_draft`, `POST /contents/items/{id}/publish`(새 초안 → 공개본, 발행 권한). 공개 · 공개 취소(상태 바꾸기)는 그대로 발행 권한. 버전 되돌리기도 발행 권한 없으면 새 초안으로. 페이지는 원래 초안 · 발행본 분리(T-275)
- [x] **DB (0077)** — `review_requests`(대상 content_item · page, 대상 주소, 이름, 요청 때 콘텐츠 버전, 상태 pending · approved · rejected · published · cancelled, 메모, 요청자 · 결정자 · 결정 시각; 대상마다 열린 요청 하나) · `review_events`(요청 · 의견 · 승인 · 반려 · 발행 · 취소 이력), RLS · 사업체 파기 목록
- [x] **API** `/reviews` — 목록(상태 · 대상 필터, 상태별 수) · 요청(공개본과 바뀐 것 없으면 409, 열린 요청 409, 없는 대상 404) · 상세(공개본 → 새 초안 변경 비교: 콘텐츠는 칸마다 전/후, 페이지는 섹션 추가 · 삭제 · 변경 + 내가 할 수 있는 일) · 의견 · 승인(검토자 · 발행자 · 관리자, 자기 요청은 관리자만, `publish` 면 이어서 발행) · 반려(사유 필수) · 발행(발행 권한, 페이지는 발행 전 검사 그대로) · 취소(요청자 · 관리자)
- [x] **관리자** 콘텐츠 관리 > 발행 · 승인(`/admin/contents/review`) — 상태 탭(검토 대기 · 승인 · 반려 · 발행, 수) · 목록 · 고른 요청의 변경 비교 · 이력 · 의견 · [의견 남기기][요청 취소][반려][승인][승인하고 발행 · 발행]. 콘텐츠 편집 위 안내(새 초안 있음 · 초안) + [검토 요청](승인 흐름) · [새 초안 발행](발행 권한), 발행 권한이 없으면 [새 초안 저장] · [초안 저장]. 페이지 [발행] 대신 [검토 요청](열린 요청이 있으면 그 상태)
- 예약 발행은 T-288
- **테스트:** backend 5 (새 초안 · 공개본 그대로 · 발행 / 콘텐츠 요청 · 바뀐 것 없음 409 · 중복 409 · 변경 비교 · 작성자 승인 403 · 의견 · 검토자 승인하고 발행 403 · 승인 · 발행자 발행 · 이력 · 목록 / 반려 사유 · 다시 요청 · 취소 권한 / 페이지 요청 · 관리자 승인하고 발행 · 다시 요청 409 / 없는 대상 404) + T-286 테스트 1 수정(공개 글 고치기 → 새 초안), admin 5 (목록 · 변경 비교 · 이력 · 승인, 반려 사유, 승인하고 발행, 새 초안 안내 · 검토 요청, 새 초안 발행) + 1 수정. 전체 backend 2613 · admin 1136 (Node 22)

### T-288: V3-24 CM-07 ③ 예약 발행(콘텐츠 · 페이지) · 시간대 · Celery ✅ (Claude, 2026-12-03) — ⚠ DB(0078)

- [x] **DB (0078)** — `scheduled_publications`(대상 content_item · page, 이름, 시각 UTC, 고른 시간대, 상태 scheduled · done · failed · cancelled, 까닭, 예약한 사람, 실행 시각; 대상마다 예약 하나), RLS · 사업체 파기 목록
- [x] **API** `/schedules` — 목록(상태 · 대상 필터, 상태별 수, 고를 수 있는 시간대 한국 · 일본 · 중국 · UTC · 미국 동/서부 · 영국) · 예약(발행 권한 — 승인 흐름이면 발행자 · 관리자, 그 시간대의 날짜 · 시각을 UTC 로, 1분 뒤 ~ 1년 안 400, 시간대 400, 공개본과 바뀐 것 없음 409, 중복 409) · 취소(예약 상태만 409)
- [x] **실행 (Celery beat)** `app.workers.publishing.run_scheduled_publications` 1분마다 — 시각이 된 예약을 사업체마다 따로, 예약한 사람의 권한을 그때 다시 확인(잃었으면 실패), 콘텐츠는 새 초안 → 공개본, 페이지는 발행 전 검사 그대로(오류면 실패 · 까닭), 그 대상에 열린 검토 요청은 발행으로 닫음('예약 발행' 이력), 한 예약 실패가 다른 예약을 막지 않음
- [x] **관리자** [예약 발행](발행 권한) — 콘텐츠 편집 안내 줄 · 페이지 발행 버튼 옆, 날짜 · 시각 + 시간대(기본 한국) 창, 예약이 있으면 '예약 12-05 09:00 (한국 (KST))' · [예약 취소]. 발행 · 승인 화면 [예약] 탭 — 예약 · 실행 결과 · 실패 까닭 · [예약 취소]. 콘텐츠 편집 안내 줄은 초안이면 늘 보임(승인 흐름이 꺼져 있으면 '바로 공개하거나 예약')
- **테스트:** backend 3 (예약 규칙 — 작성자 403 · 1분 · 1년 · 시간대 · 바뀐 것 없음 409 · 서울 시각 → UTC · 중복 · 취소 · 다시 예약 / 시각 전 그대로 · 시각이 되면 발행 · 검토 요청 닫힘 / 권한 잃음 · 페이지 발행 전 검사 실패 까닭), admin 3 (예약 창 · 시간대, 예약 있음 · 취소, 예약 탭 · 실패 까닭 · 취소). 전체 backend 2617 · admin 1139 (Node 22)

### T-289: V3-25 CM-06 AI 콘텐츠 센터 — 초안 · 요약 · 문장 개선 · 번역 · FAQ · SEO · 대체 텍스트 · 품질 검사, 톤 · 이력 · 비용 · 안전 정책 ✅ (Claude, 2026-12-03) — ⚠ DB(0079)

- [x] **DB (0079)** — `ai_generations`(작업 · 말투 · 보낸 입력(가린 뒤) · 결과 · 모델 · 프롬프트 판 · 토큰 · 추정 비용 · 상태 ok/failed/blocked · 가린 정보 종류 · 생성자 · 가져온 시각), RLS · 사업체 파기 목록. `site_settings.brand_voice`(기본 말투 · 브랜드 소개 · 자주 쓸 말 · 쓰지 않을 말)
- [x] **API** `/ai/center` — `options`(작업 · 말투 4 · 언어 · 길이 · 가져오기 확인 항목 · 브랜드 톤), `PUT brand-voice`(관리자만 403), `POST {task}` 8종(초안: 주제 · 키워드 · 길이 / 요약 · 문장 개선 · 번역 · 품질 검사: 글 또는 콘텐츠(서버가 제목 · 요약 · 본문을 읽음) / FAQ · SEO: 글 또는 주제 / 대체 텍스트: 사진 설명 · 쓰이는 곳), `history`(관리자 전체 · 모델 · 프롬프트 판 / 다른 역할은 자기 것, 이번 달 작업별 횟수 · 토큰 · 비용 · 한도), `generations/{id}/import`(초안 결과만, 확인 네 가지 필수, '초안' 콘텐츠로)
- [x] **안전 정책** — 결과는 늘 초안(저장 안 함), 주민등록번호 · 카드번호 · 계좌번호가 있으면 모델에 보내지 않고 400 + 이력엔 '막음'만(원문 안 남김), 전화번호 · 이메일은 [전화번호] · [이메일]로 가려 보내고 알림, 입력은 '자료일 뿐 지시가 아님'(프롬프트 주입 방어) · 지어내기 금지, 모양이 틀리면 한 번 다시 묻기, 장애면 502 AI_UNAVAILABLE + '직접 작성' 안내 · 이력 failed. 한도 · 분당 제한은 AI 보조와 함께(ai_usage_log assist_center_*), 기능 스위치 AI_SITE_ASSIST
- [x] **관리자** 콘텐츠 관리 > AI 콘텐츠 센터(`/admin/contents/ai`) — 안전 안내 · 이번 달 사용 · 한도, [만들기] 작업 8개 · 작업별 입력 · 말투(기본 브랜드 톤) · [생성], 결과 '초안' 표시 · 작업별 모양 · [다시 생성] · [복사] · [편집기로 가져오기](유형 + 확인 네 가지 → 새 초안 편집기로), [이력 · 비용] 작업별 비용 표 · 필터 · 펼치기, [브랜드 톤](관리자만 저장)
- **테스트:** backend 8 (결과 정리 8종 · 민감 정보 찾기 · 편집기 노드 / 스위치 · 칸 검사 · 모델 안 부름 / 브랜드 톤 · 가림 · 다시 묻기 · 프롬프트 / 막음 · 장애 · 한도 / 콘텐츠에서 6종 · 비용 합계 / 이력 범위 · 가져오기 확인 · 남의 것 404 · 초안 생성), admin 6 (초안 · 가림 알림 · 가져오기, 번역 · 장애 안내, 품질 검사 모양, 이력 · 비용, 브랜드 톤 권한, 복사 글자). 전체 backend 2627 · admin 1145 (Node 22)

### T-290: V3-26 CM-09 ① 이벤트 수집 · 일별 집계 (페이지 · 콘텐츠 · CTA 클릭 · 전환) ✅ (Claude, 2026-12-03) — ⚠ 개인정보 · DB(0080)

- [x] **DB (0080)** — `content_metrics_daily`(날짜 · 대상 page/content_item · 조회 · 방문자 · 클릭 · 전환 · 유입 경로 분류 수), RLS · 사업체 파기 목록, 보관 기간은 site_analytics 와 같음(요금제별 90 · 365 · 1095일)
- [x] **수집** `POST /api/public/analytics/site/{slug}/events`(한 번에 20개, 늘 204) — view(페이지 · 화면에 보인 콘텐츠 항목) · click(CTA 버튼 · 콘텐츠 항목 링크) · conversion(문의 접수). 없는 페이지 · 공개 안 된 콘텐츠 · 모양이 틀린 이름은 버림, IP 마다 1분 120개
- [x] **개인정보** — 원본 이벤트 · IP · 브라우저 정보 · 쿠키 저장 안 함(DB 엔 숫자만), 방문자는 '하루마다 바뀌는 비밀값' + IP + 브라우저 해시를 Redis HyperLogLog 에만(되돌릴 수 없고 날을 넘겨 이어 볼 수 없음), DNT · Sec-GPC 추적 거부 · 검색 로봇은 세지 않음, 유입 경로는 분류 이름만. 홈페이지도 쿠키 · 저장소 · 식별자 없이 보내고 추적 거부면 안 보냄, 사업체 계정으로 로그인한 사람은 세지 않음. 기본 개인정보처리방침에 '방문 통계' 한 줄 추가
- [x] **집계** 매시 정각 flush_analytics 가 오늘 · 어제를 덮어쓰기(자정 직전 이벤트 보존), 그 사이 지워진 사업체는 건너뜀. 조회 `GET /analytics/content-metrics/daily`(기간 · 대상별 일별 합계 — T-291 화면이 씀)
- [x] **홈페이지** `lib/contentTracker.ts` · `ContentTracker`(테마형 홈 · 페이지, 코드형 템플릿 — 회원 · 약관 화면 제외), CTA 버튼 `data-cta` · 콘텐츠 항목 `data-content-item`, 문의 폼 성공 → 전환
- **테스트:** backend 4 (이벤트 정리 · 추적 거부 · 로봇 · 해시 / 수집 → 일별 집계 · 없는 대상 버림 · 숫자만 저장 · 다시 모아도 같은 값 · 대상별 조회 / 1분 한도), client 6 (추적 거부, 모아 보내기 · 중복 · 전환, 로그인 시 끔, 클릭 대상, 화면 조회 · 보인 콘텐츠 · CTA, 로그인한 관리자). 전체 backend 2632 · client 1044 (Node 22)

### T-291: V3-27 CM-09 ② 성과 화면 · 기간 비교 · 인기 TOP · AI 개선 제안 · 검색 노출(구글 연동 전 '예시 데이터') ✅ (Claude, 2026-12-03)

- [x] **API** `GET /analytics/content-metrics/overview?days=` — 기간 합계(조회 · 방문자 · 클릭 · 전환 · 클릭률 · 전환율) · 같은 길이 앞 기간 · 증감률(앞 기간 0이면 비교 없음) · 날짜마다 0 채운 일별 · 인기 콘텐츠 · 페이지 TOP 5(제목 · 클릭률) · 유입 경로 합계 · 검색 노출(구글 서치 콘솔 연결 전 `sample: true` 예시 데이터) · 요금제 최대 일수(BASIC 7 · STANDARD 이상 90)로 줄임
- [x] **AI 개선 제안** `POST /analytics/content-metrics/suggestions` — 성과 숫자만 보냄(검색 노출 예시는 근거로 쓰지 말라고), 대상 · 근거 · 할 일 최대 5개, 저장 안 함, 모은 것 없으면 400 · 장애 502 · 한도는 AI 보조와 함께 · 스위치 AI_SITE_ASSIST
- [x] **하루 경계를 한국 날짜로** — T-290 수집 · 일별 조회가 UTC 날짜(아침 9시에 날이 바뀜)였던 것을 Asia/Seoul 로
- [x] **관리자** 콘텐츠 관리 > 콘텐츠 성과(`/admin/contents/performance`) — 기간 7 · 30 · 90일(요금제 밖은 막음), 요약 4칸 · 앞 기간 대비, 기간별 차트, 인기 콘텐츠 · 페이지 TOP 5, 유입 경로, 검색 노출 '예시 데이터' 표시, [AI 개선 제안], 모인 것 없음 안내
- **테스트:** backend 4 (비율 · 증감 / 기간 합계 · 앞 기간 · 일별 0 채움 · TOP 제목 · 유입 · 예시 · 요금제 7일 / 빈 상태 / AI 제안 스위치 · 빈 400 · 다시 묻기 · 숫자만 · 502), admin 3 (요약 · 비교 · 차트 · TOP · 유입 · 예시, 기간 · 요금제 · 빈 상태, AI 제안 · 실패). 전체 backend 2637 · admin 1148 (Node 22)

### T-292: V3-28 원본 v3.0 기준 점검(gap) · 수용 기준 10개 E2E · 매뉴얼 갱신 ✅ (Claude, 2026-12-03)

- [x] **점검(gap)** `docs/CMS_Page_Content_Gap_v3.0.md` — PM-01 ~ 06 · CM-01 ~ 09 · PART C(엔터티 · API · 수용 기준)를 항목별로 대조. 빠진 것 2개 채움, 다르게 맞춘 것(사이트 필터 · 목록 언어 · 검색 노출 예시 · 대체 텍스트 방식) · 원본 후속(RAG) · 범위 밖 발견(기존 사이트 통계 미수집) 기록
- [x] **채움 ① 디자인 편집기 [AI 문구 도우미]**(원본 PM-03 와이어프레임) — `components/design/AiCopyHelper.tsx`, 속성 패널 콘텐츠 탭, 문구 칸만 · 말투 · 3개 추천 · [넣기] = 초안 저장(되돌리기 기록 포함), `AI_COPY_SUGGEST` 스위치 · 인라인 편집과 같은 `/ai/suggest-copy` · 같은 한도
- [x] **채움 ② 콘텐츠 목록 [검토중] 탭**(원본 CM-01) — `GET /contents/items?status=IN_REVIEW`(열린 검토 요청 대기 · 승인), `counts.review`
- [x] **수용 기준 1 ~ 10 E2E** `apps/client/e2e/acceptance-v3.spec.ts` — 페이지 · 위젯 초안, 초안 미리보기 ↔ 공개 분리, 3기기 미리보기 가로 넘침 없음, 유형 칸 · 필수 누락 400, 카드 그리드 ← 유형 매핑(발행본만), 사용 위치 · 연결 유형 삭제 409, 미발행 · 다른 사업체 · 휴지통 빈 결과, 중복 주소 409, 홈 · 관리자 화면, AI 초안 자동 공개 없음. 필요한 기능 스위치는 켰다가 되돌리고 만든 것은 지움
- [x] **매뉴얼** `docs/테넌트관리자-사용자-매뉴얼.md` — 메뉴 표를 지금 메뉴로, '저장 = 즉시 반영'을 '저장 = 초안 · 발행해야 보임'으로 고침, 13장 페이지 · 콘텐츠 관리(편집기 · 발행 · 유형 · 연결 · 팀 · 승인 · 예약 · 다국어 · AI 센터 · 성과), 자주 하는 작업 · 문제 해결 추가
- **테스트:** backend 1 (검토중 필터 · 수 · 취소 뒤 빠짐 · 잘못된 값) + 기존 목록 수 테스트에 review, admin 5 (검토중 탭, AI 문구 도우미 칸 고르기 · 추천 · 넣기 · 실패 · 숨김), E2E 10. 전체 backend 2638 · admin 1153 (Node 22)

## Phase 24-B: 페이지 관리 화면 — 원본 와이어프레임 맞추기 (`docs/source/CMS_Page_Content_Wireframes_v3.0.html` — 2026-12-07 사용자 결정)

> **결정:** T-292 점검이 화면 단위 대조를 빠뜨려 남은 차이를 맞춘다 ("화면 차이부터 먼저 맞춰줘", T-296 출력 방식은 홈페이지 위젯까지 "포함해서"). 코드형 템플릿 데이터 연결 · 페이지 접근 권한은 아직 결정 전이라 이 Phase 에 넣지 않는다.
> **이미 된 것:** PM-02 주소 확인 문구, PM-01 삭제 시 링크 영향 안내, 버전 목록 작성자 · 시각.
> **시작 안내:** 태스크마다 PR 하나. 와이어프레임 HTML 의 해당 화면을 열어 놓고 실제 화면 캡처와 대조한다.

### T-293: PM-01 페이지 목록 표 · 행 작업 [⋯] ✅ (Claude, 2026-12-07)

- [x] 카드 목록 → 표 (페이지 · 주소 · 구분 · 상태 · 수정일 · 관리), 좁은 화면은 가로 스크롤. 트리 들여쓰기 · 끌어서 순서 · 언어 버전 칩 · 휴지통 탭은 그대로
- [x] 관리 열 = [편집] + [⋯] — 디자인 편집 · 미리보기 · 화면에서 편집 · 발행(검사 포함, 발행 권한만) · 버전 보기 · 이름 · 주소 바꾸기 · 복제 · 휴지통. 메뉴는 화면 기준으로 띄워 표 스크롤 상자에 잘리지 않음
- [x] 발행 흐름을 `usePublishFlow` 로 빼서 [발행] 버튼 · 목록 메뉴가 함께 씀, 미리보기는 `usePagePreview`
- [x] PM-02 주소 칸 "✓ 사용할 수 있는 주소예요."
- **테스트:** admin pagesPage 표 열 · 메뉴 항목 · 복제 · 바깥 클릭 닫기 · 보기 전용 · 메뉴 발행(바로 · 검사 창), siteLocales 표

### T-294: PM-04 섹션 라이브러리 미리보기 타일 ✅ (Claude, 2026-12-07)

- [x] 섹션 추가 창의 종류 라디오 → 미리보기 타일 그리드(도식 그림 · 이름 · 한 줄 설명). 공통 블록 · 함께 쓰기 / 복사 선택은 그대로
- [x] `lib/sectionTiles.ts`(종류 · 배치 → 모양 · 설명, 모르는 종류는 글 모양) · `components/content/SectionSketch.tsx`(13가지 모양, 그림 파일 없음)
- **테스트:** admin sectionManage 타일 순서 · 설명(라디오 설명) · 배치 모양 · 모르는 종류 · 고르기

### T-295: PM-06 버전 화면 요약 카드 ✅ (Claude, 2026-12-07)

- [x] 버전 화면 위 요약 4개 — 현재 상태 · 공개 버전 · 편집 초안 · 예약 N건 (기존 `versions` · `schedules` API, 예약은 [예약 발행] 버튼과 같은 목록)
- **테스트:** admin pageVersions 요약 — 변경 있는 초안 · 예약 2건(가장 가까운 시각 · 조회 조건), 공개 버전 없음 · 초안 = 버전 · 예약 0건

### T-296: PM-05 위젯 데이터 연결 출력 방식 (카드형 · 목록형 · 갤러리형) ✅ (Claude, 2026-12-07)

- [x] 디자인 편집기 데이터 연결 패널에 출력 방식 선택, `data_source.display` 에 저장(마이그레이션 없음) · 서버 검증(`Widget.displays`, 카드 그리드만), 홈페이지 연결 카드 그리드가 세 모양으로 그림
- **테스트:** backend data_binding 잘못된 값 400 · 기본 CARD · 저장 · 홈페이지 data_source 전달 · 직접 입력 전환 유지 · 텍스트 위젯 없음, admin dataConnectionPanel 선택 · 저장 · 없는 위젯, client dataSource 판단 · 세 모양

## Phase 24-C: 방문 통계 · 검색 성과 정리 (T-292 점검의 범위 밖 발견 · G-5 후속 — 2026-12-08 사용자 결정)

> **결정:** 코드형 템플릿 데이터 연결 · 페이지 접근 권한은 나중에, 다른 후보부터 ("1,2번 나중에 다른 것부터"). 구글 서치 콘솔 연결은 Google Cloud OAuth 준비 · 토큰 저장 DB 가 필요해 사용자 결정 뒤 따로.

### T-297: 사이트 방문 통계를 실제로 쌓기 (site_analytics 합치기) ✅ (Claude, 2026-12-08)

- [x] 홈페이지가 부르지 않던 옛 `POST /api/public/analytics/pageview` 비콘 삭제 — 콘텐츠 성과 이벤트(`/site/{slug}/events`)가 조회를 셀 때 `site_analytics` 카운터도 올림(`content_metrics.record` → `analytics.record_pageview`)
- [x] 같은 규칙: 추적 거부 · 로봇 · IP 당 1분 120개 · 로그인한 사업체 계정 제외, 순방문자는 IP 원문 대신 하루 비밀값 해시
- [x] 페이지 표에 없는 page 조회(코드형 템플릿의 게시판 · 공지)도 사이트 방문으로 셈, 테마형 게시판 · 공지 화면은 새 `kind: 'site'` 조회(`SiteVisitTracker`) — 콘텐츠 성과 표에는 넣지 않음
- [x] 날짜를 한국 날짜로 (대시보드 · 분석 · 요약, 오늘 문의 수도 한국 날짜), 매시 집계는 어제 · 오늘 둘 다
- 마이그레이션 없음
- **테스트:** backend 이벤트 → site_analytics 페이지뷰 · 순방문자 · 모바일 · 유입 경로 · 대시보드 숫자, site 조회는 콘텐츠 성과 표에 없음, site 만 온 묶음, 옛 비콘 404, clean_events site 모양, client SiteVisitTracker 보냄 · 로그인 시 안 보냄 · 전환 페이지 비움, 게시판 화면이 b/{게시판} 으로 셈

---

## Phase 25: 목업 → dyna 이식 (2026-11 목업 수정분 — 2026-12-09 사용자 결정)

> **결정:** 색 · 글꼴은 청록 병원 디자인 유지(목업의 기업형 파랑 · Archivo · DYNATECH 문구는 옮기지 않음), 팝업은 새 팝업 관리 기능으로 만든다(DB 변경 — 머지 전 확인). 목업 로딩 화면은 사용자가 목업에서 뺐으므로(d78d736c) 옮기지 않는다. 헤더 드롭다운은 템플릿 쪽(T-223)이 더 새것이라 그대로.

### T-298: 숫자 카드 섹션 · 메인 슬라이드 동영상 · 메인 스타일 ✅ (Claude, 2026-12-09)

- [x] 새 섹션 `STATS` (목업 `data-sect`) — 숫자 · 설명 · 아이콘 카드, 5개면 목업 배치 · 아니면 고른 격자, 편집 모드 글자 · 아이콘 바꾸기, 관리자 목록 편집(`stats` 칸)
- [x] dyna 홈 기본 구성에 INTRO 다음으로 추가 + 샘플(병원 문구, 최상급 표현 없이) · 아이콘 WebP 5개 · 시드 구성
- [x] 메인 슬라이드 `video_url` — 사진 위 소리 없는 영상, 지금 슬라이드만 재생, 동작 줄이기면 사진만, 관리자 칸 '배경 동영상 주소 (mp4)'
- [x] 브랜드 소개 흐린 배경 사진 · 위아래 여백, 공지 섹션 흰 배경 (목업 수정분)
- 마이그레이션 없음 (섹션 종류는 문자열)
- **테스트:** client 숫자 카드 목업 배치 · 고른 격자 · 아이콘 없는 카드 · 섹션 순서, 동영상 슬라이드만 video · 사진 유지, admin 새 슬라이드 칸에 video_url, backend 새 사업체 샘플 섹션 순서

### T-299: 팝업 관리 (관리자 [팝업] · 공개 API · dyna 여러 장 팝업) ✅ (Claude, 2026-12-09)

- [x] `popups` 표 (사진 · 링크 · 새 창 · 노출 시작/끝 · 순서 · 켜기, RLS · 소프트 삭제, `PURGE_TABLES`, 미사용 파일 정리에서 제외) — 마이그레이션 0081, **DB 변경이라 머지 전 사용자 확인**
- [x] 관리자 [사이트 관리 › 팝업 관리] — 목록 · 추가 · 고치기 · 순서 · 켜기/끄기 · 지우기, 상태(노출 중 · 예약 · 기간 끝 · 꺼짐), 20개 한도
- [x] 공개 사이트 `popups` — 켜져 있고 끝나지 않은 팝업, 저장마다 사이트 캐시 비움, 시작 시각은 홈페이지가 거름
- [x] dyna 팝업 — 여러 장 넘기기(1 / N) · 오늘 하루 보지 않기(24시간, 사업체마다) · 닫기 · 배경 · Esc · 열린 동안 스크롤 · 메인 슬라이드 · 영상 정지, 편집 모드에서는 안 띄움
- 기획서: `docs/CMS_Site_Management_Spec_v1.0.md` 9장 (SM-07)
- **테스트:** backend 추가 · 목록 · 고치기 · 소프트 삭제 · 순서 · 검증(스크립트 주소 · 기간 · 시간대 · 모르는 칸) · 20개 한도 · 로그인 · 보기 전용 · 다른 사업체 격리 · 공개 사이트(꺼짐 · 끝남 빼고 시작 전 포함 · 저장 후 바로 반영) · 파기 목록 · 파일 정리, client 노출 기간 거르기 · 대화상자 · 링크 새 창 · 한 장/여러 장 · 오늘 하루 · Esc · 배경 · 편집 모드 · 메인 화면에서만 · 메인 슬라이드 정지/재개, admin 상태 · 시각 도우미 · 메뉴 · 목록 · 추가 검증 · 고치기 · 순서 · 켜기 · 지우기 · 실패 메시지 · 보기 전용

### T-300: 테마형 템플릿에도 팝업 ✅ (Claude, 2026-12-09)

- [x] 테마형 홈(`/{slug}`)에 팝업 — 테마 색 막대 · 여러 장 좌우 넘기기 · 1 / N · 자동 넘김(마우스 올림 · 움직임 줄이기면 멈춤)
- [x] 열고 닫기 · 오늘 하루 보지 않기 · Esc · 스크롤 잠금 · 편집 모드 처리를 공용 `lib/usePopupDialog.ts` 로 빼고 dyna 팝업도 같은 코드를 쓴다
- 마이그레이션 · API 변경 없음 (T-299 공개 사이트 `popups` 그대로)
- 기획서: `docs/CMS_Site_Management_Spec_v1.0.md` 9장
- **테스트:** client 노출 기간 거르기 · 대화상자 · 링크 새 창 · 스크롤 잠금 · 닫기 · 배경 · Esc · 오늘 하루(사업체마다) · 여러 장 넘기기 · 자동 넘김 · 마우스 올림 멈춤 · 움직임 줄이기 · 편집 모드 · 빈 목록 · 테마형 홈에 연결


---

## Phase 26: 레스토랑 코드형 템플릿 (oliva, 2026-12-09 사용자 결정)

> **결정:** 새 업종 코드형 템플릿은 목업 `docs/mockups/design-templates/oliva`(가상 브랜드 OLIVA CASA)로. 업종 값 `RESTAURANT`(음식점)를 새로 추가. atlas(실제 회사 브랜드) · vela(실제 사이트 색 그대로)은 상품 템플릿 후보에서 뺌.
> **기본값:** 로딩 화면은 옮기지 않음(dyna 와 같이), 목업 색 · 글꼴 · 문구 사용(실제 가게 이름 · 최상급 표현 없이), 사진 20장은 출처 기록이 없어 `SOURCES.md` 에 '확인 필요', 기존 섹션 종류로 맞출 수 있으면 그대로 · 없는 것만 새 종류.
> **진행:** T-301 → T-304 이어서. 머지 전 확인은 DB 가 바뀌는 T-301 · T-303.
>
> **시작 안내 (다음 사람):** origin/main 에서 `feat/T-30X` worktree. 화면 원본은 목업의 `components/sections/*.html` · `components/sub/*.html` · `assets/styles/**`. 코드형 템플릿 구조는 `apps/client/templates/dyna`(manifest · entry · Template · styles/_scoped.scss) 와 `app/(code)/tpl-dyna` 를 따른다. 템플릿 목록 등록은 `alembic/versions/0017_add_code_templates.py` · `scripts/seed.py` · `app/data/templates/TPL_*.json`(샘플은 client `sample-content.json` 과 같아야 함).

### T-301: 음식점(RESTAURANT) 업종 추가 ✅ (Claude, 2026-12-09)

- [x] `tenants.template_type` 값 제약에 RESTAURANT — 마이그레이션 0082 (되돌릴 때 음식점 사업체가 있으면 멈춤), **DB 변경이라 머지 전 사용자 확인**
- [x] 백엔드 업종 목록(슈퍼 어드민 `TemplateType`) · AI 업종 이름 '음식점·카페' · 문구 가이드
- [x] 문의 폼: 일반 · 예약, 인원 · 희망 좌석 · 방문 목적 / 회원 예약 기본 켜짐, 예약 유형 DINING(식사) — 인원 · 좌석 · 목적을 예약 카드에
- [x] 화면: 공통 타입 · 슈퍼 어드민 업종 이름 · 관리자 템플릿 업종 탭 · 문의 상세 '회원 예약 (식사)' · 홈페이지 내 예약 카드
- 기획서: `docs/CMS_Admin_Specification_v1.5.md` 용어 · DB 제약 · 16.2 업종별 기능 · 회원 예약
- **테스트:** backend DB 제약(음식점 허용 · 모르는 값 거부) · 업종 목록 · 문의 칸 · 값 검사 · 식사 예약 생성(칸 복사) · 업종별 예약 기능 기본값 · 시드 업종, admin 업종 탭, superadmin 업종 필터, client 식사 예약 카드

### T-302: 게시판 · 회원 · 약관 · 팝업 화면을 코드형 템플릿 공용으로 ✅ (Claude, 2026-12-09)

- [x] dyna 폴더 안 게시판 · 회원 · 약관 · 팝업(+ popupGate) 화면을 `templates/shared/{board,member,policy,popup}` 로, SCSS 를 `templates/shared/styles/` 로, 아이콘 축소본도 공용으로 — 색 · 글꼴은 템플릿 CSS 변수
- [x] 공용 믹스인 · 브레이크포인트(`shared/styles/_mixins.scss` · `_breakpoints.scss`), dyna `_mixins.scss` 는 공용 + 자기 토큰을 forward
- [x] dyna 겉모습 그대로 — 컴파일한 CSS 가 바이트 단위로 같고, 공지 · 상담 · 예약 · 로그인 · 가입 · 약관 화면 캡처가 main 과 같음
- DB 변경 없음. 기획서 11.7 디렉토리 구조 · 공통 계약 6번
- **테스트:** 공용 폴더가 특정 템플릿을 불러오지 않음 · 공용 파일 위치, 기존 게시판 · 회원 · 약관 · 팝업 · 아이콘 테스트 경로 갱신

### T-303: oliva 뼈대 + 메인 화면 ✅ (Claude, 2026-12-09)

- [x] 매니페스트(`TPL_OLIVA`) · 전용 라우트 `app/(code)/tpl-oliva` · 레지스트리 · 미들웨어 목록 · 헤더(좁은 화면 드로어) · 푸터
- [x] 메인 섹션 11개 SCSS BEM 이식 — 새 섹션 종류 없이 HERO_SLIDER · INTRO · RESERVATION · MAP + CONTENT_BLOCK `layout` 7가지. 목업 변수는 공통 토큰에서(관리자 색상 설정 적용)
- [x] 샘플 문구(전화 · 주소 · 대표는 가상 값) · 사진 8장 WebP · `public/templates/oliva/1.0.0/SOURCES.md`(출처 확인 필요)
- [x] 템플릿 목록 등록 = 시드(`scripts/seed.py` CODE_TEMPLATES · `app/data/templates/TPL_OLIVA.json`) — 표 구조 변경 없음, 시드 데이터라 **머지 전 사용자 확인**
- [x] 관리자 목록 칸 · 칸 이름 (대표 사진 · 대표 요리 · 추가 메뉴 · 원칙 · 와인 · 영업 시간 표)
- 화면 확인: 미리보기(`/{slug}/preview?tpl=TPL_OLIVA`) PC 1440 · 휴대폰 390 가로 스크롤 없음, 목업과 나란히 비교
- **테스트:** client 등록 · 섹션 순서 · 샘플(경로 · 가상 연락처 · 최상급 없음) · 화면(헤더 · 메뉴 · 추가 메뉴 묶음 · 푸터) · 예약 폼 · 오시는 길(사업체 정보 우선 · SNS) · 사진 자동 넘김 · 팝업 중 멈춤 · 드로어 · 팝업, admin 새 목록 칸, backend 시드 ↔ 매니페스트 · 샘플 복사본 · 이미지 파일

### T-304: 서브 페이지 + 게시판 · 팝업 연결 ✅ (Claude, 2026-12-09)

- [x] 이야기 · 메뉴 · 공간 · 예약 · 오시는 길 5개 페이지 + 소식 — SUB_HERO(배치 5가지) · CONTENT_BLOCK 배치 18가지 · 끝에 예약 안내 · 오시는 길, 목업 SCSS(`styles/sub`) 그대로. 헤더 지금 메뉴 밑줄 · 드로어 이탈리아어 이름
- [x] 예약 · 문의 폼(BOARD reservation) — 예약 신청(RESERVATION · 인원 · 방문 목적, 회원이면 식사 예약) / 일반 문의(GENERAL), 메인 예약 띠 값 미리 채움
- [x] 소식(공지) · 새 게시판 · 회원 · 약관 · 연결 섹션을 공용 화면으로 — 연결 섹션(ContentList · BoardConnect · 스타일)을 `templates/shared/connect` 로 옮김(dyna 컴파일 CSS 바이트 단위 같음). 팝업은 T-303 에서 연결
- [x] 사진 4장 WebP(linen-table · rattan-chairs · evening-hall · table-detail) · 아이콘 7개, 관리자 목록 칸 · 칸 이름, 백엔드 배치 이름(LAYOUT_LABELS) · 샘플 복사본
- DB 변경 없음(시드 샘플 데이터만 — 새 사업체 · 템플릿 적용 때 쓰는 샘플). 기획서 11.7 7번 · 디렉토리 구조
- 화면 확인: 미리보기 5개 페이지를 목업과 나란히(1440 높이 차 14px 이내), 390 폭 가로 스크롤 없음
- **테스트:** client 페이지 구성 · 샘플 규칙 · 페이지별 화면 · 예약 안내 · 메뉴 바로가기 · 오시는 길(사업체 정보 우선) · 예약 폼(미리 채움 · 검사 · 예약 · 문의 · 실패) · 소식 · 약관 · 공용 폴더 위치, admin 새 목록 칸, backend 샘플 페이지 · 배치 이름 · 추천 구성

---

## Phase 27: 페이지 접근 권한 (와이어프레임 PM-02 '공개 및 접근 권한', 2026-12-10 사용자 결정)

> **결정:** 결정 대기였던 페이지 접근 권한을 진행. 누구나 · 회원만 · 비밀번호. 대상은 직접 만든 페이지 + 템플릿 기본 페이지(홈 · 게시판 · 예약 페이지 제외) — "템플릿 페이지까지". 플랜 "승인, T-305부터".
> **왜 서버부터:** 공개 사이트 데이터가 모든 페이지 섹션을 한 번에 캐시해 내려주므로 화면만 가리면 내용이 샌다 → 잠긴 페이지 섹션은 공개 데이터에서 빼고 권한을 확인한 요청에만 준다.
> **진행:** T-305(DB · 권한, **머지 전 사용자 확인**) → T-306(CI 통과 시 머지).
>
> **시작 안내 (다음 사람):** 기획은 `docs/CMS_Page_Content_Plan_v2.0.md` PM-02 '접근 권한'. 서버는 `app/services/page_access.py` · `app/api/v1/endpoints/public.py`(unlock · page-sections). 회원 토큰 검사는 `board_access.member_from_token` 을 같이 쓴다.

### T-305: 접근 권한 저장 · 공개 데이터에서 잠긴 페이지 빼기 · 열람 API ✅ (Claude, 2026-12-10)

- [x] `pages.access_level`(PUBLIC · MEMBERS · PASSWORD, 값 제약) · `access_password_hash` — 마이그레이션 0083, **DB · 권한 변경이라 머지 전 사용자 확인**
- [x] `PATCH /pages/{id}` 에 `access_level` · `access_password` — 홈 · 언어 홈 · 게시판 템플릿 페이지 거부, 회원만은 회원 기능 켜짐일 때만, 비밀번호 4~20자 bcrypt, 변경 기록 `PAGE_ACCESS_CHANGED`(비밀번호 없이), 복제본은 잠금 그대로. 목록 응답에 `access_level` · `has_access_password` · `access_lock_problem` · `member_enabled`
- [x] 공개 데이터 `/public/site/{slug}` · `/sections` 에서 잠긴 페이지 섹션 제외, 페이지에 `access_level` · `noindex: true`
- [x] `POST /public/site/{slug}/pages/unlock`(2시간 열람 토큰, 분당 10번) · `GET /public/site/{slug}/page-sections?page_key=`(회원 토큰 또는 `X-Page-Access`, 캐시 안 함)
- [x] 관리자 페이지 설정 기본 탭 '접근 권한'(누구나 · 회원만 · 비밀번호, 회원 기능 꺼짐 · 잠글 수 없는 페이지 안내), 목록 · 제목 옆 표시
- 기획서: `docs/CMS_Page_Content_Plan_v2.0.md` PM-02 · E-1 · E-2
- **테스트:** backend 기본값 · 비밀번호 저장(해시 · 기록) · 필수 · 길이 · 유지 · 공개로 지우기 · 홈 · 게시판 페이지 거부 · 회원 기능 · 잘못된 값 · 다른 사업체 · 인증, 공개 데이터에서 제외 · noindex, 비밀번호 틀림 · 열람 · 비밀번호 변경 시 토큰 무효 · 다른 페이지 토큰 거부 · 회원만(회원 · 관리자 토큰 · 다른 사업체 회원 · 회원 기능 꺼짐), 숨긴 페이지 404 / admin 비밀번호 필수 · 길이 · 유지 · 회원 기능 꺼짐 · 잠글 수 없음 · 서버 오류 칸 · 목록 표시

### T-306: 홈페이지 잠금 화면 (테마형 · dyna · 올리바) ✅ (Claude, 2026-12-10)

- [x] 잠긴 페이지는 섹션 대신 공용 잠금 화면(`templates/shared/lock/PageLockGate`) — 비밀번호: 입력 → 열람 토큰을 세션 쿠키(`cms_pa_{slug}__{page}`)에 두고 다시 부름 · 회원만: 로그인돼 있으면 회원 토큰을 세션 쿠키(`cms_pm_{slug}`)에 두고 다시 부름, 아니면 로그인 안내(돌아올 주소 포함). 같은 토큰으로 거절되면 다시 부르지 않음
- [x] 서버(`lib/pageAccess.loadLockedPage`)가 쿠키 토큰으로 `/page-sections` 를 받아(캐시 안 함) 사이트 섹션에 넣고 평소처럼 그림 — 테마형 `[...page_path]` · 코드형 `codeRoute`. 코드형 Template 은 `locked` 면 사진 없는 상단 + 잠금 화면만(샘플로 채우지 않음)
- [x] 사이트맵 · 검색 제외는 서버가 잠긴 페이지에 `noindex` 를 주므로 기존 규칙 그대로
- **테스트:** client 토큰 없음 · 열람 토큰 헤더 · 회원 토큰 · 거절 상태 · 쿠키 이름, 비밀번호(빈 값 · 틀림 · 많이 틀림 · 성공 → 쿠키 · 새로고침), 회원만(로그인 안내 · 로그인 상태 · 같은 토큰 재시도 안 함 · 권한 없음 · 회원 기능 꺼짐), 테마형 잠금 · 열림, 코드형 잠금 · 열림, 올리바 · dyna 잠금 자리

---

## Phase 28: 코드형 템플릿 자유 구성 · 데이터 연결 (2026-12-10 사용자 결정)

> **결정:** 판매는 코드형 템플릿 중심 — "테마형은 당장 판매 안 할 거 같아. 코드형에 블록을 마음대로 추가 삭제하고 데이터 연결도 됐으면 좋겠는데". 템플릿을 바꾸면 이전 템플릿 블록은 보관하고 새 템플릿 처음 구성으로 시작(전환 규칙 제안 승인). 테마형 기능은 그대로 둔다.
> **기획:** 관리자 기획서 11.12 · 페이지 · 콘텐츠 기획서 PM-04 · PM-05 '코드형 템플릿 블록 연결' · G-9 · G-10
> **진행:** T-307(DB · 기존 사업체 데이터 채우기, **머지 전 사용자 확인**) → T-308 → T-309 → T-310 (CI 통과 시 머지)
>
> **시작 안내 (다음 사람):** 기본 페이지 그리기는 `apps/client/templates/shared/resolveSections.ts`(지금 매니페스트 자리 ↔ n번째 섹션 짝짓기). 블록 종류 목록 · 더하기 · 지우기는 `app/services/section_manage.py`(`addable kinds` · `LINKED_SECTION_TYPES` · `add_section` · `delete_section` · `duplicate_section`), 템플릿 전환은 `app/services/template.py`(`apply_template` · `copy_sample_sections` · `rollback_template`). 데이터 연결은 `app/services/data_binding.py`(`WIDGETS` — 지금 section_type 으로만 찾음)와 admin `components/design/DataConnectionPanel.tsx`.

### T-307: 기본 페이지 자유 구성 ① 백엔드 · 템플릿별 구성 보관 ✅ (Claude, 2026-12-10) — ⚠ DB · 데이터 변경, 머지 전 확인

- [x] `sections.template_code` · `archived` (마이그레이션 0084) — 코드형 템플릿이 만든 섹션은 그 코드, 테마형 · 연결 섹션은 비움. 보관 = `archived` + `deleted_at`(어디에도 안 보임, 고객이 지운 섹션과 구분). 기존 데이터: 코드형 사업체의 그 템플릿 종류 섹션에 코드 채움
- [x] 기존 사업체 정리 `scripts/fill_code_sections.py`(`code_layout.fill_tenant`, **배포 때 한 번**) — 예전 홈페이지가 샘플로 그리던 자리 · 빈 칸을 섹션 · 샘플 값(`is_sample`)으로, 자리 순서 · 연결 섹션 위치 그대로, 자리 밖 같은 종류는 숨김으로 맨 뒤, 템플릿이 안 그리는 섹션은 보관. 초안이 공개본과 같던 페이지는 바로 발행, 고치던 초안이 있던 페이지는 초안에만. 운영 체크리스트에 추가
- [x] 기본 페이지 블록: 홈은 템플릿의 모든 블록(`code_home_kinds`), 서브 페이지는 직접 페이지와 같은 블록 — 샘플 값, `template_code`. 상단 제목 띠 · 게시판 · 예약 · 최신 공지는 더하지 않음. 지우기는 `SUB_HERO` · `BOARD` · `RESERVATION` 막음(422). 복제는 배치(layout)까지 맞춰 · 코드 그대로. 순서는 기존 `PATCH /sections/order`. 요금제 한도 · FREE/BASIC 고정 그대로
- [x] `POST /sections/reset {page_key}` [기본 구성으로 되돌리기] — 그 페이지 템플릿 섹션은 휴지통, 샘플 구성으로(연결 섹션은 그 뒤), 테마형 · 직접 페이지 400, 고정 요금제 422. `GET /sections/limits` 에 `can_reset`
- [x] 템플릿 전환: 새 템플릿이 안 그리는 섹션 보관 → 그 템플릿 보관본 되살림(숨김 그대로) → 그 템플릿 섹션이 없는 샘플 페이지만 샘플 구성으로. 샘플로 교체는 되살리지 않고 전체 샘플(보관본은 남김). 되돌리기(롤백)는 보관 · 되살림까지 반대로. `GET /templates/{id}/switch-impact` — 보관 · 되살림 블록 수 · 처음 구성으로 시작하는 페이지 수(T-308 확인 창)
- [x] 페이지 버전 되돌리기: 다른 템플릿을 쓰던 때 버전은 409 '그 템플릿으로 바꾸면 그때 구성이 돌아와요'(지금 페이지가 비지 않게). 버전 스냅샷 모양은 그대로(헛버전 없음), 다시 만드는 섹션은 지금 템플릿 코드. 페이지 복제 · 섹션 복제가 코드 복사
- 공개 데이터 · 관리자 목록 · 초안 · 발행본은 보관 섹션이 `deleted_at` 이라 기존 조회 그대로 빠진다 (조회 코드 변경 없음). 템플릿 전환은 원래대로 모든 페이지 자동 발행
- **범위 밖 (T-308):** 홈페이지는 아직 매니페스트 자리 짝짓기로 그림 — 정리 스크립트 뒤엔 자리마다 섹션이 있어 화면 그대로, 새로 더한 블록 · 순서는 T-308 뒤 보인다
- **테스트:** backend `test_code_layout.py` 19 (첫 적용 코드, 올리바 → dyna → 올리바 보관 · 되살림 · 지운 블록 · 숨김, 전환 영향 수, 롤백, 샘플로 교체 뒤 보관본 남음, 연결 섹션 유지, 홈 · 서브 페이지 블록 목록 · 잘못된 블록 400, 샘플 값 블록 추가, 지우기 막힘 · 허용, 복제, 고정 요금제, 되돌리기 인증 · 구성 · 연결 섹션 · 테마형 400, 정리 스크립트 자리 · 빈 칸 · 연결 위치 · 보관 · 남은 같은 종류 숨김 · 테마형 그대로, 버전 되돌리기 거부 · API 409) + 기존 3개 새 규칙으로 고침(전체 backend 2700). 마이그레이션 0084 올림 · 내림 · 올림(테스트 DB)

### T-308: 기본 페이지 자유 구성 ② 관리자 · 홈페이지 ✅ (Claude, 2026-12-10)

- [x] 홈페이지: 기본 페이지도 사업체 섹션을 관리자 순서대로 (`resolveSections` — 직접 페이지와 같은 길), 숨김 빼고. 그 페이지에 템플릿 섹션이 하나도 없을 때만 샘플(매니페스트 자리 순서, 연결 섹션은 뒤). 빈 칸을 샘플로 채우던 것 없앰(정리 스크립트가 채워 둠)
- [x] 관리자 섹션 목록: [기본 구성으로 되돌리기] 버튼(`can_reset` 일 때) · 확인 창(`ResetSectionsDialog`). 블록 추가 타일 · 삭제 · 복제 · 끌어서 순서는 기존 화면이 서버 `addable_types` · `deletable_types` 를 그대로 따라 코드형 기본 페이지에도 됨
- [x] 템플릿 적용 확인 창: `switch-impact` 로 보관 블록 수 · 되살아나는 구성 · 처음 구성으로 시작하는 페이지 수 · '콘텐츠 · 게시판 글 · 사업체 정보는 그대로'
- [x] 홈페이지 편집 모드: 코드형에도 섹션 위/아래 · 숨기기 (`CodeSectionControls` — 편집 모드일 때만 섹션 맨 바깥 `data-section-root` 에 테마형 표식을 달고 테마형 컨트롤을 띄움, `display: contents` 감싸개는 첫 요소에). 위/아래 이동은 섹션 사이 휴대폰 숨김 표식을 건너뜀
- [x] 템플릿 미리보기(코드형): 바꾸면 보일 모습 — 그 템플릿이 그리는 지금 섹션 + 그 템플릿을 쓰던 때 보관본, 없으면 샘플. 테마형 미리보기는 그대로
- [x] dyna 홈: 히어로가 본문 내내 sticky 라 위치 · 배경 없는 블록(서브 페이지 블록)이 그 밑에 깔리던 것 — 홈 본문 섹션 기본 `position: relative` · 배경(명시도 0, 섹션 자체 값이 이김)
- **테스트:** client `templateEngine` 규칙 4개 새로 씀(관리자 순서 · 빈 칸 그대로 · 같은 종류 여러 개 · 숨김, 샘플 대체 · 연결 섹션 뒤), `codeSectionControls` 5(편집 모드 · contents 감싸개 · 표식 건너뛰어 이동 · 저장 순서 · 끝나면 표식 지움 · 샘플 제외), admin 되돌리기 3 · 적용 확인 안내 2, backend 미리보기 2. 전체 client 1129 · admin 1185 · backend 관련 49 (Node 22)
- **실제 화면:** 개발 DB 0084 · 정리 스크립트(test-tenant 보관 3 · 만든 섹션 1 · 채운 칸 1 · 홈 다시 발행) 뒤 브랜치 서버(8001 · 3007)에서 홈에 사진 모음 블록 추가 → 메인 비주얼 다음으로 → 발행 → 1440 · 390 그 순서로 보임 · 가로 넘침 없음 · 히어로 겹침 고친 뒤 확인. 지금 main 서버(3000)와 섹션 높이 · 위치 · 배경 같음. 확인 블록 지우고 순서 되돌려 발행

### T-309: 템플릿 블록 데이터 연결 ① 백엔드 (DB 변경 없음) ✅ (Claude, 2026-12-10)

- [x] 연결 블록 `data_binding.CODE_WIDGETS` — **(템플릿 코드, 섹션 종류, layout)** → 위젯 14곳(PM-05 표). 자리 key 는 템플릿 목록 칸 이름 그대로(연결 결과를 그 목록 칸 JSON 에 넣어 템플릿 화면은 그대로), 블록마다 개수 상한(`max_limit`, 대표 메뉴 6 · 메뉴판 24 등), 출력 방식 없음. 처음 추천 매핑에 코드형 자리(이름 · 이탈리아어 이름 · 소제목 · 글 · 사진 설명)
- [x] 위젯 찾기를 섹션 종류 하나에서 `widget_for(종류, 템플릿 코드, layout)` 로 — 데이터 연결 탭 · 저장 · 미리보기 · 공개 데이터 · 원본 경고 · 연결 해제(복사) · 발행 전 검사가 모두 같은 위젯. 공개 데이터는 지금 템플릿 코드로, 섹션 행은 `template_code` + layout 칸으로
- [x] 지금 템플릿이 그 블록을 연결 블록으로 모르면 연결 설정은 남기고 직접 입력 값 (템플릿 전환으로 보관됐다 돌아오면 연결 그대로)
- [x] [데이터 연결] 탭 응답 위젯에 `max_limit`
- **테스트:** backend `test_code_data_binding.py` 11 (등록 14곳이 샘플 목록 칸과 맞음, 탭 · 자리 · 상한, 올리바 대표 메뉴 연결 → 목록 칸 · 다른 칸 그대로 · 출력 방식 저장 안 함, 상한 넘김 400, 필수 자리 400, 등록 안 된 블록 연결 불가, dyna 서비스 카드, 연결 해제 복사, 전환 뒤 돌아와도 연결, 모르는 블록은 직접 입력 값, 발행 전 검사 필수 자리 오류) + 기존 데이터 연결 · 무결성 · 번역 22 그대로. 전체 backend 2713

### T-310: 템플릿 블록 데이터 연결 ② 관리자 · 홈페이지 ✅ (Claude, 2026-12-10)

- [x] 디자인 편집기 [데이터 연결] 탭이 코드형 블록에도 — 표시 개수는 블록 상한까지(`widget.max_limit`, 처음 값 min(6, 상한)) · '표시 개수 (최대 N개)', 출력 방식은 숨김(블록에 없음), 연결할 수 없는 블록 안내에 코드형 목록 블록
- [x] 연결로 채우는 칸 `bound_keys` — 서버가 관리자 섹션 응답(`GET /sections` · 하나)과 공개 섹션(연결 결과를 넣을 때)에 붙인다. 직접 입력으로 돌리면 빈 목록
- [x] 관리자 섹션 폼(`GenericForm`): 연결한 목록 칸은 편집기 대신 안내('콘텐츠에 연결돼 있어 여기서 고칠 수 없어요 — [데이터 연결] 탭에서') · 저장에서 뺌
- [x] 홈페이지 편집 모드: 연결한 칸의 목록 글자(`TemplateListText`) · 사진 변경 버튼(`ImageEditButtons`) · 글자(`TemplateText`)를 잠금, 섹션 컨트롤에 '🔗 콘텐츠에 연결됨' 배지(코드형 · 테마형)
- [x] 처음 추천 매핑에서 소제목 · 메타 자리는 비움 (요약이 설명과 겹쳐 두 번 나오던 것)
- **테스트:** backend `bound_keys` 2(관리자 목록 · 하나 · 공개 · 다른 섹션 빈 목록, 직접 입력이면 풀림) + 발행본 = 공개 섹션 비교에서 `bound_keys` 제외, client 잠금 2(목록 글자 · 사진 버튼) · 배지, admin 폼 잠금 · 저장 제외 1 · 패널 상한 · 출력 방식 없음 · 안내 2. 전체 backend 2715 · client 1131 · admin 1188 (Node 22)
- **실제 화면:** 개발 DB test-tenant(dyna) 홈 서비스 카드 ← '팀 · 의료진 소개' 콘텐츠 연결 · 발행 → 1440 · 390 카드 3장이 템플릿 디자인 그대로 · 넘침 없음(사진 없는 항목은 템플릿 그라데이션). 확인 뒤 연결 지우고 다시 발행

## Phase 29: 범용 템플릿 정리 · 판매 목록 (2026-12-11 사용자 결정)

> **결정:** "병원 템플릿이 아니야. hospital 이란 이름부터 바꿔줘. 범용으로 사용할 수 있게 다른 폴더도 다 바꿔줘. 업종을 구분하는 이름은 사용하지 말아줘" — 템플릿 코드 · 폴더 이름에 업종 단어를 쓰지 않고(업종은 `template_type` 으로만), hospital-a 는 범용(GENERAL). 고객 템플릿 목록에서 테마형 숨기기 · 올리바 화면 확인(Phase 28 후속)도 함께.
> **진행:** T-313(이름, **DB 데이터 변경 — 머지 전 사용자 확인**) → T-312 → T-314a~f(바뀐 목업 디자인 · 회사 · 회원 페이지) → T-311
>
> **시작 안내 (다음 사람):** 이름 규칙은 `tests/test_template_samples.py::TestTemplateNames` 가 막는다. 새 코드형 템플릿은 브랜드형 이름(`TPL_{이름}` · 폴더 `{이름}`)으로.

### T-313: 템플릿 이름에서 업종 빼기 ✅ (Claude, 2026-12-11) — ⚠ DB 데이터 변경, 머지 전 확인

- [x] `hospital-a` → **`dyna`**(`TPL_DYNA`, '다이나', 업종 GENERAL), `restaurant-oliva` → **`oliva`**(`TPL_OLIVA`, '올리바', 업종 RESTAURANT 그대로) — 클라이언트 템플릿 · 라우트(`tpl-dyna` · `tpl-oliva`) · 이미지(`public/templates/dyna` · `oliva`) · 백엔드 샘플 JSON · 시드 · 테스트 파일 이름 · 문서
- [x] 목업 폴더 `hospital-dental` → `luma`, `franchise-landing` → `vela`, `corporate-platform` → `atlas`, 로컬 전용 `hospital-obgyn` → `mira`(커밋 안 함 그대로)
- [x] 마이그레이션 0085 — 사업체 데이터에 저장된 템플릿 코드 · 샘플 이미지 주소를 모든 글자 · JSON 칸에서 바꿈(`audit_logs` 제외), 템플릿 이름 · 설명 · 업종. 내리면 원래대로
- [x] 슈퍼 어드민 시작 템플릿: 다이나는 범용이라 고른 업종을 바꾸지 않음
- 이미 지난 마이그레이션(0017 · 0084)의 옛 이름은 그대로 둔다(새 DB 에서도 0085 가 바꿈)
- **테스트:** backend 이름 규칙 4(코드 · 폴더에 업종 단어 없음 · 다이나 범용) + 이름 바뀐 기존 테스트, superadmin 시작 템플릿 1 고침. 0085 올림 · 내림 · 올림(개발 DB 복사본 — 템플릿 2 · 섹션 362 · 옛 주소 0). 브랜치 서버(8007 · 3007) test-tenant 홈 `tpl-dyna` · 이미지 `/templates/dyna/` 깨짐 0, 올리바 미리보기 깨짐 0

### T-312: 고객 템플릿 목록에서 테마형 숨기기 (DB 변경 없음) ✅ (Claude, 2026-12-11)

- [x] 관리자 템플릿 화면은 코드형만(`sellableTemplates`) — 지금 쓰는 테마형은 남김. 테마형 6종이 썸네일 없이 '미리보기 없음' 으로 보이던 것도 사라짐
- [x] AI 템플릿 추천 후보는 코드형만 (`ai_template.recommend_templates`)
- [x] 업종 탭 결과가 비면 '이 업종 템플릿은 준비 중이에요. [전체] 탭이나 범용 템플릿을 확인해 주세요.'
- [x] 목록 API(`GET /templates`) · 테마형 적용 · 슈퍼 어드민 템플릿 관리는 그대로 (E2E · 기존 사업체 되돌리기가 씀). 다시 팔 때는 `sellableTemplates` 조건과 추천 필터만 푼다
- **테스트:** backend 추천에서 테마형 제외 1(후보 픽스처를 코드형으로), admin `sellableTemplates` 2 · 뷰어 화면 목업을 코드형으로, E2E 시나리오 15 추천 개수를 판매 후보 수(최대 3)로. 전체 admin 1190 (Node 22)

### T-314: 바뀐 목업 디자인(DYNATECH) 다이나에 적용 — 회사 · 회원 페이지까지 (2026-12-11 사용자 결정)

> **결정:** "회원 화면도 포함하고 파랑으로 진행해줘" — 목업 `docs/mockups/design-templates/dyna`(기업형 · 파랑 #0064ff · DYNATECH 로고 · 34페이지)를 다이나에 옮긴다. Phase 25 의 '청록 유지' 는 이번에 파랑으로 바뀜.
> **방식:** 회사 페이지 블록(`corp-*`)은 `CONTENT_BLOCK` 의 `layout` 종류로 더한다(백엔드는 `section_manage.py` 블록 종류 목록만, DB 마이그레이션 없음). 글이 쌓이는 페이지는 `BOARD` · `CONTENT_LIST` 연결. 편집 문구는 하나 — 목업 PC 문구를 기본값으로.
> **기존 페이지:** `business` 는 새 '사업분야' 로, `consult` · `reservation` 은 메뉴 밖 페이지로 남김(지우지 않음).

#### T-314a: 공통 · 홈 ✅ (Claude, 2026-12-11)
- [x] 색(파랑 #0064ff) · 글꼴(Archivo + Pretendard, Typekit 뺌) · 표식 로고 · 홈 사진 · 첫 슬라이드 영상 교체
- [x] 헤더: 하위 메뉴 드롭다운 + 회원 아이콘 + 전체 메뉴(브랜드 · 메뉴 카드 · 고객 상담 카드). 언어 선택은 다국어 기능이 없어 뺌
- [x] 푸터 제목 · [온라인 문의] 버튼, 숫자 카드 숫자 검정, 넓은 화면 서브 탭 고정, 홈 샘플 문구(DYNATECH PC 문구)
- 홈 블록 종류는 그대로(목업 data-sect = 기존 `STATS`). DB 변경 없음 — 템플릿 기본 색은 시드를 다시 돌리면 바뀜
- **테스트:** client 기업형 스타일 4(토큰 · 글꼴 · 헤더 · 서브 탭) · 전체 메뉴 열고 닫기 · 드롭다운 · 메뉴 테스트 갱신, backend 샘플 제목. 전체 client 1135 (Node 22) · 빌드 · 1440/390 브라우저 확인

#### T-314b: 회사소개 6 ✅ (Claude, 2026-12-11)
- [x] 회사개요 · CEO 인사말 · 연혁 · 비전·핵심가치 · 조직도 · 오시는 길 — 상단 메뉴 '회사소개' 아래 6쪽(하위 탭 · 드롭다운 · 메뉴 파일)
- [x] 회사 블록 9종(`CONTENT_BLOCK` layout): `corp-stats` 숫자 카드 · `corp-profile` 회사 정보 표 · `corp-cards` 사진 카드 · `corp-cta` 안내 배너 · `corp-greeting` 대표 인사말 · `corp-values` 아이콘 카드 · `corp-statements` 미션·비전 · `corp-org` 조직도 · `corp-location` 거점 안내·지도. 공통 설정 `head_style`(sub) · `tone`(alt). 다른 페이지 · 직접 만든 페이지에도 넣을 수 있음
- [x] 목업 SCSS(`sub/_corporate-*` · `_corp-*`)를 그대로 옮김. 목업이 JS 로 바꾸던 모양(표 → 카드, 인사말 PC 모양)은 CSS 로 — 휴대폰은 표를 항목 · 내용 한 줄씩
- 연혁은 기존 `HISTORY_TIMELINE`(목업 PC 화면) 그대로, 브랜드 이름만 DYNATECH. 오시는 길은 거점 카드(여러 곳) + 지도 — 첫 거점의 주소 · 대표전화 · 주차는 사이트 공통 설정 값(T-125-F 와 같게, 비었으면 샘플)
- 아이콘은 Remix Icon 이름(`icon_class`) — 축소본에 없는 이름은 안 보임. 공용 `templates/shared/blockParts.tsx`(올리바에서 옮김)
- DB 변경 없음. 기존 회사소개 블록(media-row 등)은 샘플에서 빠져 '블록 추가' 목록에서는 안 보이지만, 이미 넣은 사업체 화면은 그대로 그린다
- **테스트:** client 회사 블록 8 · 서브 페이지 · 메뉴 테스트 갱신, backend 회사 페이지 3. 전체 client 1143 · admin 1190 (Node 22) · 1440/390 브라우저 확인

#### T-314c: 사업소개 4 ✅ (Claude, 2026-12-11)
- [x] 사업소개 · 제품·서비스 · 기술력·경쟁력 · 인증 및 특허 — 상단 메뉴 '사업분야' 아래 4쪽
- [x] `corp-cards` 확장: 점 목록(points) · 사양 상자(specs) · 링크 두 개 · `card_style: wide`(2칸 큰 카드) · `filter: true`(꼬리표 거르기 탭, 편집 중엔 모두 보임). `corp-values` 에 `card_style: steps` · 작은 글(label)
- [x] 새 블록 `corp-table`(칸 이름 + 줄 — 휴대폰 표, 넓은 화면 번호 카드) · `corp-badges`(인증 · 특허 카드)
- 예전 사업영역 블록(page-intro · split-story · milestone-split · banner-split · criteria-cards · value-circles)은 샘플에서 빠짐 — 이미 넣은 사업체 화면은 그대로 그린다
- **테스트:** client 회사 블록 +6 · 사업 페이지 구성, backend 사업 페이지 1, E2E 여러 줄 편집을 CEO 인사말로

#### T-314d: 포트폴리오 3 + 홍보센터 3 ✅ (Claude, 2026-12-11)
- [x] 주요 실적 · 프로젝트·납품 사례 · 고객사·파트너 / 공지사항 · 회사소식·뉴스 · 자료실 — 상단 메뉴 '포트폴리오' · '홍보센터'(공지사항 페이지 이름을 홍보센터로, 하위 탭 '공지사항')
- [x] 새 블록 `corp-mix`(분야별 비중 — 넓은 화면 도넛, 휴대폰 막대, 레퍼런스 번호 카드) · `corp-partners`(묶음 + 이름 · 로고 카드) · `corp-downloads`(총 건수 · 자료명 거르기 · 내려받기). `corp-cards` 에 status(✓ 진행 상태) · story(도전 과제 · 솔루션 · 성과)
- 파트너 샘플은 목업의 실제 기업 이름 · 로고 대신 **가상의 회사 이름** (판매 템플릿 샘플에 실제 상표를 쓰지 않음)
- 회사소식 · 자료실은 고칠 수 있는 블록(카드 · 목록). 글이 계속 쌓이면 게시판 연결 블록(`BOARD_LATEST` · `CONTENT_LIST`)을 더해 쓸 수 있음. 공지사항은 기존 게시판 그대로. 목업의 뉴스 쪽 번호(1 · 2 · 3)는 실제 쪽이 없어 넣지 않음
- **테스트:** client 회사 블록 +3 · 메뉴 · 하위 탭 갱신, backend 포트폴리오 · 홍보센터 1. 1440/390 브라우저 확인

#### T-314e: 고객지원 3 + 샘플 정리 ✅ (Claude, 2026-12-11)
- [x] 문의하기 · 자주 묻는 질문 · 채용정보 — 상단 메뉴 '고객지원'. 새 블록 `corp-inquiry`(문의 폼 → 방문자 문의 API, 회사명 · 유형은 본문 앞, 개인정보 동의 기록 · 상담 카드 대표전화는 공통 설정) · `corp-faq`(details 로 펼침) · `corp-jobs`(채용 공고)
- [x] 샘플 정리: 옛 브랜드 이름 없음. 샘플 버튼 · 카드 링크는 실제 페이지로 — 새 링크 형식 **`page:{페이지 키}`**(예: `page:inquiry`, 2026-12-11 사용자 결정 "page:inquiry 형식도 허용해서 진행해줘"). 저장 검사(backend `link_settings` · 관리자 `linkError`)가 받고, 다이나 홈페이지가 사업체 주소 · 고객 도메인 · 미리보기에 맞는 주소로 바꾼다(`templates/shared/pageLinks.ts`, 없는 페이지면 `#`). 편집 모드에서는 바꾸지 않는다(목록 글자를 고치면 목록 전체를 저장하므로). 샘플의 모든 링크가 저장 검사를 통과하는지 backend 테스트가 막는다
- [x] 상담 · 예약 게시판은 메뉴 밖 페이지로 남김(지우지 않음 — 주소로는 열림, 블록 추가로도 쓸 수 있음). 푸터 · 전체 메뉴 문의 버튼은 문의하기 페이지로
- 데이터 연결(Phase 28): 새 블록 corp-cards · corp-faq · corp-downloads · corp-jobs 에 연결 위젯 추가, 옛 area-rows · photo-gallery · criteria-cards 연결은 이미 넣은 사업체를 위해 남김(`LEGACY_CODE_LAYOUTS`)
- 목업의 첨부 파일 칸은 방문자 파일 올리기 기능이 없어 넣지 않음. 휴대폰 번호만 받음(문의 API 규칙)
- **테스트:** client 고객지원 4(문의 폼 보내기 · 검사 포함), backend 고객지원 · 메뉴 1

#### T-314f: 회원 화면 ✅ (Claude, 2026-12-11) — 코드 변경 없음, 확인만
- [x] 로그인 · 회원가입 · 소셜 가입 · 아이디/비밀번호 찾기 · 비밀번호 재설정 · 마이페이지 · 탈퇴 — 목업 회원 화면 마크업 · 스타일(`sub/_member-form` · `_mypage` · 게시판 폼)이 바뀌지 않았고 이미 공용 회원 화면(`shared/styles/member`)과 같다. 새 색 · 글꼴(T-314a 토큰)과 새 헤더 · 푸터가 그대로 적용됨을 1440 브라우저에서 목업 login · join 과 나란히 확인
- 개발 DB 시험 사업체는 템플릿 색이 저장돼 있어 시드를 다시 돌려야 파랑으로 보인다 (`scripts/seed.py` — 템플릿 행만 갱신)

### T-311: 올리바 화면 확인 (Phase 28 후속) ✅ (Claude, 2026-12-12)

- [x] 시험 사업체(올리바)로 블록 추가 · 삭제 · 이동 · 데이터 연결 · 템플릿 전환 보관 · 되살림 · 되돌리기 1440 · 390 확인, 문제 있으면 고침. 확인 뒤 만든 사업체만 지움 — 모두 동작, 깨진 이미지 · 가로 넘침 0
- [x] 고친 것 (2026-12-12 사용자 "다 고쳐줘"):
  1. [기본 구성으로 되돌리기] 가 콘텐츠 데이터를 연결한 블록까지 휴지통으로 보내던 것 → 남겨 처음 구성 뒤에 둔다(`code_layout.kept_on_reset`), 확인 창 문구도
  2. 메뉴 이름 끝 '†'(제안 메뉴)가 사업체 섹션에서는 큰 글자 그대로 → `TemplateListText` `markClass` 로 평소엔 작은 표시(`oliva-mark`), 고칠 때는 원문
  3. 데이터 연결 추천 매핑이 '가격' 자리에 '가격 안내' 칸을 못 잇던 것 → 자리 이름으로 시작하는 칸이 하나면 추천
  4. 메뉴판 묶음이 하나뿐이면 넓은 화면 오른쪽이 비던 것 → 그 줄은 한 칸 전체, 메뉴를 두 칸으로(`oliva-alacarte__row--single`). 샘플(묶음 4)은 그대로
  5. 페이지 관리 섹션 순서를 키보드로 바꿀 수 없던 것 → `KeyboardSensor`(핸들에서 Space · ↑↓ · Space)
- 개발 DB: 템플릿 정의가 T-314 이전이라 다이나 퀵메뉴가 청록 → `seed.py` 다시 실행 · 홈페이지 캐시 비움(코드 변경 없음). 시드는 캐시를 비우지 않으니 운영 배포 때 유의
- **테스트:** backend 되돌리기 연결 블록 유지 2 · 추천 매핑 1, client `markClass` 1, admin 되돌리기 문구. 브라우저(브랜치 서버 8100 · 3100 · 3101) 1440 · 390 — 키보드 이동 · 가격 추천 · † 표시 · 한 묶음 두 칸 · 되돌린 뒤 연결 메뉴 3개 그대로

### T-315: CI E2E 홈페이지 서버 멈춤 조사 — 기록 남기기 (2026-12-12 사용자 "그렇게 해줘") ✅ (Claude, 2026-12-17)

> **증상:** #282 머지 뒤 CI E2E 가 가끔 실패 — 다이나로 바꾼 직후 홈페이지 서버(`next start`)가 30초 넘게 아무 요청에도 답하지 않는다(사진 최적화 · `movie.mp4` · 다음 페이지 문서까지). 백엔드는 정상. 로컬(Mac · Linux 브라우저, Linux 서버 CPU 4개)로는 재현 안 됨 — 긴 실행 중에 쌓이는 무언가로 보임.
> **이미 한 것 (#283):** 시나리오 13 시간 120초(시간 초과 시 템플릿 되돌리기가 못 돌아 뒤 시험이 연달아 실패하던 것), 시나리오 22 페이지 이동은 문서 준비까지만.

- [x] CI E2E 에 홈페이지 서버 출력 파일(`client.log`) · 5초마다 응답 시간 · node CPU · 메모리 기록(`client-watch.log`) — robots.txt(고정 파일) · 로그인 화면(그리기)을 나눠 재 서버 전체 멈춤인지 그리기만 느린지 가른다
- [x] E2E 자료(`e2e-report`)는 성공해도 올림 — 재시도로 통과한 흔들림도 보이게
- [x] 다음에 멈추면 기록으로 원인 찾아 고치기 — 2026-12-12 PR #286 에서 다시 실패(시나리오 13, `page.goto` 30초). 기록: 실패 동안 robots.txt · 로그인 화면이 5초마다 0.08초 안에 200 → **서버는 멈추지 않았다**. 그 탭에서는 글꼴 · `/_next/image` 사진 · `movie.mp4` 요청이 끝나지 않아 `load` 를 넘기지 못함(브라우저가 한 서버에 여는 연결 6개를 느린 사진 요청이 차지한 것으로 보임). 시나리오 13 페이지 이동도 22처럼 문서 준비까지만 기다리게 고침 (T-317 PR). 제품 코드는 그대로
  - 같은 날 #287 CI 에서 문서 준비(`domcontentloaded`)까지도 30초 초과 → 문서 · 글꼴 요청 자체가 시작되지 못함, 서버는 계속 정상. 다이나 화면마다 `movie.mp4` 를 받는데 크롬은 영상을 일부 받은 뒤 연결을 연 채 멈추므로, 다이나 탭 여러 개가 브라우저의 홈페이지 연결 6개를 차지한 것으로 판단(#282 다이나 도입 뒤부터 시작된 것과도 맞음). `full-journey` 에서 영상 파일 요청을 막음(방문자 창 포함). 실제 방문자는 탭 하나 · 운영은 HTTP/2 라 해당 없음
- [x] 효과 확인 (2026-12-17): 12-12 이후 CI 82번 중 `page.goto` 시간 초과 0번 — 영상 차단으로 해결. E2E 실패 3번(T-331 · T-328 작업 중)은 화면을 바꾸며 테스트가 옛 화면을 찾던 것으로 같은 브랜치에서 고침. 통과한 25번 중 재시도 1번(12-16 main): 홈페이지 로그인에서 문서만 받고 넣은 이메일이 화면 작동(hydration) 때 지워짐 → `LoginForm` 에 `data-ready`, E2E 3곳이 기다린 뒤 입력

---

## Phase 30: 구글 서치 콘솔 연결 (2026-12-12 사용자 결정 — 고객별 구글 계정 연결)

> **목표:** 콘텐츠 성과 화면의 검색 노출 · CTR(지금 예시 데이터, 계획서 G-5)을 고객 서치 콘솔 실제 숫자로. 고객이 자기 구글 계정으로 권한을 준다(OAuth).
> **운영 전 사용자 할 일:** Google Cloud 프로젝트 · OAuth 동의 화면 · 웹 클라이언트(리디렉션 URI = `GOOGLE_SC_REDIRECT_URI`) · **구글 앱 심사**(`webmasters.readonly` 는 심사 대상, 보통 몇 주). 그 전에는 `SEARCH_CONSOLE_MODE=test`(가짜 데이터) 또는 심사 전 테스트 사용자만
> **기획:** 관리자 기획서 SEO 마법사 '구현 메모 — 구글 서치 콘솔 연결 (T-316)'

### T-316a: 백엔드 — 연결 · 사이트 · 받기 · 성과 화면 ✅ (Claude, 2026-12-12) — ⚠ DB · 로그인(OAuth) 변경, 머지 전 확인

- [x] 설정 `SEARCH_CONSOLE_MODE` · `GOOGLE_SC_CLIENT_ID` · `SECRET` · `REDIRECT_URI` (`.env.example` · 운영 예시)
- [x] DB 0086 `search_console_connections` · `search_console_daily` — RLS, `PURGE_TABLES`
- [x] OAuth: 시작(state Redis 10분 · 1회용) · 콜백(코드 교환 · 구글 이메일 · refresh token 암호화) · 맞는 사이트 하나면 자동 선택, 끊기(구글 반납 · 소프트 삭제 · 숫자 지움)
- [x] 사이트 목록(확인 안 된 사용자 제외 · 홈페이지 포함 사이트 먼저) · 고르기(목록에 있는 것만, 바꾸면 받은 숫자 비움)
- [x] 받기: 합계 · 검색어 · 페이지, 처음 90일 · 그 뒤 앞 4일 겹쳐 덮어쓰기 · 16개월 지난 것 지움. 공용 주소 사이트는 그 사업체 페이지만(정규식). 매일 05:20 Celery, [지금 받기] 분당 3회
- [x] 권한을 거두면 REAUTH_REQUIRED · 실패는 last_error
- [x] 콘텐츠 성과 검색 노출 — 데이터 있으면 실제(노출 · 클릭 · CTR · 노출 가중 평균 순위 · 검색어 TOP 5), 없으면 예시
- [x] 관리자만(콘텐츠 역할은 읽기도 막음) · 변경 기록 3종
- **테스트:** `tests/test_search_console.py` 25 — 주소 · 거르기 3, 연결 · 콜백 실패 · 격리 · 로그인 · 키 없음 8, 사이트 3, 받기 · 다시 받기 · 권한 끊김 · 매일 작업 5, 성과 예시 1, 끊기 2, live(MockTransport) 전체 흐름 · invalid_grant · 코드 교환 실패 3

### T-316b: 관리자 화면 — SEO 화면 연결 카드 ✅ (Claude, 2026-12-12)

- [x] SEO 화면 검색엔진 탭에 '구글 서치 콘솔 연결' 카드 — 상태(연결 안 됨 · 사이트 고르기 · 연결됨 · 다시 연결 필요 · 시험 모드), [구글로 연결] · 사이트 고르기(홈페이지 포함 표시) · [사이트 바꾸기] · [지금 받기] · 마지막으로 받은 때 · [연결 끊기](확인 창). 관리자 · 보기 전용만 보임(보기 전용은 잠김), 운영사 키 없으면 안내만
- [x] 콜백에서 돌아온 `?search_console=connected|error&reason=` 안내 토스트 한 번 · 주소에서 지움, `?tab=analytics` 로 바로 그 탭
- [x] 콘텐츠 성과 검색 노출 카드 — 실제 데이터면 '예시' 표시 없이 검색어 TOP · 받은 때, 예시면 'SEO 화면 연결하기' 바로가기
- **테스트:** Vitest — 연결 카드 9 (`searchConsoleCard.test.tsx`), SEO 화면 4 (`seoSearchConsole.test.tsx`, StrictMode 에서 안내 한 번), 성과 화면 2 추가 (`contentPerformance.test.tsx`). E2E 시나리오 23 — test 모드 연결 → 자동 사이트 → 받기 → 성과 API 실제 숫자 → 끊기

## Phase 31: 병원형 코드 템플릿 luma (2026-12-13 사용자 결정 — 목업 `docs/mockups/design-templates/luma` 이식)

> **목표:** 목업 luma(가상 브랜드 ALBA DENTAL)를 코드형 SCSS 템플릿 `TPL_LUMA` '루마' 로. 업종은 기존 HOSPITAL(DB 구조 변경 없음), 색 · 글꼴은 목업 그대로, GSAP 없이. 이름 · 클래스에 업종을 넣지 않는다(`dental-` → `luma-`)
> **나눔:** a 기본 틀 + 메인 → b 병원 소개 6쪽 → c 진료 19쪽(틀 공유) → d 치료사례 · 커뮤니티 · 기타(후기는 읽기 전용, 메뉴 밖 후기 · 인터뷰 · 칼럼 · 비용 안내 포함). PR 하나씩, 화면 비교 · 테스트 · CI 뒤 머지
> **사진:** `public/templates/luma/1.0.0/SOURCES.md` — 목업 사진 출처 확인 필요, 의료진 2 · 3 은 Unsplash+ 유료

### T-318a: 기본 틀 · 메인 10개 섹션 · 시드 ✅ (Claude, 2026-12-13) — ⚠ 시드로 템플릿 데이터 추가, 머지 전 확인

- [x] 등록: manifest · entry · 경로 `app/(code)/tpl-luma` · manifests · meta · registry, 샘플 JSON(클라이언트 = 백엔드 `TPL_LUMA.json`), `seed.py` TPL_LUMA(HOSPITAL · BASIC)
- [x] 스타일: `[data-template='luma']` 범위 SCSS, CMS 색 토큰 → 목업 변수, Pretendard
- [x] 헤더: 큰 하위 메뉴(마우스 · 닫힘 지연) · 휴대폰 메뉴(Esc · 스크롤 잠금) · 메인은 투명 → 스크롤하면 흰 배경 · 미리보기 띠 아래에서 시작. 언어 선택은 뺌
- [x] 메인: 메인 사진 · 진료 정보 띠(요일별 운영시간으로 오늘 진료 상태) · 병원 소개 · 진료과목 · 의료진(탭 · 좌우) · 공간 둘러보기(끌기 · 진행 막대) · 미디어(유튜브 · 인스타 탭) · 오시는 길(사업체 정보 먼저) · FAQ(분류 탭 순서 · 하나만 펼침) · 예약 안내(전화 · 카카오는 값 있을 때만)
- [x] 푸터 · 퀵메뉴(SNS 설정 있는 것만, 라인 · 위챗 뺌) · 간편예약 창(문의 접수) · 휴대폰 하단 바 · 메인 팝업
- [x] 편집 모드에서만 FAQ 모두 펼침 · 약력은 줄 목록 편집, 관리자 칸 이름 · 배치 이름(`LAYOUT_LABELS`)
- **테스트:** 홈페이지 `lumaTemplate.test.tsx` 18, 백엔드 `test_luma_template.py` 5 · `test_seed_templates.py` 코드 목록

### T-318b: 병원 소개 6쪽 ✅ (Claude, 2026-12-14)

- [x] 페이지: 병원 소개(about, 상단 메뉴 · 탭 이름 '병원 소개 · 진료철학') 아래 의료진(doctors) · 디지털 장비(equipment) · 진료시간·오시는 길(visit) · 치과 둘러보기(tour) · 언론 보도(press)
- [x] 위치 메뉴(목업 sub-top-menu): 홈 · 상위 메뉴 · 하위 페이지를 눌러 펼침(하나만, 바깥 누르면 · Esc 닫힘, 위아래 키), 메뉴 트리에서 지금 묶음을 찾는다. 미리보기 띠 아래로 붙음
- [x] SUB_HERO(머리 글) + 블록 10종: sub-story · sub-values · sub-process(link_page) · sub-cta(화면에 들어오면 사진 · 글 움직임, 편집 · 움직임 줄이기는 그대로) · doctor-profiles(의료진마다, 약력 · 진료 분야는 편집 모드에서 글 한 칸) · equipment(group 으로 탭, 좌우 · Home · End 키) · visit-info(사업체 운영 시간 · 주소 · 주차 먼저) · visit-map · tour-gallery(복사본으로 끝없이, 편집 중엔 원본만) · detail-list
- [x] 서브 페이지 감싸개 `.luma-sub-page`(display: contents) — 목업 sub.scss 전체 이식(진료 · 게시판 쪽 스타일은 T-318c · d 에서 사용), 서브 페이지 오시는 길 바로가기는 visit 페이지로
- [x] 관리자 칸 이름 · 목록 칸, 배치 이름 10개, 사진 lounge · consult · 장비 그림 6개(SOURCES.md)
- **테스트:** 홈페이지 `lumaSubPages.test.tsx` 13, 백엔드 `test_luma_template.py` 3 추가

### T-318c: 진료 19쪽 (틀 공유) ✅ (Claude, 2026-12-14)

- [x] 페이지: 심미치료(cosmetic) · 임플란트(implant) · 교정치료(ortho) · 일반진료(general) 상단 메뉴 4개 + 하위 진료 15쪽 (목업 메뉴 이름 · 순서 그대로, 탭 이름 '…안내')
- [x] 같은 틀 3블록: treatment-guide(사진 · 제목 · 상담 링크 + 개념도 · 확인할 점) · treatment-options(묶음 안내 페이지만, 페이지 키로 연결 · 숨긴 페이지 카드는 빠짐) · treatment-process(STEP 번호 · 주의 사항 줄 목록 · 안내 글) + 예약 안내 띠
- [x] 샘플 글은 목업에서 그대로 뽑아 옴(19쪽), 메인 진료과목 카드는 진료 페이지로(`page`)
- [x] 관리자 칸 이름 · 목록 칸 · 주의 사항 여러 줄, 배치 이름 3개, 사진 3장 · 개념도 4개(SOURCES.md)
- **테스트:** 홈페이지 `lumaTreatmentPages.test.tsx` 7, 백엔드 `test_luma_template.py` 4 추가

### T-318d: 치료사례 · 커뮤니티 · 기타 ✅ (Claude, 2026-12-14)

- [x] 상단 메뉴 치료사례(cases) · 커뮤니티(notice, 탭 이름 '공지사항') + 커뮤니티 아래 FAQ · 미디어룸 · 온라인 예약·상담, 메뉴 밖 치료 후기 · 의료진 인터뷰 · 건강정보·치과 칼럼 · 비급여 진료비·제증명 (목업 이름 그대로)
- [x] 카드 게시판 story-board(치료사례 · 후기 · 미디어룸) — 분류 버튼(글의 분류에서) · 검색 · 쪽 나누기, 글 화면은 상세 주소 `/{페이지}/{id}`. 후기는 글쓰기 없이 읽기 전용 샘플 글
- [x] 페이지 `detail: true` (공용 타입 · codeRoute) — 게시판이 아닌 페이지도 상세 주소를 받는다
- [x] 공지사항은 공지 게시판(BOARD notice, 샘플 12개), FAQ 검색 · 분류(faq-search), 온라인 예약(reservation-form → 예약 문의 RESERVATION · 희망일)
- [x] 서브 페이지 · 상단 [예약·상담]은 온라인 예약 페이지로 (메인 · 하단 · 모바일 바는 메인 예약 섹션 그대로)
- [x] 관리자 칸 이름 · 글 목록 칸 · 진료 항목 여러 줄, 배치 이름 3개, 후기 그림 4개(SOURCES.md)
- **테스트:** 홈페이지 `lumaCommunityPages.test.tsx` 12 · 상세 주소 `boardRoute.test.tsx` 3, 백엔드 `test_luma_template.py` 4 추가
- 목업과 다른 점: 공지사항 목록 · 글 화면은 공용 게시판 모양(실제 공지 글과 연결). 목업의 개인정보처리방침 · 문의 페이지는 사이트 공용 약관 화면 · 상담 문의를 쓴다

---

## Phase 32: 관리자 QA 수정 (2026-12-14 사용자 결정 — `docs/qa/관리자-45항목-QA-결과-2026-12-14.md` · `docs/qa/an/`)

> QA 보고서를 코드와 대조해 실제 문제 7개만 고친다. 오탐(로그인 실패 문구 · domain/status 미구현 · 대시보드 10초 · 개발 서버 Lighthouse · 휴지통 30일은 로컬 Celery beat 꺼짐)은 제외.

### T-319a: 관리자 화면 QA 수정 6개 ✅ (Claude, 2026-12-14)

- [x] 미리보기 404 — 홈페이지에서 로그인하고 들어오면 사업체 주소가 비어 `localhost:3000/preview` 로 열리던 것. 로그인 · refresh · /me 응답에 `tenant_slug`, 관리자가 비어 있으면 채움. 주소를 모르면 404 대신 안내 문구
- [x] 페이지 검색 — 목록에 보이는 주소(`/about`)로도 찾는다
- [x] 공용 Modal — 닫으면(Esc · 닫기) 연 버튼으로 초점을 되돌린다
- [x] 페이지 상세 상단 버튼 — 좁은 화면에서 줄을 바꾼다 (390px 에서 글자가 세로로 쪼개지고 화면 밖으로 밀리던 것)
- [x] 목록 이어 보기 `useBackState` — 전체 글 · 게시판 글 · 콘텐츠 목록의 검색어 · 기간 · 쪽을 뒤로 가기 때만 이어 쓴다 (메뉴로 들어오면 처음 상태)
- [x] 내부 코드 대신 이름 — 섹션 종류(HERO_SLIDER → 메인 비주얼 등, 모든 종류), 샘플 안내의 항목 이름, 변경 기록의 콘텐츠 유형 기록
- **테스트:** 관리자 `useBackState` 2 · `modalFocus` 2 · `authStore` 2 · `previewUrl` 1 · `pagesPage` 1 · `sampleContent` 1 · `auditLogs` 1, 백엔드 `test_auth.py` 1

### T-319b: 슈퍼 어드민 새로고침 로그인 · 빈 상태 응답 ✅ (Claude, 2026-12-15)

- [x] 슈퍼 어드민 새로고침(F5) 시 로그인 유지 — refresh 가 없어 토큰을 그 탭의 sessionStorage 에 둔다 (탭을 닫거나 5분 지나면 다시 로그인, 만료 토큰은 되살리지 않음)
- [x] 구독 없음 · 체험 없음 · 도메인 없음을 404 대신 200 + `data: null` (2026-12-14 사용자 결정)
- **테스트:** 슈퍼 어드민 `superAuthStore` 4, 백엔드 billing · trial · domain 3 수정 · 1 추가

### T-320: QA 재점검 남은 문제 — 슈퍼 어드민 좁은 화면 · 디자인 편집기 ✅ (Claude, 2026-12-15)

> `docs/qa/관리자-QA-재점검-2026-12-15.md` · `01-QA-종합결과-2026-12-15.md` 대조. 오탐: ERR-004(문구는 나옴) · ERR-006(지금 없는 섹션 ID, 안내 표시됨) · ERR-010(잡힌 것은 화면 낭독기용 이름표) · ERR-011(개발 모드 StrictMode)

- [x] ERR-008 슈퍼 어드민 1024px 미만 — 왼쪽 메뉴를 접고 [메뉴 열기](Esc · 바깥 · 화면 이동 시 닫힘), 테넌트 · 템플릿 표는 표 상자 안에서만 가로로 밀림(칸 줄바꿈 없음). 390 · 768 · 1024 · 1440px 8개 화면 넘침 없음
- [x] ERR-007 디자인 편집기 — 배포 빌드로 재면 33MB → 5.6MB(그중 2MB 다이나 영상), 긴 작업 1번. 33MB 는 개발 서버 코드. 미리보기 안 홈페이지가 보내던 로그인 확인(`/auth/refresh` 401)은 미리보기에서 건너뜀
- **테스트:** 슈퍼 어드민 `superAdminLayout` 3, 홈페이지 `authInitializerPreview` 2

### T-321: 템플릿 예시 미리보기 — 샘플 SNS · 운영시간 ✅ (Claude, 2026-12-15)

> luma 목업 대조(35페이지 · PC/모바일)에서 결함은 없고, 예시 미리보기의 바닥글 · 빠른 메뉴가 고객 SNS 를 읽어 비어 보였음 (2026-12-15 사용자 결정 — luma · dyna · oliva 모두)

- [x] 예시 내용 미리보기는 고객이 입력한 SNS · 요일별 운영시간 대신 예시 값 — SNS 는 각 서비스 첫 화면 주소(`templates/shared/sampleSite.ts`), 운영시간은 템플릿 샘플 시간
- [x] 내 내용 미리보기 · 실제 홈페이지는 그대로 — 입력하지 않은 SNS 는 계속 숨김
- [x] 확인: luma 바닥글 SNS 4개 · 빠른 메뉴(네이버 · 카톡상담 · 인스타 · 유튜브 · 블로그), oliva 오시는 길 SNS 4개, dyna 카카오 버튼이 예시 주소. luma 모바일 높이가 목업과의 차이 약 300px 만큼 늘어남, 가로 넘침 없음
- **테스트:** 홈페이지 `templateEngine` 1 (수정 전 실패 확인)

### T-322: 새 고객 흐름 점검 — 루마 · 올리바 메뉴 · 페이지 이름, 샘플 주소 검색 노출 ✅ (Claude, 2026-12-15)

> 점검용 사업체를 새로 만들어 첫 로그인 → 템플릿(루마) 적용 → 사업체 정보 · 섹션 편집 → 발행 → 홈페이지까지 확인 (2026-12-15 사용자 "2번 진행해줘")

- [x] 루마 · 올리바 백엔드 메뉴 파일(`TPL_LUMA` · `TPL_OLIVA.menu.json`) 추가 — 없어서 메뉴 관리가 홈 섹션 메뉴(병원 소개 · 오시는 길 2개)로 열렸고, 저장하면 홈페이지 메뉴가 바뀔 뻔함. 게시판을 넣을 메뉴 묶음도 비어 있었음
- [x] 메뉴 밖 페이지 이름 파일(`{code}.titles.json`, 세 템플릿) — 페이지 관리에 `about` · `doctors` 처럼 주소가 이름으로 보이던 것. 이미 주소 이름으로 만들어진 행은 고객이 바꾸지 않았으면 이름 · 상위 페이지를 맞춤
- [x] 검색 구조화 데이터(JSON-LD) 주소 · 좌표에 템플릿 샘플 주소(테헤란로 123)가 이 사업체 주소로 나가던 것 — 샘플 그대로인 칸은 빼기
- [x] 업데이트 배포마다 `seed.py --templates-only` (코드형 템플릿만 동기화, 데모 사업체는 만들지 않음) — 운영배포 체크리스트에 추가. 개발 DB 루마 샘플이 홈 1쪽뿐이라 하위 페이지 섹션 0 · 공지 게시판 없음으로 보였던 원인 (개발 DB 는 동기화함)
- 그대로 둔 것(정상 · 결정 필요 없음): 사업체 정보 입력 → 홈페이지 · JSON-LD 즉시 반영, 섹션 저장(초안) → 발행 → 홈페이지 반영, 공지 게시판 생성
- **테스트:** 백엔드 `test_template_page_names` 6 · `test_pages` 1, 홈페이지 `menuSettings` 4(세 템플릿) · `jsonLd` 1 — 모두 수정 전 실패 확인

### T-323: 관리자 화면 모양 맞추기 — 제목 · 사이드바 · 탭 · 여백 ✅ (Claude, 2026-12-15)

> 사용자 요청 4가지 (2026-12-15)

- [x] 모든 화면 제목을 게시판 관리처럼 — 제목 옆 [?] 도움말에 설명(공용 `PageTitle`, 사이트 관리 화면의 쉬운 말 한 줄도 도움말 안으로). 제목 아이콘은 뺌. 제목 아래가 지금 상태(번역 상태 · 콘텐츠 수 · 버전)인 화면은 그대로
- [x] 사이드바 펼침 메뉴는 한 번에 하나 — 다른 메뉴를 펼치면 앞의 것은 닫히고, 하위 메뉴 없는 화면으로 옮기면 닫힘
- [x] 게시판 목록 · 게시판 상세 · 요금제 탭 줄에 세로 스크롤이 생기던 것 — 탭 아래 선을 테두리 대신 안쪽 그림자로 (탭이 1px 밖으로 나가 세로로 넘쳤음)
- [x] 콘텐츠 성과 분석 · AI 콘텐츠 센터 바깥 여백 · 간격을 다른 화면과 같게 (`p-6 md:p-8` · `space-y-6`)
- **테스트:** 관리자 `pageTitle` 4 · `sidebar` 2 추가, `siteSearchSettings` 1 수정 — 사이드바는 수정 전 실패 확인

### T-324: 새 고객 흐름 점검 남은 것 — 상단 이름 · 템플릿 적용 창 · 줄바꿈 · 발행 안내 · 푸터 ✅ (Claude, 2026-12-15)

> T-322 점검에서 고치지 않고 남긴 작은 것 5가지 (2026-12-15 사용자 "머지되면 다음 작업 진행해줘")

- [x] 관리자 상단에 주소(`qa-journey-1215`) 대신 사업체 이름 — 로그인 · refresh · `/auth/me` 에 `tenant_name` 추가 (예전 로그인 정보면 주소)
- [x] 템플릿 적용 창 — 템플릿을 처음 고르는 새 사업체는 '템플릿 샘플로 교체 (추천)'이 기본, 경고 대신 안내. 롤백 문구 '언제든' → '7일 안' (변경 이력이 7일 뒤 지워짐, 템플릿 화면 안내와 같게)
- [x] 메인 비주얼 제목처럼 줄바꿈이 든 글은 여러 줄 칸 — 한 줄 칸이 줄을 지워 저장하면 홈페이지 줄바꿈이 사라졌음
- [x] 섹션 저장 · 켜기 · 순서 · 추가 · 삭제 뒤 페이지 목록을 다시 읽어 [발행] 버튼 안내가 '이미 공개된 그대로예요'로 남지 않게
- [x] 사이트 기본정보 푸터 미리보기 — 사이트명이 비면 '사이트명' 글자 대신 사업체 이름 (저작권 줄 포함)
- **테스트:** 백엔드 `test_auth` 1 수정, 관리자 `headerPlanBadge` 2 · `sampleContent` 2 · `newWidgets` 1 · `siteSettingsForm` 1 · `sectionSavePublishState` 2 — 줄바꿈 · 발행 상태는 수정 전 실패 확인

### T-325: 루마 메가메뉴가 헤더 아래로 떠 보이는 것 ✅ (Claude, 2026-12-15)

> 사용자 제보: 루마 미리보기 메인에서 상단 메뉴에 마우스를 올리면 서브메뉴와 헤더 사이에 틈이 생김 (2026-12-15)

- [x] 원인: 마우스를 올리면 헤더에 흐림 효과(`backdrop-filter`)가 걸려 헤더가 고정 메가메뉴의 기준이 됨 → 메뉴 `top` 에 더한 미리보기 띠 높이(66px)만큼 아래로 밀림. 메인 · 서브 모두 같았고, 미리보기 띠가 없는 실제 홈페이지는 틈 없음
- [x] 흐림 효과를 헤더 가상 요소(`::before`)로 옮겨 메뉴 기준이 화면으로 남게 — 메인 · 서브 모두 헤더 바로 아래 (브라우저 확인)
- [x] 다이나 · 올리바는 고정 메뉴가 헤더 밖이라 해당 없음
- **테스트:** 클라이언트 `lumaHeaderMegaMenu` 3 — 2개는 수정 전 실패 확인

### T-326: 첫 템플릿 적용까지 롤백하면 홈이 비는 것 ✅ (Claude, 2026-12-16)

> 사용자 제보: 테스트 사업체(tester)에서 올리바 → 다이나 적용 뒤 내용이 바뀌지 않음 (2026-12-16) — 기록상 올리바 적용 → 다이나 적용 → 롤백 2번

- [x] 원인: 두 번째 롤백(첫 적용 되돌리기)은 콘텐츠를 적용 전 시작 섹션으로 되돌리지만 템플릿은 올리바로 남김 → 올리바가 시작 섹션(HERO_BANNER 등)을 그리지 못해 홈이 비어 보임. 임시 사업체로 재현
- [x] 첫 적용을 되돌리면 템플릿 선택도 지움 (`content_snapshot.first_apply`) — 업종 기본 디자인 + 시작 섹션, 관리자는 새 고객처럼 '샘플로 교체 (추천)'. 응답 `data: null`, 안내 '템플릿을 적용하기 전으로 되돌렸어요'
- [x] 다이나로 바꾸면 내용도 다이나 예시로 바뀌는 것 확인 (내 콘텐츠 유지 · 샘플로 교체 모두)
- **테스트:** 백엔드 `test_templates_code` 1 · 관리자 `templateRollbackFirstApply` 2 — 수정 전 실패 확인

### T-327: 템플릿을 바꾸면 같은 종류 블록의 글 · 이미지를 옮기기 ✅ (Claude, 2026-12-16)

> 사용자: "올리바 내용이 다이나 내용으로 옮겨가야 하는거 아니야?" → '같은 종류 블록만 옮기기' 선택 (2026-12-16). 기획서 11.12 '이전 템플릿 값이 섞여 들어가지 않는다'를 바꿈

- [x] 내 콘텐츠 유지로 코드형 템플릿을 처음 쓸 때, 함께 있는 페이지의 같은 종류 블록끼리 순서대로 짝지어 고객이 고친 칸만 옮김 (`services/template_carry.py`)
- [x] 옮기지 않는 것: 예시 그대로인 칸 · 목록 칸 · 링크 주소 · 배치 설정 · 게시판 섹션 · 배치가 다른 `CONTENT_BLOCK`. 메인 비주얼은 한 장 칸 ↔ 첫 슬라이드
- [x] 예전에 쓰던 템플릿으로 돌아가면 그때 구성 그대로. 되돌리기(롤백)는 새 블록째 정리
- [x] 확인 창 '직접 고친 블록 N개의 글·이미지는 새 템플릿의 같은 블록으로 옮겨요', 적용 안내에 옮긴 블록 수
- [x] 실제 올리바 → 다이나로 확인 (임시 사업체, 확인 뒤 삭제): 고친 메인 문구 · 소개 제목이 다이나 첫 슬라이드 · 소개로, 고치지 않은 설명은 다이나 예시
- **테스트:** 백엔드 `test_template_carry` 7 · 관리자 `templateApplyMessage` 1 · `templateSelector` 1 — 관리자 2개 수정 전 실패 확인

### T-328: 페이지 편집 QA 수정 · 편집 띠 아래로 헤더 ✅ (Claude, 2026-12-16)

> QA: `docs/qa/01-QA-종합결과-tester-2026-12-16.md` · `docs/qa/CMS-Page-Editing-QA-2026-12-16.pdf` + 사용자 제보 "편집 모드 상단 띠가 헤더와 겹친다"

- [x] 디자인 편집기 — 입력칸을 고친 채 다른 섹션 · 탭으로 가면 입력이 사라지던 것: 상태 줄 '저장하지 않은 내용', 이동 전 [머무르기] · [저장하지 않고 이동] · [저장하고 이동], 이탈 경고도 함께
- [x] 섹션 편집(AD-02) — 고친 채 목록으로 나가기 · 탭 전환 · 창 닫기 경고
- [x] 디자인 편집기 390px — [구조] [화면] [속성] 칸 전환, 툴바 · 상태 줄 줄바꿈
- [x] `mobile_hidden` 글자 칸 → [휴대폰 설정] 스위치, 속성 패널 · 섹션 편집의 `HERO_BANNER` 등 내부 코드 → 한글 이름 (`lib/sectionTypeLabels.ts`)
- [x] AI 콘텐츠 센터 — 콘텐츠 관리가 꺼진 사업체는 콘텐츠 목록을 부르지 않고 [콘텐츠에서 고르기] 숨김 (403 TESTER-ERR-001)
- [x] 홈페이지 편집 모드 띠가 `--preview-bar-h` 를 알리고 z 1000 — 다이나 헤더도 그만큼 내려옴(올리바 · 루마는 이미 사용). tester 다이나에서 위 · 스크롤 · 390px 확인
- 코드 문제 아님: 홈 본문 누락(T-326 전 상태), '화면에서 편집' 401(로컬 관리자 · 홈페이지 API 주소가 다름)
- **테스트:** 관리자 `pageDesign` 4 · `sectionPreview` 2 · `aiCenter` 1, 홈페이지 `editToolbar` 1 · `templateHeaderBelowBar` 3

### T-329: 템플릿 전환 기준 — 돌아갈 때도 최근 글 · 고친 메뉴 옮기기 · 초기화면으로 되돌리기 ✅ (Claude, 2026-12-16)

> 사용자: "처음에 템플릿을 고르고 아무것도 안 고쳤으면 내용이 안 바뀌고, 내용 · 메뉴를 고쳤으면 바꾼 템플릿으로 옮겨가야" + "초기화면으로 되돌리는 기능도" → 기준 4개 결정(칸마다 · 메뉴도 · 돌아갈 때도 최근 글 · 지금 템플릿 처음 상태로)

- [x] 예전에 쓰던 템플릿으로 돌아가도 되살린 블록에 최근 고친 칸을 옮김 — 같은 칸은 더 나중에 고친 쪽, 롤백하면 원래 값 (`template_carry.carry_into`)
- [x] 고친 메뉴 옮기기 — 함께 있는 페이지 · 게시판 · 링크는 이름 · 순서 그대로, 없는 페이지는 빠지고 하위는 위로, 새 템플릿 메뉴는 끝에 (`site_settings.carried_tree` · `carry_menu`), 롤백하면 메뉴도 원래대로
- [x] 초기화면으로 되돌리기 `POST /templates/reset` — 템플릿 기본 페이지 섹션 · 메뉴 · 색 조정을 처음으로, 직접 만든 페이지 · 사업체 정보 · 게시판 글 · 문의는 그대로, 7일 안 롤백
- [x] 관리자: [초기화면으로 되돌리기] 버튼 · 확인 창, 적용 확인 창 '직접 고친 메뉴 이름 · 순서도 옮겨요', 롤백 실패 시 서버 안내 그대로
- **테스트:** 백엔드 `test_template_carry` 2(돌아갈 때 옮기기 · 나중에 고친 칸 유지, 예전 '옮기지 않음' 테스트를 바꿈) · `test_template_menu_reset` 8(메뉴 옮기기 · 안 고친 메뉴 · 샘플 교체 · 트리 맞추기 · 초기화 · 7일 · 400 · 401), 관리자 `templateReset` 4


### T-330: SNS 설정 — 새 채널 입력 · 불러오기 실패 시 주소 지워짐 수정 ✅ (Claude, 2026-12-16)

> 사용자: "sns설정 확인해줘" (`docs/CMS_Tenant_SNS_Plan_v1.0.md` · `docs/mockups/sns-settings.html` 검토 중 발견)

- [x] 주소가 없는 채널은 스위치를 켜도 입력칸이 안 열려 새 채널을 넣을 수 없던 것 (`SnsChannelRow`)
- [x] 설정 조회 실패 시 빈 칸으로 보여 [저장]하면 저장된 주소가 모두 지워질 수 있던 것 — 안내 + [다시 시도], 저장 · 노출 위치 잠금
- [x] 매뉴얼 5장 · 기획서 AD-03 메모(코드형 템플릿은 노출 위치 설정이 적용되지 않음) 정리
- **테스트:** 관리자 `snsDisplayOptions` 3
- 남은 결정: 판매 템플릿(다이나 · 올리바 · 루마)에서 노출 위치 설정을 따르게 할지, SNS 기획서 v1.0 개선안 범위

### T-332: 홈페이지 하단 [관리자 로그인] 버튼 없애기 ✅ (Claude, 2026-12-16)

> 사용자: "관리자 로그인 보였다가 사라진다고" → "그럼 하단에 관리자 로그인 나오게 하지마"

- [x] 원인: 로그인 확인이 끝나기 전 [관리자 로그인]을 먼저 그렸다가, 편집할 수 없는 계정(다른 사업체 · 보기 전용)이면 사라짐
- [x] 방문자에게는 버튼 없음, 편집할 수 있는 계정으로 로그인했을 때만 확인이 끝난 뒤 [편집 모드] — 로그인은 `/{slug}/login` · 관리자 화면 (CLAUDE.md 7.3 수정)
- **테스트:** 홈페이지 `snsDisplay` 2 추가 · 2 수정, E2E `homepage` 기대값 수정


### T-331: SNS 설정 개선 · 판매 템플릿 노출 위치 적용 ✅ (Claude, 2026-12-16)

> 사용자: "추천대로 ①~⑤ 진행하고 판매 템플릿도 노출 위치 적용해줘" (SNS 기획서 v1.0 `docs/CMS_Tenant_SNS_Plan_v1.0.md`)

- [x] ① 스위치 없애고 입력칸 6개 늘 보이기 (예시 주소는 흐리게)
- [x] ② 입력 중 'n / 한도개' — `GET /sns-settings/limit`, 넘으면 몇 개 지울지 안내 · 저장 잠금, 서버 문구도 같게
- [x] ③ 지운 주소 [되돌리기] · 저장 전 삭제 확인
- [x] ④ 연결 테스트 '응답 확인 / 확인 불가', [열기], 늦은 결과 버리기, 주소 형식(호스트 필수 · 공백 제거) 화면 · 서버 함께
- [x] ⑤ [변경 취소], 고친 것 없으면 저장 잠금, 고친 채 닫으면 확인
- [x] 판매 템플릿 노출 위치: 다이나(푸터 카카오 버튼 · 빠른 메뉴 카카오) · 루마(푸터 아이콘 · 빠른 메뉴 카톡상담) · 올리바(푸터 SNS 아이콘 새로 · 공통 카카오 버튼 좌우), 관리자에 템플릿별 적용 위치 안내
- 제외: ⑥ 미리보기 (사용자 결정 — 템플릿마다 푸터 모양이 달라 나중에)
- **테스트:** 백엔드 `test_sns_t331` 10, 관리자 `snsDisplayOptions` 14(다시 씀), 홈페이지 `templateSnsDisplay` 3 · 다이나 · 루마 · 올리바 각 1 · `snsDisplay` 2


### T-333: SNS 설정 화면을 시안 디자인대로 ✅ (Claude, 2026-12-16)

> 사용자: "디자인도 똑같이 해줘" (T-331 뒤, 시안 `docs/mockups/sns-settings.html`)

- [x] 2단 배치 — 왼쪽 SNS 채널 카드 · 오른쪽 노출 위치 카드, 둥근 카드(16px) · 시안 색
- [x] 채널 로고를 브랜드 색 바탕으로, 주소칸 · [연결 테스트] · 열기 · 삭제 아이콘을 시안 크기로
- [x] 노출 위치를 스위치 2개 + [좌측 하단] [우측 하단] 버튼으로 (선택 상태 aria-pressed)
- [x] [변경 취소] [SNS 설정 저장]을 제목 오른쪽으로, 좁은 화면은 아래 탭 막대 위에 고정
- [x] ⑥ 홈페이지 미리보기 — 사용자: "미리보기도 넣어주고 배포해줘". 입력 중 값으로 푸터 아이콘 · 카카오톡 버튼(좌우) · PC/모바일 폭
- **테스트:** 관리자 `snsDisplayOptions` 16 (스위치 · 위치 버튼으로 바꿈, 미리보기 2), E2E 시나리오 9 선택자 변경

### T-334: 다른 계정으로 로그인하면 앞 사업체 화면이 보이던 문제 ✅ (Claude, 2026-12-16)

> 사용자: "qa-1216-5479 계정으로 사이트 수정했는데 왜 다른 아이디로 접속한 템플릿까지 수정되는거야 ? tester로 로그인 하니까 수정된 화면으로 나오네"

- 확인: 두 계정은 다른 사업체, DB 에는 다른 사업체로 쓰인 기록 없음 (tester 섹션 변경은 tester 계정 요청). 관리자 화면이 로그아웃 · 로그인 때 불러 둔 데이터(캐시)를 지우지 않아 앞 사업체 내용이 보였다 — 그대로 저장하면 옮겨 적힐 수 있었다
- [x] 관리자: 로그인 · 로그아웃 때 `queryClient.clear()`
- [x] 홈페이지 편집 초안에 쓴 계정을 함께 저장, 다른 계정이면 묻지 않고 버린다
- **테스트:** 관리자 `authStore` 1, 홈페이지 `restoreDraftDialog` 2

---

### T-336: SNS 설정 QA — 저장 중 입력 · 메뉴 이동 · 연결 테스트 · 다이나 미리보기 ✅ (Claude, 2026-12-17)

> 사용자 QA: `docs/qa/CMS-SNS-QA-2026-12-17.pdf` (P1 2 · P2 2)

- [x] P1 저장 응답이 새 입력을 덮어씀 — 보낸 값과 같을 때만 고침 상태를 비운다
- [x] P1 메뉴 이동 시 입력 유실 — `LeaveGuard`(계속 편집 · 저장하지 않고 이동 · 저장하고 이동)
- [x] P2 다이나 미리보기와 홈페이지 불일치 — 템플릿별 `footerChannels`, 빠진 채널 안내
- [x] P2 연결 테스트 재시도 불가 — 주소가 바뀌면 검사 상태 초기화 · 요청 번호로 늦은 결과 무시
- **테스트:** admin `snsDisplayOptions` 4 추가(데이터 라우터로 렌더) — 전체 admin 1264

---

### T-337: 관리자 공통 화면 — 저장 막대 아래 고정 · 내용만 스크롤 · 도움말 넓게 5초 ✅ (Claude, 2026-12-17)

> 사용자: "모든 변경사항이 저장되었습니다 하단에 고정 전체통일 / 컨텐츠 영역만 스크롤 / 타이틀 옆에 헬프텍스트 가로 사이즈 넓게 5초뒤에 사라지게 해줘"

- [x] `AdminLayout` 아래 저장 막대 자리(`#admin-save-bar`), 사이트 `SaveBar` 는 포털로 붙는다. 섹션 폼 `SaveBar` 도 같은 자리 · 모양(`form` 속성으로 제출), 디자인 편집기 속성 패널(`data-save-bar-inline`)은 제자리
- [x] SNS 설정도 같은 저장 막대로 — 제목 옆 버튼 · 휴대폰 전용 고정 막대 없앰
- [x] 안내 띠 4개를 스크롤 밖으로 — 화면 내용만 스크롤
- [x] 도움말 말풍선 `w-max` 최대 36rem, 5초 뒤 사라짐
- [x] 휴대폰: 아래 탭 막대 위, 문구 한 줄 + 버튼 두 개
- **테스트:** admin `saveBarSlot` 5 · 도움말 5초로 수정. 임시 사업체로 실제 확인(SEO · 섹션 편집 · SNS 도움말 · 390px), 임시 사업체는 지움

---

### T-335: 편집 모드에서 발행하면 원래 글로 돌아갔다가 새로고침해야 보이던 것 ✅ (Claude, 2026-12-17)

> 사용자: "테넌트 편집 모드에서 수정한후 발행하면 원래 상태로 돌아갔다가 새로고침해야 적용되는데 바로 적용되게는 어려운거야 ?"

- 원인: 저장하면 저장 전 값(pendingChanges)을 바로 비우는데, 페이지 내용은 처음 받은 옛 값 그대로 — 다시 받아 오지 않았다. 서버는 발행 때 홈페이지 캐시를 이미 비우고 있었다
- [x] [저장 후 발행] 성공 뒤 `router.refresh()` — 새로고침 없이 페이지 내용을 다시 받는다 (편집 모드 · 스크롤 유지)
- [x] 방금 저장한 값 `savedChanges` 를 편집 모드 동안 보여 준다 — 글 · 이미지 · 버튼 · 갤러리 · 코드형 목록 칸 (`selectFieldDraft`). 브라우저에 남기지 않고 편집 모드를 끄면 비운다
- [x] [초안만 저장]은 다시 받지 않고 저장한 초안을 계속 보여 준다
- **테스트:** 홈페이지 store 3 · 통합 2(발행 뒤 새 글 유지 · 다시 받기, 초안 저장) — 전체 1254 (Node 22 도). 임시 사업체(다이나)로 실제 확인: 저장 후 발행 4초 동안 옛 글 0회, 편집 종료 뒤 새로고침 없이 새 글. 임시 사업체는 지움

---

### T-338: 페이지 관리 하위 메뉴 · 디자인 편집 바로 가기 ✅ (Claude, 2026-12-17)

> 사용자: "페이지 관리 하위메뉴 페이지 추가 / 디자인 편집 / 버전 관리 / 발행이력 으로 표시하는건 어때 ? 디자인 편집 좀 더 쉽게 접근하는 좋은 방법 없을까 ?"

- [x] 사이드바 페이지 관리 펼침: 페이지 목록 · 페이지 추가 · 디자인 편집 · 버전 관리 · 발행 이력 (주소 `/admin/pages/_new` · `_design` · `_versions` · `_history`)
- [x] 디자인 편집 · 버전 관리는 마지막으로 연 페이지(없으면 홈)로, 디자인 편집기 툴바 · 버전 화면에 `페이지` 선택 칸
- [x] 발행 이력 화면 신설 — 페이지 골라 발행 · 발행 취소 기록
- [x] 페이지 목록 행마다 `[디자인]` 바로 가기, 경로(빵 부스러기) 디자인 편집 · 버전 관리
- **테스트:** 관리자 `pageMenus` 10, `pagesPage` 1(+보기 전용 확인), `adminAppearance` 경로 4, `pageDesign` 선택 칸 1

---

### T-339: 페이지 추가 전체 화면 · 탭 없이 한 화면 · 디자인 편집 페이지 고르기 ✅ (Claude, 2026-12-17)

> 사용자: "전체 화면으로 바꿔주고 탭메뉴 기본 seo 고급 탭메뉴도 나누지 말고 한화면에" · "넣어주고 배포해줘"(페이지 설정도) · "사이드바 디자인 편집 선택시 홈으로만 갈 수 있… 다른 페이지로 갈수 있는 방법"

- [x] 페이지 추가 창(`AddPageModal`) → 전체 화면 `/admin/pages/_new`(`AddPagePage` · `AddPageForm`), 기본 정보 · 검색 노출 (SEO) · 고급 한 화면, 아래 고정 [취소] · [만들기]
- [x] 목록 [페이지 추가] · [⋯] 복제(`?copy=`)도 이 화면, 오류 난 칸으로 초점
- [x] `CUSTOM_PAGES` 꺼진 사업체는 하위 메뉴 [페이지 추가] 숨김
- [x] 페이지 설정 화면도 기본 · SEO · 고급 탭 없이 한 화면 (사용자: "넣어주고 배포해줘")
- [x] 하위 메뉴 [디자인 편집] · [버전 관리] → 페이지 고르기 화면(검색 · 트리 들여쓰기 · '최근'), 편집기 페이지 선택 칸도 트리 들여쓰기
- **테스트:** `pagesPage` 추가 흐름 전체 화면으로, `pageMenus` 고르기 화면, `sidebar` 1, `siteLocales` 1 — 전체 admin 1285

---

### T-340: 페이지 추가 두 칸 레이아웃 ✅ (Claude, 2026-12-17)

> 사용자: "페이지 추가 레이아웃을 기본정보를 왼…" → 왼쪽 기본 정보 · 오른쪽 SEO + 고급 선택

- [x] 넓은 화면(lg)은 왼쪽 기본 정보(3) · 오른쪽 검색 노출 + 고급(2) 두 칸, 좁은 화면은 한 줄로
- **테스트:** `pagesPage` 두 칸 구성 확인 추가 — 전체 admin 1285

---

### T-350: 고객 QA P1 — 코드형 섹션 폼 · 팝업 사이트 안 링크 ✅ (Claude, 2026-12-18)

> 고객 QA `docs/qa/CMS-Customer-QA-2026-12-18.pdf` (신규 식당 sodam-1218, 올리바)

- [x] 소개를 고쳐 발행해도 올리바 샘플 글이 남던 것 — 관리자 소개 · 서비스 · 지도 전용 폼은 테마형 칸(`intro_text` · `services_list` · 좌표)에 저장하고 코드형 화면은 `description` · `cards` · `directions` 를 읽었다(다이나 · 루마도 같음). 코드형 칸이 있으면 섹션에 실제로 있는 칸을 보여 주는 기본 폼 (`getFormForType(type, settings)`)
- [x] 팝업 링크 `/winter` 가 사업체 주소 없이 열려 404 — 사이트 안 주소는 `/{slug}` 를 붙인다(고객 도메인 그대로, 이미 붙었으면 그대로). 코드형 · 테마형 팝업 모두 (`lib/popupLink.ts`)
- **테스트:** admin `sectionFormChoice` 3, client `popupLink` 4 · 팝업 2

### T-351: 고객 QA P2 — 꾸미기 저장값 · 모바일 편집 툴바 · 첫 콘텐츠 유형 안내 ✅ (Claude, 2026-12-18)

- [x] 템플릿 꾸미기를 다시 열면 기본값이 보이던 것 — 목록 응답 `current_css_overrides`, 창은 저장한 값으로, 초기화는 템플릿 기본값
- [x] 390px 디자인 편집 툴바 글자가 한 자씩 꺾이던 것 — 640px 미만에서 발행 이력 · 버전 · 예약 발행 · 검토 요청을 [더 보기] 메뉴로 (PC 그대로)
- [x] 콘텐츠 유형이 없으면 [첫 콘텐츠 유형 만들기], 꺼 둔 유형만 있으면 [콘텐츠 유형 켜기] 안내
- **테스트:** backend 2, admin 4

### T-352: 고객 QA — 사진 업로드 실패 ✅ (Claude, 2026-12-18)

- [x] 원인: 개발 MinIO 볼륨 `.minio.sys` 파일 11개가 예전 이미지(root) 소유로 남아 비루트 Chainguard MinIO 가 쓰기 거부(2026-12-11 부터) — `docker-compose.yml` 안내대로 소유자 수정
- [x] 저장소 거부 · 응답 없음은 500 대신 503 · '다시 올려 주세요' 안내 (원인은 서버 로그)
- **테스트:** backend 1

---

### T-346: 문의 목록 — 이름에 마우스를 올리면 미리보기, 누르면 상세 페이지 ✅ (Claude, 2026-12-17)

> 사용자: "제목 마우스 오버하면 미리보기 나오고 클릭하면 상세보기로 해줘" (T-345 미리보기 모달을 바꿈)

- [x] 이름(목록의 제목 칸)이 상세 페이지 링크 — 올리면 0.25초 뒤 작은 미리보기 창(이름 · 상태 · 유형 · 연락처 · 이메일 · 접수 · 제목 · 내용 4줄), 아래 자리가 없으면 위로, 스크롤하면 닫힘, 키보드 초점도 같음. 미리보기만으로는 읽음 처리 안 함
- [x] 줄 · 모바일 카드를 누르면 상세 페이지 (미리보기 모달 없앰)
- **테스트:** `inquiryPreview` 마우스 오버 · 클릭 2 (모달 테스트 1 대체)

---

### T-345: 문의 관리 — 이중 스크롤 · 미리보기 모달 · 상세 페이지 ✅ (Claude, 2026-12-17)

> 사용자: "1. 문의하기 이중스크롤 확인 2. 문의하기 미리보기 기능 간략정보는 모달 3. 상세보기는 페이지 해줘"

- [x] 이중 스크롤 — 원인: 표 칸 안 화면 읽기용 숨김 글자(`sr-only`, position:absolute)의 기준이 본문이 아니라 화면 전체라, 목록이 길면 본문 스크롤과 함께 페이지 전체도 스크롤됨. 관리자 본문(`main.admin-content`)에 `relative` — 모든 관리자 화면에 같이 적용
- [x] 목록에서 누르면 미리보기 모달 — 이름 · 상태 · 유형 · 연락처 · 이메일 · 접수 · 제목 · 내용 6줄, [닫기] [상세보기], 열면 읽음 처리
- [x] 상세 페이지 `/admin/inquiries/:id` — 왼쪽 문의 내용 · 답변 · 알림톡 답장, 오른쪽 상태 · 메모 · 저장 · 삭제(넓은 화면 고정), [목록으로], 경로 표시 '문의 관리 / 문의 상세'. 삭제하면 목록으로
- **테스트:** `inquiryPreview` 4 추가, 상세 테스트 4개 파일은 새 컴포넌트(`InquiryDetail`)로
- **기획서:** AD-04 미리보기 모달 · 상세 페이지

---

### T-344: 페이지 고르기 카드형 — 상위 카드 안에 하위 · 작은 아이콘 · 검색칸 절반 ✅ (Claude, 2026-12-17)

> 사용자: "카드형 상단 아이콘 영역이 너무 넓어 … 회사소개 해당하는 메뉴는 회사소개 안에 넣어줘" → "아이콘은 우측 상단에 넣어주고 페이지 검색 바가 너무 커 반으로 줄여줘"

- [x] 카드 하나 = 맨 위 페이지 하나, 하위(하위의 하위 포함)는 그 카드 안 목록 — 검색하면 맨 위가 맞으면 하위 모두, 아니면 맞는 하위만
- [x] 큰 그림 자리 없애고 아이콘은 오른쪽 위 작게, 경로 · 섹션 수 · 수정일은 제목 아래 한 줄
- [x] 검색칸 절반 폭 (목록형 · 카드형 같이)
- [x] 카드 높이 모두 같게(h-64), 하위가 많으면 카드 안에서 스크롤 · 목록형도 아이콘은 맨 위 페이지에만, 하위는 └ (사용자 "높이를 min height로 잡아주고 안에 스크롤 · 리스트형은 하위메뉴에도 아이콘이 다 붙어있네" — 아이콘은 T-339 부터 모든 줄에 있었음)
- **테스트:** `pageMenus` 카드 묶음 1 추가 · 1 수정

---

### T-343: SNS 설정 남은 검수 — 요금제 · 템플릿 · 보기 전용 · 사업체 전환 ✅ (Claude, 2026-12-17)

> 사용자: "응 1번 진행해줘" (SNS QA 보고서에서 브라우저로 못 본 범위 — 기획서 SNS-02 · 03 · 08 · 09 · 10)

- [x] BASIC · 루마: 3개면 저장 막힘 · 안내, 한 개 교체 저장(삭제 확인), 푸터 · 플로팅 네 조합이 실제 홈페이지와 같음
- [x] PREMIUM · 올리바: 6개 저장, 좌 · 우 하단 전환, 푸터 채널이 미리보기 안내와 같음
- [x] 보기 전용: 입력 · 연결 테스트 · 삭제 · 스위치 잠김, 저장 버튼 없음 / 사업체 전환 시 앞 사업체 값 안 보임 / 360px 넘침 · 겹침 없음
- [x] 고침: 루마 빠른 메뉴 SNS 링크는 늘 보인다는 안내, 알림 채널 스위치 칸 나눔(글자가 옆 스위치에 붙음)
- **테스트:** 관리자 `snsDisplayOptions` 루마 1, 백엔드 `test_sns_t331` 보기 전용 3

---

### T-342: 관리자 화면 공통 디자인 정리 ✅ (Claude, 2026-12-17)

> 사용자: "전체적으로 디자인에 신경을 좀 써야 할거 같아" → 16개 화면 점검 결과(B~H) 진행 승인

- [x] 비어 있는 화면 공통 `EmptyState` — 대시보드 · 문의 · 게시글 · 팝업 · 월간 리포트
- [x] 대시보드 샘플 안내 버튼 주황 → 남색 주 버튼
- [x] 페이지 편집 머리줄 버튼 높이 통일(예약 발행이 더 컸다) · 구분선 · 주 버튼은 [발행] 하나
- [x] 게시글 관리 검색 조건 두 줄 정렬 · 떠 있던 [기간 초기화] · [휴지통 보기] 자리 잡기
- [x] 팀원 · 권한 역할 안내를 제목 있는 카드로
- [x] 요금제 추천 · 현재 플랜 뱃지를 이름 줄 안으로
- [x] 제목 도움말 밝은 말풍선
- 화면 폭(A)은 실제 크기로 다시 보니 이미 맞아 제외
- **테스트:** `designPolish` 3, `teamRoles` 역할 카드 — 전체 admin 1292

---

### T-341: 디자인 편집 캔버스 실제 PC 폭 · 템플릿 상단 버튼 줄 ✅ (Claude, 2026-12-17)

> 사용자: "디자인 편집 화면 디자인 어떻게 안될까 ? 반만 짤려 있는 느낌인데" · "템플릿 선택 상단 버튼 줄 맞춰줘 깨져 보이잖아"

- [x] 캔버스를 기기 실제 폭(1440 · 768 · 390)으로 그리고 자리에 맞게 줄인다(`lib/designCanvas.ts`), 배율 표시
- [x] 템플릿 선택 [이전 템플릿으로 롤백] · [초기화면으로 되돌리기] 한 줄 · 같은 높이, 안내 문구는 아래
- [x] 페이지 추가 폭 100% · 기본 정보 | 검색 노출 5:5, 고급은 아래 한 줄(대표 주소 · 검색 제외 가로) — 사용자: "넓이 100% … 5:5 비율 하단에 고급 한줄로"
- [x] [디자인 편집] · [버전 관리] 페이지 고르기 화면 목록형 · 카드형 — 위쪽 아이콘으로 바꾸고 브라우저에 기억 (사용자: "목록형 카드형으로 두가지로 해줘 상단에 선택할수 있게 아이콘으로")
- **테스트:** `designCanvas` 3, `pageDesign` 기기 폭, `pageMenus` 보기 전환 — 전체 admin 1289

---

## Phase 33: 코드형 콘텐츠 연결 보강 (2026-12-18 사용자 결정)

> 사용자: "다이나 보면 연혁 텍스트가 페이지 관리에 있는데 맞는거야 ? … 페이지 관리에서 할일과 콘텐츠 관리에서 할일이 구분되어 있는지"
> 구분 원칙 — **페이지 관리**: 칸 배치 · 디자인 · 한 번 쓰고 거의 안 바뀌는 글 / **콘텐츠 관리**: 쌓이고 여러 곳에서 다시 쓰는 목록 / **게시판**: 날짜순 글.
> 테마형은 [콘텐츠 연결] 섹션으로 어느 목록이든 보여 주지만, 코드형은 블록마다 [데이터 연결]을 등록한 것만 이어진다 → 쌓이는 목록인데 페이지에 묶여 있던 블록을 연결한다.
> 시작 안내: 블록 등록은 `services/data_binding.py` `CODE_WIDGETS`, 목록 안 목록은 `shape`(묶는 함수) · `extra_keys`. 화면은 그대로 두고 칸 값만 채운다.

### T-347: 다이나 연혁 · 고객사(파트너) 콘텐츠 연결 ✅ (Claude, 2026-12-18)

- [x] 목록 안 목록 블록 연결 — 위젯에 `shape`(연결 결과 → 블록 칸 JSON) · `extra_keys`(함께 채우고 잠그는 칸). 홈페이지 공개 데이터 · 연결 해제(복사) · 잠금 칸이 같은 함수를 쓴다
- [x] 연혁(`HISTORY_TIMELINE`) — 자리: 연도* · 월 · 내용* · 강조 · 연도 사진. 연도(최근부터) › 월(최근부터) › 사건(데이터 순), 연도 사진은 그 해 첫 사진, 월 없으면 월 글자 없이, 구간 탭은 가장 이른 해부터 4년씩 자동. 개수 최대 60
- [x] 고객사 · 파트너(`corp-partners`) — 자리: 회사 이름* · 로고 · 묶음. 묶음은 콘텐츠 카테고리(없으면 '기타'), 아이콘은 직접 입력해 둔 같은 이름 묶음 것(없으면 기본)
- [x] 예 · 아니오 칸(`BOOLEAN`)은 강조 자리에만 넣을 수 있다 (`flag`). 콘텐츠 데이터 칸에 '카테고리' 추가. 연혁 시작용 유형에 '강조' 칸
- **테스트:** backend 새 9 (`test_code_nested_binding` 묶기 3 · 연혁 연결 4 · 고객사 1 …) + 등록 개수 · 시작용 유형 칸, admin 1 (강조 자리 · 60개 · 예/아니오 미리보기), client 1 (월 없는 연혁)

### T-348: 다이나 인증 · 실적 · 영상 · 사업장 콘텐츠 연결 ✅ (Claude, 2026-12-18)

- [x] 인증 · 특허(`corp-badges`) — 꼬리표 · 이름* · 설명 · 발급처, 아이콘은 같은 이름 → 같은 순서 → 기본
- [x] 주요 실적 레퍼런스(`corp-mix.references`) — 실적* 글자 목록, 분야 비중은 직접 입력 그대로
- [x] 영상 목록(`VIDEO_PLAYLIST`) — 새 자리 종류 '동영상'(동영상 · 링크 칸만), 유튜브 주소에서 영상 번호, 다른 주소는 뺀다
- [x] 사업장(`corp-location.sites`) — 주소 · 대표전화 · 교통 · 주차 안내를 화면 줄로, 지도는 직접 입력 그대로
- [ ] 조직도(`corp-org`)는 팀 유형과 모양이 달라 연결할지 결정 대기
- **테스트:** backend `test_code_dyna_lists` 8 + 등록 개수 24, admin `dataSlotKinds` 2

### T-349: 루마 의료진 · 진료 과목 · 문답 콘텐츠 연결 ✅ (Claude, 2026-12-18)

- [x] 루마 첫 연결 블록 5개 — 홈 의료진(`doctors`) · 의료진 소개(`doctor-profiles`) · 진료 과목(`treatments`) · 홈 문답(`faq`) · 문답 검색(`faq-search`, 60개까지)
- [x] 약력 · 인사말처럼 '줄마다 한 항목'인 자리는 줄바꿈을 살린다 (`Slot.lines`) — 다른 자리는 지금처럼 한 줄
- [x] 진료 과목 링크는 화면이 `page` 다음으로 읽는 `url` 자리
- **테스트:** backend `test_code_luma_lists` 4 + 등록 개수 29

### T-353: 다이나 사진 카드 연결 보강 — 제품 사양 · 프로젝트 사례 · 뉴스 날짜 · 채용 꼬리표 ✅ (Claude, 2026-12-18)

> 2026-12-18 사용자 요청("추가해줘"). test-tenant 에 다이나 예시 콘텐츠를 넣어 보니 사진 카드(`corp-cards`) 연결은 사진 · 꼬리표 · 제목 · 설명 · 링크만 채워 사양 · 사례 · 날짜가 사라졌다.

- [x] 사진 카드에 상태 · 사양 · 사례(줄마다 '이름: 값' → `[{label, value}]`) · 날짜(`meta_left`) · 출처(`meta_right`) · 버튼 글자 · 두 번째 버튼 · 링크 (`card_shape`)
- [x] 뉴스는 게시판 연결로 게시일 · 글 주소까지
- [x] 채용 공고 꼬리표(쉼표 · 줄로 나눔) · 버튼 글자 (`job_shape`)
- [x] 빈 칸은 빼서 화면이 그 칸을 숨긴다. 고정 소개(회사소개 · 사업분야 · 기술력)는 지금처럼 페이지 관리 — 연결은 고르는 쪽에서
- 참고: 콘텐츠 유형 칸 이름으로 `status` · `tags` 는 기본 칸 이름이라 쓸 수 없다
- **테스트:** backend `test_code_dyna_cards` 6
---

## Phase 34: 템플릿 전환 — 내 홈페이지 유지 · AI 배치 추천 (2026-12-18 사용자 결정)

> 기획서: `docs/CMS_Template_Transition_AI_Plan_v1.0.md` (사용자 작성 v1.0). 기본 원칙 — 고객이 만든 메뉴 · 콘텐츠는 남고, 템플릿은 보여 주는 방법만 정한다. 새 템플릿에 페이지 · 섹션이 없어도 같은 주소에 새 디자인(공통 블록)으로 구성한다. AI 는 표현 후보가 여럿일 때만 추천한다.
> 사용자 질문 "템플릿 변경하면 추가한 메뉴는 이동이 되는거 같은데 기존 메뉴이동은 안되는거 같아"에서 시작 → 구현 가능성 검토 후 "그렇게 해줘" (2026-12-18).
>
> **방향 (사용자 결정):** 기획서 6.1 '사이트 공통 원본'을 새 표로 만들지 않고, **반복 콘텐츠는 콘텐츠 관리를 원본**으로 쓴다(Phase 28 · 33 연결). 페이지 관리 글(소개 문구 등)은 T-327 · T-329 옮기기를 넓힌다. 첫 출시는 기획서 7장 1~4단계(코드형 템플릿끼리 + 선택형 AI). 5단계(테마형 · 교차 전환)는 그 뒤.
> **정책 변경:** 지금(T-329)은 새 템플릿에 없는 기본 페이지 메뉴를 빼고 하위를 위로 올린다 → 원래 페이지 · 메뉴 트리 · 이름 · 순서 · 숨김을 유지하고 같은 주소에서 공통 디자인으로 그린다(T-359 부터). 그 전까지는 지금 동작.
> **머지 전 확인:** DB 변경(T-360), 전환 적용 경로(T-363), AI 호출(T-364).
> 시작 안내: 전환 `services/template.py` (`apply_template` · `switch_impact` · `rollback_template`), 글 옮기기 `template_carry.py`, 메뉴 `site_settings.carry_menu` · `carried_tree`, 섹션 고르기 `apps/client/templates/shared/resolveSections.ts`, 블록 의미는 `data_binding.CODE_WIDGETS` 자리, AI 한도 · 캐시 `ai_assist.py`.

### 1단계 — 보존 검증 (운영 데이터 변경 없음)

### T-354: 전환 영향 상세 — 유지 · 보관 · 공통 디자인 예정 · 확인 필요 목록 ✅ (Claude, 2026-12-18)

- [x] 저장 없이 계산만 하는 API `GET /templates/{id}/switch-detail` — 페이지 · 블록마다 결과(그대로 / 새 템플릿 블록 / 예시 교체 / 공통 디자인 예정 / 확인 필요)와 이유, 고친 칸 수 · 연결 여부
- [x] 실제 적용과 같은 함수 — `apply_template` 의 변경 단계를 `_switch_changes` 로 떼어 미리보기는 DB 저장점 안에서 돌리고 되돌린다 (`services/template_impact.py`). 글이 옮겨지는 원본은 `template_carry.carried_sources` (같은 `plan` · `_into_plan`)
- [x] 메뉴: 지금 트리 항목마다 그대로 · 빠짐, 새로 생기는 메뉴, 고친 메뉴 옮김 여부
- [x] 숨김 · 회원 전용 · 비밀번호 · 검색 제외 · 이전 주소 연결 · 미발행 변경 수집, 주소 충돌은 확인 필요 + 적용 불가 안내
- [x] 관리자 확인 창에 [바뀌는 내용 자세히 보기] — 요약 숫자 줄 + 페이지 · 블록 / 메뉴 / 페이지 설정 펼쳐 보기 (`SwitchDetailPanel`, 누를 때만 계산)
- [x] 테스트: 미리보기 뒤 DB 그대로 · 실제 적용과 일치(옮겨지는 블록 수 · 남는 블록 · 메뉴), 고친 메뉴 없음, 없는 페이지 · 연결 블록 · 페이지 설정, 없는 템플릿 · 로그인, 다른 사업체
- **테스트:** backend `test_template_switch_detail` 5, admin `switchDetail` 4 (기존 확인 창 테스트는 쿼리 래퍼로)

### T-355: 콘텐츠 연결 다시 잇기 — 같은 데이터를 새 템플릿 블록에 ✅ (Claude, 2026-12-19)

- [x] 코드형 블록마다 종류(`CODE_WIDGET_KINDS` — 문답 · 카드 · 사진 모음 · 의료진 · 메뉴 · 장면 · 연혁 · 고객사 · 인증 · 실적 · 영상 · 사업장 · 자료 · 채용). 모든 연결 블록에 종류가 있어야 한다(테스트)
- [x] 적용할 때 보관되는 연결 블록 → 새로 만든 · 되살린 블록 중 같은 종류에 같은 원본 · 정렬 · 분류 · 개수(새 블록 상한으로)로 잇는다. 같은 페이지 먼저, 사진 카드 · 사진 모음 · 장면은 같은 페이지끼리만. 자리 이름이 다르면 같은 성격 자리끼리(`SLOT_ALIASES` — 제목 ↔ 이름, 설명 ↔ desc …), 필수 자리를 못 채우면 잇지 않는다 (`services/template_relink.py`)
- [x] 이미 연결된 블록 · 이미 같은 원본에 이어진 블록이 있으면 또 잇지 않는다(같은 목록 두 번 방지). 되살린 블록에 이은 연결은 되돌리기(`data_source_before`)
- [x] 전환 미리보기(T-354)에서 이어지는 블록은 '새 템플릿 블록', 같은 종류가 없으면 '확인 필요' (T-359 뒤 공통 디자인)
- 참고: 지금 템플릿끼리 같은 종류는 자주 묻는 질문(다이나 ↔ 루마 ↔ 올리바) · 홈 카드(다이나 서비스 ↔ 루마 진료 과목)뿐 — 연혁 · 인증 · 채용 등 다이나 전용은 공통 블록(T-356~T-359)에서
- **테스트:** backend `test_template_relink` 5 (종류 등록 · 다이나 ↔ 루마 왕복 누락 · 중복 · 지운 항목 0 · 올리바 다른 페이지 · 개수 상한 · 같은 페이지 카드 · 자리 짝 · 되돌리기)

### 2단계 — 자동 디자인 (공통 블록)

### T-356: 템플릿 스타일 선언 · 공통 블록 1차 (본문 · 사진과 글 · 버튼) ✅ (Claude, 2026-12-19)

- [x] 템플릿마다 스타일 값 선언 — 본문 폭 · 글꼴 · 제목 정렬 · 배경 · 글자 · 강조색 · 여백 · 모서리 · 버튼 · 화면 폭별 열 수, 빠진 값은 CMS 기본
- [x] 공통 블록은 그 CSS 변수만 쓴다 (`apps/client/templates/shared/common/`), 템플릿 SCSS 와 따로
- [x] 제목 · 서식 본문 · 사진과 글 · 버튼 — 문단 순서 · 강조 · 링크 · 새 창 · 대체 텍스트 보존
- [x] 접근성(초점 · 대비 · 키보드) · 긴 한글 제목 · 작은 화면 가로 넘침 검사

### T-357: 공통 블록 2차 — 카드 · 목록 · 갤러리 · 타임라인 · 문답 ✅ (Claude, 2026-12-19)

- [x] 전체 항목 수 · 순서 · 항목 id · 연결 보존 — 개수 상한으로 자르지 않는다(8장이면 8장, 원본 비율, 데스크톱 3열 · 모바일 1열)
- [x] 콘텐츠 연결 위젯과 같은 자리 정의로 데이터 연결 가능

### T-358: 공통 블록 3차 · 검수 화면 ✅ (Claude, 2026-12-19)

- [x] 표 `common-table` · 지도 `common-map` · 문의 폼 `common-form`(다이나와 같은 폼 · 같은 제출 경로 — `shared/inquiry/submitInquiry` 로 빼서 함께 씀). 게시판 · 콘텐츠 목록은 세 템플릿이 이미 같은 부품(`shared/connect`)이라 새 블록 없이 검수 화면에서 확인
- [x] 검수 화면 `/template-review/common` — 공통 블록 14종을 다이나 · 올리바 · 루마 스타일로, PC · 휴대폰 375px, `?slug=` 로 게시판 · 콘텐츠 연결 블록. 개발만 · 운영은 `TEMPLATE_REVIEW=1`, noindex, 폼은 보내지 않음. 검수에서 찾은 T-357 목록 블록 휴대폰 넘침(올리바 · 루마)도 고침
- [x] 조직도 `common-org`(2단 계층 — 목록 속 목록) · 가격 비교표(= 표, 행 · 열 그대로) · 직원 소개 `common-team`(루마 의료진과 같은 종류 team). 연결 위젯 표 · 조직도 부서 · 직원 소개 추가
- **테스트:** client `commonMoreBlocks` 10 (표 행열 · 6열 · 강조, 지도 주소 규칙 · 새 창, 폼 같은 내용 제출 · 검수 화면 안 보냄 · 편집 안내, 조직도 계층, 직원 대체 텍스트, 검수 화면 열림 조건 · 예시가 모든 배치를 덮음), 다이나 폼 기존 테스트 그대로 통과. backend `test_common_layouts` +2 (위젯 모양 · 종류, 공통 표 콘텐츠 연결)

### T-359: 새 템플릿에 없는 페이지 · 섹션 유지 (정책 변경) — a~d 로 나눔 (2026-12-21 사용자 승인) ✅ a~d 완료 (2026-12-22)

> 결정 (2026-12-21): `sections.source_section_id`(원본 블록 id) 칸 추가 · 공통 페이지는 직접 만든 페이지 한도에 세지 않음 · 공통 페이지에서 새 템플릿 전용 블록 고르기는 T-362('다른 디자인')로. 두 템플릿에 다 있는 페이지는 지금처럼 전용 블록이 먼저.
> 시작 안내: 서버 규칙은 `services/template_convert.py`(칸 → 공통 블록, 순수 함수) · `services/template_keep.py`(페이지 · 사본 · 돌아가기), 테스트 `tests/test_template_keep.py`.

### T-359a: 서버 — 공통 페이지 · 공통 블록 변환 · 막기 · 되돌리기 ✅ (Claude, 2026-12-21) — ⚠️ 머지 전 확인 (DB 0088 · 전환 결과)

- [x] 마이그레이션 0088 `sections.source_section_id`(원본 블록, 지우면 NULL). 공통 블록은 `template_code = 'COMMON'` — 코드형 템플릿이면 늘 그리고(`drawable`) 바꿔도 보관하지 않음. 관리자에서 넣는 공통 블록 · 버전 되돌리기도 COMMON, 예전에 템플릿 코드로 만든 공통 블록은 전환 때 COMMON 으로(`adopt_common`)
- [x] 이전 템플릿에만 있던 페이지 중 손댄 페이지(고친 블록 · 연결 · 글이 있는 게시판 · 게시판 · 콘텐츠 연결 섹션 · 이름 · 검색 설정 · 접근 권한)와 그 상위는 같은 id · 주소의 공통 페이지(`pages.origin = 'COMMON'`), 예시 그대로인 페이지는 제외 후보(지금처럼 빠짐). 공통 페이지는 홈페이지 페이지 목록 · 메뉴 후보에 나오고(스위치 상관없음, 숨기면 빠짐) 한도에 세지 않으며, 주소 · 상위는 고정, 지우면 휴지통. 그 주소가 있는 템플릿으로 바꾸면 다시 기본 페이지
- [x] 공통 · 직접 만든 페이지의 블록은 사본으로 — 상단 제목 띠 · 게시판 · 지도 · 예약은 새 템플릿에도 있으면 그 템플릿 블록, 나머지는 공통 블록(`template_convert`: 문답 · 타임라인 · 직원 소개 · 표 · 갤러리 · 목록 · 카드 · 조직도 · 지도 · 사진과 글 · 서식 본문 · 제목 · 버튼). 두 템플릿 페이지는 짝 없는 고객 블록만 끝에. 같은 목록에 이미 이어진 블록이 있으면 만들지 않음, 연결은 같은 종류 공통 블록에 다시 잇기
- [x] 재현 못 하는 고객 값(동영상 칸 · 풀 수 없는 묶음 · 새 템플릿에 없는 예약 기능) → 적용 409 + 블록 목록, 전환 영향에 `blocked` · `summary.blocking`
- [x] 원래 템플릿으로 돌아가면 원본을 되살리고 사본에서 고친 글(이름만 바뀐 칸 · 목록 항목)을 원본에 옮긴 뒤 사본은 보관. 되돌리기는 페이지 종류 · 새 공통 페이지 · 사본 · 옮긴 글까지 (`content_snapshot.pages_before` · `created_page_ids`)
- [x] 전환 영향(T-354) — 페이지 결과 공통 페이지 · 제외 후보(`excluded_pages`), 블록 결과 공통 블록 · 같은 기능 블록 · 확인 필요(연결을 다시 잇지 못함 · 막힘)
- **테스트:** backend `test_template_keep` 13 (규칙 8 — 연혁 · 문답 · 메뉴판/사양 표 · 의료진/갤러리/목록 · 사진과 글 · 동영상 · 되돌려 옮기기 · COMMON 규칙, 전환 5 — 다이나 → 루마 공통 페이지 · 상위 · 제외 후보 · 한도 · 메뉴 후보 · 돌아가기, 되돌리기, 두 템플릿 페이지 끝에 붙이기, 직접 만든 페이지, 동영상 409). `test_template_switch_detail` 1개를 새 정책으로. 테스트 DB 0088 올리기 · 내리기 · 다시 올리기

### T-359b: 홈페이지 — 공통 페이지 그리기 ✅ (Claude, 2026-12-22)

- [x] 공통 페이지 주소 · 메뉴 · 모바일 메뉴 · 사이트맵 · 검색 설정(`customPages` · `routePages` 가 코드형이면 COMMON 도 — 테마형은 공통 블록을 그리지 않아 뺌), 새 템플릿 헤더 · 푸터 + 공통 블록 본문 · 옮긴 기능 블록. 숨긴 공통 페이지는 404
- [x] 루마도 다이나 · 올리바처럼 상단 제목 띠가 있으면 이름만 있는 상단을 겹쳐 그리지 않음
- [x] 서버 수정: 같은 기능 블록으로 옮길 때 새 템플릿 **같은 페이지** 예시가 없으면 원본에 없는 글 칸은 비움 (자주 묻는 질문 페이지 설명이 연혁 상단에 붙던 문제 — 모양 설정은 예시 그대로)
- [x] 편집 모드: 공통 블록은 T-356~T-358 공용 부품이라 글 · 사진 편집이 그대로 된다 (서버가 COMMON 블록을 보내므로 추가 작업 없음)
- **테스트:** client `commonPages` 6 (목록 · 테마형 제외 · 주소 · 404 · 사이트맵 · 루마 상단), backend `test_template_keep` 다른 페이지 예시 설명 비움. 개발 DB tester 에서 다이나 → 루마 → 화면(PC · 375px 전체 메뉴 · 사이트맵) 확인 뒤 되돌림 · 고친 칸 원래 값으로

### T-359c: 관리자 — 공통 페이지 · 블록 편집 · 전환 영향 화면 ✅ (Claude, 2026-12-22)

- [x] 페이지 관리: 구분 '공통'(보라 꼬리표 · 설명), 구분 필터 '공통 페이지', 메뉴 표시 여부, 휴지통으로 보내기. 페이지 설정은 '이전 템플릿에서 남긴 공통 페이지라 주소 · 상위는 그대로' 안내 + [메뉴에 표시]
- [x] 서버 `get_limits` — 코드형 공통 페이지는 공통 블록 14종(`section_manage.common_kinds`, 처음 값 `COMMON_STARTERS` — 사진은 비움) + 연결 섹션, 모든 블록을 지울 수 있고 [기본 구성으로 되돌리기] 없음. 넣은 블록은 `template_code = COMMON`. 새 템플릿 전용 블록 고르기는 T-362
- [x] 블록 편집 · 항목 추가/삭제/순서 바꾸기: 기존 속성 패널 목록 편집기(`ListField`)가 공통 블록 목록에도 그대로 — 칸 이름(연혁 항목 · 직원 · 사진 위치 · 번호 붙이기) 추가
- [x] 전환 영향 화면: 페이지 결과 '공통 페이지' · '제외 후보', 블록 결과 '공통 블록', 요약 줄 공통 페이지 · 제외 후보 수, 막힌 블록 목록(이유 · 칸 이름)과 주소 충돌 안내를 나눠서. 적용 409 는 서버 안내를 그대로 알림
- **테스트:** admin `switchDetail` +1 · `pagesPage` +2 (전체 1,318 통과), backend `test_template_keep` +2 (공통 페이지 블록 종류 · 넣기 · 상단 띠 지우기, 처음 값)

### T-359d: 인수 테스트 (기획서 7장) ✅ (Claude, 2026-12-22)

- [x] 없는 부모 · 자식 페이지 — 다이나 사업 소개(business) · 제품(business-products) → 루마: 같은 id · 주소 · 상위, 고친 메뉴 이름이 부모 아래 그대로(관리자 메뉴 · 공개 메뉴 트리), 검색 제목 · 설명 · 검색 제외 그대로, 두 페이지 섹션이 공개 응답에. 홈페이지는 PC 메뉴 · 모바일 전체 메뉴 · 직접 접속
- [x] 원본 8장 · 대상 3칸 — 카드 8장(사진 · 대체 텍스트 · 링크가 모두 다름)이 공통 카드 블록에 8장 그대로(순서 · 대체 텍스트 · 링크 · 제목), 공개 응답 · 화면에도 8장, 다이나로 돌아가면 원본 8장 그대로 · 사본 0. 지금 세 템플릿은 정적 목록을 자르지 않고 연결 블록 상한도 모두 24라 '3칸만 받는 블록'은 없다 — 생기면 이 테스트가 잡는다
- **테스트:** backend `test_template_acceptance` 2, client `commonPages` +2(카드 8장 · 부모/자식 메뉴 · 모바일 메뉴), E2E `template-keep.spec.ts`(전체 스택 — test-tenant 다이나 → 루마 → 직접 접속 · 카드 8장 · PC/모바일 메뉴, 끝나면 두 번 되돌리고 생긴 섹션 삭제)

### 3단계 — 미리보기 · 적용 · 복구

### T-360: 전환안 저장 · 생성 API (DB 변경 — 머지 전 확인) ✅ (Claude, 2026-12-22)

- [x] 전환안 표 `template_transition_plans`(마이그레이션 0089) — 대상 · 지금 템플릿 · 만든 사람, 원본 버전(블록 · 칸 · 페이지 · 메뉴 · 지금 템플릿 고친 시각의 지문)과 블록 · 페이지마다 시각, 대상 디자인 버전, 배치 결과 · 수동 선택 · 검증 내역 · 바뀐 것, 상태(DRAFT · STALE · APPLIED, 응답은 만료면 EXPIRED) · 전환안 버전 · 만료. RLS · 파기 목록(`PURGE_TABLES`)
- [x] `POST /api/v1/templates/{id}/transition-plans` — 전환 상세와 같은 계산(저장점에서 바꿔 보고 되돌림)을 저장, 페이지별 결과 · 막힌 이유 · 미리보기 주소(`/{slug}/preview?tpl=…&content=mine&plan=…`, 전환안대로 그리기는 T-361). 같은 템플릿의 예전 전환안은 STALE. 테마형 400 · 보기 전용 403
- [x] `GET /api/v1/transition-plans/{id}` — 원본 · 대상 디자인이 바뀌었으면 다시 계산하고 바뀐 블록 · 페이지 · 메뉴만 `changed` 로, 버전 +1. 수동 선택은 남은 블록 것만. 만료 · 낡음은 다시 계산 안 함. 다른 사업체 404
- [x] 유효 24시간, 만료 7일 뒤 실제 삭제(정기 작업 `cleanup_expired_transition_plans` 매일 03:45) — 2026-12-22 사용자 승인(추천안으로 진행)
- **테스트:** backend `test_transition_plans` 7 (상세와 같은 결과 · 데이터 그대로 · 미리보기 주소 · 24시간 / 낡음 / 400 · 404 · 401 · 403 · 다른 사업체 / 그대로면 버전 유지 / 다른 관리자 수정 → 그 블록만 changed · 수동 선택 유지 / 만료 / 7일 뒤 삭제). 테스트 DB 0089 올리기 · 내리기 · 다시 올리기

### T-361: 전환안 미리보기 화면 ✅ (Claude, 2026-12-22)

- [x] '내 홈페이지로 미리보기' — [바뀌는 내용 자세히 보기]의 링크 → `/admin/templates/:templateId/transition`(열면 전환안을 만든다). 왼쪽 페이지별 결과(누르면 그 페이지로) · 오른쪽 PC · 모바일(375) · 기존과 비교(지금 홈페이지와 나란히), 다른 관리자 수정으로 다시 계산 · 만료 · 낡음 안내, [다시 불러오기]
- [x] 서버: `POST /api/v1/transition-plans/{id}/preview`(10분 토큰, Redis) · 공개 `GET /api/public/site/{slug}/transition/{token}` — 적용과 같은 함수로 저장점에서 바꿔 그리고 되돌림, 캐시 안 함. 실제 적용 결과와 블록 · 칸 값까지 같음(테스트)
- [x] 미리보기에서 실제 신청 · 결제 없음 — `/{slug}/preview` 주소에서 홈페이지의 보내는 요청(문의 · 예약 · 회원 · 결제, GET 제외)을 서버에 닿기 전에 막는다(`lib/previewGuard`), 문의 폼은 '미리보기에서는 실제로 보내지 않아요'
- [x] 미발행 초안: 지금 적용은 모든 페이지를 발행하므로(T-275) 미리보기도 적용과 같게 그리고, 발행 안 한 수정이 있는 페이지에 '적용하면 함께 공개돼요'를 표시 — 초안을 빼고 적용하기는 T-363 (2026-12-22 사용자 결정)
- [x] '추가 가능한 메뉴' — 새 템플릿 예시 페이지는 미리보기에서 비공개 · 메뉴에서 빼고 목록으로만. ⚠️ 지금 적용은 아직 예시 페이지를 메뉴에 넣는다 — 고르기(T-362) · 적용(T-363)에서 맞춘다
- **테스트:** backend `test_transition_preview` 3 (적용 결과와 같음 · 데이터 그대로 · 예시 페이지 비공개 / 403 · 없는 토큰 · 다른 사업체 · 낡은 전환안 404 · 409 / 만료), client `transitionPreview` 6 (화면 · 고르지 않은 페이지 · 만료 · 404 / 보내기 막기 · 실제 홈페이지는 보냄), admin `transitionPreview` 5, E2E `transition-preview.spec.ts`

### T-362: 블록별 다른 디자인 · 위치 · 고정

- [x] `PATCH /api/v1/transition-plans/{id}` — 배치 고르기 · 고정 · 순서 · 새 메뉴 고르기 → 다시 검증
- [x] 직접 고른 배치는 잠그고 AI 다시 추천에서 뺀다
- [x] 후보 디자인 — 공통 블록으로 바뀌는 목록만, 항목 수 · 순서 · 사진 · 대체 텍스트 · 링크를 하나도 잃지 않는 공통 목록(카드 · 목록 · 갤러리 · 연혁 · 자주 묻는 질문 · 직원 소개)만 (`template_convert.list_candidates`). 블록 상세 `design {candidates, default, layout, locked}`
- [x] 고른 것은 `manual_choices {layouts, orders, add_pages}` — DB 변경 없음. 보낸 버전이 낡으면 409, 후보 밖 · 다른 페이지 순서 · 없는 메뉴 400, 기본값을 보내면 기본으로 복원. 다시 계산할 때 고를 수 없게 된 선택은 빼고 `changed.dropped` 로 알린다
- [x] 미리보기에 반영 — 고른 디자인으로 사본을 만들고, 내 블록끼리만 자리를 바꾸고(예시 블록 자리는 그대로), 체크한 예시 페이지만 공개
- [x] 관리자 미리보기 화면 — 페이지 블록마다 [다른 디자인] · 위아래 · [기본 배치로 복원] · '직접 고름', '추가 가능한 메뉴' 체크, 409 안내
- 이번에 안 한 것: 실제 적용에 반영(T-363), 새 템플릿 전용 블록으로 옮겨 가는 블록을 공통 디자인으로 바꾸기, 일반 본문 블록, 다른 페이지로 옮기기
- **테스트:** backend `test_transition_choices` 6 (후보 규칙 · 고른 디자인 항목 그대로 / 고르기 · 미리보기 · 복원 / 순서 · 메뉴 / 400 · 409 · 403 · 다른 사업체 / 다시 계산 때 빼기), `test_transition_plans` 새 형식, admin `transitionChoices` 6

### T-363: 적용 · 되돌리기 · 충돌 (전환 경로 — 머지 전 확인)

- [x] `POST /api/v1/transition-plans/{id}/apply` — 검토한 버전 · 중복 방지 키, 버전 다르면 409 + 차이, 한 트랜잭션
- [x] 기존 적용 API · 빠른 편집 · AI 명령도 같은 검증(우회 금지)
- [x] 되돌리기 — 직전 디자인 · 메뉴 · 배치, 전환 뒤 편집은 따로 버전 보존, 새 문의 · 글은 그대로
- [x] 인수 테스트: A → B → A 3회, 적용 중 실패, 오래된 전환안 차단, 다른 테넌트 거부
- [x] DB 0090 — `template_transition_plans.apply_key · applied_at · history_id`. 같은 키로 다시 보내면 앞 결과, 다른 키 409, 행 잠금으로 동시 적용 막기
- [x] **발행 안 한 수정이 있으면 적용 · 예전 적용 API · 되돌리기 모두 409** (2026-12-22 사용자 결정 — 초안이 함께 공개되지 않게). 어느 페이지인지 알려 주고 페이지 관리로. 지운 페이지(발행 기록만 남음)는 막지 않는다. 바꾼 뒤에는 일부러 내린 페이지 · 고르지 않은 예시 페이지를 빼고 발행
- [x] 적용 = 미리보기 — 고른 디자인 · 순서 그대로, 체크한 예시 페이지만 공개 · 메뉴, 나머지는 비공개 · 메뉴 밖 페이지로 (나중에 켤 수 있다)
- [x] 공통 핵심 `template.apply_changes` (검사 · 바꾸기 · 이력, commit 없음) — 예전 적용 API 와 전환안 적용이 함께 쓴다. AI 는 추천만 하고 적용 경로가 없다
- [x] A → B → A: 전환안을 만들 때 그 블록의 지난 공통 사본 디자인을 처음 선택값(직접 고름)으로 되살림, 고른 디자인으로 만든 사본도 돌아갈 때 고친 글을 원본으로 옮김, 다시 옮긴 새 템플릿 블록이 되살아난 예전 사본과 겹치지 않게 예전 사본은 보관 (main 에도 있던 서브 비주얼 중복 수정)
- [x] 되돌리기 — 초안을 막으므로 전환 뒤 편집은 이미 발행 버전으로 남아 버전 기록에서 다시 꺼낼 수 있다. 문의 · 글은 다른 표라 그대로
- [x] 관리자 — 미리보기 화면 [이 디자인으로 적용] · 확인 창 · 409 안내(막힌 페이지 링크) · 막는 블록이면 버튼 막음. 템플릿 적용 확인 창은 [미리보기에서 확인하고 적용]이 먼저, [적용하기]도 같은 서버 검사
- **테스트:** backend `test_transition_apply` 9 (미리보기 = 적용 · 지운 페이지는 막지 않음 · 메뉴 / 같은 키 / 낡은 전환안 / 초안 3경로 / 적용 중 실패 / 다른 사업체 · 보기 전용 / A → B → A 3회 / 되돌리기 문의 · 버전), 바꾸기 전에 발행하도록 기존 테스트 도우미(`tests/publish_helper.py`) · E2E 수정, admin `transitionApply` 6

### 4단계 — AI 배치 추천

### T-364: AI 배치 추천 ✅ (Claude, 2026-12-22) — ⚠️ 머지 전 확인 (AI 호출)

- [x] `POST /api/v1/transition-plans/{id}/recommendations {version}` — 후보가 둘 이상이고 직접 고르지 않은 블록만, 구조 정보(칸 종류 · 항목 수 · 항목마다 글자 수 · 사진 있는 비율 · 기본값 · 후보 id)만 보낸다. 블록 id 는 이번 요청에서만 쓰는 b1 · b2 … (`services/transition_ai.py`)
- [x] 서버가 블록 · 후보 · 사유 코드(8종 `AI_REASONS`)를 다시 검사하고 틀린 것은 버린다. 사유는 한국어 문구로, 코드 · HTML 실행 안 함
- [x] 기존 AI 보조 스위치(`AI_SITE_ASSIST`) · 분당 제한 · 월 한도 · 사용량 기록(`assist_transition_layout`) 재사용, 1시간 캐시(사업체 · 입력 해시 · 디자인 버전 · 모델 · 프롬프트 버전), 20블록 · 8초. 실패 · 형식 오류 · 한도 초과는 기본 배치 그대로(200) — 적용 가능
- [x] 추천은 전환안 `manual_choices.ai` 에 — 직접 고른 디자인이 먼저, 직접 고르거나 복원하면 AI 추천을 버리고 잠근다. 늦게 온 응답은 그 사이 바뀐 전환안을 덮지 않는다(409). 다시 열거나 적용할 때 AI 를 다시 부르지 않는다
- [x] 게시판 · 예약 · 데이터 연결 블록은 제외, 감사 기록 `TRANSITION_AI_RECOMMEND`(출처 · 후보 · 사유 · 처리 시간 · 토큰 — 원문 · 입력 전문 없이)
- [x] 관리자: 미리보기 화면 [AI 배치 추천 받기] — 분석할 블록 수 · 남은 횟수를 먼저, 블록마다 'AI 추천' · [이유 보기] · [기본 배치로 복원], 실패 · 한도 안내
- [x] 이 추천만 다시 시도하지 않고(`max_retries=0`), 생각 단계 `AI_LAYOUT_REASONING_EFFORT`(비우면 보내지 않음 — 받지 않는 모델 보호) · 최대 대기 `AI_LAYOUT_TIMEOUT_SECONDS`(기본 8초)는 환경변수
- 참고: 개발 Gemini(gemini-flash-latest) 실제 추천은 형식 · 결과 모두 맞았지만 한 번에 약 17초(기본 생각 단계). `none` · `minimal` 은 이 모델이 받지 않아 `low` 가 가장 낮다. `low` 도 38초. 개발 키는 무료 등급(모델마다 하루 20회). `gemini-3.5-flash-lite` 는 2.5~4.1초라 개발 모델을 이것으로 바꾸고 기본 대기를 8초로 (사용자 결정 2026-12-23)
- **테스트:** backend `test_transition_ai` 15 (구조만 보냄 · 대상 고르기 · 결과 검사 · 호출 설정 / 반영 · 캐시 · 적용 / 직접 고름 우선 / 실패 5종 / 시간 초과 / 한도 / 낡은 버전 · 늦은 응답 / 꺼짐 · 보기 전용 · 다른 사업체), admin `transitionAi` 5

### T-365a: 필수 인수 테스트 ✅ (Claude, 2026-12-23) — ⚠️ 머지 전 확인 (공개 응답 · 전환 적용 경로 수정)

> 2026-12-23 사용자 승인 — T-365 를 a(인수 테스트) · b(출시 지표)로 나눔. 조합별 신규 전환 중단 스위치는 이번에 만들지 않는다.

- [x] 기획서 7장 9개 시나리오 ↔ 테스트 표를 기획서 T-365a 에 — 빠진 것만 `tests/test_transition_acceptance.py` 에 더함
- [x] ① 없는 자식 페이지의 주소 · 부모 · 메뉴 · 검색 설정(제목 · 설명 · 검색 제외 · 대표 주소) 그대로 ③ 적용 뒤 숨김 · 회원 전용 페이지 · 숨긴 블록 · 미발행 초안이 비로그인 공개 응답에 0건, 관리자는 보고 고침 ④ 게시판 연결이 새 블록으로 이어지고 목록 · 상세 · 게시판 설정 그대로, 예약 한 번 = 문의 1건 ⑤ AI 오류 · 미등록 후보 · 한도 뒤 적용하면 규칙 배치, 틀린 추천 0 ⑨ 같은 구조여도 AI 캐시가 사업체끼리 안 섞임
- [x] 고침 — 공개 사이트 데이터(`/public/site/{slug}` · `/sections`)가 숨긴 페이지 · 홈페이지에 안 나오는 페이지 섹션을 내보내던 것(`page.hidden_keys`), 숨긴 블록 칸 값 · 연결을 내보내던 것(자리만 남김 — 블록을 다 숨긴 페이지에 예시가 대신 나오지 않게)
- [x] 고침 — 연결한 블록이 공통 블록 사본으로 바뀔 때 종류가 다르면(사진 없는 카드 → 공통 목록) 연결을 잇지 못하던 것(`template_relink.relink(copies=True)`)
- 참고: 복제한 페이지는 숨김이라 공개로 바꿀 때 섹션이 보인다(`test_pages` 기대값 수정)
- **테스트:** backend `test_transition_acceptance` 7, 관련 46개 파일 573 통과

### T-365b: 출시 지표 ✅ (Claude, 2026-12-23) — ⚠️ 머지 전 확인 (되돌리기 API · 슈퍼 어드민)

- [x] 전환안은 만료 7일 뒤 지워지므로 만들기 · 적용 · 되돌리기를 변경 기록(`audit_logs`)에 남긴다 — `TRANSITION_PLAN_CREATED` · `TRANSITION_APPLIED`(블록 수 · 직접 고른 블록 · AI 추천 블록 · 적용 때 남은 AI 추천 · AI 토큰, 같은 키 재요청은 한 번만) · `TEMPLATE_ROLLBACK`(사유 · 메모). 새 표 없음, 글 · 블록 내용은 남기지 않음 (`services/transition_metrics.py`)
- [x] 되돌리기 `POST /templates/rollback {reason?, note?}` — 사유 design · content · layout · other(선택, 틀리면 400), 메모 200자. 관리자 [이전 템플릿으로 롤백]은 확인 창부터(`RollbackReasonDialog`) — 고르지 않아도 됨, '기타'만 메모
- [x] `GET /api/super/v1/monitoring/transition-metrics?days=7~90` — 전환 완료율 · 직접 바꾼 블록 비율 · AI 추천 유지율 · 전환당 AI 비용(추정 USD) · 되돌리기 사유별 수 · 최근 메모 5개. 슈퍼 어드민 모니터링에 '템플릿 전환 지표' 카드(7 · 30 · 90일)
- **테스트:** backend `test_transition_metrics` 5, admin `rollbackReason` 4(기존 롤백 테스트 2개는 확인 창 거치게), superadmin `transitionMetrics` 4

### T-368: 왕복 전환 짝짓기 버그 ✅ (Claude, 2026-12-23) — ⚠️ 머지 전 확인 (전환 경로)

- [x] 사용자 테스트(소담 테이블)에서 발견 — 올리바에서 고친 글이 다이나로 옮겨진 뒤 다시 올리바 → 다이나로 오가면, 되살린 블록에 이미 같은 글이 있어 '옮길 칸 없음' → 짝 없음으로 처리됐다. 그래서 (1) 원본이 공통 블록으로 한 번 더 생겨 홈 아래에 같은 글이 조각나 나오고 (2) 공통 블록으로 못 옮기는 슬라이드 메인 비주얼은 적용이 409 로 막혔다
- [x] `template_carry._into_plan` — 옮길 수 있는 칸이 맞으면 옮길 칸이 없어도(같은 글 · 되살린 쪽이 더 최근) 짝으로 본다
- [x] 개발 DB 소담 테이블 홈의 중복 공통 블록 5개 숨김(소프트 삭제)
- **테스트:** `test_template_carry` A(고침) → B → A → B → A 왕복에 공통 블록 없음 · 메인 비주얼 · 소개 글 유지 1

### T-369: 템플릿 미리보기는 언제나 원본 ✅ (Claude, 2026-12-23 사용자 결정)

- [x] 다이나 → 올리바로 바꾸면 올리바 [미리보기]가 내 내용으로 열려 처음 디자인을 못 본다는 지적 — [미리보기]는 적용 중이어도 원본(예시 내용)으로
- [x] 적용 중인 카드는 비활성 [적용 중] 버튼 대신 [내 홈페이지 보기] (지금 공개 홈페이지, 새 탭)
- **테스트:** admin `templatesPreview` 2 · `templateSelector` 1

> 5단계(테마형 · 교차 전환 · 테넌트별 점진 공개)는 1~4단계 뒤 따로 나눈다.

### 콘텐츠 관리를 원본으로 (2026-12-19 사용자 결정 — 순서 T-366 → T-367 → T-358)

> 사용자 질문 "콘텐츠관리 메뉴는 어디간거야?" · "왜 대표인사말은 콘텐츠 관리에서 안해?"에서 시작. 스위치는 ②(요금제에 맞춰 자동), 인사말은 ②(콘텐츠 관리로 옮기기).

### T-366: 콘텐츠 관리 스위치를 요금제에 맞춰 자동으로 ✅ (Claude, 2026-12-19) — ⚠️ 머지 전 확인 (DB 값)

- [x] 마이그레이션 0087 — `features.CONTENT_MANAGE` 를 `default_enabled = true` · `required_plan = 'STANDARD'` (되돌리면 꺼짐 · 요금제 없음), `scripts/seed.py` 같게
- [x] 판정은 지금 규칙 그대로(`feature.default_enabled` · `effective_enabled`) — 슈퍼 어드민이 정한 값이 없으면 STANDARD · PREMIUM 켜짐, FREE · BASIC 꺼짐, 요금제를 바꾸면 따라감, 슈퍼 어드민이 끈 값은 그대로
- **테스트:** backend `test_content_manage_default` 9 (기능 값 · 요금제별 4 · 슈퍼 어드민 끔 · 올리고 내리기 · 로그인 · 판정 함수), 기존 테스트 6개(`test_content_section` 2 · `test_section_manage` 3 · `test_pages` 1)를 새 규칙으로 — 꺼진 경우는 `_switch_off`(슈퍼 어드민이 끔)로. 테스트 DB 0087 올리기 · 내리기 · 다시 올리기
- **머지 뒤 할 일:** 개발 DB `alembic upgrade head` (Redis 기능 캐시 5분)

### T-367: 대표 인사말을 콘텐츠 관리로 ✅ (Claude, 2026-12-19) — ⚠️ 머지 전 확인 (전환 결과)

- [x] 시작용 유형 `greeting` 대표 인사말(목록 맨 끝) — 기본 칸(제목 · 본문 · 대표 사진) + 작은 제목 · 사진 위 작은 글 · 사진 위 이름 · 회사명 · 대표 이름 · 서명 글자 (다이나 서명은 글자라 사진 대신 글자 칸)
- [x] 다이나 `corp-greeting` 한 항목 위젯 — 연결하면 칸 잠김. 문단을 살리는 자리(`Slot.paras`): 본문 노드는 맨 위 노드마다, 글자는 줄마다 빈 줄로 나눠 넣는다
- [x] 새 종류 `greeting` — 공통 `common-media` 도 한 항목 위젯(사진 · 사진 설명 · 작은 제목 · 제목 · 부제목 · 본문 · 회사명 · 이름)으로 같은 종류, `kicker` 는 `eyebrow` 와 짝(`SLOT_ALIASES`). 홈페이지 공통 본문은 글자면 빈 줄마다 문단, 서명 줄(회사명 · 이름) 추가
- [x] `POST /sections/{id}/data-source/from-section` (`services/content_starter.py`, `CONTENT_MANAGE` 스위치) — 지금 블록 값으로 유형(있으면 그것) · 공개 콘텐츠 하나 만들고 연결. 한 항목 블록 아니면 400 · 이미 연결 409 · 유형 한도 422. 관리자 데이터 연결 창에 버튼(시작용 블록 · 연결 전 · 편집 권한 · 스위치 켜짐일 때만)
- **테스트:** backend `test_content_starter` 8 (같은 종류 · 문단 노드 · 만들고 연결 — 값 · 홈페이지 결과 같음 · 다시 409, 있는 유형 다시 씀, 목록 블록 400, 스위치 꺼짐 403, 다른 사업체, 로그인) + 등록 테스트 2개 갱신(위젯 30개 · 한 항목), admin `dataConnectionPanel` +2, client `commonBlocks` +1

---

### T-145: 테넌트 관리자 Liner 디자인 적용 (2026-11-05)

- [x] 관리자 공통 Navy 팔레트·카드·서브페이지 스타일
- [x] 헤더 메뉴 접기/펴기·메뉴 검색·경로 브레드크럼
- [x] 다크/라이트 모드·화면 설정·브라우저 설정 저장
- [x] 헤더·사이드바 고정, 본문 스크롤·모바일 전체 메뉴
- [x] 접힌 사이드바 마우스 오버·키보드 포커스 메뉴 및 하위 메뉴 바로가기
- [x] 기존 구독 배지·권한·기능 플래그 유지 및 동작 테스트
- [x] 최신 main 과 합치며 게시판 상세 탭(홈페이지 연결 · 필드 관리) 브레드크럼 추가

### T-317: 템플릿 미리보기 — 적용 중 템플릿은 내 내용 · 예시/내 내용 전환 ✅ (Claude, 2026-12-12)

> 사용자 제보: 다이나 적용 중인데 [미리보기] 를 누르면 디자인이 다르다 → 원인: 코드형 미리보기 기본이 템플릿 예시 내용(T-121)이라 로고 · 문구 · 메뉴 · 푸터가 예시로 보임

- [x] 관리자 템플릿 화면: 지금 쓰는 템플릿 [미리보기] 는 `&content=mine`, 다른 템플릿은 예시 내용 그대로
- [x] 홈페이지 미리보기 배너: [예시 내용 | 내 내용] 전환 · 적용 중이면 '지금 홈페이지에 적용 중인 템플릿'
- [x] 올리바 미리보기에서 헤더가 배너를 가리던 문제 — 배너가 위, 헤더는 `--preview-bar-h` 아래에서 시작
- **테스트:** 관리자 3 (`templatesPreview.test.tsx` 2 · `previewUrl.test.ts` 1), 홈페이지 4 (`previewBanner.test.tsx`)

*최종 업데이트: 2026-11-26*
*총 221개 태스크 | 예상 총 개발 기간: 약 12~14주 (1~2인 팀 기준)*

---

## Phase 35: 템플릿 전환 QA 수정 (2026-12-23 사용자 결정 — `docs/qa/CMS-Template-Priorities-2026-12-23.pdf`)

QA(해담테크 · 다이나 → 올리바 · 기준 d86797ee)를 최신 main(#347)에서 새 시험 사업체로 다시 돌린 결과로 순서를 정했다 (재현: 시험 사업체 `qa-verify-*`).
P1-04(올리바 전용 메뉴 합쳐짐)는 최신 코드에서 해결됨 — 올리바에만 있는 페이지는 비공개 · 메뉴 제외로 만들어진다.
**P1-05(블록 구성은 그대로, 색 · 서체 · 버튼만 바꾸기)는 '내 콘텐츠 유지'의 뜻을 바꾸는 결정이라 사용자 결정 대기.**

### T-370: 되돌린 뒤 다시 바꾸면 500 ✅ (Claude, 2026-12-23) — ⚠️ 머지 전 확인 (전환 경로)

- [x] 되돌리기는 전환 때 새로 만든 공통 페이지 행을 휴지통으로 보낸다. 다시 바꾸면 같은 주소 행을 새로 만들려다 `uq_pages_tenant_key` 중복으로 500 — 한 번 되돌리면 그 뒤 템플릿을 바꿀 수 없었다
- [x] `template_keep` — 휴지통에 같은 주소 행이 있으면 되살려 공통 페이지로 (되돌리면 다시 휴지통)
- **테스트:** `test_template_keep` 전환 → 되돌리기를 두 번, 페이지 행은 하나 1

### T-371: 게시판 안내 문구 보존 (QA P1-01) ✅ (Claude, 2026-12-23) — ⚠️ 머지 전 확인 (전환 경로 · 홈페이지)

- [x] 공지: 다이나에서 고친 게시판 블록 제목이 올리바 예시 문구로 바뀐다 — 글 옮기기(`template_carry`)가 게시판 블록을 통째로 건너뛰었다. 같은 게시판(`board`)끼리만 짝지어 제목 · 설명 글을 옮긴다 (어느 게시판인지 · 예시 글 목록은 옮기지 않음)
- [x] 상담: 제목은 저장돼 있지만 올리바 게시판이 그리지 않는다 — 올리바 · 루마도 공용 상담 게시판(`shared/board/ConsultBoard`)으로 그린다 (스타일은 이미 들어 있었음)
- **테스트:** backend `test_transition_acceptance` 공지 문구 유지 1, client `templateConsultBoard` 올리바 · 루마 2 — 셋 다 수정 전엔 실패

### T-372: 예시 상호를 내 사업체 이름으로 · 예시가 남은 블록 안내 (QA P1-03 나머지) ✅ (Claude, 2026-12-23) — ⚠️ 머지 전 확인 (전환 경로)

- [x] 홈 · 공지 · 예약에 올리바 예시 상호가 공개된다 — 전환 · 처음 적용 · 초기화 · 새 사업체 생성 때 넣은 예시 값(`is_sample`)의 가상 상호(올리바 카사 · DYNATECH · ALBA …)를 사업체 이름으로 (`services/sample_brand.py`, 조사는 받침에 맞춤, 링크 · 이미지 주소 제외)
- [x] 예시 연락처 · 문장 · 사진은 공개 화면에 그대로 — 디자인을 보여 주는 예시 (2026-12-23 사용자 결정)
- [x] 적용 응답 `sample_blocks` — 관리자 템플릿 화면이 '예시 내용이 남은 블록' 창으로 페이지별 블록 · 예시 칸 수 · [편집] 바로가기
- **테스트:** backend `test_sample_brand` 9 (조사 · 괄호 · 영단어 · 링크 · JSON · 예시에 상호 있는지 · 전환), admin `sampleBlocks` 3. QA 시나리오 재검증 — 다이나 → 올리바 뒤 공개 화면 예시 상호 0건

### T-373: 직접 정한 디자인 유지 선택 (QA P1-02) ✅ (Claude, 2026-12-24) — ⚠️ 머지 전 확인 (전환 경로)

- [x] 전환하면 상단 블록 스타일(글자 크기 · 굵기 · 색)이 22개 중 22개 비었다 — 글 · 이미지만 옮기고 `sections.style` 은 옮기지 않았다. 전환 확인 창 · 전환안 화면의 [내가 정한 디자인 유지](기본 꺼짐)를 켜면 짝지은 새 블록 · 공통 블록에 맞는 칸을 옮긴다 (`services/template_style.py`)
- [x] 못 옮기는 값(블록 모양 · 코드형이 안 쓰는 칸 · 배경 없는 글자색 · 형식 오류)은 바꾸기 전에 블록별로 이유와 함께 — 적용과 같은 계산(`switch-detail.styles`)
- [x] 전환안은 선택(`manual_choices.keep_style`)으로 저장해 미리보기 · 적용이 함께 따른다. 되돌리면 원래 디자인
- [x] 글은 그대로, 디자인만 바꾼 페이지도 손댄 페이지로 — 공통 페이지로 남는다
- [x] 올리바 메뉴 · 예약형 상단은 이탈리아어 제목이 없으면 국문 제목이 h1 — 제목 크기 · 굵기가 보이는 제목에 걸린다
- **테스트:** backend `test_template_style` 17 (규칙 6 · 적용 · 미리보기 = 결과 · 되돌리기 · RLS · 다이나 → 올리바 · 전환안 선택 · 디자인만 바꾼 페이지), admin `keepStyle` 6 · `transitionChoices` 1, client `olivaSubPages` 4. 실제 확인(시험 사업체 `qa-verify-a64b`): 공지 상단 제목 공개 화면 PC 52px · 굵기 800 · 휴대폰 32px, 제품 · 서비스 상단 국문 제목 PC 52px · 800 · 휴대폰 32px

### T-374: 전환 영향 안내와 실제 결과 맞추기 (QA P2-01) ✅ (Claude, 2026-12-24) — ⚠️ 머지 전 확인 (전환 경로)

- [x] 디자인 초기화 · 예시 추가 · 메뉴 변경을 바꾸기 전에 보여 준다 — 전환 확인 · 전환안 화면의 '바꾸기 전에 확인할 것'(`design_reset` · `samples_left` · 메뉴 `changed`), 적용과 같은 계산. 디자인 유지를 고르면 다시 계산
- [x] 전환안은 고르지 않은 새 예시 페이지의 새 메뉴 · 남는 예시를 뺀다 — 적용하면 비공개 · 메뉴 밖이라 (실제 확인에서 찾은 어긋남)
- [x] 적용 뒤 '바꾼 뒤 확인할 것' 창 — 디자인이 바뀐 블록 · 예시가 남은 블록 · 롤백 안내 (적용 응답 `design_reset`)
- 이번에 안 함: 항목별 PC · 모바일 전후 나란히 비교(지금 '내 홈페이지로 미리보기'로), '고객 문구 대체 · 표시되지 않는 값' 구분(T-371 에서 원인을 고침)
- **테스트:** backend `test_switch_notices` 14 (규칙 · 메뉴 바뀜 · 안내 = 적용 결과(유지 끔 · 켬) · 남는 예시 = 적용 응답 · 다이나 → 올리바 전환안 · 고르지 않은 새 페이지 · RLS), admin `switchNotices` 6. 실제 확인(시험 사업체 `qa-verify-7df6`, 다이나 → 올리바 전환안): 디자인 바뀌는 블록 2 · 남는 예시 26 · 메뉴 빠짐 16 · 바뀜 1 — 적용 결과와 모두 같음

## Phase 36: 디자인 스튜디오 1단계 (2026-12-23 · 12-24 사용자 결정 — `docs/CMS_Studio_Plan_v1.0.md` · 목업 `docs/mockups/studio.html`)

흩어진 페이지 · 디자인 편집을 피그마처럼 생긴 스튜디오 화면 하나로 모은다. 섹션은 위아래로 쌓고, 섹션 안 요소 · 떠 있는 요소는 끌어서 옮긴다 (기획 2장 2번 — 12-24 변경).
**시작 안내:** T-373 · T-374 를 먼저 끝내고 T-376 부터 순서대로. 작업마다 기획 8장 해당 줄과 목업에서 그 화면을 먼저 확인하고 플랜 → 승인. T-379 · T-384 는 DB 변경이라 머지 전 확인. T-384 는 올리바로 먼저 시험해 결과를 확인받는다.

### T-375: 목업 확정 ✅ (Claude, 2026-12-24)

- [x] 스튜디오 화면 정적 HTML — 상단(PC · 태블릿 · 모바일 · 나란히 · 미리보기) · 왼쪽 메뉴 7개 · 캔버스 · 오른쪽 [페이지][디자인], 디자인 라이브러리(셀렉트 · 크게 보기 · 교체 미리 보기), 요소 얹기 · 끌기, 텍스트 글꼴 · 크기 · 색, 떠 있는 요소 · 브레드크럼 · 팝업
- [x] 기획 12장 7개 결정 (권장안대로), 8장 작업 목록을 목업에 맞춤 (T-384 추가)

### T-376: 스튜디오 틀 ✅ (Claude, 2026-12-25)

- [x] 상단바 · 3단 · 아래 도구 막대 · 확대 · 이동 · 미리보기 · 오른쪽 [페이지][디자인] 탭 (기획 3장)
  - 상단바: ◧ Studio · 사이트 · 페이지 고르기 · ↶ ↷ / PC · 태블릿 · 모바일 · 나란히 / ☁ 저장 상태(누르면 버전 · 변경 내역) · 발행 상태 · 미리보기 · 발행 — 아래 상태 줄 없앰
  - 캔버스: 기기 화면을 회색 바탕에 띄워 맞춤 · 확대(10~200%, ⌘+ ⌘− ⌘0 ⇧1 · ⌘휠) · 이동(H · Space 끌기 · 휠), 나란히는 누른 화면이 고치는 기기 · 다른 화면이 선택을 따라옴
  - 아래 도구 막대 [고르기 V][이동 H][＋ 블록 B][✦ AI], 미리보기는 화면 전체가 바뀜(Esc), 오른쪽 [페이지](보기 + 설정 링크 — 바로 고치기는 T-377) · [디자인](내용 · 모양 · 데이터 연결)
  - 테스트: 스튜디오 틀 10개 + 캔버스 계산 10개, 기존 디자인 편집 테스트 문구 맞춤 — 관리자 1379개 통과

### T-377: 왼쪽 메뉴 · 페이지 · AI ✅ (Claude, 2026-12-25)

- [x] 세로 메뉴 7개와 패널, 페이지 목록 · 추가 · 순서 · 하위 메뉴 · 숨기기, 페이지 설정은 오른쪽, AI 패널 아래 입력창 (기획 3장)
  - 세로 메뉴: 페이지 · 디자인 · 요소 · 레이어 · 미디어 · AI · 관리, 같은 메뉴 다시 누르기 · ✕ 로 닫기, 좁은 화면은 가로 아이콘 줄. 블록 추가 · 삭제 창은 패널 밖으로(레이어를 닫아도 [＋ 블록] · B · Delete)
  - [페이지]: 목업과 같게 + 하위 메뉴(사용자 결정 12-25) — [메뉴 관리]와 같은 메뉴 트리를 바로 저장, 끌어서 앞 · 뒤 · 가운데면 하위로, 두 번 눌러 이름, 눈 아이콘, [⋯] 메뉴, 메뉴에 없는 페이지, [＋] 새 페이지 바로 만들기
  - 오른쪽 [페이지]: 이름 · 주소 · 공개 범위 · 검색 제목 · 설명 [저장], 메뉴 보이기 바로, 삭제 · 고급 설정 링크, 저장 안 한 채 옮기면 묻기. 페이지 직접 추가가 꺼진 사업체는 보기만
  - [AI]: 대화 + 아래 고정 입력칸, 말투 칩 3개 · 대상 · 칸 고르기 · 남은 횟수, [적용]은 초안 · ⌘Z. 오른쪽 AI 문구 도우미 · 도구 막대 [AI]를 이 패널로. 직접 쓴 요청은 T-385 로 나눔(사용자 결정 12-25)
  - [미디어]: 사진 가져오기 · 이 페이지 사진(템플릿 예시 포함) · 블록의 사진 칸 고르기 · 누르면 바꾸기. [관리] 바로가기 5개, [디자인] · [요소]는 다음 작업 안내
  - 테스트: 스튜디오 패널 12개 + 계산 9개, 예전 AI 문구 도우미 테스트 4개는 지움 — 관리자 1395개 통과(1 건너뜀). 실제 확인(시험 사업체 `qa-verify-9443` 다이나): 연혁 숨기기 → 공개 메뉴에서 빠짐, 오시는 길을 사업분야 가운데로 끌기 → 하위 메뉴, AI 따뜻한 말투 제안 3개 → 적용 → ⌘Z, 갤러리 사진 바꾸기 → ⌘Z, 390px 가로 넘침 없음 (메뉴는 원래대로 돌려 둠)

### T-378: 블록 편집 정리

- [x] 삽입선 ＋ · 공통 블록 · 잠긴 영역, 정렬 · 여백 아이콘, 버튼 · 구분선 · 이미지 블록, 텍스트 글꼴 · 크기 · 색, 메뉴 · 게시판 칸, 디자인 라이브러리 틀 (기획 4장) ✅ 2026-12-25 a~e 모두
  - PR 5개로 나눔 (2026-12-25 사용자 승인). 글자 스타일은 섹션 스타일 칸(`section.style.text`)에 저장 — DB 변경 없음
  - [x] **T-378a 블록 추가 · 표시** ✅ (Claude, 2026-12-25)
    - 캔버스 블록 사이에 마우스를 올리면 ＋ 삽입선(맨 위 · 사이 · 맨 아래, 위 블록이 고정돼 겹치면 다음 블록 시작점). 누르면 "‘○○’ 아래에 넣어요" 안내로 블록 고르기 창, 넣은 블록을 그 자리로 옮긴 뒤 고르고 내려서 잠깐 파랗게 깜빡임. 다른 곳([＋ 블록] · B)은 고른 블록 아래, 없으면 맨 아래. 한도가 차면 창 대신 이유
    - 잠긴 영역: 섹션 밖 머리글 · 바닥글에 올리면 🔒 와 고칠 곳, 누르면 같은 안내. 머리글 위에서는 ＋ 없음. 레이어에 지울 수 없는 블록(상단 제목 띠 · 게시판 · 예약) 🔒, 공통 블록 표시
    - 테스트: 홈페이지 캔버스 6개 · 관리자 6개. 실제 확인(시험 사업체 `qa-verify-9443` 다이나): ＋ → 숫자 카드가 메인 비주얼 아래에 들어감 · 머리글 🔒 · 서브 페이지 상단 비주얼 잠김 (넣은 블록은 지움)
  - [x] **T-378b 배치 아이콘 · 글자 스타일** ✅ (Claude, 2026-12-25) — ⚠️ 템플릿 전환 동작 · 서버 스타일 검사 바뀜, 머지 전 확인
    - [모양] 위 **배치**: 정렬 왼쪽 · 가운데 · 오른쪽, 위아래 여백 좁게 40 · 보통 80 · 넓게 120 아이콘 버튼 + 지금 값 글자(다시 누르면 기본). 지금 보는 기기 값, 숫자 칸은 그대로(정렬 칸만 아이콘으로 옮김)
    - 캔버스 · 레이어에서 글 하나를 고르면 **텍스트**: 굵게 · 기울임(⌘B · ⌘I), 글꼴(디자인 기본 · 고딕 · 명조 · 세리프(영문) · 고정폭), 크기 PC · 휴대폰(휴대폰을 안 정하면 PC × 0.8 자동, 10~120px), 글자색(기본 · 캔버스가 알려 준 템플릿 색 견본 · 직접). 목록 안 글(slides.0.title)은 그 글에만, 사진 · 주소 · 목록 묶음엔 없음. ⌘Z 로 되돌림
    - 저장: `section.style.text[칸 경로] = {pc:{font,size,color,bold,italic}, mobile:{size}}` (서버 검사 60칸 · 경로 규칙). 세 코드형 · 테마형 모두 홈페이지 CSS 로. 템플릿 전환 "디자인 유지"에서는 옮기지 않고 못 옮긴 값에 "글자 …" 로 보여 줌
    - 테스트: 백엔드 스타일 검사 · 전환 · 홈페이지 4 · 관리자 3 + 도우미 5 + 전환 안내. 실제 확인(`qa-verify-9443` 다이나): 브랜드 소개 제목 명조 · 64px · 파랑 · 기울임 캔버스 반영, 휴대폰 자동 51, ⌘B, 가운데 · 넓게 120px 반영 (모두 기본으로 되돌림)
  - [x] **T-378c 기본 블록 버튼 · 구분선 · 이미지** ✅ (Claude, 2026-12-25) — ⚠️ 백엔드 블록 종류 추가 · 머지 전 확인
    - 코드형 모든 페이지(기본 · 직접 · 공통)의 블록 고르기에 버튼 · 구분선 · 이미지 — 공통 블록(`common-button` · `common-divider` · `common-image`, template_code COMMON)이라 템플릿을 바꿔도 남고 어느 페이지에서나 지운다. 테마형은 대상 아님(판매 안 함)
    - [모양] 맨 위 블록 모양 단추: 버튼 크기(작게 · 보통 · 크게 · 아주 크게) · 폭(글자만큼 · 넓게 · 가득) · 모양(채움 · 테두리) · 누르면(페이지 · 전화 · 카카오 · 주소), 구분선 두께 · 길이, 이미지 비율(16:9 · 4:3 · 1:1 · 3:4) · 폭 · 보일 부분 · 모서리. 칸 값이라 저장 뒤 캔버스를 다시 그리고 ⌘Z
    - 캔버스 손잡이: 버튼 오른쪽을 좌우로 끌면 크기 한 단계씩, 사진 아래를 끌면 가까운 비율에 붙음(끄는 동안 미리 보기 · 이름표). 휴대폰은 버튼 세로로 꽉 차게 · 사진 같은 비율로 줄어듦
    - 모양 칸은 레이어 · [내용] 에서 숨김. 공통 블록에 섹션 표시(`data-section-root`)가 없어 캔버스에서 고를 수 · ＋ 삽입선이 안 되던 것 고침(T-356~ 공통 블록 모두)
    - 테스트: 백엔드 블록 목록 · 추가 · 삭제 · 처음 값, 홈페이지 9, 관리자 편집기 3 + 도우미 4 + 내용 탭 1. 실제 확인(`qa-verify-9443` 다이나): 버튼 · 이미지를 브랜드 소개 아래에 넣고 손잡이로 버튼 아주 크게 · 사진 세로, 패널 폭 가운데, 휴대폰 버튼 가득 (넣은 블록은 지움)
  - [x] **T-378d 메뉴 데이터 칸 바로 고치기 · 게시판 칸 안내** ✅ (Claude, 2026-12-25)
    - 캔버스에서 연결된 칸(올리바 메뉴 · 다이나 카드처럼 콘텐츠와 연결한 블록)을 누르면 [내용] 맨 위에 "콘텐츠 › 유형 이름" 카드 — 항목 · 공개일 · 공개 상태, 글자 칸(제목 · 요약 · 글자/숫자/전화/메일/주소 칸)을 바로 고쳐 콘텐츠에 저장(공개 권한 없으면 초안), 캔버스 다시 그림. 사진 · 날짜 · 고르기 칸은 읽기만 + [콘텐츠에서 열기 ↗]. 번역 페이지는 읽기만
    - 다른 페이지 · 관리자 화면의 같은 항목도 바뀐다는 안내, 추가 · 삭제 · 순서는 콘텐츠에서
    - 게시판과 연결한 칸 · 최신 글(게시판 연결) 블록: 글 제목 · 작성일 · 공개 상태를 읽기만, 글마다 [이 글 고치기 ↗] 로 게시판 글 편집 화면을 새 탭. 게시판 · 개수 · 보여 주는 방식(목록 · 카드 …)은 원래 [내용] 폼 그대로
    - API `GET /api/v1/sections/{id}/data-source/items/{index}` — 몇 번째 항목이 어느 콘텐츠 · 글인지. 항목을 묶거나 건너뛰는 블록(연혁 · 고객사 · 영상 …)은 400 안내, 카드 모양은 됨
    - 테스트: 백엔드 5, 관리자 9. 실제 확인(`qa-verify-9443` 다이나 제품 목록에 시험 콘텐츠 연결 → 카드 제목 고침 → 캔버스 반영, 게시판 연결 블록 안내) 뒤 시험 콘텐츠 · 블록 지움
  - [x] **T-378e 디자인 라이브러리 틀** ✅ (Claude, 2026-12-25) — 범위 사용자 결정(2026-12-25): 틀만, 교체 · 헤더 바꾸기는 Phase 37
    - 왼쪽 [디자인] 패널: 전체 · 즐겨찾기 · 내 디자인(2단계, 흐림) → 검색 → 컴포넌트 셀렉트(헤더 · 메인 비주얼 · 서브 상단 · 인사말 · 소개 · 연혁 · 메뉴 카드 · 메뉴판 · 사진 모음 · 후기 · 카드 · 목록 · 글 · 이미지 · 자주 묻는 질문 · 버튼 · 구분선 · 소식 목록 · 지도 · 문의 폼 · 예약 안내 띠 · 푸터 — 홈페이지 순서, 넣을 수 있는 디자인이 있는 종류만 개수와 함께, 이 페이지에서 쓰는 종류 ●). 처음엔 고른 블록의 종류, 없으면 헤더. 검색 · 즐겨찾기는 모든 종류에서
    - 카드(도식 · 이름 · 설명 · ☆)를 누르면 고른 블록 아래(없으면 맨 아래)에 바로 넣고 알림 [되돌리기] 5초. 마우스를 올리면 "눌러서 ‘○○’ 아래에 넣어요"
    - [크게 보기] 창: 큰 카드 · 넣을 자리(맨 위 · ‘○○’ 아래 · 맨 아래) · [미리 보기] · [넣기], 두 번 누르면 바로 넣기. [미리 보기]는 창을 닫고 초안에 넣은 채 캔버스 위 띠 "이걸로 할까요? [다른 것 보기] [취소] [넣기]" — 실제 글 · 사진 · 휴대폰 보기 그대로
    - 헤더 · 푸터는 보기만("모든 페이지에 같이 보여요 · 다른 디자인 고르기는 다음 단계"). 같은 종류 안 다른 모양 교체는 Phase 37
    - 즐겨찾기는 이 브라우저에 사업체마다. 공통 블록(제목 · 표 · 지도 …) 카드 설명 · 도식 더함
    - 테스트: 관리자 32 (종류 나누기 20 · 패널 · 창 · 띠 · 넣기 훅). 실제 확인(`qa-verify-9443` 다이나 홈): 지도 카드 → 맨 아래에 들어감 → [되돌리기] 로 6개 그대로, 크게 보기 → 버튼 · ‘브랜드 소개’ 아래 → 미리 보기 띠 → [취소]

### T-379: 떠 있는 요소 저장 — ⚠️ DB 변경 · 머지 전 확인

- [x] 위치 값(PC · 휴대폰, 가장자리 기준)을 사이트 설정과 팝업에 저장 · 공개 API 에 내보내기 (기획 5장)
  - DB 0091: `site_settings.floating_layout` · `floating_draft`, `popups.layout` · `layout_draft` (JSONB, 비면 템플릿 기본 자리 — 예전 사이트 그대로)
  - 자리 = 가장자리 기준 `{x_edge, x, x_unit, y_edge, y, y_unit}`, 요소 = 퀵메뉴 · 버튼 묶음 · 카카오 · 맨 위로 · 전화 · 상담마다 PC · 휴대폰 · 숨길 페이지. 팝업 = PC 자리 · 크기 · 휴대폰 가운데/시트
  - API `GET · PUT /site-settings/floating` · `DELETE /floating/draft` · `POST /floating/publish` — 옮기면 초안, [공개] 해야 홈페이지에. 공개 사이트 `site_settings.floating_layout` · `popups[].layout`, 초안 미리보기는 초안
  - 쓰기는 사이트 설정과 같이 관리자만 (작성자 · 발행자 403). 관리자 훅 `useFloatingLayout` 등, 공통 타입 `@cms/types` floating. 그리기 · 끌기는 T-380 · T-381
  - 테스트: 백엔드 9 · 관리자 6

### T-380: 떠 있는 버튼 · 퀵메뉴

PR 3개로 나눔 (2026-12-26 사용자 결정 — a → b → c 순서)

- [x] **T-380a 홈페이지가 저장한 자리대로 그리기** — 퀵메뉴(다이나 · 루마) · 떠 있는 버튼이 T-379 자리를 따른다
  - 자리는 CSS 변수 + `[data-fe-pc]` · `[data-fe-m]`(globals.css utilities 레이어, 768px 기준) — 처음부터 제자리, 비면 템플릿 기본 자리
  - 화면 밖이면 안쪽으로 당기고, 겹치면 가장 가까운 빈자리로 비킨다 (`lib/floatingLayout.arrangeFloating`, 8px 간격 · 편집 모드 버튼은 옮기지 않음)
  - 페이지마다 숨기기, 묶음 · 버튼마다 따로, 새 버튼 전화(사이트 전화번호) · 상담 · 예약(`consult_link` page:{주소} · 외부 주소, 외부는 새 창). 서버 `enabled` · `consult_link` 칸 추가(DB 그대로)
  - 다이나 퀵메뉴를 왼쪽에 두면 간편상담 창을 오른쪽으로, 맨 위 가까이면 아래로 연다
  - 테스트: 홈페이지 19 · 백엔드 2. 실제 확인(`qa-verify-9443` 다이나): PC 왼쪽 40% · 오른쪽 아래 묶음, 390px 화면 밖 → 8px 안쪽, 320px 같은 자리 → 위로 비킴. 확인 뒤 템플릿 기본으로 되돌림
- [x] **T-380b 퀵메뉴 버튼 고르기** — 넣을 버튼 · 순서 · 세로/가로 (다이나 · 루마)
  - `floating_layout.quick_menu {direction, buttons:[{key, label, href}]}` — 상담(간편상담 창) · 예약 · 전화 · 카카오 · 맨 위로 · 오시는 길 · 직접 링크, 1~8개, 직접 링크 말고는 한 번씩, 예약 · 직접 링크는 열 곳 필수(page:{주소} · 외부), 이름 10자. 비면 템플릿 기본 구성 (DB 그대로)
  - `lib/floatingLayout.quickButtons` — 전화번호 · 카카오 주소가 없는 버튼은 뺀다. 다이나는 레일 버튼, 루마는 목록 + TOP(빼면 없음), 가로는 PC 만. 휴대폰 다이나는 작은 원(간편상담은 아래 바)
  - 올리바는 퀵메뉴가 없어 그대로 — "이 디자인에는 없어요" 안내는 T-380c 스튜디오 화면에서
  - 테스트: 홈페이지 9 · 백엔드 2. 실제 확인(`qa-verify-9443` 다이나): 가로 상담 · 예약 · 블로그 · 맨 위로, 휴대폰 작은 원 세로. 확인 뒤 기본으로 되돌림
- [x] **T-380c 스튜디오 떠 있는 요소** — 목록 · 9칸 위치 · 거리 칸 · 토글 · 캔버스에서 끌기 · 8px 붙기 · 겹침 빨간 테두리 · 초안 저장 · [공개] 확인 창 "떠 있는 요소 위치 변경됨"
  - 왼쪽 [요소] 탭 "떠 있는 요소" — 퀵메뉴(없는 디자인은 "이 디자인에는 없어요") · 떠 있는 버튼(묶음 풀면 버튼마다) · 편집 모드 버튼(옮길 수 없어요). 누르면 오른쪽 패널이 그 요소 설정
  - 오른쪽 — PC · 모바일 따로, 9칸 위치(가장자리 24px) · 가장자리 거리 칸(0~2000) · 템플릿 기본 자리로 · 켜기 · 이 페이지에서 보이기 · 버튼 묶기 · 상담 버튼 열 곳 · 퀵메뉴 버튼 고르기(순서 · 방향 · 이름 · 열 곳) · "퀵메뉴에 이미 있어요"
  - 캔버스 — 떠 있는 요소(`data-floating-key`)를 누르면 고르기, 끌면 옮기기. 가장자리 8px 안 착 붙기, 다른 요소와 겹치면 빨간 테두리, 놓으면 가까운 가장자리 기준 자리(세로 가운데는 위에서 %)로 바꿔 초안에 저장 → 캔버스 다시 그리기
  - 저장은 400ms 모아 한 번, 열 곳을 아직 안 넣은 퀵메뉴 버튼이 있으면 기다린다. 스튜디오 [발행]은 떠 있는 요소 초안이 있으면 확인 창에 "떠 있는 요소 위치 변경됨 — 모든 페이지에 함께 공개돼요"를 보이고 함께 공개 (관리자만)
  - 테스트: 관리자 18 · 홈페이지 6. 실제 확인(`qa-verify-9443` 다이나): 퀵메뉴 끌어 왼쪽 아래로 → 오른쪽 "왼쪽에서 21 · 아래에서 0", 발행 창 문구 확인. 확인 뒤 기본으로 되돌림

### T-381: 팝업 위치

- [x] 스튜디오에서 띄워 옮기기, 크기, 휴대폰 가운데 · 아래 시트 (기획 5장)
  - 스튜디오 [요소] 탭에 팝업이 보이고, 누르면 캔버스에 그 팝업만 배경 없이 띄운다 (캔버스에서는 저절로 뜨지 않음, 기간 밖이어도 보여 주고 안내). 끌면 PC 자리, 오른쪽에서 9칸 · 거리 · 가운데로 · 크기(작게 · 보통 · 크게) · 휴대폰 가운데/아래 시트 · 이미지 · 링크 · 기간 고치기(팝업 관리와 같은 폼)
  - 초안 `PUT /site-settings/floating {popups: {id: layout}}` — 바꾼 팝업만, [발행] 때 함께 공개 (T-379 API 그대로, DB 변경 없음)
  - 홈페이지: 아무것도 안 바꿨으면 예전처럼 가운데 창 하나에 넘기기. PC 에서 하나라도 자리 · 크기를 바꿨으면 팝업마다 따로 — 자리를 정한 것은 그 자리, 나머지는 가운데 나란히, 창마다 닫기. 휴대폰은 창 하나에 넘기기, 첫 팝업 값으로 가운데 · 아래 시트. 코드형(MainPopup) · 테마형(SitePopup) 둘 다
  - 패널의 PC · 모바일을 고르면 캔버스도 그 화면으로 (T-380c 떠 있는 요소 패널도 함께 고침)
  - 테스트: 홈페이지 8 · 관리자 6. 실제 확인(`qa-verify-9443` 다이나): 시험 팝업 2개 — 캔버스에서 A 를 끌어 왼쪽 207 · 위 12% · 크게 · 휴대폰 아래 시트, 발행 뒤 홈페이지 PC 에서 A 는 그 자리 480px · B 는 가운데. 확인 뒤 시험 팝업 지우고 기본으로 되돌림

### T-382: 브레드크럼 자리 — ⏸ 공용 SubHero 가 main 에 들어온 뒤로 미룸 (2026-12-26 사용자 결정)

- [ ] 템플릿별 허용 자리, 끌어서 붙기, 휴대폰 규칙 (기획 5장) — 브레드크럼은 공용 SubHero(`templates/shared/sub-hero/`) 안에 들어가는데, 그 SubHero 가 아직 main 에 없다

### T-383: 관리자 메뉴 정리

- [x] 기획 6장대로 줄이기 — 대시보드 · 디자인 편집 · 콘텐츠 · 게시판 · 문의 · 사이트 설정 · 템플릿 · 분석 · 요금제 · 팀원. SNS 설정은 사이트 설정 안, 월간 리포트는 분석 안 (2026-12-26 사용자 결정)
- [x] [디자인 편집] 은 마지막으로 연 페이지의 스튜디오를 바로 연다 (`/admin/pages/_design`, `?page=` 로 페이지 지정)
- [x] 콘텐츠 › 고급 접기 (유형 · 공통 블록 · 성과 · AI 콘텐츠 센터 · 발행 승인 · 다국어)
- [x] 페이지 목록 · 메뉴 관리 화면은 주소 그대로 두고 메뉴에서만 뺌 — 스튜디오 페이지 패널 아래 링크 · 메뉴 검색으로 연다 (휴지통 · 언어 버전 · 외부 링크 메뉴가 아직 그쪽에만 있어서, 2026-12-26 사용자 결정)
- [x] 홈페이지 편집 모드 툴바에 [스튜디오에서 열기]

### T-385: AI 직접 요청 — ⚠️ AI 변경 · 머지 전 확인

- [x] 문구 추천 API(`/ai/suggest-copy`)에 요청 문장 칸(500자, 같은 한도 · 횟수)을 더하고, AI 패널 아래 입력칸(Enter 로 보내기)을 붙인다 (T-377 에서 나눔, 2026-12-25 사용자 결정)
  - 서버: `instruction` 칸(500자 · 앞뒤 빈칸 지움 · 넘으면 400), 프롬프트 v3 — 요청은 따옴표로 묶어 방향으로만 따르고 길이 · 형식 규칙은 유지, 캐시 키에 요청 포함
  - 관리자: AI 패널 아래 입력칸 — Enter 로 보내기 · Shift+Enter 줄 바꿈 · 한글 조합 중 Enter 는 안 보냄, 글자 수 n/500, [보내기] 버튼. 말투 칩은 그대로(요청 없이 보낸다)

### T-384: 섹션 안 요소 자유 배치 ✅

얹는 요소 X · Y · W(H) 와 템플릿 글 · 버튼 옮긴 거리를 PC · 모바일 따로 저장, 공개 홈페이지가 그대로 그리기 (기획 2장 2번). 2026-12-26 사용자 결정으로 PR 3개 · 마이그레이션 없음: 거리는 `sections.style.move` · 얹는 요소 자리는 `style.place`, 얹는 요소는 그 섹션의 하위 블록(`parent_section_id`). 템플릿을 바꾸면 옮긴 거리는 지우고 새 템플릿 원래 자리(돌아와도 원래 자리, 방금 전환 되돌리기는 그대로).

- [x] **T-384a 템플릿 안 글 · 버튼 옮기기 (올리바 먼저)** — `style.move[칸 경로] = {pc: {x, y}, mobile: {x, y}}` (±1440px · 60칸), 홈페이지는 CSS `translate` 로 그리고 옮긴 글이 있는 섹션은 가로로 넘친 부분을 자른다, 휴대폰은 따로 안 옮기면 PC 거리 × 화면 폭/1440. 스튜디오: 고른 글을 끌면 섹션 안에서만 · 섹션 가운데 · 다른 글 줄에 빨간 선으로 붙음 · 끄는 동안 거리 · 다른 글과 겹치면 빨갛게(놓기는 막지 않음), 화살표 1px · Shift 10px, ⌘Z. 오른쪽 [위치]: 지금 거리 · [원래 자리로] · 휴대폰 [PC 배치 따르기]. 연결한 콘텐츠 · 게시판 목록 칸과 사진은 옮기지 않는다. 켠 템플릿은 올리바만. 시험 결과를 보고 2026-12-26 사용자 결정: **휴대폰은 그린 뒤 화면 밖으로 나간 글을 안으로 당기고, PC 를 따라 자동으로 줄어든 글이 다른 글과 겹치면 원래 자리 쪽으로 되돌려 빈자리를 찾는다**(`MoveFit` — 저장 값은 그대로, 머리 스타일시트의 `--move-fit-x/y` 로만). PC 는 겹치면 경고만
- [x] T-384b 섹션 위 얹는 요소 (제목 · 텍스트 · 버튼 · 이미지 · 구분선 — X · Y · W(H), 섹션 높이 늘리기, 빈 섹션) — PR 2개 (2026-12-26 사용자 결정)
  - [x] T-384b1 서버 · 홈페이지 그리기 — `style.place`(PC · 휴대폰 x · y · w · h, 서버 검사), 하위 블록(parent_section_id)에 자리가 있으면 홈페이지가 그린 뒤 상위 섹션 상자 안에 놓는다(`PlacedLayer` · `lib/placeBox.ts`). 가로는 섹션 폭 비율, 휴대폰은 따로 안 정하면 화면 폭 비율로 줄이고 화면 안으로 당김, 섹션은 얹은 요소가 다 들어가게 높이를 늘림, 상자 배경 · 여백 없음. 얹은 요소는 검색엔진이 처음 받는 HTML 에 없다(사용자 결정). 템플릿 전환 때 섹션을 따라간다 — 섹션이 보관되면 함께 보관 · 돌아오면 함께 되살림 · 공통 블록 사본으로 남으면 사본 위로, 되돌리기는 원래대로(`code_layout.follow_parents`). CMS 폴더의 커밋 안 한 렌더러 작업과 같은 파일을 고침(사용자 결정 — 나중에 맞춤)
  - [x] T-384b2 스튜디오 — [요소] › **섹션 위에 얹기**: 캔버스 · 레이어에서 고른 섹션(하위 블록을 골랐으면 맨 위 섹션) 위에 제목 · 텍스트 · 버튼 · 이미지 · 구분선을 얹는다(`POST /api/v1/sections/{id}/placed` — 맨 위 섹션만 · 한 섹션에 20개까지 · 요금제 블록 한도 · 코드형만, 바로 저장되고 [되돌리기] 알림). 캔버스에서 얹은 상자를 끌면(안의 글을 눌러도 상자째) 섹션 안에서만 · 섹션 가운데 · 다른 요소 끝에 붙고 X · Y · W 표시, 오른쪽 손잡이로 폭 · 이미지는 아래 손잡이로 높이, 화살표 1px · Shift 10px, ⌘Z · Delete · 레이어 메뉴 삭제. 오른쪽 [모양] › [위치]: 지금 자리 · 휴대폰 [PC 배치 따르기] (좌표 입력칸은 두지 않음, 기획 2장 1번). 휴대폰 보기에서 끌면 휴대폰 자리만 따로. 기본 블록에 **빈 섹션**(`common-spacer`, 높이 낮게 · 보통 · 높게 = PC 120 · 240 · 400, 휴대폰 80 · 160 · 240) — 요소를 얹는 바탕. 켠 템플릿은 올리바만
- [x] T-384c 다이나 · 루마로 넓히기 — 세 템플릿이 같은 칸 표시(`data-section-root` · `data-field`)를 써서 켬 목록(관리자 `lib/fieldMove.ts`)에 넣기만 했다. 화면 확인(QA qa-verify-9a44 다이나 · qa-verify-0f77 루마)에서 고친 것: ① 얹은 요소로 섹션을 늘리는 높이가 템플릿이 정한 높이(루마 메인 비주얼 화면 가득)를 덮어 줄어들던 것 — 원래 높이를 재고 얹은 요소가 그보다 내려갈 때만 늘린다 ② 버튼 · 이미지를 끌면 브라우저가 링크째 끌어 가며 중간에 멈추던 것(세 템플릿 공통, 글 옮기기 포함) — 고른 칸의 링크 끌기를 막고 포인터가 끊겨도 놓은 자리까지 저장. 얹은 요소의 기본 자리(PC X 600 · Y 200)는 템플릿 글과 겹칠 수 있다 — 끌어서 옮기고, 자동으로 놓기는 아래 (나중) 항목
- [ ] (나중) 자동으로 보기 좋게 놓기 — [가운데 맞춤] · [옆 글 줄에 맞춤] 같은 버튼 또는 AI 자리 제안. 끌지 않아도 알아서 놓아 준다 (2026-12-26 사용자 요청, T-384 뒤)


---

## Phase 37: 디자인 스튜디오 2단계 · 블록 모양 고르기 (2026-12-26 사용자 결정 — `docs/CMS_Studio_Plan_v1.0.md` 13장 · 목업 `docs/mockups/studio-looks.html`)

블록마다 같은 템플릿 안의 다른 모양 3개(지금 + 새로 2개) 중에서 고르고, 헤더 3개 · 푸터 2개 중에서 고른다. 글 · 사진 · 목록 · 게시판 연결은 그대로 두고 모양만 바뀐다. 지금은 블록마다 모양이 하나뿐이라 같은 설정 칸을 그리는 모양을 새로 만든다 (사용자 결정 — 있는 디자인끼리 칸을 옮겨 바꾸는 방법은 쓰지 않음).
**방향 (13.1):** 직접 꾸미는 스튜디오와 AI 를 둘 다 만든다. 스튜디오를 먼저 만들고 AI 는 그 위에 얹는다. 그래서 ① 꾸미기 동작은 사람 · AI 가 같이 쓰는 이름 있는 명령으로 ② 모양마다 설명표(분위기 · 사진 비중 · 어울리는 업종)를 붙인다.
**시작 안내:** T-386 목업 승인 → T-387 a 올리바부터. T-387 은 저장 방식이 바뀌므로 머지 전 확인. 템플릿 전환 때 고른 모양은 지운다. 모양을 바꾸면 그 블록의 옮긴 글 거리는 지우고 얹은 요소는 둔다.

- [x] **T-386 기획안 · 목업** ✅ (Claude, 2026-12-27 — 목업 · 확인받을 것 6개 승인) — 기획 13장 · `docs/mockups/studio-looks.html`. 첫 회차 블록(템플릿마다 홈 블록 4개 + 헤더 · 푸터)과 새 모양, 스튜디오 교체 흐름, 확인받을 것 6개. 목업 승인을 받으면 [x]
- [x] **T-387 저장 · 홈페이지 그리기** ✅ (a · b · c) — 블록 `sections.style.look`(마이그레이션 없음) · 헤더 · 푸터는 사이트 설정. 모양 목록 · 설명표는 템플릿 manifest, 서버는 그 템플릿의 모양만 받음. 템플릿 전환 때 지움. PR 3개
  - [x] T-387a 올리바 ✅ (Claude, 2026-12-27) — 메뉴 카드(2칸 큰 사진 · 메뉴판 목록) · 소개(글 · 사진 · 넓은 사진 위 글) · 사진 모음(같은 크기 격자 · 가로 넘기기) · 오시는 길(지도 사진 · 넓은 사진 위 카드) + 헤더(가운데 로고 · 위 안내 띠) · 푸터(한 줄 간단). `PUT /sections/{id}/look` · 헤더 · 푸터는 떠 있는 요소 설정 `chrome`. 새 모양에만 있는 사진 칸은 고를 때 템플릿 예시 사진, 지우면 '이미지 없음'(사용자 결정). 칸 수 `columns` · 보일 개수 `limit`(PC · 휴대폰 따로, 사용자 요청 — 스튜디오 버튼은 T-388). 실제 블록에 사진 · 지도가 없어 소개 · 사진 모음 · 오시는 길 모양을 목업에서 고침(사용자 승인)
  - [x] T-387b 다이나 ✅ (Claude, 2026-12-27) — 서비스 카드(2칸 큰 사진 · 작은 사진 목록) · 숫자(제목 왼쪽 · 숫자 4칸 · 사진 바탕 위 숫자) · 소개(글 · 사진 · 가운데 글 · 사진 3칸) · 최근 소식(카드 3칸 · 대표 글 + 목록) + 헤더(위 안내 띠 · 꽉 찬 띠) · 푸터(한 줄 간단). 실제 블록에 맞춰 목업에서 고침, 왼쪽 세로 메뉴 대신 꽉 찬 띠
  - [x] T-387c 루마 ✅ (Claude, 2026-12-27) — 진료 과목(2칸 큰 사진 · 사진 없는 목록) · 의료진(카드 3칸 · 좌우 번갈아 줄) · 둘러보기(같은 크기 격자 · 큰 사진 + 작은 사진) · 오시는 길(넓은 지도 위 카드 · 아래 넓은 지도) + 헤더(위 안내 띠 · 처음부터 흰 바탕) · 푸터(한 줄 간단). 실제 블록에 맞춰 목업에서 고침
- [x] **T-388 스튜디오 교체** ✅ (a · b, 2026-12-27) — 칸 수 · 보일 개수를 쉬운 버튼으로([2칸][3칸][4칸] · 개수 − ＋, PC · 휴대폰 따로 — 2026-12-27 사용자 요청), 디자인 라이브러리 [교체] · 마우스 올리면 캔버스 미리 보기 · [되돌리기] · ⌘Z, 오른쪽 패널 [디자인 교체], 헤더 · 푸터 확인 창, 분위기 필터를 설명표로, 다른 모양이 없거나 보기 전용이면 흐리게
  - [x] T-388a 오른쪽 패널 ✅ (Claude, 2026-12-27) — 블록 [디자인 교체](모양 · 설명표 · 분위기 거르기, 지금 모양 표시, 고르면 캔버스 다시 그림 · ⌘Z · 알림 [되돌리기]), 헤더 · 푸터 디자인(페이지 패널, 확인 창 뒤 초안 · 알림 [되돌리기]), 다른 모양이 없거나 보기 전용이면 이유 안내. 칸 수 [1칸]~[4칸] · 보일 개수 − ＋(대표 목록 항목 수 기준, 모두 → 하나 적게, 항목 수에 닿으면 다시 모두), PC · 태블릿 · 휴대폰 따로. `GET /sections/looks`. 모양 저장은 `PUT /look` 뒤 디자인 전체(되돌리면 옮긴 거리도 돌아옴)
  - [x] T-388b 미리 보기 · 라이브러리 ✅ (Claude, 2026-12-27) — 모양 · 헤더 · 푸터 카드에 마우스 · 초점이 0.4초 머물면 캔버스를 그 모양으로 다시 그리고 '미리 보는 중' 띠, 떼면 원래대로(저장 안 함, 보기 전용도 됨). 홈페이지 미리보기 `look=대상:모양`(스튜디오 캔버스에서만). 디자인 라이브러리 — 고른 블록 종류를 볼 때 '‘블록’ 다른 디자인'(쓰는 중 · [교체] · [대신 새로 넣기] — 지금 블록 아래에 그 모양으로 하나 더, 알림 [되돌리기]는 넣은 블록 빼기), 헤더 · 푸터 묶음에 헤더 · 푸터 디자인(확인 창). 미리 보기는 빈 사진 칸을 비운 채로 — 예시 사진은 고를 때 들어간다
- [x] **T-389 내 디자인 저장 · 다시 넣기** ✅ (Claude, 2026-12-27 — DB 0092) — 오른쪽 패널 [모양] 맨 아래 [내 디자인 저장](이름 1~40자, 처음은 블록 이름, 고친 디자인 먼저 저장) → 디자인 라이브러리 [내 디자인](이름 · 종류 · 저장한 날, 검색, 누르면 고른 블록 아래에 따로 고치는 새 블록 · 알림 [되돌리기], 이름 바꾸기 · 지우기). 글 · 사진 · 디자인(모양 · 옮긴 거리 · 칸 수)을 그대로, 얹은 요소는 저장 안 함. 같은 템플릿에서만 — 바꾸면 숨기고 돌아오면 다시 보임. 사업체당 30개, 넣기는 블록 추가와 같은 페이지 규칙(그 페이지에 못 넣는 종류는 흐리게 이유). 보기 전용은 목록만. 사업체 파기 목록에 넣음

---

## Phase 38: 디자인 스튜디오 3단계 · AI 로 시작하고 말로 꾸미기 (2026-12-27 기획안 — `docs/CMS_Studio_Plan_v1.0.md` 14장, 2026-12-27 승인)

원본 구상 6장의 처음 만들기와 편집 중 요청을 둘 다. AI 의 답은 스튜디오 명령 목록이고 사람과 같은 검사를 거친다. AI 는 공개 · 결제 · 도메인 · 템플릿 바꾸기를 하지 않는다. 모르는 사업 정보는 확인 필요로 두고 공개를 막는다.
**시작 안내:** T-390 승인됨 (정할 것 5개 모두 권장안, 2026-12-27) · T-391 ~ T-397 끝 — Phase 38 끝. 말로 꾸미기(T-391~393) → 처음 만들기(T-394~395) → T-396 → T-397. AI 를 바꾸는 작업은 모두 머지 전 확인.

- [x] **T-390 기획안 · 목업** — 14장 · `docs/mockups/studio-ai.html`
- [x] **T-391 명령 목록 · 서버 검사** — 스튜디오 동작을 이름 있는 명령으로, AI 명령을 사람과 같은 규칙으로 검사
- [x] **T-392 말로 꾸미기 · 블록 하나** ✅ (Claude, 2026-12-28) — 블록만 고르고 요청하면 그 블록의 글 · 디자인 · 칸 수 · 보일 개수 · 모양 변경 목록(줄마다 체크 · 전 → 후 · 하지 않은 것과 이유), 디자인 · 모양은 캔버스 미리 보기(글은 [적용] 뒤 보임), [적용] 묶음 하나 · ⌘Z 한 번, [취소] · [다시 요청]. `POST /ai/studio-edit`(저장 안 함, 문구 추천 한도 공유, 고른 블록 정보만 AI 에). 기획 14.4.2
- [x] **T-393 말로 꾸미기 · 페이지 · 사이트** ✅ — PR 2개 (2026-12-28 사용자 승인: a 이 페이지 → b 사이트 전체, 글 미리 보기 넣기, 사이트 범위는 디자인 · 모양 · 헤더 · 푸터만, 블록 넣기는 알림 [되돌리기])
  - [x] **T-393a 이 페이지 전체** ✅ (Claude, 2026-12-28) — [이 블록] [이 페이지 전체] 범위, 페이지 전체는 블록 넣기 · 순서 · 숨기기 · 게시판 최근 글 연결 · 글 · 디자인 · 모양 · 헤더 · 푸터 모양. 블록 이름별 줄, 글도 캔버스에 미리 보기(새 메시지), 여러 모양 한 번에 미리 보기, 블록 넣기 · 헤더 · 푸터가 있으면 알림 [되돌리기]로 모두. 게시판은 별명으로만 AI 에. 기획 14.4.3
  - [x] **T-393b 사이트 전체** ✅ (Claude, 2026-12-28) — [사이트 전체] 범위, 여러 페이지 블록 디자인 · 모양 · 헤더 · 푸터만(글 · 넣기 · 순서 · 숨기기는 이유와 함께 거절), "N개 페이지, 블록 M개" 와 페이지 목록, 지금 페이지 · 헤더 · 푸터만 캔버스 미리 보기(다른 페이지는 [적용] 뒤 이름 눌러 이동 — 사용자 승인), 알림 [되돌리기] 하나로 모든 페이지. AI 에는 글을 보내지 않음, 페이지 30 · 블록 200 한도. 기획 14.4.4
- [x] **T-394 처음 만들기 · 구성안** — 한 줄 설명 · 추가 질문 · 템플릿 3개 · 페이지 · 블록 구성안 · 사용량
  - [x] **T-394a 서버** — 짧은 질문(최대 3개) · 추천 템플릿 3개와 페이지 · 블록 구성안(그 템플릿 예시 블록만, `페이지:순서` 자리) · 횟수 조회. 모델 실패 · 시간 초과면 업종 기본 질문 · 기본 구성안, 덜 고르면 기본 추천으로 채움 (`services/ai_start.py`)
  - [x] **T-394b 화면** — 대시보드 [AI 로 홈페이지 만들기] → 한 줄 소개 · 짧은 질문 · 구성안 (페이지 · 블록 빼기 · 더하기 · 위 · 아래 순서), 가입 업종 미리 채움. [초안 만들기]는 T-395 까지 누를 수 없게 (`pages/AiStartPage.tsx`)
- [x] **T-395 처음 만들기 · 초안 생성** — 문구 초안 · 확인 필요 · 실패한 페이지만 다시 · 중복 막기 · 버전 남기기
  - [x] **T-395a 서버** — [초안 만들기](횟수 1번 · 같은 요청 다시 보내도 한 번 · 다른 템플릿은 확인 뒤 템플릿 화면과 같은 절차로 바꿈 · 페이지마다 'AI 로 만들기 전' 버전) → 페이지마다 만들기(지금 블록을 초안에서 빼고 구성안 블록, AI 는 글 칸만 · 사실 칸은 예시 그대로 + 확인 필요 `style.review` · 고객 사진은 사진 칸에 · 실패하면 그 페이지 그대로 두고 다시). 작업 기록은 Redis 하루 · DB 변경 없음 (`services/ai_start_build.py`)
  - [x] **T-395b 화면** — 가게 사진 올리기(로고는 사이트 정보 링크 — 바로 공개되므로) · 다른 템플릿은 바로 바뀜 확인 뒤 다시 · ④ 만드는 중(실패해도 다음 페이지 계속) · 실패한 페이지만 [다시 만들기] · 다 만들면 홈 스튜디오 + 첫 안내 · 스튜디오 빈 페이지 AI 패널에 [AI 로 처음부터 만들기]. AI 답 뒤에 덧붙인 글은 버리고 읽음 (실제 Gemini)
- [x] **T-396 확인 필요 · 공개 막기** — 스튜디오 표시 · 이동 · [확인했어요] · 공개 점검
  - [x] **T-396a 서버** — 발행 전 검사 오류 REVIEW_NEEDED(숨긴 블록 제외) · 칸을 고치면(블록 저장 · 스튜디오 한꺼번에 저장 모두) 그 칸만 풀림(블록 전체 '*' 는 안 풀림) · `POST /sections/{id}/review/confirm` [확인했어요] · 페이지 예약 발행도 만들 때 막음
  - [x] **T-396b 스튜디오 화면** — 블록 · 칸 노란 표시 · 위쪽 "확인 필요 N곳 — [보기]" 차례로 이동 · [확인했어요] 버튼 · 발행이 막히면 그 자리로
- [x] **T-397 QA** ✅ (Claude, 2026-12-29) — AI 검수 시나리오 (원본 10장) 4개를 실제 Gemini · 시험 사업체(qa-verify-9443)로. 결과 `docs/qa/T-397-AI-검수.md`
  - 통과: AI 제목 고친 뒤 휴대폰 카드만 바꾸기(PC · 다른 블록 그대로, ⌘Z · 새로 고침 뒤 같음) · 직접 만든 블록에 AI 적용 → ⌘Z 한 번에 원래대로 · 말로 꾸미기 한도 바닥이면 막힘(횟수 안 셈)
  - 고침 ① 만드는 중 새로 고침하면 1단계로 돌아가 남은 페이지를 못 만들고 다시 시작하면 횟수를 또 씀 → `GET /ai/start/build/current` 로 마지막 작업을 찾아 남은 페이지만 이어서 ([처음부터 새로 만들기]도)
  - 고침 ② 구성안에서 AI 가 확인 필요라 한 블록이 초안에서 표시를 잃고, 목록 안 가격(메뉴 · 요금표)은 사실 칸으로 잡지 못해 예시 가격이 그대로 공개될 수 있었음 → 구성안 표시를 함께 보내고, 사실 칸은 늘 확인 필요(목록 항목에 사실 칸이 있으면 그 목록)
  - 고침 ③ 처음 만들기 횟수를 다 써도 질문 · 구성안까지 AI 를 부르고 마지막에야 막힘 → 소개 단계에서 알리고 [다음]을 막음, 서버도 질문 · 구성안을 422 로
  - 고침 ④ 말로 꾸미기가 실패하면 "바꿀 것 0개"가 같이 보이던 것 → "AI" 만

---

## Phase 39: 디자인 스튜디오 4단계 · 처음 오는 고객 흐름 (2026-12-29 기획안 — `docs/CMS_Studio_Plan_v1.0.md` 15장 · 목업 `docs/mockups/onboarding.html`, 2026-12-29 승인)

**담당: Codex** (2026-12-29 사용자 결정 — 디자인 판 Phase 40 과 같은 기간에 따로). 작업 안내 `docs/04-report/codex-signup-handoff.md` 를 먼저 읽는다 — 스튜디오 파일은 고치지 않는다.
**시작 안내:** T-398 끝 (2026-12-29 목업 승인 · 15.5 정한 것 7개 모두 권장안). T-399 → T-400 → T-401 → T-402 → T-403 차례로. 계정 하나에 사이트 하나 — 여러 사이트 · 별도 포털 앱은 하지 않는다. 가입 서버(T-400) · 가입 화면(T-401) · 로그인(T-402)은 DB · 로그인 · 권한이라 머지 전 확인. 실제 메일 · 로봇 방지 키는 운영 준비(2027-08~) 때.

- [x] **T-398 기획안 · 목업** ✅ (Claude, 2026-12-29) — 15장 · `mockups/onboarding.html` (실제 템플릿 화면), 정한 것 7개 모두 권장안, 보강: 가입 사이트는 자동 발행 안 함 · 견본 사업체 규칙 · 약관 문서는 운영 준비
- [ ] **T-399 서비스 소개 · 디자인 갤러리** — 홈페이지 앱 `/` · `/designs`, 견본 사업체 3개(demo-dyna · demo-oliva · demo-luma) 만들기 스크립트(검색 · 통계 · 파기 · 요금 제외, 문의 · 예약 · 회원 가입 서버에서 막기), 미리보기 띠(목록 · PC/휴대폰 · 상호 바꿔 보기 — 화면에서만 · 이 디자인으로 시작), 만드는 방법 고르기 · [고르기 어려워요], 고른 것을 브라우저에 잠깐 기억
- [ ] **T-400 가입 서버** — 자동 발행 안 함(첫 발행은 이메일 인증 뒤), 공개 가입 API (요청 번호로 한 번만 · 이메일 하나에 사이트 하나 · 주소 제안 · 막는 주소 · 시도 횟수 제한 · 로봇 방지 자리), 슈퍼 어드민 생성과 같은 함수, 시작 방법(design · ai · blank) 기록 · 빈 화면, 이메일 인증 링크(하루) · 다시 보내기(1분에 한 번) · 인증 전 첫 발행 막기 — **머지 전 확인**
- [ ] **T-401 가입 · 만드는 중 화면** — `/admin/signup` (고른 것 요약 · 주소 미리보기 · 약관), 만드는 중 단계 · 실패한 단계부터 다시, 방법별 첫 화면 · 첫 안내 — **머지 전 확인**
- [ ] **T-402 로그인 정리 · 비밀번호 찾기** — 이메일 · 비밀번호만(같은 이메일이 여러 사이트면 고르기), 비밀번호 찾기 메일, 대시보드 [스튜디오에서 이어서 만들기], 발행 때 이메일 인증 안내 — **머지 전 확인**
- [ ] **T-403 QA** — 원본 10장: 올리바 고르고 가입 도중 뒤로 갔다 와도 유지 · 완료 두 번 눌러도 사이트 하나 · 다른 사이트 자료 접근 거부 · 기존 관리자 · 방문자 로그인 · 320px 화면
## Phase 40: 디자인 스튜디오 5단계 · 디자인 판 · 피그마식 꾸미기 (2026-12-29 목업 승인 — `docs/CMS_Studio_Plan_v1.0.md` 16장 · 목업 `docs/mockups/design-board/index.html`)

가운데 캔버스를 실제 홈페이지(iframe)에서 피그마 같은 디자인 판으로 바꾸고, 실제 화면은 [미리보기]에서만. 오른쪽은 고른 것을 꾸미는 디자인 패널만, 페이지 설정은 왼쪽 [페이지] ⚙ 로.
**시작 안내:** T-404 끝 (정한 것 7개 — 16.8, 2026-12-29 모두 권장안). **Claude 가 먼저** (2026-12-29 사용자 결정 — 가입 흐름 Phase 39 는 Codex 가 같은 기간에) 2027-01 부터 T-405 부터 표 순서대로. GSAP 는 T-415a 때 홈페이지 앱에만 추가하고 CLAUDE.md 기술 표에 넣는다. T-405 는 a → b → c PR 3개, T-413 은 PR 3개(2027-01-01 바뀜), T-415 는 PR 2개. DB 를 바꾸는 T-414 · T-415 는 머지 전 확인 (T-413 은 DB 를 바꾸지 않게 됨 — a · b 는 그래도 머지 전 확인). 판 그림은 공개 화면과 같은 렌더러로 (정할 것 1).

- [x] **T-404 목업 · 기획안** ✅ (Claude, 2026-12-29) — 16장 · `docs/mockups/design-board/`, 목업 승인 · 정한 것 7개(모두 권장안)
- [x] **T-405 디자인 판 틀** ✅ (Claude, 2026-12-30) — PR 3개
  - [x] **T-405a 홈페이지 판 모드** ✅ (Claude, 2026-12-29) — 움직임 · 링크 · 자동 넘김 · 따라오는 헤더 끔, 슬라이드는 고른 장만, 칸마다 자리(data-field 상자)를 관리자에 보냄
    - 미리보기 주소 `design=1&board=1&vh=` 일 때만 `components/design/BoardMode.tsx` (방문자 · 지금 스튜디오 그대로). `lib/boardMode.ts`: 화면 높이(vh) 단위를 판 높이(PC 900 · 휴대폰 844)로 고정, 화면에 붙은 요소는 첫 화면 안 제자리, 늦게 뜨는 사진 바로. 메시지 `layout`(섹션 · 칸 · 슬라이드 · 카드 순번 · 헤더 · 푸터 · 떠 있는 요소, 바뀐 때만 · 최대 0.4초 안에) · `slide`(장 바꾸기)
    - 시험: 홈페이지 18 · 관리자 3. 실제 화면 다이나 · 올리바 · 루마 × PC · 휴대폰 6가지 — 오류 0, 칸 자리 오차 0.05px 이내, 링크 안 넘어감, 붙은 요소 0, 다이나 슬라이드 장 바꾸기 확인
  - [x] **T-405b 판 화면** ✅ (Claude, 2026-12-30) — PC · 휴대폰 판 나란히, 이동 · 확대, 섹션 틀 · 이름 · 크기, 고르기 · 끌기 · 크기 손잡이, 레이어와 서로 고르기, 슬라이드 장 바꾸기 단추, 실제 화면은 [미리보기]만
    - 가운데 기본이 디자인 판: 판 높이 = 홈페이지가 보낸 페이지 높이(최대 30000), 맞춤은 폭에 맞추고 맨 위부터, 판 안 휠 → 판 이동 · ⌘ 확대(메시지 `wheel`), 레이어에서 고른 섹션이 판 밖이면 그쪽으로. `BoardOverlay` 섹션 이름 · 크기 · 고른 틀 · 슬라이드 [1 2 3](오른쪽 아래, 두 판 함께). 고르기 · 두 번 눌러 고치기 · 끌기 · 손잡이는 지금 캔버스 연결 그대로. 위 오른쪽 [디자인 판 | 실제 화면] 고르기 — T-416 뒤 뺀다
    - 시험: 관리자 판 6 · 자리 읽기 · 크기 9, 홈페이지 휠 1. 실제: 다이나 · 루마 스튜디오(관리자 빌드 + 판 모드 홈페이지) — 판 1440×7373 · 390×7705, 이름표, 슬라이드 3장 바꾸기, 휠 이동, 이름표 고르기 · 파란 틀, 글 두 번 눌러 고치기, 실제 화면 오가기, 오류 0. 올리바는 시험 로그인 파일이 지워져 T-405a 판 모드 확인으로 갈음
  - [x] **T-405c 패널 정리** ✅ (Claude, 2026-12-30) — 피그마식 위 막대(기기 · 너비 · 기록 · 확대 · 발행 펼침) · 왼쪽 패널(작은 글 · 28px 줄 · 올렸을 때만 단추 · 주소) · 얇은 스크롤 막대, 페이지 설정 창을 왼쪽 [페이지] ⚙ 로, 오른쪽은 디자인만
    - 위 막대(목업 `.fgt` 그대로): [▦ ▾] 메뉴(관리자로 · 이 페이지 설정 · 사이트 설정) · 사이트 / 페이지 · 되돌리기, 가운데 기기 4개 + 너비(나란히는 1440 · 390), 오른쪽 저장됨 · 발행됨 · 보는 사람 · ▷ 미리보기(⌘P) · [기록 ▾](발행 이력 · 버전 · 이번에 고친 것 — 누르면 그 전으로) · [확대 ▾](확대 · 축소 · 맞춤 · 50 · 100 · 200%, 판 배율과 같은 값) · [발행 | ▾](예약 발행 · 예약 취소 · 발행 취소 · 발행 전 미리보기). 권한 없는 사람은 [검토 요청]. 어두운 펼침 `ToolbarMenu`
    - 왼쪽: 목업이 실제 스튜디오 틀에 덮은 모양을 `studioPanels.css` 로 그대로(.studio-* 안에서만). 줄 28px · 12px 글 · 회색 아이콘 · 끌기 · 눈 · 더보기 · ⚙ 는 올렸을 때 · 고른 줄만, 페이지 주소도 올렸을 때. 스크롤 막대는 얇게, 마우스 올린 곳만
    - 페이지 설정 창 `PageSettingsFlyout`: 왼쪽 [페이지] 줄 ⚙(다른 페이지도 — 그때는 스튜디오 그대로, 블록 수 없음) · 위 막대 메뉴. 예전 오른쪽 [페이지] 탭 내용 그대로. 고친 표시를 섹션 폼(contentDirty) · 창(settingsDirty)으로 나눠 — 창을 연 채 블록을 골라도 막지 않고, 창을 닫을 때만 묻는다. 지금 페이지 주소를 바꾸면 창이 새 주소로 이어진다
    - 오른쪽: [페이지][디자인] 탭을 없애고 디자인만 — 아무것도 안 고르면 '고른 것이 없어요' · ⚙ 안내 · 헤더 · 푸터 디자인(공통 영역은 T-413)
    - 시험: 스튜디오 새 7 · 고친 것 13 · 고친 표시 4. 실제: 다이나 스튜디오(1600 · 1280 · 1100 창) — 펼침 4개 · 확대 100% · 줄 28px · ⚙ 창 열기 · 닫기, 목업과 나란히 비교, 오류 0
- [x] **T-406 피그마식 디자인 패널** ✅ (2026-12-30) — 색(16진수 · 투명도 · 팔레트) · 글(글꼴 · 굵기 · 크기 PC/휴대폰 · 줄 간격 · 자간 · 정렬) · 바깥 · 안쪽 여백 · 글 배경 · 둥글기 · 크기 · 사진 비율 고정, `sections.style` 칸별 값, 세 템플릿 홈페이지 그리기 — PR 2개
  - [x] **T-406a 저장 · 홈페이지** ✅ (Claude, 2026-12-30) — `style.text[칸 경로]` 에 요소 디자인 값을 더함 (데이터베이스 변경 없음)
    - 모든 화면: weight(100~900) · lineHeight(px) · letterSpacing · align · color/bg(#RRGGBBAA 투명도) · radius · border · opacity · fit(사진) · ratioLock. PC · 휴대폰 따로: size · margin · padding(네 방향 t · r · b · l, 0~240) · w(≤1440) · h(≤4000) — 휴대폰을 안 정하면 PC 값. 서버가 범위 밖 · 모르는 값은 400, 비운 여백 묶음은 빼고 저장
    - 홈페이지 `textCss`: 그 칸에 !important CSS, 너비는 화면보다 넓어지지 않게, 비율 고정이면 높이는 비율로, 굵기가 예전 굵게보다 앞섬, 줄 안 글(span · a)은 여백 · 배경이 먹게 줄 안 상자(템플릿이 정한 표시는 그대로)
    - 시험: 서버 15 · 홈페이지 4. 실제: 다이나 · 루마 시험 사업체 홈 섹션 글 · 사진에 저장 → PC · 휴대폰 미리보기에서 값대로(휴대폰 사진은 화면 폭에 맞춰 줄고 비율 유지) → 원래 디자인으로 되돌림. 올리바는 시험 로그인 파일이 없어 같은 칸 표시 방식으로 갈음
  - [x] **T-406b 스튜디오 패널** ✅ (Claude, 2026-12-30) — 판 · 레이어에서 글 · 사진 · 버튼 하나를 고르면 [모양] 탭이 목업 오른쪽 칸 그대로(`ElementDesignPanel`, 목업 .fg 규칙 `elementPanel.css`)
    - 글: 위치 · 크기(X · Y 는 옮길 수 있는 템플릿 칸만, W · H, 섹션 왼쪽 · 가운데 · 오른쪽 붙이기 · 원래 자리로 · 휴대폰 PC 배치 따르기) · 글자(글꼴 · 굵기 · 크기 · 줄 높이 · 글자 사이 · 정렬 · 굵게 · 기울임) · 채우기(글자색 · 투명도 · 템플릿 색 견본) · 글 뒤 배경(＋/－ · 색 투명도 · 모서리) · 여백 · 간격(바깥 · 안쪽 네 방향, 네 방향 같이)
    - 사진: 위치 · 크기(비율 고정 — 판이 잰 크기로 다른 쪽도) · 사진(미리보기 · [바꾸기] 창 · 꽉 채우기/다 보이기) · 모서리 · 테두리 · 효과(투명도) · 여백. 버튼: 판이 버튼이라고 알려 준 칸 · 이름에 button 이면 버튼 색 · 글자색 · 모서리
    - 위치 · 크기 · 글자 크기 · 여백은 지금 기기만(휴대폰은 PC 값을 흐리게 따름), 나머지는 모든 화면. 바꾸면 판에 바로, ⌘Z. [섹션 디자인]으로 블록 칸에 돌아감. 얹은 요소는 상자 자리(T-384b) 그대로
    - 판이 잰 자리를 저장소에(`boardLayouts`) — 크기 흐린 값 · 섹션에 붙이기. 색 글자 칸은 6자리일 때 바로, 3자리는 칸을 떠날 때
    - 목업에 있지만 뒤 작업으로 둔 것: 내용 글 칸(지금은 [내용] 탭 · 두 번 눌러 고치기), 링크(T-417), 디자인 복사(T-407), 글자 스타일 저장(T-414), 밑줄(저장 값 없음 — 필요하면 따로)
    - 시험: 스튜디오 새 5 · 고친 5 · 도우미 4. 실제: 다이나 · 루마 시험 사업체에서 글 · 사진 고르고 굵기 · 글 뒤 배경 · 여백 · 사진 채우기 · 모서리 → 판에 바로 · 저장 → 원래 디자인으로 되돌림, 목업과 나란히 비교
- [x] **T-417 링크 칸** (2026-12-29 추가 — T-406 다음) — 글 · 버튼 · 사진 [링크]: 갈 곳 8가지(페이지 · 섹션으로 · 다른 사이트 · 전화 · 이메일 · 문의 창 · 파일 · 게시판 글), 글 일부 링크(고를 때 작은 막대), 판 🔗 표시 · 올리면 갈 곳, 발행 전 지운 페이지 링크 검사 · [고치기], 템플릿 링크 🔒 · 메뉴 관리로
  - PR 3개로 나눔 (2026-12-30 계획 승인): a 서버 · 홈페이지 → b 스튜디오 [링크] 칸 · 판 🔗 · 🔒 → c 글 일부 링크 · 발행 전 [고치기]
  - [x] **T-417a 링크 저장 · 홈페이지 동작** (2026-12-30) — `sections.style.link[칸 경로]` = 가는 곳 8가지(page · anchor · url+newTab · tel(비우면 대표 번호) · email · consult · file · post), 서버가 종류마다 꼭 있는 값 · 주소 형식을 막고(javascript: · // 막음) 종류에 안 쓰는 값은 버린다. 마이그레이션 없음. 홈페이지 `components/ElementLinks.tsx` 가 `data-section-id` · `data-field` 로 칸을 찾아 링크 역할(role=link · Tab · Enter · 손가락 모양)을 단다 — 템플릿 링크 · 버튼 안 칸과 글 안 링크는 그것이 먼저, 편집 모드에서는 안 단다, 글이 얹힌 배경 사진은 누른 자리 아래 사진으로. 섹션으로는 부드럽게 내려가고, 간편상담은 다이나 · 루마 퀵메뉴 창을 열고(없으면 문의 페이지), 다른 사이트 · 파일은 새 탭. 없는 페이지 링크는 달지 않는다. 발행 전 검사: 지운 · 휴지통 · 비공개 페이지, 이 페이지에 없는 섹션, 지웠거나 공개 안 한 게시글 → 경고. 템플릿을 바꾸면 링크는 옮기지 않고 알린다, AI 디자인 바꾸기로는 못 바꾼다. 서버 테스트 15개 · 홈페이지 15개, 다이나 · 루마 실제 확인(시험 사업체, 되돌림)
  - [x] **T-417b 스튜디오 [링크] 칸** (2026-12-30) — 오른쪽 요소 칸에 [링크] 영역(목업 linkSec: 글 · 버튼은 위쪽, 사진은 효과 뒤). 가는 곳 8가지를 고르고 종류마다 페이지 · 섹션 · 게시판 → 글 고르기, 주소 · 번호 · 이메일 칸(칸을 떠나거나 Enter 에 저장), 덜 고르면 저장하지 않고 안내, 아래 한 줄 '📄 회사소개 /about'. 글 · 사진은 ＋ 로 걸고 － 로 빼며 `style.link` 에 저장(⌘Z). 템플릿이 준 주소 칸이 있는 버튼 · 링크(카드 제목 · 설명 포함)는 그 주소 칸에 `page:` · `post:게시판:글` · `#section-{id}` · `#consult` · tel: · mailto: · https 로 쓰고 — 홈페이지가 바꿔 단다(편집 모드에서는 안 바꿈), 새 탭은 템플릿이 정한다. 캔버스에서 버튼을 두 번 눌러 여는 [링크 고치기] 창도 같은 고르기로 바꿨다(고르지 않으면 예전 주소 그대로). 주소 칸이 없는 템플릿 링크는 🔒 + [메뉴 관리에서 바꾸기]. 판에 🔗(올리면 갈 곳) · 지운 페이지 ⚠ · 🔒 은 고른 섹션만, 같은 주소 칸은 표시 하나. 발행 전 검사가 주소 칸의 page: · post: · #section- 도 본다. AI 말로 꾸미기는 링크를 바꾸지 않는다. 파일은 주소를 넣거나 이 페이지 사진에서 고른다(PDF 같은 파일 올리기는 아직 없음). 관리자 테스트 12개 · 홈페이지 3개 · 서버 1개, 다이나 실제 확인(시험 사업체, 되돌림)
  - [x] **T-417c 글 일부 링크 · 발행 전 [고치기]** (2026-12-30) — 판에서 글을 두 번 눌러 고칠 때 몇 글자를 고르면 작은 검은 막대 [🔗 링크](⌘K · Ctrl+K 도) → '글 일부에 링크' 창에서 요소 칸 [링크]와 같은 고르기로 [링크 걸기] · 링크 안을 고르면 [바꾸기] · [링크 빼기]. 고른 곳은 캔버스가 기억하고 창이 열린 동안 고치기는 이어진다. 저장은 서식 글 `<a href>` 그대로(T-065-A) — `page:` · `post:` · `#section-` · `#consult` 도 받고(서버 · 홈페이지 정리 규칙), 다른 사이트 주소만 새 탭. 서식을 받는 글자 칸(템플릿 공용 글 칸)은 처음 링크를 걸 때 줄바꿈을 지킨 서식 글이 된다. 판에서 글 안 링크는 파란 밑줄, 홈페이지가 바꿔 단 주소는 저장할 때 원래 값으로. 패널 '글 안 링크 N개' 목록(가는 곳 · 하나씩 빼기). 발행 창 '고칠 링크 N개' 안내, 링크 문제 [고치기]는 그 칸의 [모양] → [링크]로. 판 ⚠ 에 지운 섹션으로 가는 링크도. 레이어 이름은 글 안 링크 태그 자리에 띄어쓰기를 넣지 않는다. 관리자 테스트 5개 · 홈페이지 5개 · 서버 5개, 다이나 실제 확인(막대 · ⌘K 둘 다, 두 번째 고치기 뒤에도 page: 유지, 되돌림)
- [x] **T-407 작은 도구** (2026-12-30) — 디자인만 복사 · 붙이기(⌘⌥C · ⌘⌥V, 요소 칸 위 [디자인 복사] · [디자인 붙이기] 단추 — 복사한 게 없으면 흐리게, 판 안에서 눌러도 같다, 맥 Option 글자는 자판 자리로): `style.text[칸]` 의 모양만 — 글 · 위치(style.move) · 크기(w · h) · 비율 고정 · 링크는 안 옮김, 글 모양(글꼴 · 크기 · 색 · 굵기 · 줄 간격 · 자간 · 정렬)은 글 · 버튼끼리, 사진 맞춤은 사진끼리, 여백 · 배경 · 모서리 · 테두리 · 투명도는 서로, 복사한 쪽에 없는 값은 그대로, ⌘Z. Option 거리: 고른 것과 마우스 밑 요소(없으면 그 섹션) 사이 빨간 선 · 판 픽셀 숫자 — 감싸면 네 방향, 떨어지면 그 사이, 확대해도 숫자 크기 같음. 단축키 모음: ⌘ / · 왼쪽 위 메뉴, 목록은 `lib/designShortcuts.ts` 한 곳(윈도우는 Ctrl · Alt). 여러 요소에 한 번에 붙이기는 T-408, 애니메이션 · 올렸을 때 모양 복사는 T-409 · T-410 에서. 관리자 테스트 5개 · 홈페이지 3개, 다이나 실제 확인(되돌림)
- [x] **T-408 여러 개 고르기 · 자동 간격 묶음** — Shift 고르기 · 줄 맞추기 · 같은 간격 · 묶기 · 풀기, 숨기거나 글이 길어져도 간격 유지
  - [x] **T-408a 여러 개 고르기 · 패널** (2026-12-31, PR 2개 중 1 — 사용자 승인) — 판 · 레이어 목록에서 Shift 로 같은 섹션 칸 더하기 · 빼기(다른 섹션이면 그 칸 하나, 하나 남으면 하나 고르기, 다른 것을 고르면 풂, 최대 50개). 판은 칸마다 파란 테두리 + 전체 틀 "N개 고름"(나란히 볼 때 두 화면 다), Shift 누를 때 글자 긁힘 막음. 오른쪽 [N개 고름] 칸: 고른 요소 목록, 줄 맞추기(왼 · 가운데 · 오른 · 위 · 가운데 · 아래 — 고른 것 전체 틀 기준), 같은 간격(세로로 · 가로로, 0~400px, 맨 위 · 왼쪽 칸은 제자리), 고른 칸마다 디자인 붙이기(종류 맞는 모양만). 고른 것 중 하나를 끌거나 화살표를 누르면 다 같이(정할 것 2 권장안). 줄 맞추기 · 같은 간격 · 함께 끌기는 지금 `style.move` 로 — 옮기기를 켠 템플릿(올리바 · 다이나 · 루마)의 글 · 버튼만, 사진 · 연결한 목록 칸은 제자리. 판이 상자를 재서 'moves' 한 번에, ⌘Z 한 번. 저장 형식 · 서버 그대로. 관리자 테스트 5개 · 홈페이지 6개, 다이나 · 루마 실제 확인(되돌림)
  - [x] **T-408b 자동 간격 묶음** (2026-12-31) — `style.groups = [{id, dir: v|h, gap 0~400, fields 2~20}]` (블록마다 20개, 칸 하나는 묶음 하나에만 — 서버 `FieldGroup` 이 검사). [N개 고름] 칸 [묶기] — 판에 보이는 차례(세로면 위부터 · 가로면 왼쪽부터)로, 겹치는 예전 묶음은 풂. 묶인 요소를 고르면 [자동 간격 묶음] 칸(방향 · 간격 · [묶음 풀기]), 판에 보라색 점선 틀. 홈페이지는 묶인 칸에 표시(`--cms-group`)를 달고 그린 뒤 재서(`fitGroups`, 휴대폰 맞춤 전에) 앞 칸 끝 + 간격에 다음 칸을 `--group-x · y` 로 — 숨긴(크기 0) 칸은 건너뛰고, 글이 길어지거나 글꼴 · 사진이 늦게 와도 다시 맞춤. 저장 값은 그대로. 묶인 칸을 끌거나 화살표 → 묶음 전체(정할 것 1 권장안), 보낼 거리는 보정을 뺀 값. 묶음 밖 글은 밀지 않는다(겹칠 수 있음 — 사용자에게 알림). 템플릿 전환 · 되살린 블록 · 블록 모양 바꾸기 때 옮긴 거리와 같이 지우고 전환 안내에 "자동 간격 묶음은 새 템플릿에서 풀려요", AI 디자인 명령은 못 바꿈. DB 표 그대로. 서버 · 관리자 · 홈페이지 테스트, 다이나 · 루마 실제 확인(간격 50 → 글 키워도 50, 끌면 함께 — 되돌림)
- [x] **T-409 애니메이션 설정 창** — 모든 요소 같은 단추, 나타날 때 10가지 · 지연 · 길이 · 곡선 · 반복 · 차례로, 스크롤에 맞춰 6가지 · 세기 · 방향, 효과 위 마우스로 미리보기, 홈페이지는 움직임 줄이기 설정 존중
  - [x] **T-409a 서버 · 홈페이지** (2026-12-31, PR 2개 중 1 — 사용자 승인) — `style.anim = {칸 경로 또는 "*"(블록 전체): {kind: enter | scroll, …}}` 서버 `ElementAnim` 검사(나타날 때: 효과 10 · 시작 view · load · hover · 길이 · 늦게 시작 200~2000ms · 곡선 이름 4 · 거리 3 · 한 번만/볼 때마다, 스크롤: 효과 6 · 세기 10~100 · 방향 4 · 부드럽게 — 종류에 안 쓰는 값은 버림, 곡선은 이름만 받아 CSS 를 그대로 받지 않음). 홈페이지: 칸에 표시(`--cms-anim`) · 움직임 CSS 를 `html.cms-anim-on` 아래에서만, 그리기 전 작은 스크립트가 켬(움직임 줄이기면 안 켬 · 4초 안에 준비 안 되면 끔), `FieldAnim` 이 화면에 들어오면 `cms-in`(볼 때마다면 나가면 되감기) · 스크롤 효과 값을 매 화면, 휴대폰 세기 절반. 움직임은 transform · filter 로만 — 옮긴 거리 · 요소 투명도와 안 겹침, 자동 간격 묶음 · 휴대폰 맞춤은 움직임을 뺀 자리로 잼. 스튜디오 캔버스 · 편집 모드 · 움직임 줄이기 · 화면 그리기 꺼짐(검색 로봇)은 처음부터 다 보임. 고객이 고른 효과가 템플릿 효과 대신(다이나 나타나기는 그 칸을 건너뜀 — 사용자 결정). 템플릿 전환: 블록 전체 애니메이션은 늘, 칸 애니메이션은 같은 종류 블록이면 옮기고 아니면 안내 "글 · 사진 애니메이션은 블록 모양이 달라 옮기지 않아요". AI 디자인 명령은 못 바꿈(사용자 결정). 전환 안내에 링크 · 애니메이션 이름도 우리말로. 서버 · 관리자 · 홈페이지 테스트, 다이나 · 루마 실제 확인(되돌림)
  - [x] **T-409b 스튜디오 설정 창** (2026-12-31) — 글 · 사진 · 버튼 칸 맨 아래 · 섹션 디자인에 같은 [애니메이션 설정] 단추(옆에 지금 효과 "톡 튀어나오기 · 0.7초" · "↕ 들어올수록 커지기 · 세기 60%"). 창(`AnimSec` · `AnimDialog`): [나타날 때 · 스크롤에 맞춰], 왼쪽 효과 10 · 6가지 작은 그림, 오른쪽 큰 미리보기 — 효과에 마우스만 올려도 그 효과로 · [다시 보기], 시작 · 길이 · 늦게 시작 · 움직임 · 거리 · 몇 번 / 세기 · 방향 · 부드럽게, [적용]해야 저장(⌘Z 한 번), 있으면 [애니메이션 없애기]. 섹션은 `anim["*"]`. 판: 효과 달린 요소 오른쪽 위 ✦ · ↕ (`AnimBadges`, 고를 수 없는 표시). 고침: 블록 전체 효과 표시가 안쪽 글 · 사진으로 물려 내려가 판 표시가 13개 더 나오던 것 — `@property --cms-anim` 물려받지 않게 + 부모와 같은 값은 빼기(`ownAnimMark`, 홈페이지 움직임 · 다이나 나타나기 건너뛰기 · 자리 재기도). 관리자 · 홈페이지 테스트, 다이나 · 루마 실제 확인(되돌림)
- [x] **T-410 마우스 올렸을 때 모양** (2026-12-31) — 글 · 사진 · 버튼 칸 [마우스 올렸을 때]: ＋ 로 켜면 떠오르기 6px · 커지기 102% · 그림자 · 색 진하게 8%(목업 값), [평소 모양 · 올렸을 때 보기]로 판에서 그 요소만 바뀐 모습, ⌘Z. 저장 `style.hover[칸]`(서버 `ElementHover`, DB 표 그대로). 판은 올려도 그대로 · 아래에 "↖ 올리면 바뀜". 홈페이지는 마우스 기기에서만 0.25초, 움직임 줄이기면 바로, 다이나 나타나기(gsap)가 남긴 위치보다 앞서게 !important, 스크롤 효과 칸은 떠오르기 · 커지기 빼고. 나타날 때 효과는 끝나면 놓게(`backwards`). 같은 종류 블록이면 전환 때 옮김 · AI 는 못 바꿈(사용자 결정). 디자인 복사 · 붙이기에 애니메이션 · 마우스 올렸을 때도 함께(T-407 남은 것). 서버 · 관리자 · 홈페이지 테스트, 다이나 · 루마 실제 확인 — PC 떠오름 · 휴대폰 안 바뀜 · 움직임 줄이기 바로(되돌림)
- [x] **T-411 카드 묶음** — 카드 하나 · 묶음 고르기, 개수 · 한 줄 수(PC · 휴대폰) · 간격 · 격자 / 슬라이드 / 세로 목록 · 슬라이드 옵션 · 카드 모양 · 차례로 애니메이션 — PR 3개 (2026-12-31 승인: 나란히 놓는 목록만 · 보이는 수 · 숨기기는 디자인으로만 · 슬라이드 직접 · 같은 블록이면 전환 때 옮김 · AI 는 묶음 효과 · 카드 하나 못 바꿈)
  - [x] **T-411a 서버 · 홈페이지** (2027-01-01) — 기존 섹션 디자인의 목록(`data-style-grid`) · 카드 모양에 더해 기기별 `gapY` 줄 사이 · `cardPad` 카드 안 여백 · `cardBg` 카드 채우기 · `listMode` 격자 / 세로 목록(한 줄에 하나), 기기와 상관없는 `style.cards` = {hover 마우스 올렸을 때, anim 나타날 때 효과, stagger 차례로, gap 40~400ms} · `style.card["몇 번째"]` = {bg · border · radius · hidden}(0~49). 홈페이지 `lib/cardGroup.ts` — 카드 = 목록 바로 아래 요소, 차례로는 24장까지 · 늦게 시작 4초까지, 카드 마우스 올렸을 때는 판에서 그대로(`cms-hover-on` 만). 표시 더 단 목록: 공통 블록 카드 · 사진 목록, 루마 진료정보 퀵패널, 올리바 와인 · 원칙. 같은 종류 블록이면 전환 때 옮김, AI 디자인 명령은 cards · card 막음. 서버 · 홈페이지 테스트, 다이나 · 루마 실제 확인 — 2칸 · 줄 사이 48 · 둘째 카드 숨김 · 첫 카드만 색 · 둥글기, 휴대폰 세로 목록, 차례로 0 · 0.2 · 0.4초, 마우스 올리면 떠오름(휴대폰은 안 바뀜) · 움직임 줄이기면 효과 없음(되돌림)
  - [x] **T-411b 스튜디오** (2027-01-01) — 판에서 카드 안을 누르면 카드 묶음('@cards'), 한 번 더 누르면 그 카드 하나('@card.N'), 또 누르면 누른 칸(⌘ · Ctrl 누르고 누르면 바로 칸), 다른 카드는 바로 카드 하나 — `pickTarget`. 묶음 · 카드를 고르면 다른 카드에 파란 점선(`CardOutlines`), 이름표 "카드 묶음 · 5개" · "카드 2 · 이 카드만", 디자인 탭으로, 지우기 키는 블록을 안 지움. 카드 묶음 패널(`CardsPanel`): 배치 격자 / 세로 목록 · 보이는 카드 수(전체 N개) · [＋ 카드 추가]=내용 탭 · 한 줄에 몇 개 PC · 휴대폰(고치는 기기만) · 카드 사이 · 줄 사이 · 카드 안 여백 · 카드 채우기 · 모서리 · 테두리 · 그림자 · 마우스 올렸을 때(판에서 카드마다 보기) · 애니메이션 창(나타날 때만, 카드 3장 미리보기, 카드가 차례로 · 한 장씩 늦게) · [템플릿 처음 배치로]. 카드 하나 패널: 배경 · 모서리 · 테두리(묶음대로 / 테두리 / 없음) · 숨기기 — 숨긴 카드는 판에서 흐리게(다시 골라 풀 수 있게). 관리자 · 홈페이지 테스트, 다이나 · 루마 실제 확인(묶음 → 카드 → 칸 · 칸 수 2 · 마우스 올렸을 때 · 차례로 · 숨기기 흐리게 · 지우기 키 · ⌘Z, 실제 화면 2칸 · 0.12초 차례로, 되돌림)
  - [x] **T-411c 슬라이드** (2027-01-01) — 배치에 슬라이드(`listMode: 'slide'`, 기기마다 — 휴대폰만 슬라이드도 됨), 한 번에 보일 수 = 칸 수. 넘기기 값 `style.cards.slide` {fx 옆으로 밀기 · 서서히, auto 0~15초, arrows, dots, loop 끝나면 처음으로, drag 끌기}. 홈페이지 `lib/cardSlide` 가 목록 표시(`--cms-slide` · `--cms-per` · `--cms-slide-set`)를 읽어 화살표 · 점 · 저절로(마우스 올리면 멈춤 · 움직임 줄이기면 끔) · 마우스 끌기 · 서서히(한 장씩)를 붙인다, 판 · 편집 모드는 멈춘 채 고른 카드로 넘겨 보여 준다. 템플릿 원래 슬라이드(루마 둘러보기 · 의료진, `data-style-slider`)는 판에서 누르면 '템플릿 슬라이드' 패널 — 그 슬라이드가 고칠 수 있는 값만(둘러보기: 저절로 · 화살표 · 진행 막대 · 처음으로 · 끌기, 의료진: 저절로 · 화살표 · 처음으로), 처음 값은 템플릿대로 · [템플릿 처음대로]. 전환은 카드 묶음과 같이 옮기고 AI 는 못 바꿈. 서버 · 관리자 · 홈페이지 테스트, 다이나 · 루마 실제 확인(슬라이드 2장씩 · 다음 · 5초 저절로 · 서서히 · 루마 둘러보기 화살표 끄기 · 저절로, 모양 · 내용 · 디자인 되돌림)
- [x] **T-412 슬라이드 설정** — 장 목록(보기 · 복제 · 숨기기 · 추가 · 순서) · 넘기기(저절로 · 효과 6 · 속도 · 멈춤 · 끌기 · 처음으로) · 표시(화살표 · 몇 번째 · 재생 단추) · 높이 · 바뀔 때 글 애니메이션 — PR 3개 (2027-01-01 승인: 숨기기는 장 내용에 `hidden: true` · 효과 6개는 두 템플릿 모두(올리바는 아치 안) · 다이나 브랜드 소개 사진 포함, 같은 종류 블록이면 전환 때 옮김 · AI 는 못 바꿈)
  - [x] **T-412a 서버 · 홈페이지** (2027-01-01) — `style.slideshow` {fx 옆으로 밀기 · 서서히 · 커지며 · 위로 덮기 · 돌려 넘기기 · 천천히 다가가기, speed 200~2000ms, auto 0~15초, pause 마우스 올리면 멈춤, drag, loop, arrows 없음 · 양옆 · 아래 모아서, pager 없음 · 점 · 숫자 · 진행 막대, play, text 장이 바뀔 때 글(나타날 때 효과만) · textGap} — 비운 값은 템플릿 처음 값. 기기마다 `slideHeight`(0 = 화면 가득, 240~1200px). 홈페이지 `lib/slideshow.ts` — 다이나 메인 비주얼은 스와이퍼 효과(서서히 · creative), 올리바 메인 사진은 CSS 효과(`data-slide-fx`, 아치 안) · 화살표 · 숫자 · 막대 · 재생 단추를 새로 달고(처음엔 숨김), 다이나 브랜드 소개 사진은 부채꼴 모양 그대로 빠르기 · 저절로 · 멈춤 · 끌기 · 처음으로만. 세 곳 모두 `hidden: true` 장은 빼고 편집 칸 번호는 원래 자리. 장이 바뀐 뒤(`data-slide-changed`)에만 글 움직임 — 첫 화면 글은 그대로. 저절로를 끄면 재생 단추도 숨김, 숫자만 고르면 '2 / 3'. 판은 스와이퍼가 아닌 슬라이드도 장 수를 읽고 장 바꾸기(`SLIDESHOW_SHOW_EVENT`). 같은 종류 블록이면 전환 때 옮김, AI 는 slideshow · slideHeight 막음. 서버 · 홈페이지 테스트, 다이나 실제 확인(서서히 · 1.2초 · 3초 · 양옆 화살표 · 숫자 · 높이 600 · 휴대폰 화면 가득 · 글 위로 · 돌려 넘기기 · 아래 화살표 · 막대, 되돌림), 올리바는 시험 계정이 없어 템플릿 미리보기에서 효과 6개 확인
  - [x] **T-412b 스튜디오 창** (2027-01-01) — 섹션을 고르면 디자인(모양) 탭에 '슬라이드 넘기기 · 표시 · 높이 · 바뀔 때 글'(`SlideshowSec`). 판이 섹션마다 고칠 수 있는 값(`data-style-slideshow`)과 템플릿 처음 값(`data-slide-base`)을 보내 주고(`slideshow` 자리 정보), 창은 그 값만 · 처음 값을 보여 준다 — 다이나 브랜드 소개 사진은 넘기기 값만. 효과 6가지 단추, 빠르기(ms), 저절로 넘기기(켜면 몇 초마다 · 마우스 올리면 멈추기), 손으로 끌기, 끝나면 처음으로, 화살표 없음 · 양옆 · 아래 모아서, 몇 번째 없음 · 점 · 숫자 1/3 · 진행 막대, 재생 · 멈춤 단추(저절로를 꺼 두면 안내만), 높이 템플릿대로 · 화면 가득 · 정한 높이(고치는 기기만), 글 애니메이션은 애니메이션 창(나타날 때만 · 제목 · 설명 · 단추가 차례로 · 하나씩 늦게), [템플릿 처음대로]. 바꿀 때마다 자동 저장 · ⌘Z. 판은 멈춘 그림이라 높이 · 표시만 바로 보이고 효과는 실제 화면에서. 관리자 · 홈페이지 테스트, 다이나 실제 확인(서서히 · 화면 가득 · 양옆 저장, 판 높이 900 · 양옆 화살표, 실제 화면 서서히 · PC 900 · 휴대폰 844, ⌘Z 세 번 처음대로, 되돌림)
  - [x] **T-412c 장 목록** (2027-01-01) — 슬라이드 설정 맨 위 '장 목록 · N장'(`SlideList`): 작은 그림 · 첫 글 · 숨김 표시, 판의 지금 장은 파란 테두리, 누르면 판에서 그 장(숨긴 장은 못 누름), 복제(바로 아래) · 숨기기 / 다시 보이기(보이는 장이 하나는 남게) · [장 추가](마지막 장 사진 그대로 · 첫 글 '새 장') · 끌어서 순서(키보드도). 숨긴 장은 장 내용에 `hidden: true`. 바꿀 때마다 목록 칸 하나로 저장 · ⌘Z 한 번. 판이 목록 칸 이름(`data-slide-list`: slides · hero_photos · gallery)을 보내고, 판 장 바꾸기 요청은 가게(`requestSlide`)로 옮겨 판 단추 · 장 목록이 같이 쓴다. 20장까지. 관리자 테스트, 다이나 실제 확인(2번 장 보기 · 복제 · 숨기기로 판 3장 · 추가 · 끌어서 1번 → 3번, ⌘Z 네 번 처음대로, 내용 되돌림)
- [x] **T-413 공통 영역** — PR 3개 (2027-01-01 사용자 결정 — 권장안 3개) — **DB 변경 없음** (지금 `floating_layout` · `floating_draft` 에 더함), a · b 머지 전 확인
  - [x] **T-413a 헤더 저장 · 홈페이지** — `floating_*.header` (초안 · 발행): 겹치기/위로 · 따라오기 · 스크롤 뒤 배경 · 그림자 · 모양(둥근 띠 · 가장자리 · 안쪽 폭) · 높이(PC · 휴대폰) · 바깥 여백 · 배경 · 글자 · 메뉴 색 · 아래 선 · 그림자 · 로고 크기 · 메뉴 자리 · 위 안내 띠 · 휴대폰 메뉴(옆 · 위 · 전체) · 나타날 때 · 숨길 페이지. 세 템플릿 공용 `templates/shared/headerStyle.ts`, 못 하는 칸은 헤더 `data-header-supports` 로 (올리바: 로고 크기 · 겹치기). 템플릿을 바꿔도 남고 AI 는 못 바꾼다
  - [x] **T-413b 푸터 · 떠 있는 버튼 저장 · 홈페이지** — `floating_*.footer` (배경 · 글자 색 · 보일 것: 약관 · 회사 정보 · 연락처 · SNS · 저작권 — 푸터 칸은 `data-footer-part`) · `floating_*.dock` (버튼 사이 간격 · 휴대폰 아래 막대). 푸터 모양(여러 칸 · 한 줄)은 지금 모양 이름 `chrome.footer`, 버튼 쪽은 지금 자리(`items.*.pc`)로 — 스튜디오(T-413c)가 쓴다. 다이나 · 루마는 이미 있는 휴대폰 막대를 켜고 끄고(처음 켜짐), 올리바는 떠 있는 버튼을 막대로(처음 꺼짐). 못 하는 칸: 다이나 SNS · 올리바 연락처. `templates/shared/footerStyle.ts`
  - [x] **T-413c 스튜디오** — 왼쪽 [페이지] 맨 위 공통 영역(헤더 · 푸터 · 떠 있는 버튼), 판의 헤더 · 푸터에 🔒 표시 — 누르면 그 공통 영역. 오른쪽 칸에 T-413a · b 값(템플릿이 못 하는 칸은 흐리게 · 이유), 페이지마다 헤더 끄기, 버튼 쪽, 처음대로. ⌘Z 는 판이 열린 동안 공통 영역 값부터. 판이 헤더 · 푸터 지원 칸을 함께 알린다(`supports`). `components/design/ChromeArea.tsx` · `lib/chromeDesign.ts`
- [x] **T-414 저장한 스타일** — 색 · 글자 스타일을 지금 디자인에서 처음 뽑기, 연결 · 고치면 쓰는 곳 모두 · 따로 고치면 연결 풀기 · 쓰는 곳 수 — **DB 변경 · 머지 전 확인** — PR 2개 (2027-01-02 승인: 사이트 설정 칸 2개 · 따로 고치면 지금 모양 옮겨 적고 풀기 · 색 4 · 글자 4 고정 · AI 못 바꿈, 기획 16.7-13)
  - [x] **T-414a 서버 · 홈페이지** — 사이트 설정 초안 · 발행 칸(DB 0093) · 저장 API · 쓰는 곳 수 · 떠 있는 요소 발행에 함께 · 요소 색 `@c1` · 글자 스타일 연결 · 홈페이지 CSS 값 — **머지 전 확인**
  - [x] **T-414b 스튜디오** — 아무것도 안 골랐을 때 [저장한 스타일] · 지금 디자인에서 뽑기 · 연결 · 풀기 · 쓰는 곳 수 · ⌘Z
- [x] **T-415 스크롤 장면 · 페이지 전체 움직임** — PR 2개 — **DB 변경 · 머지 전 확인**
  - [x] **T-415a 서버 · 홈페이지** — 섹션 장면 `sections.style.scene` · 페이지 전체 움직임 `pages.motion` · `motion_draft`(DB 0094, 그 페이지 [발행] 때 공개), 스크롤 움직임 도구(GSAP) · 부드러운 스크롤(레니스)은 장면 쓴 페이지만, 섹션 장면 6가지 · 페이지 전체 4가지, 휴대폰 · 움직임 줄이기 처리
  - [x] **T-415b 스튜디오** — 섹션 [스크롤 장면] · 아무것도 안 골랐을 때 [페이지 전체 움직임] · 스크롤 장면 편집기 창(저절로 스크롤 미리보기 · 막대로 멈춰 보기) — 판에는 보라색 장면 이름표, ⌘Z 는 칸마다 최근 고친 것부터
- [ ] **T-416 QA** — 세 템플릿, 320 · 390 · 768 · 1200px, 발행 전 홈페이지 그대로, 템플릿 전환 뒤 값, ⌘Z
  - [x] **QA 보고서** — `docs/qa/T-416-디자인판-QA.md` (2027-01-02): 높음 3 · 보통 3 · 낮음 3, 고치기 PR 3개 승인
  - [x] **T-416a 서버 전환** — 얹은 요소가 있어도 새 템플릿 블록을 만든다(H1) · 얹은 요소는 '부모 따라 보관' 안내(L1) · 디자인 유지 때 한 블록 디자인은 한 블록에만(짝 블록, 없으면 첫 공통 블록 사본 — M1) · 예시 그대로인 블록에 정한 디자인도 없어진다고 안내(M2) — **머지 전 확인**
  - [ ] **T-416b 스튜디오** — 판에서 얹은 요소 자리(H2) · ⌘Z 칸 기록을 창이 닫혀도 남기고 하나의 차례로(H3) · 휴대폰 판 장면 이름표 잘림(L3) · 얹은 버튼 휴대폰 폭(L2) · [디자인 판 | 실제 화면] 고르기 빼기(16.8 의 7)
  - [ ] **T-416c 카드 칸 수** — 휴대폰 칸 수를 안 정하면 PC 값 대신 템플릿 기본(M3)
