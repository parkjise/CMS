import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import type { PublicPopup } from '@/lib/publicSite.types'
import { groupPopups, mobileModeOf, popupFloatingKey, separateOnPc } from '@/lib/popupLayout'
import { useDesignCanvas } from '@/lib/designCanvas'
import { floatingElementOf } from '@/lib/floatingDrag'

// 팝업 위치 · 크기 · 휴대폰 시트 (T-381, 스튜디오 기획 5.3)

vi.mock('swiper', () => ({
  default: class {
    destroy = vi.fn()
  },
}))
vi.mock('swiper/modules', () => ({ EffectCreative: {}, EffectFade: {}, A11y: {}, Autoplay: {}, Pagination: {} }))

import { MainPopup } from '@/templates/shared/popup/MainPopup'
import { SitePopup } from '@/components/layout/SitePopup'

const LEFT_TOP = { x_edge: 'left', x: 40, x_unit: 'px', y_edge: 'top', y: 80, y_unit: 'px' } as const

const popup = (id: string, layout: PublicPopup['layout'] = null): PublicPopup => ({
  id,
  title: `팝업 ${id}`,
  image_url: `/${id}.webp`,
  link_url: null,
  new_window: false,
  starts_at: null,
  ends_at: null,
  layout,
})

let narrow = false
beforeEach(() => {
  narrow = false
  window.localStorage.clear()
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: query.includes('max-width') ? narrow : false,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }))
  useDesignCanvas.setState({ active: false, popupId: null })
})
afterEach(cleanup)

describe('계산', () => {
  it('아무것도 안 바꿨으면 예전처럼 창 하나', () => {
    expect(separateOnPc([popup('a'), popup('b')])).toBe(false)
    expect(separateOnPc([popup('a', { pc: null, size: 'large', mobile: 'center' })])).toBe(true)
    expect(separateOnPc([popup('a', { pc: LEFT_TOP, size: 'medium', mobile: 'center' })])).toBe(true)
  })

  it('자리를 정한 것 · 가운데 나란히, 크기별 폭', () => {
    const groups = groupPopups(
      [popup('a', { pc: LEFT_TOP, size: 'small', mobile: 'center' }), popup('b', { pc: null, size: 'large', mobile: 'center' })],
      'code'
    )
    expect(groups.placed).toMatchObject([{ popup: { id: 'a' }, pc: LEFT_TOP, width: 300 }])
    expect(groups.centered).toMatchObject([{ popup: { id: 'b' }, width: 480 }])
    expect(groupPopups([popup('c')], 'theme').centered[0].width).toBe(420)
  })

  it('휴대폰은 첫 팝업 값', () => {
    expect(mobileModeOf([popup('a', { pc: null, size: 'medium', mobile: 'sheet' }), popup('b')])).toBe('sheet')
    expect(mobileModeOf([])).toBe('center')
  })
})

describe('코드형 팝업 (MainPopup)', () => {
  it('PC — 팝업마다 따로, 하나 닫으면 그 창만', async () => {
    render(
      <MainPopup
        popups={[popup('a', { pc: LEFT_TOP, size: 'medium', mobile: 'center' }), popup('b')]}
        tenantSlug="demo"
      />
    )
    const placed = document.querySelector(`[data-floating-key="${popupFloatingKey('a')}"]`) as HTMLElement
    expect(placed).toHaveAttribute('data-fe-pc')
    expect(placed.style.getPropertyValue('--fe-pc-l')).toBe('40px')
    expect(screen.getByTestId('main-popup-row')).toContainElement(screen.getByRole('dialog', { name: '알림 팝업 팝업 b' }))
    fireEvent.click(screen.getAllByRole('button', { name: '닫기' })[0])
    expect(screen.getAllByRole('dialog')).toHaveLength(1)
  })

  it('휴대폰 — 창 하나, 아래 시트', () => {
    narrow = true
    render(<MainPopup popups={[popup('a', { pc: LEFT_TOP, size: 'large', mobile: 'sheet' })]} tenantSlug="demo" />)
    expect(screen.getByRole('dialog', { name: '알림 팝업' })).toHaveClass('main-popup-wrap--sheet')
  })

  it('스튜디오 캔버스 — 저절로 안 뜨고, 고른 팝업만 배경 없이 (기간 밖이어도)', () => {
    useDesignCanvas.setState({ active: true, popupId: null })
    const old = popup('old')
    old.ends_at = '2000-01-01T00:00:00Z'
    const { container } = render(<MainPopup popups={[popup('a'), old]} tenantSlug="demo" />)
    expect(screen.queryByRole('dialog')).toBeNull()
    act(() => useDesignCanvas.getState().showPopup('old'))
    expect(screen.getByRole('dialog', { name: '알림 팝업 팝업 old' })).toBeInTheDocument()
    expect(container.querySelector('.main-popup-bg')).toBeNull()
    // 가운데 줄 안 팝업도 끌 수 있다
    const target = screen.getByRole('img', { name: '팝업 old' })
    expect(floatingElementOf(target, window)?.getAttribute('data-floating-key')).toBe('popup:old')
  })
})

describe('테마형 팝업 (SitePopup)', () => {
  it('PC — 자리 · 크기를 바꾸면 따로', () => {
    render(
      <SitePopup popups={[popup('a', { pc: LEFT_TOP, size: 'large', mobile: 'center' }), popup('b')]} tenantSlug="demo" />
    )
    expect(screen.getAllByRole('dialog')).toHaveLength(2)
    const placed = document.querySelector('[data-floating-key="popup:a"]') as HTMLElement
    expect(placed.style.getPropertyValue('--fe-pc-t')).toBe('80px')
    expect(screen.getByTestId('site-popup-row')).toBeInTheDocument()
  })

  it('안 바꿨으면 예전 그대로 · 휴대폰 시트', () => {
    narrow = true
    render(<SitePopup popups={[popup('a', { pc: null, size: 'medium', mobile: 'sheet' }), popup('b')]} tenantSlug="demo" />)
    const dialog = screen.getByRole('dialog', { name: '알림 팝업' })
    expect(dialog.className).toContain('max-md:bottom-0')
    expect(screen.getByTestId('site-popup-fraction')).toHaveTextContent('1 / 2')
  })
})
