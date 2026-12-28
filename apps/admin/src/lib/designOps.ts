import type { PageDraft } from '@/hooks/usePageDraft'
import type { SectionSetting } from '@/hooks/useSections'
import type { StructureItem } from '@/lib/designTree'
import type { SectionStyle } from '@/lib/styleSchema'

/**
 * 디자인 편집기 변경 단위 (T-271, PM-03 되돌리기 · 자동저장).
 * 하나의 변경 = 이전 · 이후 상태 — 되돌리기는 이전 상태를, 다시 실행은 이후 상태를 다시 적용한다.
 * 칸 값은 저장 단위(설정 칸 하나 — 목록이면 목록 전체)로 적는다.
 */
export interface FieldValue {
  value: string
  format: 'plain' | 'rich'
}

export type DesignOp =
  | {
      kind: 'fields'
      sectionId: string
      label: string
      before: Record<string, FieldValue>
      after: Record<string, FieldValue>
    }
  | { kind: 'structure'; label: string; before: StructureItem[]; after: StructureItem[] }
  | { kind: 'visibility'; sectionId: string; label: string; before: boolean; after: boolean }
  | {
      kind: 'style'
      sectionId: string
      label: string
      /** 바꾼 기기 · 칸 — 같은 칸을 잇달아 바꾸면 기록 하나로 합친다 (T-272) */
      key: string
      before: SectionStyle
      after: SectionStyle
    }
  /** 여러 변경을 한 번에 (T-391 스튜디오 명령 · AI) — 되돌리기 한 번에 모두 */
  | { kind: 'batch'; label: string; ops: DesignOp[] }

export type Direction = 'forward' | 'backward'

/** 모양을 바꾼 디자인 변경의 key (T-388) */
export const LOOK_KEY = 'look'
const lookOf = (style: SectionStyle): string | null =>
  typeof (style as { look?: unknown }).look === 'string' ? ((style as { look: string }).look) : null

/** 저장할 것 — 같은 칸 · 섹션은 마지막 값만 */
export interface PendingWrites {
  fields: Record<string, Record<string, FieldValue>>
  visibility: Record<string, boolean>
  /** 섹션 디자인 — 섹션마다 전체 값 (T-272) */
  styles: Record<string, SectionStyle>
  /** 블록 모양 (T-388) — 스타일보다 먼저 `PUT /sections/{id}/look`, null 이면 기본 모양 */
  looks: Record<string, string | null>
  structure: StructureItem[] | null
  /** 저장 뒤 캔버스를 다시 그릴지 — 캔버스에서 바로 고친 글자만이면 이미 화면에 있다 */
  reload: boolean
}

export const EMPTY_WRITES: PendingWrites = {
  fields: {},
  visibility: {},
  styles: {},
  looks: {},
  structure: null,
  reload: false,
}

export const hasWrites = (w: PendingWrites): boolean =>
  w.structure !== null ||
  Object.keys(w.visibility).length > 0 ||
  Object.keys(w.styles).length > 0 ||
  Object.keys(w.looks).length > 0 ||
  Object.keys(w.fields).length > 0

/** 몇 칸 · 몇 군데가 저장을 기다리는지 */
export const countWrites = (w: PendingWrites): number =>
  (w.structure ? 1 : 0) +
  Object.keys(w.visibility).length +
  Object.keys(w.styles).length +
  Object.values(w.fields).reduce((n, f) => n + Object.keys(f).length, 0)

/** 지금 설정 값 — 서식 글이면 rich */
export const fieldValueOf = (settings: SectionSetting[], key: string): FieldValue => {
  const s = settings.find((x) => x.field_key === key)
  return { value: s?.field_value ?? '', format: s?.value_type === 'RICH_TEXT' ? 'rich' : 'plain' }
}

/** 변경을 한 방향으로 적용한 결과 상태 */
const target = <T>(op: { before: T; after: T }, dir: Direction): T => (dir === 'forward' ? op.after : op.before)

/** 저장 대기에 쌓는다 — 같은 칸은 덮어쓴다 */
export function addWrites(
  writes: PendingWrites,
  op: DesignOp,
  dir: Direction,
  { reload = true }: { reload?: boolean } = {},
): PendingWrites {
  if (op.kind === 'batch') {
    // 앞으로는 차례대로, 되돌릴 때는 거꾸로
    const ops = dir === 'forward' ? op.ops : [...op.ops].reverse()
    return ops.reduce((w, o) => addWrites(w, o, dir, { reload }), writes)
  }
  const next: PendingWrites = {
    fields: { ...writes.fields },
    visibility: { ...writes.visibility },
    styles: { ...writes.styles },
    looks: { ...writes.looks },
    structure: writes.structure,
    reload: writes.reload || reload,
  }
  if (op.kind === 'fields') next.fields[op.sectionId] = { ...next.fields[op.sectionId], ...target(op, dir) }
  if (op.kind === 'visibility') next.visibility[op.sectionId] = target(op, dir)
  if (op.kind === 'style') next.styles[op.sectionId] = target(op, dir)
  // 모양 바꾸기 (T-388) — 서버가 옮긴 거리를 지우므로, 모양 다음에 디자인 전체를 다시 보낸다
  // (되돌리면 예전 모양 · 옮긴 거리가 함께 돌아온다)
  if (op.kind === 'style' && op.key === LOOK_KEY) next.looks[op.sectionId] = lookOf(target(op, dir))
  if (op.kind === 'structure') next.structure = target(op, dir)
  return next
}

/** 편집기 초안(트리 · 패널)에 바로 보이게 — 저장 전에도 */
export function applyToDraft(draft: PageDraft, op: DesignOp, dir: Direction): PageDraft {
  if (op.kind === 'batch') {
    const ops = dir === 'forward' ? op.ops : [...op.ops].reverse()
    return ops.reduce((d, o) => applyToDraft(d, o, dir), draft)
  }
  if (op.kind === 'structure') {
    const items = target(op, dir)
    const byId = new Map(draft.sections.map((s) => [s.id, s]))
    const ordered = items.flatMap((item, order) => {
      const s = byId.get(item.id)
      return s ? [{ ...s, parent_section_id: item.parent_section_id, display_order: order }] : []
    })
    // 목록에 없는 섹션(그 사이 생긴 섹션)은 뒤에 그대로
    const rest = draft.sections.filter((s) => !items.some((i) => i.id === s.id))
    return { ...draft, sections: [...ordered, ...rest] }
  }
  return {
    ...draft,
    sections: draft.sections.map((s) => {
      if (s.id !== op.sectionId) return s
      if (op.kind === 'visibility') return { ...s, is_active: target(op, dir) }
      if (op.kind === 'style') return { ...s, style: target(op, dir) as Record<string, unknown> }
      const values = target(op, dir)
      const settings = s.settings.map((x) =>
        x.field_key in values
          ? {
              ...x,
              field_value: values[x.field_key].value,
              value_type:
                values[x.field_key].format === 'rich'
                  ? 'RICH_TEXT'
                  : x.value_type === 'RICH_TEXT'
                    ? 'STRING'
                    : x.value_type,
            }
          : x,
      )
      const added = Object.keys(values)
        .filter((k) => !s.settings.some((x) => x.field_key === k))
        .map((k) => ({
          id: `new-${k}`,
          field_key: k,
          field_value: values[k].value,
          value_type: values[k].format === 'rich' ? 'RICH_TEXT' : 'STRING',
        }))
      return { ...s, settings: [...settings, ...added] }
    }),
  }
}

/** 바뀐 것이 없는 변경인지 — 기록하지 않는다 */
/** 반대 방향 변경 — 기록이 비워진 뒤 알림 [되돌리기]로 돌릴 때 (T-393a, 블록 넣기가 기록을 비운다) */
export function reverseOp(op: DesignOp): DesignOp {
  if (op.kind === 'batch') return { ...op, ops: [...op.ops].reverse().map(reverseOp) }
  if (op.kind === 'fields') return { ...op, before: op.after, after: op.before }
  if (op.kind === 'structure') return { ...op, before: op.after, after: op.before }
  if (op.kind === 'visibility') return { ...op, before: op.after, after: op.before }
  return { ...op, before: op.after, after: op.before }
}

export function isNoop(op: DesignOp): boolean {
  if (op.kind === 'batch') return op.ops.every(isNoop)
  if (op.kind === 'visibility') return op.before === op.after
  if (op.kind === 'structure' || op.kind === 'style') return JSON.stringify(op.before) === JSON.stringify(op.after)
  return Object.keys(op.after).every(
    (k) => op.before[k]?.value === op.after[k].value && op.before[k]?.format === op.after[k].format,
  )
}

export const HISTORY_LIMIT = 100
