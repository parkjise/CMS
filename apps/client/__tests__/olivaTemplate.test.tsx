import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import type { PublicSite } from '@/lib/publicSite.types'
import { olivaManifest } from '@/templates/oliva/manifest'
import { olivaSample } from '@/templates/oliva/sample-content'
import { resolvePageSections, resolveSiteInfo } from '@/templates/shared/resolveSections'
import { popupGate } from '@/templates/shared/popup/popupGate'
import { CODE_TEMPLATE_MANIFESTS, codeTemplateKey } from '@/templates/manifests'
import { findCodeTemplate } from '@/templates/registry'
import OlivaTemplate from '@/templates/oliva/Template'

beforeAll(() => {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: false,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }))
})

afterEach(() => {
  vi.useRealTimers()
  popupGate.set(false)
})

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

const sections = resolvePageSections(olivaManifest, olivaSample, [], 'home')

const renderHome = (over: Partial<PublicSite> = {}, info: Record<string, string> = {}) =>
  render(
    <OlivaTemplate
      site={{ ...site, ...over }}
      tenantSlug="demo"
      pageKey="home"
      sections={sections}
      siteInfo={{ ...resolveSiteInfo(olivaSample, { ...site, ...over }), ...info }}
      preview={false}
    />,
  )

describe('oliva 매니페스트 · 등록 (T-303)', () => {
  it('코드형 SCSS 템플릿 — 미들웨어 목록 · 미리보기 레지스트리에 있다', () => {
    expect(olivaManifest.id).toBe('TPL_OLIVA')
    expect(olivaManifest.styling).toBe('scss')
    expect(CODE_TEMPLATE_MANIFESTS).toContain(olivaManifest)
    expect(codeTemplateKey('TPL_OLIVA')).toBe('oliva')
    expect(findCodeTemplate('oliva')?.manifest.id).toBe('TPL_OLIVA')
  })

  it('메인은 목업 순서 11개 섹션 — 블록은 layout 으로 나뉜다', () => {
    expect(
      sections.map(({ section }) => {
        const layout = section.settings.find((s) => s.field_key === 'layout')?.field_value
        return layout ? `${section.section_type}:${layout}` : section.section_type
      }),
    ).toEqual([
      'HERO_SLIDER',
      'CONTENT_BLOCK:service-bar',
      'INTRO',
      'CONTENT_BLOCK:menu-showcase',
      'CONTENT_BLOCK:handmade-story',
      'CONTENT_BLOCK:seasonal-table',
      'CONTENT_BLOCK:wine-selection',
      'CONTENT_BLOCK:space-gallery',
      'CONTENT_BLOCK:guest-review',
      'RESERVATION',
      'MAP',
    ])
  })

  it('샘플 — 공용 이미지 경로, 지원 섹션만, 가상의 연락처', () => {
    const json = JSON.stringify(olivaSample)
    const urls = json.match(/\/templates\/[^"]+\.(webp|svg)/g) ?? []
    expect(urls.length).toBeGreaterThan(8)
    for (const url of urls) expect(url.startsWith('/templates/oliva/1.0.0/')).toBe(true)
    for (const list of Object.values(olivaSample.pages)) {
      for (const s of list) expect(olivaManifest.sections).toContain(s.section_type)
    }
    expect(olivaSample.site.phone).toBe('02-000-0000')
    expect(json).not.toMatch(/최고|최상|최초|No\.?\s?1/)
  })

  it('css_variables 에 화면 폭별 간격 토큰을 넣지 않는다', () => {
    expect(Object.keys(olivaManifest.css_variables).some((k) => k.startsWith('spacing'))).toBe(false)
  })
})

describe('oliva 메인 화면 (T-303)', () => {
  it('헤더 · 섹션 · 푸터를 그리고 템플릿 루트 스타일 범위 안에 둔다', () => {
    const { container } = renderHome()
    expect(screen.getByRole('link', { name: '데모 식당 홈으로 이동' })).toHaveAttribute('href', '/demo')
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('A casa,')
    expect(screen.getByRole('heading', { name: '계절이 차려낸 세 가지 장면' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: '라구 파파르델레' })).toBeInTheDocument()
    // 추가 메뉴는 묶음별로
    expect(screen.getByRole('heading', { name: 'Per cominciare' })).toBeInTheDocument()
    expect(screen.getByText('에스프레소 티라미수')).toBeInTheDocument()
    expect(screen.getByText('산뜻한 베르멘티노')).toBeInTheDocument()
    expect(container.querySelector('.oliva-dish-card--offset')).not.toBeNull()
    // 푸터 — 사업체 이름 · 약관 링크
    expect(screen.getByRole('link', { name: '개인정보처리방침' })).toHaveAttribute('href', '/demo/privacy')
    expect(screen.getByRole('contentinfo')).toHaveTextContent('데모 식당')
  })

  it('예약 섹션 — 날짜 · 시간 · 인원을 골라 예약으로 넘기고, 사업체 전화가 있으면 전화 예약 링크', () => {
    renderHome({}, { phone: '02-000-0000' })
    const form = screen.getByRole('button', { name: /예약 가능 시간 확인/ }).closest('form') as HTMLFormElement
    expect(within(form).getByLabelText('방문 날짜')).toHaveAttribute('type', 'date')
    expect(within(form).getByLabelText('방문 시간')).toHaveValue('')
    expect(within(form).getAllByRole('option', { name: '19:00' })).toHaveLength(1)
    const guests = within(form).getByLabelText('방문 인원')
    expect(guests).toHaveValue('2')
    expect(within(guests).getAllByRole('option')).toHaveLength(6)
    // 예약 · 문의 페이지로 (T-304) — 고른 값은 주소 뒤 ?date=&time=&guests= 로 넘어가 폼에 미리 채워진다
    expect(form.getAttribute('action')).toBe('/demo/reservation')
    expect(screen.getByRole('link', { name: /전화로 예약하기/ })).toHaveAttribute('href', 'tel:020000000')
  })

  it('푸터 SNS 아이콘 (T-331) — 주소가 있는 것만, 관리자 푸터 노출을 끄면 숨긴다', () => {
    const base = { kakao_url: 'https://pf.kakao.com/_demo', instagram_url: null, facebook_url: null, youtube_url: null, blog_url: null, naver_url: null }
    const { unmount } = renderHome({ sns_settings: base })
    const footer = screen.getByRole('contentinfo')
    expect(within(footer).getByRole('link', { name: '카카오톡 채널 (새 창)' })).toHaveAttribute('href', 'https://pf.kakao.com/_demo')
    expect(within(footer).queryByRole('link', { name: /인스타그램/ })).not.toBeInTheDocument()
    unmount()
    renderHome({ sns_settings: { ...base, show_in_footer: false } })
    expect(within(screen.getByRole('contentinfo')).queryByRole('link', { name: /카카오톡 채널/ })).not.toBeInTheDocument()
  })

  it('오시는 길 — 사업체 정보가 섹션 샘플보다 먼저, SNS 는 주소가 있는 것만', () => {
    renderHome(
      { sns_settings: { kakao_url: null, instagram_url: 'https://instagram.com/demo', facebook_url: null, youtube_url: null, blog_url: null, naver_url: null } },
      { address: '서울 마포구 테스트로 1', phone: '02-111-2222', hours_rows: JSON.stringify([{ days: '화~일', time: '11:30 ~ 22:00' }]) },
    )
    const section = screen.getByRole('heading', { name: /올리브빛 문을 열면/ }).closest('section') as HTMLElement
    expect(section.querySelector('address')).toHaveTextContent('서울 마포구 테스트로 1')
    expect(within(section).getByRole('link', { name: '02-111-2222' })).toHaveAttribute('href', 'tel:021112222')
    expect(within(section).getByText('화~일')).toBeInTheDocument()
    expect(within(section).queryByText('Lunch')).not.toBeInTheDocument()
    expect(within(section).getByRole('link', { name: '인스타그램' })).toBeInTheDocument()
    expect(within(section).queryByRole('link', { name: '유튜브' })).not.toBeInTheDocument()
  })

  it('운영 시간 · 전화를 입력하지 않았으면 섹션의 점심 · 저녁 시간, 전화 예약 링크는 없음', () => {
    renderHome()
    expect(screen.queryByRole('link', { name: /전화로 예약하기/ })).not.toBeInTheDocument()
    expect(screen.getByText('Lunch')).toBeInTheDocument()
    expect(screen.getByText('17:30–22:00')).toBeInTheDocument()
  })

  it('메인 사진은 자동으로 넘어가고, 팝업이 열린 동안은 멈춘다', () => {
    vi.useFakeTimers()
    const { container } = renderHome()
    const active = () => container.querySelector('.oliva-hero__slide.is-active img')?.getAttribute('alt')
    expect(active()).toBe('햇살이 비치는 다이닝 홀')
    act(() => {
      vi.advanceTimersByTime(5500)
    })
    expect(active()).toBe('촛불이 켜진 아늑한 코너 테이블')
    act(() => popupGate.set(true))
    act(() => {
      vi.advanceTimersByTime(20000)
    })
    expect(active()).toBe('촛불이 켜진 아늑한 코너 테이블')
    fireEvent.click(screen.getByRole('button', { name: '3번 사진 보기' }))
    expect(active()).toBe('매일 아침 정성으로 빚는 생면')
    expect(screen.getByText('Handmade pasta every single morning.')).toBeInTheDocument()
  })

  it('좁은 화면 메뉴 — 열고 Esc 로 닫으며, 열린 동안 스크롤을 잠근다', () => {
    renderHome()
    const toggle = screen.getByRole('button', { name: '전체 메뉴 열기' })
    fireEvent.click(toggle)
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    expect(document.body.style.overflow).toBe('hidden')
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    expect(document.body.style.overflow).toBe('')
  })

  it('관리자 팝업은 메인 화면에서 띄운다', () => {
    renderHome({
      popups: [{ id: 'p1', title: '휴무 안내', image_url: '/p.webp', link_url: null, new_window: false, starts_at: null, ends_at: null }],
    })
    expect(screen.getByRole('dialog', { name: '알림 팝업' })).toBeInTheDocument()
  })
})
