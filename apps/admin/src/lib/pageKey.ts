import type { Page } from '@/hooks/usePages'

/** 페이지 주소 규칙 — 서버와 같다 (services/page.py, T-237) */
export const PAGE_KEY_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/
export const PAGE_KEY_MIN = 2
export const PAGE_KEY_MAX = 40

export const pageKeyError = (key: string): string | undefined =>
  key.length >= PAGE_KEY_MIN && key.length <= PAGE_KEY_MAX && PAGE_KEY_PATTERN.test(key)
    ? undefined
    : `영문 소문자 · 숫자 · 하이픈으로 ${PAGE_KEY_MIN}~${PAGE_KEY_MAX}자 입력해 주세요.`

/** 홈페이지 주소 — 홈은 사이트 주소 그대로 */
export const pagePath = (key: string): string => (key === 'home' ? '/' : `/${key}`)

/** 관리자 화면의 페이지 주소 — 여러 단계 주소(about/team)의 '/' 는 한 칸으로 (T-267) */
export const adminPagePath = (key: string, rest = ''): string =>
  `/admin/pages/${encodeURIComponent(key)}${rest}`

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
