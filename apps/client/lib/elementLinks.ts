import type { PublicSection } from '@/lib/publicSite.types'

/**
 * 요소 링크 (T-417, 스튜디오 기획 16.3-1) — `section.style.link` = {칸 경로: 가는 곳}.
 * 글 · 사진 · 버튼 전체를 누르면 가는 곳 8가지. 서버(schemas/section_style.py ElementLink)가
 * 형식을 막고, 여기서는 이 사이트 주소로 바꾼다. 화면에 다는 일은 ElementLinks 가 한다.
 */
export type ElementLinkKind = 'page' | 'anchor' | 'url' | 'tel' | 'email' | 'consult' | 'file' | 'post'

export interface ElementLink {
  kind: ElementLinkKind
  page?: string
  section?: string
  url?: string
  newTab?: boolean
  tel?: string
  email?: string
  board?: string
  post?: string
}

/** 간편상담 창을 여는 이벤트 — 템플릿 퀵메뉴가 듣고 preventDefault 로 "열었어요"를 알린다 */
export const CONSULT_OPEN_EVENT = 'cms:consult-open'

export interface LinkContext {
  /** 페이지 키 → 이 사이트 주소. 없는(숨긴 · 지운) 페이지는 null */
  hrefFor: (key: string) => string | null
  /** 게시판 주소 이름 · 글 id → 글 주소 */
  postHref: (board: string, post: string) => string
  /** 대표 번호 — 전화 링크에 번호를 안 적으면 */
  phone?: string | null
  /** 간편상담 창이 없을 때 갈 곳 (문의 페이지) */
  consultFallback?: string | null
}

export interface ResolvedLink {
  sectionId: string
  field: string
  href: string
  newTab?: boolean
  download?: boolean
  /** anchor: 그 섹션으로 내려가기 · consult: 간편상담 창 열기 */
  action?: 'anchor' | 'consult'
  /** anchor 가 가는 섹션 id */
  target?: string
}

const SAFE_URL = /^https?:\/\//i
const SAFE_FILE = /^(https?:\/\/|\/(?!\/))/i
const TEL = /^\+?[0-9][0-9 ()-]{1,19}$/

const telHref = (raw?: string | null): string | null => {
  const value = (raw ?? '').trim()
  if (!TEL.test(value)) return null
  return `tel:${value.replace(/[^0-9+]/g, '')}`
}

type Target = Omit<ResolvedLink, 'sectionId' | 'field'>

/** 가는 곳 하나 → 주소. 갈 수 없으면(없는 페이지 · 번호 없음 · 형식 틀림) null */
export function resolveElementLink(link: ElementLink, ctx: LinkContext): Target | null {
  switch (link.kind) {
    case 'page': {
      const href = link.page ? ctx.hrefFor(link.page) : null
      return href ? { href } : null
    }
    case 'anchor':
      return link.section ? { href: `#section-${link.section}`, action: 'anchor', target: link.section } : null
    case 'url':
      return link.url && SAFE_URL.test(link.url) ? { href: link.url, newTab: link.newTab === true } : null
    case 'tel': {
      const href = telHref(link.tel) ?? telHref(ctx.phone)
      return href ? { href } : null
    }
    case 'email':
      return link.email && link.email.includes('@') ? { href: `mailto:${link.email}` } : null
    case 'consult':
      return { href: ctx.consultFallback ?? '#', action: 'consult' }
    case 'file':
      return link.url && SAFE_FILE.test(link.url) ? { href: link.url, download: true, newTab: true } : null
    case 'post':
      return link.board && link.post ? { href: ctx.postHref(link.board, link.post) } : null
    default:
      return null
  }
}

/** 섹션들의 요소 링크를 주소로 — 화면에 다는 목록 */
export function sectionLinks(sections: PublicSection[], ctx: LinkContext): ResolvedLink[] {
  const out: ResolvedLink[] = []
  for (const section of sections) {
    const links = section.style?.link
    if (!links || typeof links !== 'object') continue
    for (const [field, link] of Object.entries(links)) {
      if (!link || typeof link !== 'object') continue
      const resolved = resolveElementLink(link, ctx)
      if (resolved) out.push({ sectionId: section.id, field, ...resolved })
    }
  }
  return out
}
