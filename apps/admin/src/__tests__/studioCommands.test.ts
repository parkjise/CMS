import { describe, expect, it } from 'vitest'
import type { DraftSection, PageDraft } from '@/hooks/usePageDraft'
import type { Page } from '@/hooks/usePages'
import { EMPTY_WRITES, addWrites, applyToDraft, isNoop } from '@/lib/designOps'
import { type CommandResult, moveAfter, toDesignOps } from '@/lib/studioCommands'

const section = (id: string, extra: Partial<DraftSection> = {}): DraftSection => ({
  id,
  tenant_id: 't',
  section_type: 'INTRO',
  label: id,
  display_order: 0,
  is_active: true,
  settings: [{ id: `${id}-title`, field_key: 'title', field_value: `${id} 제목`, value_type: 'STRING' }],
  created_at: '',
  updated_at: '',
  style: { pc: { columns: 3 }, move: { title: { pc: { x: 4, y: 0 } } } },
  data_source: null,
  schema_version: 1,
  parent_section_id: null,
  ...extra,
})

const draft: PageDraft = {
  page: { id: 'p1', page_key: 'home' } as Page,
  sections: [section('a'), section('a-child', { parent_section_id: 'a' }), section('b'), section('c')],
}

const ok = (op: string, sectionId: string | null, after: unknown, index = 0): CommandResult => ({
  index,
  op,
  ok: true,
  reason: null,
  block: null,
  section_id: sectionId,
  after,
})

describe('toDesignOps', () => {
  it('통과한 명령을 묶음 변경 하나로, 나머지는 따로', () => {
    const rejected: CommandResult = { ...ok('publish', null, null), ok: false, reason: '공개은(는) AI 가 하지 않아요.' }
    const results = [
      ok('set_fields', 'b', { title: { value: '새 제목', format: 'plain' } }),
      ok('set_style', 'b', { pc: { columns: 3 }, mobile: { columns: 1 }, move: { title: { pc: { x: 4, y: 0 } } } }),
      ok('set_visible', 'c', { visible: false }),
      ok('insert_block', null, { section_type: 'INTRO' }),
      rejected,
    ]
    const { op, pending, rejected: out } = toDesignOps(results, draft, 'AI 요청')
    expect(op?.kind).toBe('batch')
    if (op?.kind !== 'batch') return
    expect(op.ops.map((o) => o.kind)).toEqual(['fields', 'style', 'visibility'])
    expect(op.ops[0]).toMatchObject({ before: { title: { value: 'b 제목', format: 'plain' } } })
    // 모양을 안 바꿨으면 옮긴 거리는 그대로
    expect(op.ops[1]).toMatchObject({ after: { move: { title: { pc: { x: 4, y: 0 } } } } })
    expect(pending.map((r) => r.op)).toEqual(['insert_block'])
    expect(out).toEqual([rejected])
  })

  it('한 번 적용 · 한 번 되돌리기로 모두', () => {
    const { op } = toDesignOps(
      [
        ok('set_fields', 'b', { title: { value: '새 제목', format: 'plain' } }),
        ok('set_fields', 'b', { title: { value: '더 새 제목', format: 'plain' } }),
        ok('set_visible', 'c', { visible: false }),
        ok('move_block', 'c', { after_section_id: null }),
      ],
      draft,
      'AI 요청',
    )
    if (!op) throw new Error('op')
    const applied = applyToDraft(draft, op, 'forward')
    expect(applied.sections.map((s) => s.id)).toEqual(['c', 'a', 'a-child', 'b'])
    expect(applied.sections.find((s) => s.id === 'b')?.settings[0].field_value).toBe('더 새 제목')
    expect(applied.sections.find((s) => s.id === 'c')?.is_active).toBe(false)
    const undone = applyToDraft(applied, op, 'backward')
    expect(undone.sections.map((s) => [s.id, s.is_active, s.settings[0].field_value])).toEqual(
      draft.sections.map((s) => [s.id, s.is_active, s.settings[0].field_value]),
    )
    const writes = addWrites(EMPTY_WRITES, op, 'forward')
    expect(writes.fields.b.title.value).toBe('더 새 제목')
    expect(writes.visibility.c).toBe(false)
    expect(writes.structure?.[0].id).toBe('c')
    // 되돌리면 처음 값이 저장 대기에 남는다
    const back = addWrites(EMPTY_WRITES, op, 'backward')
    expect(back.fields.b.title.value).toBe('b 제목')
    expect(back.visibility.c).toBe(true)
  })

  it('모양을 바꾼 뒤 디자인은 새 모양을 지키고 옮긴 거리를 뺀다', () => {
    const { op } = toDesignOps(
      [
        ok('set_look', 'b', { look: 'split' }),
        ok('set_style', 'b', { pc: { columns: 2 }, move: { title: { pc: { x: 4, y: 0 } } } }),
      ],
      draft,
      'AI 요청',
    )
    if (op?.kind !== 'batch') throw new Error('op')
    expect(op.ops[0]).toMatchObject({ key: 'look', after: { look: 'split' } })
    expect(op.ops[0].kind === 'style' && 'move' in op.ops[0].after).toBe(false)
    expect(op.ops[1]).toMatchObject({ after: { pc: { columns: 2 }, look: 'split' } })
    expect(op.ops[1].kind === 'style' && 'move' in op.ops[1].after).toBe(false)
    expect(addWrites(EMPTY_WRITES, op, 'forward').looks.b).toBe('split')
  })

  it('바꿀 것이 없으면 null · 없는 블록은 넘긴다', () => {
    const { op, pending } = toDesignOps([ok('set_visible', 'zzz', { visible: false })], draft, 'AI')
    expect(op).toBeNull()
    expect(pending).toHaveLength(1)
    expect(isNoop({ kind: 'batch', label: '', ops: [] })).toBe(true)
  })
})

describe('moveAfter', () => {
  const items = draft.sections.map((s) => ({ id: s.id, parent_section_id: s.parent_section_id }))
  it('아래 블록도 함께 · 뒤 블록의 아래 블록 다음으로', () => {
    expect(moveAfter(items, 'a', 'c').map((i) => i.id)).toEqual(['b', 'c', 'a', 'a-child'])
    expect(moveAfter(items, 'c', 'a').map((i) => i.id)).toEqual(['a', 'a-child', 'c', 'b'])
    expect(moveAfter(items, 'b', null).map((i) => i.id)).toEqual(['b', 'a', 'a-child', 'c'])
  })
})
