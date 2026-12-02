import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { PublicMenuNode } from '@cms/types'
import { Navbar } from '@/components/layout/Navbar'
import { customPages, type PublicPage, type PublicSite, routePages } from '@/lib/publicSite.types'
import {
  hreflangOf,
  isLocaleRoot,
  languageLinks,
  localePages,
  localizeMenu,
  versionsOf,
} from '@/lib/siteLocale'

// 사이트 언어 · 언어 페이지 주소 · hreflang · 언어 메뉴 (T-284, CM-08 · G-4)

const page = (page_key: string, over: Partial<PublicPage> = {}): PublicPage => ({
  page_key,
  title: page_key,
  origin: 'CUSTOM',
  parent_key: null,
  show_in_menu: true,
  is_public: true,
  seo_title: null,
  seo_description: null,
  og_image_url: null,
  noindex: false,
  locale: 'ko',
  ...over,
})

const site = {
  tenant: { name: '바른치과', slug: 'demo' },
  sections: [],
  seo_settings: null,
  sns_settings: null,
  template: null,
  locales: [
    { code: 'ko', label: '한국어', home_key: 'home' },
    { code: 'en', label: 'English', home_key: 'en' },
    { code: 'ja', label: '日本語', home_key: 'ja' },
  ],
  pages: [
    page('home', { id: 'p-home', origin: 'TEMPLATE' }),
    page('about', { id: 'p-about', title: '소개' }),
    page('team', { id: 'p-team', title: '팀', parent_key: 'about' }),
    page('en', { id: 'e-root', locale: 'en', source_page_id: 'p-home', title: 'Home' }),
    page('en/about', {
      id: 'e-about',
      locale: 'en',
      source_page_id: 'p-about',
      parent_key: 'en',
      title: 'About',
    }),
    page('ja', { id: 'j-root', locale: 'ja', source_page_id: 'p-home', title: 'ホーム' }),
    page('ja/about', {
      id: 'j-about',
      locale: 'ja',
      source_page_id: 'p-about',
      parent_key: 'ja',
      is_public: false,
    }),
  ],
} as unknown as PublicSite

const of = (key: string) => site.pages!.find((p) => p.page_key === key)!

describe('언어 페이지 고르기', () => {
  it('메뉴용 목록은 기본 언어만, 주소로 찾는 목록은 언어 버전까지', () => {
    expect(customPages(site).map((p) => p.page_key)).toEqual(['about', 'team'])
    expect(routePages(site).map((p) => p.page_key)).toEqual([
      'about',
      'team',
      'en',
      'en/about',
      'ja',
    ])
    expect(isLocaleRoot(of('en'))).toBe(true)
    expect(isLocaleRoot(of('en/about'))).toBe(false)
    // 언어 홈 바로 아래는 그 언어 메뉴의 맨 위
    expect(localePages(site, 'en').map((p) => [p.page_key, p.parent_key])).toEqual([
      ['en/about', null],
    ])
  })

  it('같은 화면의 언어 버전 — 숨긴 버전은 없음, 홈은 언어 홈끼리', () => {
    expect(versionsOf({ site, key: 'about', page: of('about') })).toEqual({
      ko: 'about',
      en: 'en/about',
    })
    expect(versionsOf({ site, key: 'en/about', page: of('en/about') })).toEqual({
      ko: 'about',
      en: 'en/about',
    })
    expect(versionsOf({ site, key: 'home' })).toEqual({ ko: 'home', en: 'en', ja: 'ja' })
    expect(versionsOf({ site, key: 'team', page: of('team') })).toEqual({ ko: 'team' })
  })

  it('언어 바꾸기 — 버전이 없으면 그 언어 홈으로', () => {
    expect(languageLinks({ site, key: 'about', page: of('about') }, '/demo')).toEqual([
      { code: 'ko', label: '한국어', href: '/demo/about', current: true },
      { code: 'en', label: 'English', href: '/demo/en/about', current: false },
      { code: 'ja', label: '日本語', href: '/demo/ja', current: false },
    ])
    expect(languageLinks({ site, key: 'en', page: of('en') }, '')[0]).toEqual({
      code: 'ko',
      label: '한국어',
      href: '/',
      current: false,
    })
    expect(languageLinks({ site: { ...site, locales: [] }, key: 'home' }, '/demo')).toEqual([])
  })

  it('hreflang — 있는 버전만, 기본 언어가 x-default, 버전이 하나면 없음', () => {
    expect(hreflangOf({ site, key: 'about', page: of('about') }, 'https://ex.com')).toEqual({
      ko: 'https://ex.com/about',
      en: 'https://ex.com/en/about',
      'x-default': 'https://ex.com/about',
    })
    expect(hreflangOf({ site, key: 'team', page: of('team') }, 'https://ex.com')).toBeUndefined()
    expect(hreflangOf({ site, key: 'home' }, '/demo')?.['x-default']).toBe('/demo')
  })

  it('언어 메뉴 — 페이지는 그 언어 버전 이름 · 주소로, 버전 없는 페이지 · 빈 묶음은 빼고 게시판은 그대로', () => {
    const tree = [
      {
        label: '소개',
        type: 'page',
        target: 'about',
        children: [{ label: '팀', type: 'page', target: 'team', children: [] }],
      },
      {
        label: '진료 안내',
        type: 'group',
        children: [{ label: '팀', type: 'page', target: 'team', children: [] }],
      },
      { label: '소식', type: 'board', target: 'b1', slug: 'news', children: [] },
      { label: '배너', type: 'page', target: '11111111-1111-1111-1111-111111111111', children: [] },
    ] as unknown as PublicMenuNode[]
    expect(localizeMenu(tree, site, 'en')).toEqual([
      { label: 'About', type: 'page', target: 'en/about', children: [] },
      { label: '소식', type: 'board', target: 'b1', slug: 'news', children: [] },
    ])
  })
})

describe('Navbar 언어 바꾸기', () => {
  it('두 언어 이상이면 언어 목록 · 지금 언어 표시, 언어 홈으로 가는 로고', () => {
    render(
      <Navbar
        tenantName="바른치과"
        sections={[]}
        site={{ slug: 'demo', subPage: true, homeKey: 'en', pages: localePages(site, 'en') }}
        languages={languageLinks({ site, key: 'en/about', page: of('en/about') }, '/demo')}
      />
    )
    const lists = screen.getAllByRole('list', { name: '언어 · Language' })
    const english = within(lists[0]).getByRole('link', { name: 'English' })
    expect(english).toHaveAttribute('aria-current', 'true')
    expect(english).toHaveAttribute('hreflang', 'en')
    expect(within(lists[0]).getByRole('link', { name: '한국어' })).toHaveAttribute(
      'href',
      '/demo/about'
    )
    expect(screen.getByRole('link', { name: '바른치과 홈으로 이동' })).toHaveAttribute(
      'href',
      '/demo/en'
    )
    expect(screen.getByRole('link', { name: 'About' })).toHaveAttribute('href', '/demo/en/about')
  })

  it('언어가 하나면 그리지 않는다', () => {
    render(<Navbar tenantName="바른치과" sections={[]} site={{ slug: 'demo' }} languages={[]} />)
    expect(screen.queryByRole('list', { name: '언어 · Language' })).not.toBeInTheDocument()
  })
})

describe('언어 페이지 콘텐츠 (T-285)', () => {
  it('섹션 주소의 첫 단계로 언어를 안다', async () => {
    const { localeOfKey } = await import('@/lib/siteLocale')
    expect(localeOfKey('en')).toBe('en')
    expect(localeOfKey('ja/about/team')).toBe('ja')
    expect(localeOfKey('english')).toBe('ko')
    expect(localeOfKey('home')).toBe('ko')
  })
})
