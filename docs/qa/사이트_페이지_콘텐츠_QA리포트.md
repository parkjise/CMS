# 사이트정보 · 페이지 관리 · 콘텐츠 관리 QA 리포트

- **점검 일시**: 2026-11-27
- **점검 대상**: `http://localhost:3001/admin/site/info` 기준 **사이트정보**, **페이지 관리**, **콘텐츠 관리** (구 `/admin/content` → 페이지 섹션 편집 및 게시글 콘텐츠 관리 포함)
- **실행 소스 경로**: `/Users/Js/Work/cms-main/apps/admin/src`
- **테스트 환경**: Chromium Playwright — Desktop (`1440×900`), Tablet (`768×1024`), Mobile (`390×844`) / 계정 `test-tenant` (`admin@test-tenant.com`)

---

## 1. 요약

| 메뉴 | 상 (Critical/High) | 중 (Medium) | 하 (Low) | 합계 | 핵심 이슈 요약 |
| --- | :---: | :---: | :---: | :---: | --- |
| **1) 사이트정보** (`/admin/site/info`, `/admin/site/seo`) | 3 | 1 | 1 | **5** | 전 페이지 공통 `billing/*` 404 콘솔 에러, SEO `domain/status` 404, 사이트맵 `생성 결과 확인` 무피드백(CORS/미연결), 로고/파비콘 동일 버튼 라벨 |
| **2) 페이지 관리** (`/admin/pages`, `/admin/pages/:pageKey`) | 1 | 3 | 1 | **5** | `미리보기` 팝업 `about:blank` 멈춤, `직접 만든 페이지` 필터 대비 생성 버튼 미노출(플랜 잠금 시), 섹션 원시 코드(`HERO_SLIDER`) 및 JSON 키(`slides`) 노출 |
| **3) 콘텐츠 관리** (`/admin/content`, 섹션 편집, `/admin/posts`, 글쓰기) | 0 | 3 | 2 | **5** | `SectionEditorPage` 및 `BoardPostEditPage` 이탈 방지(`LeaveGuard`) 누락, 섹션 편집기 `변경사항 저장` 상시 활성화, `/admin/posts` 안내문 과다 |
| **합계** | **4** | **7** | **4** | **15** | **Desktop/Tablet/Mobile 전 구간 가로 스크롤(`overflow-x`) 및 JS `pageerror` 0건** |

---

## 2. 메뉴별 상세 점검

### 2.1 사이트정보 (`/admin/site/info`, `/admin/site/seo`)

#### A. UI/UX 점검 결과
- **레이아웃 및 반응형**: Desktop(`1440×900`), Tablet(`768×1024`), Mobile(`390×844`) 전 뷰포트에서 가로 스크롤 넘침(`overflow-x: false`) 없이 안정적으로 배치됨. 넓은 화면에서는 우측 Sticky `푸터 미리보기`가 고정되어 입력 변화를 즉시 확인 가능.
- **폼 및 인터랙션**:
  - `SiteSettingsForm` 상단 `<MissingFields draft={draft} />`와 `SaveBar`(`변경 취소` / `변경사항 저장`)가 `dirty` 상태에 따라 정확히 활성/비활성 전환됨.
  - 단, 로고와 파비콘 영역에 모두 `"주소로 넣기"` 버튼이 동일 라벨로 인접 배치되어 맥락 구분이 약하고, `사이트명` 등 핵심 필드에 별도 `*` 필수 표기가 없어 미입력 시 저장이 막히지는 않으나 중요도 인지가 약함.
- **동선 및 상태 표시**:
  - 로딩 스켈레톤(`animate-pulse`)과 `LeaveGuard`(이탈 시 브라우저 `confirm` 다이얼로그)가 정상 작동함.

#### B. 발견된 에러 및 코드 레벨 잠재 결함

| 심각도 | 구분 | 현상 및 재현 경로 | 관련 파일 및 라인 위치 |
| :---: | --- | --- | --- |
| **상** | 네트워크 / 콘솔 | **[재현]** `/admin/site/info` 등 관리자 전 페이지 진입 시 콘솔에 `404 (Not Found)` 2건 상시 출력 (`GET /api/v1/billing/subscription`, `GET /api/v1/billing/trial-status`).<br>**[원인]** 프론트 훅에서 `try-catch`로 `null`을 반환해 UI 크래시는 막았으나, 백엔드가 구독/체험 미존재 시 404를 반환해 브라우저 네트워크/콘솔 에러가 누적됨. | `apps/admin/src/hooks/useBilling.ts:48-53`<br>`apps/admin/src/hooks/useTrialStatus.ts:15-21` |
| **상** | 네트워크 / 콘솔 | **[재현]** `/admin/site/seo` 진입 시 `GET /api/v1/domain/status` `404` 콘솔 에러 추가 발생.<br>**[원인]** 커스텀 도메인 미등록 테넌트 조회 시 404를 반환하며, `refetchInterval` 폴링 구조와 맞물려 불필요한 404 요청이 발생함. | `apps/admin/src/hooks/useDomain.ts:35-41` |
| **상** | 기능 / 네트워크 | **[재현]** `/admin/site/seo` > `사이트맵` 탭 > `생성 결과 확인` 클릭 시 버튼 문구만 `다시 확인`으로 변경되고 결과 요약이 표시되지 않음.<br>**[원인]** 브라우저에서 `http://localhost:3000/test-tenant/sitemap.xml`을 직접 `fetch(..., { cache: 'no-store' })` 호출하나, 포트 분리(3001→3000) 환경 또는 클라이언트 서버 미기동/CORS 제한으로 요청이 실패해 `summary`가 렌더링되지 않음. | `apps/admin/src/hooks/useSeo.ts:84-95`<br>`apps/admin/src/components/seo/SitemapCheck.tsx:18-63` |
| **중** | 코드 잠재 결함 | `useStorageUsage()`는 `useBilling.ts` 내 다른 훅과 달리 `try-catch` 없이 `api.get('/v1/billing/storage')`를 직접 호출하고 있어, 스토리지 미할당/404 시 쿼리 에러 상태로 전파됨. | `apps/admin/src/hooks/useBilling.ts:64-71` |
| **하** | UI / 접근성 | 로고·파비콘 `ImageUploadField`의 `"주소로 넣기"` 버튼 라벨이 동일해 보조기기·시각 구분이 모호함 (`로고 주소로 넣기` / `파비콘 주소로 넣기` 구분 권장). | `apps/admin/src/components/content/SiteSettingsForm.tsx:413-426` |

---

### 2.2 페이지 관리 (`/admin/pages`, `/admin/pages/:pageKey`)

#### A. UI/UX 점검 결과
- **레이아웃 및 반응형**: 목록(`/admin/pages`)과 상세(`/admin/pages/home`, `/admin/pages/about`) 모두 Desktop·Tablet·Mobile에서 가로 스크롤 없음.
- **폼 및 인터랙션**:
  - `구분`(`전체`/`기본 페이지`/`직접 만든 페이지`)과 `공개 상태`(`전체`/`공개`/`숨김`) 필터가 즉시 반응하며, 필터 적용 시 `"조건에 맞는 페이지가 없어요."` 및 드래그 안내 문구가 표시됨.
  - 단, 현재 테넌트에서 `data.enabled === false` 상태일 때 `AddBar`와 `페이지 추가` 버튼이 완전히 숨겨지는데, 필터 드롭다운에는 여전히 `직접 만든 페이지` 옵션이 노출되어 있어 빈 결과만 보게 됨.
  - `/admin/pages/home`에서 템플릿 고정 구조로 인해 `섹션 추가` 버튼이 `disabled: true`로 잠겨 있음.
- **동선 및 상태 표시**:
  - 로딩 스켈레톤 및 에러 배너(`페이지를 찾을 수 없어요`)는 적절히 구현됨.

#### B. 발견된 에러 및 코드 레벨 잠재 결함

| 심각도 | 구분 | 현상 및 재현 경로 | 관련 파일 및 라인 위치 |
| :---: | --- | --- | --- |
| **상** | 기능 / 인터랙션 | **[재현]** `/admin/pages/home` 상단 우측 `미리보기` 클릭 → 새 탭이 `about:blank` 상태로만 열리고 실제 미리보기 페이지로 전환되지 않음.<br>**[원인]** 팝업 차단을 피하려고 `window.open('', '_blank')`를 먼저 실행한 뒤 `await preview.mutateAsync(page.id)` 응답을 기다려 `win.location.href`를 대입하는 구조이나, 미리보기 대상 클라이언트(`localhost:3000`) 미응답 또는 비동기 흐름 중 `about:blank`에 머무름. | `apps/admin/src/components/pages/PageViewButtons.tsx:29-44` |
| **중** | UI / 용어 노출 | **[재현]** `/admin/pages/home`, `/admin/pages/about` 진입 시 섹션 목록 카드에 `HERO_SLIDER`, `VIDEO_PLAYLIST`, `NOTICE_LATEST`, `SUB_HERO`, `CONTENT_BLOCK` 등 영문 개발자 enum 코드가 그대로 노출됨. | `apps/admin/src/pages/SectionEditorPage.tsx:133-135` (및 `SectionList`) |
| **중** | UI / 일관성 | `/admin/pages`에서 `data.enabled === false`이면 `AddBar`는 숨기지만 구분 필터(`TEMPLATE`/`CUSTOM`)는 그대로 노출되어 `직접 만든 페이지` 선택 시 항상 빈 상태만 출력됨. | `apps/admin/src/pages/PagesPage.tsx:88, 147-156` |
| **중** | 코드 잠재 결함 | `PageDetailPage`에서 `moved` 리다이렉트 시 `lastId.current`를 렌더 본문에서 직접 변이(mutate)하고 있어 React StrictMode/동시성 렌더링 시 비결정적 동작 위험이 있음. | `apps/admin/src/pages/PageDetailPage.tsx:20-23` |
| **하** | 코드 잠재 결함 | `PagesPage`의 `handleDragEnd`에서 `reorder.mutate(...)` 실패 시 토스트만 띄우고 드래그 직후 낙관적 UI 상태 복구 안내가 부족함. | `apps/admin/src/pages/PagesPage.tsx:262-271` |

---

### 2.3 콘텐츠 관리 (구 `/admin/content` 리다이렉트, 섹션 편집, `/admin/posts`, 게시글 작성)

> 현재 CMS는 기존 `/admin/content` 메뉴를 **페이지 관리 > 섹션 편집**(`/admin/pages/:pageKey/sections/:sectionId`)으로 통합(`ContentRedirect`)하고, 작성형 콘텐츠는 **게시글 관리**(`/admin/posts`, `/admin/boards/:boardId/posts`)에서 담당합니다. 두 영역을 모두 점검했습니다.

#### A. UI/UX 점검 결과
- **레이아웃 및 반응형**: `/admin/content` → `/admin/pages/home` 리다이렉트, 섹션 편집기(`/admin/pages/home/sections/[id]`), `/admin/posts`, `/admin/boards/[id]/posts`, 글쓰기(`/admin/boards/[id]/posts/new`) 모두 Desktop·Tablet·Mobile에서 가로 스크롤 없음.
- **폼 및 인터랙션**:
  - **게시글 작성(`BoardPostEditPage`)**: `제목*` 필수 표시 및 미입력 제출 시 `"제목을 입력해주세요."` 인라인 에러 출력 정상.
  - **섹션 편집(`SectionEditorPage`)**: `기본 설정`/`모바일 설정` 탭 분리 및 샘플 문구 알림 배너 제공. 단, 수정하지 않은 상태에서도 `변경사항 저장` 버튼이 항상 활성화(`disabled: false`)되어 있고 `변경 취소` 버튼이 없음.
- **동선 및 상태 표시**:
  - **이탈 방지 누락**: `SiteSettingsForm`, `SeoPage`, `PageSettingsForm` 등에는 `LeaveGuard`가 적용되어 있으나, **섹션 편집기(`SectionEditorPage`)**와 **게시글 작성(`BoardPostEditPage`)**에는 `LeaveGuard`가 없어 입력 중 사이드바를 클릭하면 경고 없이 즉시 페이지가 이탈됨(직접 브라우저 테스트로 확인).

#### B. 발견된 에러 및 코드 레벨 잠재 결함

| 심각도 | 구분 | 현상 및 재현 경로 | 관련 파일 및 라인 위치 |
| :---: | --- | --- | --- |
| **중** | UX / 데이터 유실 | **[재현]** `/admin/pages/home/sections/[id]`에서 슬라이드 제목 입력 후 저장하지 않고 좌측 메뉴(`페이지 관리`) 클릭 → 경고 없이 `/admin/pages`로 이동하며 입력값 유실.<br>**[원인]** `SectionEditorPage`에 `LeaveGuard`가 미적용됨. | `apps/admin/src/pages/SectionEditorPage.tsx:175-194` |
| **중** | UX / 데이터 유실 | `BoardPostEditPage` 역시 `LeaveGuard`가 없고 2초 디바운스(`AUTOSAVE_DELAY_MS = 2000`) `localStorage` 자동 보관만 있어, 2초 이내 페이지 이탈 시 최근 입력 내용 유실 위험이 있음. | `apps/admin/src/pages/BoardPostEditPage.tsx:45, 136-140` |
| **중** | UI / 용어 노출 | **[재현]** `/admin/pages/home/sections/[id]` 상단 안내 배너에 `"템플릿 샘플이 그대로 남아 있는 항목: slides."`처럼 내부 JSON 필드 키(`slides`)가 그대로 노출됨. | `apps/admin/src/pages/SectionEditorPage.tsx:151-154` |
| **하** | 기능 / UX | `SectionEditorPage`의 `markPreview`가 `window.open('', '_blank')` 후 `setTimeout(..., 0)`으로 미제출 빈 탭을 닫는 우회 방식에 의존해, 브라우저/비동기 타이밍에 따라 `about:blank` 탭이 남거나 닫히는 불안정성이 있음. | `apps/admin/src/pages/SectionEditorPage.tsx:34-44` |
| **하** | UI / 레이아웃 | `/admin/posts` 필터 하단의 날짜 기준 안내 문구(작성일·수정일·공개일 설명)가 5~6줄 상시 노출되어 게시글 테이블 시인성이 저하됨. | `apps/admin/src/pages/PostsOverviewPage.tsx` (필터 하단 안내 영역) |

---

## 3. 메뉴별 단위 테스트(Unit Test) 목록

### 3.1 사이트정보

| 테스트 대상 컴포넌트 / 함수 | 시나리오 (Given - When - Then) | 기대 결과 | 우선순위 |
| --- | --- | --- | :---: |
| `toPayload` / `sameDraft` (`SiteSettingsForm.tsx`) | **Given** `csSame`이 `true`이고 `weekly_hours` 토글이 `false`일 때<br>**When** `toPayload(draft)`를 호출하고 `sameDraft`로 비교<br>**Then** | `cs_phone`은 `""`, `weekly_hours`는 `{}`로 정규화되며, 숨겨진 요일표 내부 값 차이는 Dirty로 판정하지 않음 | **High** |
| `SiteSettingsForm` 저장 에러 매핑 | **Given** 서버가 `400` 응답과 `{ error: { field: 'weekly_hours.mon', message: '시간 오류' } }`를 반환할 때<br>**When** 저장 버튼을 클릭<br>**Then** | `errors.weekly_hours`에 `"월요일: 시간 오류"`가 설정되고 에러 토스트가 표시됨 | **High** |
| `LeaveGuard` (`SiteInfoPage`) | **Given** `site_name`을 수정해 `dirty === true`인 상태<br>**When** 다른 라우트로 이동 시도<br>**Then** | 네비게이션이 차단되고 확인 다이얼로그가 노출되며, 취소 시 현재 경로 유지 | **High** |
| `FooterPreview` (`SiteSettingsForm.tsx`) | **Given** `hidden_fields`에 `'address'`, `'phone'`이 포함된 상태<br>**When** `FooterPreview`를 렌더링<br>**Then** | 주소와 전화번호 문자열이 DOM에 렌더링되지 않고 나머지 공개 항목만 출력됨 | **Mid** |
| `SitemapCheck` (`SitemapCheck.tsx`) | **Given** `useSitemapCheck`가 `isError: true`를 반환할 때<br>**When** `생성 결과 확인` 버튼을 클릭<br>**Then** | `role="alert"` 오류 문구(`"사이트맵을 불러오지 못했습니다..."`)가 표시됨 | **Mid** |
| `useTrialStatus` / `useSubscription` | **Given** 백엔드가 `404` 응답을 반환할 때<br>**When** 훅이 마운트됨<br>**Then** | 예외를 던지지 않고 `data`를 `null`로 반환해 정상 렌더링을 유지함 | **Low** |

### 3.2 페이지 관리

| 테스트 대상 컴포넌트 / 함수 | 시나리오 (Given - When - Then) | 기대 결과 | 우선순위 |
| --- | --- | --- | :---: |
| `PagesPage` 필터링 (`filtered`) | **Given** `TEMPLATE` 6개, `CUSTOM` 2개 페이지가 로드된 상태<br>**When** 검색어 `"about"` 입력 및 상태 `"public"` 선택<br>**Then** | `page_key` 또는 `title`에 `"about"`이 포함되고 `is_public === true`인 항목만 렌더링됨 | **High** |
| `PageList` 드래그 정렬 보호 | **Given** `home` 페이지와 일반 페이지가 목록에 있을 때<br>**When** `PageRow` props를 확인<br>**Then** | `home` 페이지는 `sortable={false}`로 드래그 핸들이 비활성화됨 | **High** |
| `PageViewButtons` (`openPreview`) | **Given** `window.open`이 `null`(팝업 차단)을 반환할 때<br>**When** `미리보기` 버튼을 클릭<br>**Then** | `preview.mutateAsync`를 호출하지 않고 `"새 탭이 차단되었습니다..."` 에러 토스트 출력 | **High** |
| `PageDetailPage` 탭 권한 제어 | **Given** `data.enabled === false`이고 URL 쿼리가 `?tab=settings`일 때<br>**When** `PageDetailPage`가 렌더링됨<br>**Then** | `canSet`이 `false`이므로 `설정` 탭이 숨겨지고 `PageSections`만 렌더링됨 | **Mid** |
| `AddSectionBar` (`PageSections.tsx`) | **Given** `limits.can_add === false` 및 `limits.reason`이 존재할 때<br>**When** `AddSectionBar`를 렌더링<br>**Then** | `섹션 추가` 버튼이 `disabled` 상태이고 `role="note"` 안내 문구가 표시됨 | **Mid** |

### 3.3 콘텐츠 관리 (섹션 편집 · 게시글 관리)

| 테스트 대상 컴포넌트 / 함수 | 시나리오 (Given - When - Then) | 기대 결과 | 우선순위 |
| --- | --- | --- | :---: |
| `PostForm` 유효성 검증 (`BoardPostEditPage.tsx`) | **Given** 제목이 공백(`"   "`)인 상태<br>**When** `공개하기` 또는 `임시저장` 클릭<br>**Then** | API 요청을 보내지 않고 `"제목을 입력해주세요."` 에러 상태가 설정됨 | **High** |
| `PostForm` 예약 발행 검증 | **Given** `예약` 라디오 선택 후 과거 시각을 입력한 상태<br>**When** `공개하기` 클릭<br>**Then** | `"예약 시각은 지금보다 뒤여야 합니다."` 에러 메시지가 표시되고 저장이 중단됨 | **High** |
| `PostForm` 자동 보관 복구 (`readDraft`) | **Given** `localStorage`에 `post.updated_at`보다 오래된 임시 보관본이 있을 때<br>**When** `PostForm`이 마운트됨<br>**Then** | 오래된 보관본을 `clearDraft`로 삭제하고 `pendingDraft` 배너를 표시하지 않음 | **High** |
| `SectionEditorPage` 페이지 키 보정 | **Given** URL `pageKey`가 `'home'`이나 조회된 `section.page_key`가 `'about'`일 때<br>**When** `SectionEditorPage`가 렌더링됨<br>**Then** | `/admin/pages/about/sections/${section.id}`로 `<Navigate replace />` 리다이렉트됨 | **Mid** |
| `BoardPostsPage` 비밀글/첨부 차단 | **Given** `isSecret === true` 또는 게시판 읽기 권한이 `'MEMBER'`일 때<br>**When** 첨부파일 영역을 렌더링<br>**Then** | `attachmentsBlocked` 안내 문구가 전달되어 공개 첨부 업로드가 차단됨 | **Mid** |
| `BoardPostsPage` `publishedUrl` 생성 | **Given** `board.status === 'INACTIVE'`이고 `publishedId`가 존재할 때<br>**When** 목록 화면이 렌더링됨<br>**Then** | `publishedUrl`이 `null`로 계산되어 `"홈페이지에서 보기"` 링크가 노출되지 않음 | **Low** |

