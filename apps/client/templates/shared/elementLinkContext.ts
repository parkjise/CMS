import { boardPageKey } from '@/lib/publicPosts'
import { sectionLinks, type LinkContext } from '@/lib/elementLinks'
import type { PublicSection } from '@/lib/publicSite.types'
import type { ElementLinksProps } from '@/components/ElementLinks'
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
/** 게시판마다 글 주소 틀 — 글 id 자리 (ElementLinks POST_SLOT 와 같다) */
const POST_SLOT = '__post__'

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

/**
 * ElementLinks 에 넘길 값 — 요소 링크 목록과, 템플릿 주소 칸에 쓴 page: · post: 주소를
 * 홈페이지에서 바꿀 표(스튜디오 [링크] 칸이 버튼 주소 칸에 쓰는 값, T-417b).
 */
export function elementLinkProps(sections: PublicSection[], options: Options): ElementLinksProps {
  const ctx = elementLinkContext(options)
  const keys = ['home', ...options.pageKeys, ...(options.boards ?? []).map((b) => boardPageKey(b.slug))]
  const pages: Record<string, string> = {}
  for (const key of keys) {
    const href = ctx.hrefFor(key)
    if (href) pages[key] = href
  }
  return {
    links: sectionLinks(sections, ctx),
    pages,
    posts: Object.fromEntries((options.boards ?? []).map((b) => [b.slug, ctx.postHref(b.slug, POST_SLOT)])),
    consultHref: ctx.consultFallback ?? null,
  }
}
