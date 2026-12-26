'use client'

import { useEffect } from 'react'
import { fitOffset, isMobileWidth, parseTranslate, type Rect } from '@/lib/fieldMove'

const FIELD = '[data-field][data-section-id]'

const rectOf = (el: Element): Rect => {
  const r = el.getBoundingClientRect()
  return { left: r.left, top: r.top, width: r.width, height: r.height }
}

const TAG_ID = 'cms-move-fit'
/** 선택자 안 값 — 섹션 id · 칸 경로라 따옴표 · 역슬래시만 뺀다 */
const q = (v: string) => v.replace(/["\\]/g, '')

/** 보정 스타일시트 — 머리(head)에 하나. 글자 칸에 직접 달지 않아 화면 그리기(하이드레이션)와 안 부딪친다 */
const fitTag = (doc: Document): HTMLStyleElement => {
  let tag = doc.getElementById(TAG_ID) as HTMLStyleElement | null
  if (!tag) {
    tag = doc.createElement('style')
    tag.id = TAG_ID
    doc.head.appendChild(tag)
  }
  return tag
}

/**
 * 옮긴 글을 휴대폰 화면에 맞춘다 (T-384a, 2026-12-26 사용자 결정) — 화면 밖으로 나간 글은 안으로,
 * PC 를 따라 자동으로 줄어든 글이 다른 글과 겹치면 원래 자리 쪽으로. 저장 값은 그대로 두고
 * `--move-fit-x` · `--move-fit-y` 만 머리의 스타일시트로 준다. 스튜디오가 끄는 중인 글(data-design-moving)은 건드리지 않는다.
 */
export function fitMoves(doc: Document = document): void {
  const width = doc.documentElement.clientWidth
  const all = Array.from(doc.querySelectorAll<HTMLElement>(FIELD)).filter((el) => !el.hasAttribute('data-design-moving'))
  const tag = fitTag(doc)
  // 먼저 보정을 지우고 잰다
  if (tag.textContent) tag.textContent = ''
  if (!isMobileWidth(width)) return
  const view = doc.defaultView ?? window
  const moved = all
    .map((el) => ({ el, style: view.getComputedStyle(el) }))
    .map(({ el, style }) => ({ el, offset: parseTranslate(style.translate), auto: style.getPropertyValue('--move-auto').trim() === '1' }))
    .filter(({ offset }) => offset.x !== 0 || offset.y !== 0)
  // 먼저 모두 재고 나서 단다 — 단 순서에 따라 결과가 달라지지 않게
  const plans = moved.map(({ el, offset, auto }) => {
    const now = rectOf(el)
    const base = { ...now, left: now.left - offset.x, top: now.top - offset.y }
    const sectionId = el.getAttribute('data-section-id') ?? ''
    const others = all
      .filter((o) => o !== el && !o.contains(el) && !el.contains(o) && o.getAttribute('data-section-id') === sectionId)
      .map(rectOf)
      .filter((r) => r.width > 0 && r.height > 0)
    return { el, fit: fitOffset(offset, base, width, others, auto) }
  })
  const rules = plans
    .filter(({ fit }) => fit.x || fit.y)
    .map(({ el, fit }) => {
      const sel = `[data-section-id="${q(el.getAttribute('data-section-id') ?? '')}"][data-field="${q(el.getAttribute('data-field') ?? '')}"]`
      return `${sel}{--move-fit-x:${fit.x}px;--move-fit-y:${fit.y}px}`
    })
  tag.textContent = rules.join('')
}

/** 공개 화면 · 미리보기 · 스튜디오 캔버스 모두에서 — 그린 뒤 · 화면 크기 · 디자인이 바뀔 때 다시 맞춘다 */
export function MoveFit() {
  useEffect(() => {
    let frame = 0
    const schedule = () => {
      window.cancelAnimationFrame(frame)
      frame = window.requestAnimationFrame(() => fitMoves(document))
    }
    schedule()
    window.addEventListener('resize', schedule)
    window.addEventListener('load', schedule)
    void document.fonts?.ready.then(schedule)
    // 스튜디오 바로 보기 · 다시 그리기 — 스타일시트 · 섹션이 바뀌면 (단 글자 칸 속성은 보지 않는다)
    const observer = new MutationObserver(schedule)
    observer.observe(document.body, { childList: true, subtree: true, characterData: true })
    return () => {
      window.cancelAnimationFrame(frame)
      window.removeEventListener('resize', schedule)
      window.removeEventListener('load', schedule)
      observer.disconnect()
    }
  }, [])
  return null
}
