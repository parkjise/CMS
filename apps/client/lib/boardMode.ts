/**
 * 디자인 판 모드 (T-405a, 기획 16장 · 16.8 의 1) — 스튜디오 가운데 '디자인 판'이 이 화면을
 * 멈춘 그림처럼 펼쳐 놓고, 칸마다 자리를 받아 그 위에 상자 · 손잡이를 그린다.
 *
 * 판은 페이지 전체를 한 번에 보여 주므로 iframe 높이를 페이지 높이만큼 늘린다. 그러면
 * - 화면 높이(vh) 단위가 페이지 높이를 따라 커져 끝없이 길어지고,
 * - 화면에 붙은 요소(position: fixed)가 페이지 맨 아래로 간다.
 * 그래서 화면 높이는 정한 값(PC 900 · 휴대폰 844)으로 바꾸고, 붙은 요소는 첫 화면 안 제자리에 둔다.
 * 멈춤(애니메이션 · 자동 넘김 · 영상)은 캔버스 멈추기(`canvasFreeze`)를 그대로 쓴다.
 */
import { SLIDESHOW_SHOW_EVENT } from '@/lib/slideshow'
import { type Box, topSections } from '@/lib/designBridge'

/** 판 기본 화면 높이 — 기기 폭이 좁으면 휴대폰 */
export const BOARD_VIEWPORT = { pc: 900, mobile: 844 } as const

/** 주소의 화면 높이 값 — 없거나 이상하면 폭으로 정한다 */
export function boardViewportHeight(value: string | null | undefined, width: number): number {
  const n = Number(value)
  if (Number.isFinite(n) && n >= 320 && n <= 2000) return Math.round(n)
  return width < 768 ? BOARD_VIEWPORT.mobile : BOARD_VIEWPORT.pc
}

/** 판에서는 가로로 넘치지 않게 · 서서히 늦게 뜨는 사진도 바로 */
export const BOARD_CSS = `
html, body { overflow-x: hidden !important; }
img { content-visibility: visible !important; }
`

const VH = /(-?\d*\.?\d+)(s|d|l)?vh\b/g

/** CSS 값 안의 화면 높이 단위를 px 로 — `calc(100vh - 80px)` → `calc(900px - 80px)` */
export function replaceViewportUnits(value: string, vh: number): string {
  return value.replace(VH, (_m, num: string) => `${Math.round(Number(num) * vh) / 100}px`)
}

interface RuleLike {
  style?: CSSStyleDeclaration
  cssRules?: CSSRuleList
}

function rewriteStyle(style: CSSStyleDeclaration, vh: number): number {
  let changed = 0
  for (let i = 0; i < style.length; i += 1) {
    const prop = style.item(i)
    const value = style.getPropertyValue(prop)
    if (!value || !/vh\b/.test(value)) continue
    style.setProperty(prop, replaceViewportUnits(value, vh), style.getPropertyPriority(prop))
    changed += 1
  }
  return changed
}

function walkRules(rules: CSSRuleList | undefined, vh: number): number {
  if (!rules) return 0
  let changed = 0
  for (const rule of Array.from(rules) as RuleLike[]) {
    if (rule.style) changed += rewriteStyle(rule.style, vh)
    if (rule.cssRules) changed += walkRules(rule.cssRules, vh)
  }
  return changed
}

/**
 * 스타일시트 · 인라인 스타일의 vh 를 px 로 — 한 번 바꾼 시트는 다시 보지 않는다.
 * 다른 주소 시트(글꼴 등)는 읽을 수 없으니 건너뛴다. 바꾼 값 수를 돌려준다.
 */
export function freezeViewportUnits(doc: Document, vh: number, seen = new WeakSet<object>()): number {
  let changed = 0
  for (const sheet of Array.from(doc.styleSheets)) {
    const owner = sheet.ownerNode as Element | null
    // 같은 시트도 글이 바뀌면(섹션 디자인 바로 반영) 새 시트가 된다
    if (seen.has(sheet) || owner?.hasAttribute?.('data-design-freeze')) continue
    let rules: CSSRuleList | undefined
    try {
      rules = sheet.cssRules
    } catch {
      continue
    }
    seen.add(sheet)
    changed += walkRules(rules, vh)
  }
  for (const el of Array.from(doc.querySelectorAll<HTMLElement>('[style*="vh"]'))) {
    changed += rewriteStyle(el.style, vh)
  }
  return changed
}

/** 편집 도구가 그리는 덮개 — 판 모드에서 건드리지 않는다 */
const isOverlay = (el: HTMLElement): boolean =>
  Number(el.ownerDocument.defaultView?.getComputedStyle(el).zIndex) >= 2147483640 ||
  el.hasAttribute('data-design-handle') ||
  Boolean(el.closest('[data-board-ignore]'))

/**
 * 화면에 붙은 요소(fixed)를 첫 화면(vh) 안 제자리에 — 위에 붙은 것은 그대로 위,
 * 아래에 붙은 것(퀵메뉴 · 맨 위로)은 vh 바닥에서 같은 거리. 바꾼 요소 수.
 */
export function pinFixed(doc: Document, vh: number): number {
  const view = doc.defaultView
  if (!view) return 0
  let pinned = 0
  for (const el of Array.from(doc.body.querySelectorAll<HTMLElement>('*'))) {
    if (el.hasAttribute('data-board-pinned')) continue
    const cs = view.getComputedStyle(el)
    if (cs.position !== 'fixed' || isOverlay(el)) continue
    const top = cs.top !== 'auto' ? parseFloat(cs.top) : null
    const bottom = cs.bottom !== 'auto' ? parseFloat(cs.bottom) : null
    const height = el.offsetHeight
    let y: number
    if (top !== null && (bottom === null || cs.height !== 'auto')) y = top
    else if (bottom !== null) y = Math.max(0, vh - bottom - height)
    else y = el.getBoundingClientRect().top
    // 위 · 아래 둘 다 정해 늘어나는 것(전체 덮개)은 첫 화면 높이로
    const stretch = top !== null && bottom !== null && cs.height === 'auto'
    el.style.setProperty('position', 'absolute', 'important')
    el.style.setProperty('top', `${y}px`, 'important')
    el.style.setProperty('bottom', 'auto', 'important')
    if (stretch) el.style.setProperty('height', `${Math.max(0, vh - (top ?? 0) - (bottom ?? 0))}px`, 'important')
    el.setAttribute('data-board-pinned', '')
    pinned += 1
  }
  return pinned
}

/** 늦게 불러오는 사진 · iframe 을 바로 — 판은 페이지 전체를 한 번에 보여 준다 */
export function eagerMedia(doc: Document): number {
  let n = 0
  for (const el of Array.from(doc.querySelectorAll<HTMLImageElement | HTMLIFrameElement>('img[loading="lazy"], iframe[loading="lazy"]'))) {
    el.setAttribute('loading', 'eager')
    n += 1
  }
  return n
}

// ── 자리 재기 ─────────────────────────────────────────────

export type BoardFieldKind = 'text' | 'image' | 'button' | 'link'

export interface BoardField {
  sectionId: string
  field: string
  kind: BoardFieldKind
  box: Box
  /** 슬라이드 안이면 몇 번째 장 (0부터) */
  slide?: number
  /** 목록(카드 · 슬라이드) 안이면 몇 번째 (field 가 `items.2.title` 이면 2) */
  item?: number
}

export interface BoardSection {
  id: string
  /** 블록 종류 (data-section-type) — 이름은 관리자가 데이터로 붙인다 */
  type: string | null
  box: Box
  slides?: { count: number; current: number }
  /** 슬라이드 설정 (T-412b) — 고칠 수 있는 값 · 템플릿 처음 값 (스튜디오 창이 보여 준다) */
  slideshow?: { show: string[]; base: Record<string, unknown>; list?: string }
}

export interface BoardLayout {
  width: number
  height: number
  /** 판 화면 높이 (vh 를 바꾼 값) */
  viewport: number
  sections: BoardSection[]
  fields: BoardField[]
  header: Box | null
  footer: Box | null
  floating: { key: string; box: Box }[]
  /** 헤더 · 푸터 디자인에서 이 템플릿이 하는 칸 (T-413c, `data-header-supports` · `data-footer-supports`) */
  supports: { header: string[] | null; footer: string[] | null }
}

/** 화면 기준 상자 → 페이지 기준 (스크롤 더함), 소수 한 자리 */
export function pageBox(rect: Pick<DOMRect, 'top' | 'left' | 'width' | 'height'>, scrollX = 0, scrollY = 0): Box {
  const r = (n: number) => Math.round(n * 10) / 10
  return { top: r(rect.top + scrollY), left: r(rect.left + scrollX), width: r(rect.width), height: r(rect.height) }
}

/** 칸 이름에서 목록 순번 — `slides.2.title` → 2, 없으면 undefined */
export function itemIndexOf(field: string): number | undefined {
  const m = /\.(\d+)(?:\.|$)/.exec(field)
  return m ? Number(m[1]) : undefined
}

export function fieldKindOf(el: Element): BoardFieldKind {
  const editable = el.getAttribute('data-editable')
  if (editable === 'image' || el.tagName === 'IMG') return 'image'
  if (editable === 'button') return 'button'
  if (el.closest('a[href]')) return 'link'
  return 'text'
}

interface SwiperLike {
  slides?: ArrayLike<Element>
  realIndex?: number
  activeIndex?: number
  params?: { loop?: boolean }
  slideTo?: (index: number, speed?: number) => void
  slideToLoop?: (index: number, speed?: number) => void
}

const swiperOf = (el: Element | null): SwiperLike | null =>
  ((el as (Element & { swiper?: SwiperLike }) | null)?.swiper ?? null)

/** 슬라이드 묶음의 진짜 장들 — 돌려 보기용 복사본(duplicate)은 뺀다 */
function realSlides(container: Element): Element[] {
  return Array.from(container.querySelectorAll('.swiper-slide')).filter(
    (s) => !s.classList.contains('swiper-slide-duplicate') && s.closest('.swiper, .swiper-container') === container,
  )
}

function slideIndexOf(slide: Element, container: Element): number {
  const attr = slide.getAttribute('data-swiper-slide-index')
  if (attr !== null) return Number(attr)
  return realSlides(container).indexOf(slide)
}

const visible = (b: Box) => b.width > 0 && b.height > 0

/** 지금 화면의 섹션 · 칸 · 헤더 · 푸터 · 떠 있는 요소 자리 */
export function measureBoard(doc: Document, viewport: number): BoardLayout {
  const view = doc.defaultView
  const sx = view?.scrollX ?? 0
  const sy = view?.scrollY ?? 0
  const box = (el: Element) => pageBox(el.getBoundingClientRect(), sx, sy)

  const sections: BoardSection[] = []
  for (const { id, el } of topSections(doc)) {
    const target = el.hasAttribute('data-section-contents') ? (el.firstElementChild ?? el) : el
    const swipers = Array.from(el.querySelectorAll('.swiper, .swiper-container'))
    const main = swipers.find((s) => realSlides(s).length > 1)
    const section: BoardSection = {
      id,
      type: el.getAttribute('data-section-type') ?? el.querySelector('[data-section-type]')?.getAttribute('data-section-type') ?? null,
      box: box(target),
    }
    if (main) {
      const sw = swiperOf(main)
      const count = realSlides(main).length
      const current = sw?.params?.loop ? (sw.realIndex ?? 0) : (sw?.activeIndex ?? 0)
      section.slides = { count, current: Math.min(Math.max(0, current), count - 1) }
    }
    // 스와이퍼가 아닌 슬라이드 (T-412, 올리바 메인 사진) — 장 [data-slide], 지금 장 .is-active
    const own = main ? null : ownSlides(el)
    if (own) section.slides = own
    const show = slideshowInfo(el)
    if (show) section.slideshow = show
    sections.push(section)
  }

  const fields: BoardField[] = []
  for (const el of Array.from(doc.querySelectorAll('[data-field][data-section-id]'))) {
    // 돌려 보기용 복사본 안의 칸은 진짜 칸과 겹친다
    const slide = el.closest('.swiper-slide')
    if (slide?.classList.contains('swiper-slide-duplicate')) continue
    const b = box(el)
    if (!visible(b)) continue
    const field = el.getAttribute('data-field') ?? ''
    const item: BoardField = { sectionId: el.getAttribute('data-section-id') ?? '', field, kind: fieldKindOf(el), box: b }
    const container = slide?.closest('.swiper, .swiper-container')
    if (slide && container) item.slide = slideIndexOf(slide, container)
    const index = itemIndexOf(field)
    if (index !== undefined) item.item = index
    fields.push(item)
  }

  const header = doc.querySelector('header')
  const footer = doc.querySelector('footer')
  const floating = Array.from(doc.querySelectorAll('[data-floating-key]'))
    .map((el) => ({ key: el.getAttribute('data-floating-key') ?? '', box: box(el) }))
    .filter((f) => f.key && visible(f.box))
  const headerBox = header ? box(header) : null
  const footerBox = footer ? box(footer) : null
  const scrollHeight = Math.max(doc.documentElement.scrollHeight, doc.body?.scrollHeight ?? 0)

  return {
    width: doc.documentElement.clientWidth,
    height: Math.ceil(scrollHeight),
    viewport,
    sections,
    fields,
    header: headerBox && visible(headerBox) ? headerBox : null,
    footer: footerBox && visible(footerBox) ? footerBox : null,
    floating,
    supports: {
      header: supportsOf(doc.querySelector('[data-header-supports]')),
      footer: supportsOf(doc.querySelector('[data-footer-supports]')),
    },
  }
}

const supportsOf = (el: Element | null): string[] | null => {
  const raw = el?.getAttribute('data-header-supports') ?? el?.getAttribute('data-footer-supports')
  return raw === null || raw === undefined ? null : raw.split(/\s+/).filter(Boolean)
}

/** 섹션 슬라이드 설정 표시 (T-412b) — `data-style-slideshow` 고칠 수 있는 값 · `data-slide-base` 처음 값 */
function slideshowInfo(root: Element): BoardSection['slideshow'] | null {
  const boxEl = root.querySelector('[data-style-slideshow]')
  if (!boxEl) return null
  const show = (boxEl.getAttribute('data-style-slideshow') ?? '').split(/\s+/).filter(Boolean).slice(0, 20)
  let base: Record<string, unknown> = {}
  try {
    const raw = JSON.parse(boxEl.getAttribute('data-slide-base') ?? '{}') as unknown
    if (raw && typeof raw === 'object') base = raw as Record<string, unknown>
  } catch {
    base = {}
  }
  // 장 목록 칸 (T-412c) — 스튜디오 장 목록이 고친다
  const list = boxEl.getAttribute('data-slide-list') ?? ''
  if (!show.length) return null
  return /^[a-z_]{1,40}$/.test(list) ? { show, base, list } : { show, base }
}

function ownSlides(root: Element): { count: number; current: number } | null {
  for (const box of Array.from(root.querySelectorAll('[data-style-slideshow]'))) {
    if (box.matches('.swiper, .swiper-container')) continue
    const slides = Array.from(box.querySelectorAll('[data-slide]'))
    if (slides.length < 2) continue
    const current = Math.max(0, slides.findIndex((s) => s.classList.contains('is-active')))
    return { count: slides.length, current }
  }
  return null
}

/** 섹션의 슬라이드를 그 장으로 (0부터) — 바꿨으면 true */
export function showSlide(doc: Document, sectionId: string, index: number): boolean {
  const id = sectionId.replace(/["\\]/g, '')
  const root = doc.querySelector(`[data-section-wrapper="${id}"], [data-section-root="${id}"]`)
  if (!root || !Number.isInteger(index) || index < 0) return false
  const container = Array.from(root.querySelectorAll('.swiper, .swiper-container')).find((s) => realSlides(s).length > 1)
  const sw = swiperOf(container ?? null)
  if (!container || !sw) {
    // 스와이퍼가 아닌 슬라이드 (T-412) — 템플릿이 장 바꾸기 소식을 듣는다
    const own = ownSlides(root)
    if (!own || index >= own.count) return false
    doc.dispatchEvent(new CustomEvent(SLIDESHOW_SHOW_EVENT, { detail: { sectionId, index } }))
    return true
  }
  const count = realSlides(container).length
  if (index >= count) return false
  if (sw.params?.loop && sw.slideToLoop) sw.slideToLoop(index, 0)
  else sw.slideTo?.(index, 0)
  return true
}

/** 같은 자리면 다시 보내지 않는다 — 문자열로 비교 */
export const layoutKey = (layout: BoardLayout): string => JSON.stringify(layout)
