import type { SectionStyle } from '@/lib/styleSchema'

/**
 * 애니메이션 (T-409, 스튜디오 기획 16.2 · 16.7-10) — `sections.style.anim`
 * 칸 경로 또는 "*"(블록 전체)마다 하나. 값 · 범위는 서버 `ElementAnim` · 홈페이지 `lib/fieldAnim.ts` 와 같다.
 */

export const ANIM_ALL = '*'
export const ANIM_TIME_MAX = 2000

export type AnimFx =
  | 'fade'
  | 'up'
  | 'down'
  | 'left'
  | 'right'
  | 'zoom'
  | 'blur'
  | 'flip'
  | 'type'
  | 'pop'
export type AnimSfx = 'parallax' | 'fadein' | 'grow' | 'slide' | 'rotate' | 'stick'
export type AnimTrigger = 'view' | 'load' | 'hover'
export type AnimEase = 'out' | 'inout' | 'linear' | 'bounce'
export type AnimDist = 'short' | 'mid' | 'long'
export type AnimDir = 'up' | 'down' | 'left' | 'right'

export interface EnterAnim {
  kind: 'enter'
  fx: AnimFx
  trigger: AnimTrigger
  dur: number
  delay: number
  ease: AnimEase
  dist: AnimDist
  repeat: 'once' | 'every'
}

export interface ScrollAnim {
  kind: 'scroll'
  sfx: AnimSfx
  amt: number
  sdir: AnimDir
  smooth: boolean
}

export type ElementAnim = EnterAnim | ScrollAnim

/** 나타날 때 10가지 — 이름 · 미리보기 움직임(elementPanel.css) */
export const ANIM_FX: { key: AnimFx; name: string }[] = [
  { key: 'fade', name: '서서히 나타나기' },
  { key: 'up', name: '아래에서 위로' },
  { key: 'down', name: '위에서 아래로' },
  { key: 'left', name: '왼쪽에서' },
  { key: 'right', name: '오른쪽에서' },
  { key: 'zoom', name: '커지며 나타나기' },
  { key: 'blur', name: '흐릿하다 선명하게' },
  { key: 'flip', name: '세워지며' },
  { key: 'type', name: '글자가 써지듯' },
  { key: 'pop', name: '톡 튀어나오기' },
]

/** 스크롤에 맞춰 6가지 */
export const ANIM_SFX: { key: AnimSfx; name: string; tip?: string }[] = [
  { key: 'parallax', name: '천천히 따라오기', tip: '사진이 글보다 천천히 움직여 깊이가 생겨요' },
  { key: 'fadein', name: '들어올수록 진해지기' },
  { key: 'grow', name: '들어올수록 커지기' },
  { key: 'slide', name: '옆으로 흘러가기' },
  { key: 'rotate', name: '살짝 돌아가기' },
  { key: 'stick', name: '잠깐 붙어 있기' },
]

export const ANIM_EASES: [AnimEase, string][] = [
  ['out', '부드럽게 멈추기'],
  ['inout', '부드럽게 시작 · 멈추기'],
  ['linear', '일정하게'],
  ['bounce', '살짝 튕기기'],
]
/** 미리보기 곡선 — 홈페이지 ANIM_EASE_CSS 와 같다 */
export const ANIM_EASE_CSS: Record<AnimEase, string> = {
  out: 'ease-out',
  inout: 'ease-in-out',
  linear: 'linear',
  bounce: 'cubic-bezier(.34,1.56,.64,1)',
}
export const ANIM_DIST_SCALE: Record<AnimDist, number> = { short: 0.5, mid: 1, long: 1.8 }

/** 창을 처음 열 때 (목업과 같다) */
export const DEFAULT_ENTER: EnterAnim = {
  kind: 'enter',
  fx: 'up',
  trigger: 'view',
  dur: 700,
  delay: 0,
  ease: 'out',
  dist: 'mid',
  repeat: 'once',
}
export const DEFAULT_SCROLL: ScrollAnim = {
  kind: 'scroll',
  sfx: 'parallax',
  amt: 40,
  sdir: 'up',
  smooth: true,
}

const FX_KEYS = new Set<string>(ANIM_FX.map((f) => f.key))
const SFX_KEYS = new Set<string>(ANIM_SFX.map((f) => f.key))
const pick = <T extends string>(v: unknown, list: readonly T[], fallback: T): T =>
  typeof v === 'string' && (list as readonly string[]).includes(v) ? (v as T) : fallback
const clampInt = (v: unknown, min: number, max: number, fallback: number): number =>
  typeof v === 'number' && Number.isFinite(v)
    ? Math.min(max, Math.max(min, Math.round(v)))
    : fallback

/** 저장 값 → 애니메이션 (모르는 효과 · 형식이면 null) */
export function readAnim(raw: unknown): ElementAnim | null {
  if (!raw || typeof raw !== 'object') return null
  const a = raw as Record<string, unknown>
  if (a.kind === 'enter' && typeof a.fx === 'string' && FX_KEYS.has(a.fx)) {
    return {
      kind: 'enter',
      fx: a.fx as AnimFx,
      trigger: pick(a.trigger, ['view', 'load', 'hover'] as const, 'view'),
      dur: clampInt(a.dur, 200, ANIM_TIME_MAX, 700),
      delay: clampInt(a.delay, 0, ANIM_TIME_MAX, 0),
      ease: pick(a.ease, ['out', 'inout', 'linear', 'bounce'] as const, 'out'),
      dist: pick(a.dist, ['short', 'mid', 'long'] as const, 'mid'),
      repeat: a.repeat === 'every' ? 'every' : 'once',
    }
  }
  if (a.kind === 'scroll' && typeof a.sfx === 'string' && SFX_KEYS.has(a.sfx)) {
    return {
      kind: 'scroll',
      sfx: a.sfx as AnimSfx,
      amt: clampInt(a.amt, 10, 100, 40),
      sdir: pick(a.sdir, ['up', 'down', 'left', 'right'] as const, 'up'),
      smooth: a.smooth !== false,
    }
  }
  return null
}

export const animOf = (style: SectionStyle, path: string): ElementAnim | null =>
  readAnim(style.anim?.[path])

/** 하나 바꾸기 · 없애기(null) — 다 없어지면 anim 칸째 뺀다 */
export function setAnim(style: SectionStyle, path: string, anim: ElementAnim | null): SectionStyle {
  const next: Record<string, Record<string, unknown>> = { ...(style.anim ?? {}) }
  if (anim) next[path] = { ...anim }
  else delete next[path]
  const out: SectionStyle = { ...style }
  if (Object.keys(next).length) out.anim = next
  else delete out.anim
  return out
}

export const fxName = (a: ElementAnim): string =>
  a.kind === 'enter'
    ? (ANIM_FX.find((f) => f.key === a.fx)?.name ?? a.fx)
    : (ANIM_SFX.find((f) => f.key === a.sfx)?.name ?? a.sfx)

/** 단추 옆 글 — "아래에서 위로 · 0.7초" · "↕ 천천히 따라오기 · 세기 40%" */
export const animSummary = (a: ElementAnim | null): string =>
  !a
    ? '없음'
    : a.kind === 'scroll'
      ? `↕ ${fxName(a)} · 세기 ${a.amt}%`
      : `${fxName(a)} · ${(a.dur / 1000).toFixed(1)}초`
