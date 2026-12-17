import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { http, HttpResponse } from 'msw'
import { server } from './server'
import type { Page, PageList } from '@/hooks/usePages'
import type { SiteLocales } from '@/hooks/useSiteLocales'
import { PageDetailPage } from '@/pages/PageDetailPage'
import { PagesPage } from '@/pages/PagesPage'
import { AddPagePage } from '@/pages/AddPagePage'
import { useAuthStore } from '@/stores/authStore'

// 사이트 언어 · 언어별 페이지 (T-284, CM-08 · G-4) — MSW 로 실제 훅 · API 확인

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
  id: `id-${key.replace('/', '-')}`,
  page_key: key,
  title: key,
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
  section_count: 1,
  updated_at: '2026-12-02T00:00:00Z',
  deleted_at: null,
  slug: key.slice(key.lastIndexOf('/') + 1),
  depth: key.split('/').length - 1,
  updated_by_email: null,
  publish_status: 'none',
  locale: 'ko',
  source_page_id: null,
  ...over,
})

let list: PageList
let locales: SiteLocales
let sent: { method: string; url: string; body: unknown }[]

const localesOf = (on: string[]): SiteLocales => ({
  enabled: true,
  default_locale: 'ko',
  locales: [
    {
      code: 'ko',
      label: '한국어',
      is_default: true,
      is_on: true,
      home_page_id: null,
      home_public: false,
      page_count: 0,
    },
    ...(['en', 'ja', 'zh'] as const).map((code, i) => ({
      code,
      label: ['English', '日本語', '中文'][i],
      is_default: false,
      is_on: on.includes(code),
      home_page_id: on.includes(code) ? `id-${code}` : null,
      home_public: false,
      page_count: on.includes(code) ? 1 : 0,
    })),
  ],
})

beforeEach(() => {
  toastSuccess.mockReset()
  toastError.mockReset()
  sent = []
  useAuthStore.setState({ user: { role: 'TENANT_ADMIN' }, tenantSlug: 'hana' } as never)
  locales = localesOf(['en'])
  list = {
    enabled: true,
    pages: [
      page('home', { origin: 'TEMPLATE', title: '홈' }),
      page('about', { title: '소개', display_order: 1 }),
      page('event', { title: '이벤트', display_order: 2 }),
      page('en', {
        title: 'Home',
        locale: 'en',
        source_page_id: 'id-home',
        is_public: false,
        display_order: 3,
      }),
      page('en/about', {
        title: 'About',
        locale: 'en',
        source_page_id: 'id-about',
        parent_key: 'en',
        display_order: 4,
      }),
    ],
    trash: [],
    limits: { plan: 'STANDARD', limit: 10, used: 2, can_create: true, reason: null },
  }
  const record = async (request: Request) => {
    const body = request.method === 'GET' ? null : await request.json().catch(() => null)
    sent.push({ method: request.method, url: new URL(request.url).pathname, body })
    return body as Record<string, unknown>
  }
  server.use(
    http.get(`${BASE}/v1/pages`, () => HttpResponse.json({ success: true, data: list })),
    http.get(`${BASE}/v1/pages/recipes`, () => HttpResponse.json({ success: true, data: [] })),
    http.get(`${BASE}/v1/pages/check-key`, () =>
      HttpResponse.json({ success: true, data: { available: true, reason: null } })
    ),
    http.get(`${BASE}/v1/site-settings/locales`, () =>
      HttpResponse.json({ success: true, data: locales })
    ),
    http.put(`${BASE}/v1/site-settings/locales`, async ({ request }) => {
      const body = (await record(request)) as { locales: string[] }
      locales = localesOf(body.locales)
      return HttpResponse.json({ success: true, data: locales })
    }),
    http.post(`${BASE}/v1/pages`, async ({ request }) => {
      const body = await record(request)
      const created = page(`${body.locale}/${body.page_key}`, {
        title: String(body.title),
        locale: String(body.locale),
      })
      list = { ...list, pages: [...list.pages, created] }
      return HttpResponse.json({ success: true, data: created }, { status: 201 })
    }),
    http.post(`${BASE}/v1/pages/:id/translations`, async ({ request, params }) => {
      const body = await record(request)
      const source = list.pages.find((p) => p.id === params.id)!
      const created = page(`${body.locale}/${source.page_key}`, {
        title: source.title,
        locale: String(body.locale),
        source_page_id: source.id,
        is_public: false,
      })
      list = { ...list, pages: [...list.pages, created] }
      return HttpResponse.json({ success: true, data: created }, { status: 201 })
    }),
    http.get(`${BASE}/v1/pages/:id/translations`, ({ params }) => {
      const me = list.pages.find((p) => p.id === params.id)!
      const originalId = me.locale === 'ko' ? me.id : me.source_page_id
      const group = list.pages.filter((p) => p.id === originalId || p.source_page_id === originalId)
      return HttpResponse.json({
        success: true,
        data: group.map((p) => ({
          id: p.id,
          page_key: p.page_key,
          title: p.title,
          locale: p.locale,
          label: p.locale === 'ko' ? '한국어' : 'English',
          is_public: p.is_public,
          is_original: p.locale === 'ko',
        })),
      })
    }),
    http.get(`${BASE}/v1/sections`, () => HttpResponse.json({ success: true, data: [] })),
    http.get(`${BASE}/v1/pages/:id/usage`, () =>
      HttpResponse.json({ success: true, data: { menu: [], sections: [] } })
    )
  )
})

const renderAt = (url: string) => {
  const router = createMemoryRouter(
    [
      { path: '/admin/pages', element: <PagesPage /> },
      { path: '/admin/pages/_new', element: <AddPagePage /> },
      { path: '/admin/pages/:pageKey', element: <PageDetailPage /> },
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

describe('페이지 목록 — 언어 탭 · 언어 버전', () => {
  it('언어마다 나눠 보고, 원문 줄에 버전 · [+ 언어]', { timeout: 15000 }, async () => {
    const user = userEvent.setup()
    renderAt('/admin/pages')
    const tabs = await screen.findByRole('tablist', { name: '언어' })
    expect(within(tabs).getByRole('tab', { name: '한국어 3' })).toHaveAttribute(
      'aria-selected',
      'true'
    )
    const listbox = screen.getByRole('table', { name: '페이지 목록' })
    expect(within(listbox).queryByText('About')).not.toBeInTheDocument()
    expect(within(listbox).getByRole('list', { name: '소개 언어 버전' })).toHaveTextContent(
      'English'
    )
    // 홈의 언어 버전 = 언어 홈 (숨김)
    expect(within(listbox).getByRole('list', { name: '홈 언어 버전' })).toHaveTextContent(
      'English (숨김)'
    )

    await user.click(within(listbox).getByRole('button', { name: '+ English' }))
    await waitFor(() =>
      expect(sent).toContainEqual({
        method: 'POST',
        url: '/api/v1/pages/id-event/translations',
        body: { locale: 'en' },
      })
    )
    expect(toastSuccess).toHaveBeenCalledWith('English 버전을 숨김으로 만들었어요: /en/event')

    await user.click(within(tabs).getByRole('tab', { name: /English/ }))
    expect(await within(listbox).findByText('About')).toBeInTheDocument()
    expect(within(listbox).queryByText('소개')).not.toBeInTheDocument()
  })

  it('사이트 언어 — 켜면 언어 홈을 숨김으로 만든다고 알리고 저장', { timeout: 15000 }, async () => {
    const user = userEvent.setup()
    renderAt('/admin/pages')
    await user.click(await screen.findByRole('button', { name: /사이트 언어 2/ }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByRole('checkbox', { name: /한국어/ })).toBeDisabled()
    await user.click(within(dialog).getByRole('checkbox', { name: /日本語/ }))
    expect(within(dialog).getByRole('note')).toHaveTextContent(
      '日本語 홈을 홈 섹션 복사본으로 만들어요'
    )
    await user.click(within(dialog).getByRole('button', { name: '저장' }))
    await waitFor(() =>
      expect(sent).toContainEqual({
        method: 'PUT',
        url: '/api/v1/site-settings/locales',
        body: { locales: ['ko', 'en', 'ja'] },
      })
    )
    expect(toastSuccess).toHaveBeenCalledWith(
      '日本語 홈을 숨김으로 만들었어요. 번역한 뒤 공개해 주세요.'
    )
  })

  it('페이지 추가 — 언어를 고르면 그 언어 홈 아래로', { timeout: 15000 }, async () => {
    const user = userEvent.setup()
    renderAt('/admin/pages')
    await user.click(await screen.findByRole('button', { name: '페이지 추가' }))
    const dialog = await screen.findByRole('form', { name: '새 페이지 추가' })
    await user.selectOptions(within(dialog).getByLabelText('언어'), 'en')
    expect(within(dialog).getByRole('option', { name: '없음 (언어 홈 아래)' })).toBeInTheDocument()
    await user.type(within(dialog).getByLabelText(/페이지 이름/), 'News')
    await user.type(within(dialog).getByLabelText(/^주소/), 'news')
    await user.click(within(dialog).getByRole('button', { name: /만들기/ }))
    await waitFor(() => {
      const post = sent.find((r) => r.method === 'POST' && r.url === '/api/v1/pages')
      expect(post?.body).toMatchObject({ page_key: 'news', locale: 'en', title: 'News' })
    })
  })
})

describe('페이지 설정 — 언어 · 다른 언어', () => {
  it('언어 버전은 언어를 보여 주고 원문으로 가는 길', async () => {
    renderAt(`/admin/pages/${encodeURIComponent('en/about')}?tab=settings`)
    expect(await screen.findByLabelText('언어')).toHaveValue('en')
    const versions = await screen.findByRole('list', { name: '언어 버전' })
    expect(await within(versions).findByRole('link', { name: '소개' })).toBeInTheDocument()
    expect(screen.getByText(/섹션 내용을 이 언어로 고친 뒤 공개해 주세요/)).toBeInTheDocument()
  })
})
