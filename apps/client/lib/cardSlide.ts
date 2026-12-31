/**
 * 카드 묶음 슬라이드 (T-411c, 스튜디오 기획 16.3 · 16.7-12) — 직접 만든 가벼운 슬라이드.
 *
 * - 배치(`listMode: 'slide'`)와 한 번에 보일 수(`columns`)는 기기마다 → widgetStyle 이 목록에
 *   `--cms-slide:1` · `--cms-per:N` 를 단다 (휴대폰만 슬라이드도 된다)
 * - 넘기기(`style.cards.slide`)는 기기와 상관없이 → cardsCss 가 `--cms-slide-set` 로 단다
 * - 움직임은 `startCardSlides` 가 표시를 읽어 붙인다 (공개 화면 · 미리보기, 판 · 편집 모드는 멈춤)
 * - 템플릿에 원래 있는 슬라이드(`data-style-slider`)는 그 슬라이드가 이 값만 읽는다
 */

export type SlideFx = 'slide' | 'fade'

export interface CardSlide {
  fx: SlideFx
  /** 저절로 넘기기 — 몇 초마다, 0 은 끔 */
  auto: number
  arrows: boolean
  dots: boolean
  /** 끝나면 처음으로 */
  loop: boolean
  /** 손 · 마우스로 끌어 넘기기 */
  drag: boolean
}

export const SLIDE_DEFAULT: CardSlide = {
  fx: 'slide',
  auto: 0,
  arrows: true,
  dots: true,
  loop: true,
  drag: true,
}
export const SLIDE_AUTO_MAX = 15

export function readSlide(raw: unknown): CardSlide | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  const auto = typeof r.auto === 'number' && Number.isFinite(r.auto) ? Math.round(r.auto) : 0
  return {
    fx: r.fx === 'fade' ? 'fade' : 'slide',
    auto: Math.min(SLIDE_AUTO_MAX, Math.max(0, auto)),
    arrows: r.arrows !== false,
    dots: r.dots !== false,
    loop: r.loop !== false,
    drag: r.drag !== false,
  }
}

/** 섹션 디자인 값에서 넘기기 — 템플릿 원래 슬라이드가 받는다 */
export function sectionSlide(style: unknown): CardSlide | null {
  if (!style || typeof style !== 'object') return null
  const cards = (style as Record<string, unknown>).cards
  return cards && typeof cards === 'object' ? readSlide((cards as Record<string, unknown>).slide) : null
}

/** CSS 표시 값 — "fade 5 1 0 1 1" (효과 · 초 · 화살표 · 점 · 처음으로 · 끌기) */
export const slideMark = (s: CardSlide): string =>
  `"${s.fx} ${s.auto} ${+s.arrows} ${+s.dots} ${+s.loop} ${+s.drag}"`

export function parseSlideMark(raw: string): CardSlide {
  const m = /^"?(slide|fade) (\d{1,2}) ([01]) ([01]) ([01]) ([01])"?$/.exec(raw.trim())
  if (!m) return SLIDE_DEFAULT
  return {
    fx: m[1] as SlideFx,
    auto: Math.min(SLIDE_AUTO_MAX, Number(m[2])),
    arrows: m[3] === '1',
    dots: m[4] === '1',
    loop: m[5] === '1',
    drag: m[6] === '1',
  }
}

const GRIDS = '[data-style-grid]:not([data-style-slider])'
const UI = 'data-cms-slide-ui'
const FADE = 'cms-slide-fade'
const NODRAG = 'cms-slide-nodrag'
const CUR = 'cms-slide-cur'
/** 판에서 고른 카드로 넘겨 보기 — DesignBridge 가 보낸다 */
export const SLIDE_SHOW_EVENT = 'cms-slide-show'

const ARROW = (d: string) =>
  `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`

interface Slider {
  grid: HTMLElement
  key: string
  destroy: () => void
  show: (childIndex: number) => void
}

/** 지금 보이는 카드 (숨긴 카드 · 보일 개수 밖은 뺀다) */
const visibleCards = (grid: HTMLElement): HTMLElement[] =>
  Array.from(grid.children).filter(
    (el): el is HTMLElement => el instanceof HTMLElement && getComputedStyle(el).display !== 'none'
  )

function makeSlider(grid: HTMLElement, set: CardSlide, per: number, still: boolean): Slider {
  const doc = grid.ownerDocument
  const view = doc.defaultView as Window
  const fade = set.fx === 'fade'
  const reduced = view.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
  const perView = fade ? 1 : per
  let index = 0
  grid.classList.toggle(FADE, fade)
  grid.classList.toggle(NODRAG, !set.drag || still)

  const ui = doc.createElement('div')
  ui.setAttribute(UI, '')
  ui.className = 'cms-slide-ui'
  const prev = doc.createElement('button')
  prev.type = 'button'
  prev.className = 'cms-slide-ui__arrow'
  prev.setAttribute('aria-label', '이전 카드')
  prev.innerHTML = ARROW('M15 19l-7-7 7-7')
  const next = doc.createElement('button')
  next.type = 'button'
  next.className = 'cms-slide-ui__arrow'
  next.setAttribute('aria-label', '다음 카드')
  next.innerHTML = ARROW('M9 5l7 7-7 7')
  const dots = doc.createElement('div')
  dots.className = 'cms-slide-ui__dots'
  if (set.arrows) ui.appendChild(prev)
  if (set.dots) ui.appendChild(dots)
  if (set.arrows) ui.appendChild(next)
  grid.insertAdjacentElement('afterend', ui)

  const pages = () => Math.max(1, visibleCards(grid).length - perView + 1)
  const paint = () => {
    const n = pages()
    ui.hidden = n <= 1 || (!set.arrows && !set.dots)
    prev.disabled = !set.loop && index <= 0
    next.disabled = !set.loop && index >= n - 1
    if (set.dots && dots.childElementCount !== n) {
      dots.textContent = ''
      for (let i = 0; i < n; i += 1) {
        const dot = doc.createElement('button')
        dot.type = 'button'
        dot.className = 'cms-slide-ui__dot'
        dot.setAttribute('aria-label', `${i + 1}번째 카드로`)
        dot.addEventListener('click', () => go(i))
        dots.appendChild(dot)
      }
    }
    Array.from(dots.children).forEach((d, i) => d.toggleAttribute('aria-current', i === index))
    if (fade) visibleCards(grid).forEach((c, i) => c.classList.toggle(CUR, i === index))
  }
  const go = (i: number, smooth = true) => {
    const n = pages()
    index = set.loop ? ((i % n) + n) % n : Math.min(n - 1, Math.max(0, i))
    if (!fade) {
      const cards = visibleCards(grid)
      const target = cards[index]
      if (target && cards[0]) {
        grid.scrollTo({
          left: target.offsetLeft - cards[0].offsetLeft,
          behavior: smooth && !reduced ? 'smooth' : 'auto',
        })
      }
    }
    paint()
  }
  // 손으로 넘긴 자리 → 지금 장
  let scrollTimer = 0
  const onScroll = () => {
    if (fade) return
    view.clearTimeout(scrollTimer)
    scrollTimer = view.setTimeout(() => {
      const cards = visibleCards(grid)
      if (!cards.length) return
      const base = cards[0].offsetLeft
      let best = 0
      cards.forEach((c, i) => {
        if (
          Math.abs(c.offsetLeft - base - grid.scrollLeft) <
          Math.abs(cards[best].offsetLeft - base - grid.scrollLeft)
        )
          best = i
      })
      index = Math.min(best, pages() - 1)
      paint()
    }, 80)
  }
  prev.addEventListener('click', () => go(index - 1))
  next.addEventListener('click', () => go(index + 1))
  grid.addEventListener('scroll', onScroll, { passive: true })

  // 마우스로 끌기 (손가락은 브라우저 가로 스크롤 그대로)
  let drag: { x: number; left: number; moved: boolean } | null = null
  const onDown = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse' || e.button !== 0 || fade) return
    drag = { x: e.clientX, left: grid.scrollLeft, moved: false }
  }
  const onMove = (e: PointerEvent) => {
    if (!drag) return
    const dx = e.clientX - drag.x
    if (!drag.moved && Math.abs(dx) < 5) return
    if (!drag.moved) {
      drag.moved = true
      grid.style.scrollSnapType = 'none'
      grid.style.scrollBehavior = 'auto'
    }
    grid.scrollLeft = drag.left - dx
  }
  const onUp = () => {
    if (!drag) return
    const moved = drag.moved
    drag = null
    if (!moved) return
    grid.style.removeProperty('scroll-snap-type')
    grid.style.removeProperty('scroll-behavior')
    // 끌고 놓은 자리에 가장 가까운 장으로 · 끌기 뒤 눌림은 막는다
    onScroll()
    const block = (ev: Event) => {
      ev.preventDefault()
      ev.stopPropagation()
    }
    grid.addEventListener('click', block, { capture: true, once: true })
    view.setTimeout(() => grid.removeEventListener('click', block, { capture: true }), 0)
  }
  const dragOn = set.drag && !still && !fade
  if (dragOn) {
    grid.addEventListener('pointerdown', onDown)
    view.addEventListener('pointermove', onMove)
    view.addEventListener('pointerup', onUp)
  }

  // 저절로 넘기기 — 마우스를 올리거나 칸을 고르면 멈춘다
  let paused = false
  const pause = () => {
    paused = true
  }
  const resume = () => {
    paused = false
  }
  let timer = 0
  if (set.auto > 0 && !still && !reduced) {
    timer = view.setInterval(() => {
      if (paused || doc.hidden) return
      if (!set.loop && index >= pages() - 1) return
      go(index + 1)
    }, set.auto * 1000)
    for (const el of [grid, ui]) {
      el.addEventListener('mouseenter', pause)
      el.addEventListener('mouseleave', resume)
      el.addEventListener('focusin', pause)
      el.addEventListener('focusout', resume)
    }
  }
  paint()
  go(0, false)

  return {
    grid,
    key: `${slideMark(set)}|${perView}|${still}`,
    show: (childIndex: number) => {
      const child = grid.children[childIndex]
      const i = visibleCards(grid).indexOf(child as HTMLElement)
      if (i >= 0) go(Math.min(i, pages() - 1), false)
    },
    destroy: () => {
      view.clearInterval(timer)
      view.clearTimeout(scrollTimer)
      grid.removeEventListener('scroll', onScroll)
      grid.removeEventListener('pointerdown', onDown)
      view.removeEventListener('pointermove', onMove)
      view.removeEventListener('pointerup', onUp)
      for (const el of [grid, ui]) {
        el.removeEventListener('mouseenter', pause)
        el.removeEventListener('mouseleave', resume)
        el.removeEventListener('focusin', pause)
        el.removeEventListener('focusout', resume)
      }
      ui.remove()
      grid.classList.remove(FADE, NODRAG)
      for (const c of Array.from(grid.children)) c.classList.remove(CUR)
      grid.scrollLeft = 0
    },
  }
}

/**
 * 표시가 달린 목록을 슬라이드로 — 스타일이 바뀌면(스튜디오 바로 보기 · 기기 폭) 다시 붙인다.
 * `still` = 판 · 편집 모드: 저절로 넘기기 · 끌기 없이 지금 장만 (고른 카드로는 넘겨 준다)
 */
export function startCardSlides(doc: Document, still: boolean): () => void {
  const view = doc.defaultView
  if (!view) return () => {}
  const live = new Map<HTMLElement, Slider>()
  const scan = () => {
    const seen = new Set<HTMLElement>()
    for (const grid of Array.from(doc.querySelectorAll<HTMLElement>(GRIDS))) {
      const cs = view.getComputedStyle(grid)
      if (cs.getPropertyValue('--cms-slide').trim() !== '1') continue
      seen.add(grid)
      const set = parseSlideMark(cs.getPropertyValue('--cms-slide-set'))
      const per = Math.min(
        6,
        Math.max(1, Number.parseInt(cs.getPropertyValue('--cms-per'), 10) || 1)
      )
      const old = live.get(grid)
      const key = `${slideMark(set)}|${set.fx === 'fade' ? 1 : per}|${still}`
      if (old && old.key === key) continue
      old?.destroy()
      live.set(grid, makeSlider(grid, set, per, still))
    }
    for (const [grid, s] of live) {
      if (!seen.has(grid) || !grid.isConnected) {
        s.destroy()
        live.delete(grid)
      }
    }
  }
  scan()
  let timer = 0
  const later = () => {
    view.clearTimeout(timer)
    timer = view.setTimeout(scan, 150)
  }
  // 넘기기 단추를 넣는 것도 바뀜이라, 단추 안 바뀜은 건너뛴다
  const mo = new view.MutationObserver((records) => {
    if (records.some((r) => !(r.target instanceof Element && r.target.closest(`[${UI}]`)))) later()
  })
  mo.observe(doc.body, { childList: true, subtree: true, characterData: true })
  view.addEventListener('resize', later)
  const onShow = (e: Event) => {
    const { sectionId, index } =
      (e as CustomEvent<{ sectionId: string; index: number }>).detail ?? {}
    for (const [grid, s] of live) {
      const root = grid.closest('[data-section-root],[data-section-wrapper]')
      const sid =
        root?.getAttribute('data-section-root') || root?.getAttribute('data-section-wrapper')
      if (sid === sectionId) s.show(index)
    }
  }
  doc.addEventListener(SLIDE_SHOW_EVENT, onShow)
  return () => {
    mo.disconnect()
    view.clearTimeout(timer)
    view.removeEventListener('resize', later)
    doc.removeEventListener(SLIDE_SHOW_EVENT, onShow)
    for (const s of live.values()) s.destroy()
    live.clear()
  }
}
