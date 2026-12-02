import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { http, HttpResponse } from 'msw'
import { server } from './server'
import { renderWithQuery } from './renderWithQuery'
import { ContentCategoryAssist } from '@/components/ai/ContentCategoryAssist'
import type { ContentTypeList } from '@/hooks/useContentTypes'
import type { ClassifyAssignment, SuggestedCategory } from '@/lib/aiAssist'
import { ContentTaxonomyPage } from '@/pages/ContentTaxonomyPage'
import { useAuthStore } from '@/stores/authStore'
import { useFeatureStore } from '@/stores/featureStore'

// AI 분류 제안 (T-281, 콘텐츠 관리 기획서 CM-05) — MSW 로 실제 훅 · API 확인

const { toastSuccess, toastError } = vi.hoisted(() => ({
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}))
vi.mock('@cms/ui', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@cms/ui')>()
  return { ...actual, toast: { success: toastSuccess, error: toastError } }
})

const BASE = 'http://localhost:8000/api'
const usage = { used: 2, limit: 20, remaining: 18 }

const suggestion = (over: Partial<SuggestedCategory>): SuggestedCategory => ({
  category_id: null,
  name: '',
  path: '',
  parent_id: null,
  existing: false,
  current: false,
  reason: '',
  ...over,
})

const types: ContentTypeList = {
  enabled: true,
  types: [
    {
      id: 'type-svc',
      type_key: 'service',
      name: '서비스',
      is_active: true,
      schema_version: 1,
      description: '',
      preset_key: null,
      display_order: 0,
      fields: [],
      item_count: 3,
      published_count: 3,
      updated_at: '2026-12-02T00:00:00Z',
      deleted_at: null,
    },
  ],
  trash: [],
  limits: { plan: 'STANDARD', limit: 10, used: 1, can_create: true, reason: null },
  presets: [],
} as unknown as ContentTypeList

let sent: { url: string; body: unknown }[]

beforeEach(() => {
  toastSuccess.mockReset()
  toastError.mockReset()
  sent = []
  useAuthStore.setState({ user: { role: 'TENANT_ADMIN' } } as never)
  useFeatureStore.setState({ loaded: true, flags: { AI_SITE_ASSIST: true } } as never)
})
afterEach(() => useFeatureStore.getState().reset())

const recordPost = (url: string, reply: unknown) =>
  http.post(`${BASE}${url}`, async ({ request }) => {
    sent.push({ url: new URL(request.url).pathname, body: await request.json() })
    return HttpResponse.json({ success: true, data: reply })
  })

describe('ContentCategoryAssist — 편집 중인 콘텐츠', () => {
  const choices = [
    suggestion({
      category_id: 'c-about',
      name: '회사소개',
      path: '회사소개',
      existing: true,
      current: true,
    }),
    suggestion({
      name: '컨설팅',
      path: '서비스 › 컨설팅',
      parent_id: 'c-svc',
      reason: '상담을 소개하는 글이에요.',
    }),
    suggestion({ category_id: 'c-it', name: 'IT', path: '서비스 › IT', existing: true }),
  ]

  it('스위치가 꺼져 있으면 버튼이 없고, 제목이 없으면 누를 수 없다', () => {
    const { unmount } = renderWithQuery(
      <ContentCategoryAssist
        typeId="t1"
        title=""
        summary=""
        body={[]}
        categoryId=""
        onApply={vi.fn()}
      />
    )
    expect(screen.getByRole('button', { name: '카테고리 추천' })).toBeDisabled()
    unmount()
    useFeatureStore.setState({ loaded: true, flags: {} } as never)
    renderWithQuery(
      <ContentCategoryAssist
        typeId="t1"
        title="x"
        summary=""
        body={[]}
        categoryId=""
        onApply={vi.fn()}
      />
    )
    expect(screen.queryByRole('button', { name: '카테고리 추천' })).not.toBeInTheDocument()
  })

  it('지금 카테고리와 함께 보내고, 지금 것이 아닌 첫 후보를 골라 둔다', async () => {
    server.use(recordPost('/v1/ai/assist/content_category', { result: { choices }, usage }))
    const user = userEvent.setup()
    const onApply = vi.fn()
    renderWithQuery(
      <ContentCategoryAssist
        typeId="t1"
        title="상담 안내"
        summary="무료 상담"
        body={[]}
        categoryId="c-about"
        onApply={onApply}
      />
    )
    await user.click(screen.getByRole('button', { name: '카테고리 추천' }))
    await user.click(screen.getByRole('button', { name: '추천받기' }))
    const list = await screen.findByRole('list', { name: '추천 카테고리' })
    expect(sent[0].body).toEqual({
      content_type_id: 't1',
      title: '상담 안내',
      summary: '무료 상담',
      text: '',
      category_id: 'c-about',
    })
    expect(within(list).getByText('지금 카테고리')).toBeInTheDocument()
    expect(within(list).getByText('상담을 소개하는 글이에요.')).toBeInTheDocument()
    const radios = within(list).getAllByRole('radio')
    expect(radios[1]).toBeChecked()

    await user.click(screen.getByRole('button', { name: '만들고 고르기' }))
    expect(onApply).toHaveBeenCalledWith(choices[1])

    // 지금 카테고리를 고르면 적용할 것이 없다
    await user.click(screen.getByRole('button', { name: '카테고리 추천' }))
    await user.click(screen.getByRole('button', { name: '추천받기' }))
    await user.click((await screen.findAllByRole('radio'))[0])
    expect(screen.getByRole('button', { name: '이 카테고리로' })).toBeDisabled()
  })
})

describe('ContentTaxonomyPage — AI 분류 제안', () => {
  const assignments: ClassifyAssignment[] = [
    {
      item_id: 'i1',
      title: '가을 행사',
      current_path: null,
      suggestion: suggestion({
        name: '이벤트',
        path: '서비스 › 이벤트',
        parent_id: 'c-svc',
        reason: '행사',
      }),
    },
    {
      item_id: 'i2',
      title: '봄 행사',
      current_path: null,
      suggestion: suggestion({ name: '이벤트', path: '서비스 › 이벤트', parent_id: 'c-svc' }),
    },
    {
      item_id: 'i3',
      title: '망 구축',
      current_path: '회사소개',
      suggestion: suggestion({
        category_id: 'c-it',
        name: 'IT',
        path: '서비스 › IT',
        existing: true,
      }),
    },
  ]

  const renderPage = () => {
    const router = createMemoryRouter(
      [{ path: '/admin/contents/taxonomy', element: <ContentTaxonomyPage /> }],
      { initialEntries: ['/admin/contents/taxonomy'] }
    )
    render(
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <RouterProvider router={router} />
      </QueryClientProvider>
    )
  }

  beforeEach(() => {
    server.use(
      http.get(`${BASE}/v1/contents/types`, () =>
        HttpResponse.json({ success: true, data: types })
      ),
      http.get(`${BASE}/v1/contents/types/:id/categories`, () =>
        HttpResponse.json({ success: true, data: [] })
      ),
      http.get(`${BASE}/v1/contents/tags`, () => HttpResponse.json({ success: true, data: [] })),
      recordPost('/v1/ai/assist/content_classify', {
        result: { assignments, asked: 4, unchanged: 1 },
        usage,
      }),
      recordPost('/v1/contents/types/:id/categories/apply', {
        changed: 2,
        created: ['이벤트'],
        skipped: [],
      })
    )
  })

  it(
    '카테고리 없는 콘텐츠의 제안을 보고 고른 것만 한 번에 적용한다',
    { timeout: 15000 },
    async () => {
      const user = userEvent.setup()
      renderPage()
      await user.click(await screen.findByRole('button', { name: 'AI 분류 제안' }))
      const drawer = await screen.findByRole('dialog', { name: 'AI 분류 제안 — 서비스' })
      expect(within(drawer).getByText(/카테고리가 없는 콘텐츠/)).toBeInTheDocument()
      await user.click(within(drawer).getByRole('button', { name: '제안받기' }))

      const list = await within(drawer).findByRole('list', { name: '분류 제안' })
      expect(sent[0]).toEqual({
        url: '/api/v1/ai/assist/content_classify',
        body: { content_type_id: 'type-svc', item_ids: [] },
      })
      expect(within(drawer).getByRole('status')).toHaveTextContent(
        '4개 중 3개를 바꾸자고 제안했어요.'
      )
      expect(within(list).getAllByText('새 카테고리')).toHaveLength(2)
      expect(
        within(drawer).getByText("적용하면 새 카테고리 '서비스 › 이벤트'를 만들어요.")
      ).toBeInTheDocument()

      await user.click(within(list).getByRole('checkbox', { name: '봄 행사 적용' }))
      await user.click(within(drawer).getByRole('button', { name: '고른 2개 적용' }))
      await waitFor(() =>
        expect(sent[1]).toEqual({
          url: '/api/v1/contents/types/type-svc/categories/apply',
          body: {
            assignments: [
              { item_id: 'i1', new_name: '이벤트', parent_id: 'c-svc' },
              { item_id: 'i3', category_id: 'c-it' },
            ],
          },
        })
      )
      expect(toastSuccess).toHaveBeenCalledWith(
        "2개 콘텐츠를 분류하고 새 카테고리 '이벤트'를 만들었어요."
      )
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    }
  )

  it('AI 스위치가 꺼져 있으면 버튼이 없다', async () => {
    useFeatureStore.setState({ loaded: true, flags: {} } as never)
    renderPage()
    expect(await screen.findByRole('heading', { name: '카테고리' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'AI 분류 제안' })).not.toBeInTheDocument()
  })
})
