import type { PublicMenuNode } from '@cms/types'
import { type PublicPage, type PublicSite, routePages } from '@/lib/publicSite.types'

/**
 * 사이트 언어 (T-284, CM-08 · G-4) — 기본 언어(ko)는 지금 주소, 다른 언어는 /{slug}/{lang}/…
 * 같은 원문의 언어 버전은 source_page_id(원문은 자기 id)로 묶인다 → 언어 바꾸기 · hreflang.
 */

export const DEFAULT_LOCALE = 'ko'
const HOME = 'home'

export const pageLocale = (page: Pick<PublicPage, 'locale'> | null | undefined): string =>
  page?.locale ?? DEFAULT_LOCALE

/** 언어 홈 (/{slug}/en) — page_key 가 언어 코드 그 자체 */
export const isLocaleRoot = (page: PublicPage | null | undefined): boolean =>
  Boolean(page) && pageLocale(page) !== DEFAULT_LOCALE && page!.page_key === page!.locale

const groupOf = (page: PublicPage | null | undefined): string | null =>
  !page
    ? null
    : pageLocale(page) === DEFAULT_LOCALE
      ? (page.id ?? null)
      : (page.source_page_id ?? null)

/** 지금 화면 — 홈(home) · 언어 홈 · 페이지 */
interface Here {
  site: PublicSite
  /** 'home' 또는 페이지 주소 */
  key: string
  page?: PublicPage | null
}

const isHome = ({ key, page }: Here) => key === HOME || isLocaleRoot(page)

/** 언어마다 같은 화면의 주소(page_key) — 그 언어 버전이 없으면 없음 */
export function versionsOf(here: Here): Record<string, string> {
  const locales = here.site.locales ?? []
  if (locales.length < 2) return {}
  if (isHome(here)) return Object.fromEntries(locales.map((l) => [l.code, l.home_key]))
  const group = groupOf(here.page)
  const result: Record<string, string> = {}
  for (const locale of locales) {
    // 원문은 템플릿 기본 페이지일 수도 있다 — 공개된 것만
    const match =
      locale.code === DEFAULT_LOCALE
        ? (here.site.pages ?? []).find(
            (p) => pageLocale(p) === DEFAULT_LOCALE && p.id === group && p.is_public
          )
        : routePages(here.site).find(
            (p) => pageLocale(p) === locale.code && p.source_page_id === group
          )
    if (group && match) result[locale.code] = match.page_key
  }
  return result
}

const hrefOf = (base: string, key: string) => (key === HOME ? base || '/' : `${base}/${key}`)

export interface LanguageLink {
  code: string
  label: string
  href: string
  current: boolean
}

/** 언어 바꾸기 — 같은 화면의 그 언어 버전, 없으면 그 언어 홈 */
export function languageLinks(here: Here, base: string): LanguageLink[] {
  const locales = here.site.locales ?? []
  if (locales.length < 2) return []
  const current = isHome(here) && here.key === HOME ? DEFAULT_LOCALE : pageLocale(here.page)
  const versions = versionsOf(here)
  return locales.map((l) => ({
    code: l.code,
    label: l.label,
    href: hrefOf(base, versions[l.code] ?? l.home_key),
    current: l.code === current,
  }))
}

/** 검색엔진 언어 버전 (hreflang) — 있는 버전만, 기본 언어가 x-default */
export function hreflangOf(here: Here, origin: string): Record<string, string> | undefined {
  const versions = versionsOf(here)
  if (Object.keys(versions).length < 2) return undefined
  const url = (key: string) => hrefOf(origin, key)
  return {
    ...Object.fromEntries(Object.entries(versions).map(([code, key]) => [code, url(key)])),
    ...(versions[DEFAULT_LOCALE] ? { 'x-default': url(versions[DEFAULT_LOCALE]) } : {}),
  }
}

/** 그 언어의 공개 페이지 — 언어 홈 바로 아래는 메뉴의 맨 위 단계로 */
export function localePages(site: PublicSite, locale: string): PublicPage[] {
  return routePages(site)
    .filter((p) => pageLocale(p) === locale && !isLocaleRoot(p))
    .map((p) => (p.parent_key === locale ? { ...p, parent_key: null } : p))
}

/**
 * 그 언어 메뉴 — 기본 언어 메뉴 트리에서 페이지를 그 언어 버전으로 바꾸고, 버전이 없는 페이지 ·
 * 홈 섹션(언어 홈의 섹션은 다른 섹션) 메뉴는 뺀다. 게시판 · 바깥 주소는 그대로.
 */
export function localizeMenu(
  nodes: PublicMenuNode[],
  site: PublicSite,
  locale: string
): PublicMenuNode[] {
  const pages = site.pages ?? []
  const out: PublicMenuNode[] = []
  for (const node of nodes) {
    const children = localizeMenu(node.children ?? [], site, locale)
    if (node.type === 'page') {
      const original = pages.find(
        (p) => p.page_key === node.target && pageLocale(p) === DEFAULT_LOCALE
      )
      const version = original
        ? routePages(site).find((p) => pageLocale(p) === locale && p.source_page_id === original.id)
        : undefined
      if (!version) continue
      out.push({ ...node, label: version.title, target: version.page_key, children })
      continue
    }
    if (node.type === 'group' && children.length === 0) continue
    out.push({ ...node, children })
  }
  return out
}

/** hreflang 주소의 앞부분 — 대표 주소 · 연결 도메인, 없으면 사이트 경로 */
export function siteOrigin(site: PublicSite, slug: string): string {
  const custom = site.tenant.custom_domain ? `https://${site.tenant.custom_domain}` : null
  const base = (site.seo_settings?.canonical_url ?? custom)?.replace(/\/+$/, '')
  return base ?? `/${slug}`
}

const LOCALE_CODES = new Set(['en', 'ja', 'zh'])

/** 주소의 첫 단계가 언어면 그 언어 (서버 locales.locale_of_key 와 같게) */
export const localeOfKey = (pageKey: string): string => {
  const first = pageKey.split('/', 1)[0]
  return LOCALE_CODES.has(first) ? first : DEFAULT_LOCALE
}
