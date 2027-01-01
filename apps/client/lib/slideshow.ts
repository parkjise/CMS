/**
 * 장이 여러 개인 섹션의 슬라이드 설정 (T-412, 스튜디오 기획 16.4) — `style.slideshow`.
 *
 * 비운 값은 템플릿 처음 값. 템플릿이 표시를 단다:
 * - `data-style-slideshow` 넘기는 상자 (높이 · 효과 · 빠르기 표시), 장은 `data-slide`
 * - `data-slide-arrow="prev|next"` · `data-slide-pager="dots|number|bar"` · `data-slide-play` — 표시 칸
 * - `data-slide-total` — '전체 장 수' 글 (숫자 표시 때 앞에 빗금)
 * - `data-slide-text="1|2|3"` — 장이 바뀔 때 차례로 움직일 글
 * - 섹션 맨 바깥에 `data-slide-changed` — 처음 장 다음부터 (첫 화면 글은 바로 보이게)
 * 높이(`slideHeight`, 0 = 화면 가득)는 기기마다라 widgetStyle 이 그린다.
 */
import {
  type EnterAnim,
  ANIM_DIST_SCALE,
  ANIM_EASE_CSS,
  fxKeyframes,
  readAnim,
} from '@/lib/fieldAnim'

export type SlideshowFx = 'slide' | 'fade' | 'zoom' | 'cover' | 'flip' | 'kenburns'
export type SlideArrows = 'none' | 'side' | 'bottom'
export type SlidePager = 'none' | 'dots' | 'number' | 'bar'

export interface Slideshow {
  fx?: SlideshowFx
  /** 넘어가는 빠르기 ms */
  speed?: number
  /** 몇 초마다, 0 은 끔 */
  auto?: number
  pause?: boolean
  drag?: boolean
  loop?: boolean
  arrows?: SlideArrows
  pager?: SlidePager
  play?: boolean
  text?: EnterAnim
  /** 글 하나씩 늦게 ms */
  textGap?: number
}

/** 템플릿 처음 값 — 템플릿마다 넘긴다 */
export type SlideshowDefaults = Required<Omit<Slideshow, 'text' | 'textGap'>>

const FX = new Set<SlideshowFx>(['slide', 'fade', 'zoom', 'cover', 'flip', 'kenburns'])
const ARROWS = new Set<SlideArrows>(['none', 'side', 'bottom'])
const PAGERS = new Set<SlidePager>(['none', 'dots', 'number', 'bar'])
const clampInt = (v: unknown, lo: number, hi: number): number | undefined =>
  typeof v === 'number' && Number.isFinite(v)
    ? Math.min(hi, Math.max(lo, Math.round(v)))
    : undefined
const bool = (v: unknown): boolean | undefined => (typeof v === 'boolean' ? v : undefined)

export function readSlideshow(style: unknown): Slideshow {
  const raw =
    style && typeof style === 'object' ? (style as Record<string, unknown>).slideshow : null
  if (!raw || typeof raw !== 'object') return {}
  const r = raw as Record<string, unknown>
  const text = readAnim(r.text)
  const out: Slideshow = {
    fx: FX.has(r.fx as SlideshowFx) ? (r.fx as SlideshowFx) : undefined,
    speed: clampInt(r.speed, 200, 2000),
    auto: clampInt(r.auto, 0, 15),
    pause: bool(r.pause),
    drag: bool(r.drag),
    loop: bool(r.loop),
    arrows: ARROWS.has(r.arrows as SlideArrows) ? (r.arrows as SlideArrows) : undefined,
    pager: PAGERS.has(r.pager as SlidePager) ? (r.pager as SlidePager) : undefined,
    play: bool(r.play),
    text: text?.kind === 'enter' ? text : undefined,
    textGap: clampInt(r.textGap, 0, 800),
  }
  for (const k of Object.keys(out) as (keyof Slideshow)[]) if (out[k] === undefined) delete out[k]
  return out
}

/** 고객 값 + 템플릿 처음 값 */
export const withDefaults = (
  show: Slideshow,
  d: SlideshowDefaults
): SlideshowDefaults & Slideshow => ({ ...d, ...show })

/** 다이나(스와이퍼) 효과 — 천천히 다가가기는 서서히 + 사진이 천천히 커짐(CSS) */
export function swiperEffect(fx: SlideshowFx): Record<string, unknown> {
  switch (fx) {
    case 'fade':
    case 'kenburns':
      return { effect: 'fade', fadeEffect: { crossFade: true } }
    case 'zoom':
      return {
        effect: 'creative',
        creativeEffect: { prev: { scale: 0.85, opacity: 0 }, next: { scale: 1.15, opacity: 0 } },
      }
    case 'cover':
      return {
        effect: 'creative',
        creativeEffect: {
          prev: { translate: [0, '-20%', -1], opacity: 0.6 },
          next: { translate: [0, '100%', 0] },
        },
      }
    case 'flip':
      return {
        effect: 'creative',
        creativeEffect: {
          perspective: true,
          prev: { translate: ['-100%', 0, -400], rotate: [0, 90, 0], opacity: 0 },
          next: { translate: ['100%', 0, -400], rotate: [0, -90, 0], opacity: 0 },
        },
      }
    default:
      return { effect: 'slide' }
  }
}

const MOTION = '@media (prefers-reduced-motion:no-preference)'
const CUR = ':is(.swiper-slide-active,.is-active,[data-slide-panel]:not([hidden]))'

/**
 * 표시 · 효과 · 글 움직임 스타일. 값이 정해진 것만 — 비운 값은 템플릿 스타일 그대로.
 * root = 섹션 맨 바깥 선택자 (widgetStyle 과 같다)
 */
export function slideshowCss(root: string, style: unknown): string {
  const s = readSlideshow(style)
  const box = `${root} [data-style-slideshow]`
  const parts: string[] = []
  if (s.speed !== undefined) parts.push(`${box}{--cms-slide-speed:${s.speed}ms}`)
  const arrow = `${root} [data-slide-arrow]`
  if (s.arrows === 'none') parts.push(`${arrow}{display:none !important}`)
  if (s.arrows === 'bottom') parts.push(`${arrow}{display:inline-flex !important}`)
  if (s.arrows === 'side') {
    parts.push(
      `${box}{position:relative}`,
      `${arrow}{display:inline-flex !important;position:absolute !important;top:50% !important;bottom:auto !important;` +
        'transform:translateY(-50%) !important;z-index:6 !important;margin:0 !important}',
      `${root} [data-slide-arrow="prev"]{left:24px !important;right:auto !important}`,
      `${root} [data-slide-arrow="next"]{right:24px !important;left:auto !important}`
    )
  }
  const pager = `${root} [data-slide-pager]`
  if (s.pager === 'none') parts.push(`${pager}{display:none !important}`)
  else if (s.pager) {
    parts.push(
      `${pager}:not([data-slide-pager~="${s.pager}"]){display:none !important}`,
      `${root} [data-slide-pager~="${s.pager}"]{display:flex !important}`
    )
  }
  // 숫자만 고르면 '2 / 3' 처럼 가운데 빗금 (템플릿은 막대를 가운데 둔다)
  if (s.pager === 'number')
    parts.push(`${root} [data-slide-total]::before{content:'/ ';margin-right:.25em}`)
  // 저절로 넘기기를 끄면 재생 단추도 뜻이 없다
  if (s.play === false || s.auto === 0)
    parts.push(`${root} [data-slide-play]{display:none !important}`)
  else if (s.play === true) parts.push(`${root} [data-slide-play]{display:inline-flex !important}`)
  if (s.fx === 'kenburns') {
    const secs = Math.max(4, (s.auto || 5) + 1)
    parts.push(`${MOTION}{${box} ${CUR} img{animation:cms-kenburns ${secs}s linear both}}`)
  }
  if (s.text) {
    const a = s.text
    const gap = s.textGap ?? 150
    for (let n = 1; n <= 4; n += 1) {
      const delay = a.delay + (n - 1) * gap
      parts.push(
        `${MOTION}{${root}[data-slide-changed] ${CUR} [data-slide-text="${n}"],` +
          `${root} [data-slide-changed] ${CUR} [data-slide-text="${n}"]` +
          `{--cms-d:${ANIM_DIST_SCALE[a.dist]};animation:${fxKeyframes(a.fx)} ${a.dur}ms ${ANIM_EASE_CSS[a.ease]} ${delay}ms backwards !important}}`
      )
    }
  }
  return parts.join('')
}

/** 판에서 그 장으로 — 스와이퍼가 아닌 슬라이드(올리바)가 듣는다 */
export const SLIDESHOW_SHOW_EVENT = 'cms-slideshow-show'
