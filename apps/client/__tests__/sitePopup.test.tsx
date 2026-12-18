import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen } from '@testing-library/react'
import type { PublicPopup, PublicSite } from '@/lib/publicSite.types'
import { useEditStore } from '@/lib/editStore'
import { hiddenKey } from '@/lib/usePopupDialog'
import { SitePopup } from '@/components/layout/SitePopup'

const fetchPublicSite = vi.fn<(slug: string) => Promise<PublicSite | null>>()
vi.mock('next/headers', () => ({ headers: async () => new Headers() }))
vi.mock('@/lib/publicSite', () => ({ fetchPublicSite: (slug: string) => fetchPublicSite(slug) }))
vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('NEXT_NOT_FOUND')
  },
}))
// 홈 화면은 팝업이 붙는지만 본다
vi.mock('@/components/edit/EditToolbar', () => ({ EditToolbar: () => null }))
vi.mock('@/components/layout/FloatingButtons', () => ({ FloatingButtons: () => null }))
vi.mock('@/components/layout/Navbar', () => ({ Navbar: () => null }))
vi.mock('@/components/layout/Footer', () => ({ Footer: () => null }))
vi.mock('@/components/analytics/ContentTracker', () => ({ default: () => null }))

import TenantHomePage from '@/app/[tenant_slug]/page'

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

const setReducedMotion = (matches: boolean) => {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }))
}

beforeEach(() => {
  window.localStorage.clear()
  document.body.style.overflow = ''
  setReducedMotion(false)
  useEditStore.setState({ isEditMode: false, isPreview: false })
})

afterEach(() => {
  vi.useRealTimers()
})

describe('테마형 홈페이지 팝업 (T-300)', () => {
  it('지금 보일 팝업만 대화상자로 띄우고, 열린 동안 본문 스크롤을 잠근다', () => {
    render(
      <SitePopup
        tenantSlug="demo"
        popups={[
          popup({ title: '이벤트', link_url: 'https://example.com', new_window: true }),
          popup({ title: '곧 시작', starts_at: iso(HOUR) }),
          popup({ title: '끝남', ends_at: iso(-HOUR) }),
        ]}
      />
    )
    const dialog = screen.getByRole('dialog', { name: '알림 팝업' })
    expect(dialog).toHaveAttribute('aria-modal', 'true')
    const link = screen.getByRole('link', { name: '이벤트' })
    expect(link).toHaveAttribute('href', 'https://example.com')
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', 'noopener noreferrer')
    expect(screen.queryByAltText('곧 시작')).toBeNull()
    expect(screen.queryByAltText('끝남')).toBeNull()
    // 한 장이면 넘기기 · 1 / N 없음
    expect(screen.queryByRole('button', { name: '다음 팝업' })).toBeNull()
    expect(screen.queryByTestId('site-popup-fraction')).toBeNull()
    expect(document.body.style.overflow).toBe('hidden')
    expect(screen.getByRole('button', { name: '닫기' })).toHaveFocus()
  })

  it('닫기 · 배경 · Esc 로 닫히고 스크롤 잠금이 풀린다 (다시 보이지 않게 저장하지는 않음)', () => {
    vi.useFakeTimers()
    const { unmount } = render(<SitePopup tenantSlug="demo" popups={[popup()]} />)
    fireEvent.click(screen.getByRole('button', { name: '닫기' }))
    act(() => {
      vi.advanceTimersByTime(300)
    })
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.body.style.overflow).toBe('')
    expect(window.localStorage.getItem(hiddenKey('demo'))).toBeNull()
    unmount()

    render(<SitePopup tenantSlug="demo" popups={[popup()]} />)
    fireEvent.click(screen.getByTestId('site-popup-bg'))
    act(() => {
      vi.advanceTimersByTime(300)
    })
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('Esc 로 닫는다', () => {
    vi.useFakeTimers()
    render(<SitePopup tenantSlug="demo" popups={[popup()]} />)
    fireEvent.keyDown(document, { key: 'Escape' })
    act(() => {
      vi.advanceTimersByTime(300)
    })
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('오늘 하루 보지 않기 — 바로 닫고 24시간 동안 다시 띄우지 않는다', () => {
    const { unmount } = render(<SitePopup tenantSlug="demo" popups={[popup()]} />)
    fireEvent.click(screen.getByRole('checkbox', { name: '오늘 하루 보지 않기' }))
    const until = Number(window.localStorage.getItem(hiddenKey('demo')))
    expect(until).toBeGreaterThan(Date.now() + 23 * HOUR)
    unmount()

    render(<SitePopup tenantSlug="demo" popups={[popup()]} />)
    expect(screen.queryByRole('dialog')).toBeNull()
    // 다른 사업체는 따로
    render(<SitePopup tenantSlug="other" popups={[popup()]} />)
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it('여러 장이면 좌우로 넘기고 1 / N 을 보여 준다 — 자동으로도 넘어간다', () => {
    vi.useFakeTimers()
    render(
      <SitePopup
        tenantSlug="demo"
        popups={[popup({ title: '첫째' }), popup({ title: '둘째' }), popup({ title: '셋째' })]}
      />
    )
    const fraction = screen.getByTestId('site-popup-fraction')
    expect(fraction).toHaveTextContent('1 / 3')
    expect(screen.getByAltText('첫째').closest('[aria-hidden]')).toHaveAttribute(
      'aria-hidden',
      'false'
    )

    fireEvent.click(screen.getByRole('button', { name: '다음 팝업' }))
    expect(fraction).toHaveTextContent('2 / 3')
    fireEvent.click(screen.getByRole('button', { name: '이전 팝업' }))
    fireEvent.click(screen.getByRole('button', { name: '이전 팝업' }))
    expect(fraction).toHaveTextContent('3 / 3')

    act(() => {
      vi.advanceTimersByTime(4500)
    })
    expect(fraction).toHaveTextContent('1 / 3')

    // 마우스를 올리면 멈춘다
    fireEvent.mouseEnter(screen.getByRole('dialog'))
    act(() => {
      vi.advanceTimersByTime(9000)
    })
    expect(fraction).toHaveTextContent('1 / 3')
  })

  it('움직임 줄이기 설정이면 자동으로 넘기지 않는다', () => {
    setReducedMotion(true)
    vi.useFakeTimers()
    render(
      <SitePopup tenantSlug="demo" popups={[popup({ title: '첫째' }), popup({ title: '둘째' })]} />
    )
    act(() => {
      vi.advanceTimersByTime(9000)
    })
    expect(screen.getByTestId('site-popup-fraction')).toHaveTextContent('1 / 2')
  })

  it('편집 모드에서는 띄우지 않고, 열린 채 편집 모드에 들어가면 닫는다', () => {
    useEditStore.setState({ isEditMode: true })
    const { unmount } = render(<SitePopup tenantSlug="demo" popups={[popup()]} />)
    expect(screen.queryByRole('dialog')).toBeNull()
    unmount()

    useEditStore.setState({ isEditMode: false })
    vi.useFakeTimers()
    render(<SitePopup tenantSlug="demo" popups={[popup()]} />)
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    act(() => {
      useEditStore.setState({ isEditMode: true })
    })
    act(() => {
      vi.advanceTimersByTime(300)
    })
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(window.localStorage.getItem(hiddenKey('demo'))).toBeNull()
  })

  it('보일 팝업이 없으면 아무것도 그리지 않는다', () => {
    const { container } = render(
      <SitePopup tenantSlug="demo" popups={[popup({ ends_at: iso(-HOUR) })]} />
    )
    expect(container).toBeEmptyDOMElement()
    expect(document.body.style.overflow).toBe('')
  })
})

describe('테마형 홈 화면에 팝업 연결 (T-300)', () => {
  it('공개 사이트 데이터의 팝업을 홈에서 띄운다', async () => {
    fetchPublicSite.mockResolvedValue({
      tenant: {
        id: 't',
        slug: 'demo',
        name: '데모',
        template_type: 'HOSPITAL',
        plan_type: 'BASIC',
        custom_domain: null,
      },
      sections: [],
      seo_settings: null,
      sns_settings: null,
      template: { renderer: 'theme', code: 'HOSPITAL_CLEAN' } as PublicSite['template'],
      popups: [popup({ title: '연말 휴진 안내' })],
    })
    render(await TenantHomePage({ params: Promise.resolve({ tenant_slug: 'demo' }) }))
    expect(screen.getByRole('dialog', { name: '알림 팝업' })).toBeInTheDocument()
    expect(screen.getByAltText('연말 휴진 안내')).toBeInTheDocument()
  })
})

describe('SitePopup 사이트 안 링크 (T-350)', () => {
  it('/winter 처럼 넣은 주소는 이 사이트 주소로', () => {
    render(
      <SitePopup tenantSlug="demo" popups={[popup({ title: '겨울 메뉴', link_url: '/winter' })]} />
    )
    expect(screen.getByRole('link', { name: '겨울 메뉴' })).toHaveAttribute('href', '/demo/winter')
  })
})
