/**
 * 디자인 판의 글자 · 색 모양 (T-414b, 스튜디오 기획 16.7-13) — 저장한 스타일을 처음 뽑을 때 재고,
 * 스튜디오가 고치는 대로 판에 저장한 스타일을 바로 보인다. (`designBridge.ts` 는 next.config 가 읽어 다른 파일을 가져오지 않는다)
 */
import type { SavedStyles } from '@cms/types'
import { savedStylesCss } from '@/lib/savedStyles'
import { templatePalette, toHex } from '@/lib/designBridge'

/** 지금 글자 하나의 모양 (T-414b) — 저장한 스타일을 처음 뽑을 때 */
export interface LookSample {
  kind: 'text' | 'button'
  /** 태그 이름 (h1 · h2 · p …) */
  tag: string
  size: number
  weight: number
  /** 줄 높이 px — normal 이면 0 */
  lh: number
  ls: number
  color: string | null
  bg: string | null
  font: string
  /** 글자 수 */
  len: number
}

export interface BoardLooks {
  width: number
  palette: string[]
  /** 페이지 바탕색 */
  page: string | null
  texts: LookSample[]
}

const MAX_LOOK_SAMPLES = 160
const px = (v: string): number => {
  const n = parseFloat(v)
  return Number.isFinite(n) ? Math.round(n * 10) / 10 : 0
}

/** 판의 글 · 버튼 칸 모양 (T-414b) — 관리자가 색 4개 · 글자 스타일 4개를 고른다 */
export function measureLooks(doc: Document): BoardLooks {
  const view = doc.defaultView
  const texts: LookSample[] = []
  if (view) {
    for (const el of Array.from(doc.querySelectorAll('[data-field][data-section-id]'))) {
      if (texts.length >= MAX_LOOK_SAMPLES) break
      if (el.tagName === 'IMG' || el.getAttribute('data-editable') === 'image') continue
      if (el.closest('.swiper-slide-duplicate')) continue
      const len = (el.textContent ?? '').trim().length
      if (!len) continue
      const r = el.getBoundingClientRect()
      if (r.width <= 0 || r.height <= 0) continue
      const cs = view.getComputedStyle(el)
      texts.push({
        kind: el.getAttribute('data-editable') === 'button' ? 'button' : 'text',
        tag: el.tagName.toLowerCase().slice(0, 12),
        size: px(cs.fontSize),
        weight: Number(cs.fontWeight) || 400,
        lh: cs.lineHeight === 'normal' ? 0 : px(cs.lineHeight),
        ls: cs.letterSpacing === 'normal' ? 0 : px(cs.letterSpacing),
        color: toHex(cs.color),
        bg: toHex(cs.backgroundColor),
        font: cs.fontFamily.slice(0, 120),
        len: Math.min(len, 9999),
      })
    }
  }
  const body = doc.body && view ? toHex(view.getComputedStyle(doc.body).backgroundColor) : null
  const host = doc.querySelector('[data-template]')
  const hostBg = host && view ? toHex(view.getComputedStyle(host).backgroundColor) : null
  return { width: doc.documentElement.clientWidth, palette: templatePalette(doc), page: hostBg ?? body, texts }
}

/** 저장한 스타일을 판에 바로 (T-414b) — 홈페이지와 같은 태그를 만들거나 바꾼다. 틀린 값이면 비운다 */
export function applySavedStyles(doc: Document, value: string | null | undefined): void {
  let styles: unknown = null
  try {
    styles = value ? JSON.parse(value) : null
  } catch {
    styles = null
  }
  const css = savedStylesCss(styles as SavedStyles | null)
  let tag = doc.querySelector<HTMLStyleElement>('style[data-saved-styles]')
  if (!tag) {
    const host = doc.querySelector('[data-template]')
    if (!host) return
    tag = doc.createElement('style')
    tag.setAttribute('data-saved-styles', '')
    host.prepend(tag)
  }
  tag.textContent = css
}

