import { beforeAll, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, within } from '@testing-library/react'
import type { PublicSite } from '@/lib/publicSite.types'
import { dynaManifest } from '@/templates/dyna/manifest'
import { dynaSample } from '@/templates/dyna/sample-content'
import { resolvePageSections, resolveSiteInfo } from '@/templates/shared/resolveSections'

vi.mock('swiper', () => ({
  default: class {
    destroy = vi.fn()
    autoplay = { running: true, start: vi.fn(), stop: vi.fn() }
  },
}))
vi.mock('swiper/modules', () => ({ EffectCreative: {}, EffectFade: {}, A11y: {}, Autoplay: {}, Keyboard: {}, Navigation: {}, Pagination: {}, Thumbs: {},
}))
vi.mock('gsap', () => ({
  gsap: { fromTo: vi.fn(), registerPlugin: vi.fn(), context: () => ({ revert: vi.fn() }) },
}))
vi.mock('gsap/ScrollTrigger', () => ({ ScrollTrigger: {} }))
vi.mock('@/lib/api', () => ({ publicApi: { post: vi.fn() } }))
vi.mock('@/lib/recaptcha', () => ({ executeRecaptcha: vi.fn() }))
// 게시판 본문은 서버 컴포넌트(async) — 하위 탭만 본다 (T-216)
vi.mock('@/templates/shared/board/CustomBoard', () => ({ CustomBoard: () => null }))

import DynaTemplate from '@/templates/dyna/Template'
import { RichLine } from '@/templates/dyna/components/sub/RichText'

beforeAll(() => {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: false,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }))
  window.requestAnimationFrame = (cb: FrameRequestCallback) => {
    cb(0)
    return 0
  }
})

const site: PublicSite = {
  tenant: { id: 't', slug: 'demo', name: '데모', template_type: 'HOSPITAL', plan_type: 'BASIC', custom_domain: null },
  sections: [],
  seo_settings: null,
  sns_settings: null,
  template: null,
}

const renderPage = (pageKey: string, previewQuery?: string) =>
  render(
    <DynaTemplate
      site={site}
      tenantSlug="demo"
      pageKey={pageKey}
      sections={resolvePageSections(dynaManifest, dynaSample, [], pageKey)}
      siteInfo={resolveSiteInfo(dynaSample, site)}
      preview={false}
      previewQuery={previewQuery}
    />,
  )

describe('dyna 서브 페이지 (T-122)', () => {
  it('샘플 페이지 구성이 매니페스트 페이지 정의와 같다', () => {
    for (const page of dynaManifest.pages) {
      const sample = dynaSample.pages[page.key] ?? []
      expect(sample.map((s) => s.section_type)).toEqual(page.default_sections)
    }
  })

  it('CONTENT_BLOCK 샘플은 모두 렌더링 가능한 layout 을 가진다', () => {
    const layouts = Object.values(dynaSample.pages)
      .flat()
      .filter((s) => s.section_type === 'CONTENT_BLOCK')
      .map((s) => s.settings.layout)
    expect(new Set(layouts)).toEqual(
      new Set([
        // 기업형 회사 페이지 (T-314b · T-314c)
        'corp-stats', 'corp-profile', 'corp-cards', 'corp-cta', 'corp-greeting', 'corp-values', 'corp-statements',
        'corp-org', 'corp-location', 'corp-table', 'corp-badges', 'corp-mix', 'corp-partners', 'corp-downloads',
        'corp-faq', 'corp-jobs', 'corp-inquiry', 'page-intro',
      ]),
    )
  })

  it('회사소개: 상단 비주얼 + 하위 탭 6개(현재 페이지 표시) + 회사 블록 4개 (T-314b)', () => {
    const { container } = renderPage('about')
    expect(screen.getByRole('heading', { level: 2, name: '회사개요' })).toBeInTheDocument()
    const tabs = screen.getByRole('navigation', { name: '하위 메뉴' })
    expect(within(tabs).getAllByRole('link').map((a) => a.textContent)).toEqual([
      '회사개요', 'CEO 인사말', '연혁', '비전·핵심가치', '조직도', '오시는 길',
    ])
    expect(within(tabs).getByRole('link', { name: '회사개요' })).toHaveAttribute('aria-current', 'page')
    expect(container.querySelector('main')).toHaveClass('main--sub')
    for (const block of ['corp-stats', 'corp-profile', 'corp-cards', 'corp-cta-block']) {
      expect(container.querySelector(`section.${block}`)).not.toBeNull()
    }
    // 하위 탭은 상단 비주얼 바로 다음 형제 — 목업 .sub-nav + section 규칙 유지
    expect(container.querySelector('.sub-hero + .sub-nav + section')).not.toBeNull()
  })

  it('사업분야: 하위 탭 4개 + 사업 카드 · 단계 카드 · 배너, 제품 링크는 같은 사이트 페이지 (T-314c)', () => {
    const { container } = renderPage('business')
    const tabs = screen.getByRole('navigation', { name: '하위 메뉴' })
    expect(within(tabs).getAllByRole('link').map((a) => a.textContent)).toEqual([
      '사업소개', '제품·서비스', '기술력·경쟁력', '인증 및 특허',
    ])
    expect(container.querySelectorAll('.corp-cards .corp-card')).toHaveLength(3)
    expect(container.querySelectorAll('.corp-business__list li')).toHaveLength(9)
    expect(container.querySelectorAll('.corp-business__group')).toHaveLength(4)
    // 샘플 링크 page:business-products → 이 사이트 주소 (T-314e)
    expect(screen.getAllByRole('link', { name: /관련 제품 보기/ })[0]).toHaveAttribute('href', '/demo/business-products')
  })

  it('연혁: 연도 10개와 구간 탭 4개, 첫 연도가 현재 연도', () => {
    const { container } = renderPage('about-history')
    expect(container.querySelectorAll('.history-timeline__year')).toHaveLength(10)
    const ranges = screen.getByRole('navigation', { name: '연도 구간' })
    expect(within(ranges).getAllByRole('link').map((a) => a.textContent)).toEqual([
      '2026-2024',
      '2023-2020',
      '2019-2016',
      '2015-2012',
    ])
    expect(container.querySelector('.history-timeline__current-year')).toHaveTextContent('2026')
  })

  it('연혁: 콘텐츠 연결로 월 없는 사건이 오면 월 글자 없이 (T-347)', () => {
    const sections = resolvePageSections(dynaManifest, dynaSample, [], 'about-history').map((r) =>
      r.section.section_type === 'HISTORY_TIMELINE'
        ? {
            ...r,
            section: {
              ...r.section,
              bound_keys: ['ranges', 'years'],
              settings: [
                ...r.section.settings.filter(
                  (item) => !['ranges', 'years'].includes(item.field_key)
                ),
                {
                  field_key: 'ranges',
                  field_value: JSON.stringify([{ from: 2026, to: 2026 }]),
                  value_type: 'JSON',
                },
                {
                  field_key: 'years',
                  field_value: JSON.stringify([
                    {
                      year: 2026,
                      months: [
                        { month: 10, events: [{ text: '새 홈페이지', highlight: true }] },
                        { month: 0, events: [{ text: '연중 행사', highlight: false }] },
                      ],
                    },
                  ]),
                  value_type: 'JSON',
                },
              ],
            },
          }
        : r
    )
    const { container } = render(
      <DynaTemplate
        site={site}
        tenantSlug="demo"
        pageKey="about-history"
        sections={sections}
        siteInfo={resolveSiteInfo(dynaSample, site)}
        preview={false}
      />
    )
    const months = container.querySelectorAll('.history-timeline__month-label')
    expect(months).toHaveLength(2)
    expect(months[0].tagName).toBe('TIME')
    expect(months[0]).toHaveTextContent('10월')
    expect(months[1].tagName).toBe('SPAN')
    expect(months[1]).toHaveTextContent('')
    expect(screen.getByText('연중 행사')).toBeInTheDocument()
    expect(container.querySelector('.history-timeline__event--highlight')).toHaveTextContent(
      '새 홈페이지'
    )
  })

  it('오시는 길: 거점 카드 2개(주소 · 연락처 · 길찾기) + 지도 (T-314b)', () => {
    const { container } = renderPage('about-location')
    const location = container.querySelector('section.corp-location') as HTMLElement
    expect(location.querySelectorAll('.corp-card')).toHaveLength(2)
    expect(within(location).getAllByText(/테헤란로 425/).length).toBeGreaterThan(0)
    expect(within(location).getAllByRole('link', { name: /카카오맵 길찾기/ })[0]).toHaveAttribute('target', '_blank')
    expect(location.querySelector('iframe')).toHaveAttribute('title', expect.stringContaining('지도'))
  })

  it('page: 링크: 사업체 주소 · 미리보기 주소로 바꾸고, 없는 페이지는 #', () => {
    renderPage('recruit')
    expect(screen.getAllByRole('link', { name: /지원하기/ })[0]).toHaveAttribute('href', '/demo/inquiry')
    cleanup()
    renderPage('recruit', 'tpl=TPL_DYNA')
    expect(screen.getAllByRole('link', { name: /지원하기/ })[0]).toHaveAttribute(
      'href',
      '/demo/preview?tpl=TPL_DYNA&page=inquiry',
    )
  })

  it('미리보기에서는 메뉴·탭 링크가 미리보기 주소를 유지한다', () => {
    renderPage('about', 'tpl=TPL_DYNA')
    const tabs = screen.getByRole('navigation', { name: '하위 메뉴' })
    expect(within(tabs).getByRole('link', { name: '연혁' })).toHaveAttribute(
      'href',
      '/demo/preview?tpl=TPL_DYNA&page=about-history',
    )
  })
})

describe('RichLine (T-122)', () => {
  it('줄바꿈은 <br> + 공백, **굵게**는 <strong>, HTML 은 글자 그대로', () => {
    const { container } = render(
      <p>
        <RichLine text={'첫 줄\n**굵은 둘째** <b>x</b>'} />
      </p>,
    )
    expect(container.querySelectorAll('br')).toHaveLength(1)
    expect(container.querySelector('strong')).toHaveTextContent('굵은 둘째')
    expect(container.querySelector('b')).toBeNull()
    expect(container.textContent).toBe('첫 줄\n굵은 둘째 <b>x</b>')
  })
})

describe('게시판을 2단계 메뉴에 (T-216)', () => {
  const press = {
    id: 'b1',
    name: '보도자료',
    slug: 'press',
    description: '',
    board_type: 'LIST' as const,
    menu_parent: 'about',
  }
  const renderWith = (pageKey: string, boards: (typeof press)[], board?: typeof press) =>
    render(
      <DynaTemplate
        site={site}
        tenantSlug="demo"
        pageKey={pageKey}
        sections={resolvePageSections(dynaManifest, dynaSample, [], pageKey)}
        siteInfo={resolveSiteInfo(dynaSample, site)}
        preview={false}
        boards={boards}
        board={board}
      />,
    )
  // 상단 메뉴 칸만 — 하위 메뉴 드롭다운은 빼고 (T-314a)
  const gnb = () =>
    Array.from(
      screen.getByRole('navigation', { name: '주 메뉴' }).querySelectorAll('a.header__menu-link'),
    ).map((a) => a.textContent)
  const dropdown = (title: string) =>
    Array.from(
      Array.from(screen.getByRole('navigation', { name: '주 메뉴' }).querySelectorAll('.header__menu-item'))
        .find((li) => li.querySelector('.header__menu-link')?.textContent === title)
        ?.querySelectorAll('.header__sub-link') ?? [],
    ).map((a) => a.textContent)

  it('묶음 아래 게시판은 상단 메뉴에서 빠지고 그 묶음의 하위 탭 끝에 나온다', () => {
    renderWith('about', [press])
    expect(gnb()).not.toContain('보도자료')
    // 상단 메뉴 드롭다운에는 묶음 페이지 + 게시판 (T-314a)
    expect(dropdown('회사소개')).toEqual(['회사개요', 'CEO 인사말', '연혁', '비전·핵심가치', '조직도', '오시는 길', '보도자료'])
    const tabs = screen.getByRole('navigation', { name: '하위 메뉴' })
    expect(within(tabs).getAllByRole('link').map((a) => a.textContent)).toEqual([
      '회사개요', 'CEO 인사말', '연혁', '비전·핵심가치', '조직도', '오시는 길', '보도자료',
    ])
    expect(within(tabs).getByRole('link', { name: '보도자료' })).toHaveAttribute(
      'href',
      '/demo/b/press',
    )
  })

  it('게시판 화면에서도 같은 하위 탭 — 지금 게시판 표시', () => {
    renderWith('b/press', [press], press)
    const tabs = screen.getByRole('navigation', { name: '하위 메뉴' })
    expect(within(tabs).getByRole('link', { name: '보도자료' })).toHaveAttribute(
      'aria-current',
      'page',
    )
    expect(within(tabs).getByRole('link', { name: '회사개요' })).toBeInTheDocument()
  })

  it('홍보센터 묶음 아래 게시판도 하위 탭 끝에 (T-314d)', () => {
    renderWith('notice', [{ ...press, menu_parent: 'notice' }])
    const tabs = screen.getByRole('navigation', { name: '하위 메뉴' })
    expect(within(tabs).getAllByRole('link').map((a) => a.textContent)).toEqual([
      '공지사항',
      '회사소식·뉴스',
      '자료실',
      '보도자료',
    ])
  })

  it('이 템플릿에 없는 묶음이면 상단 메뉴로 돌아간다', () => {
    renderWith('about', [{ ...press, menu_parent: 'careers' }])
    expect(gnb()).toContain('보도자료')
  })
})
