import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { act, cleanup, render, screen } from '@testing-library/react'
import type { FloatingItem, FloatingLayout, FloatingPlacement } from '@cms/types'
import { FloatingButtons } from '@/components/layout/FloatingButtons'
import { useClientAuthStore } from '@/lib/authStore'
import {
  arrangeFloating,
  consultHref,
  floatingAttrs,
  floatingConfig,
  hiddenOn,
  mobileOnly,
  pcOnly,
  placementVars,
} from '@/lib/floatingLayout'
import { QuickMenu as DynaQuickMenu } from '@/templates/dyna/components/QuickMenu'
import { QuickMenu as LumaQuickMenu } from '@/templates/luma/components/QuickMenu'

// 떠 있는 요소를 저장한 자리대로 (T-380a, 스튜디오 기획 5.1 · 5.4)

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

afterEach(() => {
  cleanup()
  useClientAuthStore.setState({ isLoggedIn: false, isInitialized: false, user: null })
})

const at = (over: Partial<FloatingPlacement> = {}): FloatingPlacement => ({
  x_edge: 'right',
  x: 24,
  x_unit: 'px',
  y_edge: 'top',
  y: 40,
  y_unit: '%',
  ...over,
})
const item = (over: Partial<FloatingItem> = {}): FloatingItem => ({ pc: null, mobile: null, hidden_pages: [], ...over })
const layout = (over: Partial<FloatingLayout> = {}): FloatingLayout => ({
  grouped: true,
  items: {},
  consult_link: null,
  ...over,
})
const config = (l: FloatingLayout, extra = {}) => ({ layout: l, pageKey: 'home', phone: '02-123-4567', pageBase: '/shop', ...extra })

describe('자리 → CSS 변수', () => {
  it('오른쪽에서 24px · 위에서 40%', () => {
    expect(placementVars(at(), 'pc')).toEqual({
      '--fe-pc-l': 'auto',
      '--fe-pc-r': '24px',
      '--fe-pc-tx': '0px',
      '--fe-pc-t': '40%',
      '--fe-pc-b': 'auto',
      '--fe-pc-ty': '0px',
    })
  })

  it('가운데 · 세로 가운데는 50% 에서 반만큼 당긴다', () => {
    const vars = placementVars(at({ x_edge: 'center', y_edge: 'middle' }), 'm')
    expect(vars['--fe-m-l']).toBe('50%')
    expect(vars['--fe-m-tx']).toBe('-50%')
    expect(vars['--fe-m-t']).toBe('50%')
    expect(vars['--fe-m-ty']).toBe('-50%')
  })

  it('저장한 자리가 없으면 속성을 붙이지 않는다 (템플릿 기본 자리)', () => {
    expect(floatingAttrs(null)).toEqual({})
    expect(floatingAttrs(item())).toEqual({})
    const attrs = floatingAttrs(item({ mobile: at({ y_edge: 'bottom', y: 16, y_unit: 'px' }) }))
    expect(attrs['data-fe-m']).toBe('')
    expect(attrs['data-fe-pc']).toBeUndefined()
  })

  it('퀵메뉴는 PC · 휴대폰 자리를 따로 붙일 수 있다', () => {
    const both = item({ pc: at(), mobile: at() })
    expect(pcOnly(both)['data-fe-m']).toBeUndefined()
    expect(pcOnly(both)['data-fe-pc']).toBe('')
    expect(mobileOnly(both)['data-fe-pc']).toBeUndefined()
  })

  it('페이지마다 숨기기 · 상담 링크', () => {
    expect(hiddenOn(item({ hidden_pages: ['about'] }), 'about')).toBe(true)
    expect(hiddenOn(item({ hidden_pages: ['about'] }), 'home')).toBe(false)
    const toPage = (key: string) => `/shop/${key}`
    expect(consultHref(layout({ consult_link: 'page:consult' }), toPage)).toBe('/shop/consult')
    expect(consultHref(layout({ consult_link: 'https://booking.example.com' }), toPage)).toBe(
      'https://booking.example.com',
    )
    expect(consultHref(layout(), toPage)).toBeNull()
    expect(floatingConfig({ site_settings: null }, 'home', '')).toEqual({
      layout: null,
      pageKey: 'home',
      phone: null,
      pageBase: '',
    })
  })
})

describe('화면 밖 · 겹침 비키기', () => {
  const view = { w: 390, h: 800 }

  it('화면 밖으로 나가면 안쪽으로 당긴다', () => {
    const [n] = arrangeFloating([{ x: 370, y: 790, w: 48, h: 48 }], view)
    expect(n).toEqual({ dx: 390 - 8 - 48 - 370, dy: 800 - 8 - 48 - 790 })
  })

  it('겹치면 가장 가까운 빈자리로 — 앞 요소는 그대로', () => {
    const nudges = arrangeFloating(
      [
        { x: 300, y: 600, w: 60, h: 120 },
        { x: 300, y: 650, w: 60, h: 60 },
      ],
      view,
    )
    expect(nudges[0]).toEqual({ dx: 0, dy: 0 })
    // 위 118 · 아래 78 · 왼쪽 68 — 가장 덜 움직이는 왼쪽 (300 - 60 - 8 = 232)
    expect(nudges[1]).toEqual({ dx: 232 - 300, dy: 0 })
  })

  it('옮기지 않는 요소(편집 모드 버튼)가 뒤에 있어도 다른 요소가 비켜 간다', () => {
    const nudges = arrangeFloating(
      [
        { x: 300, y: 700, w: 60, h: 60 },
        { x: 300, y: 700, w: 60, h: 60, fixed: true },
      ],
      view,
    )
    expect(nudges[1]).toEqual({ dx: 0, dy: 0 })
    expect(nudges[0].dy).toBe(700 - 60 - 8 - 700)
  })

  it('여러 화면 폭에서 서로 겹치지 않고 화면 안에 있다', () => {
    for (const w of [320, 390, 768, 1200]) {
      const boxes = [
        { x: w - 72, y: 500, w: 64, h: 220 },
        { x: w - 60, y: 680, w: 48, h: 104 },
        { x: w - 200, y: 740, w: 48, h: 48 },
      ]
      const nudges = arrangeFloating(boxes, { w, h: 800 })
      const moved = boxes.map((b, i) => ({ ...b, x: b.x + nudges[i].dx, y: b.y + nudges[i].dy }))
      for (const b of moved) {
        expect(b.x).toBeGreaterThanOrEqual(8)
        expect(b.x + b.w).toBeLessThanOrEqual(w - 8)
        expect(b.y + b.h).toBeLessThanOrEqual(800 - 8)
      }
      for (let i = 0; i < moved.length; i += 1)
        for (let j = 0; j < i; j += 1) {
          const [a, b] = [moved[i], moved[j]]
          const hit = a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h
          expect(hit, `${w}px ${i}·${j}`).toBe(false)
        }
    }
  })
})

describe('떠 있는 버튼 (저장한 자리)', () => {
  it('저장한 값이 없으면 예전 그대로', () => {
    render(<FloatingButtons tenantSlug="shop" kakaoUrl="https://pf.kakao.com/_a" floating={config(null as never)} />)
    const group = screen.getByTestId('floating-buttons')
    expect(group).not.toHaveAttribute('data-floating')
    expect(group).not.toHaveAttribute('data-fe-pc')
  })

  it('묶음 자리 · 전화 · 상담 버튼을 켠다', () => {
    const l = layout({
      items: { buttons: item({ pc: at() }), call: item({ enabled: true }), consult: item({ enabled: true }) },
      consult_link: 'page:consult',
    })
    render(<FloatingButtons tenantSlug="shop" kakaoUrl="https://pf.kakao.com/_a" floating={config(l)} />)
    const group = screen.getByTestId('floating-buttons')
    expect(group).toHaveAttribute('data-fe-pc', '')
    expect(group).toHaveAttribute('data-floating', '')
    expect(group.style.getPropertyValue('--fe-pc-r')).toBe('24px')
    expect(screen.getByRole('link', { name: '전화 걸기' })).toHaveAttribute('href', 'tel:021234567')
    expect(screen.getByRole('link', { name: '상담 · 예약' })).toHaveAttribute('href', '/shop/consult')
    expect(group).toContainElement(screen.getByRole('link', { name: '카카오톡 채널' }))
  })

  it('전화번호 · 상담 링크가 없으면 켜도 그리지 않는다', () => {
    const l = layout({ items: { call: item({ enabled: true }), consult: item({ enabled: true }) } })
    render(<FloatingButtons tenantSlug="shop" kakaoUrl={null} floating={config(l, { phone: null })} />)
    expect(screen.queryByRole('link', { name: '전화 걸기' })).toBeNull()
    expect(screen.queryByRole('link', { name: /상담/ })).toBeNull()
  })

  it('외부 상담 주소는 새 창', () => {
    const l = layout({ items: { consult: item({ enabled: true }) }, consult_link: 'https://booking.example.com' })
    render(<FloatingButtons tenantSlug="shop" kakaoUrl={null} floating={config(l)} />)
    const link = screen.getByRole('link', { name: '상담 · 예약 (새 창)' })
    expect(link).toHaveAttribute('target', '_blank')
  })

  it('카카오를 끄거나 이 페이지에서 숨긴다', () => {
    const off = layout({ items: { kakao: item({ enabled: false }) } })
    render(<FloatingButtons tenantSlug="shop" kakaoUrl="https://pf.kakao.com/_a" floating={config(off)} />)
    expect(screen.queryByRole('link', { name: '카카오톡 채널' })).toBeNull()
    cleanup()
    const hidden = layout({ items: { buttons: item({ hidden_pages: ['about'] }) } })
    render(
      <FloatingButtons
        tenantSlug="shop"
        kakaoUrl="https://pf.kakao.com/_a"
        floating={config(hidden, { pageKey: 'about' })}
      />,
    )
    expect(screen.queryByRole('link', { name: '카카오톡 채널' })).toBeNull()
  })

  it('묶음을 풀면 버튼마다 따로 놓고, 편집 모드 버튼은 기본 자리에 남는다', () => {
    act(() => {
      useClientAuthStore.setState({
        isLoggedIn: true,
        isInitialized: true,
        user: { id: 'u', email: 'a@b.c', role: 'TENANT_ADMIN', tenant_id: 't' } as never,
      })
    })
    const l = layout({
      grouped: false,
      items: { kakao: item({ pc: at({ x_edge: 'left', x: 16 }) }), call: item({ enabled: true, mobile: at() }) },
    })
    render(<FloatingButtons tenantSlug="shop" kakaoUrl="https://pf.kakao.com/_a" floating={config(l)} />)
    const kakao = screen.getByTestId('floating-kakao')
    expect(kakao.style.getPropertyValue('--fe-pc-l')).toBe('16px')
    expect(screen.getByTestId('floating-call')).toHaveAttribute('data-fe-m', '')
    const edit = screen.getByTestId('floating-edit')
    expect(edit).toHaveAttribute('data-floating', 'fixed')
    expect(edit).not.toHaveAttribute('data-fe-pc')
    expect(edit).toContainElement(screen.getByRole('button', { name: '편집 모드' }))
  })
})

describe('퀵메뉴 (저장한 자리)', () => {
  it('다이나 — PC 는 퀵메뉴 전체, 휴대폰은 버튼 줄에 자리를 붙이고 창은 안쪽으로', () => {
    const { container } = render(
      <DynaQuickMenu
        tenantSlug="demo"
        links={[]}
        locationHref="/demo/about-location"
        placement={{ item: item({ pc: at({ x_edge: 'left', x: 20 }), mobile: at() }), pageKey: 'home' }}
      />,
    )
    const aside = container.querySelector('.quick-menu') as HTMLElement
    expect(aside).toHaveAttribute('data-fe-pc', '')
    expect(aside).not.toHaveAttribute('data-fe-m')
    expect(aside).toHaveAttribute('data-fe-x', 'left')
    // 위에서 40% — 창은 그대로 위로 연다 (아래로 열면 화면 밖)
    expect(aside).not.toHaveAttribute('data-fe-y')
    const rail = container.querySelector('.quick-menu__rail') as HTMLElement
    expect(rail).toHaveAttribute('data-fe-m', '')
    expect(rail).not.toHaveAttribute('data-fe-pc')
  })

  it('다이나 — 맨 위 가까이 놓으면 창을 아래로 연다', () => {
    const { container } = render(
      <DynaQuickMenu
        tenantSlug="demo"
        links={[]}
        locationHref="/x"
        placement={{ item: item({ pc: at({ y: 120, y_unit: 'px' }) }) }}
      />,
    )
    expect(container.querySelector('.quick-menu')).toHaveAttribute('data-fe-y', 'top')
  })

  it('다이나 · 루마 — 숨긴 페이지에서는 그리지 않는다', () => {
    const placement = { item: item({ hidden_pages: ['notice'] }), pageKey: 'notice' }
    const { container } = render(
      <>
        <DynaQuickMenu tenantSlug="demo" links={[]} locationHref="/x" placement={placement} />
        <LumaQuickMenu tenantSlug="demo" links={[]} topics={[]} placement={placement} />
      </>,
    )
    expect(container.querySelector('.quick-menu')).toBeNull()
    expect(container.querySelector('.luma-float-quick')).toBeNull()
  })

  it('루마 — 저장한 자리를 퀵메뉴에 붙인다', () => {
    const { container } = render(
      <LumaQuickMenu tenantSlug="demo" links={[]} topics={[]} placement={{ item: item({ pc: at() }) }} />,
    )
    const aside = container.querySelector('.luma-float-quick') as HTMLElement
    expect(aside).toHaveAttribute('data-fe-pc', '')
    expect(aside).toHaveAttribute('data-floating', '')
  })
})
