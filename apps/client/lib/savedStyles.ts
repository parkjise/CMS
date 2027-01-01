/**
 * 저장한 스타일 (T-414, 스튜디오 기획 16.3) — 사이트 전체 색 4개 · 글자 스타일 4개를 CSS 값으로.
 *
 * 템플릿 바깥 `[data-template]` 에 `--cms-c1` · `--cms-t-heading-size` … 를 한 번만 두고,
 * 연결한 글 · 버튼(섹션 디자인 `text.{칸}.pc` 의 "@c1" · `preset`)은 그 값을 따른다
 * (`lib/widgetStyle.ts` textCss). 그래서 스타일 하나를 고치면 모든 페이지가 같이 바뀐다.
 * 아직 안 만들었으면 값이 없어 연결한 칸은 템플릿 모양으로 보인다.
 *
 * 서버가 모양을 검사하지만 그대로 CSS 에 들어가므로 여기서도 모양이 맞는 값만 쓴다.
 */
import {
  SAVED_COLOR_IDS,
  SAVED_TEXT_IDS,
  type SavedColorId,
  type SavedStyles,
  type SavedText,
  type SavedTextId,
  isSavedColorLink,
} from '@cms/types'
import { TEXT_FONTS } from '@/lib/widgetStyle'

type TextPart = 'font' | 'size' | 'msize' | 'weight' | 'lh' | 'ls' | 'color'

export const savedColorVar = (id: SavedColorId): string => `--cms-${id}`
export const savedVar = (id: SavedTextId, part: TextPart): string => `--cms-t-${id}-${part}`

const HEX = /^#[0-9a-fA-F]{6}$/
const num = (v: unknown, min: number, max: number): number | null =>
  typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max ? v : null

/** 글자 스타일 색 — #rrggbb 또는 저장한 색 */
const textColor = (v: unknown): string | null =>
  isSavedColorLink(v)
    ? `var(${savedColorVar(v.slice(1) as SavedColorId)})`
    : typeof v === 'string' && HEX.test(v)
      ? v
      : null

function textVars(t: SavedText): string[] {
  const out: string[] = []
  const font = TEXT_FONTS[t.font as keyof typeof TEXT_FONTS]
  if (font) out.push(`${savedVar(t.id, 'font')}:${font}`)
  const size = num(t.size, 10, 120)
  if (size !== null) out.push(`${savedVar(t.id, 'size')}:${size}px`)
  const msize = num(t.mobileSize, 10, 120)
  if (msize !== null) out.push(`${savedVar(t.id, 'msize')}:${msize}px`)
  const weight = num(t.weight, 100, 900)
  if (weight !== null && weight % 100 === 0) out.push(`${savedVar(t.id, 'weight')}:${weight}`)
  const lh = num(t.lineHeight, 8, 240)
  if (lh !== null) out.push(`${savedVar(t.id, 'lh')}:${lh}px`)
  const ls = num(t.letterSpacing, -10, 40)
  if (ls !== null) out.push(`${savedVar(t.id, 'ls')}:${ls}px`)
  const color = textColor(t.color)
  if (color) out.push(`${savedVar(t.id, 'color')}:${color}`)
  return out
}

/** 사이트 전체 CSS 값 — 없거나 모양이 틀리면 빈 글 */
export function savedStylesCss(styles: SavedStyles | null | undefined): string {
  if (!styles || typeof styles !== 'object') return ''
  const vars: string[] = []
  for (const c of Array.isArray(styles.colors) ? styles.colors : []) {
    if (c && SAVED_COLOR_IDS.includes(c.id) && typeof c.value === 'string' && HEX.test(c.value)) {
      vars.push(`${savedColorVar(c.id)}:${c.value}`)
    }
  }
  for (const t of Array.isArray(styles.texts) ? styles.texts : []) {
    if (t && SAVED_TEXT_IDS.includes(t.id)) vars.push(...textVars(t))
  }
  return vars.length ? `[data-template]{${vars.join(';')}}` : ''
}

/** 연결한 칸 자체 규칙 (크기 · 굵기 · 줄 높이 · 글자 사이) — 템플릿 글자 규칙보다 앞서게 */
export const presetRules = (id: SavedTextId): string[] => [
  `font-size:var(${savedVar(id, 'size')}) !important`,
  `font-weight:var(${savedVar(id, 'weight')}) !important`,
  `line-height:var(${savedVar(id, 'lh')}) !important`,
  `letter-spacing:var(${savedVar(id, 'ls')}) !important`,
]

/** 안의 글자(강조 · 줄 나눔)까지 — 글꼴 · 색 */
export const presetInherited = (id: SavedTextId): string[] => [
  `font-family:var(${savedVar(id, 'font')}) !important`,
  `color:var(${savedVar(id, 'color')}) !important`,
  `-webkit-text-fill-color:var(${savedVar(id, 'color')}) !important`,
]
