# 가입 흐름 (Phase 39) — Codex 작업 안내

작성: Claude / 2026-12-29 (Asia/Seoul) · 사용자 결정: 디자인 판(Phase 40)은 Claude 가 먼저, 가입 흐름(Phase 39)은 Codex 가 같은 기간에 따로 한다.

- 기획: `docs/CMS_Studio_Plan_v1.0.md` **15장** (정한 것 15.5 — 7개 모두 권장안, 2026-12-29)
- 목업: `docs/mockups/onboarding.html` (같이 보는 주소 `parkjise.github.io/CMS/mockups/onboarding.html`)
- 작업 목록: `TASK.md` Phase 39 — T-399 ~ T-403 (T-398 끝)

---

## 0. 꼭 지킬 것

1. 시작 전에 `CLAUDE.md` 전체를 읽는다. 규칙은 이 프로젝트의 모든 작업자(Claude · Codex)에게 같다.
2. 작업 하나 = 브랜치 하나 = PR 하나 (`feat/T-399` …). main 에 직접 커밋 · 푸시 금지. 작업 폴더는 `git worktree add ../cms-T-399 -b feat/T-399 origin/main`.
3. 코드 전에 플랜을 사용자에게 보여 주고 승인받는다 (CLAUDE.md 12.6).
4. **머지 전 사용자 확인:** T-400 (DB · 로그인) · T-401 (로그인) · T-402 (로그인 · 권한). CI 가 다 통과해도 확인 없이 머지하지 않는다.
5. 커밋 · PR · 보고는 한국어. 커밋 형식 `feat(backend): … (T-400)`, 끝에 공동 작성자 줄.
6. 개발 DB 의 test-tenant(사용자 계정)는 건드리지 않는다. 시험은 새 시험 사업체(`qa-signup-*`)로 하고 끝나면 지운다.
7. 끝나면 TASK.md `[x]` · 15장 반영 · 이 문서 맨 위 '최신 기록'에 한 단락.

## 1. 디자인 판(Phase 40)과 겹치지 않게

Claude 가 같은 기간에 스튜디오를 크게 바꾼다 (16장). 아래 파일은 **고치지 않는다**:

- `apps/admin/src/components/design/**`, `apps/admin/src/pages/PageDesignPage.tsx`, `apps/admin/src/stores/designStore.ts`, `apps/admin/src/hooks/useDesignSession.ts`
- `apps/client/components/design/**`, `apps/client/lib/designBridge.ts`, `apps/client/lib/canvasFreeze.ts`
- `apps/client/templates/**` (견본 사업체는 데이터만 만들고 템플릿 코드는 그대로)

스튜디오 첫 안내(T-401 "로고 · 사진부터 바꿔 보세요" · 빈 화면 "첫 블록을 넣어 보세요")는 스튜디오 안에 넣지 말고, **가입이 끝나 스튜디오로 보낼 때 주소에 `?welcome=design|ai|blank` 를 붙이고** 안내는 새 파일 `apps/admin/src/components/onboarding/WelcomeHint.tsx` (알림 한 번) 로 만든다. 스튜디오 쪽에 붙이는 한 줄은 PR 설명에 적어 Claude 와 맞춘다. TASK.md · 기획서 15장 외의 장은 고치지 않는다 (16장은 Claude).

## 2. 지금 코드 (2026-12-29 main 기준)

| 무엇 | 자리 | 메모 |
|---|---|---|
| 사업체 만들기 | `apps/backend/app/services/super_tenant.py` `create_tenant(db, *, name, slug, template_type, plan_type, admin_email, admin_password, template_code)` | slug 중복 409, 템플릿 예시 복사 · 예시 상호 바꾸기 · 기본 기능 · **자동 발행** · 14일 체험 · 환영 메일(`_enqueue_email`) |
| 로그인 | `api/v1/endpoints/auth.py` `POST /login`, `schemas/auth.py` `LoginRequest{email, password, tenant_slug}` | 사업체 + 이메일로 찾음 |
| 계정 | `models/user.py` `uq_users_tenant_email (tenant_id, email)` | 같은 이메일이 여러 사업체에 있을 수 있음 |
| 같은 요청 한 번만 | `services/ai_start_build.py` `request_id` + Redis 키 | 가입도 이 방식 |
| 요청 횟수 제한 | `core/client_info.py` `rate_limit_key`, slowapi · `core/errors.py` RATE_LIMIT_EXCEEDED | |
| 메일 | `services/email.py` `send_email` · `render_email` · `_is_live()` | 개발은 기록만 |
| 데이터 파기 | `services/tenant_purge.py` `PURGE_TABLES` · `KEPT_TABLES` | **tenant_id 있는 새 표는 반드시 둘 중 하나에** (테스트가 막음) |
| 홈페이지 첫 주소 | `apps/client/app/page.tsx` | 지금 `/not-found` 로 보냄 |
| 관리자 로그인 화면 | `apps/admin/src/pages/LoginPage.tsx` | 사이트 이름 칸 있음 |
| RLS | `set_rls_context` · `set_super_admin_context` 로만 (직접 `set_config` 금지) | 공개 가입은 사업체가 없으니 만들기 동안만 슈퍼 어드민 문맥 — 끝나면 반드시 되돌림 |

## 3. 작업별 안내

### T-399 서비스 소개 · 디자인 갤러리 (DB 없음)

- 홈페이지 앱 `/` (서비스 소개) · `/designs` (갤러리) — 목업 ①②③. 로그인 상태면 위쪽 [내 홈페이지 관리] 먼저. 금액 · 무료 약속 문구 금지 ("요금은 오픈 때 안내해요").
- 견본 사업체 `demo-dyna` · `demo-oliva` · `demo-luma`: `apps/backend/scripts/seed_demo_tenants.py` — 몇 번 돌려도 하나씩(있으면 예시 글만 다시 맞춤), `create_tenant` 재사용, 로그인 계정 없음(무작위 비밀번호 · 비활성 사용자).
- 견본 표시: T-400 의 `tenants.is_demo` 를 쓰기 전까지는 slug 목록 상수 `DEMO_SLUGS` 로 판단하고, T-400 에서 칸으로 바꾼다 (또는 T-399 에서 칸을 먼저 만들면 T-399 도 DB 변경 → 머지 전 확인).
- 견본 규칙(15.4): 검색 안 잡힘(`robots` noindex · 사이트맵 제외) · 방문 통계 제외 · 파기 · 요금 · 체험 만료 제외 · **문의 · 예약 · 회원 가입 · 게시판 글쓰기는 서버에서 403**.
- 미리보기 띠(목록 · PC/휴대폰 · 상호 바꿔 보기 — 화면에서만, 저장 안 함 · 이 디자인으로 시작). 고른 것(방법 · 디자인 · 상호 · 업종 · 한 줄 소개)은 `sessionStorage` 한 곳에. 가입 전에는 AI 호출 · 파일 업로드 없음.
- 시험: 소개 · 갤러리 그리기, 견본 403 4종, noindex, 스크립트 두 번 돌려도 3개.

### T-400 가입 서버 — **DB · 로그인 · 머지 전 확인**

- 마이그레이션 하나: `tenants.start_method` (`design|ai|blank`, null = 예전 사업체), `tenants.is_demo` (bool, 기본 false), `users.email_verified_at` (예전 계정은 마이그레이션에서 지금 시각으로 채움 — 기존 고객 발행이 막히면 안 됨). 개발 DB 적용은 로컬만.
- `POST /api/public/signup` `{request_id, method, template_code, site_name, slug, email, password, agree_terms, agree_privacy, captcha_token?}`:
  - 같은 `request_id` 다시 보내면 같은 결과 (Redis, `ai_start_build` 방식). 중간 실패면 같은 요청으로 이어서.
  - 새 가입은 **이메일 하나에 사이트 하나** — 이미 있으면 409 `"이미 가입한 이메일이에요"` (슈퍼 어드민이 만든 예전 계정은 그대로).
  - slug: 상호로 제안(`GET /api/public/signup/slug?name=`), 막는 주소(admin · api · www · login · signup · designs · demo-* 등), 형식 검사.
  - 같은 곳 시도 횟수 제한(예: 10분 5번), 로봇 방지 칸은 자리만 (키는 운영 준비).
  - `create_tenant` 를 쓰되 `auto_publish=False` 인자 추가 (기본 True 로 슈퍼 어드민 동작 유지). 빈 화면은 홈 블록 없이 (다이나 바탕).
  - 응답에 로그인 토큰(지금 로그인과 같은 쿠키 규칙, CLAUDE.md 7.2).
- 이메일 인증: 가입 때 링크 메일(하루), `POST /api/v1/auth/verify-email/resend` (1분에 한 번), `GET /api/public/verify-email?token=`. **첫 발행** 때 미인증이면 403 `EMAIL_NOT_VERIFIED` "이메일을 확인해 주세요" (발행 · 예약 발행 둘 다). 공개 전 주소로 오면 "준비 중인 홈페이지예요".
- 시험(CLAUDE.md 12.5 전부): 정상 · 같은 요청 두 번 = 사이트 하나 · 이메일 중복 · 막는 주소 · 횟수 초과 429 · 약관 미동의 400 · 다른 사업체 접근 403(RLS) · 미인증 발행 403 · 인증 뒤 발행 · 예전 사업체 발행 그대로 · 파기 목록 테스트 통과.

### T-401 가입 · 만드는 중 화면 — **로그인 · 머지 전 확인**

- `/admin/signup` (목업 ④): 고른 것 요약 · [바꾸기], 상호 · 주소 미리보기 · 이메일 · 비밀번호 두 번 · 약관 두 개(전문은 운영 준비 — 지금은 자리) · 로봇 방지 자리. 두 번 눌러도 한 번.
- 만드는 중(목업 ⑤): 단계 3개, 실패한 단계부터 [다시 시도] (같은 request_id).
- 첫 화면: 완성 디자인 → 스튜디오 홈 `?welcome=design`, AI → AI 처음 만들기 ② 질문 단계(소개 · 업종 이어받음), 빈 화면 → 스튜디오 `?welcome=blank`. 안내는 1장의 `WelcomeHint`.
- 320px 에서 깨지지 않게.

### T-402 로그인 정리 · 비밀번호 찾기 — **로그인 · 권한 · 머지 전 확인**

- `LoginRequest.tenant_slug` 를 선택으로. 없으면 이메일로 계정을 찾고(사업체가 정해지기 전이라 찾기만 슈퍼 어드민 문맥, 찾은 뒤 바로 되돌림) 하나면 로그인, 여럿이면 사이트 목록(이름 · 주소만)을 돌려주고 고르게 한다. 비밀번호가 틀리면 사이트가 있는지 알려 주지 않는다.
- 홈페이지 `/{slug}/login` · 방문자 회원 로그인 · 슈퍼 어드민 로그인은 그대로 (시험으로 확인).
- 비밀번호 찾기: 메일 링크(1시간, 한 번 쓰면 끝), 같은 메일 1분에 한 번, 없는 메일도 같은 답.
- 대시보드 [스튜디오에서 이어서 만들기] (한 번도 공개 안 했을 때), 발행 때 미인증 안내 · [다시 보내기].

### T-403 QA

15장 원본 10장 시나리오 — 갤러리에서 올리바 고르고 가입 도중 뒤로 갔다 와도 상호 · 디자인 유지 · 완료 두 번 눌러도 사이트 하나 · 다른 사이트 자료 접근 거부 · 기존 관리자 · 방문자 로그인 · 320px. 결과는 `docs/qa/T-403-가입-검수.md`.

## 4. 순서 · 보고

T-399 → T-400 → T-401 → T-402 → T-403. 각 PR 은 CI 세 개(backend · frontend · e2e) 통과 뒤, 위 '머지 전 확인' 작업은 사용자 확인 뒤 머지. 머지 뒤 `gh pr view N --json state` 가 MERGED 일 때만 작업 폴더 · 브랜치를 지운다.

---

## 최신 기록

(아직 없음 — 작업을 끝낼 때마다 여기 맨 위에 한 단락)
