'use client'

import { useEffect } from 'react'
import { useDesignCanvas } from '@/lib/designCanvas'
import { selectEditingUi, useEditStore } from '@/lib/editStore'
import {
  type ElementAnim,
  type ScrollAnim,
  MOBILE_SCROLL_RATIO,
  layoutRect,
  ownAnimMark,
  parseAnimMark,
  scrollFrame,
  scrollProgress,
} from '@/lib/fieldAnim'

/** 애니메이션이 달릴 수 있는 곳 — 글 · 사진 · 버튼 칸, 블록 맨 바깥 (테마형 · 코드형) */
// 카드 묶음(T-411)은 목록(data-style-grid) 의 카드 하나하나
const CANDIDATES =
  '[data-section-id][data-field], [data-section-root], [data-section-wrapper] > section, [data-style-grid] > *'
const ON = 'cms-anim-on'
const READY = 'cms-anim-ready'
const IN = 'cms-in'
const RESET = 'cms-reset'
const SCROLL_VARS = ['--cms-sx', '--cms-sy', '--cms-ss', '--cms-sr', '--cms-so'] as const
/** 부드럽게 따라오기 — 한 화면마다 남은 거리의 이만큼 */
const EASE_STEP = 0.14

interface Scrolled {
  el: HTMLElement
  anim: ScrollAnim
  cur: { x: number; y: number; s: number; r: number; o: number } | null
}

/** 칸에 달린 표시를 읽어 애니메이션 목록 — 표시는 lib/fieldAnim animCss 가 CSS 로 단다 */
export function findAnimated(doc: Document): { el: HTMLElement; anim: ElementAnim }[] {
  const view = doc.defaultView
  if (!view) return []
  const out: { el: HTMLElement; anim: ElementAnim }[] = []
  for (const el of Array.from(doc.querySelectorAll<HTMLElement>(CANDIDATES))) {
    const anim = parseAnimMark(ownAnimMark(el))
    if (anim) out.push({ el, anim })
  }
  return out
}

/**
 * 애니메이션을 움직인다 (T-409) — 공개 화면 · 미리보기에서. 캔버스 · 편집 모드 · 움직임 줄이기면 끄고
 * 처음부터 다 보이게 한다 (html.cms-anim-on 을 뗀다)
 */
export function startFieldAnim(doc: Document): () => void {
  const view = doc.defaultView
  const html = doc.documentElement
  if (!view || view.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
    html.classList.remove(ON)
    return () => {}
  }
  html.classList.add(ON, READY)
  const seen = new WeakSet<HTMLElement>()
  let scrolled: Scrolled[] = []
  let frame = 0
  let timer: number | undefined

  const io =
    typeof view.IntersectionObserver === 'undefined'
      ? null
      : new view.IntersectionObserver(
          (entries) => {
            for (const e of entries) {
              const el = e.target as HTMLElement
              const anim = parseAnimMark(ownAnimMark(el))
              if (e.isIntersecting) {
                el.classList.add(IN)
                if (anim?.kind === 'enter' && anim.repeat === 'once') io?.unobserve(el)
              } else if (el.classList.contains(IN)) {
                // 볼 때마다 — 화면 밖으로 나가면 첫 장면으로 되감는다
                el.classList.remove(IN)
                el.classList.add(RESET)
                view.requestAnimationFrame(() => el.classList.remove(RESET))
              }
            }
          },
          { threshold: 0.15, rootMargin: '0px 0px -8% 0px' }
        )

  const tick = () => {
    frame = 0
    const vh = view.innerHeight || 1
    const mobile = view.matchMedia?.('(max-width: 767px)').matches ?? false
    let moving = false
    for (const item of scrolled) {
      const box = layoutRect(item.el)
      const k = (item.anim.amt / 100) * (mobile ? MOBILE_SCROLL_RATIO : 1)
      const goal = scrollFrame(
        item.anim,
        scrollProgress(box.top, box.height, vh),
        k,
        vh + box.height
      )
      const cur = item.cur ?? goal
      const next = item.anim.smooth
        ? {
            x: cur.x + (goal.x - cur.x) * EASE_STEP,
            y: cur.y + (goal.y - cur.y) * EASE_STEP,
            s: cur.s + (goal.s - cur.s) * EASE_STEP,
            r: cur.r + (goal.r - cur.r) * EASE_STEP,
            o: cur.o + (goal.o - cur.o) * EASE_STEP,
          }
        : goal
      if (
        Math.abs(next.x - goal.x) + Math.abs(next.y - goal.y) > 0.3 ||
        Math.abs(next.s - goal.s) + Math.abs(next.o - goal.o) > 0.002 ||
        Math.abs(next.r - goal.r) > 0.05
      )
        moving = true
      item.cur = next
      const s = item.el.style
      s.setProperty('--cms-sx', `${next.x.toFixed(1)}px`)
      s.setProperty('--cms-sy', `${next.y.toFixed(1)}px`)
      s.setProperty('--cms-ss', next.s.toFixed(4))
      s.setProperty('--cms-sr', `${next.r.toFixed(2)}deg`)
      s.setProperty('--cms-so', next.o.toFixed(3))
    }
    if (moving) frame = view.requestAnimationFrame(tick)
  }
  const schedule = () => {
    if (!frame && scrolled.length) frame = view.requestAnimationFrame(tick)
  }

  const scan = () => {
    const found = findAnimated(doc)
    const nextScrolled: Scrolled[] = []
    for (const { el, anim } of found) {
      if (anim.kind === 'scroll') {
        nextScrolled.push(scrolled.find((x) => x.el === el) ?? { el, anim, cur: null })
        continue
      }
      if (seen.has(el)) continue
      seen.add(el)
      if (anim.trigger === 'load' || !io) el.classList.add(IN)
      else if (anim.trigger === 'view') io.observe(el)
    }
    scrolled = nextScrolled.map((x) => ({
      ...x,
      anim: found.find((f) => f.el === x.el)?.anim as ScrollAnim,
    }))
    schedule()
  }
  scan()
  // 늦게 그려지는 블록 · 스타일시트(게시판 글 · 다시 그리기)
  const mo = new view.MutationObserver(() => {
    view.clearTimeout(timer)
    timer = view.setTimeout(scan, 200)
  })
  mo.observe(doc.body, { childList: true, subtree: true })
  view.addEventListener('scroll', schedule, { passive: true })
  view.addEventListener('resize', schedule)
  return () => {
    io?.disconnect()
    mo.disconnect()
    view.clearTimeout(timer)
    view.cancelAnimationFrame(frame)
    view.removeEventListener('scroll', schedule)
    view.removeEventListener('resize', schedule)
    for (const { el } of findAnimated(doc)) {
      el.classList.remove(IN, RESET)
      for (const v of SCROLL_VARS) el.style.removeProperty(v)
    }
    html.classList.remove(ON, READY)
  }
}

/** 공개 화면 · 미리보기 — 스튜디오 캔버스 · 편집 모드에서는 움직이지 않는다 */
export function FieldAnim() {
  const inCanvas = useDesignCanvas((s) => s.active)
  const editing = useEditStore(selectEditingUi)
  useEffect(() => {
    if (inCanvas || editing) {
      document.documentElement.classList.remove(ON)
      // 준비 표시는 남긴다 — 처음 스크립트가 4초 뒤 다시 끄지 않게
      document.documentElement.classList.add(READY)
      return
    }
    return startFieldAnim(document)
  }, [inCanvas, editing])
  return null
}
