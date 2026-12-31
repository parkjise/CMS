/**
 * 카드 묶음 (T-411, 스튜디오 기획 16.3) — 목록(`data-style-grid`) 의 카드 전체 · 하나.
 *
 * 배치 · 칸 수 · 간격 · 카드 모양은 기기마다(`style.pc` · `style.mobile` — widgetStyle.ts),
 * 여기는 기기와 상관없는 것:
 * - `cards` = {hover 마우스 올렸을 때, anim 나타날 때 효과, stagger 차례로, gap 한 장씩 늦게(ms)}
 * - `card` = {"몇 번째(0부터)": {bg, border, radius, hidden}} — 그 카드만
 * 카드 = 목록의 바로 아래 요소, 카드 상자 = 표시한 카드(`data-style-card`) 또는 목록(li) 안 첫 상자
 * (widgetStyle 의 카드 모양과 같은 곳).
 */
import { type EnterAnim, enterRuleCss, readAnim } from '@/lib/fieldAnim'
import { hoverDecl, readHover } from '@/lib/fieldHover'
import { readSlide, slideMark } from '@/lib/cardSlide'

/** 차례로 늦게 시작하는 카드 수 — 목록 보일 개수 한도(24)와 같다 */
export const CARD_STAGGER_MAX = 24
const CARD_MAX = 50
const DELAY_MAX = 4000
const HEX_ALPHA = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/

const grid = (root: string) => `${root} [data-style-grid]`

/** n 번째(1부터) 카드의 상자 */
export function cardBox(root: string, n: number): string {
  const g = grid(root)
  return `:is(${g} > :nth-child(${n})[data-style-card],${g} > :nth-child(${n}) [data-style-card],${g} > li:nth-child(${n}) > :first-child)`
}

export function cardsCss(cards: unknown, card: unknown, root: string): string {
  const parts: string[] = []
  const g = grid(root)
  if (cards && typeof cards === 'object') {
    const c = cards as Record<string, unknown>
    const hover = readHover(c.hover)
    if (hover) {
      const decl = hoverDecl(hover)
      parts.push(
        `@media (hover:hover){html:not([data-design-canvas]) ${g} > *{transition:transform .25s ease,box-shadow .25s ease,filter .25s ease}` +
          `html:not([data-design-canvas]) ${g} > *:hover{${decl}}}`,
        `@media (prefers-reduced-motion:reduce){${g} > *{transition:none !important}}`,
        `html[data-design-canvas] ${g} > .cms-hover-on{${decl}}`
      )
    }
    // 슬라이드 넘기기 (T-411c) — 목록이 슬라이드인 기기에서 lib/cardSlide 가 읽는다
    const slide = readSlide(c.slide)
    if (slide) {
      parts.push(`${g}{--cms-slide-set:${slideMark(slide)}}`)
      // 템플릿 원래 슬라이드 — 화살표 · 진행 표시 끄기는 판에서도 바로
      if (!slide.arrows) parts.push(`${root} [data-slider-arrows]{display:none !important}`)
      if (!slide.dots) parts.push(`${root} [data-slider-dots]{display:none !important}`)
    }
    const anim = readAnim(c.anim)
    if (anim?.kind === 'enter') {
      const stagger = c.stagger !== false
      const step =
        typeof c.gap === 'number' && Number.isFinite(c.gap)
          ? Math.min(400, Math.max(40, Math.round(c.gap)))
          : 120
      for (let n = 1; n <= CARD_STAGGER_MAX; n += 1) {
        const delay = Math.min(DELAY_MAX, anim.delay + (stagger ? (n - 1) * step : 0))
        parts.push(enterRuleCss(`${g} > :nth-child(${n})`, anim as EnterAnim, delay))
      }
    }
  }
  if (card && typeof card === 'object') {
    for (const [key, raw] of Object.entries(card as Record<string, unknown>)) {
      if (
        !/^(?:0|[1-9]\d?)$/.test(key) ||
        Number(key) >= CARD_MAX ||
        !raw ||
        typeof raw !== 'object'
      )
        continue
      const one = raw as Record<string, unknown>
      const n = Number(key) + 1
      // 판에서는 흐리게 — 다시 골라 숨기기를 풀 수 있게 (T-411b)
      if (one.hidden === true) {
        parts.push(
          `html:not([data-design-canvas]) ${g} > :nth-child(${n}){display:none !important}`,
          `html[data-design-canvas] ${g} > :nth-child(${n}){opacity:.35 !important}`
        )
      }
      const decls: string[] = []
      if (typeof one.bg === 'string' && HEX_ALPHA.test(one.bg))
        decls.push(`background-color:${one.bg} !important`)
      if (one.border === true) decls.push('border:1px solid var(--color-border) !important')
      if (one.border === false) decls.push('border:none !important')
      if (typeof one.radius === 'number' && one.radius >= 0 && one.radius <= 48) {
        decls.push(`border-radius:${Math.round(one.radius)}px !important`, 'overflow:hidden')
      }
      if (decls.length) parts.push(`${cardBox(root, n)}{${decls.join(';')}}`)
    }
  }
  return parts.join('')
}
