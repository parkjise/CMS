import type { SectionStyle } from '@/lib/styleSchema'

/**
 * 마우스 올렸을 때 모양 (T-410, 스튜디오 기획 16.3) — `sections.style.hover`
 * 칸 경로마다 떠오르기 · 커지기 · 그림자 · 진하게. 값 · 범위는 서버 `ElementHover` · 홈페이지 `lib/fieldHover.ts` 와 같다.
 */

export interface ElementHover {
  lift: number
  scale: number
  shadow: boolean
  darken: number
}

export const HOVER_LIMITS = { lift: [0, 40], scale: [100, 120], darken: [0, 40] } as const
/** [＋] 를 누르면 (목업과 같다) */
export const DEFAULT_HOVER: ElementHover = { lift: 6, scale: 102, shadow: true, darken: 8 }

const clampInt = (v: unknown, [min, max]: readonly [number, number], fallback: number): number =>
  typeof v === 'number' && Number.isFinite(v)
    ? Math.min(max, Math.max(min, Math.round(v)))
    : fallback

export function hoverOf(style: SectionStyle, field: string): ElementHover | null {
  const raw = style.hover?.[field]
  if (!raw || typeof raw !== 'object') return null
  return {
    lift: clampInt(raw.lift, HOVER_LIMITS.lift, 0),
    scale: clampInt(raw.scale, HOVER_LIMITS.scale, 100),
    shadow: raw.shadow === true,
    darken: clampInt(raw.darken, HOVER_LIMITS.darken, 0),
  }
}

/** 하나 바꾸기 · 빼기(null) — 다 빠지면 hover 칸째 뺀다 */
export function setHover(
  style: SectionStyle,
  field: string,
  hover: ElementHover | null
): SectionStyle {
  const next: Record<string, ElementHover> = { ...(style.hover ?? {}) }
  if (hover) next[field] = { ...hover }
  else delete next[field]
  const out: SectionStyle = { ...style }
  if (Object.keys(next).length) out.hover = next
  else delete out.hover
  return out
}
