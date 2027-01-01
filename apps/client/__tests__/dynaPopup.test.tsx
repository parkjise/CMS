import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen } from '@testing-library/react'
import type { PublicPopup } from '@/lib/publicSite.types'
import { livePopups } from '@/lib/publicSite.types'
import { useEditStore } from '@/lib/editStore'

// 넘기기 라이브러리는 만든 수 · 멈춤만 본다
const swipers: { autoplay: { stop: ReturnType<typeof vi.fn>; start: ReturnType<typeof vi.fn> } }[] = []
vi.mock('swiper', () => ({
  default: class {
    destroy = vi.fn()
    slides: HTMLElement[] = []
    allowTouchMove = true
    autoplay = { running: true, start: vi.fn(), stop: vi.fn() }
    constructor() {
      swipers.push(this)
    }
  },
}))
vi.mock('swiper/modules', () => ({ EffectCreative: {}, EffectFade: {}, A11y: {}, Autoplay: {}, Navigation: {}, Pagination: {} }))
vi.mock('gsap', () => ({ gsap: { fromTo: vi.fn() } }))

import { MainPopup, hiddenKey } from '@/templates/shared/popup/MainPopup'
import { HeroSlider } from '@/templates/dyna/components/sections/HeroSlider'
import { popupGate } from '@/templates/shared/popup/popupGate'

const HOUR = 60 * 60 * 1000
const iso = (offset: number) => new Date(Date.now() + offset).toISOString()

const popup = (over: Partial<PublicPopup> = {}): PublicPopup => ({
  id: over.title ?? 'p1',
  title: '겨울 이벤트',
  image_url: '/popup.webp',
  link_url: null,
  new_window: false,
  starts_at: null,
  ends_at: null,
  ...over,
})

beforeAll(() => {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: false,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }))
})

beforeEach(() => {
  window.localStorage.clear()
  swipers.length = 0
  useEditStore.setState({ isEditMode: false, isPreview: false })
})

afterEach(() => {
  vi.useRealTimers()
})

describe('livePopups (T-299)', () => {
  it('노출 기간 안의 팝업만 — 비운 시각은 제한 없음', () => {
    const now = Date.now()
    const list = [
      popup({ title: '항상' }),
      popup({ title: '지금', starts_at: iso(-HOUR), ends_at: iso(HOUR) }),
      popup({ title: '곧', starts_at: iso(HOUR) }),
      popup({ title: '끝남', ends_at: iso(-HOUR) }),
    ]
    expect(livePopups(list, now).map((p) => p.title)).toEqual(['항상', '지금'])
  })
})

describe('dyna 메인 팝업 (T-299)', () => {
  it('지금 보일 팝업을 대화상자로 띄우고, 열린 동안 본문 스크롤 · 메인 슬라이드를 멈춘다', () => {
    render(
      <MainPopup
        tenantSlug="demo"
        popups={[
          popup({ title: '이벤트', link_url: 'https://example.com', new_window: true }),
          popup({ title: '곧 시작', starts_at: iso(HOUR) }),
        ]}
      />,
    )
    const dialog = screen.getByRole('dialog', { name: '알림 팝업' })
    expect(dialog).toHaveAttribute('aria-modal', 'true')
    const link = screen.getByRole('link', { name: '이벤트' })
    expect(link).toHaveAttribute('href', 'https://example.com')
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', 'noopener noreferrer')
    expect(screen.queryByAltText('곧 시작')).toBeNull()
    // 한 장이면 넘기기 · 1 / N 표시 없음
    expect(swipers).toHaveLength(0)
    expect(dialog.querySelector('.swiper-pagination')).toBeNull()
    expect(document.body.style.overflow).toBe('hidden')
    expect(popupGate.isOpen()).toBe(true)
    expect(screen.getByRole('button', { name: '닫기' })).toHaveFocus()

    vi.useFakeTimers()
    fireEvent.click(screen.getByRole('button', { name: '닫기' }))
    act(() => {
      vi.advanceTimersByTime(300)
    })
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.body.style.overflow).toBe('')
    expect(popupGate.isOpen()).toBe(false)
    // 그냥 닫으면 다음 방문에 다시 보인다
    expect(window.localStorage.getItem(hiddenKey('demo'))).toBeNull()
  })

  it('두 장 이상이면 넘기기와 1 / N 표시', () => {
    const { container } = render(
      <MainPopup tenantSlug="demo" popups={[popup({ title: '하나' }), popup({ title: '둘' })]} />,
    )
    expect(swipers).toHaveLength(1)
    expect(container.ownerDocument.querySelector('.main-popup-close-wrap .swiper-pagination')).not.toBeNull()
    expect(screen.getByAltText('하나')).toBeInTheDocument()
    expect(screen.getByAltText('둘')).toBeInTheDocument()
  })

  it('오늘 하루 보지 않기 — 바로 닫고 24시간 동안 다시 띄우지 않는다 (사업체마다)', () => {
    const { unmount } = render(<MainPopup tenantSlug="demo" popups={[popup()]} />)
    fireEvent.click(screen.getByRole('checkbox', { name: '오늘 하루 보지 않기' }))
    const until = Number(window.localStorage.getItem(hiddenKey('demo')))
    expect(until).toBeGreaterThan(Date.now() + 23 * HOUR)
    unmount()

    render(<MainPopup tenantSlug="demo" popups={[popup()]} />)
    expect(screen.queryByRole('dialog')).toBeNull()
    // 다른 사업체 사이트는 따로
    render(<MainPopup tenantSlug="other" popups={[popup()]} />)
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it('Esc · 배경을 누르면 닫는다', () => {
    const { container, unmount } = render(<MainPopup tenantSlug="demo" popups={[popup()]} />)
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(container.ownerDocument.querySelector('.main-popup-wrap')).not.toHaveClass('is-visible')
    unmount()

    render(<MainPopup tenantSlug="demo2" popups={[popup()]} />)
    fireEvent.click(document.querySelector('.main-popup-bg') as Element)
    expect(document.querySelector('.main-popup-wrap')).not.toHaveClass('is-visible')
  })

  it('편집 모드에서는 띄우지 않는다', () => {
    useEditStore.setState({ isEditMode: true, isPreview: false })
    render(<MainPopup tenantSlug="demo" popups={[popup()]} />)
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('보일 팝업이 없으면 아무것도 그리지 않는다', () => {
    const { container } = render(
      <MainPopup tenantSlug="demo" popups={[popup({ ends_at: iso(-HOUR) })]} />,
    )
    expect(container).toBeEmptyDOMElement()
    expect(popupGate.isOpen()).toBe(false)
  })
})

describe('메인 슬라이드와 팝업 (T-299)', () => {
  const heroSection = {
    id: 'hero',
    section_type: 'HERO_SLIDER',
    label: '메인',
    display_order: 0,
    is_active: true,
    settings: [
      {
        field_key: 'slides',
        field_value: JSON.stringify([{ image_url: '/a.jpg', title: '첫 장' }]),
        value_type: 'JSON' as const,
      },
    ],
  }

  it('팝업이 열리면 자동 넘김을 멈추고, 닫히면 다시 시작한다', () => {
    render(<HeroSlider section={heroSection} editable={false} tenantSlug="demo" />)
    const hero = swipers[0]
    hero.autoplay.start.mockClear()
    act(() => popupGate.set(true))
    expect(hero.autoplay.stop).toHaveBeenCalled()
    act(() => popupGate.set(false))
    expect(hero.autoplay.start).toHaveBeenCalled()
  })

  it('팝업이 먼저 떠 있으면 처음부터 멈춰 있다', () => {
    act(() => popupGate.set(true))
    render(<HeroSlider section={heroSection} editable={false} tenantSlug="demo" />)
    expect(swipers[0].autoplay.stop).toHaveBeenCalled()
    expect(swipers[0].autoplay.start).not.toHaveBeenCalled()
    act(() => popupGate.set(false))
    expect(swipers[0].autoplay.start).toHaveBeenCalled()
  })
})

describe('MainPopup 사이트 안 링크 (T-350)', () => {
  it('/winter 처럼 넣은 주소는 이 사이트 주소로', () => {
    render(<MainPopup tenantSlug="demo" popups={[popup({ title: '겨울 메뉴', link_url: '/winter' })]} />)
    expect(screen.getByRole('link', { name: '겨울 메뉴' })).toHaveAttribute('href', '/demo/winter')
  })
})
