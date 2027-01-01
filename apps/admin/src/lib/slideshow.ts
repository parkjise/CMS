/**
 * 섹션 슬라이드 설정 (T-412, 스튜디오 기획 16.4) — `style.slideshow` · 기기마다 `slideHeight`.
 * 홈페이지 `apps/client/lib/slideshow.ts` 와 같은 값. 비운 값은 템플릿 처음 값(판이 보내 준다).
 */
import { type EnterAnim, readAnim } from '@/lib/fieldAnim'
import type { SectionStyle, StyleDevice } from '@/lib/styleSchema'

export type SlideshowFx = 'slide' | 'fade' | 'zoom' | 'cover' | 'flip' | 'kenburns'
export type SlideArrows = 'none' | 'side' | 'bottom'
export type SlidePager = 'none' | 'dots' | 'number' | 'bar'

export interface Slideshow {
  fx?: SlideshowFx
  speed?: number
  auto?: number
  pause?: boolean
  drag?: boolean
  loop?: boolean
  arrows?: SlideArrows
  pager?: SlidePager
  play?: boolean
  text?: EnterAnim
  textGap?: number
}

/** 템플릿이 고칠 수 있게 연 값 — text 글 움직임 · height 높이 */
export type SlideshowKey = keyof Omit<Slideshow, 'textGap'> | 'height'

export const SLIDESHOW_KEYS: SlideshowKey[] = [
  'fx',
  'speed',
  'auto',
  'pause',
  'drag',
  'loop',
  'arrows',
  'pager',
  'play',
  'text',
  'height',
]
export const SLIDE_SPEED = { min: 200, max: 2000 }
export const SLIDE_AUTO_MAX = 15
export const SLIDE_HEIGHT = { min: 240, max: 1200 }
export const SLIDE_TEXT_GAP_MAX = 800

export const FX_LABEL: Record<SlideshowFx, string> = {
  slide: '옆으로 밀기',
  fade: '서서히',
  zoom: '커지며',
  cover: '위로 덮기',
  flip: '돌려 넘기기',
  kenburns: '천천히 다가가기',
}
export const ARROWS_LABEL: Record<SlideArrows, string> = {
  none: '없음',
  side: '양옆',
  bottom: '아래 모아서',
}
export const PAGER_LABEL: Record<SlidePager, string> = {
  none: '없음',
  dots: '점',
  number: '숫자 1/3',
  bar: '진행 막대',
}

const FX = new Set(Object.keys(FX_LABEL))
const ARROWS = new Set(Object.keys(ARROWS_LABEL))
const PAGERS = new Set(Object.keys(PAGER_LABEL))
const int = (v: unknown, lo: number, hi: number): number | undefined =>
  typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi ? v : undefined
const bool = (v: unknown): boolean | undefined => (typeof v === 'boolean' ? v : undefined)

/** 받은 값 → 설정 (맞지 않는 값은 뺀다) */
export function readSlideshow(raw: unknown): Slideshow {
  if (!raw || typeof raw !== 'object') return {}
  const r = raw as Record<string, unknown>
  const text = readAnim(r.text)
  const out: Slideshow = {
    fx: FX.has(r.fx as string) ? (r.fx as SlideshowFx) : undefined,
    speed: int(r.speed, SLIDE_SPEED.min, SLIDE_SPEED.max),
    auto: int(r.auto, 0, SLIDE_AUTO_MAX),
    pause: bool(r.pause),
    drag: bool(r.drag),
    loop: bool(r.loop),
    arrows: ARROWS.has(r.arrows as string) ? (r.arrows as SlideArrows) : undefined,
    pager: PAGERS.has(r.pager as string) ? (r.pager as SlidePager) : undefined,
    play: bool(r.play),
    text: text?.kind === 'enter' ? text : undefined,
    textGap: int(r.textGap, 0, SLIDE_TEXT_GAP_MAX),
  }
  for (const k of Object.keys(out) as (keyof Slideshow)[]) if (out[k] === undefined) delete out[k]
  return out
}

/** 판이 보낸 섹션 슬라이드 표시 → 고칠 수 있는 값 · 처음 값 */
export function parseSlideshowInfo(
  raw: unknown
): { show: SlideshowKey[]; base: Slideshow; list?: string } | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  const show = Array.isArray(r.show)
    ? SLIDESHOW_KEYS.filter((k) => (r.show as unknown[]).includes(k))
    : []
  if (!show.length) return null
  const out: { show: SlideshowKey[]; base: Slideshow; list?: string } = { show, base: readSlideshow(r.base) }
  // 장 목록 칸 이름 (T-412c)
  if (typeof r.list === 'string' && /^[a-z_]{1,40}$/.test(r.list)) out.list = r.list
  return out
}

export const slideshowOf = (style: SectionStyle | undefined): Slideshow =>
  readSlideshow(style?.slideshow)

/** 바꾼 값만 — undefined 는 템플릿 처음 값으로 */
export function setSlideshow(style: SectionStyle, patch: Partial<Slideshow>): SectionStyle {
  const next: Slideshow = { ...slideshowOf(style), ...patch }
  for (const k of Object.keys(next) as (keyof Slideshow)[])
    if (next[k] === undefined) delete next[k]
  const out: SectionStyle = { ...style }
  if (Object.keys(next).length) out.slideshow = next
  else delete out.slideshow
  return out
}

/** 기기마다 높이 — undefined 는 템플릿대로 */
export function setSlideHeight(
  style: SectionStyle,
  device: StyleDevice,
  value: number | undefined
): SectionStyle {
  const dev = { ...(style[device] ?? {}) }
  if (value === undefined) delete dev.slideHeight
  else dev.slideHeight = value
  const out: SectionStyle = { ...style }
  if (Object.keys(dev).length) out[device] = dev
  else delete out[device]
  return out
}

/** [템플릿 처음대로] — 슬라이드 설정 · 모든 기기 높이를 지운다 */
export function resetSlideshow(style: SectionStyle): SectionStyle {
  let out: SectionStyle = { ...style }
  delete out.slideshow
  for (const d of ['pc', 'tablet', 'mobile'] as StyleDevice[]) {
    if (out[d]?.slideHeight !== undefined) out = setSlideHeight(out, d, undefined)
  }
  return out
}

/** 이 섹션에 고친 슬라이드 설정이 있는지 */
export const hasSlideshow = (style: SectionStyle | undefined): boolean =>
  !!style?.slideshow ||
  (['pc', 'tablet', 'mobile'] as StyleDevice[]).some((d) => style?.[d]?.slideHeight !== undefined)
