import { describe, expect, it } from 'vitest'
import {
  groupOf,
  makeGroup,
  newGroupId,
  removeGroup,
  setGroup,
  sharedGroup,
} from '@/lib/fieldGroup'
import type { SectionStyle } from '@/lib/styleSchema'

describe('자동 간격 묶음 (T-408b)', () => {
  it('묶기 — 순서대로, 겹치는 예전 묶음은 풀고, 칸이 2개 미만이면 null', () => {
    const one = makeGroup({ pc: { gap: 8 } } as SectionStyle, ['a', 'b', 'c'], 'v', 24.4, 'g1')!
    expect(one).toEqual({
      pc: { gap: 8 },
      groups: [{ id: 'g1', dir: 'v', gap: 24, fields: ['a', 'b', 'c'] }],
    })
    const two = makeGroup(one, ['c', 'd'], 'h', 999, 'g2')!
    expect(two.groups).toEqual([{ id: 'g2', dir: 'h', gap: 400, fields: ['c', 'd'] }])
    expect(makeGroup(one, ['a', 'a'], 'v', 10)).toBeNull()
    expect(groupOf(two, 'd')?.id).toBe('g2')
    expect(sharedGroup(two, ['c', 'd'])?.id).toBe('g2')
    expect(sharedGroup(two, ['c', 'x'])).toBeNull()
  })

  it('바꾸기 · 풀기 — 마지막 묶음을 풀면 groups 를 뺀다, 이름은 겹치지 않게', () => {
    const style = makeGroup({}, ['a', 'b'], 'v', 24, 'g1')!
    expect(setGroup(style, 'g1', { dir: 'h', gap: -5 }).groups).toEqual([
      { id: 'g1', dir: 'h', gap: 0, fields: ['a', 'b'] },
    ])
    expect(removeGroup(style, 'g1')).toEqual({})
    const id = newGroupId(style, 1)
    expect(id).toMatch(/^[a-z0-9]{1,24}$/)
    expect(newGroupId({ groups: [{ id, dir: 'v', gap: 0, fields: ['a', 'b'] }] }, 1)).not.toBe(id)
  })
})
