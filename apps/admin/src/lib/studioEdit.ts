import type { DraftSection } from '@/hooks/usePageDraft'
import { type DesignOp, type FieldValue, LOOK_KEY, fieldValueOf } from '@/lib/designOps'
import { fieldLabel } from '@/lib/fieldLabels'
import type { LookGroup } from '@/lib/looks'
import type { CommandResult } from '@/lib/studioCommands'
import {
  DEVICE_LABEL,
  type SectionStyle,
  STYLE_FIELDS,
  type StyleDevice,
  type StyleKey,
  effectiveValue,
} from '@/lib/styleSchema'
import { TEXT_FONT_OPTIONS } from '@/lib/textStyle'

/**
 * 말로 꾸미기 — 고른 블록 하나 (T-392, 스튜디오 기획 14장 · 목업 ①~③).
 * 서버 `POST /ai/studio-edit` 가 검사해 돌려준 명령을 "바뀌는 것 한 줄"씩으로 펼친다.
 * 줄마다 체크를 뺄 수 있고, 남은 줄만 묶음 변경 하나로 넣는다 — ⌘Z 한 번에 모두 되돌린다.
 */
export interface StudioEditResponse {
  summary: string
  results: CommandResult[]
  ok_count: number
  rejected_count: number
  usage: { used: number; limit: number | null; remaining: number | null }
  prompt_version: string
}

export type ChangeRow =
  | { id: string; kind: 'field'; label: string; before: string; after: string; key: string; value: FieldValue }
  | { id: string; kind: 'style'; label: string; before: string; after: string; path: string[]; value: unknown }
  | { id: string; kind: 'look'; label: string; before: string; after: string; look: string | null }

/** 디자인에서 말로 바꾸지 않는 값 — 모양은 따로, 옮긴 거리 · 얹은 자리는 사람이 끌어서 */
const NOT_STYLE = new Set(['look', 'move', 'place'])
const DEVICES = new Set<string>(['pc', 'tablet', 'mobile'])
const TEXT_PROP: Record<string, string> = {
  font: '글꼴',
  size: '글자 크기',
  color: '글자색',
  bold: '굵게',
  italic: '기울임',
}
const SHORT = 40

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)

const short = (text: string): string => {
  const one = text.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
  return one.length > SHORT ? `${one.slice(0, SHORT)}…` : one || '(비어 있음)'
}

/** 끝 값마다 [경로, 값] — 글자 칸 경로에는 점이 있어 배열로 */
function leaves(value: unknown, path: string[] = []): [string[], unknown][] {
  if (!isObject(value)) return path.length ? [[path, value]] : []
  return Object.entries(value).flatMap(([k, v]) =>
    path.length === 0 && NOT_STYLE.has(k) ? [] : leaves(v, [...path, k]),
  )
}

const leafMap = (style: unknown) => new Map(leaves(style).map(([p, v]) => [JSON.stringify(p), v]))

const fieldOf = (key: string) => STYLE_FIELDS.find((f) => f.key === key)

function styleValueText(key: string, value: unknown): string {
  if (value === undefined || value === null) return '기본'
  if (typeof value === 'boolean') return value ? '켬' : '끔'
  const field = fieldOf(key)
  const option = field?.options?.find((o) => o.value === String(value))
  if (option) return option.label
  if (key === 'columns') return `${value}칸`
  if (key === 'limit') return `${value}개`
  return `${value}${field?.unit ?? ''}`
}

function textValueText(prop: string, value: unknown): string {
  if (value === undefined || value === null) return '기본'
  if (typeof value === 'boolean') return value ? '켬' : '끔'
  if (prop === 'font') return TEXT_FONT_OPTIONS.find((o) => o.value === value)?.label ?? String(value)
  if (prop === 'size') return `${value}px`
  return String(value)
}

/** 디자인 한 줄 — 기기 값은 위 기기를 따르는 값까지 보여 준다 (휴대폰 칸 수 3칸 → 1칸) */
function styleRow(path: string[], before: SectionStyle, after: SectionStyle, value: unknown): ChangeRow | null {
  const id = `style:${JSON.stringify(path)}`
  const [head, ...rest] = path
  if (DEVICES.has(head) && rest.length === 1) {
    const device = head as StyleDevice
    const key = rest[0] as StyleKey
    const label = `${DEVICE_LABEL[device]} ${fieldOf(key)?.label ?? key}`
    return {
      id,
      kind: 'style',
      label,
      before: styleValueText(key, effectiveValue(before, device, key).value),
      after: styleValueText(key, effectiveValue(after, device, key).value),
      path,
      value,
    }
  }
  if (head === 'text' && rest.length === 3) {
    const [field, device, prop] = rest
    const where = device === 'mobile' ? '휴대폰 ' : ''
    const pick = (s: SectionStyle) => {
      const entry = (s.text?.[field] ?? {}) as Record<string, Record<string, unknown> | undefined>
      return entry[device]?.[prop]
    }
    return {
      id,
      kind: 'style',
      label: `${where}${fieldLabel(field)} ${TEXT_PROP[prop] ?? prop}`,
      before: textValueText(prop, pick(before)),
      after: textValueText(prop, pick(after)),
      path,
      value,
    }
  }
  return null
}

const lookName = (group: LookGroup | undefined, key: string | null): string => {
  const k = key ?? group?.default ?? null
  return group?.looks.find((l) => l.key === k)?.label ?? k ?? '기본'
}

/** 통과한 명령 → 바뀌는 것 한 줄씩. 같은 칸을 여러 번 바꿨으면 마지막 값 */
export function changeRows(
  results: CommandResult[],
  section: DraftSection,
  looks?: LookGroup,
): ChangeRow[] {
  const mine = results.filter((r) => r.ok && r.section_id === section.id)
  const rows: ChangeRow[] = []

  const fields = new Map<string, FieldValue>()
  for (const r of mine) {
    if (r.op !== 'set_fields') continue
    for (const [k, v] of Object.entries(r.after as Record<string, FieldValue>)) fields.set(k, v)
  }
  for (const [key, value] of fields) {
    const before = fieldValueOf(section.settings, key)
    if (before.value === value.value && before.format === value.format) continue
    rows.push({
      id: `field:${key}`,
      kind: 'field',
      label: fieldLabel(key),
      before: short(before.value),
      after: short(value.value),
      key,
      value,
    })
  }

  const lookResult = [...mine].reverse().find((r) => r.op === 'set_look')
  if (lookResult) {
    const look = (lookResult.after as { look: string | null }).look
    const now = (section.style as SectionStyle).look ?? null
    const same = (look ?? looks?.default ?? null) === (now ?? looks?.default ?? null)
    if (!same) {
      rows.push({ id: 'look', kind: 'look', label: '블록 모양', before: lookName(looks, now), after: lookName(looks, look), look })
    }
  }

  // 서버는 같은 블록의 디자인 명령을 차례로 합쳐 준다 — 마지막 결과와 지금 값을 견준다
  const styleResult = [...mine].reverse().find((r) => r.op === 'set_style')
  if (styleResult) {
    const before = (section.style ?? {}) as SectionStyle
    const after = styleResult.after as SectionStyle
    const was = leafMap(before)
    const now = leafMap(after)
    for (const key of new Set([...was.keys(), ...now.keys()])) {
      const a = was.get(key)
      const b = now.get(key)
      if (JSON.stringify(a) === JSON.stringify(b)) continue
      const row = styleRow(JSON.parse(key) as string[], before, after, b)
      if (row) rows.push(row)
    }
  }
  return rows
}

function setPath(style: Record<string, unknown>, path: string[], value: unknown): Record<string, unknown> {
  const [head, ...rest] = path
  const next = { ...style }
  if (rest.length === 0) {
    if (value === undefined || value === null) delete next[head]
    else next[head] = value
    return next
  }
  const child = setPath(isObject(next[head]) ? (next[head] as Record<string, unknown>) : {}, rest, value)
  if (Object.keys(child).length) next[head] = child
  else delete next[head]
  return next
}

/** 고른 줄만 묶음 변경 하나로 — 모양 먼저(옮긴 거리를 지운다), 디자인 · 글 순서 */
export function buildEditOp(section: DraftSection, rows: ChangeRow[], label: string): DesignOp | null {
  const ops: DesignOp[] = []
  let style = (section.style ?? {}) as SectionStyle

  const look = rows.find((r) => r.kind === 'look')
  if (look && look.kind === 'look') {
    const { move: _move, look: _look, ...rest } = style
    const after: SectionStyle = look.look ? { ...rest, look: look.look } : rest
    ops.push({ kind: 'style', sectionId: section.id, label, key: LOOK_KEY, before: style, after })
    style = after
  }

  const styleRows = rows.filter((r) => r.kind === 'style')
  if (styleRows.length) {
    let after = style as Record<string, unknown>
    for (const r of styleRows) if (r.kind === 'style') after = setPath(after, r.path, r.value)
    ops.push({ kind: 'style', sectionId: section.id, label, key: 'ai', before: style, after: after as SectionStyle })
  }

  const fieldRows = rows.filter((r) => r.kind === 'field')
  if (fieldRows.length) {
    const after: Record<string, FieldValue> = {}
    const before: Record<string, FieldValue> = {}
    for (const r of fieldRows) {
      if (r.kind !== 'field') continue
      after[r.key] = r.value
      before[r.key] = fieldValueOf(section.settings, r.key)
    }
    ops.push({ kind: 'fields', sectionId: section.id, label, before, after })
  }
  return ops.length ? { kind: 'batch', label, ops } : null
}
