import type { SectionStyle } from '@/lib/styleSchema'

/**
 * 요소 링크 (T-417, 스튜디오 기획 16.3-1 · 목업 링크 칸) — 서버 schemas/section_style.py ElementLink ·
 * 홈페이지 lib/elementLinks.ts 와 같은 모양. 글 · 사진(버튼도 주소 칸이 없으면)은 `style.link[칸 경로]`,
 * 템플릿이 준 주소 칸(*_url)이 있는 버튼 · 링크는 그 칸에 주소 글자로 쓴다.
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

/** 고르는 순서 · 이름 · 표시 — 목업 LK 그대로 (간편상담은 '문의 창') */
export const LINK_KINDS: [ElementLinkKind, string, string][] = [
  ['page', '내 홈페이지 페이지', '📄'],
  ['anchor', '이 페이지 섹션으로', '↓'],
  ['url', '다른 사이트 주소', '🌐'],
  ['tel', '전화 걸기', '📞'],
  ['email', '이메일 보내기', '✉'],
  ['consult', '문의 창 열기', '💬'],
  ['file', '파일 내려받기', '📎'],
  ['post', '게시판 글', '📝'],
]

export const kindIcon = (kind: ElementLinkKind): string => LINK_KINDS.find((k) => k[0] === kind)?.[2] ?? '🔗'

/** 홈페이지가 알아듣는 특별한 주소 — 섹션으로 · 문의 창 (ElementLinks 가 가로챈다) */
export const ANCHOR_PREFIX = '#section-'
export const CONSULT_HASH = '#consult'

const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}'
const PAGE_VALUE = /^page:([a-z0-9][a-z0-9/-]{0,99})$/
const POST_VALUE = new RegExp(`^post:([a-z0-9-]{1,60}):(${UUID})$`)
const ANCHOR_VALUE = new RegExp(`^#section-(${UUID})$`)
const URL_RE = /^https?:\/\/[^\s<>"'`]+$/i
const FILE_RE = /^(https?:\/\/|\/(?!\/))[^\s<>"'`]+$/i
const TEL_RE = /^\+?[0-9][0-9 ()-]{1,19}$/
const EMAIL_RE = /^[^@\s<>"']{1,64}@[^@\s<>"']{1,190}\.[A-Za-z]{2,24}$/

/** 주소 칸 글자 → 가는 곳 (모르는 형식 — 예전 /경로 등은 null: '지금 주소'로 그대로 보인다) */
export function parseUrlValue(value: string): ElementLink | null {
  const v = value.trim()
  if (!v) return null
  let m = PAGE_VALUE.exec(v)
  if (m) return { kind: 'page', page: m[1] }
  m = POST_VALUE.exec(v)
  if (m) return { kind: 'post', board: m[1], post: m[2] }
  m = ANCHOR_VALUE.exec(v)
  if (m) return { kind: 'anchor', section: m[1] }
  if (v === CONSULT_HASH) return { kind: 'consult' }
  if (/^tel:/i.test(v)) return { kind: 'tel', tel: v.slice(4) }
  if (/^mailto:/i.test(v)) return { kind: 'email', email: v.slice(7) }
  if (URL_RE.test(v)) return { kind: 'url', url: v }
  return null
}

/** 가는 곳 → 주소 칸 글자. 아직 덜 골랐으면 null (주소 칸은 대표 번호를 모르니 전화는 번호가 있어야) */
export function toUrlValue(link: ElementLink, phone?: string | null): string | null {
  switch (link.kind) {
    case 'page':
      return link.page ? `page:${link.page}` : null
    case 'post':
      return link.board && link.post ? `post:${link.board}:${link.post}` : null
    case 'anchor':
      return link.section ? `${ANCHOR_PREFIX}${link.section}` : null
    case 'consult':
      return CONSULT_HASH
    case 'tel': {
      const tel = (link.tel || phone || '').trim()
      return TEL_RE.test(tel) ? `tel:${tel.replace(/[^0-9+]/g, '')}` : null
    }
    case 'email':
      return link.email && EMAIL_RE.test(link.email.trim()) ? `mailto:${link.email.trim()}` : null
    case 'url':
    case 'file':
      return link.url && (link.kind === 'url' ? URL_RE : FILE_RE).test(link.url.trim()) ? link.url.trim() : null
    default:
      return null
  }
}

/** 저장해도 되는지 — 서버 검사와 같다. 문제면 짧은 안내 */
export function linkProblem(link: ElementLink): string | null {
  switch (link.kind) {
    case 'page':
      return link.page ? null : '페이지를 골라 주세요.'
    case 'anchor':
      return link.section ? null : '섹션을 골라 주세요.'
    case 'url':
      return link.url && URL_RE.test(link.url.trim()) ? null : 'https:// 로 시작하는 주소를 넣어 주세요.'
    case 'tel':
      return !link.tel || TEL_RE.test(link.tel.trim()) ? null : '전화번호는 숫자 · - · + 만 넣어 주세요.'
    case 'email':
      return link.email && EMAIL_RE.test(link.email.trim()) ? null : '이메일 주소 형식이 올바르지 않아요.'
    case 'file':
      return link.url && FILE_RE.test(link.url.trim()) ? null : '파일 주소를 넣거나 골라 주세요.'
    case 'post':
      return link.board && link.post ? null : '게시판 글을 골라 주세요.'
    default:
      return null
  }
}

/** 종류를 바꾸면 그 종류에 쓰는 값만 남긴다 (서버도 버린다) */
export function withKind(link: ElementLink | null, kind: ElementLinkKind): ElementLink {
  const next: ElementLink = { kind }
  if (link?.kind === kind) return link
  if (kind === 'url' && link?.newTab) next.newTab = true
  return next
}

/** 저장하는 값 — 빈 칸은 뺀다 */
export function cleanLink(link: ElementLink): ElementLink {
  const out: ElementLink = { kind: link.kind }
  const keep: Record<ElementLinkKind, (keyof ElementLink)[]> = {
    page: ['page'],
    anchor: ['section'],
    url: ['url', 'newTab'],
    tel: ['tel'],
    email: ['email'],
    consult: [],
    file: ['url'],
    post: ['board', 'post'],
  }
  for (const key of keep[link.kind]) {
    const value = link[key]
    if (value === undefined || value === '' || value === false) continue
    ;(out as unknown as Record<string, unknown>)[key] = typeof value === 'string' ? value.trim() : value
  }
  return out
}

export const linkOfStyle = (style: SectionStyle, field: string): ElementLink | null =>
  style.link?.[field] ?? null

/** 링크를 단(null 이면 뺀) 새 디자인 값 */
export function setStyleLink(style: SectionStyle, field: string, link: ElementLink | null): SectionStyle {
  const links = { ...(style.link ?? {}) }
  if (link) links[field] = cleanLink(link)
  else delete links[field]
  const { link: _old, ...rest } = style
  return Object.keys(links).length ? { ...rest, link: links } : rest
}

export interface LinkNames {
  pageTitle?: (key: string) => string | null
  sectionLabel?: (id: string) => string | null
  postTitle?: (board: string, post: string) => string | null
}

/** 판 · 칸에 보일 한 줄 — '📄 회사소개 /about' (목업 linkText) */
export function linkText(link: ElementLink | null, names: LinkNames = {}): string {
  if (!link) return ''
  const to: Record<ElementLinkKind, string> = {
    page: link.page ? `${names.pageTitle?.(link.page) ?? link.page} /${link.page === 'home' ? '' : link.page}` : '페이지',
    anchor: `↓ ${(link.section && names.sectionLabel?.(link.section)) || '섹션'}`,
    url: link.url || 'https://',
    tel: link.tel || '대표 번호',
    email: link.email || '이메일',
    consult: '문의 창',
    file: link.url ? (link.url.split('/').pop() ?? link.url) : '파일',
    post: (link.board && link.post && names.postTitle?.(link.board, link.post)) || '게시판 글',
  }
  const icon = link.kind === 'anchor' ? '' : `${kindIcon(link.kind)} `
  return `${icon}${to[link.kind]}${link.kind === 'url' && link.newTab ? ' · 새 탭' : ''}`
}

/** 링크를 어디에 두는지 — 디자인 값 · 템플릿 주소 칸 · 템플릿이 정해 못 바꿈 */
export type LinkSource =
  | { mode: 'style'; link: ElementLink | null }
  | { mode: 'field'; urlField: string; value: string; link: ElementLink | null }
  | { mode: 'fixed' }

interface SourceInput {
  style: SectionStyle
  field: string
  /** 요소 칸이 고른 종류 */
  kind: 'text' | 'image' | 'button'
  /** 판이 잰 종류 — 'link' 는 템플릿 <a> 안 글 */
  boardKind?: string | null
  /** 짝 주소 칸 · 그 값 */
  urlField: string | null
  urlValue: string
}

export function linkSourceOf({ style, field, kind, boardKind, urlField, urlValue }: SourceInput): LinkSource {
  const own = linkOfStyle(style, field)
  if (own || kind === 'image') return { mode: 'style', link: own }
  // 판이 링크 · 버튼으로 잰 칸은 템플릿 <a> 안 — 홈페이지가 바깥 링크를 못 달아 주소 칸이 없으면 템플릿이 정한 것
  const inTemplateLink = boardKind === 'button' || boardKind === 'link'
  if ((inTemplateLink || kind === 'button') && urlField) {
    return { mode: 'field', urlField, value: urlValue, link: parseUrlValue(urlValue) }
  }
  if (inTemplateLink) return { mode: 'fixed' }
  return { mode: 'style', link: null }
}

export interface LinkBadge {
  sectionId: string
  field: string
  icon: string
  text: string
  /** 지운 페이지로 가는 링크 */
  gone?: boolean
  /** 템플릿이 정한 링크 */
  fixed?: boolean
  /** 같은 주소 칸을 쓰는 칸끼리(카드 제목 · 설명) 표시를 하나로 */
  group: string
}

interface BadgeInput {
  sectionId: string
  field: string
  boardKind: 'text' | 'image' | 'button' | 'link'
  style: SectionStyle
  urlField: string | null
  urlValue: string
  names: LinkNames
  /** 있는 페이지 키 — 모르면(아직 안 읽음) 지운 페이지를 가리지 않는다 */
  pageKeys: Set<string> | null
}

/** 판 위 링크 표시 (T-417b, 목업 linkBadge) — 🔗 가는 곳 · ⚠ 지운 페이지 · 섹션 · 🔒 템플릿이 정함 */
export function linkBadgeOf(input: BadgeInput): LinkBadge | null {
  const { sectionId, field, boardKind, style, urlField, urlValue, names, pageKeys } = input
  const kind = boardKind === 'image' ? 'image' : boardKind === 'text' ? 'text' : 'button'
  const source = linkSourceOf({ style, field, kind, boardKind, urlField, urlValue })
  const group = `${sectionId}:${source.mode === 'field' ? source.urlField : field}`
  if (source.mode === 'fixed') return { sectionId, field, icon: '🔒', text: '템플릿이 정한 링크', fixed: true, group }
  const link = source.link
  if (!link) {
    return source.mode === 'field' && source.value ? { sectionId, field, icon: '🔗', text: source.value, group } : null
  }
  const gone =
    (link.kind === 'page' && Boolean(pageKeys) && link.page !== 'home' && !pageKeys?.has(link.page ?? '')) ||
    // 이 페이지에서 지운 섹션으로 (T-417c)
    (link.kind === 'anchor' && Boolean(link.section) && names.sectionLabel?.(link.section ?? '') === null)
  return { sectionId, field, icon: gone ? '⚠' : '🔗', text: linkText(link, names), gone, group }
}

/** 글 안 링크 하나 (T-417c) — 서식 글의 <a href> */
export interface InlineLink {
  text: string
  href: string
}

const parseHtml = (html: string) => new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html').body

/** 서식 글 안의 링크 목록 — 글자 칸(서식 없음)은 빈 목록 */
export function inlineLinks(html: string): InlineLink[] {
  if (!html.includes('<a')) return []
  return Array.from(parseHtml(html).querySelectorAll('a[href]')).map((a) => ({
    text: (a.textContent ?? '').trim(),
    href: a.getAttribute('href') ?? '',
  }))
}

/** 글 안 링크 하나 빼기 — 글자는 남긴다 */
export function removeInlineLink(html: string, index: number): string {
  const body = parseHtml(html)
  const a = body.querySelectorAll('a[href]')[index]
  if (!a) return html
  a.replaceWith(...Array.from(a.childNodes))
  body.normalize()
  return body.innerHTML
}

/** 글 안 링크 주소 한 줄 — page: · post: · #section- 는 고르기와 같은 말로 */
export function inlineLinkText(href: string, names: LinkNames = {}): string {
  const link = parseUrlValue(href)
  return link ? linkText(link, names) : href
}
