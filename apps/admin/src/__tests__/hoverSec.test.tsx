import { afterEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HoverSec } from '@/components/design/HoverSec'
import { DEFAULT_HOVER, hoverOf, setHover } from '@/lib/fieldHover'
import type { SectionStyle } from '@/lib/styleSchema'
import { useDesignStore } from '@/stores/designStore'

const SID = '11111111-2222-3333-4444-555555555555'

const setup = (style: SectionStyle = {}) => {
  const onChange = vi.fn()
  render(
    <div className="fg-panel">
      <HoverSec
        sectionId={SID}
        path="cta"
        name="버튼"
        sectionLabel="메인 비주얼"
        style={style}
        onChange={onChange}
      />
    </div>
  )
  return onChange
}

describe('마우스 올렸을 때 값 (T-410)', () => {
  it('읽기 · 바꾸기 · 빼기 — 다 빼면 hover 칸째 뺀다, 범위 밖은 끝값', () => {
    const one = setHover({ pc: { paddingTop: 40 } }, 'cta', DEFAULT_HOVER)
    expect(one.hover?.cta).toEqual({ lift: 6, scale: 102, shadow: true, darken: 8 })
    expect(setHover(one, 'cta', null)).toEqual({ pc: { paddingTop: 40 } })
    expect(
      hoverOf({ hover: { cta: { lift: 99, scale: 50, shadow: true, darken: 8 } } }, 'cta')
    ).toEqual({
      lift: 40,
      scale: 100,
      shadow: true,
      darken: 8,
    })
    expect(hoverOf({}, 'cta')).toBeNull()
  })
})

describe('마우스 올렸을 때 칸 (T-410)', () => {
  afterEach(() => useDesignStore.getState().reset())

  it('없으면 안내 · ＋ 로 켜면 처음 값으로 넣고 판에서 바로 올렸을 때 보기', async () => {
    const onChange = setup()
    expect(screen.getByText(/없음 — ＋ 를 누르면/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: '마우스 올렸을 때 넣기' }))
    expect(onChange).toHaveBeenCalledWith(
      { hover: { cta: DEFAULT_HOVER } },
      'hover.cta',
      '메인 비주얼 · 버튼 마우스 올렸을 때 넣기'
    )
    expect(useDesignStore.getState().hoverView).toEqual({ sectionId: SID, field: 'cta' })
  })

  it('값 바꾸기 · 그림자 · 판 보기 끄기 · － 로 빼기', async () => {
    useDesignStore.getState().setHoverView({ sectionId: SID, field: 'cta' })
    const onChange = setup({ hover: { cta: { ...DEFAULT_HOVER } } })
    expect(screen.getByRole('button', { name: '올렸을 때 보기' })).toHaveAttribute(
      'aria-pressed',
      'true'
    )
    fireEvent.change(screen.getByLabelText('떠오르기'), { target: { value: '12' } })
    fireEvent.blur(screen.getByLabelText('떠오르기'))
    expect(onChange).toHaveBeenLastCalledWith(
      { hover: { cta: { ...DEFAULT_HOVER, lift: 12 } } },
      'hover.cta',
      '메인 비주얼 · 버튼 마우스 올렸을 때 떠오르기'
    )
    fireEvent.change(screen.getByLabelText('색 진하게 막대'), { target: { value: '20' } })
    expect(onChange).toHaveBeenLastCalledWith(
      { hover: { cta: { ...DEFAULT_HOVER, darken: 20 } } },
      'hover.cta',
      '메인 비주얼 · 버튼 마우스 올렸을 때 색 진하게'
    )
    await userEvent.click(screen.getByRole('button', { name: '그림자 생기기' }))
    expect(onChange).toHaveBeenLastCalledWith(
      { hover: { cta: { ...DEFAULT_HOVER, shadow: false } } },
      'hover.cta',
      '메인 비주얼 · 버튼 마우스 올렸을 때 그림자'
    )
    await userEvent.click(screen.getByRole('button', { name: '평소 모양' }))
    expect(useDesignStore.getState().hoverView).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: '마우스 올렸을 때 빼기' }))
    expect(onChange).toHaveBeenLastCalledWith(
      {},
      'hover.cta',
      '메인 비주얼 · 버튼 마우스 올렸을 때 빼기'
    )
  })

  it('스크롤 효과가 있으면 떠오르기 · 커지기는 안 된다고 알려 준다', () => {
    setup({
      hover: { cta: { ...DEFAULT_HOVER } },
      anim: { cta: { kind: 'scroll', sfx: 'parallax' } },
    })
    expect(screen.getByText(/스크롤 효과가 있어 떠오르기 · 커지기는 안 돼요/)).toBeInTheDocument()
  })

  it('다른 것을 고르면 판 보기가 꺼진다', () => {
    useDesignStore.getState().setHoverView({ sectionId: SID, field: 'cta' })
    useDesignStore.getState().select({ sectionId: SID, field: 'title' })
    expect(useDesignStore.getState().hoverView).toBeNull()
  })
})
