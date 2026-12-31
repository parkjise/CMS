import { afterEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { CardsPanel } from '@/components/design/CardsPanel'
import {
  CARDS_FIELD,
  parseCardField,
  parseNativeSlider,
  resetCards,
  setCard,
  setCards,
} from '@/lib/cardGroup'
import type { DraftSection } from '@/hooks/usePageDraft'
import type { SectionStyle } from '@/lib/styleSchema'
import { useDesignStore } from '@/stores/designStore'

const SID = '11111111-2222-3333-4444-555555555555'
const section = {
  id: SID,
  label: '숫자로 보는 회사',
  section_type: 'CONTENT_BLOCK',
  settings: [{ field_key: 'stats', field_value: JSON.stringify([{}, {}, {}, {}, {}]) }],
} as unknown as DraftSection

const setup = (pick: 'all' | number, style: SectionStyle = {}) => {
  const onChange = vi.fn()
  render(<CardsPanel section={section} pick={pick} style={style} onChange={onChange} />)
  return onChange
}

describe('카드 묶음 값 (T-411b)', () => {
  it('묶음 효과 · 카드 하나 · 처음 배치로 — 빈 값은 칸째 뺀다', () => {
    expect(parseCardField(CARDS_FIELD)).toBe('all')
    expect(parseCardField('@card.3')).toBe(3)
    const fx = setCards({}, { hover: { lift: 6, scale: 100, shadow: true, darken: 0 } })
    expect(fx.cards?.hover?.lift).toBe(6)
    expect(setCards(fx, { hover: undefined })).toEqual({})
    const one = setCard({}, 2, { hidden: true })
    expect(one).toEqual({ card: { '2': { hidden: true } } })
    expect(setCard(one, 2, { hidden: undefined })).toEqual({})
    const all: SectionStyle = {
      pc: { columns: 3, gapY: 20, paddingTop: 40 },
      mobile: { listMode: 'list' },
      cards: { hover: { lift: 6, scale: 100, shadow: false, darken: 0 } },
      card: { '0': { bg: '#ffffff' } },
    }
    expect(resetCards(all)).toEqual({ pc: { paddingTop: 40 } })
  })

  it('카드를 고르면 디자인 탭 · 섹션 선택, 다른 것을 고르면 풀린다', () => {
    useDesignStore.getState().select({ sectionId: SID, field: null }, 'canvas', 'pc', '@card.1')
    expect(useDesignStore.getState().exactField).toBe('@card.1')
    expect(useDesignStore.getState().tab).toBe('design')
    useDesignStore.getState().select({ sectionId: SID, field: 'title' }, 'canvas', 'pc', 'title')
    expect(useDesignStore.getState().exactField).toBe('title')
    useDesignStore.getState().reset()
  })
})

describe('카드 묶음 패널 (T-411b)', () => {
  afterEach(() => useDesignStore.getState().reset())

  it('개수 · 배치 · 간격 · 모양 — 고치는 기기 값, 휴대폰 칸 수는 휴대폰에서만', async () => {
    const onChange = setup('all', { pc: { columns: 3 } })
    expect(screen.getByText('카드 묶음 · 5개')).toBeInTheDocument()
    expect(screen.getByText('전체 5개')).toBeInTheDocument()
    const shown = screen.getByLabelText('보이는 카드 수')
    fireEvent.change(shown, { target: { value: '4' } })
    fireEvent.blur(shown)
    expect(onChange).toHaveBeenLastCalledWith(
      { pc: { columns: 3, limit: 4 } },
      'pc.limit',
      '숫자로 보는 회사 · PC 카드 보이는 수'
    )
    await userEvent.click(screen.getByRole('button', { name: '세로 목록' }))
    expect(onChange).toHaveBeenLastCalledWith(
      { pc: { columns: 3, listMode: 'list' } },
      'pc.listMode',
      expect.any(String)
    )
    fireEvent.change(screen.getByLabelText('줄 사이 (세로) 막대'), { target: { value: '40' } })
    expect(onChange).toHaveBeenLastCalledWith(
      { pc: { columns: 3, gapY: 40 } },
      'pc.gapY',
      expect.any(String)
    )
    await userEvent.click(screen.getByRole('button', { name: '그림자' }))
    expect(onChange).toHaveBeenLastCalledWith(
      { pc: { columns: 3, cardShadow: 'md' } },
      'pc.cardShadow',
      expect.any(String)
    )
    // PC 에서 휴대폰 칸 수는 바뀌지 않는다
    onChange.mockClear()
    const phone = screen.getByLabelText('휴대폰 한 줄 칸 수')
    fireEvent.change(phone, { target: { value: '2' } })
    fireEvent.blur(phone)
    expect(onChange).not.toHaveBeenCalled()
    // [＋ 카드 추가] → 내용 탭
    useDesignStore.getState().setTab('design')
    await userEvent.click(screen.getByRole('button', { name: '＋ 카드 추가' }))
    expect(useDesignStore.getState().tab).toBe('content')
  })

  it('마우스 올렸을 때 · 차례로 애니메이션 · 처음 배치로', async () => {
    const onChange = setup('all', { pc: { gap: 10 } })
    await userEvent.click(screen.getByRole('button', { name: '마우스 올렸을 때 넣기' }))
    expect(onChange).toHaveBeenLastCalledWith(
      { pc: { gap: 10 }, cards: { hover: { lift: 6, scale: 102, shadow: true, darken: 8 } } },
      'cards.hover',
      '숫자로 보는 회사 · 카드 묶음 마우스 올렸을 때 넣기'
    )
    expect(useDesignStore.getState().hoverView).toEqual({ sectionId: SID, field: CARDS_FIELD })
    await userEvent.click(screen.getByRole('button', { name: /애니메이션 설정/ }))
    const dlg = screen.getByTestId('anim-dialog')
    expect(screen.getAllByTestId('anim-sample')).toHaveLength(3)
    expect(screen.getByRole('button', { name: '카드가 차례로 나타나기' })).toHaveAttribute(
      'aria-pressed',
      'true'
    )
    fireEvent.change(screen.getByLabelText('한 장씩 늦게 막대'), { target: { value: '200' } })
    await userEvent.click(screen.getByRole('button', { name: '적용' }))
    expect(dlg).not.toBeInTheDocument()
    const [after, key] = onChange.mock.calls.at(-1)!
    expect(key).toBe('cards.anim')
    expect(after.cards).toMatchObject({
      anim: { kind: 'enter', fx: 'up' },
      stagger: true,
      gap: 200,
    })
    await userEvent.click(screen.getByRole('button', { name: '템플릿 처음 배치로' }))
    expect(onChange).toHaveBeenLastCalledWith(
      {},
      'cards.reset',
      '숫자로 보는 회사 · 카드 템플릿 처음 배치로'
    )
  })

  it('카드 하나 — 숨기기 · 테두리', async () => {
    const onChange = setup(1)
    expect(screen.getByText('카드 2 / 5')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: '이 카드 숨기기' }))
    expect(onChange).toHaveBeenLastCalledWith(
      { card: { '1': { hidden: true } } },
      'card.1',
      '숫자로 보는 회사 · 카드 2 숨기기'
    )
    await userEvent.click(screen.getByRole('button', { name: '테두리' }))
    expect(onChange).toHaveBeenLastCalledWith(
      { card: { '1': { border: true } } },
      'card.1',
      '숫자로 보는 회사 · 카드 2 테두리'
    )
  })
})

describe('카드 슬라이드 (T-411c)', () => {
  afterEach(() => useDesignStore.getState().reset())

  it('배치 슬라이드 → 한 번에 보일 수 · 넘기기 설정, 줄 사이는 숨김', async () => {
    const onChange = setup('all', { pc: { listMode: 'slide', columns: 2 } })
    expect(screen.getByText('한 번에 보일 수')).toBeInTheDocument()
    expect(screen.queryByLabelText('줄 사이 (세로) 막대')).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: '서서히' }))
    expect(onChange).toHaveBeenLastCalledWith(
      {
        pc: { listMode: 'slide', columns: 2 },
        cards: { slide: { fx: 'fade', auto: 0, arrows: true, dots: true, loop: true, drag: true } },
      },
      'cards.slide',
      '숫자로 보는 회사 · 슬라이드 서서히'
    )
    await userEvent.click(screen.getByRole('button', { name: '저절로 넘기기' }))
    expect(onChange.mock.calls.at(-1)![0].cards.slide.auto).toBe(5)
    await userEvent.click(screen.getByRole('button', { name: '끝나면 처음으로' }))
    expect(onChange.mock.calls.at(-1)![0].cards.slide.loop).toBe(false)
  })

  it('격자에서 슬라이드로 바꾸기 · 슬라이드 값만 있어도 남는다', async () => {
    const onChange = setup('all', {})
    await userEvent.click(screen.getByRole('button', { name: '슬라이드' }))
    expect(onChange).toHaveBeenLastCalledWith(
      { pc: { listMode: 'slide' } },
      'pc.listMode',
      expect.any(String)
    )
    expect(
      setCards(
        {},
        { slide: { fx: 'slide', auto: 3, arrows: true, dots: true, loop: true, drag: true } }
      ).cards?.slide?.auto
    ).toBe(3)
  })

  it('템플릿 원래 슬라이드 — 고칠 수 있는 것만, 처음 값은 템플릿대로', async () => {
    expect(parseNativeSlider('slider:auto arrows loop;off:loop')).toEqual({
      can: ['auto', 'arrows', 'loop'],
      off: ['loop'],
    })
    expect(parseNativeSlider('엉뚱')).toBeNull()
    useDesignStore.getState().setNativeSlider({ can: ['auto', 'arrows', 'loop'], off: ['loop'] })
    const onChange = setup('all', {})
    expect(screen.getByTestId('slider-design')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '서서히' })).toBeNull()
    expect(screen.queryByRole('button', { name: '몇 번째인지 점' })).toBeNull()
    expect(screen.queryByText('보이는 카드 수')).toBeNull()
    expect(screen.getByRole('button', { name: '끝나면 처음으로' })).toHaveAttribute(
      'aria-pressed',
      'false'
    )
    await userEvent.click(screen.getByRole('button', { name: '화살표' }))
    expect(onChange.mock.calls.at(-1)![0].cards.slide).toMatchObject({ arrows: false, loop: false })
    // 다른 것을 고르면 풀린다
    useDesignStore.getState().select({ sectionId: SID, field: 'title' }, 'canvas', 'pc', 'title')
    expect(useDesignStore.getState().nativeSlider).toBeNull()
  })
})
