/**
 * 마우스 올렸을 때 모양 (T-410, 스튜디오 기획 16.3) — `sections.style.hover`
 *
 * `hover` = {칸 경로: {lift 0~40px, scale 100~120%, shadow, darken 0~40%}} — 서버 `ElementHover` 와 같다.
 * 마우스가 있는 기기에서만 0.25초에 걸쳐 바뀐다 (움직임 줄이기면 바로). 스튜디오 판에서는 올려도 바뀌지 않고,
 * [올렸을 때 보기]를 누른 요소만 `cms-hover-on` 으로 바뀐 모습을 보인다.
 * 칸에는 표시(`--cms-hover`)를 달아 판이 "↖ 올리면 바뀜" 을 붙인다.
 * 템플릿 나타나기 효과(다이나 gsap 등)가 요소에 남긴 위치보다 앞서도록 !important,
 * 스크롤 효과가 있는 칸은 그 움직임이 먼저라 떠오르기 · 커지기를 뺀다.
 */
import { readAnims } from '@/lib/fieldAnim'

export interface ElementHover {
  lift: number
  scale: number
  shadow: boolean
  darken: number
}

const FIELD_PATH = /^[a-z][a-z0-9_]{0,59}(?:\.\d{1,3}(?:\.[a-z][a-z0-9_]{0,59})?)?$/
const SECTION_ID = /^[0-9a-fA-F-]{8,64}$/
const HOVER_MAX = 60
export const HOVER_SHADOW = '0 14px 30px rgba(15,23,42,0.28)'
/** 스튜디오 캔버스 표시 — DesignBridge 가 html 에 단다 */
export const CANVAS_ATTR = 'data-design-canvas'
export const HOVER_ON = 'cms-hover-on'

const intIn = (v: unknown, min: number, max: number, fallback: number): number =>
  typeof v === 'number' && Number.isFinite(v)
    ? Math.min(max, Math.max(min, Math.round(v)))
    : fallback

export function readHover(raw: unknown): ElementHover | null {
  if (!raw || typeof raw !== 'object') return null
  const h = raw as Record<string, unknown>
  const out = {
    lift: intIn(h.lift, 0, 40, 0),
    scale: intIn(h.scale, 100, 120, 100),
    shadow: h.shadow === true,
    darken: intIn(h.darken, 0, 40, 0),
  }
  return out.lift || out.scale !== 100 || out.shadow || out.darken ? out : null
}

export function readHovers(raw: unknown): Record<string, ElementHover> {
  if (!raw || typeof raw !== 'object') return {}
  const out: Record<string, ElementHover> = {}
  for (const [path, value] of Object.entries(raw as Record<string, unknown>).slice(
    0,
    HOVER_MAX + 1
  )) {
    if (!FIELD_PATH.test(path)) continue
    const h = readHover(value)
    if (h) out[path] = h
  }
  return out
}

/** 바뀐 모습 — transform · box-shadow · filter (!important). move=false 면 transform 은 뺀다 */
export function hoverDecl(h: ElementHover, move = true): string {
  const parts: string[] = []
  const tf = [
    h.lift ? `translateY(-${h.lift}px)` : '',
    h.scale !== 100 ? `scale(${h.scale / 100})` : '',
  ]
    .filter(Boolean)
    .join(' ')
  if (tf && move) parts.push(`transform:${tf} !important`)
  if (h.shadow) parts.push(`box-shadow:${HOVER_SHADOW} !important`)
  if (h.darken) parts.push(`filter:brightness(${(1 - h.darken / 100).toFixed(2)}) !important`)
  return parts.join(';')
}

/** 블록 하나의 마우스 올렸을 때 스타일시트 */
export function hoverCss(sectionId: string, hover: unknown, anim?: unknown): string {
  if (!SECTION_ID.test(sectionId)) return ''
  const anims = readAnims(anim)
  const parts: string[] = []
  for (const [path, h] of Object.entries(readHovers(hover))) {
    const sel = `[data-section-id="${sectionId}"][data-field="${path}"]`
    const a = anims[path]
    const decl = hoverDecl(h, !(a?.kind === 'scroll' && a.sfx !== 'fadein'))
    if (!decl) continue
    parts.push(`${sel}{--cms-hover:"1"}`)
    // 판(캔버스)은 올려도 그대로 — [올렸을 때 보기]만
    parts.push(
      `@media (hover:hover){html:not([${CANVAS_ATTR}]) ${sel}{transition:transform .25s ease,box-shadow .25s ease,filter .25s ease}` +
        `html:not([${CANVAS_ATTR}]) ${sel}:hover{${decl}}}`
    )
    parts.push(`@media (prefers-reduced-motion:reduce){${sel}{transition:none !important}}`)
    parts.push(`html[${CANVAS_ATTR}] ${sel}.${HOVER_ON}{${decl}}`)
  }
  return parts.join('')
}
