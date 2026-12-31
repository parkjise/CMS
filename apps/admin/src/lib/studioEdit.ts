import type { DraftSection } from '@/hooks/usePageDraft'
import { structureOf } from '@/lib/designTree'
import { type DesignOp, type FieldValue, LOOK_KEY, fieldValueOf } from '@/lib/designOps'
import { fieldLabel } from '@/lib/fieldLabels'
import type { LookGroup } from '@/lib/looks'
import { type CommandResult, moveAfter } from '@/lib/studioCommands'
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
 * 말로 꾸미기 (T-392 블록 하나 · T-393a 페이지 전체, 스튜디오 기획 14장 · 목업 ①~③).
 * 서버 `POST /ai/studio-edit` 가 검사해 돌려준 명령을 "바뀌는 것 한 줄"씩으로 펼친다.
 * 줄마다 체크를 뺄 수 있고, 남은 줄만 넣는다 — 블록 안 변경은 묶음 하나(⌘Z 한 번),
 * 블록 넣기 · 헤더 · 푸터는 서버 · 사이트 설정에 바로 넣고 알림 [되돌리기]로 함께 돌린다.
 */
export interface StudioEditResponse {
  scope?: 'block' | 'page' | 'site'
  summary: string
  results: CommandResult[]
  ok_count: number
  rejected_count: number
  usage: { used: number; limit: number | null; remaining: number | null }
  prompt_version: string
  /** 게시판 id → 이름 */
  boards?: Record<string, string>
  /** 사이트 전체 — 페이지 id → 제목 */
  pages?: Record<string, string>
}

export interface InsertPlan {
  section_type: string
  variant: string | null
  label: string
  after_section_id: string | null
  settings: Record<string, string>
}

interface RowBase {
  id: string
  /** 사이트 전체 (T-393b) — 그 블록이 있는 페이지 */
  pageId?: string
  /** 바뀌는 블록 — 넣을 블록 · 헤더 · 푸터는 null */
  sectionId: string | null
  /** 목록에서 묶어 보일 이름 (블록 이름 · 새 블록 · 사이트 전체) */
  group: string
  label: string
  before: string
  after: string
}

export type ChangeRow =
  | (RowBase & { kind: 'field'; key: string; value: FieldValue })
  | (RowBase & { kind: 'style'; path: string[]; value: unknown })
  | (RowBase & { kind: 'look'; look: string | null })
  | (RowBase & { kind: 'visible'; visible: boolean })
  | (RowBase & { kind: 'move'; afterId: string | null })
  | (RowBase & { kind: 'insert'; insert: InsertPlan })
  | (RowBase & { kind: 'chrome'; part: 'header' | 'footer'; look: string | null })

/** 줄을 만들 때 필요한 화면 값 */
export interface RowContext {
  looksOf?: (section: DraftSection) => LookGroup | undefined
  boards?: Record<string, string>
  chrome?: Partial<Record<'header' | 'footer', { group: LookGroup; current: string | null }>>
}

const LATEST_BOARD = 'latest_board'
const POST_COUNT = 'post_count'
const PART_LABEL = { header: '헤더', footer: '푸터' } as const

/** 디자인에서 말로 바꾸지 않는 값 — 모양은 따로, 옮긴 거리 · 얹은 자리 · 자동 간격 묶음 · 링크 · 애니메이션은 사람이 (T-417 · T-408b · T-409) */
const NOT_STYLE = new Set(['look', 'move', 'groups', 'place', 'link', 'anim', 'hover', 'cards', 'card'])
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
function styleRow(
  section: DraftSection,
  path: string[],
  before: SectionStyle,
  after: SectionStyle,
  value: unknown,
): ChangeRow | null {
  const id = `style:${section.id}:${JSON.stringify(path)}`
  const base = { sectionId: section.id, group: section.label }
  const [head, ...rest] = path
  if (DEVICES.has(head) && rest.length === 1) {
    const device = head as StyleDevice
    const key = rest[0] as StyleKey
    const label = `${DEVICE_LABEL[device]} ${fieldOf(key)?.label ?? key}`
    return {
      ...base,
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
      ...base,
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

function fieldText(key: string, value: string, boards: Record<string, string>): string {
  if (key === LATEST_BOARD) return value ? (boards[value] ?? '다른 게시판') : '연결 안 함'
  if (key === POST_COUNT) return value ? `${value}개` : '기본'
  return short(value)
}

const fieldName = (key: string) =>
  key === LATEST_BOARD ? '연결한 게시판' : key === POST_COUNT ? '보일 글 수' : fieldLabel(key)

/** 블록 하나의 줄 — 글(게시판 연결 포함) · 모양 · 디자인 · 숨기기 · 순서 */
function sectionRows(
  results: CommandResult[],
  section: DraftSection,
  sections: DraftSection[],
  ctx: RowContext,
): ChangeRow[] {
  const mine = results.filter((r) => r.ok && r.section_id === section.id)
  if (!mine.length) return []
  const rows: ChangeRow[] = []
  const base = { sectionId: section.id, group: section.label }
  const boards = ctx.boards ?? {}
  const looks = ctx.looksOf?.(section)
  const last = (op: string) => [...mine].reverse().find((r) => r.op === op)

  const fields = new Map<string, FieldValue>()
  for (const r of mine) {
    if (r.op === 'set_fields') {
      for (const [k, v] of Object.entries(r.after as Record<string, FieldValue>)) fields.set(k, v)
    } else if (r.op === 'link_board') {
      for (const [k, v] of Object.entries(r.after as Record<string, string>)) {
        fields.set(k, { value: String(v), format: 'plain' })
      }
    }
  }
  for (const [key, value] of fields) {
    const before = fieldValueOf(section.settings, key)
    if (before.value === value.value && before.format === value.format) continue
    rows.push({
      ...base,
      id: `field:${section.id}:${key}`,
      kind: 'field',
      label: fieldName(key),
      before: fieldText(key, before.value, boards),
      after: fieldText(key, value.value, boards),
      key,
      value,
    })
  }

  const lookResult = last('set_look')
  if (lookResult) {
    const look = (lookResult.after as { look: string | null }).look
    const now = (section.style as SectionStyle).look ?? null
    const same = (look ?? looks?.default ?? null) === (now ?? looks?.default ?? null)
    if (!same) {
      rows.push({
        ...base,
        id: `look:${section.id}`,
        kind: 'look',
        label: '블록 모양',
        before: lookName(looks, now),
        after: lookName(looks, look),
        look,
      })
    }
  }

  // 서버는 같은 블록의 디자인 명령을 차례로 합쳐 준다 — 마지막 결과와 지금 값을 견준다
  const styleResult = last('set_style')
  if (styleResult) {
    const before = (section.style ?? {}) as SectionStyle
    const after = styleResult.after as SectionStyle
    const was = leafMap(before)
    const now = leafMap(after)
    for (const key of new Set([...was.keys(), ...now.keys()])) {
      const a = was.get(key)
      const b = now.get(key)
      if (JSON.stringify(a) === JSON.stringify(b)) continue
      const row = styleRow(section, JSON.parse(key) as string[], before, after, b)
      if (row) rows.push(row)
    }
  }

  const visibleResult = last('set_visible')
  if (visibleResult) {
    const visible = (visibleResult.after as { visible: boolean }).visible
    if (visible !== section.is_active) {
      rows.push({
        ...base,
        id: `visible:${section.id}`,
        kind: 'visible',
        label: '보이기',
        before: section.is_active ? '보임' : '숨김',
        after: visible ? '보임' : '숨김',
        visible,
      })
    }
  }

  const moveResult = last('move_block')
  if (moveResult) {
    const afterId = (moveResult.after as { after_section_id: string | null }).after_section_id ?? null
    const name = afterId ? sections.find((s) => s.id === afterId)?.label : null
    rows.push({
      ...base,
      id: `move:${section.id}`,
      kind: 'move',
      label: '순서',
      before: '지금 자리',
      after: name ? `‘${name}’ 뒤로` : '맨 위로',
      afterId,
    })
  }
  return rows
}

/** 통과한 명령 → 바뀌는 것 한 줄씩 (블록 순서대로, 넣을 블록 · 헤더 · 푸터는 뒤에). 같은 칸은 마지막 값 */
export function changeRows(results: CommandResult[], sections: DraftSection[], ctx: RowContext = {}): ChangeRow[] {
  const rows = sections.flatMap((section) => sectionRows(results, section, sections, ctx))
  const boards = ctx.boards ?? {}

  for (const r of results) {
    if (!r.ok || r.op !== 'insert_block') continue
    const after = r.after as Partial<InsertPlan> & { section_type: string }
    const insert: InsertPlan = {
      section_type: after.section_type,
      variant: after.variant ?? null,
      label: after.label ?? after.section_type,
      after_section_id: after.after_section_id ?? null,
      settings: after.settings ?? {},
    }
    const where = insert.after_section_id ? sections.find((s) => s.id === insert.after_section_id)?.label : null
    const board = insert.settings[LATEST_BOARD]
    const count = insert.settings[POST_COUNT]
    const linked = board ? ` · ${boards[board] ?? '게시판'} 최근 글${count ? ` ${count}개` : ''}` : ''
    rows.push({
      id: `insert:${r.index}`,
      sectionId: null,
      group: '새 블록',
      kind: 'insert',
      label: `‘${insert.label}’ 넣기`,
      before: '없음',
      after: `${where ? `‘${where}’ 뒤` : '맨 아래'}${linked}`,
      insert,
    })
  }

  const chrome = new Map<'header' | 'footer', string | null>()
  for (const r of results) {
    if (!r.ok || r.op !== 'set_chrome_look') continue
    const after = r.after as { part: 'header' | 'footer'; look: string | null }
    chrome.set(after.part, after.look)
  }
  for (const [part, look] of chrome) {
    const info = ctx.chrome?.[part]
    const now = info?.current ?? info?.group.default ?? null
    const next = look ?? info?.group.default ?? null
    if (now === next) continue
    rows.push({
      id: `chrome:${part}`,
      sectionId: null,
      group: '사이트 전체',
      kind: 'chrome',
      label: `${PART_LABEL[part]} 모양`,
      before: lookName(info?.group, now),
      after: lookName(info?.group, next),
      part,
      look,
    })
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

export interface EditPlan {
  /** 블록 안 변경 묶음 — 없으면 null */
  op: DesignOp | null
  inserts: InsertPlan[]
  chrome: { part: 'header' | 'footer'; look: string | null }[]
}

/** 블록 하나의 묶음 — 모양 먼저(옮긴 거리를 지운다), 디자인 · 글 · 보이기 순서 */
function sectionOps(section: DraftSection, rows: ChangeRow[], label: string): DesignOp[] {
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

  const visible = rows.find((r) => r.kind === 'visible')
  if (visible && visible.kind === 'visible') {
    ops.push({ kind: 'visibility', sectionId: section.id, label, before: section.is_active, after: visible.visible })
  }
  return ops
}

/** 고른 줄만 — 블록 안 변경은 묶음 하나, 순서는 마지막에 한 번, 넣기 · 헤더 · 푸터는 따로 */
export function buildEditPlan(sections: DraftSection[], rows: ChangeRow[], label: string): EditPlan {
  const ops = sections.flatMap((section) =>
    sectionOps(
      section,
      rows.filter((r) => r.sectionId === section.id),
      label,
    ),
  )
  const moves = rows.filter((r) => r.kind === 'move')
  if (moves.length) {
    const before = structureOf(sections)
    let after = before
    for (const r of moves) if (r.kind === 'move' && r.sectionId) after = moveAfter(after, r.sectionId, r.afterId)
    if (JSON.stringify(after) !== JSON.stringify(before)) ops.push({ kind: 'structure', label, before, after })
  }
  return {
    op: ops.length ? { kind: 'batch', label, ops } : null,
    inserts: rows.flatMap((r) => (r.kind === 'insert' ? [r.insert] : [])),
    chrome: rows.flatMap((r) => (r.kind === 'chrome' ? [{ part: r.part, look: r.look }] : [])),
  }
}

/** 고른 줄만 묶음 하나로 (블록 하나, T-392) */
export function buildEditOp(section: DraftSection, rows: ChangeRow[], label: string): DesignOp | null {
  return buildEditPlan([section], rows, label).op
}

/** 캔버스에 글자만 바꿔 보일 칸 — 게시판 연결 값은 글이 아니다 */
export function textPreviews(rows: ChangeRow[]): { sectionId: string; field: string; value: string }[] {
  return rows.flatMap((r) =>
    r.kind === 'field' && r.sectionId && r.key !== LATEST_BOARD && r.key !== POST_COUNT
      ? [{ sectionId: r.sectionId, field: r.key, value: r.value.value.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() }]
      : [],
  )
}
