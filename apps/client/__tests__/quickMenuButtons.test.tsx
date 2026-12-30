import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import type { QuickMenuConfig } from '@cms/types'
import { quickButtons, quickMenuPlacement } from '@/lib/floatingLayout'
import { QuickMenu as DynaQuickMenu } from '@/templates/dyna/components/QuickMenu'
import { QuickMenu as LumaQuickMenu } from '@/templates/luma/components/QuickMenu'
import { act } from '@testing-library/react'
import { CONSULT_OPEN_EVENT } from '@/lib/elementLinks'

// 퀵메뉴 버튼 고르기 · 순서 · 방향 (T-380b, 스튜디오 기획 5.2)

vi.mock('@/lib/api', () => ({ publicApi: { post: vi.fn().mockResolvedValue({}) } }))
vi.mock('@/lib/recaptcha', () => ({ executeRecaptcha: vi.fn().mockResolvedValue(null) }))

beforeAll(() => {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: false,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }))
})
afterEach(cleanup)

const ctx = {
  toPage: (key: string) => `/shop/${key}`,
  phone: '02-123-4567',
  kakaoUrl: 'https://pf.kakao.com/_a',
  locationHref: '/shop/about-location',
}

const config = (buttons: QuickMenuConfig['buttons'], direction: QuickMenuConfig['direction'] = 'vertical') => ({
  direction,
  buttons,
})

describe('고른 버튼 → 그릴 버튼', () => {
  it('고른 값이 없으면 null — 템플릿 기본 구성', () => {
    expect(quickButtons(null, ctx)).toBeNull()
    expect(quickButtons(config([]), ctx)).toBeNull()
  })

  it('순서 그대로, 이름 · 주소를 채운다', () => {
    const out = quickButtons(
      config([
        { key: 'reserve', href: 'page:reservation' },
        { key: 'consult', label: '상담' },
        { key: 'call' },
        { key: 'kakao' },
        { key: 'link', label: '블로그', href: 'https://blog.example.com' },
        { key: 'location' },
        { key: 'top' },
      ]),
      { ...ctx, labels: { location: '오시는길' } },
    )
    expect(out).toEqual([
      { key: 'reserve', label: '예약', href: '/shop/reservation', external: false },
      { key: 'consult', label: '상담' },
      { key: 'call', label: '전화', href: 'tel:021234567' },
      { key: 'kakao', label: '카카오톡', href: 'https://pf.kakao.com/_a', external: true },
      { key: 'link', label: '블로그', href: 'https://blog.example.com', external: true },
      { key: 'location', label: '오시는길', href: '/shop/about-location', external: false },
      { key: 'top', label: '맨 위로' },
    ])
  })

  it('전화번호 · 카카오 주소가 없으면 그 버튼은 뺀다', () => {
    const out = quickButtons(config([{ key: 'call' }, { key: 'kakao' }, { key: 'top' }]), {
      toPage: ctx.toPage,
    })
    expect(out?.map((b) => b.key)).toEqual(['top'])
  })

  it('템플릿에 넘길 값', () => {
    const placement = quickMenuPlacement(
      { grouped: true, items: {}, consult_link: null, quick_menu: config([{ key: 'top' }], 'horizontal') },
      'home',
      ctx,
    )
    expect(placement.direction).toBe('horizontal')
    expect(placement.buttons).toEqual([{ key: 'top', label: '맨 위로' }])
    expect(quickMenuPlacement(null, 'home', ctx).buttons).toBeNull()
  })
})

const resolved = (buttons: QuickMenuConfig['buttons']) => quickButtons(config(buttons), ctx)

describe('다이나 퀵메뉴', () => {
  it('고른 버튼만 순서대로 — 원래 퀵메뉴 펼침은 없다', () => {
    const { container } = render(
      <DynaQuickMenu
        tenantSlug="demo"
        links={[]}
        locationHref="/x"
        placement={{
          buttons: resolved([{ key: 'call' }, { key: 'consult' }, { key: 'top' }]),
          direction: 'horizontal',
        }}
      />,
    )
    const rail = container.querySelector('.quick-menu__rail') as HTMLElement
    const names = [...rail.children].map((el) => el.textContent?.trim() || el.getAttribute('aria-label'))
    expect(names).toEqual(['전화', '간편상담', '맨 위로'])
    expect(within(rail).getByRole('link', { name: '전화' })).toHaveAttribute('href', 'tel:021234567')
    expect(screen.queryByRole('button', { name: /퀵메뉴/ })).toBeNull()
    expect(container.querySelector('.quick-menu')).toHaveClass('quick-menu--row')
    // 상담은 원래 간편상담 창을 연다
    fireEvent.click(within(rail).getByRole('button', { name: /간편상담/ }))
    expect(screen.getByRole('dialog', { hidden: true })).toHaveClass('quick-menu__panel--open')
  })

  it('고른 값이 없으면 원래 구성', () => {
    render(<DynaQuickMenu tenantSlug="demo" links={[]} locationHref="/x" />)
    expect(screen.getByRole('button', { name: /퀵메뉴/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '페이지 맨 위로' })).toBeInTheDocument()
  })

  it('외부 링크는 새 창', () => {
    render(
      <DynaQuickMenu
        tenantSlug="demo"
        links={[]}
        locationHref="/x"
        placement={{ buttons: resolved([{ key: 'link', label: '블로그', href: 'https://blog.example.com' }]) }}
      />,
    )
    expect(screen.getByRole('link', { name: /블로그/ })).toHaveAttribute('target', '_blank')
  })
})

describe('루마 퀵메뉴', () => {
  it('고른 순서대로 — 간편예약이 가운데여도, TOP 을 빼면 없다', () => {
    const { container } = render(
      <LumaQuickMenu
        tenantSlug="demo"
        links={[]}
        topics={[]}
        placement={{
          buttons: quickButtons(config([{ key: 'location' }, { key: 'consult' }, { key: 'call' }]), {
            ...ctx,
            labels: { consult: '간편예약', location: '오시는길' },
          }),
          direction: 'horizontal',
        }}
      />,
    )
    const items = [...container.querySelectorAll('.luma-float-quick__item')].map((li) => li.textContent?.trim())
    expect(items).toEqual(['오시는길', '간편예약', '전화'])
    expect(container.querySelector('.luma-float-quick__top')).toBeNull()
    expect(container.querySelector('.luma-float-quick')).toHaveClass('luma-float-quick--row')
  })

  it('고른 값이 없으면 원래 구성 (간편예약 · 링크 · TOP)', () => {
    const { container } = render(
      <LumaQuickMenu
        tenantSlug="demo"
        links={[{ key: 'location', href: '/x', label: '오시는길' }]}
        topics={[]}
      />,
    )
    const items = [...container.querySelectorAll('.luma-float-quick__item')].map((li) => li.textContent?.trim())
    expect(items).toEqual(['간편예약', '오시는길'])
    expect(container.querySelector('.luma-float-quick__top')).not.toBeNull()
  })
})

describe('간편상담 열기 링크 (T-417)', () => {
  const open = () => {
    let handled = false
    act(() => {
      handled = !window.dispatchEvent(new CustomEvent(CONSULT_OPEN_EVENT, { cancelable: true }))
    })
    return handled
  }

  it('다이나 — 링크로 간편상담 창이 열린다', () => {
    render(<DynaQuickMenu tenantSlug="demo" links={[]} locationHref="/x" />)
    expect(open()).toBe(true)
    expect(screen.getByRole('dialog', { hidden: true })).toHaveClass('quick-menu__panel--open')
  })

  it('루마 — 링크로 간편예약 창이 열린다', () => {
    const { container } = render(<LumaQuickMenu tenantSlug="demo" links={[]} topics={[]} />)
    expect(open()).toBe(true)
    expect(container.querySelector('.luma-consult-panel')).toHaveClass('is-open')
  })

  it('퀵메뉴가 없으면 아무도 열지 않는다 (문의 페이지로 간다)', () => {
    expect(open()).toBe(false)
  })
})
