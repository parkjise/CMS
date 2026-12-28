import { describe, expect, it } from 'vitest'
import type { DraftSection, PageDraft } from '@/hooks/usePageDraft'
import type { Page } from '@/hooks/usePages'
import { EMPTY_WRITES, addWrites, applyToDraft, reverseOp } from '@/lib/designOps'
import type { LookGroup } from '@/lib/looks'
import type { CommandResult } from '@/lib/studioCommands'
import { buildEditOp, buildEditPlan, changeRows, textPreviews } from '@/lib/studioEdit'

const section = (extra: Partial<DraftSection> = {}): DraftSection => ({
  id: 'a',
  tenant_id: 't',
  section_type: 'SERVICES',
  label: '서비스',
  display_order: 0,
  is_active: true,
  settings: [
    { id: 's1', field_key: 'title', field_value: '우리의 서비스', value_type: 'STRING' },
    { id: 's2', field_key: 'description', field_value: '<p>설명</p>', value_type: 'RICH_TEXT' },
  ],
  created_at: '',
  updated_at: '',
  style: { pc: { columns: 3, gap: 24 }, move: { title: { pc: { x: 4, y: 0 } } } },
  data_source: null,
  schema_version: 1,
  parent_section_id: null,
  ...extra,
})

const ok = (op: string, after: unknown, sectionId = 'a', index = 0): CommandResult => ({
  index,
  op,
  ok: true,
  reason: null,
  block: 'b1',
  section_id: sectionId,
  after,
})

const LOOKS: LookGroup = {
  default: 'cards',
  looks: [
    { key: 'cards', label: '5칸 카드', tags: {} },
    { key: 'big', label: '2칸 큰 사진', tags: {} },
  ],
}

describe('changeRows', () => {
  it('바뀌는 것 한 줄씩 — 휴대폰은 위 기기 값을 따른 값부터, 같은 칸은 마지막 값, 다른 블록 · 거절은 뺀다', () => {
    const rows = changeRows(
      [
        ok('set_fields', { title: { value: '첫 답', format: 'plain' } }),
        ok('set_fields', { title: { value: '서비스 안내', format: 'plain' } }, 'a', 1),
        // 서버는 같은 블록의 디자인을 차례로 합친다 — 마지막 결과가 전체
        ok('set_style', { pc: { columns: 3 }, mobile: { columns: 1 }, move: { title: { pc: { x: 4, y: 0 } } } }, 'a', 2),
        ok('set_style', { pc: { gap: 8 } }, 'other', 3),
        { ...ok('set_style', null, 'a', 4), ok: false, reason: '디자인 값이 올바르지 않아요.' },
      ],
      [section()],
    )
    expect(rows.map((r) => [r.label, r.before, r.after])).toEqual([
      ['제목', '우리의 서비스', '서비스 안내'],
      ['PC 간격', '24px', '기본'],
      ['휴대폰 칸 수', '3칸', '1칸'],
    ])
  })

  it('모양 · 글자 스타일 줄 — 이름은 모양 목록에서, 지금 모양이면 줄을 만들지 않는다', () => {
    const base = section({ style: { pc: { columns: 3 }, text: { title: { pc: { size: 32 } } } } })
    const rows = changeRows(
      [
        ok('set_look', { look: 'big' }),
        ok('set_style', { pc: { columns: 3 }, text: { title: { pc: { size: 40, bold: true }, mobile: { size: 24 } } } }, 'a', 1),
      ],
      [base],
      { looksOf: () => LOOKS },
    )
    expect(rows.map((r) => [r.label, r.before, r.after])).toEqual([
      ['블록 모양', '5칸 카드', '2칸 큰 사진'],
      ['제목 글자 크기', '32px', '40px'],
      ['제목 굵게', '기본', '켬'],
      ['휴대폰 제목 글자 크기', '기본', '24px'],
    ])
    expect(changeRows([ok('set_look', { look: null })], [base], { looksOf: () => LOOKS })).toEqual([])
  })

  it('서식 글은 태그를 빼고 짧게 보여 준다', () => {
    const rows = changeRows(
      [ok('set_fields', { description: { value: `<p>${'가'.repeat(60)}</p>`, format: 'rich' } })],
      [section()],
    )
    expect(rows[0].before).toBe('설명')
    expect(rows[0].after).toBe(`${'가'.repeat(40)}…`)
  })
})

describe('buildEditOp', () => {
  const results = [
    ok('set_look', { look: 'big' }),
    ok('set_style', { pc: { columns: 2, gap: 24 }, mobile: { columns: 1 }, move: { title: { pc: { x: 4, y: 0 } } } }, 'a', 1),
    ok('set_fields', { title: { value: '서비스 안내', format: 'plain' } }, 'a', 2),
  ]

  it('고른 줄만 묶음 하나로 — 모양 먼저(옮긴 거리 지움), 디자인 · 글 순서, 되돌리면 처음 그대로', () => {
    const base = section()
    const rows = changeRows(results, [base], { looksOf: () => LOOKS })
    const picked = rows.filter((r) => r.label !== 'PC 칸 수')
    const op = buildEditOp(base, picked, 'AI')
    expect(op?.kind).toBe('batch')
    if (op?.kind !== 'batch') return
    expect(op.ops.map((o) => [o.kind, 'key' in o ? o.key : null])).toEqual([
      ['style', 'look'],
      ['style', 'ai'],
      ['fields', null],
    ])
    const draft: PageDraft = { page: { id: 'p1' } as Page, sections: [base] }
    const after = applyToDraft(draft, op, 'forward').sections[0]
    // PC 칸 수는 뺐다 · 모양을 바꿔 옮긴 거리는 없다
    expect(after.style).toEqual({ pc: { columns: 3, gap: 24 }, mobile: { columns: 1 }, look: 'big' })
    expect(after.settings[0].field_value).toBe('서비스 안내')
    expect(applyToDraft(applyToDraft(draft, op, 'forward'), op, 'backward').sections[0]).toEqual(base)

    // 저장 — 모양 · 디자인 · 글
    const writes = addWrites(EMPTY_WRITES, op, 'forward', { reload: true })
    expect(writes.looks).toEqual({ a: 'big' })
    expect(writes.styles.a).toEqual({ pc: { columns: 3, gap: 24 }, mobile: { columns: 1 }, look: 'big' })
    expect(writes.fields.a.title.value).toBe('서비스 안내')
  })

  it('기본 모양으로 · 고른 줄이 없으면 null', () => {
    const base = section({ style: { look: 'big', pc: { gap: 8 } } })
    const rows = changeRows([ok('set_look', { look: null })], [base], { looksOf: () => LOOKS })
    expect(rows.map((r) => r.after)).toEqual(['5칸 카드'])
    const op = buildEditOp(base, rows, 'AI')
    expect(op?.kind === 'batch' && op.ops[0]).toMatchObject({ after: { pc: { gap: 8 } } })
    expect(buildEditOp(base, [], 'AI')).toBeNull()
  })
})

describe('페이지 전체 (T-393a)', () => {
  const a = section()
  const b = section({ id: 'b', label: '최근 소식', section_type: 'BOARD_LATEST', display_order: 1, settings: [] })
  const c = section({ id: 'c', label: '후기', display_order: 2 })
  const sections = [a, b, c]
  const HEADER: LookGroup = {
    default: 'bar',
    looks: [
      { key: 'bar', label: '기본 막대', tags: {} },
      { key: 'center', label: '가운데 로고', tags: {} },
    ],
  }

  it('게시판 이름 · 숨기기 · 순서 · 넣기 · 헤더 줄, 같은 모양 헤더는 줄을 만들지 않는다', () => {
    const rows = changeRows(
      [
        ok('link_board', { latest_board: 'g-id', post_count: '3' }, 'b', 0),
        ok('set_visible', { visible: false }, 'c', 1),
        ok('move_block', { after_section_id: null }, 'c', 2),
        {
          ...ok('insert_block', {
            section_type: 'INTRO',
            variant: null,
            label: '소개',
            after_section_id: 'a',
            settings: { latest_board: 'g-id', post_count: '4' },
          }, '', 3),
          section_id: null,
        },
        { ...ok('set_chrome_look', { part: 'header', look: 'center' }, '', 4), section_id: null },
        { ...ok('set_chrome_look', { part: 'footer', look: null }, '', 5), section_id: null },
      ],
      sections,
      { boards: { 'g-id': '공지사항' }, chrome: { header: { group: HEADER, current: null } } },
    )
    expect(rows.map((r) => [r.group, r.label, r.before, r.after])).toEqual([
      ['최근 소식', '연결한 게시판', '연결 안 함', '공지사항'],
      ['최근 소식', '보일 글 수', '기본', '3개'],
      ['후기', '보이기', '보임', '숨김'],
      ['후기', '순서', '지금 자리', '맨 위로'],
      ['새 블록', '‘소개’ 넣기', '없음', '‘서비스’ 뒤 · 공지사항 최근 글 4개'],
      ['사이트 전체', '헤더 모양', '기본 막대', '가운데 로고'],
    ])
  })

  it('계획 — 블록 안 변경 · 순서는 묶음 하나, 넣기 · 헤더는 따로, 반대로 돌리면 처음 그대로', () => {
    const results = [
      ok('set_fields', { title: { value: '새 제목', format: 'plain' } }, 'a', 0),
      ok('set_visible', { visible: false }, 'c', 1),
      ok('move_block', { after_section_id: null }, 'c', 2),
      {
        ...ok('insert_block', { section_type: 'INTRO', variant: null, label: '소개', after_section_id: null, settings: {} }, '', 3),
        section_id: null,
      },
      { ...ok('set_chrome_look', { part: 'header', look: 'center' }, '', 4), section_id: null },
    ]
    const rows = changeRows(results, sections, { chrome: { header: { group: HEADER, current: null } } })
    const plan = buildEditPlan(sections, rows, 'AI')
    expect(plan.inserts).toEqual([
      { section_type: 'INTRO', variant: null, label: '소개', after_section_id: null, settings: {} },
    ])
    expect(plan.chrome).toEqual([{ part: 'header', look: 'center' }])
    expect(plan.op?.kind).toBe('batch')
    if (plan.op?.kind !== 'batch') return
    expect(plan.op.ops.map((o) => o.kind)).toEqual(['fields', 'visibility', 'structure'])
    const draft: PageDraft = { page: { id: 'p1' } as Page, sections }
    const after = applyToDraft(draft, plan.op, 'forward')
    expect(after.sections.map((s) => s.id)).toEqual(['c', 'a', 'b'])
    expect(after.sections.find((s) => s.id === 'c')?.is_active).toBe(false)
    const back = applyToDraft(after, reverseOp(plan.op), 'forward')
    expect(back.sections.map((s) => [s.id, s.is_active, s.settings[0]?.field_value])).toEqual(
      sections.map((s) => [s.id, s.is_active, s.settings[0]?.field_value]),
    )
    // 글 미리 보기 — 태그 없이, 게시판 값은 빼고
    expect(textPreviews(rows)).toEqual([{ sectionId: 'a', field: 'title', value: '새 제목' }])
  })
})
