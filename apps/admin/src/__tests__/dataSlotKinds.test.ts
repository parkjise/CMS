import { describe, expect, it } from 'vitest'
import { mismatchReason } from '@/hooks/useDataSource'
import type { DataSlot, DataSourceField } from '@/hooks/useDataSource'

const slot = (kind: DataSlot['kind']): DataSlot => ({ key: 's', label: '자리', kind, required: false })
const field = (kind: DataSourceField['kind']): DataSourceField => ({ key: 'field:f', label: '칸', kind, reason: null })

describe('동영상 자리 (T-348)', () => {
  it('영상 자리에는 동영상 · 링크 칸', () => {
    expect(mismatchReason(slot('video'), field('video'))).toBeNull()
    expect(mismatchReason(slot('video'), field('link'))).toBeNull()
    expect(mismatchReason(slot('video'), field('text'))).toBe('동영상 자리에는 글자 칸을 넣을 수 없어요.')
  })

  it('동영상 칸은 다른 자리에 넣을 수 없다', () => {
    expect(mismatchReason(slot('text'), field('video'))).toBe('글자 자리에는 동영상 칸을 넣을 수 없어요.')
    expect(mismatchReason(slot('link'), field('video'))).not.toBeNull()
  })
})
