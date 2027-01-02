/**
 * 스크롤 장면 · 페이지 전체 움직임을 실제로 움직인다 (T-415, 스튜디오 기획 16.5)
 *
 * 스크롤 움직임 도구(GSAP 스크롤 트리거 · 글 나누기)와 부드러운 스크롤(레니스)은 장면이나 페이지 움직임이
 * 있을 때만 불러온다. 레니스는 브라우저 스크롤을 그대로 써서 떠 있는 버튼 · 따라오는 헤더가 그대로 움직인다.
 * 값 읽기 · 계산은 lib/scrollScene.ts, 언제 켜고 끄는지는 components/design/ScrollScenes.tsx.
 */

import { ownMark } from '@/lib/fieldAnim'
import {
  type PageMotion,
  type SectionScene,
  type ShownScene,
  countParts,
  countText,
  hasMotion,
  parseSceneMark,
  readMotion,
  shownScene,
  smoothLerp,
} from '@/lib/scrollScene'

/** 장면이 달릴 수 있는 섹션 맨 바깥 — 코드형 · 게시판 감싸개 안 · 테마형 */
const ROOTS =
  '[data-section-root], [data-section-root][data-section-contents] > *, [data-section-wrapper] > section'
const PROGRESS_CLASS = 'cms-scroll-progress'
const SCENE_CLASS = 'cms-scene'
const MOBILE_QUERY = '(max-width: 767px)'
/** 한 화면씩 넘기기 — 스크롤이 멈추고 이만큼 뒤 가까운 섹션으로 */
const SNAP_WAIT_MS = 160

export interface SceneItem {
  el: HTMLElement
  id: string
  scene: SectionScene
}

const sectionIdOf = (el: HTMLElement): string =>
  el.getAttribute('data-section-root') ??
  el.parentElement?.getAttribute('data-section-root') ??
  el.parentElement?.getAttribute('data-section-wrapper') ??
  ''

/** 표시(`--cms-scene`)가 달린 섹션 */
export function findScenes(doc: Document): SceneItem[] {
  const out: SceneItem[] = []
  for (const el of Array.from(doc.querySelectorAll<HTMLElement>(ROOTS))) {
    const scene = parseSceneMark(ownMark(el, '--cms-scene'))
    if (scene && !out.some((x) => x.el === el)) out.push({ el, id: sectionIdOf(el), scene })
  }
  return out
}

/** 지금 페이지의 페이지 전체 움직임 — 코드형 템플릿 루트의 data-page-motion */
export function findMotion(doc: Document): PageMotion {
  const raw = doc.querySelector<HTMLElement>('[data-page-motion]')?.dataset.pageMotion
  if (!raw) return readMotion(null)
  try {
    return readMotion(JSON.parse(raw))
  } catch {
    return readMotion(null)
  }
}

/** 페이지 맨 위 단계 섹션 — 섹션 사이 넘어가기 · 한 화면씩 넘기기가 쓴다 (얹은 요소 · 안쪽 섹션은 빼고) */
export function topSections(doc: Document): HTMLElement[] {
  const all = Array.from(
    doc.querySelectorAll<HTMLElement>('[data-section-root], [data-section-wrapper] > section')
  )
  return all.filter(
    (el) => !el.closest('[data-placed]') && !all.some((other) => other !== el && other.contains(el))
  )
}

/** 무엇을 움직이는지 — 같으면 다시 만들지 않는다 */
export function sceneSignature(items: SceneItem[], motion: PageMotion, mobile: boolean): string {
  if (!items.length && !hasMotion(motion)) return ''
  return JSON.stringify([mobile, motion, items.map((x) => [x.id, x.scene])])
}

/** 섹션 안의 글 · 사진 칸 — 다른 칸 안에 든 칸은 뺀다 */
function partsOf(el: HTMLElement): HTMLElement[] {
  const fields = Array.from(el.querySelectorAll<HTMLElement>('[data-field]'))
  return fields.filter((f) => !fields.some((o) => o !== f && o.contains(f)))
}

function textFields(el: HTMLElement): HTMLElement[] {
  return partsOf(el).filter(
    (f) => f.tagName !== 'IMG' && !f.querySelector('img, video, picture') && f.textContent?.trim()
  )
}

/** 가로로 흘러갈 목록 — 카드 묶음 목록, 없으면 칸이 3개 넘게 나란한 줄 */
function rowOf(el: HTMLElement): HTMLElement | null {
  const grid = el.querySelector<HTMLElement>('[data-style-grid]')
  if (grid) return grid
  let best: HTMLElement | null = null
  for (const node of Array.from(el.querySelectorAll<HTMLElement>('ul, ol, div'))) {
    if (node.children.length < 3) continue
    const kids = Array.from(node.children) as HTMLElement[]
    const top = kids[0].getBoundingClientRect().top
    if (kids.slice(0, 3).every((k) => Math.abs(k.getBoundingClientRect().top - top) < 4)) {
      if (!best || node.children.length > best.children.length) best = node
    }
  }
  return best
}

/** 숫자가 든 글 조각 — 숫자가 올라가기 */
function numberNodes(
  el: HTMLElement
): { node: Text; parts: NonNullable<ReturnType<typeof countParts>> }[] {
  const out: { node: Text; parts: NonNullable<ReturnType<typeof countParts>> }[] = []
  const walker = el.ownerDocument.createTreeWalker(el, NodeFilter.SHOW_TEXT)
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const parts = countParts(n.nodeValue ?? '')
    if (parts && !n.parentElement?.closest('script, style, input, textarea'))
      out.push({ node: n as Text, parts })
  }
  return out
}

type Gsap = typeof import('gsap').gsap
type Trigger = typeof import('gsap/ScrollTrigger').ScrollTrigger
type Split = typeof import('gsap/SplitText').SplitText

interface Tools {
  gsap: Gsap
  ScrollTrigger: Trigger
  SplitText: Split
}

function sceneFor(t: Tools, item: SceneItem, shown: ShownScene, restore: (() => void)[]): void {
  const { gsap } = t
  const el = item.el
  const len = `+=${item.scene.len * 100}%`
  el.classList.add(SCENE_CLASS)
  if (shown === 'pin') {
    const parts = partsOf(el)
    const tl = gsap.timeline({
      scrollTrigger: {
        trigger: el,
        start: 'top top',
        end: len,
        pin: true,
        scrub: true,
        anticipatePin: 1,
      },
    })
    if (parts.length) tl.from(parts, { autoAlpha: 0, y: 48, stagger: 0.6, ease: 'none' })
    else tl.to({}, { duration: 1 })
    return
  }
  if (shown === 'horizontal') {
    const row = rowOf(el)
    if (!row) return sceneFor(t, item, 'fade', restore)
    const kids = Array.from(row.children) as HTMLElement[]
    const widths = kids.map((k) => k.getBoundingClientRect().width)
    gsap.set(row, { display: 'flex', flexWrap: 'nowrap', width: 'max-content', maxWidth: 'none' })
    kids.forEach((k, i) => gsap.set(k, { flex: '0 0 auto', width: widths[i] }))
    const distance = () => Math.max(0, row.scrollWidth - el.clientWidth + 48)
    // 한 화면 안에 다 들어오면 흘러갈 것이 없다 — 되돌리고 서서히 나타나기로
    if (distance() <= 48) {
      gsap.set([row, ...kids], { clearProps: 'all' })
      return sceneFor(t, item, 'fade', restore)
    }
    gsap.to(row, {
      x: () => -distance(),
      ease: 'none',
      scrollTrigger: {
        trigger: el,
        start: 'top top',
        end: len,
        pin: true,
        scrub: true,
        invalidateOnRefresh: true,
      },
    })
    return
  }
  if (shown === 'zoomout') {
    gsap.to(el, {
      scale: 1.25,
      autoAlpha: 0,
      ease: 'none',
      transformOrigin: '50% 50%',
      scrollTrigger: { trigger: el, start: 'top top', end: len, pin: true, scrub: true },
    })
    return
  }
  if (shown === 'bgchange') {
    gsap.to(el, {
      backgroundColor: item.scene.to,
      ease: 'none',
      scrollTrigger: { trigger: el, start: 'top 80%', end: 'top 20%', scrub: true },
    })
    return
  }
  if (shown === 'reveal') {
    const texts = textFields(el)
    if (!texts.length) return sceneFor(t, item, 'fade', restore)
    const split = t.SplitText.create(texts, { type: 'lines', mask: 'lines' })
    gsap.from(split.lines, {
      yPercent: 100,
      autoAlpha: 0,
      duration: 0.7,
      stagger: 0.08,
      ease: 'power3.out',
      scrollTrigger: { trigger: el, start: 'top 75%' },
    })
    return
  }
  if (shown === 'count') {
    const nodes = numberNodes(el)
    for (const { node, parts } of nodes) {
      const original = node.nodeValue ?? ''
      restore.push(() => {
        node.nodeValue = original
      })
      const state = { t: 0 }
      node.nodeValue = countText(parts, 0)
      gsap.to(state, {
        t: 1,
        duration: 1.6,
        ease: 'power2.out',
        scrollTrigger: { trigger: el, start: 'top 80%' },
        // 글 조각 값만 바꾼다 — 칸 구조(childList)는 그대로
        onUpdate: () => {
          node.nodeValue = countText(parts, state.t)
        },
      })
    }
    return
  }
  // 서서히 나타나기 — 휴대폰에서 고정형 대신
  gsap.from(el, {
    autoAlpha: 0,
    y: 40,
    duration: 0.8,
    ease: 'power2.out',
    scrollTrigger: { trigger: el, start: 'top 85%' },
  })
}

function motionFor(
  t: Tools,
  doc: Document,
  motion: PageMotion,
  pinned: Set<HTMLElement>,
  restore: (() => void)[],
  scrollTo: (y: number) => void
) {
  const { gsap, ScrollTrigger } = t
  const view = doc.defaultView as Window
  const sections = topSections(doc)
  if (motion.progress) {
    const bar = doc.createElement('div')
    bar.className = PROGRESS_CLASS
    bar.setAttribute('aria-hidden', 'true')
    bar.style.setProperty('--cms-progress-color', motion.pcolor)
    doc.body.appendChild(bar)
    restore.push(() => bar.remove())
    ScrollTrigger.create({
      start: 0,
      end: 'max',
      onUpdate: (self) => bar.style.setProperty('--cms-progress', self.progress.toFixed(4)),
    })
  }
  if (motion.snap && sections.length > 1) {
    // 섹션 위가 화면 위에 닿는 스크롤 위치 — 고정된 장면 · 겹쳐 올라오기의 늘어난 길이까지 도구가 잰다
    const marks = sections.map((s) => ScrollTrigger.create({ trigger: s, start: 'top top' }))
    let timer: number | undefined
    let gliding = false
    let from = view.scrollY
    const settle = () => {
      const y = view.scrollY
      if (gliding) {
        gliding = false
        from = y
        return
      }
      // 고정된 장면을 보는 중이면 그대로 둔다
      if (
        ScrollTrigger.getAll().some(
          (st) => st.isActive && st.pin && pinned.has(st.trigger as HTMLElement)
        )
      ) {
        from = y
        return
      }
      // 굴린 쪽의 다음 섹션 — 가까이(화면 60% 안) 있을 때만. 긴 섹션 안에서는 그냥 스크롤
      const down = y >= from
      const starts = marks.map((m) => m.start).sort((a, b) => a - b)
      const next = down
        ? starts.find((v) => v > from + 1)
        : [...starts].reverse().find((v) => v < from - 1)
      from = y
      if (
        next === undefined ||
        Math.abs(next - y) < 2 ||
        Math.abs(next - y) > view.innerHeight * 0.6
      )
        return
      gliding = true
      scrollTo(Math.round(next))
    }
    const onScroll = () => {
      view.clearTimeout(timer)
      timer = view.setTimeout(settle, SNAP_WAIT_MS)
    }
    view.addEventListener('scroll', onScroll, { passive: true })
    restore.push(() => {
      view.removeEventListener('scroll', onScroll)
      view.clearTimeout(timer)
    })
  }
  const moving = sections.filter((s) => !pinned.has(s))
  if (motion.trans === 'fade') {
    moving.slice(1).forEach((s) =>
      gsap.fromTo(
        s,
        { autoAlpha: 0.1 },
        {
          autoAlpha: 1,
          ease: 'none',
          scrollTrigger: { trigger: s, start: 'top bottom', end: 'top 45%', scrub: true },
        }
      )
    )
  } else if (motion.trans === 'stack') {
    const bg = view.getComputedStyle(doc.body).backgroundColor
    moving.forEach((s, i) => {
      gsap.set(s, { position: 'relative', zIndex: i + 1 })
      // 비친 바탕이 비치지 않게 — 배경이 없는 섹션은 페이지 바탕색
      if (view.getComputedStyle(s).backgroundColor === 'rgba(0, 0, 0, 0)') {
        gsap.set(s, { backgroundColor: bg === 'rgba(0, 0, 0, 0)' ? '#ffffff' : bg })
      }
      if (i === moving.length - 1) return
      ScrollTrigger.create({
        trigger: s,
        start: () => (s.offsetHeight <= view.innerHeight ? 'top top' : 'bottom bottom'),
        pin: true,
        pinSpacing: false,
      })
    })
  } else if (motion.trans === 'scale') {
    moving.slice(0, -1).forEach((s) =>
      gsap.to(s, {
        scale: 0.9,
        autoAlpha: 0.5,
        ease: 'none',
        transformOrigin: '50% 100%',
        scrollTrigger: { trigger: s, start: 'bottom bottom', end: 'bottom top', scrub: true },
      })
    )
  }
}

/**
 * 장면 · 페이지 움직임을 건다 — 멈추는 함수를 돌려준다. 도구를 불러오는 사이 멈추면 아무것도 걸지 않는다
 */
export function runScenes(doc: Document, items: SceneItem[], motion: PageMotion): () => void {
  const view = doc.defaultView
  if (!view || (!items.length && !hasMotion(motion))) return () => {}
  const mobile = view.matchMedia?.(MOBILE_QUERY).matches ?? false
  let stopped = false
  let stop: () => void = () => {}
  void (async () => {
    const [{ gsap }, { ScrollTrigger }, { SplitText }] = await Promise.all([
      import('gsap'),
      import('gsap/ScrollTrigger'),
      import('gsap/SplitText'),
    ])
    const Lenis = motion.smooth ? (await import('lenis')).default : null
    if (stopped) return
    gsap.registerPlugin(ScrollTrigger, SplitText)
    const tools: Tools = { gsap, ScrollTrigger, SplitText }
    const restore: (() => void)[] = []
    let lenis: InstanceType<NonNullable<typeof Lenis>> | null = null
    let raf: ((time: number) => void) | null = null
    if (Lenis) {
      lenis = new Lenis({ lerp: smoothLerp(motion.smoothAmt), autoRaf: false })
      lenis.on('scroll', ScrollTrigger.update)
      const l = lenis
      raf = (time: number) => l.raf(time * 1000)
      gsap.ticker.add(raf)
      gsap.ticker.lagSmoothing(0)
    }
    const ctx = gsap.context(() => {
      const pinned = new Set<HTMLElement>()
      for (const item of items) {
        const shown = shownScene(item.scene, mobile)
        if (shown === 'pin' || shown === 'horizontal' || shown === 'zoomout') pinned.add(item.el)
        sceneFor(tools, item, shown, restore)
      }
      const scrollTo = (y: number) =>
        lenis ? lenis.scrollTo(y, { duration: 0.6 }) : view.scrollTo({ top: y, behavior: 'smooth' })
      motionFor(tools, doc, motion, pinned, restore, scrollTo)
    })
    // 늦게 뜨는 사진 · 글꼴로 높이가 바뀐 뒤 다시 잰다
    const refresh = () => ScrollTrigger.refresh()
    view.addEventListener('load', refresh)
    const late = view.setTimeout(refresh, 1200)
    ScrollTrigger.refresh()
    stop = () => {
      view.removeEventListener('load', refresh)
      view.clearTimeout(late)
      ctx.revert()
      for (const fn of restore.reverse()) fn()
      for (const item of items) item.el.classList.remove(SCENE_CLASS)
      if (raf) gsap.ticker.remove(raf)
      if (lenis) {
        lenis.destroy()
        gsap.ticker.lagSmoothing(500, 33)
      }
    }
  })()
  return () => {
    stopped = true
    stop()
  }
}

export const isMobileView = (view: Window): boolean =>
  view.matchMedia?.(MOBILE_QUERY).matches ?? false
export { MOBILE_QUERY }
