/**
 * 저장한 스타일 (T-414b, 스튜디오 기획 16.7-13) — 사이트 전체 색 4개 · 글자 스타일 4개.
 *
 * - 처음 만들기: 판이 잰 지금 글자 · 색 모양(`looks` 메시지)에서 뽑는다.
 * - 연결: 섹션 디자인 `text.{칸}.pc` 의 `preset`(글자 스타일) · 색 `"@c1"`~`"@c4"`.
 * - 연결한 글을 따로 고치면 지금 모양을 그 글에 먼저 옮겨 적고 연결을 푼다 (2027-01-02 사용자 결정).
 */
import {
  SAVED_COLOR_IDS,
  SAVED_TEXT_IDS,
  type SavedColor,
  type SavedColorId,
  type SavedStyles,
  type SavedText,
  type SavedTextFont,
  type SavedTextId,
  isSavedColorLink,
} from '@cms/types'
import type { SectionStyle } from '@/lib/styleSchema'
import {
  MOBILE_TEXT_RATIO,
  TEXT_SIZE_MAX,
  TEXT_SIZE_MIN,
  type TextStyleEntry,
} from '@/lib/textStyle'

export { SAVED_COLOR_IDS, SAVED_TEXT_IDS, isSavedColorLink }
export type { SavedColor, SavedColorId, SavedStyles, SavedText, SavedTextId }

export const SAVED_TEXT_NAMES: Record<SavedTextId, string> = {
  title: '큰 제목',
  heading: '중간 제목',
  body: '본문',
  small: '작은 글',
}
export const SAVED_COLOR_NAMES: Record<SavedColorId, string> = {
  c1: '주 색',
  c2: '제목 색',
  c3: '본문 색',
  c4: '바탕 색',
}
export const SAVED_NAME_MAX = 20

/** 미리 보기 글꼴 — 홈페이지 lib/widgetStyle TEXT_FONTS 와 같은 글꼴 */
export const PREVIEW_FONTS: Record<SavedTextFont, string> = {
  sans: "'Pretendard Variable', Pretendard, 'Noto Sans KR', system-ui, sans-serif",
  serif: "'Noto Serif KR', 'Nanum Myeongjo', AppleMyungjo, serif",
  'serif-en': "Georgia, 'Times New Roman', serif",
  mono: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
}

/** 서버 schemas/saved_styles.py 와 같은 범위 */
export const SAVED_LIMITS = {
  size: [10, 120],
  weight: [100, 900],
  lineHeight: [8, 240],
  letterSpacing: [-10, 40],
} as const

// ── 판이 잰 모양 ───────────────────────────────────────────────────────

export interface LookSample {
  kind: 'text' | 'button'
  tag: string
  size: number
  weight: number
  lh: number
  ls: number
  color: string | null
  bg: string | null
  font: string
  len: number
}

export interface BoardLooks {
  width: number
  palette: string[]
  page: string | null
  texts: LookSample[]
}

const HEX = /^#[0-9a-f]{6}$/
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)
const hexOr = (v: unknown): string | null =>
  typeof v === 'string' && HEX.test(v.toLowerCase()) ? v.toLowerCase() : null

/** 판 메시지 값 → 모양. 받은 값은 믿지 않고 숫자 · 글자만 */
export function parseBoardLooks(value: string | null | undefined): BoardLooks | null {
  if (!value) return null
  let raw: unknown
  try {
    raw = JSON.parse(value)
  } catch {
    return null
  }
  if (!raw || typeof raw !== 'object') return null
  const d = raw as Record<string, unknown>
  const width = num(d.width)
  if (width === null) return null
  const texts: LookSample[] = []
  for (const t of Array.isArray(d.texts) ? d.texts.slice(0, 200) : []) {
    if (!t || typeof t !== 'object') continue
    const s = t as Record<string, unknown>
    const size = num(s.size)
    if (size === null || size <= 0) continue
    texts.push({
      kind: s.kind === 'button' ? 'button' : 'text',
      tag: typeof s.tag === 'string' ? s.tag.slice(0, 12) : '',
      size,
      weight: num(s.weight) ?? 400,
      lh: num(s.lh) ?? 0,
      ls: num(s.ls) ?? 0,
      color: hexOr(s.color),
      bg: hexOr(s.bg),
      font: typeof s.font === 'string' ? s.font.slice(0, 120) : '',
      len: num(s.len) ?? 0,
    })
  }
  const palette = (Array.isArray(d.palette) ? d.palette : [])
    .map(hexOr)
    .filter((c): c is string => c !== null)
  return { width, palette: palette.slice(0, 8), page: hexOr(d.page), texts }
}

// ── 처음 만들기 ────────────────────────────────────────────────────────

const clamp = (v: number, [min, max]: readonly [number, number]) => Math.min(max, Math.max(min, v))
const round1 = (v: number) => Math.round(v * 10) / 10

/** 글꼴 이름 → 고를 수 있는 글꼴 4개 중 가까운 것 */
export function fontOf(family: string): SavedTextFont {
  const f = family.toLowerCase()
  if (/mono|consolas|menlo|courier/.test(f)) return 'mono'
  const first = f.split(',')[0] ?? ''
  if (/serif|myeongjo|myungjo|batang|명조/.test(first) && !/sans/.test(first)) {
    return /kr|myeongjo|myungjo|batang|명조/.test(first) ? 'serif' : 'serif-en'
  }
  if (/georgia|times|garamond|playfair|didot/.test(first)) return 'serif-en'
  return 'sans'
}

/** 가장 많이 쓴 크기 — 글자 수만큼 무게를 준다 */
function commonSize(samples: LookSample[]): LookSample | null {
  const weight = new Map<number, { w: number; sample: LookSample }>()
  for (const s of samples) {
    const key = Math.round(s.size)
    const cur = weight.get(key)
    const w = Math.min(s.len, 400)
    if (cur) cur.w += w
    else weight.set(key, { w, sample: s })
  }
  let best: { w: number; sample: LookSample } | null = null
  for (const v of weight.values()) if (!best || v.w > best.w) best = v
  return best?.sample ?? null
}

const FALLBACK: Record<SavedTextId, { size: number; weight: number; ratio: number }> = {
  title: { size: 48, weight: 700, ratio: 0.62 },
  heading: { size: 32, weight: 700, ratio: 0.7 },
  body: { size: 16, weight: 400, ratio: 0.94 },
  small: { size: 13, weight: 400, ratio: 0.94 },
}

/** 판이 휴대폰 폭이면 잰 크기는 휴대폰 크기 */
const MOBILE_WIDTH = 767

function textFrom(
  id: SavedTextId,
  sample: LookSample | null,
  mobileBoard: boolean,
  colors: SavedColor[],
  fallbackFont: SavedTextFont
): SavedText {
  const fb = FALLBACK[id]
  const measured = sample ? clamp(Math.round(sample.size), SAVED_LIMITS.size) : null
  const size =
    measured === null
      ? fb.size
      : mobileBoard
        ? clamp(Math.round(measured / fb.ratio), SAVED_LIMITS.size)
        : measured
  const mobileSize =
    measured !== null && mobileBoard
      ? measured
      : clamp(Math.round(size * fb.ratio), SAVED_LIMITS.size)
  const weight = sample
    ? clamp(Math.round(sample.weight / 100) * 100, SAVED_LIMITS.weight)
    : fb.weight
  const rawLh =
    sample && sample.lh > 0
      ? sample.lh * (mobileBoard ? size / Math.max(1, mobileSize) : 1)
      : size * (id === 'body' || id === 'small' ? 1.6 : 1.3)
  const hex = sample?.color ?? null
  const link = hex ? colors.find((c) => c.value === hex) : undefined
  return {
    id,
    name: SAVED_TEXT_NAMES[id],
    font: sample ? fontOf(sample.font) : fallbackFont,
    size,
    mobileSize: Math.min(size, mobileSize),
    weight,
    lineHeight: clamp(Math.round(rawLh), SAVED_LIMITS.lineHeight),
    letterSpacing: clamp(round1(sample?.ls ?? 0), SAVED_LIMITS.letterSpacing),
    color: link
      ? `@${link.id}`
      : (hex ?? (id === 'body' || id === 'small' ? '#333333' : '#111111')),
  }
}

/**
 * 지금 디자인에서 색 4개 · 글자 스타일 4개 — 판이 잰 모양이 없으면 무난한 기본값.
 * 큰 제목 = 가장 큰 글, 본문 = 긴 글에 가장 많이 쓴 크기, 중간 제목 = 그 사이에 가장 많이 쓴 크기,
 * 작은 글 = 본문보다 작은 글에 가장 많이 쓴 크기. 주 색 = 템플릿 첫 색 또는 버튼 색.
 */
export function extractSavedStyles(
  looks: BoardLooks | null | undefined,
  palette: string[] = []
): SavedStyles {
  const texts = (looks?.texts ?? []).filter((t) => t.kind === 'text' && t.size >= 10)
  const mobileBoard = (looks?.width ?? 1440) <= MOBILE_WIDTH
  const title = texts.reduce<LookSample | null>((a, t) => (!a || t.size > a.size ? t : a), null)
  const longs = texts.filter((t) => t.len >= 20 && t.size <= (mobileBoard ? 18 : 20))
  const body = commonSize(longs.length ? longs : texts.filter((t) => t.size <= 20))
  const bodySize = body?.size ?? 16
  const titleSize = title?.size ?? 48
  const middle = texts.filter((t) => t.size > bodySize * 1.2 && t.size < titleSize * 0.92)
  const heading = commonSize(middle)
  const smallOnes = texts.filter((t) => t.size < bodySize - 0.5)
  const small = commonSize(smallOnes)

  const buttonBg = (looks?.texts ?? []).find((t) => t.kind === 'button' && t.bg)?.bg ?? null
  const tones = [...(looks?.palette ?? []), ...palette].filter((c) => HEX.test(c))
  const main = tones[0] ?? buttonBg ?? '#2563eb'
  // 바탕 = 페이지 바탕. 제목 · 본문 색은 바탕과 달라야 보인다 — 같으면(어두운 사진 위 흰 글 등) 템플릿 색 · 기본 색
  const page = hexOr(looks?.page) ?? '#ffffff'
  const firstOther = (list: (string | null | undefined)[], not: string[]) =>
    list.find((v): v is string => typeof v === 'string' && HEX.test(v) && !not.includes(v))
  const dark = ['#111111', '#333333', '#ffffff']
  const titleColor = firstOther([title?.color, ...tones.slice(1), ...dark], [page])
  const bodyColor = firstOther([body?.color, ...tones.slice(1), '#333333', ...dark], [page])
  const colors: SavedColor[] = [
    { id: 'c1', name: SAVED_COLOR_NAMES.c1, value: main },
    { id: 'c2', name: SAVED_COLOR_NAMES.c2, value: titleColor ?? '#111111' },
    { id: 'c3', name: SAVED_COLOR_NAMES.c3, value: bodyColor ?? '#333333' },
    { id: 'c4', name: SAVED_COLOR_NAMES.c4, value: page },
  ]
  const baseFont = body ? fontOf(body.font) : 'sans'
  return {
    colors,
    texts: [
      textFrom('title', title, mobileBoard, colors, baseFont),
      textFrom('heading', heading, mobileBoard, colors, baseFont),
      textFrom('body', body, mobileBoard, colors, baseFont),
      textFrom('small', small, mobileBoard, colors, baseFont),
    ],
  }
}

// ── 고치기 ─────────────────────────────────────────────────────────────

export const colorOf = (
  styles: SavedStyles | null | undefined,
  id: SavedColorId
): SavedColor | undefined => styles?.colors.find((c) => c.id === id)
export const textOf = (
  styles: SavedStyles | null | undefined,
  id: SavedTextId
): SavedText | undefined => styles?.texts.find((t) => t.id === id)

/** 요소 색 값 → 보일 색. "@c1" 이면 저장한 색, 모르면 undefined */
export function resolveColor(
  value: string | undefined,
  styles: SavedStyles | null | undefined
): string | undefined {
  if (!value) return undefined
  if (isSavedColorLink(value)) return colorOf(styles, value.slice(1) as SavedColorId)?.value
  return value
}

export function setSavedColor(
  styles: SavedStyles,
  id: SavedColorId,
  patch: Partial<Omit<SavedColor, 'id'>>
): SavedStyles {
  return { ...styles, colors: styles.colors.map((c) => (c.id === id ? { ...c, ...patch } : c)) }
}

export function setSavedText(
  styles: SavedStyles,
  id: SavedTextId,
  patch: Partial<Omit<SavedText, 'id'>>
): SavedStyles {
  return {
    ...styles,
    texts: styles.texts.map((t) => {
      if (t.id !== id) return t
      const next = { ...t, ...patch }
      // 휴대폰 크기는 PC 크기보다 크지 않게 — PC 를 줄이면 같이
      if (patch.size !== undefined && next.mobileSize > next.size) next.mobileSize = next.size
      return next
    }),
  }
}

/** 저장할 수 있는 모양인지 — 이름이 비었으면 아직 안 보낸다 */
export const savable = (styles: SavedStyles): boolean =>
  styles.colors.every(
    (c) => c.name.trim().length > 0 && c.name.length <= SAVED_NAME_MAX && HEX.test(c.value)
  ) && styles.texts.every((t) => t.name.trim().length > 0 && t.name.length <= SAVED_NAME_MAX)

// ── 요소 연결 ──────────────────────────────────────────────────────────

const entryOf = (style: SectionStyle | undefined, field: string): TextStyleEntry =>
  (style?.text?.[field] as TextStyleEntry | undefined) ?? {}

function withEntry(
  style: SectionStyle | undefined,
  field: string,
  entry: TextStyleEntry
): SectionStyle {
  const next: SectionStyle = { ...style }
  const text = { ...(next.text ?? {}) }
  const clean: TextStyleEntry = {}
  if (entry.pc && Object.keys(entry.pc).length) clean.pc = entry.pc
  if (entry.mobile && Object.keys(entry.mobile).length) clean.mobile = entry.mobile
  if (Object.keys(clean).length) text[field] = clean
  else delete text[field]
  if (Object.keys(text).length) next.text = text
  else delete next.text
  return next
}

// 글자 스타일이 정하는 칸 — 연결하면 이 글 값은 지워 스타일을 따른다
const PRESET_KEYS = ['font', 'weight', 'bold', 'lineHeight', 'letterSpacing', 'color'] as const

export const presetOf = (
  style: SectionStyle | undefined,
  field: string
): SavedTextId | undefined => {
  const p = entryOf(style, field).pc?.preset
  return typeof p === 'string' && (SAVED_TEXT_IDS as readonly string[]).includes(p)
    ? (p as SavedTextId)
    : undefined
}

/** 글자 스타일에 연결 — 그 글에 따로 준 글꼴 · 크기 · 굵기 · 줄 높이 · 글자 사이 · 색은 지운다. id 가 없으면 연결만 푼다 */
export function linkPreset(
  style: SectionStyle | undefined,
  field: string,
  id: SavedTextId | undefined
): SectionStyle {
  const entry = entryOf(style, field)
  const pc = { ...(entry.pc ?? {}) }
  const mobile = { ...(entry.mobile ?? {}) }
  if (id) {
    for (const k of PRESET_KEYS) delete pc[k]
    delete pc.size
    delete mobile.size
    pc.preset = id
  } else delete pc.preset
  return withEntry(style, field, { pc, mobile })
}

/**
 * 연결을 풀며 지금 모양을 그 글에 옮겨 적는다 — 보이는 모양은 그대로.
 * 그 글에 이미 따로 준 값은 그대로 둔다 (원래 스타일보다 앞서 보이던 값).
 */
export function detachPreset(
  style: SectionStyle | undefined,
  field: string,
  styles: SavedStyles | null | undefined
): SectionStyle {
  const id = presetOf(style, field)
  if (!id) return style ?? {}
  const t = textOf(styles, id)
  const entry = entryOf(style, field)
  const pc = { ...(entry.pc ?? {}) }
  const mobile = { ...(entry.mobile ?? {}) }
  delete pc.preset
  if (t) {
    const hasWeight = pc.weight !== undefined || pc.bold !== undefined
    pc.font ??= t.font
    pc.size ??= t.size
    if (!hasWeight) pc.weight = t.weight
    pc.lineHeight ??= t.lineHeight
    pc.letterSpacing ??= t.letterSpacing
    pc.color ??= t.color
    if (mobile.size === undefined && pc.size === t.size) mobile.size = t.mobileSize
  }
  return withEntry(style, field, { pc, mobile })
}

/** 밝은 색인지 — 흰 칸 위 미리 보기를 어두운 바탕에 (글자가 안 보이지 않게) */
export function isLight(hex: string | undefined): boolean {
  if (!hex || !HEX.test(hex.toLowerCase())) return false
  const n = (i: number) => parseInt(hex.slice(i, i + 2), 16) / 255
  return 0.2126 * n(1) + 0.7152 * n(3) + 0.0722 * n(5) > 0.8
}

/** 휴대폰 크기 기본값 — 스타일이 없을 때 (textStyle.mobileSizeOf 와 같은 비율) */
export const autoMobileSize = (size: number): number =>
  Math.max(TEXT_SIZE_MIN, Math.min(TEXT_SIZE_MAX, Math.round(size * MOBILE_TEXT_RATIO)))

/** 쓰는 곳 수 글자 */
export const usageText = (n: number | undefined): string => (n ? `${n}곳` : '안 씀')

// ── 되돌리기 ───────────────────────────────────────────────────────────

const MAX_HISTORY = 50
/** 같은 칸을 이만큼 안에 잇달아 고치면 한 번으로 (글자 치기 · 색 끌기) */
const MERGE_MS = 1200

/** ⌘Z · ⇧⌘Z 기록 — 같은 칸을 잇달아 고치면 한 번으로 */
export class EditHistory<T> {
  private past: T[] = []
  private future: T[] = []
  private lastKey: string | null = null
  private lastAt = 0

  /** 새 단계면 true, 바로 앞 고침과 묶였으면 false */
  push(before: T, key: string, now = Date.now()): boolean {
    const merge = key === this.lastKey && now - this.lastAt < MERGE_MS && this.past.length > 0
    this.lastKey = key
    this.lastAt = now
    this.future = []
    if (merge) return false
    this.past.push(before)
    if (this.past.length > MAX_HISTORY) this.past.shift()
    return true
  }

  undo(current: T): T | null {
    const prev = this.past.pop()
    if (prev === undefined) return null
    this.future.push(current)
    this.lastKey = null
    return prev
  }

  redo(current: T): T | null {
    const next = this.future.pop()
    if (next === undefined) return null
    this.past.push(current)
    this.lastKey = null
    return next
  }
}
