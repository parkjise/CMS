import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { PublicPage, PublicSection, PublicSite } from '@/lib/publicSite.types'

// 잠긴 페이지 (T-306, Phase 27 — 페이지 접근 권한 PM-02)

const { fetchPublicSite, renderer, refresh, cookieJar } = vi.hoisted(() => ({
  fetchPublicSite: vi.fn<(slug: string) => Promise<PublicSite | null>>(),
  renderer: vi.fn(),
  refresh: vi.fn(),
  cookieJar: new Map<string, string>(),
}))
vi.mock('next/headers', () => ({
  headers: async () => new Headers(),
  cookies: async () => ({
    get: (name: string) => (cookieJar.has(name) ? { value: cookieJar.get(name)! } : undefined),
  }),
}))
vi.mock('@/lib/publicSite', () => ({ fetchPublicSite: (slug: string) => fetchPublicSite(slug) }))
vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('NEXT_NOT_FOUND')
  },
  useRouter: () => ({ refresh }),
}))
vi.mock('@/templates/CodeTemplateRenderer', () => ({
  CodeTemplateRenderer: (props: { pageKey: string; locked?: { title: string } }) => {
    renderer(props)
    return <div data-testid="code-template">{props.locked ? 'locked' : props.pageKey}</div>
  },
}))
vi.mock('@/components/edit/EditToolbar', () => ({ EditToolbar: () => null }))
vi.mock('@/components/layout/FloatingButtons', () => ({ FloatingButtons: () => null }))
vi.mock('@/components/layout/Footer', () => ({ Footer: () => null }))
vi.mock('@/components/sections/SectionRenderer', () => ({
  SectionRenderer: ({ section }: { section: { id: string } }) => (
    <div data-testid="section">{section.id}</div>
  ),
}))

import ThemeCustomPage from '@/app/[tenant_slug]/[...page_path]/page'
import { type PageLock, loadLockedPage, memberTokenCookie, pageTokenCookie } from '@/lib/pageAccess'
import { useMemberStore } from '@/lib/memberStore'
import { CodeRoutePage } from '@/templates/codeRoute'
import { hospitalAEntry } from '@/templates/hospital-a/entry'
import { hospitalAManifest } from '@/templates/hospital-a/manifest'
import { hospitalASample } from '@/templates/hospital-a/sample-content'
import HospitalATemplate from '@/templates/hospital-a/Template'
import { restaurantOlivaManifest } from '@/templates/restaurant-oliva/manifest'
import { restaurantOlivaSample } from '@/templates/restaurant-oliva/sample-content'
import RestaurantOlivaTemplate from '@/templates/restaurant-oliva/Template'
import { PageLockGate } from '@/templates/shared/lock/PageLockGate'
import { resolvePageSections, resolveSiteInfo } from '@/templates/shared/resolveSections'

const page = (key: string, over: Partial<PublicPage> = {}): PublicPage => ({
  page_key: key,
  title: key,
  origin: 'CUSTOM',
  parent_key: null,
  show_in_menu: true,
  is_public: true,
  seo_title: null,
  seo_description: null,
  og_image_url: null,
  noindex: false,
  ...over,
})

const section = (id: string, pageKey: string): PublicSection =>
  ({
    id,
    section_type: 'INTRO',
    label: id,
    display_order: 1,
    is_active: true,
    page_key: pageKey,
    settings: [],
  }) as unknown as PublicSection

const site = (pages: PublicPage[], renderer: 'code' | 'theme' = 'code'): PublicSite =>
  ({
    tenant: {
      id: 't',
      slug: 'demo',
      name: '데모',
      template_type: 'HOSPITAL',
      plan_type: 'STANDARD',
      custom_domain: null,
    },
    sections: [],
    seo_settings: null,
    sns_settings: null,
    template:
      renderer === 'code'
        ? { renderer: 'code', code: 'TPL_HOSPITAL_A' }
        : { renderer: 'theme', code: 'HOSPITAL_CLEAN' },
    member: { enabled: true, reservations: false, social_login: false },
    boards: [],
    pages,
  }) as unknown as PublicSite

const okResponse = (data: unknown) =>
  ({ ok: true, status: 200, json: async () => ({ data }) }) as Response
const errorResponse = (status: number) =>
  ({ ok: false, status, json: async () => ({}) }) as Response

const passwordLock: PageLock = { level: 'PASSWORD', status: 'password', sentMemberToken: null }
const memberLock: PageLock = { level: 'MEMBERS', status: 'login', sentMemberToken: null }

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
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
  )
  cookieJar.clear()
  document.cookie.split(';').forEach((c) => {
    const name = c.split('=')[0].trim()
    if (name) document.cookie = `${name}=; Path=/; Max-Age=0`
  })
  useMemberStore.setState({ slug: 'demo', member: null, accessToken: null, status: 'ready' })
})

afterEach(() => vi.unstubAllGlobals())

describe('loadLockedPage — 쿠키 토큰으로 섹션 받기', () => {
  const locked = page('vip', { access_level: 'PASSWORD' })
  const jar = (values: Record<string, string>) => ({
    get: (name: string) => (name in values ? { value: values[name] } : undefined),
  })

  it('토큰이 없으면 묻지 않고 잠금', async () => {
    const fetcher = vi.fn()
    const result = await loadLockedPage('demo', locked, jar({}), fetcher)
    expect(result).toEqual({ kind: 'locked', lock: passwordLock })
    expect(fetcher).not.toHaveBeenCalled()
  })

  it('열람 토큰은 X-Page-Access 로, 캐시 없이 — 맞으면 섹션', async () => {
    const fetcher = vi.fn().mockResolvedValue(okResponse([section('a', 'vip')]))
    const result = await loadLockedPage(
      'demo',
      locked,
      jar({ [pageTokenCookie('demo', 'vip')]: 'tok' }),
      fetcher
    )
    expect(result).toEqual({ kind: 'open', sections: [section('a', 'vip')] })
    const [url, init] = fetcher.mock.calls[0]
    expect(url).toContain('/public/site/demo/page-sections?page_key=vip')
    expect(init).toMatchObject({ cache: 'no-store', headers: { 'X-Page-Access': 'tok' } })
  })

  it('회원만은 회원 토큰을 Authorization 으로, 거절되면 보낸 토큰을 기억', async () => {
    const members = page('club/news', { access_level: 'MEMBERS' })
    const fetcher = vi.fn().mockResolvedValue(errorResponse(401))
    const result = await loadLockedPage(
      'demo',
      members,
      jar({ [memberTokenCookie('demo')]: 'member-tok' }),
      fetcher
    )
    expect(fetcher.mock.calls[0][1].headers.Authorization).toBe('Bearer member-tok')
    expect(result).toEqual({
      kind: 'locked',
      lock: { level: 'MEMBERS', status: 'login', sentMemberToken: 'member-tok' },
    })
    fetcher.mockResolvedValue(errorResponse(403))
    const forbidden = await loadLockedPage(
      'demo',
      members,
      jar({ [memberTokenCookie('demo')]: 'member-tok' }),
      fetcher
    )
    expect(forbidden).toMatchObject({ kind: 'locked', lock: { status: 'forbidden' } })
  })

  it('쿠키 이름에는 주소의 / 를 쓰지 않는다', () => {
    expect(pageTokenCookie('demo', 'club/news')).toBe('cms_pa_demo__club_news')
  })
})

describe('잠금 화면 — 비밀번호', () => {
  it('틀리면 안내, 맞으면 열람 토큰을 쿠키에 두고 다시 부른다', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(errorResponse(401))
      .mockResolvedValueOnce(errorResponse(429))
      .mockResolvedValueOnce(okResponse({ token: 'open-sesame', expires_in: 7200 }))
    vi.stubGlobal('fetch', fetchMock)
    render(
      <PageLockGate
        tenantSlug="demo"
        pageKey="vip"
        title="VIP 안내"
        lock={passwordLock}
        memberEnabled
      />
    )
    expect(screen.getByRole('heading', { name: 'VIP 안내' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: '확인' }))
    expect(screen.getByRole('alert')).toHaveTextContent('비밀번호를 입력해 주세요.')
    expect(fetchMock).not.toHaveBeenCalled()

    fireEvent.change(screen.getByLabelText('페이지 비밀번호'), { target: { value: 'nope' } })
    fireEvent.click(screen.getByRole('button', { name: '확인' }))
    expect(await screen.findByText('비밀번호가 맞지 않아요.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: '확인' }))
    expect(await screen.findByText(/1분 뒤 다시/)).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('페이지 비밀번호'), { target: { value: 'vip2026' } })
    fireEvent.click(screen.getByRole('button', { name: '확인' }))
    await waitFor(() => expect(refresh).toHaveBeenCalled())
    const [url, init] = fetchMock.mock.calls[2]
    expect(url).toContain('/public/site/demo/pages/unlock')
    expect(JSON.parse(init.body)).toEqual({ page_key: 'vip', password: 'vip2026' })
    expect(document.cookie).toContain(`${pageTokenCookie('demo', 'vip')}=open-sesame`)
  })
})

describe('잠금 화면 — 회원만', () => {
  it('로그인하지 않았으면 로그인 안내', () => {
    render(
      <PageLockGate
        tenantSlug="demo"
        pageKey="club"
        title="회원 전용"
        lock={memberLock}
        memberEnabled
      />
    )
    expect(screen.getByText(/회원만 볼 수 있는 페이지예요/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '로그인' }).getAttribute('href')).toContain(
      '/demo/member/login'
    )
    expect(refresh).not.toHaveBeenCalled()
  })

  it('로그인돼 있으면 회원 토큰을 쿠키에 두고 다시 부른다', async () => {
    useMemberStore.setState({
      slug: 'demo',
      member: { id: 'm' } as never,
      accessToken: 'header.eyJleHAiOjk5OTk5OTk5OTl9.sig',
      status: 'ready',
    })
    render(
      <PageLockGate
        tenantSlug="demo"
        pageKey="club"
        title="회원 전용"
        lock={memberLock}
        memberEnabled
      />
    )
    await waitFor(() => expect(refresh).toHaveBeenCalledTimes(1))
    expect(document.cookie).toContain(memberTokenCookie('demo'))
  })

  it('같은 토큰으로 이미 거절됐으면 다시 부르지 않고 안내', async () => {
    const token = 'header.eyJleHAiOjk5OTk5OTk5OTl9.sig'
    useMemberStore.setState({
      slug: 'demo',
      member: { id: 'm' } as never,
      accessToken: token,
      status: 'ready',
    })
    render(
      <PageLockGate
        tenantSlug="demo"
        pageKey="club"
        title="회원 전용"
        lock={{ ...memberLock, sentMemberToken: token }}
        memberEnabled
      />
    )
    expect(await screen.findByRole('link', { name: '로그인' })).toBeInTheDocument()
    expect(refresh).not.toHaveBeenCalled()
  })

  it('권한이 없거나 회원 기능이 꺼졌으면 볼 수 없다는 안내만', () => {
    const { unmount } = render(
      <PageLockGate
        tenantSlug="demo"
        pageKey="club"
        title="회원 전용"
        lock={{ ...memberLock, status: 'forbidden' }}
        memberEnabled
      />
    )
    expect(screen.getByText('이 페이지를 볼 수 있는 권한이 없어요.')).toBeInTheDocument()
    unmount()
    render(
      <PageLockGate
        tenantSlug="demo"
        pageKey="club"
        title="회원 전용"
        lock={memberLock}
        memberEnabled={false}
      />
    )
    expect(screen.getByText('이 페이지를 볼 수 있는 권한이 없어요.')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: '로그인' })).not.toBeInTheDocument()
  })
})

describe('테마형 라우트', () => {
  const props = (key: string) => ({
    params: Promise.resolve({ tenant_slug: 'demo', page_path: key.split('/') }),
  })

  it('잠긴 페이지는 섹션 대신 잠금 화면', async () => {
    fetchPublicSite.mockResolvedValue(
      site([page('vip', { title: 'VIP 안내', access_level: 'PASSWORD' })], 'theme')
    )
    render(await ThemeCustomPage(props('vip')))
    expect(screen.getByLabelText('페이지 비밀번호')).toBeInTheDocument()
    expect(screen.queryAllByTestId('section')).toHaveLength(0)
  })

  it('쿠키 토큰이 맞으면 받은 섹션을 그린다', async () => {
    fetchPublicSite.mockResolvedValue(
      site([page('vip', { title: 'VIP 안내', access_level: 'PASSWORD' })], 'theme')
    )
    cookieJar.set(pageTokenCookie('demo', 'vip'), 'tok')
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(okResponse([section('secret', 'vip')])))
    render(await ThemeCustomPage(props('vip')))
    expect(screen.getAllByTestId('section').map((el) => el.textContent)).toEqual(['secret'])
    expect(screen.queryByLabelText('페이지 비밀번호')).not.toBeInTheDocument()
  })
})

describe('코드형 라우트', () => {
  const route = (path?: string[]) =>
    CodeRoutePage({
      entry: hospitalAEntry,
      params: { tenant_slug: 'demo', path },
      searchParams: {},
    })

  it('잠긴 템플릿 페이지는 잠금 화면을 넘기고, 열리면 섹션을 사이트에 넣는다', async () => {
    const about = hospitalAManifest.pages.find((p) => p.key !== 'home')!.key
    fetchPublicSite.mockResolvedValue(
      site([page(about, { origin: 'TEMPLATE', title: '소개', access_level: 'MEMBERS' })])
    )
    render(await route([about]))
    expect(screen.getByTestId('code-template')).toHaveTextContent('locked')
    expect(renderer.mock.calls[0][0].locked.title).toBe('소개')

    cookieJar.set(memberTokenCookie('demo'), 'member-tok')
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(okResponse([section('s1', about)])))
    renderer.mockClear()
    render(await route([about]))
    const props = renderer.mock.calls[0][0]
    expect(props.locked).toBeUndefined()
    expect(props.site.sections.map((s: PublicSection) => s.id)).toEqual(['s1'])
  })
})

describe('코드형 템플릿 — 잠금 화면 자리', () => {
  const gate = <p data-testid="gate">잠금</p>

  it('올리바: 샘플 대신 상단 + 잠금 화면', () => {
    const base = site([])
    render(
      <RestaurantOlivaTemplate
        site={base}
        tenantSlug="demo"
        pageKey="menu"
        sections={resolvePageSections(restaurantOlivaManifest, restaurantOlivaSample, [], 'menu')}
        siteInfo={resolveSiteInfo(restaurantOlivaSample, base)}
        preview={false}
        locked={{ title: '메뉴', gate }}
      />
    )
    expect(screen.getByTestId('gate')).toBeInTheDocument()
    expect(document.querySelector('.oliva-menu-signature, [class*="menu-signature"]')).toBeNull()
  })

  it('hospital-a: 샘플 대신 상단 + 잠금 화면', () => {
    const base = site([])
    const key = hospitalAManifest.pages.find((p) => p.key === 'about')!.key
    const sections = resolvePageSections(hospitalAManifest, hospitalASample, [], key)
    render(
      <HospitalATemplate
        site={base}
        tenantSlug="demo"
        pageKey={key}
        sections={sections}
        siteInfo={resolveSiteInfo(hospitalASample, base)}
        preview={false}
        locked={{ title: '병원 소개', gate }}
      />
    )
    expect(screen.getByTestId('gate')).toBeInTheDocument()
    expect(screen.getAllByText('병원 소개').length).toBeGreaterThan(0)
    // 샘플 섹션은 그리지 않는다 (상단 1개만)
    expect(document.querySelectorAll('[data-section-id]').length).toBeLessThanOrEqual(1)
  })
})
