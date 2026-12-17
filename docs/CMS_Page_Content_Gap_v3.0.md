# 페이지 관리 · 콘텐츠 관리 — 원본 v3.0 기준 점검 (gap)

**작업:** T-292 (계획서 v2.0 F장 V3-28) · 2026-12-03 · Claude
**기준 문서:** 원본 `docs/source/CMS_Page_Content_Management_Plan_v3.0.md` (PART A ~ C)
**구현 기록:** `docs/CMS_Page_Content_Plan_v2.0.md` F장 V3-01 ~ V3-27 · `TASK.md` Phase 24 (T-265 ~ T-291)

표시: ✅ 원본대로 · ➕ 이번 점검에서 채움 · △ 원본과 다르게 맞춤(까닭) · ⏭ 원본이 '후속'으로 둔 것

---

## 1. 결과 한눈에

| 구분 | 항목 수 | ✅ | ➕ | △ | ⏭ |
|---|---|---|---|---|---|
| PART A 페이지 관리 (PM-01 ~ 06) | 6 | 5 | 1 | 0 | 0 |
| PART B 콘텐츠 관리 (CM-01 ~ 09) | 9 | 6 | 1 | 1 | 1 |
| PART C 데이터 · API · 수용 기준 | 3 | 2 | 0 | 1 | 0 |

- **빠진 것 2개는 이번에 채움:** 디자인 편집기 [AI 문구 도우미](PM-03) · 콘텐츠 목록 [검토중] 탭(CM-01)
- **다르게 맞춘 것:** '사이트' 필터(사업체 하나 = 사이트 하나), 검색 노출 · CTR 은 구글 연결 전 '예시 데이터'(G-5 결정), 콘텐츠 목록의 언어는 다국어 콘텐츠 화면에서
- **원본이 후속으로 둔 것:** 승인된 자료 기반 RAG(CM-06)

---

## 2. PART A — 페이지 관리

| 화면 | 원본 요구 | 결과 | 구현 (작업) |
|---|---|---|---|
| PM-01 목록 | 트리 · 경로 · 상위 · 상태 · 수정자 · 수정일 · 템플릿 | ✅ | 트리 화면 · 여러 단계 주소 · 수정자 · 상태 (T-267) |
| | 검색 · 필터 (이름 · URL · 공개 상태 · 언어) | ✅ | 검색 · 상태 필터, 언어 탭 (T-267 · T-284) — '사이트' 필터는 △ 아래 |
| | 추가 · 이름 · 복제 · 휴지통 · 복구 | ✅ | T-267, 휴지통 30일 파기 (T-242) |
| | 부모 변경 · 정렬 · 경로 충돌 검사 | ✅ | T-267 (`pages.parent_id` · 경로 409) |
| | 디자인 편집 · 미리보기 · 발행 · 버전 보기 | ✅ | T-269 · T-275 · T-276 |
| | 홈 삭제 보호 · 하위 경고 · URL 충돌 | ✅ | T-267 |
| PM-02 생성 · 설정 | 페이지명 · slug · 부모 · 빈/템플릿 복사 · 메뉴 표시 · 공개 · SEO · OG · canonical · 언어 | ✅ | 기본 정보 · SEO · 고급 한 화면 (T-268 → T-339), canonical (T-268), 언어 (T-284) |
| | slug 중복(같은 언어 · 부모) · 예약 경로 · URL 형식 · 경로 변경 리다이렉트 안내 | ✅ | `page_redirects` · 예약 주소 (`SYSTEM_SEGMENTS`) |
| PM-03 디자인 편집기 | 상단 툴바 · 좌측 트리 · 중앙 캔버스 · 우측 [콘텐츠][디자인][데이터 연결] | ✅ | T-269 |
| | 요소 선택 · 직접 편집 · 이미지 · 링크 · 추가 · 삭제 · 복제 · 끌기 · 숨김 · 계층 이동 | ✅ | T-270 |
| | PC · 태블릿 · 모바일 + 기기별 스타일 | ✅ | T-272 · T-274 (코드형 템플릿까지, G-2) |
| | 자동저장 · 상태 표시 · 되돌리기 · 다시 실행 · 이탈 경고 · 키보드 · 재시도 | ✅ | T-271 |
| | 공개 화면 = 발행 버전 (초안 분리) | ✅ | T-265 · T-275 |
| | **[AI 문구 도우미]** (와이어프레임 우측 패널) | ➕ | **이번(T-292)** — `components/design/AiCopyHelper.tsx`, 인라인 편집과 같은 `/ai/suggest-copy`, 넣으면 초안에만 |
| PM-04 섹션 · 위젯 | HERO · 텍스트 · 이미지+텍스트 · 카드 그리드 · CTA · FAQ · 콘텐츠 목록 | ✅ | T-273 (텍스트 · 카드 · CTA · FAQ 추가) |
| | `widget_type` · `props` · `style` · `data_source` 분리 · 스키마 버전 | ✅ | T-266 (`sections.style` · `data_source` · `schema_version`) |
| PM-05 콘텐츠 연결 | 직접/연결 전환 · 소스 · 필터 · 정렬 · 개수 · 필드 매핑 · 데이터 미리보기 | ✅ | T-282 |
| | 타입 불일치 · 미발행 · 삭제 · 권한 · 빈 결과 · 원본 변경 · 참조 순환 · 영향 표시 | ✅ | T-283 (순환은 섹션 · 블록만 — 사용자 결정) |
| PM-06 미리보기 · 발행 · 버전 | 초안 · 미리보기 · 즉시 발행 · 발행 취소 · 버전 비교 · 롤백 | ✅ | T-275 · T-276 |
| | 발행 전 검사 (필수 · 링크 · 참조 · 대체 텍스트) | ✅ | `page_check.py` (T-276 · T-283) |
| | 예약 발행 · 승인 (후속 단계에서 연결) | ✅ | T-287 · T-288 |
| | 발행 이력 (누가 · 언제 · 어느 버전) | ✅ | `page_publications` (T-265 · T-275) |

## 3. PART B — 콘텐츠 관리

| 화면 | 원본 요구 | 결과 | 구현 (작업) |
|---|---|---|---|
| CM-01 목록 | 제목 · 본문 검색 · 유형 · 상태 필터 · 복제 · 휴지통 · 복구 · 일괄 분류 · 사용 위치 · 버전 이력 | ✅ | T-256 · T-279 |
| | 상태 탭 [전체][발행][**검토중**][초안] | ➕ | **이번(T-292)** — `GET /contents/items?status=IN_REVIEW`(열린 검토 요청), `counts.review` |
| | 언어 필터 | △ | 목록은 원문만, 언어별은 **다국어 콘텐츠** 화면(좌우 비교 · 갱신 필요 표시)에서 — 번역을 원문과 같은 목록에 섞지 않으려고 (T-285) |
| | 사이트 필터 | △ | 사업체 하나 = 사이트 하나 (계획서 A-1) |
| CM-02 작성 · 수정 | 유형 선택 · 동적 폼 · 리치텍스트 · 이미지 · 자동 임시저장 · 미리보기 · SEO 메타 · AI 문장 개선 · 검토 요청 | ✅ | T-257 · T-259 · T-279 · T-287 |
| CM-03 유형 · 필드 | 생성 · 복제 · 비활성화 · 필드 정렬 · 필수 · 기본값 · 검사 | ✅ | T-255 · T-277 |
| | 필드 11종 (참조 · 반복 그룹 포함) · 스키마 버전 · 영향 분석 | ✅ | T-277 · T-278 |
| CM-04 공통 블록 | 등록 · 복제 · 미리보기 · 버전 · 사용 위치 · 참조형/복사형 · 종류 탭 | ✅ | T-260 · T-280 |
| CM-05 분류 | 계층 · 이동 · 정렬 · 태그 병합 · 사용 수 · 삭제 재분류 · AI 분류 제안 | ✅ | T-258 · T-281 |
| CM-06 AI 센터 | 작업 8종 · 브랜드 톤 · 이력 · 비용 · 안전 정책 | ✅ | T-289 |
| | 승인된 자료 기반 RAG | ⏭ | 원본이 '후속'으로 둠 |
| | 대체 텍스트 | △ | 사진을 직접 보지 않고 사람이 적은 설명 · 쓰이는 곳으로 만든다 — 이미지 저장소가 외부 모델에서 보이지 않을 수 있고, 사진 원본을 외부로 보내지 않으려고 |
| CM-07 발행 · 승인 | 상태 흐름 · 공개 버전과 새 초안 분리 · 역할 4종 · 의견 · 이력 · 예약(시간대) · 롤백 | ✅ | T-286 · T-287 · T-288 |
| CM-08 다국어 | 언어별 원문 · 번역 연결 · AI 번역 · 좌우 비교 · 검토 · 언어별 URL · SEO · hreflang · 갱신 필요 | ✅ | T-284 · T-285 |
| CM-09 성과 | 조회 · 방문자 · 유입 · CTA 클릭 · 전환 · 기간 비교 · 인기 TOP · AI 개선 제안 | ✅ | T-290 · T-291 |
| | 검색 노출 · CTR | △ | 구글 서치 콘솔 연결 전 '예시 데이터' 표시 — 원본 지시 · G-5 결정 (연결은 별도 PR) |

## 4. PART C — 데이터 · API · 수용 기준

### 4-1. 엔터티 (원본 이름 → 실제 표)

| 원본 | 실제 | 비고 |
|---|---|---|
| `pages` (site_id · parent_id · slug · title · locale) | `pages` (tenant_id · parent_id · page_key · title · locale · source_page_id) | site_id → tenant_id (RLS) |
| `page_versions` · `page_publications` | 같은 이름 (0066) | |
| `content_types` · `content_fields` | `content_types` · `content_type_fields` · `content_type_schemas` (스키마 버전, 0071) | |
| `contents` · `content_versions` | `content_items` · `content_versions` | |
| `content_references` | 같은 이름 (0067) | 사용 위치 · 순환 검사 |
| `content_blocks` | 같은 이름 + `content_block_versions` (0073) | |
| `content_workflows` | `review_requests` · `review_events` (0077) | |
| `content_publications` (예약) | `scheduled_publications` (0078) · 콘텐츠 발행본은 `content_versions` | |
| `content_translations` | `content_items.locale` · `source_item_id` · `source_version_id` (0075) | 번역 = 같은 유형 콘텐츠 |
| `content_taxonomies` | `content_categories` · `content_tags` · `content_item_tags` | |
| `ai_generation_logs` | `ai_generations` (0079) + 기존 `ai_usage_log` | |
| (성과) | `content_metrics_daily` (0080) | 숫자만 저장 |

### 4-2. API 범주 → 실제 경로 (`/api/v1`, CLAUDE.md 5장 규칙)

| 원본 | 실제 |
|---|---|
| `/api/pages` · `/versions` · `/publish` | `/pages` · `/pages/{id}/versions` · `/pages/{id}/draft` · `/pages/{id}/preview` · `/pages/publish` |
| `/api/content-types` · `/api/contents` · `/versions` | `/contents/types` · `/contents/items` · `/contents/items/{id}/versions` |
| `/api/content-references` | `/contents/types/{id}/usage` · `/contents/items/{id}/usage` · `/sections/{id}/data-source` |
| `/api/content-workflows` | `/reviews` · `/schedules` · `/team` |
| `/api/ai/content-assist` | `/ai/center/*` · `/ai/assist/{kind}` · `/ai/suggest-copy` |

### 4-3. 필수 수용 기준 1 ~ 10 — E2E `apps/client/e2e/acceptance-v3.spec.ts`

| # | 기준 | 확인 방법 |
|---|---|---|
| 1 | 페이지 생성 · 섹션 · 위젯 편집 · 초안 저장 | 페이지 · TEXT 위젯 만들고 고친 값이 초안(`/pages/{id}/draft`)에 |
| 2 | 초안 미리보기와 공개 페이지 분리 | 발행 뒤 고친 값은 공개 화면에 없고 미리보기 주소에만 |
| 3 | PC · 태블릿 · 모바일 미리보기 | 1280 · 820 · 390px 미리보기 — 보이고 가로 넘침 없음 |
| 4 | 유형 정의 · 칸대로 저장 | 숫자 필수 칸 유형 → 값 저장 · 다시 읽기 |
| 5 | 서비스 카드 위젯이 발행 콘텐츠를 필드 매핑으로 | CARD_GRID ← 유형(제목 ← title · 설명 ← summary), 공개 화면에 발행본만 |
| 6 | 공통 콘텐츠 변경 시 연결 페이지 · 영향 안내 | 유형 사용 위치에 그 위젯 · 페이지, 연결된 유형 삭제 409 |
| 7 | 삭제 · 미발행 · 권한 부족 · 빈 결과 | 미리보기에 초안 없음, 다른 사업체 404, 휴지통 뒤 빈 결과 문구 |
| 8 | 저장 실패 · 중복 URL · 필수 누락 오류 | 같은 주소 409 CONFLICT, 필수 칸 빈 공개 저장 400 |
| 9 | 기존 메뉴 · 스타일 · 기능 회귀 없음 | 같은 실행의 기존 E2E 전부 + 홈 · 관리자 로그인 화면 |
| 10 | AI 생성물은 검토 없이 공개 안 됨 | AI 초안 → (키 없으면 502) 가져오기는 확인 네 가지 필수 · '초안'으로만, 공개 목록 수 그대로 |

---

## 5. 범위 밖이지만 점검 중 찾은 것

| 내용 | 제안 |
|---|---|
| 기존 사이트 전체 방문 통계(`site_analytics`)는 서버 수집 주소만 있고 홈페이지가 부르지 않아 실제로 쌓이지 않음. IP 해시에 하루 비밀값이 없음 | ✅ T-297 (2026-12-08): 옛 비콘을 지우고 콘텐츠 성과 이벤트가 `site_analytics` 도 올림 — 하루 비밀값 해시 · 추적 거부 · 로봇 제외 같음, 게시판 · 공지 화면 포함, 한국 날짜 |
| 개발 서버는 Celery beat 를 켜지 않아 예약 발행 · 성과 집계를 작은 반복 스크립트로 돌림 | 운영은 `docker-compose.prod.yml` 의 beat 컨테이너가 맡음 — 변경 없음 |
| 기본 개인정보처리방침에 '방문 통계' 문구를 넣음 (T-290) | 오픈 전 법률 확인 항목에 포함 |
