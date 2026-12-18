import { onCustomHost, sitePath } from './siteHost'

/**
 * 팝업 링크 주소 (T-350, 고객 QA 2026-12-18) — 관리자 안내처럼 사이트 안 주소(`/winter`)를
 * 넣으면 이 사이트 주소(`/{slug}/winter`, 고객 도메인이면 그대로)로 바꾼다.
 * 외부 주소 · `//` 주소는 그대로, 이미 `/{slug}` 로 시작하면 두 번 붙이지 않는다.
 * 팝업은 마운트 뒤에만 그려지므로(usePopupDialog) 브라우저 전용 sitePath 를 써도 된다.
 */
export function popupHref(slug: string, url: string): string {
  const href = url.trim()
  if (!href.startsWith('/') || href.startsWith('//')) return href
  const own = `/${slug}`
  if (href === own || href.startsWith(`${own}/`) || href.startsWith(`${own}?`)) {
    return onCustomHost() ? href.slice(own.length) || '/' : href
  }
  return sitePath(slug, href === '/' ? '' : href)
}
