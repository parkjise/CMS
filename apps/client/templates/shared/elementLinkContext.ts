import { boardPageKey } from '@/lib/publicPosts'
import type { LinkContext } from '@/lib/elementLinks'
import { pageHref } from './contracts'

interface Options {
  tenantSlug: string
  previewQuery?: string
  noSlug?: boolean
  pageKeys: Set<string>
  boards?: { slug: string }[] | null
  phone?: string | null
}

/** 문의 페이지 — 간편상담 창이 없을 때 (템플릿마다 이름이 달라 있는 것 중 먼저) */
const CONTACT_KEYS = ['consult', 'inquiry', 'contact', 'reservation']

/**
 * 템플릿의 요소 링크 주소 (T-417) — 있는 페이지 · 게시판만 주소로 (없으면 링크를 달지 않는다).
 * 주소 형식(사업체 주소 · 고객 도메인 · 미리보기)은 pageHref 가 맞춘다.
 */
export function elementLinkContext({ tenantSlug, previewQuery, noSlug, pageKeys, boards, phone }: Options): LinkContext {
  const boardKeys = new Set((boards ?? []).map((b) => boardPageKey(b.slug)))
  const hrefFor = (key: string) =>
    key === 'home' || pageKeys.has(key) || boardKeys.has(key) ? pageHref(tenantSlug, key, previewQuery, { noSlug }) : null
  const contact = CONTACT_KEYS.find((key) => pageKeys.has(key))
  return {
    hrefFor,
    postHref: (board, post) => pageHref(tenantSlug, boardPageKey(board), previewQuery, { noSlug, id: post }),
    phone,
    consultFallback: contact ? hrefFor(contact) : null,
  }
}
