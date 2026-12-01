import { type APIRequestContext, type Locator, type Page, expect } from '@playwright/test'

// 크로스 앱 E2E는 전체 스택(백엔드+DB 시드, 3개 프론트)이 필요하다.
// 기본은 스킵되며, 스택을 띄운 뒤 E2E_FULL_STACK=1 로 활성화한다.
export const FULL_STACK = !!process.env.E2E_FULL_STACK

// 앱별 베이스 URL (환경변수로 오버라이드 가능)
export const BACKEND_URL = process.env.E2E_BACKEND_URL ?? 'http://localhost:8000'
export const CLIENT_URL = process.env.E2E_CLIENT_URL ?? 'http://localhost:3000'
export const ADMIN_URL = process.env.E2E_ADMIN_URL ?? 'http://localhost:3001'
export const SYSTEM_URL = process.env.E2E_SYSTEM_URL ?? 'http://localhost:3002'

export interface LoginResult {
  accessToken: string
  tenantId?: string
}

/** POST /api/v1/auth/login — 액세스 토큰 반환 (테넌트/슈퍼 공통) */
export async function apiLogin(
  request: APIRequestContext,
  email: string,
  password: string,
  tenantSlug?: string
): Promise<LoginResult> {
  const res = await request.post(`${BACKEND_URL}/api/v1/auth/login`, {
    data: { email, password, tenant_slug: tenantSlug },
  })
  expect(res.ok()).toBeTruthy()
  const body = await res.json()
  return {
    accessToken: body.data.access_token,
    tenantId: body.data.user?.tenant_id,
  }
}

export function authHeader(token: string): Record<string, string> {
  return { Authorization: `Bearer ${token}` }
}

// ── 편집 모드 E2E (T-066-A) — 테스트 전 값을 읽고, 끝나면 그대로 되돌린다 ──

// 로컬 개발 DB 에서 test-tenant 를 다른 템플릿으로 바꿔 둔 경우 E2E_TENANT=other-tenant 로 돌린다
const E2E_TENANT = process.env.E2E_TENANT ?? 'test-tenant'

export const TEST_TENANT_ADMIN = {
  email: `admin@${E2E_TENANT}.com`,
  password: 'password123',
  slug: E2E_TENANT,
}

export interface SectionSettingRow {
  field_key: string
  field_value: string | null
}

export interface AdminSection {
  id: string
  section_type: string
  settings: SectionSettingRow[]
}

/** GET /api/v1/sections — 섹션 타입으로 첫 섹션 (시드: HERO_BANNER · GALLERY · CONTACT) */
export async function findSection(
  request: APIRequestContext,
  token: string,
  sectionType: string
): Promise<AdminSection> {
  const res = await request.get(`${BACKEND_URL}/api/v1/sections`, {
    headers: authHeader(token),
  })
  expect(res.ok()).toBeTruthy()
  const sections = (await res.json()).data as AdminSection[]
  const section = sections.find((s) => s.section_type === sectionType)
  expect(section, `test-tenant 에 ${sectionType} 섹션 없음 — scripts/seed.py 실행`).toBeTruthy()
  return section!
}

export const settingValue = (section: AdminSection, key: string): string | null =>
  section.settings.find((s) => s.field_key === key)?.field_value ?? null

/** POST /api/v1/edit/batch-save — 값 되돌리기 (null 은 빈 값) */
export async function saveFields(
  request: APIRequestContext,
  token: string,
  sectionId: string,
  fields: Record<string, string | null>
): Promise<void> {
  const res = await request.post(`${BACKEND_URL}/api/v1/edit/batch-save`, {
    headers: authHeader(token),
    data: {
      changes: Object.entries(fields).map(([field, value]) => ({
        section_id: sectionId,
        field,
        value,
      })),
    },
  })
  expect(res.ok()).toBeTruthy()
  expect((await res.json()).data.failed_count).toBe(0)
  // 저장은 초안 — 되돌린 값도 발행해야 방문자 화면이 돌아온다 (T-275)
  await publishSections(request, token, [sectionId])
}

/**
 * POST /api/v1/pages/publish — 섹션이 있는 페이지를 발행 (T-275).
 * 관리자 폼 · API 로 섹션을 바꾼 뒤 방문자 화면을 볼 때 부른다(저장은 초안만 바꾼다).
 */
export async function publishSections(
  request: APIRequestContext,
  token: string,
  sectionIds: string[]
): Promise<void> {
  const res = await request.post(`${BACKEND_URL}/api/v1/pages/publish`, {
    headers: authHeader(token),
    data: { section_ids: sectionIds },
  })
  expect(res.ok(), await res.text()).toBeTruthy()
}

/** POST /api/v1/pages/publish — 페이지 주소로 발행 (섹션을 지운 뒤 등) */
export async function publishPages(
  request: APIRequestContext,
  token: string,
  pageKeys: string[] = ['home']
): Promise<void> {
  const res = await request.post(`${BACKEND_URL}/api/v1/pages/publish`, {
    headers: authHeader(token),
    data: { page_keys: pageKeys },
  })
  expect(res.ok(), await res.text()).toBeTruthy()
}

// ── 통합 E2E (T-078-A) ──

/** 슈퍼 어드민 계정 — 시드 값 (scripts/seed.py: SUPER_ADMIN_EMAIL · SUPER_ADMIN_PASSWORD) */
export const SUPER_ADMIN = {
  email: process.env.E2E_SUPER_EMAIL ?? 'admin@cms.io',
  password: process.env.E2E_SUPER_PASSWORD ?? '',
}

/** 격리 테스트의 "다른 사업체" — 시드 TEST_TENANTS */
export const OTHER_TENANT_ADMIN = {
  email: 'admin@other-tenant.com',
  password: 'password123',
  slug: 'other-tenant',
}

/** POST /api/super/v1/auth/login — 2FA 없는 슈퍼 어드민 토큰 */
export async function superLogin(request: APIRequestContext): Promise<string> {
  expect(SUPER_ADMIN.password, 'E2E_SUPER_PASSWORD 를 시드의 SUPER_ADMIN_PASSWORD 로').toBeTruthy()
  const res = await request.post(`${BACKEND_URL}/api/super/v1/auth/login`, {
    data: { email: SUPER_ADMIN.email, password: SUPER_ADMIN.password },
  })
  expect(res.ok()).toBeTruthy()
  const body = await res.json()
  expect(body.data.requires_2fa).toBe(false)
  return body.data.access_token
}

/**
 * 템플릿을 바꾼 직후 홈페이지 방문 (T-037-F) — 몇 초 동안 미들웨어가 이전 템플릿을 기억해도
 * 404 가 아니라 전환 안내 화면이 나오고, 스스로 다시 불러와 새 템플릿(`ready`)이 뜬다.
 * 문서만 기다린다 — 개발 서버의 이미지 최적화(/_next/image)가 처음엔 늦어 load 가 한참 안 올 수 있다.
 */
export async function visitWhileSwitching(page: Page, url: string, ready: Locator) {
  const res = await page.goto(url, { waitUntil: 'domcontentloaded' })
  expect(res?.status(), '템플릿 전환 직후에도 404 가 아니어야 한다').toBe(200)
  await expect(ready.first()).toBeVisible({ timeout: 15_000 })
}

/** 모든 페이지를 발행 — 섹션을 지운 뒤 · 템플릿 되돌린 뒤 정리용 (T-275) */
export async function publishAllPages(request: APIRequestContext, token: string): Promise<void> {
  const res = await request.get(`${BACKEND_URL}/api/v1/pages`, { headers: authHeader(token) })
  expect(res.ok(), await res.text()).toBeTruthy()
  const keys = ((await res.json()).data.pages as Array<{ page_key: string }>).map((p) => p.page_key)
  if (keys.length) await publishPages(request, token, keys)
}
