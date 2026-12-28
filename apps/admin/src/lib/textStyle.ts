import type { DraftSection } from '@/hooks/usePageDraft'
import { isImageKey } from '@/components/content/forms/listValue'
import { readField } from '@/lib/fieldPath'
import type { SectionStyle } from '@/lib/styleSchema'

/**
 * 글자 스타일 (T-378b, 스튜디오 기획 4장 텍스트) — 서버 `schemas/section_style.py` ·
 * 홈페이지 `lib/widgetStyle.ts` 와 같은 모양.
 * `style.text[칸 경로] = { pc: { font, size, color, bold, italic }, mobile: { size } }`
 * 글꼴 · 색 · 굵게 · 기울임은 모든 화면, 크기만 PC · 휴대폰 따로 (태블릿은 PC 크기).
 */
export type TextFont = 'sans' | 'serif' | 'serif-en' | 'mono'
export interface TextPcStyle {
  font?: TextFont
  size?: number
  color?: string
  bold?: boolean
  italic?: boolean
}
export interface TextStyleEntry {
  pc?: TextPcStyle
  mobile?: { size?: number }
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
  key: P extends 'pc' ? keyof TextPcStyle : 'size',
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
