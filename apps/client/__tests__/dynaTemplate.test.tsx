import { beforeAll, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, within } from '@testing-library/react'
import type { PublicSite } from '@/lib/publicSite.types'
import { dynaManifest } from '@/templates/dyna/manifest'
import { dynaSample } from '@/templates/dyna/sample-content'
import { resolvePageSections, resolveSiteInfo } from '@/templates/shared/resolveSections'
import type { ResolvedSection } from '@/templates/shared/contracts'

// 슬라이드·애니메이션 라이브러리는 화면 구조 검증과 무관 → 가짜로 대체
vi.mock('swiper', () => ({
  default: class {
    destroy = vi.fn()
    slides: HTMLElement[] = []
    autoplay = { running: true, start: vi.fn(), stop: vi.fn() }
  },
}))
vi.mock('swiper/modules', () => ({ EffectCreative: {}, EffectFade: {}, A11y: {}, Autoplay: {}, Navigation: {}, Pagination: {} }))
vi.mock('gsap', () => ({
  gsap: {
    fromTo: vi.fn(),
    registerPlugin: vi.fn(),
    context: (fn: () => void) => {
      fn()
      return { revert: vi.fn() }
    },
  },
}))
vi.mock('gsap/ScrollTrigger', () => ({ ScrollTrigger: {} }))
vi.mock('@/lib/api', () => ({ publicApi: { post: vi.fn().mockResolvedValue({}) } }))
vi.mock('@/lib/recaptcha', () => ({ executeRecaptcha: vi.fn().mockResolvedValue(null) }))

import DynaTemplate from '@/templates/dyna/Template'
import { HeroSlider } from '@/templates/dyna/components/sections/HeroSlider'
import { VideoPlaylist } from '@/templates/dyna/components/sections/VideoPlaylist'
import { Stats } from '@/templates/dyna/components/sections/Stats'
import { NoticeLatest } from '@/templates/dyna/components/sections/NoticeLatest'
import { Header } from '@/templates/dyna/components/Header'
import { QuickMenu } from '@/templates/dyna/components/QuickMenu'
import { publicApi } from '@/lib/api'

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
  member: { enabled: true, reservations: true, social_login: true },
  tenant: {
    id: 't-1',
    slug: 'demo',
    name: '데모 의원',
    template_type: 'HOSPITAL',
    plan_type: 'BASIC',
    custom_domain: null,
  },
  sections: [],
  seo_settings: null,
  sns_settings: null,
  template: null,
}

const sections = resolvePageSections(dynaManifest, dynaSample, [], 'home')
const byType = (type: string) => sections.find((s) => s.section.section_type === type) as ResolvedSection
/** 섹션 설정 한 칸만 바꾼 사본 (목록 칸은 JSON) */
const withSetting = (type: string, key: string, value: unknown): ResolvedSection => {
  const base = byType(type)
  return {
    ...base,
    section: {
      ...base.section,
      settings: [
        ...base.section.settings.filter((item) => item.field_key !== key),
        { field_key: key, field_value: JSON.stringify(value), value_type: 'JSON' },
      ],
    },
  }
}

const EMPTY_SITE_SETTINGS = {
  phone: null,
  email: null,
  address: null,
  address_detail: null,
  hours_weekday: null,
  hours_saturday: null,
  hours_note: null,
  parking: null,
  ceo: null,
  business_number: null,
  logo_url: null,
  favicon_url: null,
}

/** 헤더 상단 메뉴 칸 — 하위 메뉴 드롭다운 링크는 빼고 (T-314a) */
const topMenuLinks = () =>
  Array.from(
    screen.getByRole('navigation', { name: '주 메뉴' }).querySelectorAll<HTMLAnchorElement>('a.header__menu-link'),
  )

describe('dyna 매니페스트 · 샘플 (T-121)', () => {
  it('코드형 SCSS 템플릿이고 메인 섹션 6종을 순서대로 그린다 (숫자 카드 T-298)', () => {
    expect(dynaManifest.renderer).toBe('code')
    expect(dynaManifest.styling).toBe('scss')
    expect(sections.map((s) => s.section.section_type)).toEqual([
      'HERO_SLIDER',
      'INTRO',
      'STATS',
      'SERVICES',
      'VIDEO_PLAYLIST',
      'NOTICE_LATEST',
    ])
  })

  it('샘플 이미지는 공용 경로 /templates/{key}/{version}/ 를 쓴다', () => {
    const json = JSON.stringify(dynaSample)
    const urls = json.match(/\/templates\/[^"]+\.(jpg|png|svg|avif|webp)/g) ?? []
    expect(urls.length).toBeGreaterThan(10)
    for (const url of urls) {
      expect(url.startsWith(`/templates/${dynaManifest.key}/${dynaManifest.version}/`)).toBe(true)
    }
  })

  it('샘플 JSON 의 섹션 타입은 모두 매니페스트가 지원한다 (T-120)', () => {
    for (const sections of Object.values(dynaSample.pages)) {
      for (const s of sections) {
        expect(dynaManifest.sections).toContain(s.section_type)
        expect(s.label).toBeTruthy()
      }
    }
    expect(dynaSample.version).toBe(dynaManifest.version)
  })

  it('매니페스트 css_variables 에 화면 폭별 간격 토큰을 넣지 않는다 (미디어쿼리 덮어쓰기 방지)', () => {
    const keys = Object.keys(dynaManifest.css_variables)
    expect(keys.some((k) => k.startsWith('spacing'))).toBe(false)
  })
})

describe('dyna 화면 (T-121)', () => {
  it('회원 기능(SITE_MEMBER)이 꺼진 사이트는 헤더 계정 메뉴를 숨긴다 (T-115)', () => {
    render(
      <DynaTemplate
        site={{ ...site, member: { enabled: false, reservations: false, social_login: false } }}
        tenantSlug="demo"
        pageKey="home"
        sections={sections}
        siteInfo={resolveSiteInfo(dynaSample, site)}
        preview={false}
      />,
    )
    expect(screen.queryByRole('link', { name: '로그인' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: '회원가입' })).not.toBeInTheDocument()
  })

  it('관리자 팝업은 메인 화면에서만 띄운다 (T-299)', () => {
    const withPopup: PublicSite = {
      ...site,
      popups: [
        {
          id: 'p1',
          title: '연말 휴진 안내',
          image_url: '/popup.webp',
          link_url: null,
          new_window: false,
          starts_at: null,
          ends_at: null,
        },
      ],
    }
    const props = { site: withPopup, tenantSlug: 'demo', sections, siteInfo: resolveSiteInfo(dynaSample, site), preview: false }
    const { unmount } = render(<DynaTemplate {...props} pageKey="home" />)
    expect(screen.getByRole('dialog', { name: '알림 팝업' })).toBeInTheDocument()
    expect(screen.getByAltText('연말 휴진 안내')).toBeInTheDocument()
    unmount()
    render(<DynaTemplate {...props} pageKey="about" sections={[]} />)
    expect(screen.queryByRole('dialog', { name: '알림 팝업' })).not.toBeInTheDocument()
  })

  it('SNS 노출 위치 (T-331) — 푸터를 끄면 푸터 카카오 버튼, 플로팅을 끄면 퀵메뉴 카카오만 빠진다', () => {
    const kakao = 'https://pf.kakao.com/_demo'
    const renderWith = (show: { show_in_footer?: boolean; show_floating?: boolean }) => {
      const withSns: PublicSite = {
        ...site,
        sns_settings: { kakao_url: kakao, instagram_url: null, facebook_url: null, youtube_url: null, blog_url: null, naver_url: null, ...show },
      }
      return render(
        <DynaTemplate
          site={withSns}
          tenantSlug="demo"
          pageKey="home"
          sections={sections}
          siteInfo={resolveSiteInfo(dynaSample, withSns)}
          preview={false}
        />,
      )
    }
    const footerKakao = () => screen.getByRole('contentinfo').querySelector(`a[href="${kakao}"]`)
    const quickKakao = () => screen.getByRole('complementary', { name: '빠른 메뉴' }).querySelector(`a[href="${kakao}"]`)
    const first = renderWith({ show_in_footer: false })
    expect(footerKakao()).toBeNull()
    expect(quickKakao()).not.toBeNull()
    first.unmount()
    renderWith({ show_floating: false })
    expect(footerKakao()).not.toBeNull()
    expect(quickKakao()).toBeNull()
  })

  it('템플릿 루트: 헤더 메뉴 · 메인 · 푸터 · 퀵메뉴를 그린다', () => {
    const info = resolveSiteInfo(dynaSample, {
      ...site,
      site_settings: { ...EMPTY_SITE_SETTINGS, phone: '02-9876-5432' },
    })
    render(
      <DynaTemplate
        site={site}
        tenantSlug="demo"
        pageKey="home"
        sections={sections}
        siteInfo={info}
        preview={false}
      />,
    )
    // 상단 메뉴 칸 (하위 메뉴 드롭다운은 빼고)
    expect(topMenuLinks().map((a) => a.getAttribute('href'))).toEqual([
      '/demo/about',
      '/demo/business',
      '/demo/portfolio',
      '/demo/notice',
      '/demo/inquiry',
    ])
    expect(screen.getByRole('link', { name: '로그인' })).toHaveAttribute('href', '/demo/member/login')
    expect(screen.getByRole('main')).toHaveAttribute('id', 'main')
    // 상호는 테넌트 이름
    expect(screen.getAllByText('데모 의원').length).toBeGreaterThan(0)
    expect(screen.getByRole('contentinfo')).toHaveTextContent('02-9876-5432')
    expect(screen.getByRole('complementary', { name: '빠른 메뉴' })).toBeInTheDocument()
  })

  describe('메뉴가 많을 때 헤더 (T-140-B)', () => {
    const renderHeader = (scrollWidth: number) => {
      vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockReturnValue(scrollWidth)
      vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(1000)
      const { container } = render(
        <DynaTemplate
          site={site}
          tenantSlug="demo"
          pageKey="home"
          sections={sections}
          siteInfo={resolveSiteInfo(dynaSample, site)}
          preview={false}
        />,
      )
      vi.restoreAllMocks()
      return container.querySelector('.header')
    }

    it('한 줄에 안 들어가면 토글로 접는다', () => {
      expect(renderHeader(1200)).toHaveClass('header--collapsed')
    })

    it('들어가면 그대로 펼친다', () => {
      expect(renderHeader(1000)).not.toHaveClass('header--collapsed')
    })
  })

  describe('새 게시판 메뉴 (T-140-B)', () => {
    const boards = [
      { id: 'b1', name: '병원 소식', slug: 'news', description: '', board_type: 'LIST' as const },
      { id: 'b2', name: '사진첩', slug: 'photos', description: '', board_type: 'GALLERY' as const },
    ]
    const menuLinks = (extra: Partial<Parameters<typeof DynaTemplate>[0]>) => {
      render(
        <DynaTemplate
          site={site}
          tenantSlug="demo"
          pageKey="home"
          sections={sections}
          siteInfo={resolveSiteInfo(dynaSample, site)}
          preview={false}
          boards={boards}
          {...extra}
        />,
      )
      return topMenuLinks().map((a) => [a.textContent, a.getAttribute('href')])
    }

    it('페이지 뒤에 게시판이 붙는다', () => {
      expect(menuLinks({}).slice(-2)).toEqual([
        ['병원 소식', '/demo/b/news'],
        ['사진첩', '/demo/b/photos'],
      ])
    })

    it('이름 · 순서 · 숨기기 설정이 반영된다', () => {
      const links = menuLinks({
        menuItems: [
          { key: 'board:b2', label: '갤러리', visible: true },
          { key: 'board:b1', label: null, visible: false },
        ],
      })
      expect(links[0]).toEqual(['갤러리', '/demo/b/photos'])
      expect(links.map(([, href]) => href)).not.toContain('/demo/b/news')
    })

    it('고객 도메인에서는 주소에 slug 가 없다', () => {
      expect(menuLinks({ onCustomDomain: true }).at(-2)).toEqual(['병원 소식', '/b/news'])
    })

    it('미리보기에서는 미리보기 주소를 유지한다', () => {
      const [, href] = menuLinks({ previewQuery: 'tpl=TPL_X&content=mine' }).at(-2)!
      expect(href).toBe('/demo/preview?tpl=TPL_X&content=mine&page=b%2Fnews')
    })

    it('사용 중인 게시판이 없으면 메뉴에 없다', () => {
      expect(menuLinks({ boards: [] }).map(([, href]) => href).join()).not.toContain('/b/')
    })
  })

  it('관리자 상단 메뉴 설정 — 순서 · 이름 · 숨기기가 헤더 메뉴에 반영된다 (T-036-B)', () => {
    render(
      <DynaTemplate
        site={site}
        tenantSlug="demo"
        pageKey="home"
        sections={sections}
        siteInfo={resolveSiteInfo(dynaSample, site)}
        preview={false}
        menuItems={[
          { key: 'business', label: '진료과목', visible: true },
          { key: 'about', label: null, visible: true },
          { key: 'notice', label: null, visible: false },
        ]}
      />,
    )
    const links = topMenuLinks()
    expect(links.map((a) => [a.textContent, a.getAttribute('href')])).toEqual([
      ['진료과목', '/demo/business'],
      ['회사소개', '/demo/about'],
      ['포트폴리오', '/demo/portfolio'],
      ['고객지원', '/demo/inquiry'],
    ])
  })

  it('휴대폰에서 숨긴 섹션 바로 앞에 표식을 둔다 — 감싸지 않음 (T-037-D)', () => {
    const [first, ...rest] = sections
    const hidden = {
      ...first,
      section: {
        ...first.section,
        settings: [
          ...first.section.settings,
          { field_key: 'mobile_hidden', field_value: 'true', value_type: 'BOOLEAN' },
        ],
      },
    }
    const { container } = render(
      <DynaTemplate
        site={site}
        tenantSlug="demo"
        pageKey="home"
        sections={[hidden, ...rest]}
        siteInfo={resolveSiteInfo(dynaSample, site)}
        preview={false}
      />,
    )
    const markers = container.querySelectorAll('main [data-mobile-hide]')
    expect(markers).toHaveLength(1)
    // 표식 다음 형제가 숨길 섹션 (메인 슬라이더)
    expect(markers[0].nextElementSibling).toHaveClass('hero-slider')
  })

  it('공통 설정이 비어 있으면 푸터에 샘플 사업체 정보를 보이지 않는다 (T-036-A)', () => {
    const info = resolveSiteInfo(dynaSample, { ...site, site_settings: null })
    render(
      <DynaTemplate
        site={site}
        tenantSlug="demo"
        pageKey="home"
        sections={sections}
        siteInfo={info}
        preview={false}
      />,
    )
    const footer = screen.getByRole('contentinfo')
    const sampleSite = dynaSample.site as Record<string, string>
    for (const key of ['phone', 'ceo', 'business_number', 'address', 'hours_weekday']) {
      expect(footer).not.toHaveTextContent(sampleSite[key])
    }
    // 비어 있는 블록은 제목째 숨긴다
    expect(within(footer).queryByRole('heading', { name: '운영 시간' })).not.toBeInTheDocument()
    expect(within(footer).queryByRole('heading', { name: '오시는 길' })).not.toBeInTheDocument()
    expect(within(footer).queryByRole('heading', { name: '고객 상담' })).not.toBeInTheDocument()
  })

  it('히어로: 슬라이드 수만큼 그리고 현재 슬라이드 카피만 보인다', () => {
    const { container } = render(<HeroSlider {...byType('HERO_SLIDER')} tenantSlug="demo" />)
    expect(container.querySelectorAll('.hero-slider__slide')).toHaveLength(3)
    const panels = container.querySelectorAll('.hero-slider__content')
    expect(panels).toHaveLength(3)
    expect([...panels].filter((p) => !(p as HTMLElement).hidden)).toHaveLength(1)
    expect(screen.getByText('초정밀 기술로 미래 산업의 기준을 만듭니다')).toBeVisible()
    // 첫 슬라이드는 목업처럼 소리 없는 영상 (T-314a)
    expect(container.querySelector('.hero-slider__slide--video video')).toHaveAttribute('src', expect.stringContaining('movie.mp4'))
    expect(screen.getByRole('button', { name: '자동 재생 정지' })).toBeInTheDocument()
  })

  it('히어로: 동영상 주소가 있는 슬라이드만 사진 위에 소리 없는 영상을 겹친다 (T-298)', () => {
    const slides = [
      { image_url: '/a.jpg', title: '영상 슬라이드', video_url: '/movie.mp4' },
      { image_url: '/b.jpg', title: '사진 슬라이드' },
    ]
    const { container } = render(<HeroSlider {...withSetting('HERO_SLIDER', 'slides', slides)} tenantSlug="demo" />)
    const videos = container.querySelectorAll('video')
    expect(videos).toHaveLength(1)
    const video = videos[0]
    expect(video).toHaveAttribute('src', '/movie.mp4')
    expect(video.muted).toBe(true)
    expect(video).toHaveAttribute('playsinline')
    expect(video).toHaveAttribute('aria-hidden', 'true')
    // 사진은 그대로 — 영상이 뜨기 전 첫 화면 · 동작 줄이기 설정의 대체 화면
    const [videoSlide, photoSlide] = container.querySelectorAll('.hero-slider__slide')
    expect(videoSlide).toHaveClass('hero-slider__slide--video')
    expect(videoSlide.querySelector('img')).not.toBeNull()
    expect(photoSlide).not.toHaveClass('hero-slider__slide--video')
  })

  it('숫자 카드: 샘플 5개는 목업 배치(--bento)로, 숫자 · 설명 · 아이콘을 그린다 (T-298)', () => {
    const { container } = render(<Stats {...byType('STATS')} tenantSlug="demo" />)
    expect(screen.getByRole('heading', { level: 2, name: '데이터와 기술로 증명하는 혁신, DYNATECH' })).toBeInTheDocument()
    const grid = container.querySelector('.data-sect__grid')
    expect(grid).toHaveClass('data-sect__grid--bento')
    expect(container.querySelectorAll('.data-sect__card')).toHaveLength(5)
    expect(screen.getByText('150+')).toHaveClass('data-sect__num')
    expect(screen.getByRole('heading', { level: 3, name: /국내외 고객사·파트너/ })).toBeInTheDocument()
    expect(container.querySelectorAll('.data-sect__media img')).toHaveLength(5)
    // 그림은 꾸밈 — 화면 읽기 프로그램에 읽히지 않는다
    container.querySelectorAll('.data-sect__media').forEach((media) => {
      expect(media).toHaveAttribute('aria-hidden', 'true')
    })
  })

  it('숫자 카드: 5개가 아니면 고른 격자, 아이콘이 없는 카드는 그림 자리를 비운다 (T-298)', () => {
    const stats = [
      { number: '10', label: '하나', icon_url: '/i.webp' },
      { number: '20', label: '둘' },
      { number: '30', label: '셋', icon_url: '' },
    ]
    const { container } = render(<Stats {...withSetting('STATS', 'stats', stats)} tenantSlug="demo" />)
    expect(container.querySelector('.data-sect__grid')).not.toHaveClass('data-sect__grid--bento')
    expect(container.querySelectorAll('.data-sect__card')).toHaveLength(3)
    expect(container.querySelectorAll('.data-sect__media')).toHaveLength(1)
  })

  it('영상: 목록을 누르면 대표 영상이 바뀌고, 재생을 눌러야 iframe 을 불러온다', () => {
    const { container } = render(<VideoPlaylist {...byType('VIDEO_PLAYLIST')} tenantSlug="demo" />)
    expect(container.querySelector('iframe')).toBeNull()
    const links = container.querySelectorAll('.video-playlist__link')
    fireEvent.click(links[2])
    expect(links[2]).toHaveAttribute('aria-current', 'true')
    expect(links[0]).not.toHaveAttribute('aria-current')
    fireEvent.click(screen.getByRole('button', { name: /영상 재생/ }))
    const iframe = container.querySelector('iframe')
    expect(iframe).toHaveAttribute('src', expect.stringContaining('youtube-nocookie.com/embed/VIDEO_ID_3'))
    expect(iframe).toHaveAttribute('title', expect.stringContaining('R&D 스토리'))
  })

  it('공지: 날짜를 점 형식으로 보여주고 목록 페이지로 연결한다', () => {
    render(<NoticeLatest {...byType('NOTICE_LATEST')} tenantSlug="demo" listHref="/demo/notice" />)
    expect(screen.getByText('2026.10.20')).toHaveAttribute('dateTime', '2026-10-20')
    expect(screen.getByRole('link', { name: /VIEW MORE/ })).toHaveAttribute('href', '/demo/notice')
  })

  it('헤더: 전체 메뉴 버튼으로 열고 Esc 로 닫는다 — 메뉴마다 카드, 하위 메뉴 · 고객 상담 (T-314a)', () => {
    const { container } = render(
      <Header
        brandName="데모"
        logoUrl="/logo.svg"
        homeHref="/demo"
        menu={[
          {
            href: '/demo/about',
            title: '회사소개',
            en: 'Company',
            children: [
              { href: '/demo/about', title: '회사개요' },
              { href: '/demo/about-history', title: '연혁' },
            ],
          },
        ]}
        account={[]}
        tenantSlug="demo"
        allMenu={{
          phone: '02-555-8890',
          hours: [{ days: '평일', time: '09:00 - 18:00' }],
          contact: { href: '/demo/inquiry', title: '문의하기' },
          links: [{ href: '/demo/privacy', title: '개인정보처리방침' }],
        }}
      />,
    )
    // 넓은 화면 드롭다운 — 하위 메뉴
    expect(container.querySelectorAll('.header__sub-menu .header__sub-link')).toHaveLength(2)
    const allMenu = container.querySelector('#all-menu')
    expect(allMenu).toHaveAttribute('aria-hidden', 'true')

    const toggle = screen.getByRole('button', { name: '전체 메뉴 열기' })
    fireEvent.click(toggle)
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    expect(allMenu).toHaveClass('all-menu--open')
    expect(document.body.style.overflow).toBe('hidden')
    const dialog = screen.getByRole('dialog', { name: '사이트 전체메뉴' })
    expect(dialog).toHaveTextContent('Company')
    expect(within(dialog).getByRole('link', { name: '연혁' })).toHaveAttribute('href', '/demo/about-history')
    expect(screen.getByRole('link', { name: '02-555-8890' })).toHaveAttribute('href', 'tel:025558890')
    expect(screen.getByRole('link', { name: /문의하기/ })).toHaveAttribute('href', '/demo/inquiry')

    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.getByRole('button', { name: '전체 메뉴 열기' })).toHaveAttribute('aria-expanded', 'false')
    expect(allMenu).not.toHaveClass('all-menu--open')
    expect(document.body.style.overflow).toBe('')
  })

  it('간편상담: 필수값 안내 후, 올바르게 입력하면 문의 API 로 접수한다', async () => {
    render(<QuickMenu tenantSlug="demo" links={[]} phone="02-1234-5678" locationHref="/demo/about-location" />)
    fireEvent.click(screen.getAllByRole('button', { name: /간편상담/ })[0])
    const submit = screen.getByRole('button', { name: '신청하기' })
    fireEvent.click(submit)
    expect(await screen.findByText('필수 항목을 입력해주세요.')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText(/이름을 입력해주세요/), { target: { value: '홍길동' } })
    fireEvent.change(screen.getByLabelText(/연락처를 입력해주세요/), { target: { value: '010-1234-5678' } })
    fireEvent.change(screen.getByLabelText('상담 분야'), { target: { value: '예약 · 일정' } })
    fireEvent.click(screen.getByLabelText(/상담 연락 수신 동의/))
    fireEvent.click(screen.getByLabelText(/개인정보 수집 및 이용 동의/))
    fireEvent.click(submit)

    expect(await screen.findByText(/상담 신청이 접수되었습니다/)).toBeInTheDocument()
    expect(publicApi.post).toHaveBeenCalledWith(
      '/inquiries',
      // 필수 개인정보 동의 체크박스 → 동의 기록 (T-224)
      expect.objectContaining({ name: '홍길동', phone: '010-1234-5678', inquiry_type: 'GENERAL', privacy_agree: true }),
      { params: { tenant_slug: 'demo' } },
    )
  })
})
