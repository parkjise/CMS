import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { DraftSection } from '@/hooks/usePageDraft'
import type { BoardLayout } from '@/lib/boardLayout'
import {
  SLIDE_MAX,
  addSlide,
  duplicateSlide,
  moveSlide,
  readSlides,
  slideSummary,
  toggleSlide,
  visibleIndex,
} from '@/lib/slideList'
import { useDesignStore } from '@/stores/designStore'

const apply = vi.fn()
vi.mock('@/hooks/useDesignSession', () => ({
  useDesignSession: () => ({ apply, flush: vi.fn(), undo: vi.fn() }),
}))
import { SlideList } from '@/components/design/SlideList'

const SID = '11111111-2222-3333-4444-555555555555'
const slides = [
  { image_url: '/a.jpg', title: '**첫** 장', copy_primary: 'A' },
  { image_url: '/b.jpg', title: '둘째 장', hidden: true },
  { image_url: '/c.jpg', title: '셋째 장' },
]
const section = {
  id: SID,
  label: '메인 비주얼',
  section_type: 'HERO_SLIDER',
  settings: [
    { id: 's1', field_key: 'slides', field_value: JSON.stringify(slides), value_type: 'JSON' },
  ],
} as unknown as DraftSection
const layout = (current: number): BoardLayout => ({
  width: 1440,
  height: 3000,
  viewport: 900,
  sections: [
    {
      id: SID,
      type: 'HERO_SLIDER',
      box: { top: 0, left: 0, width: 1440, height: 900 },
      slides: { count: 2, current },
    },
  ],
  fields: [],
  header: null,
  footer: null,
  floating: [],
})

describe('장 목록 값 (T-412c)', () => {
  it('읽기 · 요약 · 보이는 순번', () => {
    expect(readSlides('not json')).toEqual([])
    expect(readSlides(JSON.stringify([1, { a: 1 }]))).toEqual([{ a: 1 }])
    expect(slideSummary(slides[0])).toEqual({ image: '/a.jpg', text: '첫 장' })
    expect(visibleIndex(slides, 0)).toBe(0)
    expect(visibleIndex(slides, 1)).toBeNull()
    expect(visibleIndex(slides, 2)).toBe(1)
  })

  it('복제 · 숨기기 · 추가 · 순서', () => {
    const dup = duplicateSlide(slides, 1)!
    expect(dup).toHaveLength(4)
    expect(dup[2]).toEqual({ image_url: '/b.jpg', title: '둘째 장' })
    expect(toggleSlide(slides, 1)![1]).toEqual({ image_url: '/b.jpg', title: '둘째 장' })
    expect(toggleSlide(slides, 0)![0].hidden).toBe(true)
    // 보이는 장이 하나뿐이면 숨기지 않는다
    expect(toggleSlide([{ title: 'a' }, { title: 'b', hidden: true }], 0)).toBeNull()
    const added = addSlide(slides)!
    expect(added.at(-1)).toEqual({ image_url: '/c.jpg', title: '새 장' })
    expect(addSlide(Array.from({ length: SLIDE_MAX }, () => ({})))).toBeNull()
    expect(moveSlide(slides, 2, 0)!.map((s) => s.title)).toEqual([
      '셋째 장',
      '**첫** 장',
      '둘째 장',
    ])
    expect(moveSlide(slides, 1, 1)).toBeNull()
  })
})

describe('장 목록 창 (T-412c)', () => {
  beforeEach(() => apply.mockClear())
  afterEach(() => useDesignStore.getState().reset())

  it('작은 그림 · 첫 글 · 숨김, 지금 장 표시, 누르면 판에서 그 장', async () => {
    useDesignStore.getState().setBoardLayout('pc', layout(1))
    render(<SlideList pageId="p1" section={section} field="slides" />)
    expect(screen.getByText('장 목록 · 3장')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '2번 장 보기 (숨김)' })).toBeDisabled()
    // 판의 지금 장(보이는 둘째 = 목록 셋째)
    expect(screen.getByRole('button', { name: '3번 장 보기' })).toHaveAttribute(
      'aria-pressed',
      'true'
    )
    await userEvent.click(screen.getByRole('button', { name: '1번 장 보기' }))
    expect(useDesignStore.getState().slideRequest).toMatchObject({ sectionId: SID, index: 0 })
  })

  it('복제 · 숨기기 · 추가는 목록 칸 하나로 저장', async () => {
    render(<SlideList pageId="p1" section={section} field="slides" />)
    await userEvent.click(screen.getByRole('button', { name: '1번 장 복제' }))
    let op = apply.mock.calls.at(-1)![0]
    expect(op).toMatchObject({ kind: 'fields', sectionId: SID, label: '메인 비주얼 · 1번 장 복제' })
    expect(JSON.parse(op.after.slides.value)).toHaveLength(4)
    expect(op.before.slides.value).toBe(JSON.stringify(slides))
    await userEvent.click(screen.getByRole('button', { name: '2번 장 다시 보이기' }))
    op = apply.mock.calls.at(-1)![0]
    expect(JSON.parse(op.after.slides.value)[1].hidden).toBeUndefined()
    await userEvent.click(screen.getByRole('button', { name: '3번 장 숨기기' }))
    op = apply.mock.calls.at(-1)![0]
    expect(JSON.parse(op.after.slides.value)[2].hidden).toBe(true)
    await userEvent.click(screen.getByRole('button', { name: '장 추가' }))
    op = apply.mock.calls.at(-1)![0]
    expect(JSON.parse(op.after.slides.value).at(-1).title).toBe('새 장')
  })

  it('보이는 장이 하나뿐이면 숨기기를 막는다', () => {
    const one = {
      ...section,
      settings: [
        {
          id: 's1',
          field_key: 'slides',
          field_value: JSON.stringify([{ title: 'a' }, { title: 'b', hidden: true }]),
          value_type: 'JSON',
        },
      ],
    } as unknown as DraftSection
    render(<SlideList pageId="p1" section={one} field="slides" />)
    expect(screen.getByRole('button', { name: '1번 장 숨기기' })).toBeDisabled()
  })
})
