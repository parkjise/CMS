import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { http, HttpResponse } from 'msw'
import { server } from './server'
import { ContentRedirect } from '@/components/pages/ContentRedirect'
import type { Page, PageList } from '@/hooks/usePages'
import { PageDetailPage } from '@/pages/PageDetailPage'
import { PagesPage } from '@/pages/PagesPage'
import { AddPagePage } from '@/pages/AddPagePage'
import { useAuthStore } from '@/stores/authStore'
import { useFeatureStore } from '@/stores/featureStore'
import { AI_SITE_ASSIST } from '@/lib/aiAssist'

// 페이지 관리 화면 (T-238, 기획서 PM-01 · PM-02) — 실제 훅 · API 호출을 MSW 로 확인

const { toastSuccess, toastError } = vi.hoisted(() => ({
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}))
vi.mock('@cms/ui', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@cms/ui')>()
  return { ...actual, toast: { success: toastSuccess, error: toastError } }
})

const BASE = 'http://localhost:8000/api'

const page = (key: string, over: Partial<Page> = {}): Page => ({
  id: `id-${key}`,
  page_key: key,
  title: key === 'home' ? '홈' : key,
  origin: 'CUSTOM',
  parent_key: null,
  show_in_menu: true,
  canonical_url: null,
  is_public: true,
  display_order: 0,
  seo_title: null,
  seo_description: null,
  og_image_url: null,
  noindex: false,
  section_count: 0,
  updated_at: '2026-11-24T00:00:00Z',
  deleted_at: null,
  slug: key.slice(key.lastIndexOf('/') + 1),
  depth: key.split('/').length - 1,
  updated_by_email: null,
  publish_status: 'none',
  ...over,
})

const HOME = page('home', { origin: 'TEMPLATE', section_count: 3 })

let list: PageList
let requests: { method: string; url: string; body: unknown }[]
let keyCheck: (key: string) => { available: boolean; reason: string | null }
let recipes: { key: string; label: string; sections: string[] }[]

const listOf = (over: Partial<PageList> = {}): PageList => ({
  enabled: true,
  pages: [HOME, page('event', { title: '이벤트', is_public: false, section_count: 2 })],
  trash: [],
  limits: { plan: 'STANDARD', limit: 10, used: 1, can_create: true, reason: null },
  ...over,
})

const record = async (request: Request) => {
  const body =
    request.method === 'GET' || request.method === 'DELETE'
      ? null
      : await request.json().catch(() => null)
  requests.push({ method: request.method, url: new URL(request.url).pathname, body })
  return body as Record<string, unknown> | null
}

beforeEach(() => {
  toastSuccess.mockReset()
  toastError.mockReset()
  useAuthStore.setState({ user: { role: 'TENANT_ADMIN' }, tenantSlug: 'hana' } as never)
  list = listOf()
  requests = []
  keyCheck = () => ({ available: true, reason: null })
  recipes = [
    { key: 'intro', label: '소개 페이지', sections: ['소개', '갤러리', '문의하기'] },
    { key: 'location', label: '오시는 길', sections: ['소개', '지도', '문의하기'] },
  ]
  server.use(
    http.get(`${BASE}/v1/pages/recipes`, () => HttpResponse.json({ success: true, data: recipes })),
    http.get(`${BASE}/v1/pages`, () => HttpResponse.json({ success: true, data: list })),
    http.get(`${BASE}/v1/pages/check-key`, ({ request }) => {
      const key = new URL(request.url).searchParams.get('key') ?? ''
      return HttpResponse.json({ success: true, data: keyCheck(key) })
    }),
    http.post(`${BASE}/v1/pages`, async ({ request }) => {
      const body = (await record(request)) as { page_key: string; title: string }
      if (body.page_key === 'taken')
        return HttpResponse.json(
          {
            success: false,
            error: {
              code: 'CONFLICT',
              message: '이미 다른 페이지가 쓰는 주소예요.',
              field: 'page_key',
            },
          },
          { status: 409 }
        )
      const created = page(body.page_key, { title: body.title, is_public: false })
      list = { ...list, pages: [...list.pages, created] }
      return HttpResponse.json({ success: true, data: created }, { status: 201 })
    }),
    http.patch(`${BASE}/v1/pages/:id`, async ({ request, params }) => {
      const body = (await record(request)) as Partial<Page>
      const before = list.pages.find((p) => p.id === params.id)!
      const saved = { ...before, ...body }
      list = { ...list, pages: list.pages.map((p) => (p.id === params.id ? saved : p)) }
      return HttpResponse.json({ success: true, data: saved })
    }),
    http.delete(`${BASE}/v1/pages/:id`, async ({ request, params }) => {
      await record(request)
      const gone = list.pages.find((p) => p.id === params.id)!
      list = {
        ...list,
        pages: list.pages.filter((p) => p.id !== params.id),
        trash: [{ ...gone, deleted_at: '2026-11-24T01:00:00Z' }],
      }
      return HttpResponse.json({ success: true, data: null })
    }),
    http.post(`${BASE}/v1/pages/:id/restore`, async ({ request, params }) => {
      await record(request)
      const back = list.trash.find((p) => p.id === params.id)!
      list = { ...list, pages: [...list.pages, { ...back, deleted_at: null }], trash: [] }
      return HttpResponse.json({ success: true, data: back })
    }),
    http.get(`${BASE}/v1/pages/:id/usage`, () =>
      HttpResponse.json({
        success: true,
        data: { menu: ['이벤트'], sections: [{ id: 's1', label: '배너', page_key: 'home' }] },
      })
    ),
    http.get(`${BASE}/v1/sections`, () => HttpResponse.json({ success: true, data: [] })),
    http.get(`${BASE}/v1/sections/limits`, () =>
      HttpResponse.json({
        success: true,
        data: {
          plan_type: 'STANDARD',
          count: 0,
          limit: 10,
          can_add: true,
          can_delete: true,
          reason: null,
          addable_types: [],
        },
      })
    )
  )
})

afterEach(() => useFeatureStore.getState().reset())

/** 페이지 표의 줄 (T-293) — 머리줄 제외 */
const pageRows = async () =>
  within(await screen.findByRole('table', { name: '페이지 목록' }))
    .getAllByRole('row')
    .slice(1)

/** 줄의 [⋯] 메뉴 열기 (T-293) */
const openMenu = async (title: string) => {
  await userEvent.click(await screen.findByRole('button', { name: `${title} 메뉴` }))
  return screen.getByRole('menu', { name: `${title} 메뉴` })
}

const renderAt = (url: string) => {
  const router = createMemoryRouter(
    [
      { path: '/admin/pages', element: <PagesPage /> },
      { path: '/admin/pages/_new', element: <AddPagePage /> },
      { path: '/admin/pages/:pageKey', element: <PageDetailPage /> },
      { path: '/admin/pages/:pageKey/sections/:sectionId', element: <p>섹션 편집 화면</p> },
      { path: '/admin/content', element: <ContentRedirect /> },
      { path: '/admin/content/:sectionId', element: <ContentRedirect /> },
    ],
    { initialEntries: [url] }
  )
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <RouterProvider router={router} />
    </QueryClientProvider>
  )
  return router
}

describe('미리보기 · 화면에서 편집 (T-244, PM-06)', () => {
  it('숨김 페이지는 미리보기만 — 누르면 미리보기 주소를 새 탭으로 연다', async () => {
    const win = { opener: {}, location: { href: '' }, close: vi.fn() }
    const open = vi.spyOn(window, 'open').mockReturnValue(win as unknown as Window)
    server.use(
      http.post(`${BASE}/v1/pages/:id/preview`, async ({ request, params }) => {
        await record(request)
        return HttpResponse.json({
          success: true,
          data: {
            token: 'tok',
            page_key: params.id === 'id-event' ? 'event' : 'home',
            expires_in: 600,
          },
        })
      })
    )
    renderAt('/admin/pages')
    const rows = await pageRows()
    // 공개된 홈은 홈페이지로 바로, 숨긴 페이지는 미리보기에서만
    expect(rows).toHaveLength(2)
    const homeMenu = await openMenu('홈')
    expect(within(homeMenu).getByRole('menuitem', { name: '화면에서 편집' })).toHaveAttribute(
      'href',
      'http://localhost:3000/hana'
    )
    await userEvent.keyboard('{Escape}')
    const eventMenu = await openMenu('이벤트')
    expect(within(eventMenu).queryByRole('menuitem', { name: '화면에서 편집' })).toBeNull()
    await userEvent.click(within(eventMenu).getByRole('menuitem', { name: '미리보기' }))
    await waitFor(() =>
      expect(win.location.href).toBe('http://localhost:3000/hana/preview?draft=tok&page=event')
    )
    expect(open).toHaveBeenCalledWith('', '_blank')
    expect(win.opener).toBeNull()
    expect(requests).toContainEqual({
      method: 'POST',
      url: '/api/v1/pages/id-event/preview',
      body: null,
    })
    open.mockRestore()
  })

  it('페이지 편집 화면에도 같은 버튼, 보기 전용은 미리보기 없이', async () => {
    useAuthStore.setState({ user: { role: 'TENANT_VIEWER' } } as never)
    renderAt('/admin/pages/home')
    expect(await screen.findByRole('link', { name: /화면에서 편집/ })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /미리보기/ })).toBeNull()
  })
})

describe('페이지 목록 (PM-01)', () => {
  it('기본 · 직접 · 숨김 · 섹션 수와 한도를 보여 준다', async () => {
    renderAt('/admin/pages')
    const rows = await pageRows()
    expect(rows).toHaveLength(2)
    expect(within(rows[0]).getByText('기본')).toBeInTheDocument()
    // 표 열 — 페이지 · 주소 · 구분 · 상태 · 수정일 · 관리 (T-293, 원본 PM-01)
    expect(
      within(screen.getByRole('table', { name: '페이지 목록' }))
        .getAllByRole('columnheader')
        .map((h) => h.textContent)
    ).toEqual(['페이지', '주소', '구분', '상태', '수정일', '관리'])
    const homeCells = within(rows[0]).getAllByRole('cell')
    expect(homeCells[0]).toHaveTextContent('섹션 3개')
    expect(homeCells[1]).toHaveTextContent('/')
    expect(homeCells[3]).toHaveTextContent('공개')
    expect(homeCells[4]).toHaveTextContent('2026.11.24')
    expect(within(rows[1]).getByText('직접')).toBeInTheDocument()
    expect(within(rows[1]).getByText('숨김')).toBeInTheDocument()
    expect(screen.getByText('직접 만든 페이지 1 / 10')).toBeInTheDocument()
    // 홈은 지울 수 없고 순서도 맨 앞
    const homeMenu = await openMenu('홈')
    expect(within(homeMenu).queryByRole('menuitem', { name: '휴지통으로' })).not.toBeInTheDocument()
    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    expect(within(rows[0]).queryByRole('button', { name: /순서 바꾸기/ })).not.toBeInTheDocument()
    expect(within(rows[1]).getByRole('button', { name: '이벤트 순서 바꾸기' })).toBeInTheDocument()
  })

  it('스위치가 꺼져 있으면 기본 페이지만 · 추가 · 휴지통 · 복제 없음', async () => {
    list = listOf({ enabled: false, pages: [HOME] })
    renderAt('/admin/pages')
    await screen.findByRole('table', { name: '페이지 목록' })
    expect(screen.queryByRole('button', { name: /페이지 추가/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('tab')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /복제/ })).not.toBeInTheDocument()
    expect(screen.queryByText(/아직 직접 만든 페이지가 없어요/)).not.toBeInTheDocument()
  })

  it('행마다 [디자인] 바로 가기 (T-338) · [페이지 추가]는 전체 화면, 취소하면 목록으로 (T-339)', async () => {
    const router = renderAt('/admin/pages')
    expect(await screen.findByRole('link', { name: '홈 디자인 편집' })).toHaveAttribute(
      'href',
      '/admin/pages/home/design'
    )
    await userEvent.click(screen.getByRole('button', { name: /페이지 추가/ }))
    expect(router.state.location.pathname).toBe('/admin/pages/_new')
    const form = await screen.findByRole('form', { name: '새 페이지 추가' })
    // 탭 없이 한 화면에 기본 정보 · 검색 노출 · 고급
    expect(within(form).queryByRole('tab')).not.toBeInTheDocument()
    for (const name of ['기본 정보', '검색 노출 (SEO)', '고급'])
      expect(within(form).getByRole('region', { name })).toBeInTheDocument()
    // 폭 100% · 기본 정보 | 검색 노출 5:5, 고급은 아래 두 칸 걸쳐 한 줄 (T-341)
    expect(form).toHaveClass('lg:grid-cols-2')
    expect(form).not.toHaveClass('max-w-6xl')
    const advanced = within(form).getByRole('region', { name: '고급' })
    expect(advanced.parentElement).toHaveClass('lg:col-span-2')
    expect(within(advanced).getByTestId('advanced-row')).toHaveClass('md:grid-cols-2')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: '취소' }))
    expect(router.state.location.pathname).toBe('/admin/pages')
  })

  it('보기 전용 계정은 읽기만', async () => {
    useAuthStore.setState({ user: { role: 'TENANT_VIEWER' } } as never)
    renderAt('/admin/pages')
    await screen.findByRole('table', { name: '페이지 목록' })
    expect(screen.queryByRole('button', { name: /페이지 추가/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /휴지통으로/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /디자인 편집$/ })).not.toBeInTheDocument()
  })

  it('한도가 차면 추가를 막고 이유를 보여 준다, 직접 만든 페이지가 없으면 빈 안내', async () => {
    list = listOf({
      pages: [HOME],
      limits: {
        plan: 'BASIC',
        limit: 0,
        used: 0,
        can_create: false,
        reason: '페이지 추가는 STANDARD 요금제부터 쓸 수 있습니다.',
      },
    })
    renderAt('/admin/pages')
    expect(await screen.findByRole('button', { name: /페이지 추가/ })).toBeDisabled()
    expect(screen.getByRole('note')).toHaveTextContent('STANDARD 요금제부터')
    expect(screen.getByText('아직 직접 만든 페이지가 없어요')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '첫 페이지 만들기' })).not.toBeInTheDocument()
  })

  it('[⋯] 메뉴 — 복제는 그 페이지를 고른 추가 창, 바깥을 누르면 닫힌다 (T-293)', async () => {
    const user = userEvent.setup()
    renderAt('/admin/pages')
    const menu = await openMenu('이벤트')
    expect(
      within(menu)
        .getAllByRole('menuitem')
        .map((m) => m.textContent)
    ).toEqual([
      '디자인 편집',
      '미리보기',
      '발행',
      '버전 보기',
      '이름 · 주소 바꾸기',
      '복제',
      '휴지통으로',
    ])
    expect(within(menu).getByRole('menuitem', { name: '디자인 편집' })).toHaveAttribute(
      'href',
      '/admin/pages/event/design'
    )
    expect(within(menu).getByRole('menuitem', { name: '버전 보기' })).toHaveAttribute(
      'href',
      '/admin/pages/event/versions'
    )
    expect(within(menu).getByRole('menuitem', { name: '이름 · 주소 바꾸기' })).toHaveAttribute(
      'href',
      '/admin/pages/event?tab=settings'
    )
    await user.click(within(menu).getByRole('menuitem', { name: '복제' }))
    const dialog = await screen.findByRole('form', { name: '새 페이지 추가' })
    expect(within(dialog).getByDisplayValue('이벤트 복사')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: "'이벤트' 복제" })).toBeInTheDocument()
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: '취소' }))
    await screen.findByRole('table', { name: '페이지 목록' })

    await openMenu('홈')
    expect(screen.getByRole('menu', { name: '홈 메뉴' })).toBeInTheDocument()
    await user.click(screen.getByRole('heading', { name: '페이지 관리' }))
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
  })

  it('보기 전용 계정 메뉴는 화면 보기 · 버전 보기만 (T-293)', async () => {
    useAuthStore.setState({ user: { role: 'TENANT_VIEWER' } } as never)
    renderAt('/admin/pages')
    await screen.findByRole('table', { name: '페이지 목록' })
    const home = await openMenu('홈')
    expect(within(home).getAllByRole('menuitem').map((m) => m.textContent)).toEqual([
      '화면에서 편집',
      '버전 보기',
    ])
    await userEvent.keyboard('{Escape}')
    const event = await openMenu('이벤트')
    expect(within(event).getAllByRole('menuitem').map((m) => m.textContent)).toEqual([
      '버전 보기',
    ])
  })

  it('[⋯] 발행 — 검사에 문제가 없으면 바로 발행, 경고가 있으면 검사 창 (T-293)', { timeout: 15000 }, async () => {
    let warnings: Record<string, unknown>[] = []
    server.use(
      http.post(`${BASE}/v1/pages/:id/publish-check`, async ({ request }) => {
        await record(request)
        return HttpResponse.json({ success: true, data: { errors: [], warnings } })
      }),
      http.post(`${BASE}/v1/pages/publish`, async ({ request }) => {
        await record(request)
        return HttpResponse.json({ success: true, data: { published: ['event'] } })
      })
    )
    const user = userEvent.setup()
    renderAt('/admin/pages')
    await user.click(within(await openMenu('이벤트')).getByRole('menuitem', { name: '발행' }))
    await waitFor(() =>
      expect(toastSuccess).toHaveBeenCalledWith('발행했습니다. 홈페이지에 반영됐어요.')
    )
    expect(requests.map((r) => `${r.method} ${r.url}`)).toEqual([
      'POST /api/v1/pages/id-event/publish-check',
      'POST /api/v1/pages/publish',
    ])
    expect(requests[1].body).toEqual({ page_keys: ['event'] })

    warnings = [
      {
        level: 'warning',
        code: 'EMPTY',
        message: '빈 섹션이 있어요.',
        page_key: 'event',
        section_id: null,
        section_label: null,
        field_key: null,
      },
    ]
    await user.click(within(await openMenu('이벤트')).getByRole('menuitem', { name: '발행' }))
    expect(await screen.findByRole('dialog', { name: '이벤트 발행 전 검사' })).toHaveTextContent(
      '빈 섹션이 있어요.'
    )
    expect(requests).toHaveLength(3)
  })

  it('주소 검색은 목록에 보이는 주소 그대로 — 앞의 / 가 있어도 찾는다 (T-319a)', async () => {
    const user = userEvent.setup()
    renderAt('/admin/pages')
    await screen.findByRole('table', { name: '페이지 목록' })
    const search = screen.getByRole('searchbox', { name: '페이지 검색' })
    await user.type(search, '/event')
    expect(await pageRows()).toHaveLength(1)
    await user.clear(search)
    await user.type(search, 'event')
    expect(await pageRows()).toHaveLength(1)
  })

  it('검색 · 필터 중에는 끌어서 순서를 바꿀 수 없다', async () => {
    const user = userEvent.setup()
    renderAt('/admin/pages')
    await screen.findByRole('table', { name: '페이지 목록' })
    await user.selectOptions(screen.getByRole('combobox', { name: '공개 상태' }), 'hidden')
    const rows = await pageRows()
    expect(rows).toHaveLength(1)
    expect(screen.queryByRole('button', { name: /순서 바꾸기/ })).not.toBeInTheDocument()
    expect(screen.getByText(/필터를 지우면/)).toBeInTheDocument()
  })
})

describe('페이지 추가 (PM-02)', () => {
  it('이름 · 주소를 넣으면 숨김으로 만들고 그 페이지 편집으로 간다', async () => {
    const user = userEvent.setup()
    const router = renderAt('/admin/pages')
    await user.click(await screen.findByRole('button', { name: /페이지 추가/ }))
    const dialog = await screen.findByRole('form', { name: '새 페이지 추가' })
    await user.type(within(dialog).getByLabelText(/페이지 이름/), '의료진 소개')
    await user.type(within(dialog).getByLabelText(/^주소/), 'Doctors')
    expect(await within(dialog).findByText('✓ 사용할 수 있는 주소예요.')).toBeInTheDocument()
    expect(within(dialog).getByText('/hana/')).toBeInTheDocument()
    await user.selectOptions(within(dialog).getByLabelText(/상위 페이지/), 'event')
    await user.click(within(dialog).getByRole('button', { name: '만들기' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/admin/pages/doctors'))
    expect(requests).toEqual([
      {
        method: 'POST',
        url: '/api/v1/pages',
        body: {
          title: '의료진 소개',
          page_key: 'doctors',
          parent_key: 'event',
          is_public: false,
          show_in_menu: true,
        },
      },
    ])
  })

  // 입력이 많아 CI 에서 5초를 넘긴 적이 있다 (2026-12-01 두 번)
  it('SEO · 고급 값과 메뉴 · 공개를 함께 보내고, 잘못된 대표 주소는 그 칸에서 막는다 (T-268 · T-339)', { timeout: 20000 }, async () => {
    const user = userEvent.setup()
    renderAt('/admin/pages')
    await user.click(await screen.findByRole('button', { name: /페이지 추가/ }))
    const dialog = await screen.findByRole('form', { name: '새 페이지 추가' })
    await user.type(within(dialog).getByLabelText(/페이지 이름/), '이벤트 안내')
    await user.type(within(dialog).getByLabelText(/^주소/), 'notice-event')
    await within(dialog).findByText('✓ 사용할 수 있는 주소예요.')
    await user.click(within(dialog).getByRole('checkbox', { name: /메뉴에 표시/ }))
    await user.click(within(dialog).getByRole('checkbox', { name: /바로 공개/ }))
    // 탭 없이 한 화면 (T-339)
    await user.type(within(dialog).getByLabelText('검색 제목'), '이벤트 | 하나')
    await user.type(within(dialog).getByLabelText(/대표 주소/), 'hana.com')
    await user.click(within(dialog).getByRole('button', { name: '만들기' }))
    // 오류가 있는 칸으로 옮겨 이유를 보여 준다
    expect(
      await within(dialog).findByText('http:// 또는 https:// 로 시작하는 주소를 입력해 주세요.')
    ).toBeVisible()
    expect(within(dialog).getByLabelText(/대표 주소/)).toHaveFocus()
    expect(requests).toEqual([])
    await user.clear(within(dialog).getByLabelText(/대표 주소/))
    await user.type(within(dialog).getByLabelText(/대표 주소/), 'https://hana.com/event')
    await user.click(within(dialog).getByRole('button', { name: '만들기' }))
    await waitFor(() => expect(requests).toHaveLength(1))
    expect(requests[0].body).toEqual({
      title: '이벤트 안내',
      page_key: 'notice-event',
      show_in_menu: false,
      is_public: true,
      seo_title: '이벤트 | 하나',
      canonical_url: 'https://hana.com/event',
    })
  })

  it('추천 구성을 고르면 섹션 목록을 보여 주고 그 구성으로 만든다 (T-247)', async () => {
    const user = userEvent.setup()
    renderAt('/admin/pages')
    await user.click(await screen.findByRole('button', { name: /페이지 추가/ }))
    const dialog = await screen.findByRole('form', { name: '새 페이지 추가' })
    await user.type(within(dialog).getByLabelText(/페이지 이름/), '찾아오시는 길')
    await user.type(within(dialog).getByLabelText(/^주소/), 'map')
    await user.click(await within(dialog).findByRole('radio', { name: '추천 구성' }))
    expect(within(dialog).getByTestId('recipe-sections')).toHaveTextContent(
      '섹션 3개: 소개 · 갤러리 · 문의하기'
    )
    await user.selectOptions(within(dialog).getByLabelText('구성 고르기'), 'location')
    expect(within(dialog).getByTestId('recipe-sections')).toHaveTextContent(
      '소개 · 지도 · 문의하기'
    )
    await within(dialog).findByText('✓ 사용할 수 있는 주소예요.')
    await user.click(within(dialog).getByRole('button', { name: '만들기' }))
    await waitFor(() => expect(requests).toHaveLength(1))
    expect(requests[0].body).toEqual({
      title: '찾아오시는 길',
      page_key: 'map',
      is_public: false,
      show_in_menu: true,
      recipe: 'location',
    })
  })

  it('지금 템플릿에 추천 구성이 없으면 고를 수 없다', async () => {
    recipes = []
    const user = userEvent.setup()
    renderAt('/admin/pages')
    await user.click(await screen.findByRole('button', { name: /페이지 추가/ }))
    const dialog = await screen.findByRole('form', { name: '새 페이지 추가' })
    expect(within(dialog).getByRole('radio', { name: '빈 페이지' })).toBeChecked()
    expect(within(dialog).queryByRole('radio', { name: '추천 구성' })).not.toBeInTheDocument()
  })

  it('형식 · 사용 중인 주소는 칸에 이유를 보여 주고 만들지 않는다', async () => {
    const user = userEvent.setup()
    keyCheck = (key) =>
      key === 'about'
        ? { available: false, reason: '지금 템플릿의 기본 페이지 주소예요.' }
        : { available: true, reason: null }
    renderAt('/admin/pages')
    await user.click(await screen.findByRole('button', { name: /페이지 추가/ }))
    const dialog = await screen.findByRole('form', { name: '새 페이지 추가' })
    await user.type(within(dialog).getByLabelText(/페이지 이름/), '소개')
    await user.type(within(dialog).getByLabelText(/^주소/), 'a')
    expect(within(dialog).getByText(/2~40자/)).toBeInTheDocument()
    await user.type(within(dialog).getByLabelText(/^주소/), 'bout')
    expect(
      await within(dialog).findByText('지금 템플릿의 기본 페이지 주소예요.')
    ).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: '만들기' }))
    expect(requests).toEqual([])
  })

  it('서버가 주소를 막으면 주소 칸에 보여 준다', async () => {
    const user = userEvent.setup()
    renderAt('/admin/pages')
    await user.click(await screen.findByRole('button', { name: /페이지 추가/ }))
    const dialog = await screen.findByRole('form', { name: '새 페이지 추가' })
    await user.type(within(dialog).getByLabelText(/페이지 이름/), '중복')
    await user.type(within(dialog).getByLabelText(/^주소/), 'taken')
    await user.click(within(dialog).getByRole('button', { name: '만들기' }))
    expect(await within(dialog).findByText('이미 다른 페이지가 쓰는 주소예요.')).toBeInTheDocument()
    expect(toastError).not.toHaveBeenCalled()
  })
})

describe('휴지통', () => {
  it('지우기 확인 → 휴지통 탭에서 복구', async () => {
    const user = userEvent.setup()
    renderAt('/admin/pages')
    await user.click(
      within(await openMenu('이벤트')).getByRole('menuitem', { name: '휴지통으로' })
    )
    const dialog = screen.getByRole('dialog')
    expect(dialog).toHaveTextContent('섹션 2개')
    // 이 페이지로 연결된 메뉴 · 섹션 링크 (T-242)
    const note = await within(dialog).findByRole('note')
    expect(note).toHaveTextContent("메뉴 '이벤트'")
    expect(note).toHaveTextContent("홈 페이지의 '배너' 섹션 링크")
    await user.click(within(dialog).getByRole('button', { name: '휴지통으로' }))
    await waitFor(() => expect(screen.getByRole('tab', { name: '휴지통 1' })).toBeInTheDocument())
    await user.click(screen.getByRole('tab', { name: '휴지통 1' }))
    await user.click(
      within(screen.getByRole('list', { name: '휴지통' })).getByRole('button', { name: /복구/ })
    )
    await waitFor(() => expect(screen.getByRole('tab', { name: '휴지통 0' })).toBeInTheDocument())
    expect(requests.map((r) => `${r.method} ${r.url}`)).toEqual([
      'DELETE /api/v1/pages/id-event',
      'POST /api/v1/pages/id-event/restore',
    ])
  })
})

describe('페이지 설정 (PM-02)', () => {
  it('바뀐 칸만 보내고, 주소를 바꾸면 새 주소 화면으로', async () => {
    const user = userEvent.setup()
    const router = renderAt('/admin/pages/event?tab=settings')
    const keyInput = await screen.findByLabelText(/^주소/)
    await user.clear(keyInput)
    await user.type(keyInput, 'winter')
    await user.type(screen.getByLabelText('검색 제목'), '겨울 이벤트')
    await screen.findByText('✓ 사용할 수 있는 주소예요.')
    await user.click(screen.getByRole('button', { name: '변경사항 저장' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/admin/pages/winter'))
    expect(router.state.location.search).toBe('?tab=settings')
    expect(requests).toEqual([
      {
        method: 'PATCH',
        url: '/api/v1/pages/id-event',
        body: { page_key: 'winter', seo_title: '겨울 이벤트' },
      },
    ])
  })

  it('공유 이미지를 넣어 저장하고, 지우면 null 로 보낸다 (T-245)', async () => {
    const user = userEvent.setup()
    renderAt('/admin/pages/event?tab=settings')
    await user.click(await screen.findByRole('button', { name: '공유 이미지 주소로 넣기' }))
    await user.type(screen.getByLabelText('공유 이미지 주소'), 'https://cdn.test/og.webp')
    expect(screen.getByAltText('현재 이미지')).toHaveAttribute('src', 'https://cdn.test/og.webp')
    await user.click(screen.getByRole('button', { name: '변경사항 저장' }))
    await waitFor(() => expect(toastSuccess).toHaveBeenCalledWith('페이지 설정을 저장했어요.'))
    expect(requests.at(-1)?.body).toEqual({ og_image_url: 'https://cdn.test/og.webp' })

    await user.click(screen.getByRole('button', { name: '공유 이미지 삭제' }))
    await user.click(screen.getByRole('button', { name: '변경사항 저장' }))
    await waitFor(() => expect(requests).toHaveLength(2))
    expect(requests.at(-1)?.body).toEqual({ og_image_url: null })
  })

  it('AI 로 검색 제목 · 설명을 만들어 고른 칸만 채우고, 저장은 관리자가 (T-248)', async () => {
    useFeatureStore.setState({ loaded: true, flags: { [AI_SITE_ASSIST]: true } })
    list = listOf({
      pages: [HOME, page('event', { title: '이벤트', seo_title: '지금 제목' })],
    })
    let assistBody: unknown
    server.use(
      http.post(`${BASE}/v1/ai/assist/page_seo`, async ({ request }) => {
        assistBody = await request.json()
        return HttpResponse.json({
          success: true,
          data: {
            result: { seo_title: '겨울 이벤트 안내 | 하나', seo_description: '겨울 행사 안내.' },
            usage: { used: 1, limit: 20, remaining: 19 },
          },
        })
      })
    )
    const user = userEvent.setup()
    renderAt('/admin/pages/event?tab=settings')
    await user.click(await screen.findByRole('button', { name: '페이지 내용으로 채우기' }))
    await user.click(screen.getByRole('button', { name: '만들기' }))
    const results = await screen.findByRole('list', { name: 'AI 결과' })
    expect(assistBody).toEqual({ page_id: 'id-event', tone: 'trust' })
    // 지금 값이 있는 제목은 처음에 고르지 않는다
    const [title, description] = within(results).getAllByRole('checkbox')
    expect(title).not.toBeChecked()
    expect(description).toBeChecked()
    expect(within(results).getByText('지금: 지금 제목')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: '고른 1개 적용' }))

    expect(screen.getByLabelText('검색 제목')).toHaveValue('지금 제목')
    expect(screen.getByLabelText('검색 설명')).toHaveValue('겨울 행사 안내.')
    expect(requests).toEqual([])
    await user.click(screen.getByRole('button', { name: '변경사항 저장' }))
    await waitFor(() => expect(requests).toHaveLength(1))
    expect(requests[0].body).toEqual({ seo_description: '겨울 행사 안내.' })
  })

  it('템플릿 기본 페이지(홈)는 주소 · 상위 · 공개 · 메뉴 칸이 없다', async () => {
    useFeatureStore.setState({ loaded: true, flags: { [AI_SITE_ASSIST]: true } })
    renderAt('/admin/pages/home?tab=settings')
    expect(await screen.findByText(/템플릿 기본 페이지라 주소/)).toBeInTheDocument()
    expect(screen.queryByLabelText(/^주소/)).not.toBeInTheDocument()
    expect(screen.queryByLabelText(/상위 페이지/)).not.toBeInTheDocument()
    expect(screen.queryByLabelText('홈페이지에 공개')).not.toBeInTheDocument()
    expect(screen.queryByLabelText('메뉴에 표시')).not.toBeInTheDocument()
    // 홈은 사이트 SEO 설정을 쓴다 — 페이지 SEO 칸 대신 그 화면으로 (T-245)
    expect(screen.queryByLabelText('검색 제목')).not.toBeInTheDocument()
    expect(screen.queryByText('공유 이미지')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '페이지 내용으로 채우기' })).not.toBeInTheDocument()
    expect(
      within(screen.getByRole('region', { name: '검색 노출 (SEO)' })).getByRole('link', {
        name: /SEO 설정/,
      })
    ).toHaveAttribute('href', '/admin/site/seo')
    // 고급도 홈은 사이트 SEO 설정으로 (T-268)
    expect(screen.queryByLabelText(/대표 주소/)).not.toBeInTheDocument()
    expect(within(screen.getByRole('region', { name: '고급' })).getByRole('link', { name: /SEO 설정/ })).toHaveAttribute(
      'href',
      '/admin/site/seo'
    )
  })

  it('기본 정보 · 검색 노출 · 고급을 탭 없이 한 화면에 — 대표 주소 형식을 검사하고 바뀐 칸만 보낸다 (T-268 · T-339)', async () => {
    const user = userEvent.setup()
    renderAt('/admin/pages/event?tab=settings')
    expect(await screen.findByRole('region', { name: '기본 정보' })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: '검색 노출 (SEO)' })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: '고급' })).toBeInTheDocument()
    expect(screen.queryByRole('tab', { name: '기본' })).not.toBeInTheDocument()
    expect(screen.getByLabelText('언어')).toBeDisabled()
    expect(screen.getByLabelText(/^주소/)).toBeVisible()
    const canonical = screen.getByLabelText(/대표 주소/)
    await user.type(canonical, 'www.hana.com/event')
    expect(
      screen.getAllByText('http:// 또는 https:// 로 시작하는 주소를 입력해 주세요.')
    ).not.toHaveLength(0)
    await user.clear(canonical)
    await user.type(canonical, 'https://www.hana.com/event')
    await user.click(screen.getByRole('checkbox', { name: /검색 결과에서 제외/ }))
    await user.click(screen.getByRole('button', { name: '변경사항 저장' }))
    await waitFor(() => expect(requests).toHaveLength(1))
    expect(requests[0].body).toEqual({ canonical_url: 'https://www.hana.com/event', noindex: true })
  })

  it('서버가 대표 주소를 막으면 그 칸에 보여 준다 (T-268 · T-339)', async () => {
    server.use(
      http.patch(`${BASE}/v1/pages/:id`, () =>
        HttpResponse.json(
          {
            success: false,
            error: {
              code: 'VALIDATION_ERROR',
              message: '대표 주소를 확인해 주세요.',
              field: 'canonical_url',
            },
          },
          { status: 400 }
        )
      )
    )
    const user = userEvent.setup()
    renderAt('/admin/pages/event?tab=settings')
    await user.type(await screen.findByLabelText(/대표 주소/), 'https://a.com')
    await user.click(screen.getByRole('button', { name: '변경사항 저장' }))
    // 칸 아래와 저장 막대에 이유를 보여 준다
    const panel = screen.getByRole('region', { name: '고급' })
    expect(await within(panel).findByText('대표 주소를 확인해 주세요.')).toBeVisible()
    expect(within(panel).getByText('대표 주소를 확인해 주세요.')).toBeVisible()
    expect(within(panel).getByLabelText(/대표 주소/)).toHaveAttribute('aria-invalid', 'true')
    expect(toastError).not.toHaveBeenCalled()
  })

  it('스위치가 꺼져 있으면 설정 탭 없이 섹션만', async () => {
    list = listOf({ enabled: false })
    renderAt('/admin/pages/event?tab=settings')
    expect(await screen.findByRole('heading', { name: '이벤트' })).toBeInTheDocument()
    expect(screen.queryByRole('tab', { name: '설정' })).not.toBeInTheDocument()
    expect(screen.queryByLabelText('검색 제목')).not.toBeInTheDocument()
  })

  it('없는 페이지는 안내', async () => {
    renderAt('/admin/pages/nope')
    expect(await screen.findByText(/페이지를 찾을 수 없어요/)).toBeInTheDocument()
  })
})

describe('페이지 트리 · 여러 단계 주소 (T-267, PM-01)', () => {
  const treeList = () =>
    listOf({
      pages: [
        HOME,
        page('event', { title: '이벤트', display_order: 1, publish_status: 'published' }),
        page('event/faq', {
          title: 'FAQ',
          parent_key: 'event',
          publish_status: 'changed',
          updated_by_email: 'kim@hana.com',
        }),
        page('event/faq/deep', { title: '깊은 페이지', parent_key: 'event/faq' }),
        page('notice-a', { title: '안내', display_order: 2 }),
      ],
    })

  it('상위 바로 아래에 하위 — 깊이만큼 들여쓰고 발행 상태 · 수정자를 보여 준다', async () => {
    list = treeList()
    renderAt('/admin/pages')
    const rows = await pageRows()
    const titles = rows.map((r) => within(r).getAllByRole('link')[0]?.textContent?.replace('└', ''))
    expect(titles.slice(0, 5)).toEqual(['홈', '이벤트', 'FAQ', '깊은 페이지', '안내'])
    expect(within(rows[2]).getByTestId('page-cell')).toHaveClass('ml-6')
    expect(within(rows[3]).getByTestId('page-cell')).toHaveClass('ml-12')
    expect(rows[1]).toHaveTextContent('발행됨')
    expect(rows[2]).toHaveTextContent('발행 뒤 바뀜')
    expect(rows[2]).toHaveTextContent('kim@hana.com')
    expect(rows[2]).toHaveTextContent('/event/faq')
    expect(within(rows[2]).getAllByRole('link')[0]).toHaveAttribute(
      'href',
      '/admin/pages/event%2Ffaq'
    )
  })

  it("'발행 뒤 바뀜' 필터", async () => {
    list = treeList()
    const user = userEvent.setup()
    renderAt('/admin/pages')
    await screen.findByText('깊은 페이지')
    await user.selectOptions(screen.getByLabelText('공개 상태'), 'changed')
    expect(screen.queryByText('깊은 페이지')).not.toBeInTheDocument()
    expect(screen.getByText('FAQ')).toBeInTheDocument()
  })

  it('하위가 있는 페이지를 지우면 함께 옮겨진다고 알린다', async () => {
    list = treeList()
    const user = userEvent.setup()
    renderAt('/admin/pages')
    await user.click(
      within(await openMenu('이벤트')).getByRole('menuitem', { name: '휴지통으로' })
    )
    expect(screen.getByRole('alert')).toHaveTextContent('하위 페이지 2개도 함께 휴지통으로')
  })

  it('상위를 고르면 그 아래 주소로 보여 주고 그 아래에서 주소를 확인한다', async () => {
    list = treeList()
    const asked: string[] = []
    server.use(
      http.get(`${BASE}/v1/pages/check-key`, ({ request }) => {
        asked.push(new URL(request.url).search)
        return HttpResponse.json({ success: true, data: { available: true, reason: null } })
      })
    )
    const user = userEvent.setup()
    renderAt('/admin/pages')
    await user.click(await screen.findByRole('button', { name: '페이지 추가' }))
    const dialog = await screen.findByRole('form', { name: '새 페이지 추가' })
    await user.selectOptions(within(dialog).getByLabelText('상위 페이지'), 'event/faq')
    expect(dialog).toHaveTextContent('/hana/event/faq/')
    // 깊이만큼 들여 쓴 선택지
    expect(within(dialog).getByRole('option', { name: /깊은 페이지/ }).textContent).toMatch(
      /└ 깊은 페이지/
    )
    await user.type(within(dialog).getByLabelText(/^주소/), 'staff')
    await waitFor(() => expect(asked.some((q) => q.includes('parent_key=event%2Ffaq'))).toBe(true))
  })

  it('여러 단계 주소 페이지 설정 — 주소 칸은 마지막 단계, 하위 주소도 바뀐다고 알린다', async () => {
    list = treeList()
    const user = userEvent.setup()
    renderAt('/admin/pages/event?tab=settings')
    const keyInput = await screen.findByLabelText(/^주소/)
    expect(keyInput).toHaveValue('event')
    await user.type(keyInput, 's')
    expect(await screen.findByRole('note')).toHaveTextContent('하위 페이지 2개의 주소도 함께')
    cleanup()
    renderAt('/admin/pages/event%2Ffaq?tab=settings')
    expect(await screen.findByLabelText(/^주소/)).toHaveValue('faq')
    expect(screen.getByLabelText('상위 페이지')).toHaveValue('event')
  })
})

describe('예전 콘텐츠 편집 주소', () => {
  it.each([
    ['/admin/content', '/admin/pages/home'],
    ['/admin/content/s1', '/admin/pages/home/sections/s1'],
  ])('%s → %s', async (from, to) => {
    const router = renderAt(from)
    await waitFor(() => expect(router.state.location.pathname).toBe(to))
  })
})

describe('페이지 접근 권한 (T-305, PM-02)', () => {
  it('비밀번호를 고르면 비밀번호가 있어야 저장되고, 레벨과 함께 보낸다', async () => {
    const user = userEvent.setup()
    list = listOf({ member_enabled: true })
    renderAt('/admin/pages/event?tab=settings')
    await user.click(await screen.findByRole('radio', { name: /비밀번호/ }))
    expect(await screen.findAllByText('페이지 비밀번호를 입력해 주세요.')).not.toHaveLength(0)
    expect(screen.getByLabelText('페이지 비밀번호')).toHaveAttribute('aria-invalid', 'true')
    await user.type(screen.getByLabelText('페이지 비밀번호'), 'abc')
    expect(screen.getAllByText('비밀번호는 4~20자로 입력해 주세요.').length).toBeGreaterThan(0)
    await user.type(screen.getByLabelText('페이지 비밀번호'), 'd2026')
    await user.click(screen.getByRole('button', { name: '변경사항 저장' }))
    await waitFor(() => expect(requests).toHaveLength(1))
    expect(requests[0].body).toEqual({ access_level: 'PASSWORD', access_password: 'abcd2026' })
  }, 15_000)

  it('이미 비밀번호가 있으면 비워 두고 다른 칸만 저장, 새 비밀번호만 넣어도 저장', async () => {
    const user = userEvent.setup()
    list = listOf({
      pages: [
        HOME,
        page('event', { title: '이벤트', access_level: 'PASSWORD', has_access_password: true }),
      ],
    })
    renderAt('/admin/pages/event?tab=settings')
    const name = await screen.findByLabelText(/페이지 이름/)
    await user.type(name, '2')
    await user.click(screen.getByRole('button', { name: '변경사항 저장' }))
    await waitFor(() => expect(requests).toHaveLength(1))
    expect(requests[0].body).toEqual({ title: '이벤트2' })
    await user.type(screen.getByLabelText('페이지 비밀번호'), 'new-pass')
    await user.click(screen.getByRole('button', { name: '변경사항 저장' }))
    await waitFor(() => expect(requests).toHaveLength(2))
    expect(requests[1].body).toEqual({ access_level: 'PASSWORD', access_password: 'new-pass' })
  })

  it('회원 기능이 꺼져 있으면 회원만을 고를 수 없다', async () => {
    list = listOf({ member_enabled: false })
    renderAt('/admin/pages/event?tab=settings')
    expect(await screen.findByRole('radio', { name: /회원만/ })).toBeDisabled()
    expect(screen.getByText('방문자 회원 기능이 꺼져 있어 고를 수 없어요.')).toBeInTheDocument()
  })

  it('잠글 수 없는 페이지는 이유만 보여 준다', async () => {
    list = listOf({
      pages: [
        HOME,
        page('event', {
          title: '이벤트',
          access_lock_problem: '홈 페이지는 누구나 볼 수 있어야 해요.',
        }),
      ],
    })
    renderAt('/admin/pages/event?tab=settings')
    expect(await screen.findByText(/홈 페이지는 누구나 볼 수 있어야 해요/)).toBeInTheDocument()
    expect(screen.queryByRole('radio', { name: /비밀번호/ })).not.toBeInTheDocument()
  })

  it('서버가 막으면 기본 탭 칸에 보여 준다', async () => {
    server.use(
      http.patch(`${BASE}/v1/pages/:id`, () =>
        HttpResponse.json(
          {
            success: false,
            error: {
              code: 'VALIDATION_ERROR',
              message: "방문자 회원 기능이 꺼져 있어 '회원만'을 고를 수 없어요.",
              field: 'access_level',
            },
          },
          { status: 400 }
        )
      )
    )
    const user = userEvent.setup()
    list = listOf({ member_enabled: true })
    renderAt('/admin/pages/event?tab=settings')
    await user.click(await screen.findByRole('radio', { name: /회원만/ }))
    await user.click(screen.getByRole('button', { name: '변경사항 저장' }))
    expect(
      (await screen.findAllByText("방문자 회원 기능이 꺼져 있어 '회원만'을 고를 수 없어요.")).length
    ).toBeGreaterThan(0)
    expect(toastError).not.toHaveBeenCalled()
  })

  it('목록에 접근 권한 표시', async () => {
    list = listOf({
      pages: [HOME, page('event', { title: '이벤트', access_level: 'MEMBERS' })],
    })
    renderAt('/admin/pages')
    const rows = await pageRows()
    expect(within(rows[1]).getByText('회원만')).toBeInTheDocument()
  })
})

describe('공통 페이지 (T-359c)', () => {
  const HISTORY = page('about-history', {
    title: '연혁',
    origin: 'COMMON',
    parent_key: 'about',
    section_count: 2,
    depth: 1,
  })

  it('구분은 공통 — 메뉴 표시 여부 · 필터 · 휴지통으로 보내기', async () => {
    list = listOf({ pages: [HOME, HISTORY] })
    const user = userEvent.setup()
    renderAt('/admin/pages')
    const rows = await pageRows()
    expect(within(rows[1]).getByText('공통')).toBeInTheDocument()
    expect(within(rows[1]).getByText(/메뉴 표시/)).toBeInTheDocument()
    await user.selectOptions(screen.getByRole('combobox', { name: '구분' }), 'COMMON')
    expect(await pageRows()).toHaveLength(1)
    expect(
      within(await openMenu('연혁')).getByRole('menuitem', { name: '휴지통으로' })
    ).toBeInTheDocument()
  })

  it('설정 — 주소 · 상위는 고정 안내, 메뉴에 표시는 바꿀 수 있다', async () => {
    list = listOf({ pages: [HOME, HISTORY] })
    const user = userEvent.setup()
    renderAt('/admin/pages/about-history?tab=settings')
    expect(await screen.findByText(/이전 템플릿에서 남긴 공통 페이지/)).toBeInTheDocument()
    expect(screen.queryByLabelText(/^주소/)).toBeNull()
    expect(screen.queryByLabelText('상위 페이지')).toBeNull()
    await user.click(screen.getByRole('checkbox', { name: /메뉴에 표시/ }))
    await user.click(screen.getByRole('button', { name: '변경사항 저장' }))
    await waitFor(() =>
      expect(requests).toEqual([
        {
          method: 'PATCH',
          url: '/api/v1/pages/id-about-history',
          body: { show_in_menu: false },
        },
      ])
    )
  })
})
