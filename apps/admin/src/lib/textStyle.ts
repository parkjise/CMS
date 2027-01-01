import type { DraftSection } from '@/hooks/usePageDraft'
import { isImageKey } from '@/components/content/forms/listValue'
import { readField } from '@/lib/fieldPath'
import type { SavedTextId } from '@cms/types'
import type { SectionStyle } from '@/lib/styleSchema'

/**
 * 글자 스타일 (T-378b, 스튜디오 기획 4장 텍스트) — 서버 `schemas/section_style.py` ·
 * 홈페이지 `lib/widgetStyle.ts` 와 같은 모양.
 * `style.text[칸 경로] = { pc: { font, size, color, bold, italic }, mobile: { size } }`
 * 글꼴 · 색 · 굵게 · 기울임은 모든 화면, 크기만 PC · 휴대폰 따로 (태블릿은 PC 크기).
 */
export type TextFont = 'sans' | 'serif' | 'serif-en' | 'mono'
/** 바깥 · 안쪽 여백 네 방향 (T-406) — 위 · 오른쪽 · 아래 · 왼쪽 px */
export interface BoxSides {
  t?: number
  r?: number
  b?: number
  l?: number
}
/** 기기마다 다른 요소 값 (T-406) — 휴대폰을 안 정하면 PC 값 (크기만 줄여 쓴다) */
export interface ElementBox {
  size?: number
  margin?: BoxSides
  padding?: BoxSides
  w?: number
  h?: number
}
/** 요소 디자인 (T-406, 스튜디오 기획 16.3) — 그 밖의 값은 모든 화면 */
export interface TextPcStyle extends ElementBox {
  font?: TextFont
  color?: string
  bold?: boolean
  italic?: boolean
  weight?: number
  lineHeight?: number
  letterSpacing?: number
  align?: 'left' | 'center' | 'right'
  opacity?: number
  bg?: string
  radius?: number
  border?: boolean
  fit?: 'cover' | 'contain'
  ratioLock?: boolean
  /** 저장한 글자 스타일 연결 (T-414) — lib/savedStyles.ts */
  preset?: SavedTextId
}
export interface TextStyleEntry {
  pc?: TextPcStyle
  mobile?: ElementBox
}

export const TEXT_FONT_OPTIONS: { value: TextFont | ''; label: string }[] = [
  { value: '', label: '디자인 기본' },
  { value: 'sans', label: '고딕' },
  { value: 'serif', label: '명조' },
  { value: 'serif-en', label: '세리프(영문)' },
  { value: 'mono', label: '고정폭' },
]

export const TEXT_SIZE_MIN = 10
export const TEXT_SIZE_MAX = 120
/** 휴대폰을 따로 안 정하면 PC 크기의 이만큼 — 홈페이지 MOBILE_TEXT_RATIO 와 같다 */
export const MOBILE_TEXT_RATIO = 0.8

// 서버와 같은 칸 경로 규칙 — 넘으면 저장하지 않는다
const FIELD_PATH = /^[a-z][a-z0-9_]{0,59}(?:\.\d{1,3}(?:\.[a-z][a-z0-9_]{0,59})?)?$/
// 글자가 아닌 칸 — 주소 · 배치 이름 · 아이콘 이름
const NOT_TEXT = /(_url|_link|_href|^layout|^variant|_icon|^icon)$/

/** 캔버스에서 고른 칸이 글자 스타일을 줄 수 있는 글자인지 — 사진 · 주소 · 목록 묶음은 아니다 */
export function isTextField(
  section: DraftSection | undefined,
  field: string | null
): field is string {
  if (!section || !field || !FIELD_PATH.test(field)) return false
  const last = field.split('.').at(-1) ?? field
  if (/^\d+$/.test(last) || isImageKey(last) || NOT_TEXT.test(last)) return false
  // 이 블록에 있는 칸만 (목록 안이면 그 목록 칸)
  if (!section.settings.some((x) => x.field_key === field.split('.')[0])) return false
  const value = readField(section.settings, field)
  if (typeof value !== 'string') return false
  const trimmed = value.trim()
  // 목록 칸 자체(JSON 배열)는 글자가 아니다
  return !(trimmed.startsWith('[') && trimmed.endsWith(']'))
}

export const textEntryOf = (style: SectionStyle | undefined, field: string): TextStyleEntry =>
  style?.text?.[field] ?? {}

/** 휴대폰에서 보이는 크기 — 정한 값, 없으면 PC 크기를 줄여서 */
export const mobileSizeOf = (entry: TextStyleEntry): { size: number | null; auto: boolean } => {
  if (typeof entry.mobile?.size === 'number') return { size: entry.mobile.size, auto: false }
  const pc = entry.pc?.size
  return {
    size:
      typeof pc === 'number' ? Math.max(TEXT_SIZE_MIN, Math.round(pc * MOBILE_TEXT_RATIO)) : null,
    auto: true,
  }
}

/**
 * 한 칸 글자 스타일의 한 값을 바꾼 새 디자인 — undefined 면 지운다(디자인 기본).
 * 빈 부분 · 빈 칸 · 빈 text 는 뺀다
 */
export function setTextValue<P extends 'pc' | 'mobile'>(
  style: SectionStyle | undefined,
  field: string,
  part: P,
  key: P extends 'pc' ? keyof TextPcStyle : keyof ElementBox,
  value: unknown
): SectionStyle {
  const next: SectionStyle = { ...style }
  const text = { ...(next.text ?? {}) }
  const entry: TextStyleEntry = { ...(text[field] ?? {}) }
  const values = { ...(entry[part] ?? {}) } as Record<string, unknown>
  if (value === undefined || value === '' || (typeof value === 'number' && Number.isNaN(value)))
    delete values[key]
  else values[key] = value
  if (Object.keys(values).length) (entry as Record<string, unknown>)[part] = values
  else delete entry[part]
  if (Object.keys(entry).length) text[field] = entry
  else delete text[field]
  if (Object.keys(text).length) next.text = text
  else delete next.text
  return next
}

/** 그 칸의 글자 스타일을 모두 지운 새 디자인 (디자인 기본으로) */
export function clearText(style: SectionStyle | undefined, field: string): SectionStyle {
  const next: SectionStyle = { ...style }
  const text = { ...(next.text ?? {}) }
  delete text[field]
  if (Object.keys(text).length) next.text = text
  else delete next.text
  return next
}

/** 굵게 · 기울임 켜고 끄기 — 켜져 있으면 끄고(명시적으로 보통), 아니면 켠다 */
export function toggleTextFlag(
  style: SectionStyle | undefined,
  field: string,
  key: 'bold' | 'italic'
): SectionStyle {
  const on = textEntryOf(style, field).pc?.[key] === true
  return setTextValue(style, field, 'pc', key, !on)
}

// ── 배치 아이콘 (T-378b) ─────────────────────────────────────────────

/** 위아래 여백 단계 — 위 · 아래 같은 값 */
export const SPACING_PRESETS = [
  { key: 'narrow', label: '좁게', px: 40 },
  { key: 'normal', label: '보통', px: 80 },
  { key: 'wide', label: '넓게', px: 120 },
] as const

export const ALIGN_OPTIONS = [
  { value: 'left', label: '왼쪽' },
  { value: 'center', label: '가운데' },
  { value: 'right', label: '오른쪽' },
] as const

/** 지금 여백을 글자로 — 단계와 같으면 그 이름 */
export function spacingText(top: unknown, bottom: unknown): string {
  if (top === undefined && bottom === undefined) return '디자인 기본'
  const px = (v: unknown) => (typeof v === 'number' ? `${v}px` : '기본')
  const value = `위 ${px(top)} · 아래 ${px(bottom)}`
  const preset = SPACING_PRESETS.find((p) => p.px === top && p.px === bottom)
  return preset ? `${preset.label} (${value})` : `직접 정함 (${value})`
}

// ── 요소 디자인 (T-406b, 스튜디오 기획 16.3 · 목업 오른쪽 칸) ────────────────

/** 서버 범위와 같다 (schemas/section_style.py) */
export const ELEMENT_LIMITS = {
  weight: [100, 900],
  lineHeight: [8, 240],
  letterSpacing: [-10, 40],
  opacity: [0, 100],
  radius: [0, 200],
  space: [0, 240],
  w: [16, 1440],
  h: [16, 4000],
} as const

/** 굵기 — 목업 WEI 와 같은 이름 */
export const WEIGHT_OPTIONS = [
  { value: 300, label: '가늘게' },
  { value: 400, label: '보통' },
  { value: 500, label: '중간' },
  { value: 600, label: '조금 굵게' },
  { value: 700, label: '굵게' },
  { value: 800, label: '아주 굵게' },
] as const

export type ElementKind = 'text' | 'image' | 'button'
export type BoxKind = 'margin' | 'padding'
export type Side = keyof BoxSides
export const SIDES: Side[] = ['t', 'r', 'b', 'l']

/** 사진 칸 — 이 블록에 있는 칸의 사진 주소 (목록 안이면 slides.0.image_url) */
export function isImageField(section: DraftSection | undefined, field: string | null): boolean {
  if (!section || !field || !FIELD_PATH.test(field)) return false
  const last = field.split('.').at(-1) ?? field
  if (!isImageKey(last)) return false
  return section.settings.some((x) => x.field_key === field.split('.')[0])
}

// 버튼 글 칸 이름 — 판이 알려 주지 않을 때
const BUTTON_NAME = /(button|btn|cta)/

/** 고른 칸이 어떤 요소인지 — 판이 잰 종류(button)가 있으면 그것, 꾸밀 수 없는 칸이면 null */
export function elementKindOf(
  section: DraftSection | undefined,
  field: string | null,
  boardKind?: string | null
): ElementKind | null {
  if (isImageField(section, field)) return 'image'
  if (!isTextField(section, field)) return null
  const last = field.split('.').at(-1) ?? field
  return boardKind === 'button' || BUTTON_NAME.test(last) ? 'button' : 'text'
}

/** 기기 한 대의 값 — 휴대폰은 따로 정한 값, 없으면 PC 값(흐리게 보여 줄 값) */
export function deviceValue<K extends keyof ElementBox>(
  entry: TextStyleEntry,
  part: 'pc' | 'mobile',
  key: K
): { value: ElementBox[K] | undefined; inherited: boolean } {
  const own = entry[part]?.[key]
  if (own !== undefined || part === 'pc') return { value: own, inherited: false }
  return { value: entry.pc?.[key], inherited: entry.pc?.[key] !== undefined }
}

/** 여백 한 방향(또는 네 방향 같이)을 바꾼 새 디자인 — undefined 면 지운다 */
export function setSide(
  style: SectionStyle | undefined,
  field: string,
  part: 'pc' | 'mobile',
  kind: BoxKind,
  sides: Side[],
  value: number | undefined
): SectionStyle {
  const current = { ...(textEntryOf(style, field)[part]?.[kind] ?? {}) }
  for (const side of sides) {
    if (value === undefined) delete current[side]
    else current[side] = value
  }
  return setTextValue(style, field, part, kind, Object.keys(current).length ? current : undefined)
}

/** 바깥 · 안쪽 여백을 모두 지운 새 디자인 (지금 기기) */
export function clearSpacing(
  style: SectionStyle | undefined,
  field: string,
  part: 'pc' | 'mobile'
) {
  return setTextValue(
    setTextValue(style, field, part, 'margin', undefined),
    field,
    part,
    'padding',
    undefined
  )
}

/** 굵게 — 굵으면(굵기 600 이상 · 굵게) 보통으로, 아니면 굵게. 굵기 칸도 같이 맞춘다 */
export function isBold(entry: TextStyleEntry): boolean {
  const w = entry.pc?.weight
  return typeof w === 'number' ? w >= 600 : entry.pc?.bold === true
}
export function toggleBold(style: SectionStyle | undefined, field: string): SectionStyle {
  const on = isBold(textEntryOf(style, field))
  return setTextValue(
    setTextValue(style, field, 'pc', 'weight', undefined),
    field,
    'pc',
    'bold',
    !on
  )
}

const HEX6 = /^#[0-9a-fA-F]{6}$/
const HEX3 = /^#[0-9a-fA-F]{3}$/
const HEX8 = /^#[0-9a-fA-F]{8}$/

/** #RGB · #RRGGBB · #RRGGBBAA → 색 6자리 + 투명도 % */
export function splitColor(value: string | undefined): { hex: string; alpha: number } | null {
  if (!value) return null
  if (HEX3.test(value))
    return { hex: `#${[...value.slice(1)].map((c) => c + c).join('')}`.toLowerCase(), alpha: 100 }
  if (HEX6.test(value)) return { hex: value.toLowerCase(), alpha: 100 }
  if (HEX8.test(value))
    return {
      hex: value.slice(0, 7).toLowerCase(),
      alpha: Math.round((parseInt(value.slice(7), 16) / 255) * 100),
    }
  return null
}

/** 색 6자리 + 투명도 % → 저장 값 (100% 면 #RRGGBB) */
export function joinColor(hex: string, alpha: number): string {
  const a = Math.max(0, Math.min(100, Math.round(alpha)))
  if (a >= 100) return hex.toLowerCase()
  return `${hex.toLowerCase()}${Math.round((a / 100) * 255)
    .toString(16)
    .padStart(2, '0')}`
}

/** 16진수 글자(앞 # 없어도) → #rrggbb, 틀리면 null */
export function parseHexInput(text: string): string | null {
  const t = text.trim().replace(/^#/, '')
  if (/^[0-9a-fA-F]{6}$/.test(t)) return `#${t.toLowerCase()}`
  if (/^[0-9a-fA-F]{3}$/.test(t)) return `#${[...t].map((c) => c + c).join('')}`.toLowerCase()
  return null
}
