/**
 * 잠긴 페이지 (T-306, Phase 27 — 페이지 접근 권한 PM-02).
 *
 * 공개 사이트 데이터에는 잠긴 페이지(회원만 · 비밀번호) 섹션이 없다 (T-305).
 * 방문자가 비밀번호를 맞히거나 회원으로 로그인하면 브라우저가 토큰을 세션 쿠키에 두고
 * 화면을 다시 부른다 → 서버가 그 토큰으로 `/page-sections` 를 받아 평소처럼 그린다.
 * 쿠키는 브라우저를 닫으면 사라지고, 토큰 자체도 서버가 만료시킨다 (열람 2시간 · 회원 15분).
 */
import type { PublicPage, PublicSection, PublicSite } from './publicSite.types'
import { serverApiBase } from './apiBase'

export type PageAccessLevel = 'PUBLIC' | 'MEMBERS' | 'PASSWORD'

/** 잠금 화면 상태 — login: 로그인 필요 · password: 비밀번호 필요 · forbidden: 볼 수 없음 */
export type PageLockStatus = 'login' | 'password' | 'forbidden'

export interface PageLock {
  level: Exclude<PageAccessLevel, 'PUBLIC'>
  status: PageLockStatus
  /** 이번 요청에 보낸 회원 토큰 — 같은 토큰으로 다시 부르지 않게 (무한 새로고침 방지) */
  sentMemberToken: string | null
}

export type LockedPageResult =
  | { kind: 'open'; sections: PublicSection[] }
  | { kind: 'locked'; lock: PageLock }

export const PAGE_TOKEN_HEADER = 'X-Page-Access'

/** 쿠키 이름에 쓸 수 있게 — 주소의 / · 한글 등은 _ 로 */
const safe = (value: string): string => value.replace(/[^A-Za-z0-9-]/g, '_')

export const pageTokenCookie = (tenantSlug: string, pageKey: string): string =>
  `cms_pa_${safe(tenantSlug)}__${safe(pageKey)}`

export const memberTokenCookie = (tenantSlug: string): string => `cms_pm_${safe(tenantSlug)}`

export const accessLevelOf = (page: PublicPage | undefined | null): PageAccessLevel =>
  page?.access_level ?? 'PUBLIC'

export const isLockedPage = (page: PublicPage | undefined | null): boolean =>
  accessLevelOf(page) !== 'PUBLIC'

export const pageOfKey = (site: PublicSite, pageKey: string): PublicPage | undefined =>
  site.pages?.find((p) => p.page_key === pageKey)

interface CookieReader {
  get: (name: string) => { value: string } | undefined
}

/**
 * 잠긴 페이지 섹션 — 쿠키의 열람 토큰 · 회원 토큰으로 서버에 묻는다 (캐시 안 함).
 * 권한이 없으면 잠금 화면 상태.
 */
export async function loadLockedPage(
  tenantSlug: string,
  page: PublicPage,
  cookies: CookieReader,
  fetcher: typeof fetch = fetch
): Promise<LockedPageResult> {
  const level = accessLevelOf(page) as PageLock['level']
  const pageToken = cookies.get(pageTokenCookie(tenantSlug, page.page_key))?.value ?? null
  const memberToken = cookies.get(memberTokenCookie(tenantSlug))?.value ?? null
  const fallback: PageLockStatus = level === 'MEMBERS' ? 'login' : 'password'
  const lock = (status: PageLockStatus): LockedPageResult => ({
    kind: 'locked',
    lock: { level, status, sentMemberToken: level === 'MEMBERS' ? memberToken : null },
  })
  const token = level === 'PASSWORD' ? pageToken : memberToken
  if (!token) return lock(fallback)

  const url =
    `${serverApiBase()}/public/site/${encodeURIComponent(tenantSlug)}/page-sections` +
    `?page_key=${encodeURIComponent(page.page_key)}`
  const headers: Record<string, string> = { Accept: 'application/json' }
  if (level === 'PASSWORD') headers[PAGE_TOKEN_HEADER] = token
  else headers.Authorization = `Bearer ${token}`
  try {
    const res = await fetcher(url, { cache: 'no-store', headers })
    if (res.ok) {
      const body = (await res.json()) as { data: PublicSection[] }
      return { kind: 'open', sections: body.data }
    }
    return lock(res.status === 403 ? 'forbidden' : fallback)
  } catch {
    return lock(fallback)
  }
}

/** 열린 잠긴 페이지 섹션을 사이트 데이터에 넣는다 — 나머지 화면 코드는 그대로 */
export const withPageSections = (site: PublicSite, sections: PublicSection[]): PublicSite => ({
  ...site,
  sections: [...site.sections, ...sections],
})
