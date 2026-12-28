import type { DraftSection, PageDraft } from '@/hooks/usePageDraft'
import type { StructureItem } from '@/lib/designTree'
import { type DesignOp, type FieldValue, LOOK_KEY, fieldValueOf } from '@/lib/designOps'
import type { SectionStyle } from '@/lib/styleSchema'

/**
 * 스튜디오 명령 (T-391, 스튜디오 기획 14.2).
 * 스튜디오 동작에 붙인 이름 — 나중에 AI 는 이 명령 목록을 돌려주고, 서버
 * `POST /studio-commands/check` 가 사람이 누를 때와 같은 규칙으로 검사한다.
 * 통과한 명령은 여기서 변경 기록(DesignOp)으로 바꿔 한 번에 넣고, 되돌리기 한 번으로 모두 돌린다.
 */
export type StudioCommandOp =
  | 'set_fields'
  | 'set_style'
  | 'set_look'
  | 'set_chrome_look'
  | 'insert_block'
  | 'move_block'
  | 'set_visible'
  | 'link_board'

export interface CommandResult {
  index: number
  op: StudioCommandOp | string | null
  ok: boolean
  reason: string | null
  /** 블록 별명 (b1 …) */
  block: string | null
  section_id: string | null
  /** 사이트 전체 (T-393b) — 그 블록이 있는 페이지 */
  page_id?: string | null
  /** 검사를 통과한 명령의 적용할 값 */
  after: unknown
}

export interface CommandCheckResponse {
  results: CommandResult[]
  ok_count: number
  rejected_count: number
}

/** 이 단계에서 변경 기록으로 바꾸는 명령 — 나머지(블록 넣기 · 게시판 · 헤더 · 푸터)는 T-393 */
const CONVERTED = new Set<string>(['set_fields', 'set_style', 'set_look', 'set_visible', 'move_block'])

export interface ConvertedCommands {
  /** 묶음 변경 하나 — 바꿀 것이 없으면 null */
  op: DesignOp | null
  /** 통과했지만 여기서 바꾸지 않은 명령 */
  pending: CommandResult[]
  /** 거절된 명령 — 이유를 보여 준다 */
  rejected: CommandResult[]
}

const structureOf = (draft: PageDraft): StructureItem[] =>
  draft.sections.map((s) => ({ id: s.id, parent_section_id: s.parent_section_id }))

/** id 와 그 아래 블록 전부 (트리 순서대로) */
const groupOf = (items: StructureItem[], id: string): StructureItem[] => {
  const ids = new Set([id])
  return items.filter((item) => {
    if (ids.has(item.id)) return true
    if (item.parent_section_id && ids.has(item.parent_section_id)) {
      ids.add(item.id)
      return true
    }
    return false
  })
}

/** 위쪽 블록 id 를 afterId 뒤로 (없으면 맨 위로) — 아래 블록도 함께 */
export const moveAfter = (items: StructureItem[], id: string, afterId: string | null): StructureItem[] => {
  const group = groupOf(items, id)
  const moving = new Set(group.map((g) => g.id))
  const rest = items.filter((item) => !moving.has(item.id))
  if (afterId === null) return [...group, ...rest]
  const afterGroup = groupOf(rest, afterId)
  const last = afterGroup.at(-1)
  const at = last ? rest.findIndex((item) => item.id === last.id) + 1 : rest.length
  return [...rest.slice(0, at), ...group, ...rest.slice(at)]
}

const withLook = (style: SectionStyle, look: string | null): SectionStyle => {
  const next = { ...(style as Record<string, unknown>) }
  delete next.look
  if (look) next.look = look
  return next as SectionStyle
}

/** 서버가 통과시킨 명령을 묶음 변경 하나로 — 같은 블록에 여러 명령이면 차례대로 쌓는다 */
export function toDesignOps(results: CommandResult[], draft: PageDraft, label: string): ConvertedCommands {
  const rejected = results.filter((r) => !r.ok)
  const pending = results.filter((r) => r.ok && !CONVERTED.has(r.op ?? ''))
  const byId = new Map<string, DraftSection>(draft.sections.map((s) => [s.id, s]))
  const styles = new Map<string, SectionStyle>()
  const fields = new Map<string, Record<string, FieldValue>>()
  const visible = new Map<string, boolean>()
  /** 이번 묶음에서 모양을 바꾼 블록 — 그 뒤 디자인 값에는 옮긴 거리가 없다 */
  const lookChanged = new Set<string>()
  let structure = structureOf(draft)
  const ops: DesignOp[] = []

  for (const r of results) {
    if (!r.ok || !CONVERTED.has(r.op ?? '')) continue
    const section = r.section_id ? byId.get(r.section_id) : undefined
    if (!section) {
      pending.push(r)
      continue
    }
    const id = section.id
    const styleNow = styles.get(id) ?? ((section.style ?? {}) as SectionStyle)
    if (r.op === 'set_fields') {
      const after = r.after as Record<string, FieldValue>
      const now = fields.get(id) ?? {}
      const before = Object.fromEntries(
        Object.keys(after).map((k) => [k, now[k] ?? fieldValueOf(section.settings, k)]),
      )
      fields.set(id, { ...now, ...after })
      ops.push({ kind: 'fields', sectionId: id, label, before, after })
    } else if (r.op === 'set_style') {
      const look = (styleNow as { look?: string }).look ?? null
      // 서버는 저장된 디자인 위에 합쳐 준다 — 이번 묶음에서 바꾼 모양 · 지운 거리를 다시 맞춘다
      const after = withLook(r.after as SectionStyle, look)
      if (lookChanged.has(id)) delete (after as Record<string, unknown>).move
      styles.set(id, after)
      ops.push({ kind: 'style', sectionId: id, label, key: 'ai', before: styleNow, after })
    } else if (r.op === 'set_look') {
      const look = (r.after as { look: string | null }).look
      const before = styleNow
      const changed = ((before as { look?: string }).look ?? null) !== look
      const after = withLook(before, look)
      // 모양이 바뀌면 서버가 옮긴 거리를 지운다 (T-388)
      if (changed) {
        delete (after as Record<string, unknown>).move
        lookChanged.add(id)
      }
      styles.set(id, after)
      ops.push({ kind: 'style', sectionId: id, label, key: LOOK_KEY, before, after })
    } else if (r.op === 'set_visible') {
      const before = visible.get(id) ?? section.is_active
      const after = (r.after as { visible: boolean }).visible
      visible.set(id, after)
      ops.push({ kind: 'visibility', sectionId: id, label, before, after })
    } else if (r.op === 'move_block') {
      const afterId = (r.after as { after_section_id: string | null }).after_section_id
      const next = moveAfter(structure, id, afterId)
      ops.push({ kind: 'structure', label, before: structure, after: next })
      structure = next
    }
  }
  return { op: ops.length ? { kind: 'batch', label, ops } : null, pending, rejected }
}
