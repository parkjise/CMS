import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { http, HttpResponse } from 'msw'
import { server } from './server'
import type { ContentItem, ContentItemList } from '@/hooks/useContentItems'
import type { ContentType, ContentTypeList } from '@/hooks/useContentTypes'
import { ContentItemEditPage } from '@/pages/ContentItemEditPage'
import { ContentItemsPage } from '@/pages/ContentItemsPage'
import { useAuthStore } from '@/stores/authStore'

// 콘텐츠 목록 · 작성 화면 (T-256, 콘텐츠 관리 기획서 CM-01 · 02) — MSW 로 실제 훅 · API 확인

const { toastSuccess, toastError } = vi.hoisted(() => ({
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}))
vi.mock('@cms/ui', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@cms/ui')>()
  return { ...actual, toast: { success: toastSuccess, error: toastError } }
})

const BASE = 'http://localhost:8000/api'

const TEAM: ContentType = {
  id: 'type-team',
  type_key: 'team',
  name: '팀 · 의료진 소개',
  is_active: true,
  schema_version: 1,
  description: '',
  preset_key: 'team',
  display_order: 0,
  fields: [
    {
      id: 'f-role',
      field_key: 'role',
      label: '직책',
      field_type: 'TEXT',
      is_required: true,
      help_text: '',
      placeholder: '',
      default_value: null,
      field_options: {},
      display_order: 0,
    },
  ],
  item_count: 2,
  published_count: 1,
  updated_at: '2026-11-27T00:00:00Z',
  deleted_at: null,
}

const item = (id: string, over: Partial<ContentItem> = {}): ContentItem => ({
  id,
  type: { id: TEAM.id, type_key: 'team', name: TEAM.name },
  category_id: null,
  category_name: null,
  title: id,
  summary: '',
  body: [],
  data: {},
  thumbnail_url: null,
  status: 'DRAFT',
  published_at: null,
  display_order: 0,
  tags: [],
  created_at: '2026-11-27T00:00:00Z',
  updated_at: '2026-11-27T00:00:00Z',
  deleted_at: null,
  ...over,
})

let types: ContentTypeList
let items: ContentItem[]
let requests: { method: string; url: string; body: unknown; query?: string }[]
// T-279 — 자동저장은 requests 에 넣지 않는다 (입력 뒤 3초에 나가서 다른 확인을 흔들지 않게)
let autosaves: unknown[]
let pendingAutosave: unknown

const record = async (request: Request) => {
  const body =
    request.method === 'GET' || request.method === 'DELETE'
      ? null
      : await request.json().catch(() => null)
  const url = new URL(request.url)
  requests.push({
    method: request.method,
    url: decodeURIComponent(url.pathname),
    body,
    query: url.search,
  })
  return body as Record<string, unknown> | null
}

const listOf = (): ContentItemList => ({
  items,
  total: items.length,
  page: 1,
  size: 20,
  counts: { all: items.length, published: 1, draft: items.length - 1, trash: 0, review: 1 },
})

beforeEach(() => {
  toastSuccess.mockReset()
  toastError.mockReset()
  localStorage.clear()
  useAuthStore.setState({ user: { role: 'TENANT_ADMIN' }, tenantSlug: 'clinic' } as never)
  requests = []
  autosaves = []
  pendingAutosave = null
  types = {
    enabled: true,
    types: [TEAM],
    trash: [],
    limits: { plan: 'STANDARD', limit: 10, used: 1, can_create: true, reason: null },
    presets: [],
  }
  items = [
    item('김원장', {
      status: 'PUBLISHED',
      data: { role: '대표원장' },
      tags: [{ id: 't1', name: '원장' }],
      category_name: '진료부',
    }),
    item('이실장'),
  ]
  server.use(
    http.get(`${BASE}/v1/contents/types`, () => HttpResponse.json({ success: true, data: types })),
    http.get(`${BASE}/v1/contents/types/:id`, () => HttpResponse.json({ success: true, data: TEAM })),
    http.get(`${BASE}/v1/contents/types/:id/categories`, () =>
      HttpResponse.json({
        success: true,
        data: [
          { id: 'c1', name: '진료부', parent_id: null, display_order: 0, item_count: 1, children: [] },
        ],
      })
    ),
    http.get(`${BASE}/v1/contents/tags`, () =>
      HttpResponse.json({ success: true, data: [{ id: 't1', name: '원장', item_count: 1 }] })
    ),
    http.get(`${BASE}/v1/contents/items`, async ({ request }) => {
      await record(request)
      return HttpResponse.json({ success: true, data: listOf() })
    }),
    http.get(`${BASE}/v1/contents/items/:id`, ({ params }) => {
      const found = items.find((i) => i.id === params.id)
      return found
        ? HttpResponse.json({ success: true, data: found })
        : HttpResponse.json({ success: false, error: { code: 'NOT_FOUND' } }, { status: 404 })
    }),
    http.post(`${BASE}/v1/contents/items`, async ({ request }) => {
      const body = (await record(request)) as { title: string }
      const created = item('new-id', { title: body.title })
      items = [...items, created]
      return HttpResponse.json({ success: true, data: created }, { status: 201 })
    }),
    http.patch(`${BASE}/v1/contents/items/:id`, async ({ request, params }) => {
      const body = (await record(request)) as { data?: Record<string, unknown> }
      if (body.data && body.data.role === '거절')
        return HttpResponse.json(
          {
            success: false,
            error: { code: 'VALIDATION_ERROR', message: '글자 수가 너무 많습니다.', field: 'data.role' },
          },
          { status: 400 }
        )
      return HttpResponse.json({ success: true, data: items.find((i) => i.id === params.id) })
    }),
    http.post(`${BASE}/v1/contents/items/bulk`, async ({ request }) => {
      await record(request)
      return HttpResponse.json({ success: true, data: { changed: 1, skipped: ['이실장'] } })
    }),
    http.post(`${BASE}/v1/contents/items/:id/duplicate`, async ({ request }) => {
      await record(request)
      return HttpResponse.json({ success: true, data: item('copy') }, { status: 201 })
    }),
    http.get(`${BASE}/v1/contents/:kind/:id/usage`, () =>
      HttpResponse.json({
        success: true,
        data: [
          { section_id: 's1', label: '의료진', page_key: 'about', page_title: '회사소개', is_active: true },
        ],
      })
    ),
    http.delete(`${BASE}/v1/contents/items/:id`, async ({ request }) => {
      await record(request)
      return HttpResponse.json({ success: true, data: null })
    }),
    http.get(`${BASE}/v1/contents/items/:id/versions`, () =>
      HttpResponse.json({
        success: true,
        data: {
          versions: [
            {
              version: 2,
              source: 'save',
              memo: null,
              author_email: 'owner@example.com',
              created_at: '2026-12-01T01:00:00Z',
              is_current: true,
              is_published: true,
              changed: ['제목'],
            },
            {
              version: 1,
              source: 'save',
              memo: null,
              author_email: null,
              created_at: '2026-11-30T01:00:00Z',
              is_current: false,
              is_published: false,
              changed: [],
            },
          ],
          pending_autosave: pendingAutosave,
        },
      })
    ),
    http.get(`${BASE}/v1/contents/items/:id/versions/:version`, ({ params }) =>
      HttpResponse.json({
        success: true,
        data: {
          version: Number(params.version),
          source: 'save',
          created_at: '2026-11-30T01:00:00Z',
          author_email: null,
          diff: [{ key: 'title', label: '제목', before: '김원장 (옛)', after: '김원장' }],
          can_rollback: true,
        },
      })
    ),
    http.post(`${BASE}/v1/contents/items/:id/versions/:version/rollback`, async ({ request, params }) => {
      await record(request)
      return HttpResponse.json({ success: true, data: items.find((i) => i.id === params.id) })
    }),
    http.put(`${BASE}/v1/contents/items/:id/autosave`, async ({ request }) => {
      autosaves.push(await request.json())
      return HttpResponse.json({ success: true, data: { version: 3, saved_at: '2026-12-02T03:04:00Z' } })
    }),
    http.delete(`${BASE}/v1/contents/items/:id/autosave`, async ({ request }) => {
      await record(request)
      return HttpResponse.json({ success: true, data: null })
    }),
    http.post(`${BASE}/v1/contents/items/preview`, async ({ request }) => {
      await record(request)
      return HttpResponse.json({
        success: true,
        data: { token: 'tok123', page_key: 'about', section_label: '의료진' },
      })
    }),
    http.post(`${BASE}/v1/contents/items/classify`, async ({ request }) => {
      await record(request)
      return HttpResponse.json({ success: true, data: { changed: 2, skipped: [] } })
    })
  )
})

const renderAt = (url: string) => {
  const router = createMemoryRouter(
    [
      { path: '/admin/contents', element: <ContentItemsPage /> },
      { path: '/admin/contents/new', element: <ContentItemEditPage /> },
      { path: '/admin/contents/:itemId', element: <ContentItemEditPage /> },
    ],
    { initialEntries: [url] }
  )
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  )
  return router
}

describe('ContentItemsPage', () => {
  it('상태별 수 · 유형 · 카테고리 · 태그를 보여 준다', async () => {
    renderAt('/admin/contents')
    const list = await screen.findByRole('list', { name: '콘텐츠 목록' })
    expect(within(list).getByText('김원장')).toBeInTheDocument()
    expect(within(list).getByText(/팀 · 의료진 소개 · 진료부 · #원장/)).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: '전체 2' })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: '공개 1' })).toBeInTheDocument()
  })

  it('[검토중] 탭 — 열린 검토 요청이 있는 콘텐츠 (T-292, 원본 CM-01)', async () => {
    const user = userEvent.setup()
    renderAt('/admin/contents')
    await screen.findByRole('list', { name: '콘텐츠 목록' })
    await user.click(screen.getByRole('tab', { name: '검토중 1' }))
    await waitFor(() => expect(requests.at(-1)?.query).toContain('status=IN_REVIEW'))
  })

  it('상태 탭 · 검색 · 유형을 서버 조건으로 보낸다', async () => {
    const user = userEvent.setup()
    renderAt('/admin/contents')
    await screen.findByRole('list', { name: '콘텐츠 목록' })
    await user.click(screen.getByRole('tab', { name: /초안/ }))
    await waitFor(() => expect(requests.at(-1)?.query).toContain('status=DRAFT'))
    await user.type(screen.getByLabelText('콘텐츠 검색'), '김')
    await waitFor(() => expect(requests.at(-1)?.query).toContain('q=%EA%B9%80'))
    await user.selectOptions(screen.getByLabelText('유형'), TEAM.id)
    await waitFor(() => expect(requests.at(-1)?.query).toContain(`type_id=${TEAM.id}`))
    // 유형을 고르면 카테고리 고르기가 나온다
    expect(await screen.findByLabelText('카테고리')).toBeInTheDocument()
  })

  it('여러 개 공개 — 필수 칸이 빈 항목은 알려 준다', async () => {
    const user = userEvent.setup()
    renderAt('/admin/contents')
    await screen.findByRole('list', { name: '콘텐츠 목록' })
    await user.click(screen.getByLabelText('이 쪽 모두 고르기'))
    const bar = screen.getByRole('region', { name: '고른 콘텐츠' })
    await user.click(within(bar).getByRole('button', { name: '공개' }))
    await waitFor(() =>
      expect(requests.find((r) => r.url.endsWith('/bulk'))?.body).toEqual({
        ids: ['김원장', '이실장'],
        action: 'publish',
      })
    )
    expect(toastSuccess).toHaveBeenCalledWith('1개를 공개했어요.')
    expect(toastError).toHaveBeenCalledWith('1개는 필수 칸이 비어 있어 공개하지 못했어요.')
  })

  it('복제 · 휴지통 버튼이 그 항목으로 부른다', async () => {
    const user = userEvent.setup()
    renderAt('/admin/contents')
    await user.click(await screen.findByRole('button', { name: '이실장 복제' }))
    await user.click(screen.getByRole('button', { name: '이실장 휴지통으로' }))
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: '휴지통으로' }))
    await waitFor(() =>
      expect(requests.filter((r) => r.method !== 'GET').map((r) => `${r.method} ${r.url}`)).toEqual([
        'POST /api/v1/contents/items/이실장/duplicate',
        'DELETE /api/v1/contents/items/이실장',
      ])
    )
  })

  it('유형이 없으면 유형부터 만들라고 안내한다', async () => {
    types = { ...types, types: [] }
    renderAt('/admin/contents')
    expect(await screen.findByText('먼저 콘텐츠 유형을 만들어 주세요')).toBeInTheDocument()
  })

  it('본문 · 칸에서 찾은 항목은 어디서 찾았는지 보여 준다 (T-279)', async () => {
    items = [item('김원장', { matched: ['body', 'fields'] })]
    renderAt('/admin/contents')
    expect(await screen.findByText('본문 · 칸에서 찾음')).toBeInTheDocument()
    expect(screen.getByLabelText('콘텐츠 검색')).toHaveAttribute('placeholder', '제목 · 요약 · 본문 · 칸 검색')
  })

  it('일괄 분류 — 카테고리 바꾸기 · 태그 더하기 · 빼기 (T-279)', async () => {
    const user = userEvent.setup()
    renderAt('/admin/contents')
    await screen.findByRole('list', { name: '콘텐츠 목록' })
    await user.click(screen.getByLabelText('이 쪽 모두 고르기'))
    const bar = screen.getByRole('region', { name: '고른 콘텐츠' })
    await user.click(within(bar).getByRole('button', { name: '분류' }))
    const dialog = await screen.findByRole('dialog')
    await waitFor(() => expect(within(dialog).getByRole('option', { name: '진료부' })).toBeInTheDocument())
    await user.selectOptions(within(dialog).getByLabelText('바꿀 카테고리'), 'c1')
    await user.type(within(dialog).getByLabelText('더할 태그'), '추천{Enter}')
    await user.click(within(dialog).getByLabelText('#원장'))
    await user.click(within(dialog).getByRole('button', { name: '분류하기' }))
    await waitFor(() =>
      expect(requests.find((r) => r.url.endsWith('/classify'))?.body).toEqual({
        ids: ['김원장', '이실장'],
        change_category: true,
        category_id: 'c1',
        add_tags: ['추천'],
        remove_tag_ids: ['t1'],
      })
    )
    expect(toastSuccess).toHaveBeenCalledWith('2개를 분류했어요.')
  })

  it('버전 이력 — 지금과 비교하고 되돌린다 (T-279)', async () => {
    const user = userEvent.setup()
    renderAt('/admin/contents')
    await user.click(await screen.findByRole('button', { name: '김원장 버전 이력' }))
    const dialog = await screen.findByRole('dialog')
    expect(await within(dialog).findByText('바뀐 곳: 제목')).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: '지금과 비교' }))
    const table = await within(dialog).findByRole('table', { name: '버전 비교' })
    expect(within(table).getByText('김원장 (옛)')).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: '이 버전으로 되돌리기' }))
    expect(within(dialog).getByRole('alert')).toHaveTextContent('버전 1 내용으로 새로 저장해요')
    await user.click(within(dialog).getByRole('button', { name: '되돌리기 확인' }))
    await waitFor(() =>
      expect(requests.some((r) => r.url === '/api/v1/contents/items/김원장/versions/1/rollback')).toBe(true)
    )
    expect(toastSuccess).toHaveBeenCalledWith('버전 1(으)로 되돌렸어요.')
  })

  it('보기 전용은 작성 · 고르기 버튼이 없다', async () => {
    useAuthStore.setState({ user: { role: 'TENANT_VIEWER' } } as never)
    renderAt('/admin/contents')
    await screen.findByRole('list', { name: '콘텐츠 목록' })
    expect(screen.queryByRole('button', { name: '콘텐츠 작성' })).not.toBeInTheDocument()
    expect(screen.queryByLabelText('이 쪽 모두 고르기')).not.toBeInTheDocument()
  })
})

describe('ContentItemEditPage', () => {
  it('유형 없이 들어오면 유형부터 고른다', async () => {
    const user = userEvent.setup()
    const router = renderAt('/admin/contents/new')
    await screen.findByRole('option', { name: TEAM.name })
    await user.selectOptions(screen.getByLabelText('유형 고르기'), TEAM.id)
    await waitFor(() => expect(router.state.location.search).toBe(`?type=${TEAM.id}`))
    expect(await screen.findByLabelText('제목')).toBeInTheDocument()
  })

  it('유형이 하나도 없으면 첫 유형 만들기로 안내한다 (T-351)', async () => {
    types = { ...types, types: [] }
    renderAt('/admin/contents/new')
    const guide = await screen.findByRole('region', { name: '콘텐츠 유형 안내' })
    expect(guide).toHaveTextContent('먼저 콘텐츠 유형을 만들어 주세요.')
    expect(within(guide).getByRole('link', { name: '첫 콘텐츠 유형 만들기' })).toHaveAttribute(
      'href',
      '/admin/contents/types'
    )
    expect(screen.queryByLabelText('유형 고르기')).toBeNull()
  })

  it('켠 유형이 없으면 유형 켜기로 안내한다 (T-351)', async () => {
    types = { ...types, types: [{ ...TEAM, is_active: false }] }
    renderAt('/admin/contents/new')
    const guide = await screen.findByRole('region', { name: '콘텐츠 유형 안내' })
    expect(within(guide).getByRole('link', { name: '콘텐츠 유형 켜기' })).toBeInTheDocument()
  })

  it('끈 유형은 작성할 유형 목록에 없다 (T-277)', async () => {
    types = { ...types, types: [TEAM, { ...TEAM, id: 'type-off', name: '꺼진 유형', is_active: false }] }
    renderAt('/admin/contents/new')
    await screen.findByRole('option', { name: TEAM.name })
    expect(screen.queryByRole('option', { name: '꺼진 유형' })).toBeNull()
  })

  it('끈 유형으로 들어오면 새로 못 만든다고 알린다 (T-277)', async () => {
    server.use(
      http.get(`${BASE}/v1/contents/types/:id`, () =>
        HttpResponse.json({ success: true, data: { ...TEAM, is_active: false } }),
      ),
    )
    renderAt(`/admin/contents/new?type=${TEAM.id}`)
    expect(await screen.findByText(/꺼 둔 유형이라 새 콘텐츠를 만들 수 없어요/)).toBeInTheDocument()
  })

  it('서식 글 칸은 본문과 같은 편집기로 쓴다 (T-277)', async () => {
    server.use(
      http.get(`${BASE}/v1/contents/types/:id`, () =>
        HttpResponse.json({
          success: true,
          data: {
            ...TEAM,
            fields: [
              ...TEAM.fields,
              {
                id: 'f-intro',
                field_key: 'intro',
                label: '소개',
                field_type: 'RICH_TEXT',
                is_required: false,
                help_text: '굵게 · 목록을 쓸 수 있어요',
                placeholder: '',
                default_value: null,
                field_options: {},
                display_order: 1,
              },
            ],
          },
        }),
      ),
    )
    renderAt(`/admin/contents/new?type=${TEAM.id}`)
    expect(await screen.findByText('소개')).toBeInTheDocument()
    expect(screen.getByText('굵게 · 목록을 쓸 수 있어요')).toBeInTheDocument()
    // 본문 + 서식 글 칸 — 편집기 두 개
    await waitFor(() => expect(document.querySelectorAll('[contenteditable="true"]')).toHaveLength(2))
  })

  it('동영상 · 파일 칸 — 주소 검사, 파일은 올려서 id 로 저장 (T-277)', { timeout: 20000 }, async () => {
    const user = userEvent.setup()
    const field = (id: string, key: string, label: string, type: 'VIDEO' | 'FILE', order: number) => ({
      id,
      field_key: key,
      label,
      field_type: type,
      is_required: false,
      help_text: '',
      placeholder: '',
      default_value: null,
      field_options: {},
      display_order: order,
    })
    server.use(
      http.get(`${BASE}/v1/contents/types/:id`, () =>
        HttpResponse.json({
          success: true,
          data: { ...TEAM, fields: [field('f-v', 'video', '영상', 'VIDEO', 0), field('f-d', 'doc', '안내서', 'FILE', 1)] },
        }),
      ),
      http.post(`${BASE}/v1/contents/files`, () =>
        HttpResponse.json(
          {
            success: true,
            data: { id: 'file-1', name: '안내.pdf', size: 2048, url: 'https://cdn.test/1.pdf', content_type: 'application/pdf' },
          },
          { status: 201 },
        ),
      ),
    )
    renderAt(`/admin/contents/new?type=${TEAM.id}`)
    await user.type(await screen.findByLabelText('제목'), '안내')
    await user.type(screen.getByLabelText('영상'), 'https://evil.example/x')
    await user.click(screen.getByRole('button', { name: '초안 저장' }))
    expect(await screen.findByText(/유튜브 · 비메오 주소나/)).toBeInTheDocument()
    await user.clear(screen.getByLabelText('영상'))
    await user.type(screen.getByLabelText('영상'), 'https://youtu.be/dQw4w9WgXcQ')
    const pdf = new File(['%PDF-1.7'], '안내.pdf', { type: 'application/pdf' })
    await user.upload(screen.getByLabelText('안내서 파일 고르기'), pdf)
    expect(await screen.findByRole('link', { name: '안내.pdf' })).toHaveAttribute('href', 'https://cdn.test/1.pdf')
    await user.click(screen.getByRole('button', { name: '초안 저장' }))
    await waitFor(() => expect(requests.find((r) => r.method === 'POST')).toBeTruthy())
    const body = requests.find((r) => r.method === 'POST')?.body as { data: Record<string, unknown> }
    expect(body.data.video).toBe('https://youtu.be/dQw4w9WgXcQ')
    expect(body.data.doc).toMatchObject({ id: 'file-1' })
  })

  it('콘텐츠 참조 · 반복 그룹 칸 — 고르고 줄을 더해 저장 (T-278)', { timeout: 20000 }, async () => {
    const user = userEvent.setup()
    const base = { is_required: false, help_text: '', placeholder: '', default_value: null }
    server.use(
      http.get(`${BASE}/v1/contents/types/:id`, () =>
        HttpResponse.json({
          success: true,
          data: {
            ...TEAM,
            fields: [
              {
                ...base,
                id: 'f-ref',
                field_key: 'related',
                label: '함께 보는 의료진',
                field_type: 'REFERENCE',
                field_options: { target_type_id: TEAM.id, multiple: true },
                display_order: 0,
              },
              {
                ...base,
                id: 'f-steps',
                field_key: 'steps',
                label: '진료 단계',
                field_type: 'GROUP',
                field_options: {
                  sub_fields: [
                    { key: 'name', label: '단계', field_type: 'TEXT', is_required: true },
                    { key: 'days', label: '기간', field_type: 'NUMBER', is_required: false },
                  ],
                },
                display_order: 1,
              },
            ],
          },
        }),
      ),
    )
    renderAt(`/admin/contents/new?type=${TEAM.id}`)
    await user.type(await screen.findByLabelText('제목'), '치과')
    const refs = await screen.findByRole('group', { name: '함께 보는 의료진' })
    await user.click(await within(refs).findByRole('checkbox', { name: '김원장' }))
    expect(within(refs).getByRole('list', { name: '함께 보는 의료진 고른 콘텐츠' })).toHaveTextContent('김원장')

    const steps = screen.getByRole('group', { name: '진료 단계' })
    await user.click(within(steps).getByRole('button', { name: '줄 추가' }))
    await user.type(within(steps).getByLabelText('1번째 줄 기간'), '3')
    await user.click(screen.getByRole('button', { name: '초안 저장' }))
    expect(await within(steps).findByRole('alert')).toHaveTextContent('1번째 줄 단계: 필수 칸입니다.')
    await user.type(within(steps).getByLabelText('1번째 줄 단계'), '상담')
    // 빈 줄은 빠진다
    await user.click(within(steps).getByRole('button', { name: '줄 추가' }))
    await user.click(screen.getByRole('button', { name: '초안 저장' }))
    await waitFor(() => expect(requests.find((r) => r.method === 'POST')).toBeTruthy())
    const body = requests.find((r) => r.method === 'POST')?.body as { data: Record<string, unknown> }
    expect(body.data).toEqual({ related: ['김원장'], steps: [{ name: '상담', days: 3 }] })
  })

  it('공개는 필수 칸을 먼저 검사하고, 초안은 그대로 저장한다', { timeout: 20000 }, async () => {
    const user = userEvent.setup()
    const router = renderAt(`/admin/contents/new?type=${TEAM.id}`)
    await user.type(await screen.findByLabelText('제목'), '박원장')
    await user.click(screen.getByRole('button', { name: '공개' }))
    expect(await screen.findByText('필수 칸입니다.')).toBeInTheDocument()
    expect(requests.filter((r) => r.method === 'POST')).toHaveLength(0)
    await user.type(screen.getByLabelText('태그'), '원장{Enter}')
    await user.click(screen.getByRole('button', { name: '초안 저장' }))
    await waitFor(() =>
      expect(requests.find((r) => r.method === 'POST')?.body).toEqual({
        type_id: TEAM.id,
        title: '박원장',
        summary: '',
        body: [],
        data: { role: null },
        thumbnail_url: null,
        category_id: null,
        tags: ['원장'],
        seo: { title: '', description: '', image: null, noindex: false },
        status: 'DRAFT',
      })
    )
    await waitFor(() => expect(router.state.location.pathname).toBe('/admin/contents/new-id'))
  })

  it('공개 중인 콘텐츠는 [저장] · [초안으로 돌리기], 서버 칸 오류는 그 칸에', async () => {
    const user = userEvent.setup()
    renderAt('/admin/contents/김원장')
    const role = await screen.findByDisplayValue('대표원장')
    expect(screen.getByRole('button', { name: '초안으로 돌리기' })).toBeInTheDocument()
    await user.clear(role)
    await user.type(role, '거절')
    await user.click(screen.getByRole('button', { name: '저장' }))
    expect(await screen.findByText('글자 수가 너무 많습니다.')).toBeInTheDocument()
    const sent = requests.find((r) => r.method === 'PATCH')?.body as Record<string, unknown>
    expect(sent.status).toBe('PUBLISHED')
    expect(sent.tags).toEqual(['원장'])
    expect(sent.category_id).toBeNull()
  })

  it('브라우저에 남은 보관본을 불러온다', async () => {
    localStorage.setItem(
      `cms-content-draft:${TEAM.id}:new`,
      JSON.stringify({
        saved_at: '2026-11-27T01:00:00Z',
        title: '쓰다 만 제목',
        summary: '',
        body: [],
        thumbnail_url: '',
        category_id: '',
        tags: ['보관'],
        data: { role: '실장' },
      })
    )
    const user = userEvent.setup()
    renderAt(`/admin/contents/new?type=${TEAM.id}`)
    await user.click(await screen.findByRole('button', { name: '불러오기' }))
    expect(screen.getByLabelText('제목')).toHaveValue('쓰다 만 제목')
    expect(screen.getByDisplayValue('실장')).toBeInTheDocument()
    expect(screen.getByText('#보관')).toBeInTheDocument()
  })

  it('서버에 자동저장한 내용이 있으면 불러오거나 버린다 (T-279)', async () => {
    pendingAutosave = {
      version: 3,
      saved_at: '2026-12-02T03:00:00Z',
      author_email: 'owner@example.com',
      data: { title: '자동저장 제목', summary: '', body: [], data: { role: '부원장' }, tags: [], seo: {} },
    }
    const user = userEvent.setup()
    renderAt('/admin/contents/김원장')
    expect(await screen.findByText(/owner@example.com 님이 자동저장한/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: '불러오기' }))
    expect(screen.getByLabelText('제목')).toHaveValue('자동저장 제목')
    expect(screen.getByDisplayValue('부원장')).toBeInTheDocument()
    expect(screen.queryByText(/님이 자동저장한/)).not.toBeInTheDocument()
  })

  it('자동저장을 버리면 서버에 알린다 (T-279)', async () => {
    pendingAutosave = {
      version: 3,
      saved_at: '2026-12-02T03:00:00Z',
      author_email: null,
      data: { title: '자동저장 제목' },
    }
    const user = userEvent.setup()
    renderAt('/admin/contents/김원장')
    await user.click(await screen.findByRole('button', { name: '버리기' }))
    await waitFor(() =>
      expect(requests.some((r) => r.method === 'DELETE' && r.url.endsWith('/autosave'))).toBe(true)
    )
    expect(screen.getByLabelText('제목')).toHaveValue('김원장')
  })

  it('저장한 콘텐츠는 고치면 서버에 자동저장한다 — 공개 내용은 그대로 (T-279)', { timeout: 15000 }, async () => {
    const user = userEvent.setup()
    renderAt('/admin/contents/김원장')
    const title = await screen.findByLabelText('제목')
    await screen.findByRole('button', { name: '버전 이력' })
    await user.type(title, ' 수정')
    await waitFor(() => expect(autosaves).toHaveLength(1), { timeout: 6000 })
    expect(autosaves[0]).toMatchObject({ title: '김원장 수정', data: { role: '대표원장' }, tags: ['원장'] })
    expect(await screen.findByText(/자동저장 \(공개 내용은 그대로\)/)).toBeInTheDocument()
    expect(requests.some((r) => r.method === 'PATCH')).toBe(false)
    expect(localStorage.getItem(`cms-content-draft:${TEAM.id}:김원장`)).toBeNull()
  })

  it('미리보기 — 고친 내용으로 이 유형이 보이는 페이지를 새 탭에 연다 (T-279)', async () => {
    const win = { location: { href: '' }, close: vi.fn(), opener: {} }
    const open = vi.spyOn(window, 'open').mockReturnValue(win as never)
    const user = userEvent.setup()
    renderAt('/admin/contents/김원장')
    const title = await screen.findByLabelText('제목')
    await user.clear(title)
    await user.type(title, '고친 제목')
    await user.click(screen.getByRole('button', { name: '미리보기' }))
    await waitFor(() => expect(win.location.href).toContain('/clinic/preview?draft=tok123&page=about'))
    expect(requests.find((r) => r.url.endsWith('/items/preview'))?.body).toMatchObject({
      type_id: TEAM.id,
      item_id: '김원장',
      title: '고친 제목',
      data: { role: '대표원장' },
    })
    open.mockRestore()
  })

  it('SEO 메타를 함께 저장하고 검색 결과 모양을 보여 준다 (T-279)', async () => {
    const user = userEvent.setup()
    renderAt('/admin/contents/김원장')
    const panel = await screen.findByRole('region', { name: '검색 · 공유 (SEO)' })
    const snippet = within(panel).getByLabelText('검색 결과 미리보기')
    expect(within(snippet).getByText('김원장')).toBeInTheDocument()
    await user.type(within(panel).getByLabelText('검색 제목'), '강남 임플란트 김원장')
    await user.type(within(panel).getByLabelText('검색 설명'), '20년 경력')
    await user.click(within(panel).getByLabelText('검색엔진에 싣지 않기'))
    expect(within(snippet).getByText('강남 임플란트 김원장')).toBeInTheDocument()
    expect(within(snippet).getByText('검색엔진에 싣지 않아요.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: '저장' }))
    await waitFor(() =>
      expect((requests.find((r) => r.method === 'PATCH')?.body as Record<string, unknown>).seo).toEqual({
        title: '강남 임플란트 김원장',
        description: '20년 경력',
        image: null,
        noindex: true,
      })
    )
  })
})
