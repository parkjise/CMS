import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import type { PublicSite } from '@/lib/publicSite.types'

const post = vi.fn()
vi.mock('@/lib/api', () => ({ publicApi: { post: (...args: unknown[]) => post(...args) } }))
vi.mock('@/lib/recaptcha', () => ({ executeRecaptcha: vi.fn().mockResolvedValue('token-1') }))

import { restaurantOlivaManifest } from '@/templates/restaurant-oliva/manifest'
import { restaurantOlivaSample } from '@/templates/restaurant-oliva/sample-content'
import { resolvePageSections, resolveSiteInfo } from '@/templates/shared/resolveSections'
import { anchorOf } from '@/templates/restaurant-oliva/components/sub/parts'
import { timeLabel } from '@/templates/restaurant-oliva/components/sub/ReserveBoard'
import RestaurantOlivaTemplate from '@/templates/restaurant-oliva/Template'

beforeAll(() => {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: false,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }))
})

beforeEach(() => post.mockReset())
afterEach(() => window.history.replaceState(null, '', '/'))

const site: PublicSite = {
  member: { enabled: true, reservations: true, social_login: true },
  tenant: {
    id: 't-1',
    slug: 'demo',
    name: '데모 식당',
    template_type: 'RESTAURANT',
    plan_type: 'BASIC',
    custom_domain: null,
  },
  sections: [],
  seo_settings: null,
  sns_settings: null,
  template: null,
}

const layoutsOf = (pageKey: string) =>
  resolvePageSections(restaurantOlivaManifest, restaurantOlivaSample, [], pageKey).map(({ section }) => {
    const s = (k: string) => section.settings.find((x) => x.field_key === k)?.field_value
    const v = s('layout') ?? s('variant') ?? s('board')
    return v ? `${section.section_type}:${v}` : section.section_type
  })

const renderPage = (pageKey: string, info: Record<string, string> = {}, over: Partial<PublicSite> = {}) =>
  render(
    <RestaurantOlivaTemplate
      site={{ ...site, ...over }}
      tenantSlug="demo"
      pageKey={pageKey}
      sections={resolvePageSections(restaurantOlivaManifest, restaurantOlivaSample, [], pageKey)}
      siteInfo={{ ...resolveSiteInfo(restaurantOlivaSample, { ...site, ...over }), ...info }}
      preview={false}
    />,
  )

describe('restaurant-oliva 서브 페이지 구성 (T-304)', () => {
  it('상단 메뉴는 목업 순서 + 소식, 예약은 메뉴 대신 버튼', () => {
    const gnb = restaurantOlivaManifest.pages.filter((p) => p.menu === 'gnb').map((p) => p.key)
    expect(gnb).toEqual(['story', 'menu', 'space', 'location', 'notice'])
    expect(restaurantOlivaManifest.pages.find((p) => p.key === 'reservation')?.menu).toBe('none')
  })

  it('샘플 페이지마다 매니페스트 구성 그대로 — 끝은 예약 안내 · 오시는 길', () => {
    for (const page of restaurantOlivaManifest.pages) {
      const sample = restaurantOlivaSample.pages[page.key] ?? []
      expect(sample.map((s) => s.section_type), page.key).toEqual(page.default_sections)
    }
    expect(layoutsOf('story')).toEqual([
      'SUB_HERO',
      'CONTENT_BLOCK:story-intro',
      'CONTENT_BLOCK:kitchen-story',
      'CONTENT_BLOCK:season-story',
      'CONTENT_BLOCK:story-moments',
      'CONTENT_BLOCK:reservation-cta',
      'MAP',
    ])
    expect(layoutsOf('reservation')).toEqual([
      'SUB_HERO:reservation',
      'BOARD:reservation',
      'CONTENT_BLOCK:booking-steps',
      'CONTENT_BLOCK:visit-faq',
      'MAP',
    ])
  })

  it('샘플은 가상의 연락처 · 공용 이미지 경로만 (실제 동네 · 최상급 없음)', () => {
    const json = JSON.stringify(restaurantOlivaSample.pages)
    expect(json).not.toMatch(/연희|02-332|최고|최상|최초/)
    for (const url of json.match(/"image_url":"[^"]+"/g) ?? []) {
      expect(url).toMatch(/"image_url":"\/templates\/restaurant-oliva\/1\.0\.0\/[a-z-]+\.webp"/)
    }
  })
})

describe('restaurant-oliva 서브 페이지 화면 (T-304)', () => {
  it('이야기 — 상단 · 경로 · 지금 메뉴 표시 · 문단 · 약속 카드', () => {
    const { container } = renderPage('story')
    expect(screen.getByRole('heading', { level: 1, name: 'Una casa, una tavola.' })).toBeInTheDocument()
    const crumb = screen.getByRole('navigation', { name: '현재 위치' })
    expect(within(crumb).getByRole('link', { name: '홈' })).toHaveAttribute('href', '/demo')
    expect(within(crumb).getByText('우리의 이야기')).toHaveAttribute('aria-current', 'page')
    const nav = screen.getByRole('navigation', { name: '주요 메뉴' })
    expect(within(nav).getByRole('link', { name: '우리의 이야기' })).toHaveAttribute('aria-current', 'page')
    expect(within(nav).getByRole('link', { name: '소식' })).toHaveAttribute('href', '/demo/notice')
    // 빈 줄로 나눈 본문은 목업처럼 문단 두 개
    expect(container.querySelectorAll('.oliva-story-phil__body')).toHaveLength(2)
    expect(container.querySelectorAll('.oliva-principle-card')).toHaveLength(3)
    // 드로어에는 이탈리아어 이름
    expect(container.querySelector('.oliva-drawer__link-it')?.textContent).toBe('La Filosofia')
  })

  it('예약 안내 띠 — 예약 페이지 · 메뉴로, 전화 링크는 사업체 전화가 있을 때만', () => {
    const { container, unmount } = renderPage('story', { phone: '02-111-2222' })
    const cta = container.querySelector('.oliva-sub-cta') as HTMLElement
    expect(within(cta).getByRole('link', { name: /테이블 예약/ })).toHaveAttribute('href', '/demo/reservation')
    expect(within(cta).getByRole('link', { name: '메뉴 둘러보기 ↗' })).toHaveAttribute('href', '/demo/menu')
    expect(within(cta).getByRole('link', { name: /02-111-2222/ })).toHaveAttribute('href', 'tel:021112222')
    unmount()
    const again = renderPage('story', { phone: '' })
    expect(again.container.querySelector('.oliva-sub-cta__tel-link')).toBeNull()
  })

  it('메뉴 — 카테고리 바로가기가 묶음 id 로, † 는 제안 메뉴 표시', () => {
    const { container } = renderPage('menu')
    const bar = screen.getByRole('navigation', { name: '메뉴 카테고리 바로가기' })
    const targets = within(bar)
      .getAllByRole('link')
      .map((a) => a.getAttribute('href')?.slice(1))
    for (const id of targets) expect(container.querySelector(`#${id}`), id).not.toBeNull()
    expect(container.querySelectorAll('.oliva-alacarte__row')).toHaveLength(2)
    expect(container.querySelectorAll('.oliva-menu-group')).toHaveLength(4)
    const name = screen.getByText('버섯 브루스케타')
    expect(within(name).getByText('†')).toHaveClass('oliva-mark')
    expect(container.querySelector('.oliva-dish-card--prominent')).not.toBeNull()
    expect(anchorOf('Pasta e risotto')).toBe('pasta-e-risotto')
  })

  it('공간 — 넓은 사진 상단 · 엇갈린 자리 · 저녁 장면 · 사진 모음', () => {
    const { container } = renderPage('space')
    expect(container.querySelector('.oliva-sub-hero--space .oliva-sub-hero__panorama')).not.toBeNull()
    expect(container.querySelectorAll('.oliva-seat-card--offset')).toHaveLength(1)
    expect(container.querySelectorAll('.oliva-time-card--evening')).toHaveLength(1)
    expect(container.querySelectorAll('.oliva-gallery-card')).toHaveLength(3)
    expect(container.querySelector('.oliva-gallery-card--wide')).not.toBeNull()
  })

  it('오시는 길 — 사업체 주소 · 전화 · 운영 시간이 섹션 샘플보다 먼저, 주소로 지도 연결', () => {
    const { container } = renderPage('location', {
      address: '서울시 가상구 예시로 1',
      phone: '02-111-2222',
      hours_rows: JSON.stringify([{ days: '화~일', time: '11:30 ~ 22:00' }]),
      hours_note: '월요일 휴무',
    })
    const details = container.querySelector('.oliva-loc-details') as HTMLElement
    expect(within(details).getByText('서울시 가상구 예시로 1')).toBeInTheDocument()
    expect(within(details).getByRole('link', { name: '02-111-2222' })).toHaveAttribute('href', 'tel:021112222')
    expect(within(details).getByText('화~일 11:30 ~ 22:00')).toBeInTheDocument()
    expect(within(details).getByText('월요일 휴무')).toBeInTheDocument()
    expect(within(details).queryByText(/라스트 오더/)).toBeNull()
    const mapBtn = container.querySelector('.oliva-map-card__btn') as HTMLAnchorElement
    expect(decodeURIComponent(mapBtn.href)).toContain('서울시 가상구 예시로 1')
    expect(container.querySelectorAll('.oliva-transit-card__icon')).toHaveLength(3)
  })

  it('예약 · 문의 문답의 링크는 오시는 길 페이지로', () => {
    renderPage('reservation')
    expect(screen.getByRole('link', { name: '오시는 길 자세히 보기 ↗' })).toHaveAttribute('href', '/demo/location')
  })

  it('예약 페이지를 숨기면 헤더 예약 버튼이 메인 예약 띠로', () => {
    renderPage('story', {}, {
      pages: [{ page_key: 'reservation', title: '예약 · 문의', origin: 'TEMPLATE', is_public: false }],
    } as unknown as Partial<PublicSite>)
    const header = screen.getByRole('banner')
    expect(within(header).getAllByRole('link', { name: /테이블 예약/ })[0]).toHaveAttribute('href', '/demo#reservation')
  })
})

describe('restaurant-oliva 예약 · 문의 폼 (T-304)', () => {
  it('메인 예약 띠에서 고른 날짜 · 시간 · 인원을 미리 채운다', async () => {
    window.history.replaceState(null, '', '/demo/reservation?date=2099-01-02&time=18:30&guests=4')
    renderPage('reservation')
    await waitFor(() => expect(screen.getByLabelText('희망 날짜 *')).toHaveValue('2099-01-02'))
    expect(screen.getByLabelText('희망 시간 *')).toHaveValue('18:30')
    expect(screen.getByLabelText('방문 인원 *')).toHaveValue('4')
    expect(screen.getByRole('option', { name: '오후 6:30' })).toBeInTheDocument()
    expect(timeLabel('11:30')).toBe('오전 11:30')
    expect(timeLabel('12:00')).toBe('오후 12:00')
  })

  it('빈 칸이면 안내하고 보내지 않는다', async () => {
    renderPage('reservation')
    fireEvent.click(screen.getByRole('button', { name: /예약 신청 내용 보내기/ }))
    expect(await screen.findByRole('status')).toHaveTextContent('성함을 입력해 주세요.')
    expect(post).not.toHaveBeenCalled()
  })

  it('예약 신청 — RESERVATION 으로 날짜 · 시간 · 인원 · 방문 목적을 보낸다', async () => {
    post.mockResolvedValue({ data: { success: true } })
    renderPage('reservation')
    fireEvent.change(screen.getByLabelText('성함 *'), { target: { value: '홍길동' } })
    fireEvent.change(screen.getByLabelText('연락처 *'), { target: { value: '01012345678' } })
    fireEvent.change(screen.getByLabelText('희망 날짜 *'), { target: { value: '2099-01-02' } })
    fireEvent.change(screen.getByLabelText('희망 시간 *'), { target: { value: '19:30' } })
    fireEvent.change(screen.getByLabelText('방문 인원 *'), { target: { value: '3' } })
    fireEvent.change(screen.getByLabelText('방문 목적'), { target: { value: 'ANNIVERSARY' } })
    fireEvent.click(screen.getByRole('checkbox'))
    fireEvent.click(screen.getByRole('button', { name: /예약 신청 내용 보내기/ }))
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1))
    const [url, body, options] = post.mock.calls[0]
    expect(url).toBe('/inquiries')
    expect(body).toMatchObject({
      inquiry_type: 'RESERVATION',
      name: '홍길동',
      phone: '010-1234-5678',
      reserved_date: '2099-01-02',
      reserved_time: '19:30',
      detail: { guests: 3, occasion: 'ANNIVERSARY' },
      privacy_agree: true,
    })
    expect(body.message.length).toBeGreaterThanOrEqual(10)
    expect(options.params).toEqual({ tenant_slug: 'demo' })
    expect(await screen.findByRole('status')).toHaveTextContent('예약 신청이 접수되었습니다')
  })

  it('일반 문의 탭 — 날짜 칸 없이 제목 · 내용으로 GENERAL', async () => {
    post.mockResolvedValue({ data: { success: true } })
    renderPage('reservation')
    fireEvent.click(screen.getByRole('tab', { name: /일반 문의/ }))
    expect(screen.getByRole('tab', { name: /일반 문의/ })).toHaveAttribute('aria-selected', 'true')
    expect(screen.queryByLabelText('희망 날짜 *')).toBeNull()
    fireEvent.change(screen.getByLabelText('성함 *'), { target: { value: '홍길동' } })
    fireEvent.change(screen.getByLabelText('연락처 *'), { target: { value: '01012345678' } })
    fireEvent.change(screen.getByLabelText('문의 제목 *'), { target: { value: '대관 문의' } })
    fireEvent.change(screen.getByLabelText('문의 내용 *'), { target: { value: '짧음' } })
    fireEvent.click(screen.getByRole('checkbox'))
    fireEvent.click(screen.getByRole('button', { name: /문의 내용 보내기/ }))
    expect(await screen.findByRole('status')).toHaveTextContent('10자 이상')
    fireEvent.change(screen.getByLabelText('문의 내용 *'), { target: { value: '12월 저녁 단체 대관이 가능한지 궁금합니다.' } })
    fireEvent.click(screen.getByRole('button', { name: /문의 내용 보내기/ }))
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1))
    expect(post.mock.calls[0][1]).toMatchObject({ inquiry_type: 'GENERAL', subject: '대관 문의' })
    expect(post.mock.calls[0][1].detail).toBeUndefined()
  })

  it('접수 실패면 다시 시도 안내', async () => {
    post.mockImplementation((url: string) => (url === '/inquiries' ? Promise.reject(new Error('500')) : Promise.resolve({ data: {} })))
    renderPage('reservation')
    fireEvent.click(screen.getByRole('tab', { name: /일반 문의/ }))
    fireEvent.change(screen.getByLabelText('성함 *'), { target: { value: '홍길동' } })
    fireEvent.change(screen.getByLabelText('연락처 *'), { target: { value: '01012345678' } })
    fireEvent.change(screen.getByLabelText('문의 제목 *'), { target: { value: '문의' } })
    fireEvent.change(screen.getByLabelText('문의 내용 *'), { target: { value: '열 글자가 넘는 문의 내용입니다.' } })
    fireEvent.click(screen.getByRole('checkbox'))
    fireEvent.click(screen.getByRole('button', { name: /문의 내용 보내기/ }))
    expect(await screen.findByRole('status')).toHaveTextContent('오류가 발생했습니다')
  })
})

describe('restaurant-oliva 공용 화면 연결 (T-304)', () => {
  it('소식 — 공용 공지 게시판(샘플 글), 사진 없는 상단', () => {
    const { container } = renderPage('notice')
    expect(container.querySelector('.oliva-sub-hero--plain')).not.toBeNull()
    expect(screen.getByText('가을 계절 코스를 시작합니다')).toBeInTheDocument()
  })

  it('이용약관 — 공용 약관 화면 + 이름만 있는 상단', () => {
    render(
      <RestaurantOlivaTemplate
        site={site}
        tenantSlug="demo"
        pageKey="terms"
        sections={[]}
        siteInfo={resolveSiteInfo(restaurantOlivaSample, site)}
        preview={false}
        policy={{ kind: 'terms', title: '이용약관', body: '제1조 목적\n\n이 약관은 예시입니다.', is_default: true, updated_at: null } as never}
      />,
    )
    expect(screen.getByRole('heading', { level: 1, name: '이용약관' })).toBeInTheDocument()
    expect(screen.getByText(/이 약관은 예시입니다/)).toBeInTheDocument()
  })
})
