import type { Page } from '@/hooks/usePages'

/** 페이지 주소 규칙 — 서버와 같다 (services/page.py, T-237) */
export const PAGE_KEY_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/
export const PAGE_KEY_MIN = 2
export const PAGE_KEY_MAX = 40

export const pageKeyError = (key: string): string | undefined =>
  key.length >= PAGE_KEY_MIN && key.length <= PAGE_KEY_MAX && PAGE_KEY_PATTERN.test(key)
    ? undefined
    : `영문 소문자 · 숫자 · 하이픈으로 ${PAGE_KEY_MIN}~${PAGE_KEY_MAX}자 입력해 주세요.`

/** 대표 주소(canonical) 형식 — 서버와 같다 (schemas/page.py _check_url, T-268). 빈 값은 통과 */
export const canonicalError = (value: string): string | undefined => {
  const v = value.trim()
  if (!v) return undefined
  const ok = /^https?:\/\/[^\s/]+(\/\S*)?$/.test(v)
  return ok ? undefined : 'http:// 또는 https:// 로 시작하는 주소를 입력해 주세요.'
}

/** 페이지 추가 · 설정의 탭 (T-268, 원본 PM-02) */
export type PageFormTab = 'basic' | 'seo' | 'advanced'

/** 탭 패널 id — 한 화면에 두 벌이 있어도 겹치지 않게 앞부분을 받는다 */
export const tabPanelId = (idPrefix: string, tab: PageFormTab) => `${idPrefix}-panel-${tab}`

/** 홈페이지 주소 — 홈은 사이트 주소 그대로 */
export const pagePath = (key: string): string => (key === 'home' ? '/' : `/${key}`)

/** 관리자 화면의 페이지 주소 — 여러 단계 주소(about/team)의 '/' 는 한 칸으로 (T-267) */
export const adminPagePath = (key: string, rest = ''): string =>
  `/admin/pages/${encodeURIComponent(key)}${rest}`

/** 비주얼 디자인 편집기 주소 (T-269, PM-03) */
export const designPagePath = (key: string): string => adminPagePath(key, '/design')

/** 상위 주소 + slug — 상위가 없거나 홈이면 맨 위 (서버 compose_key 와 같다, T-267) */
export const composeKey = (parentKey: string | null | undefined, slug: string): string =>
  !parentKey || parentKey === 'home' ? slug : `${parentKey}/${slug}`

/** 주소의 마지막 단계 */
export const slugOf = (key: string): string => key.slice(key.lastIndexOf('/') + 1)

/**
 * 상위로 고를 수 있는 페이지 (T-267, 여러 단계 트리) — 홈 · 자기 자신 · 자기 하위는 빼고,
 * 트리 순서대로 깊이와 함께.
 */
export const parentOptions = (pages: Page[], self?: Page) =>
  treeOrder(pages).filter(
    (p) =>
      p.page_key !== 'home' &&
      p.id !== self?.id &&
      !(self && p.page_key.startsWith(`${self.page_key}/`))
  )

/** 트리 순서 — 상위 바로 아래에 하위가 오게 (같은 상위 안은 표시 순서) */
export const treeOrder = (pages: Page[]): Page[] => {
  const keys = new Set(pages.map((p) => p.page_key))
  const byParent = new Map<string, Page[]>()
  for (const page of pages) {
    const parent = page.parent_key && keys.has(page.parent_key) ? page.parent_key : ''
    byParent.set(parent, [...(byParent.get(parent) ?? []), page])
  }
  const result: Page[] = []
  const walk = (parent: string) => {
    for (const page of (byParent.get(parent) ?? []).sort(
      (a, b) =>
        Number(b.page_key === 'home') - Number(a.page_key === 'home') ||
        a.display_order - b.display_order
    )) {
      result.push(page)
      walk(page.page_key)
    }
  }
  walk('')
  return result
}

/**
 * 페이지 관리 하위 메뉴 주소 (T-338) — 페이지 주소(영문 소문자 · 숫자 · 하이픈)에 없는 '_' 로 시작해
 * /admin/pages/:pageKey 와 겹치지 않는다.
 */
export const PAGES_NEW_PATH = '/admin/pages/_new'
export const PAGES_DESIGN_PATH = '/admin/pages/_design'
export const PAGES_VERSIONS_PATH = '/admin/pages/_versions'
export const PAGES_HISTORY_PATH = '/admin/pages/_history'

/** 마지막으로 연 페이지 — 하위 메뉴 [디자인 편집] · [버전 관리]가 그 페이지로 연다 (없으면 홈) */
const LAST_PAGE_KEY = 'cms-admin-last-page'

export const rememberLastPage = (key: string) => {
  try {
    localStorage.setItem(LAST_PAGE_KEY, key)
  } catch {
    // 저장소를 못 쓰면 늘 홈으로 연다
  }
}

export const lastPageKey = (): string => {
  try {
    return localStorage.getItem(LAST_PAGE_KEY) || 'home'
  } catch {
    return 'home'
  }
}
