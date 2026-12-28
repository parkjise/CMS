import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, within } from '@testing-library/react'
import {
  customPages,
  type PublicPage,
  type PublicSection,
  type PublicSite,
  routePages,
} from '@/lib/publicSite.types'

// 공통 페이지 (T-359b) — 템플릿을 바꿀 때 이전 템플릿에만 있던 페이지를 같은 주소로 남긴 것.
// 코드형 템플릿에서 직접 만든 페이지처럼 주소 · 메뉴 · 사이트맵에 나오고, 본문은 공통 블록

const { fetchPublicSite, fetchSitemapPosts, renderer } = vi.hoisted(() => ({
  fetchPublicSite: vi.fn<(slug: string) => Promise<PublicSite | null>>(),
  fetchSitemapPosts: vi.fn(),
  renderer: vi.fn(),
}))
vi.mock('next/headers', () => ({ headers: async () => new Headers() }))
vi.mock('@/lib/publicSite', () => ({ fetchPublicSite: (slug: string) => fetchPublicSite(slug) }))
vi.mock('@/lib/publicPosts', async (original) => ({
  ...(await original<typeof import('@/lib/publicPosts')>()),
  fetchSitemapPosts,
}))
vi.mock('next/navigation', async (original) => ({
  ...(await original<typeof import('next/navigation')>()),
  notFound: () => {
    throw new Error('NEXT_NOT_FOUND')
  },
}))
vi.mock('@/templates/CodeTemplateRenderer', () => ({
  CodeTemplateRenderer: (props: { pageKey: string }) => {
    renderer(props)
    return <div data-testid="code-template">{props.pageKey}</div>
  },
}))

vi.mock('@/components/edit/EditToolbar', () => ({ EditToolbar: () => null }))
vi.mock('@/components/layout/FloatingButtons', () => ({ FloatingButtons: () => null }))

import { GET } from '@/app/[tenant_slug]/sitemap.xml/route'
import { CodeRoutePage, codeRouteMetadata } from '@/templates/codeRoute'
import { dynaEntry } from '@/templates/dyna/entry'
import LumaTemplate from '@/templates/luma/Template'
import { lumaManifest } from '@/templates/luma/manifest'
import { lumaSample } from '@/templates/luma/sample-content'
import { resolvePageSections, resolveSiteInfo } from '@/templates/shared/resolveSections'

beforeAll(() => {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: false,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }))
})

beforeEach(() => {
  vi.clearAllMocks()
  fetchSitemapPosts.mockResolvedValue([])
})

const page = (key: string, over: Partial<PublicPage> = {}): PublicPage => ({
  page_key: key,
  title: key,
  origin: 'COMMON',
  parent_key: null,
  show_in_menu: true,
  is_public: true,
  seo_title: null,
  seo_description: null,
  og_image_url: null,
  noindex: false,
  ...over,
})

const site = (
  pages: PublicPage[],
  renderer: 'code' | 'theme' = 'code',
  sections: PublicSection[] = []
): PublicSite =>
  ({
    member: { enabled: false, reservations: false, social_login: false },
    tenant: {
      id: 't',
      slug: 'demo',
      name: '데모',
      template_type: 'GENERAL',
      plan_type: 'STANDARD',
      custom_domain: null,
    },
    sections,
    seo_settings: null,
    sns_settings: null,
    template: { renderer, code: renderer === 'code' ? 'TPL_DYNA' : null },
    boards: [],
    pages,
  }) as unknown as PublicSite

const setting = (key: string, value: string) => ({
  field_key: key,
  field_value: value,
  value_type: 'STRING',
  is_sample: false,
})

const section = (
  id: string,
  type: string,
  pageKey: string,
  order: number,
  settings: Record<string, string> = {}
): PublicSection => ({
  id,
  section_type: type,
  label: id,
  display_order: order,
  is_active: true,
  page_key: pageKey,
  settings: Object.entries(settings).map(([k, v]) => setting(k, v)),
})

describe('공통 페이지 목록', () => {
  it('코드형이면 직접 만든 페이지와 함께 주소 · 메뉴 목록에, 숨기면 빠진다', () => {
    const s = site([
      page('about-history', { title: '연혁', parent_key: 'about' }),
      page('quiet', { is_public: false }),
      page('event', { origin: 'CUSTOM' }),
      page('about', { origin: 'TEMPLATE' }),
    ])
    expect(customPages(s).map((p) => p.page_key)).toEqual(['about-history', 'event'])
    expect(routePages(s).map((p) => p.page_key)).toEqual(['about-history', 'event'])
  })

  it('테마형은 공통 블록을 그리지 않아 공통 페이지를 빼고 직접 만든 페이지만', () => {
    const s = site([page('about-history'), page('event', { origin: 'CUSTOM' })], 'theme')
    expect(customPages(s).map((p) => p.page_key)).toEqual(['event'])
    expect(routePages(s).map((p) => p.page_key)).toEqual(['event'])
  })
})

describe('공통 페이지 주소', () => {
  const route = (path?: string[]) =>
    CodeRoutePage({ entry: dynaEntry, params: { tenant_slug: 'demo', path }, searchParams: {} })
  const meta = (path?: string[]) => codeRouteMetadata(dynaEntry, { tenant_slug: 'demo', path })

  it('템플릿에 없는 주소라도 공통 페이지면 그린다, 숨긴 공통 페이지는 404', async () => {
    // treatment 는 루마 페이지 — 다이나로 바꾼 뒤 남은 공통 페이지
    fetchPublicSite.mockResolvedValue(
      site([page('treatment', { title: '진료 안내' }), page('quiet', { is_public: false })])
    )
    render(await route(['treatment']))
    expect(screen.getByTestId('code-template')).toHaveTextContent('treatment')
    expect((await meta(['treatment'])).title).toBe('진료 안내 | 데모')
    await expect(route(['quiet'])).rejects.toThrow('NEXT_NOT_FOUND')
    await expect(route(['treatment', '1'])).rejects.toThrow('NEXT_NOT_FOUND')
  })

  it('사이트맵에 넣고 검색 제외 공통 페이지는 뺀다', async () => {
    fetchPublicSite.mockResolvedValue(
      site([page('treatment'), page('hidden-search', { noindex: true })])
    )
    const res = await GET(new Request('http://x/sitemap.xml'), {
      params: Promise.resolve({ tenant_slug: 'demo' }),
    })
    const found = [...(await res.text()).matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1])
    expect(found).toContain('http://localhost:3000/demo/treatment')
    expect(found).not.toContain('http://localhost:3000/demo/hidden-search')
  })
})

describe('루마에서 그리는 공통 페이지', () => {
  const renderLuma = (pageKey: string, s: PublicSite) =>
    render(
      <LumaTemplate
        site={s}
        tenantSlug="demo"
        pageKey={pageKey}
        sections={resolvePageSections(lumaManifest, lumaSample, s.sections, pageKey)}
        siteInfo={resolveSiteInfo(lumaSample, s)}
        preview={false}
      />
    )

  it('옮긴 상단 제목 띠가 있으면 이름만 있는 상단을 겹쳐 그리지 않는다', () => {
    const s = site([page('about-history', { title: '연혁', parent_key: 'about' })], 'code', [
      section('hero', 'SUB_HERO', 'about-history', 0, { title: '우리 걸어온 길' }),
      section('timeline', 'CONTENT_BLOCK', 'about-history', 1, {
        layout: 'common-timeline',
        title: '연혁',
        events: JSON.stringify([{ year: '2024', event: '본사 이전' }]),
      }),
    ])
    const { container } = renderLuma('about-history', s)
    expect(container.querySelector('.luma-page-title')).toBeNull()
    expect(screen.getAllByText('우리 걸어온 길').length).toBeGreaterThan(0)
    expect(screen.getAllByText('본사 이전').length).toBeGreaterThan(0)
  })

  it('상단 띠가 없으면 페이지 이름 상단, 상위 묶음 아래 하위 메뉴로 링크', () => {
    const s = site([page('about-history', { title: '연혁', parent_key: 'about' })], 'code', [
      section('text', 'CONTENT_BLOCK', 'about-history', 0, {
        layout: 'common-richtext',
        body: '<p>본문</p>',
      }),
    ])
    const { container } = renderLuma('about-history', s)
    expect(container.querySelector('.luma-page-title')).toHaveTextContent('연혁')
    const links = [...container.querySelectorAll('a[href="/demo/about-history"]')]
    expect(links.length).toBeGreaterThan(0)
  })
})

// 인수 테스트 (T-359d, 전환 기획서 7장) — 새 템플릿에 없는 부모 · 자식 페이지, 원본 8장
describe('인수 — 없는 부모 · 자식 페이지와 카드 8장 (루마)', () => {
  const cards = Array.from({ length: 8 }, (_, i) => ({
    image_url: `/uploads/card-${i + 1}.webp`,
    image_alt: `제품 ${i + 1} 사진`,
    title: `제품 ${i + 1}`,
    link_url: `/products/${i + 1}`,
  }))
  const s = site(
    [
      page('business', { title: '사업 소개' }),
      page('business-products', { title: '제품', parent_key: 'business' }),
    ],
    'code',
    [
      section('cards', 'CONTENT_BLOCK', 'business-products', 0, {
        layout: 'common-cards',
        title: '제품',
        items: JSON.stringify(cards),
      }),
    ]
  )
  const renderLuma = () =>
    render(
      <LumaTemplate
        site={s}
        tenantSlug="demo"
        pageKey="business-products"
        sections={resolvePageSections(lumaManifest, lumaSample, s.sections, 'business-products')}
        siteInfo={resolveSiteInfo(lumaSample, s)}
        preview={false}
      />
    )

  it('카드 8장 모두 한 번씩 — 순서 · 대체 텍스트 · 링크', () => {
    const { container } = renderLuma()
    const block = container.querySelector('[data-common-block="common-cards"]') as HTMLElement
    const alts = [...block.querySelectorAll('img')].map((img) => img.getAttribute('alt'))
    expect(alts).toEqual(cards.map((c) => c.image_alt))
    const links = [...block.querySelectorAll('a.cb-item-link')].map((a) => a.getAttribute('href'))
    expect(links).toEqual(cards.map((c) => c.link_url))
  })

  it('부모 메뉴 아래 자식 페이지 — PC 메뉴 · 모바일 전체 메뉴 · 위치 메뉴', () => {
    const { container } = renderLuma()
    const links = [...container.querySelectorAll('a[href="/demo/business-products"]')]
    expect(links.length).toBeGreaterThan(0)
    expect(container.querySelector('a[href="/demo/business"]')).not.toBeNull()
    // 모바일 전체 메뉴를 열어도 부모 묶음 아래 자식이 있다
    fireEvent.click(screen.getByRole('button', { name: '전체 메뉴 열기' }))
    const drawer = screen.getByRole('navigation', { name: '모바일 전체 메뉴' })
    expect(within(drawer).getByText('사업 소개')).toBeInTheDocument()
    expect(within(drawer).getByRole('link', { name: '제품' })).toHaveAttribute(
      'href',
      '/demo/business-products'
    )
  })
})
