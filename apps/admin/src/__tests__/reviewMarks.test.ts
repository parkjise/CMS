import { describe, expect, it } from 'vitest'
import type { DraftSection } from '@/hooks/usePageDraft'
import { nextSpot, reviewMarks, reviewSpots } from '@/lib/reviewMarks'

const s = (id: string, over: Partial<DraftSection> = {}) =>
  ({ id, is_active: true, display_order: 0, parent_section_id: null, style: {}, ...over }) as DraftSection

describe('확인 필요 자리 (T-396b)', () => {
  it('칸 · 블록 전체, 숨긴 블록과 그 안은 빼고 페이지 순서대로', () => {
    expect(reviewMarks(s('x', { style: { review: ['a', 3, '*'] } }))).toEqual(['a', '*'])
    expect(reviewMarks(s('x', { style: { review: 'a' } }))).toEqual([])
    const spots = reviewSpots([
      s('late', { display_order: 5, style: { review: ['*'] } }),
      s('first', { display_order: 1, style: { review: ['price', 'hours'] } }),
      s('off', { is_active: false, style: { review: ['*'] } }),
      s('inside', { parent_section_id: 'off', style: { review: ['title'] } }),
    ])
    expect(spots).toEqual([
      { sectionId: 'first', field: 'price' },
      { sectionId: 'first', field: 'hours' },
      { sectionId: 'late', field: null },
    ])
    expect(nextSpot(spots, { sectionId: null, field: null })).toEqual(spots[0])
    expect(nextSpot(spots, { sectionId: 'first', field: 'hours' })).toEqual(spots[2])
    expect(nextSpot(spots, { sectionId: 'late', field: null })).toEqual(spots[0])
    expect(nextSpot([], { sectionId: null, field: null })).toBeNull()
  })
})
