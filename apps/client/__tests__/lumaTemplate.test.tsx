import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import type { WeeklyHours } from '@cms/types'
import type { PublicSite } from '@/lib/publicSite.types'
import { useEditStore } from '@/lib/editStore'
import { lumaManifest } from '@/templates/luma/manifest'
import { lumaSample } from '@/templates/luma/sample-content'
import { resolvePageSections, resolveSiteInfo } from '@/templates/shared/resolveSections'
import { CODE_TEMPLATE_MANIFESTS, codeTemplateKey } from '@/templates/manifests'
import { findCodeTemplate } from '@/templates/registry'
import LumaTemplate from '@/templates/luma/Template'
import { Header } from '@/templates/luma/components/Header'
import { todayStatus } from '@/templates/luma/components/TodayStatus'
import backendSample from '../../backend/app/data/templates/TPL_LUMA.json'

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
  useEditStore.setState({ isEditMode: false, isPreview: false })
})

const site: PublicSite = {
  member: { enabled: false, reservations: false, social_login: false },
  tenant: {
    id: 't-1',
    slug: 'demo',
    name: '데모 치과',
    template_type: 'HOSPITAL',
    plan_type: 'BASIC',
    custom_domain: null,
  },
  sections: [],
  seo_settings: null,
  sns_settings: null,
  template: null,
}

const sections = resolvePageSections(lumaManifest, lumaSample, [], 'home')

const renderHome = (over: Partial<PublicSite> = {}, info: Record<string, string> = {}) =>
  render(
    <LumaTemplate
      site={{ ...site, ...over }}
      tenantSlug="demo"
      pageKey="home"
      sections={sections}
      siteInfo={{ ...resolveSiteInfo(lumaSample, { ...site, ...over }), ...info }}
      preview={false}
    />,
  )

const sns = (over: Partial<NonNullable<PublicSite['sns_settings']>>): PublicSite['sns_settings'] => ({
  kakao_url: null,
  instagram_url: null,
  facebook_url: null,
  youtube_url: null,
  blog_url: null,
  naver_url: null,
  ...over,
})

describe('luma 매니페스트 · 등록 (T-318a)', () => {
  it('코드형 SCSS 템플릿 — 미들웨어 목록 · 미리보기 레지스트리에 있다', () => {
    expect(lumaManifest.id).toBe('TPL_LUMA')
    expect(lumaManifest.styling).toBe('scss')
    expect(CODE_TEMPLATE_MANIFESTS).toContain(lumaManifest)
    expect(codeTemplateKey('TPL_LUMA')).toBe('luma')
    expect(findCodeTemplate('luma')?.manifest.id).toBe('TPL_LUMA')
  })

  it('메인은 목업 순서 10개 섹션 — 블록은 layout 으로 나뉜다', () => {
    expect(
      sections.map(({ section }) => {
        const layout = section.settings.find((s) => s.field_key === 'layout')?.field_value
        return layout ? `${section.section_type}:${layout}` : section.section_type
      }),
    ).toEqual([
      'HERO_SLIDER',
      'CONTENT_BLOCK:quick-info',
      'INTRO',
      'CONTENT_BLOCK:treatments',
      'CONTENT_BLOCK:doctors',
      'CONTENT_BLOCK:clinic-tour',
      'CONTENT_BLOCK:media',
      'MAP',
      'CONTENT_BLOCK:faq',
      'RESERVATION',
    ])
  })

  it('샘플 — 공용 사진 경로, 지원 섹션만, 백엔드 복사본과 같고 실제 기관 · 제품 이름이 없다', () => {
    const json = JSON.stringify(lumaSample)
    const urls = json.match(/\/templates\/[^"]+\.(webp|svg)/g) ?? []
    expect(urls.length).toBeGreaterThan(10)
    for (const url of urls) expect(url.startsWith('/templates/luma/1.0.0/')).toBe(true)
    for (const list of Object.values(lumaSample.pages)) {
      for (const s of list) expect(lumaManifest.sections).toContain(s.section_type)
    }
    expect(backendSample).toEqual(lumaSample)
    expect(json).not.toMatch(/최고|최상|최초|No\.?\s?1|서울대|경희대|오스템|스트라우만|인비절라인|Invisalign|TRIOS/)
    // 템플릿 이름 · 클래스에 업종을 넣지 않는다
    expect(lumaManifest.key).toBe('luma')
  })
})

describe('luma 메인 화면 (T-318a)', () => {
  it('헤더 · 섹션 · 푸터를 그리고, 사업체 이름이 브랜드 자리에 들어간다', () => {
    const { container } = renderHome()
    expect(screen.getByRole('link', { name: '데모 치과 홈으로 이동' })).toHaveAttribute('href', '/demo')
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('건강한 치아를 위한')
    expect(screen.getByRole('heading', { name: /함께 결정합니다/ })).toBeInTheDocument()
    expect(container.querySelector('.luma-treat__name')).toHaveTextContent('임플란트')
    expect(screen.getByRole('heading', { name: /공간 둘러보기/ })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'ALBA DENTAL 미디어룸' })).toBeInTheDocument()
    expect(container.querySelector('.dental-hero, [class*="dental-"]')).toBeNull()
    expect(screen.getByRole('contentinfo')).toHaveTextContent('데모 치과')
    expect(screen.getByRole('link', { name: '개인정보처리방침' })).toHaveAttribute('href', '/demo/privacy')
  })

  it('의료진 — 이름 탭과 좌우 버튼으로 한 명씩 보이고, 약력은 줄마다 한 항목', () => {
    const { container } = renderHome()
    const active = () => container.querySelector('.luma-doc.is-active .luma-doc__name')?.textContent
    expect(active()).toContain('김서윤')
    expect(container.querySelectorAll('.luma-doc.is-active .luma-doc__career li')).toHaveLength(5)
    fireEvent.click(screen.getByRole('tab', { name: /김예진/ }))
    expect(active()).toContain('김예진')
    expect(screen.getByRole('tab', { name: /김예진/ })).toHaveAttribute('aria-selected', 'true')
    fireEvent.click(screen.getByRole('button', { name: '다음 의료진' }))
    expect(active()).toContain('박하윤')
    fireEvent.click(screen.getByRole('button', { name: '다음 의료진' }))
    expect(active()).toContain('김서윤')
    fireEvent.click(screen.getByRole('button', { name: '이전 의료진' }))
    expect(active()).toContain('박하윤')
  })

  it('미디어 — 유튜브 · 인스타그램 탭을 바꾸면 그 카드만 보인다', () => {
    renderHome()
    const youtube = screen.getByRole('tab', { name: 'Youtube' })
    const insta = screen.getByRole('tab', { name: 'Instagram' })
    expect(youtube).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByText('지금의 알바는, 어떤 마음에서 시작됐을까요?')).toBeVisible()
    fireEvent.click(insta)
    expect(insta).toHaveAttribute('aria-selected', 'true')
    expect(document.getElementById(youtube.getAttribute('aria-controls')!)).not.toBeVisible()
    expect(screen.getByText('치과의사가 알려주는 양치 후 올바른 치실 1분 루틴')).toBeVisible()
  })

  it('FAQ — 탭은 정한 순서, 분류로 거르고 한 번에 하나만 펼친다', () => {
    const { container } = renderHome()
    const section = container.querySelector('.luma-faq-sect') as HTMLElement
    const tabs = within(section).getAllByRole('button', { pressed: undefined }).filter((b) => b.className.includes('luma-faq-sect__tab'))
    expect(tabs.map((t) => t.textContent)).toEqual(['전체', '임플란트', '치아교정', '심미/라미네이트', '일반/예약'])
    const q1 = within(section).getByRole('button', { name: /예약 없이 당일 방문/ })
    const q2 = within(section).getByRole('button', { name: /임플란트 수술 당일/ })
    fireEvent.click(q1)
    expect(q1).toHaveAttribute('aria-expanded', 'true')
    fireEvent.click(q2)
    expect(q1).toHaveAttribute('aria-expanded', 'false')
    expect(q2).toHaveAttribute('aria-expanded', 'true')
    // 답변의 **굵게** 는 strong
    expect(section.querySelector('.luma-faq-item__answer strong')).not.toBeNull()
    fireEvent.click(within(section).getByRole('button', { name: '임플란트' }))
    expect(q1.closest('article')).not.toBeVisible()
    expect(q2.closest('article')).toBeVisible()
  })

  it('편집 모드면 FAQ 를 모두 펼치고 질문은 버튼 밖에서 고친다 — 방문자에게는 접힌 그대로', () => {
    const real = resolvePageSections(lumaManifest, lumaSample, [], 'home').map((r) =>
      r.section.settings.some((s) => s.field_value === 'faq') ? { ...r, editable: true } : r,
    )
    const view = (pageSections: typeof real) =>
      render(
        <LumaTemplate site={site} tenantSlug="demo" pageKey="home" sections={pageSections} siteInfo={resolveSiteInfo(lumaSample, site)} preview={false} />,
      )
    const first = view(real)
    expect(first.container.querySelectorAll('.luma-faq-item button.luma-faq-item__q').length).toBe(6)
    first.unmount()
    useEditStore.setState({ isEditMode: true, isPreview: false })
    const { container } = view(real)
    expect(container.querySelectorAll('.luma-faq-item button.luma-faq-item__q')).toHaveLength(0)
    expect(container.querySelectorAll('.luma-faq-item div.luma-faq-item__q')).toHaveLength(6)
  })

  it('예약 안내 — 전화 · 카카오톡 칸은 사업체 값이 있을 때만, 온라인 예약은 간편예약 창을 연다', () => {
    const { unmount } = renderHome()
    expect(screen.queryByRole('link', { name: '대표전화 상담 전화걸기' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /카카오톡 상담/ })).not.toBeInTheDocument()
    unmount()
    const { container } = renderHome({ sns_settings: sns({ kakao_url: 'https://pf.kakao.com/_demo' }) }, { phone: '02-111-2222' })
    expect(screen.getByRole('link', { name: '대표전화 상담 전화걸기' })).toHaveAttribute('href', 'tel:021112222')
    expect(screen.getByRole('link', { name: /카카오톡 상담/ })).toHaveAttribute('href', 'https://pf.kakao.com/_demo')
    const dialog = container.querySelector('.luma-consult-panel') as HTMLElement
    expect(dialog).toHaveAttribute('role', 'dialog')
    expect(dialog).toHaveAttribute('aria-hidden', 'true')
    fireEvent.click(screen.getByRole('link', { name: '온라인 간편예약 신청' }))
    expect(dialog).toHaveAttribute('aria-hidden', 'false')
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(dialog).toHaveAttribute('aria-hidden', 'true')
  })

  it('퀵메뉴 바깥 링크는 SNS 설정이 있는 것만 (라인 · 위챗 없음)', () => {
    renderHome({ sns_settings: sns({ instagram_url: 'https://instagram.com/demo' }) })
    const quick = screen.getByRole('complementary', { name: '빠른 메뉴 및 상단 이동' })
    expect(within(quick).getByRole('link', { name: '인스타 (새창)' })).toHaveAttribute('href', 'https://instagram.com/demo')
    expect(within(quick).queryByRole('link', { name: /유튜브/ })).not.toBeInTheDocument()
    expect(within(quick).getByRole('link', { name: '오시는길' })).toHaveAttribute('href', '#location')
    expect(within(quick).queryByText('라인')).not.toBeInTheDocument()
  })

  it('SNS 노출 위치 (T-331) — 플로팅을 끄면 퀵메뉴 카톡상담만, 푸터를 끄면 푸터 아이콘만 빠진다', () => {
    const urls = { kakao_url: 'https://pf.kakao.com/_demo', instagram_url: 'https://instagram.com/demo' }
    const { container, unmount } = renderHome({ sns_settings: sns({ ...urls, show_floating: false }) })
    const quick = screen.getByRole('complementary', { name: '빠른 메뉴 및 상단 이동' })
    expect(within(quick).queryByRole('link', { name: /카톡상담/ })).not.toBeInTheDocument()
    expect(within(quick).getByRole('link', { name: '인스타 (새창)' })).toBeInTheDocument()
    expect(container.querySelector('footer')?.querySelector('a[href="https://instagram.com/demo"]')).not.toBeNull()
    unmount()
    const second = renderHome({ sns_settings: sns({ ...urls, show_in_footer: false }) })
    expect(second.container.querySelector('footer')?.querySelector('a[href="https://instagram.com/demo"]')).toBeNull()
    expect(
      within(screen.getByRole('complementary', { name: '빠른 메뉴 및 상단 이동' })).getByRole('link', { name: /카톡상담/ }),
    ).toBeInTheDocument()
  })

  it('오시는 길 — 사업체 주소 · 전화 · 운영 시간이 섹션 샘플보다 먼저', () => {
    const { container } = renderHome(
      {},
      { address: '서울 마포구 테스트로 1', phone: '02-111-2222', hours_rows: JSON.stringify([{ days: '월~금', time: '10:00 ~ 19:00' }]) },
    )
    const section = container.querySelector('.luma-location') as HTMLElement
    expect(section).toHaveTextContent('서울 마포구 테스트로 1')
    expect(within(section).getByRole('link', { name: '02-111-2222' })).toHaveAttribute('href', 'tel:021112222')
    expect(within(section).getByText('월~금')).toBeInTheDocument()
    expect(within(section).queryByText('월·목요일')).not.toBeInTheDocument()
    expect(within(section).getByRole('link', { name: /네이버 지도/ }).getAttribute('href')).toContain(encodeURIComponent('서울 마포구 테스트로 1'))
  })

  it('운영 시간을 입력하지 않았으면 섹션 시간표 · 꼬리표 · 안내 줄', () => {
    const { container } = renderHome()
    const section = container.querySelector('.luma-location') as HTMLElement
    expect(within(section).getByText('월·목요일')).toBeInTheDocument()
    expect(within(section).getByText('야간진료')).toHaveClass('luma-badge')
    expect(within(section).getByText('연장진료')).toHaveClass('luma-badge--solid')
    expect(within(section).getByText('일요일·공휴일은 휴진입니다.')).toBeInTheDocument()
  })

  it('진료 정보 띠 — 요일별 운영시간으로 오늘 진료 상태를 보인다', () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 11, 14, 10, 0)) // 월요일 10:00
    const weekly = { mon: { status: 'open', open: '09:00', close: '18:00', break_start: null, break_end: null } } as WeeklyHours
    const { container } = renderHome({ site_settings: { weekly_hours: weekly } as PublicSite['site_settings'] })
    const status = container.querySelector('.luma-quick__status') as HTMLElement
    expect(status).toHaveTextContent('진료 중 · 18:00까지')
    expect(status).toHaveAttribute('data-open', 'true')
  })
})

describe('오늘 진료 상태 (todayStatus)', () => {
  const day = (open: string, close: string, br: [string, string] | null = null) => ({
    status: 'open' as const,
    open,
    close,
    break_start: br?.[0] ?? null,
    break_end: br?.[1] ?? null,
  })
  const weekly = {
    mon: day('09:30', '20:30', ['13:00', '14:00']),
    sun: { status: 'closed', open: null, close: null, break_start: null, break_end: null },
  } as WeeklyHours
  const at = (d: number, h: number, m = 0) => new Date(2026, 11, 13 + d, h, m) // 13일 = 일요일

  it('휴진 · 시작 전 · 진료 중 · 점심 · 종료', () => {
    expect(todayStatus(weekly, at(0, 10))).toEqual({ text: '오늘은 휴진입니다', open: false })
    expect(todayStatus(weekly, at(1, 8))).toEqual({ text: '오늘 09:30 진료 시작', open: false })
    expect(todayStatus(weekly, at(1, 10))).toEqual({ text: '진료 중 · 20:30까지', open: true })
    expect(todayStatus(weekly, at(1, 13, 30))).toEqual({ text: '점심시간 · 14:00 진료 재개', open: false })
    expect(todayStatus(weekly, at(1, 21))).toEqual({ text: '오늘 진료가 종료되었습니다', open: false })
  })

  it('정하지 않은 요일은 계산하지 않는다', () => {
    expect(todayStatus(weekly, at(2, 10))).toBeNull()
  })
})

describe('luma 헤더 (T-318a)', () => {
  const menu = [
    {
      href: '/demo/about',
      title: '병원 소개',
      children: [
        { href: '/demo/about', title: '병원 소개 · 진료철학' },
        { href: '/demo/doctors', title: '의료진 소개' },
      ],
    },
    { href: '/demo/notice', title: '공지사항' },
  ]
  const renderHeader = (overlay = true) =>
    render(
      <Header
        brandName="데모 치과"
        brandSub="DENTAL CLINIC"
        homeHref="/demo"
        menu={menu}
        reservationHref="#reservation"
        phone="02-111-2222"
        overlay={overlay}
      />,
    )

  it('메뉴에 마우스가 오면 큰 하위 메뉴를 열고, 떠나면 조금 뒤 닫는다', () => {
    vi.useFakeTimers()
    const { container } = renderHeader()
    const item = screen.getByRole('link', { name: '병원 소개' }).closest('li') as HTMLElement
    fireEvent.mouseEnter(item)
    expect(item).toHaveClass('is-open')
    expect(container.querySelector('.luma-header')).toHaveClass('is-hovered')
    expect(within(item).getByRole('link', { name: '의료진 소개' })).toHaveAttribute('href', '/demo/doctors')
    fireEvent.mouseLeave(item.parentElement as HTMLElement)
    expect(item).toHaveClass('is-open')
    act(() => {
      vi.advanceTimersByTime(200)
    })
    expect(item).not.toHaveClass('is-open')
  })

  it('메인은 맨 위에서 투명, 서브 페이지는 처음부터 흰 배경', () => {
    const { container, unmount } = renderHeader(true)
    expect(container.querySelector('.luma-header')).not.toHaveClass('is-scrolled')
    unmount()
    const sub = renderHeader(false)
    expect(sub.container.querySelector('.luma-header')).toHaveClass('is-scrolled')
  })

  it('좁은 화면 메뉴 — 열고 Esc 로 닫으며, 열린 동안 스크롤을 잠근다', () => {
    renderHeader()
    const toggle = screen.getByRole('button', { name: '전체 메뉴 열기' })
    fireEvent.click(toggle)
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    expect(document.body.style.overflow).toBe('hidden')
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    expect(document.body.style.overflow).toBe('')
  })
})
