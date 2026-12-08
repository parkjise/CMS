import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { http, HttpResponse } from 'msw'
import { server } from './server'
import type { ContentFieldsImpact, ContentType, ContentTypeList } from '@/hooks/useContentTypes'
import { ContentTypeDetailPage } from '@/pages/ContentTypeDetailPage'
import { ContentTypesPage } from '@/pages/ContentTypesPage'
import { useAuthStore } from '@/stores/authStore'

// 콘텐츠 유형 화면 (T-255, 콘텐츠 관리 기획서 CM-03) — 실제 훅 · API 호출을 MSW 로 확인

const { toastSuccess, toastError } = vi.hoisted(() => ({
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}))
vi.mock('@cms/ui', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@cms/ui')>()
  return { ...actual, toast: { success: toastSuccess, error: toastError } }
})

const BASE = 'http://localhost:8000/api'

const contentType = (key: string, over: Partial<ContentType> = {}): ContentType => ({
  id: `id-${key}`,
  type_key: key,
  name: key,
  description: '',
  preset_key: null,
  display_order: 0,
  is_active: true,
  schema_version: 1,
  fields: [],
  item_count: 0,
  published_count: 0,
  updated_at: '2026-11-27T00:00:00Z',
  deleted_at: null,
  ...over,
})

const HISTORY = contentType('history', {
  name: '연혁',
  preset_key: 'history',
  item_count: 2,
  published_count: 1,
  fields: [
    {
      id: 'f-year',
      field_key: 'year',
      label: '연도',
      field_type: 'NUMBER',
      is_required: true,
      help_text: '',
      placeholder: '',
      default_value: null,
      field_options: { min: 1900, max: 2100 },
      display_order: 0,
    },
  ],
})

const PRESETS = [
  { key: 'faq', name: '자주 묻는 질문', description: '질문과 답', fields: [] },
  { key: 'history', name: '연혁', description: '연도별', fields: ['연도', '월'] },
]

let list: ContentTypeList
let requests: { method: string; url: string; body: unknown }[]
// 저장 전 영향 분석 (T-278) — 기본은 바뀐 점 없음, 요청은 따로 센다
let impactResult: ContentFieldsImpact
let impactCalls: number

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
  useAuthStore.setState({ user: { role: 'TENANT_ADMIN' } } as never)
  requests = []
  impactCalls = 0
  impactResult = { current_version: 1, next_version: 1, changes: [], sections: [], blocked: false }
  list = {
    enabled: true,
    types: [HISTORY],
    trash: [],
    limits: { plan: 'STANDARD', limit: 10, used: 1, can_create: true, reason: null },
    presets: PRESETS,
  }
  server.use(
    http.get(`${BASE}/v1/contents/types`, () => HttpResponse.json({ success: true, data: list })),
    http.get(`${BASE}/v1/contents/types/:id`, ({ params }) => {
      const found = list.types.find((t) => t.id === params.id)
      return found
        ? HttpResponse.json({ success: true, data: found })
        : HttpResponse.json({ success: false, error: { code: 'NOT_FOUND' } }, { status: 404 })
    }),
    http.post(`${BASE}/v1/contents/types`, async ({ request }) => {
      const body = (await record(request)) as { preset_key?: string; type_key?: string }
      if (body.type_key === 'taken')
        return HttpResponse.json(
          {
            success: false,
            error: { code: 'CONFLICT', message: '이미 다른 유형이 쓰는 키예요.', field: 'type_key' },
          },
          { status: 409 }
        )
      const created = contentType(body.type_key ?? body.preset_key ?? 'x', { name: '새 유형' })
      list = { ...list, types: [...list.types, created] }
      return HttpResponse.json({ success: true, data: created }, { status: 201 })
    }),
    http.put(`${BASE}/v1/contents/types/:id/fields`, async ({ request }) => {
      const body = (await record(request)) as { fields: { label: string }[] }
      if (body.fields.some((f) => f.label === '충돌'))
        return HttpResponse.json(
          {
            success: false,
            error: {
              code: 'CONFLICT',
              message: '이 칸에 값이 있는 콘텐츠가 있어 종류를 바꿀 수 없습니다.',
              field: 'fields.1.field_type',
            },
          },
          { status: 409 }
        )
      return HttpResponse.json({ success: true, data: HISTORY })
    }),
    http.patch(`${BASE}/v1/contents/types/:id`, async ({ request }) => {
      const body = await record(request)
      return HttpResponse.json({ success: true, data: { ...HISTORY, ...(body ?? {}) } })
    }),
    // 유형 복제 (T-277)
    http.post(`${BASE}/v1/contents/types/:id/duplicate`, async ({ request }) => {
      await record(request)
      return HttpResponse.json(
        { success: true, data: contentType('history-copy', { name: '연혁 (복사)' }) },
        { status: 201 }
      )
    }),
    http.post(`${BASE}/v1/contents/types/:id/fields/impact`, () => {
      impactCalls += 1
      return HttpResponse.json({ success: true, data: impactResult })
    }),
    http.get(`${BASE}/v1/contents/types/:id/schemas`, () =>
      HttpResponse.json({
        success: true,
        data: {
          current: 2,
          versions: [
            {
              version: 2,
              changes: [{ kind: 'label_changed', field_key: 'year', label: '연도', detail: '년' }],
              field_count: 1,
              author_email: 'owner@example.com',
              created_at: '2026-12-01T03:00:00Z',
            },
            { version: 1, changes: [], field_count: 1, author_email: null, created_at: '2026-11-27T00:00:00Z' },
          ],
        },
      })
    ),
    http.delete(`${BASE}/v1/contents/types/:id`, async ({ request }) => {
      await record(request)
      return HttpResponse.json({ success: true, data: null })
    })
  )
})

const renderAt = (url: string) => {
  const router = createMemoryRouter(
    [
      { path: '/admin/contents/types', element: <ContentTypesPage /> },
      { path: '/admin/contents/types/:typeId', element: <ContentTypeDetailPage /> },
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

describe('ContentTypesPage', () => {
  it('유형 목록 · 한도 · 칸 · 콘텐츠 수를 보여 준다', async () => {
    renderAt('/admin/contents/types')
    const rows = await screen.findByRole('list', { name: '콘텐츠 유형 목록' })
    expect(within(rows).getByText('연혁')).toBeInTheDocument()
    expect(within(rows).getByText(/history · 칸 1개 · 콘텐츠 2개 \(공개 1\)/)).toBeInTheDocument()
    expect(screen.getByText('유형 1 / 10')).toBeInTheDocument()
  })

  it('스위치가 꺼져 있으면 안내만 보이고 추가 버튼이 없다', async () => {
    list = { ...list, enabled: false }
    renderAt('/admin/contents/types')
    expect(await screen.findByText(/콘텐츠 관리가 아직 켜져 있지 않아요/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '유형 추가' })).not.toBeInTheDocument()
  })

  it('요금제 한도면 추가 버튼이 막히고 이유를 보여 준다', async () => {
    list = {
      ...list,
      limits: {
        plan: 'BASIC',
        limit: 0,
        used: 0,
        can_create: false,
        reason: '콘텐츠 관리는 STANDARD 요금제부터 쓸 수 있습니다.',
      },
    }
    renderAt('/admin/contents/types')
    expect(await screen.findByRole('button', { name: '유형 추가' })).toBeDisabled()
    expect(screen.getByText(/STANDARD 요금제부터/)).toBeInTheDocument()
  })

  it('시작용 유형으로 만들고, 이미 쓰는 키면 키를 직접 받는다', async () => {
    const user = userEvent.setup()
    const router = renderAt('/admin/contents/types')
    await user.click(await screen.findByRole('button', { name: '유형 추가' }))
    const dialog = await screen.findByRole('dialog')
    await user.click(within(dialog).getByRole('button', { name: '만들기' }))
    await waitFor(() => expect(requests[0]?.body).toEqual({ preset_key: 'faq' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/admin/contents/types/id-faq'))
    expect(toastSuccess).toHaveBeenCalled()
  })

  it('이미 쓰는 시작용 키를 고르면 키 칸이 나오고 서버 오류를 그 칸에 보인다', async () => {
    const user = userEvent.setup()
    renderAt('/admin/contents/types')
    await user.click(await screen.findByRole('button', { name: '유형 추가' }))
    const dialog = await screen.findByRole('dialog')
    await user.click(within(dialog).getByRole('radio', { name: /연혁/ }))
    expect(within(dialog).getByText(/'history' 키를 이미 쓰고 있어요/)).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: '만들기' }))
    expect(within(dialog).getByText(/영문 소문자 · 숫자 · 하이픈/)).toBeInTheDocument()
    await user.type(within(dialog).getByLabelText('유형 키'), 'taken')
    await user.click(within(dialog).getByRole('button', { name: '만들기' }))
    expect(await within(dialog).findByText('이미 다른 유형이 쓰는 키예요.')).toBeInTheDocument()
    expect(requests.at(-1)?.body).toEqual({ preset_key: 'history', type_key: 'taken' })
  })

  it('빈 유형은 이름과 키를 받는다', async () => {
    const user = userEvent.setup()
    renderAt('/admin/contents/types')
    await user.click(await screen.findByRole('button', { name: '유형 추가' }))
    const dialog = await screen.findByRole('dialog')
    await user.click(within(dialog).getByRole('radio', { name: /빈 유형/ }))
    await user.click(within(dialog).getByRole('button', { name: '만들기' }))
    expect(within(dialog).getByText('유형 이름을 입력해 주세요.')).toBeInTheDocument()
    expect(requests).toHaveLength(0)
    await user.type(within(dialog).getByLabelText('유형 이름'), '제품 소개')
    await user.type(within(dialog).getByLabelText('유형 키'), 'products')
    await user.click(within(dialog).getByRole('button', { name: '만들기' }))
    await waitFor(() =>
      expect(requests[0]?.body).toEqual({ name: '제품 소개', type_key: 'products' })
    )
  })

  it('콘텐츠가 남은 유형은 지우지 못하게 안내한다', async () => {
    const user = userEvent.setup()
    renderAt('/admin/contents/types')
    await user.click(await screen.findByRole('button', { name: '연혁 휴지통으로' }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText(/콘텐츠가 2개 남아 있어요/)).toBeInTheDocument()
    expect(within(dialog).queryByRole('button', { name: '휴지통으로' })).not.toBeInTheDocument()
  })

  it('보기 전용은 추가 · 지우기 버튼이 없다', async () => {
    useAuthStore.setState({ user: { role: 'TENANT_VIEWER' } } as never)
    renderAt('/admin/contents/types')
    await screen.findByRole('list', { name: '콘텐츠 유형 목록' })
    expect(screen.queryByRole('button', { name: '유형 추가' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '연혁 휴지통으로' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '연혁 복제' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '연혁 끄기' })).not.toBeInTheDocument()
  })

  it('복제 — 칸만 복사한 새 유형 (T-277)', async () => {
    const user = userEvent.setup()
    renderAt('/admin/contents/types')
    await user.click(await screen.findByRole('button', { name: '연혁 복제' }))
    await waitFor(() =>
      expect(toastSuccess).toHaveBeenCalledWith("'연혁 (복사)' 유형을 만들었어요. 칸만 복사했어요.")
    )
    expect(requests).toEqual([
      { method: 'POST', url: '/api/v1/contents/types/id-history/duplicate', body: {} },
    ])
  })

  it('한도에 닿으면 복제 버튼이 막힌다 (T-277)', async () => {
    list.limits = { ...list.limits, used: 10, can_create: false, reason: '한도' }
    renderAt('/admin/contents/types')
    expect(await screen.findByRole('button', { name: '연혁 복제' })).toBeDisabled()
  })

  it('끄기 · 켜기 — 꺼진 유형은 표시 (T-277)', async () => {
    const user = userEvent.setup()
    list.types = [{ ...HISTORY, is_active: false }]
    renderAt('/admin/contents/types')
    const rows = await screen.findByRole('list', { name: '콘텐츠 유형 목록' })
    expect(within(rows).getByText('꺼짐')).toBeInTheDocument()
    await user.click(within(rows).getByRole('button', { name: '연혁 켜기' }))
    await waitFor(() =>
      expect(toastSuccess).toHaveBeenCalledWith("'연혁' 유형을 켰어요. 홈페이지에 다시 보여요.")
    )
    expect(requests[0]).toEqual({
      method: 'PATCH',
      url: '/api/v1/contents/types/id-history',
      body: { is_active: true },
    })
  })
})

describe('ContentTypeDetailPage', () => {
  it('칸을 더하고 순서를 바꿔 목록 전체를 저장한다', async () => {
    const user = userEvent.setup()
    renderAt('/admin/contents/types/id-history')
    const save = await screen.findByRole('button', { name: '칸 저장' })
    expect(save).toBeDisabled()
    await user.click(screen.getByRole('button', { name: '칸 추가' }))
    const rows = screen.getByRole('list', { name: '추가 칸 목록' })
    const newRow = within(rows).getAllByRole('listitem')[1]
    await user.type(within(newRow).getByLabelText('칸 이름'), '색상')
    await user.selectOptions(within(newRow).getByLabelText('종류'), 'SELECT')
    // 선택지 없이 저장하면 화면이 먼저 막는다
    await user.click(save)
    expect(within(newRow).getByRole('alert')).toHaveTextContent('선택지를 하나 이상')
    expect(requests).toHaveLength(0)
    await user.click(within(newRow).getByRole('button', { name: '선택지 추가' }))
    await user.type(within(newRow).getByLabelText('선택지 1'), '빨강')
    await user.click(within(newRow).getByRole('button', { name: '색상 위로' }))
    await user.click(save)
    await waitFor(() => expect(requests).toHaveLength(1))
    expect(requests[0]).toEqual({
      method: 'PUT',
      url: '/api/v1/contents/types/id-history/fields',
      body: {
        fields: [
          {
            label: '색상',
            field_type: 'SELECT',
            is_required: false,
            help_text: '',
            placeholder: '',
            options: [{ value: 'opt_1', label: '빨강' }],
          },
          {
            id: 'f-year',
            label: '연도',
            field_type: 'NUMBER',
            is_required: true,
            help_text: '',
            placeholder: '',
            min: 1900,
            max: 2100,
          },
        ],
      },
    })
    expect(toastSuccess).toHaveBeenCalledWith('칸을 저장했어요.')
  })

  it('서버가 알려 준 줄에 오류를 보여 준다', async () => {
    const user = userEvent.setup()
    renderAt('/admin/contents/types/id-history')
    await user.click(await screen.findByRole('button', { name: '칸 추가' }))
    const rows = screen.getByRole('list', { name: '추가 칸 목록' })
    const newRow = within(rows).getAllByRole('listitem')[1]
    await user.type(within(newRow).getByLabelText('칸 이름'), '충돌')
    await user.click(screen.getByRole('button', { name: '칸 저장' }))
    expect(await within(newRow).findByRole('alert')).toHaveTextContent('종류를 바꿀 수 없습니다')
  })

  it('칸 종류에 서식 글이 있다 — 선택지 · 범위 없이 저장 (T-277)', async () => {
    const user = userEvent.setup()
    renderAt('/admin/contents/types/id-history')
    await user.click(await screen.findByRole('button', { name: '칸 추가' }))
    const rows = screen.getByRole('list', { name: '추가 칸 목록' })
    const newRow = within(rows).getAllByRole('listitem')[1]
    await user.type(within(newRow).getByLabelText('칸 이름'), '소개')
    const kind = within(newRow).getByLabelText('종류')
    expect(within(kind).getByRole('option', { name: '서식 글' })).toBeInTheDocument()
    expect(within(kind).getByRole('option', { name: '동영상' })).toBeInTheDocument()
    expect(within(kind).getByRole('option', { name: '파일' })).toBeInTheDocument()
    expect(within(kind).queryByRole('option', { name: '별점 (1~5)' })).toBeNull()
    await user.selectOptions(kind, 'RICH_TEXT')
    await user.click(screen.getByRole('button', { name: '칸 저장' }))
    await waitFor(() => expect(requests).toHaveLength(1))
    const sent = (requests[0].body as { fields: Record<string, unknown>[] }).fields[1]
    expect(sent).toEqual({
      label: '소개',
      field_type: 'RICH_TEXT',
      is_required: false,
      help_text: '',
      placeholder: '',
    })
  })

  it('있던 칸 키는 바꿀 수 없게 보여 준다', async () => {
    renderAt('/admin/contents/types/id-history')
    expect(await screen.findByText('year')).toBeInTheDocument()
    expect(screen.getByText(/바꿀 수 없음/)).toBeInTheDocument()
  })

  it('기본 정보는 바뀐 값만 보낸다', async () => {
    const user = userEvent.setup()
    renderAt('/admin/contents/types/id-history')
    const name = await screen.findByLabelText('유형 이름')
    await user.clear(name)
    await user.type(name, '걸어온 길')
    await user.click(screen.getByRole('button', { name: '기본 정보 저장' }))
    await waitFor(() =>
      expect(requests[0]).toEqual({
        method: 'PATCH',
        url: '/api/v1/contents/types/id-history',
        body: { name: '걸어온 길' },
      })
    )
  })
})

describe('ContentTypeDetailPage — 참조 · 반복 그룹 · 스키마 버전 (T-278)', () => {
  const addRow = async (user: ReturnType<typeof userEvent.setup>, label: string, kind: string) => {
    await user.click(await screen.findByRole('button', { name: '칸 추가' }))
    const rows = screen.getByRole('list', { name: '추가 칸 목록' })
    const row = within(rows).getAllByRole('listitem').at(-1) as HTMLElement
    await user.type(within(row).getByLabelText('칸 이름'), label)
    await user.selectOptions(within(row).getByLabelText('종류'), kind)
    return row
  }
  const sentField = (index: number) => (requests[0].body as { fields: Record<string, unknown>[] }).fields[index]

  it('콘텐츠 참조 칸 — 참조할 유형 · 여러 개를 보낸다', async () => {
    const user = userEvent.setup()
    renderAt('/admin/contents/types/id-history')
    const row = await addRow(user, '담당', 'REFERENCE')
    await user.click(screen.getByRole('button', { name: '칸 저장' }))
    expect(within(row).getByRole('alert')).toHaveTextContent('참조할 콘텐츠 유형을 골라')
    expect(impactCalls).toBe(0)
    await user.selectOptions(within(row).getByLabelText('참조할 유형'), 'id-history')
    await user.click(within(row).getByLabelText('여러 개 고르기'))
    await user.click(screen.getByRole('button', { name: '칸 저장' }))
    await waitFor(() => expect(requests).toHaveLength(1))
    expect(impactCalls).toBe(1)
    expect(sentField(1)).toEqual({
      label: '담당',
      field_type: 'REFERENCE',
      is_required: false,
      help_text: '',
      placeholder: '',
      target_type_id: 'id-history',
      multiple: true,
    })
  })

  it('반복 그룹 칸 — 한 줄의 칸을 더해 보낸다', async () => {
    const user = userEvent.setup()
    renderAt('/admin/contents/types/id-history')
    const row = await addRow(user, '단계', 'GROUP')
    await user.click(screen.getByRole('button', { name: '칸 저장' }))
    expect(within(row).getByRole('alert')).toHaveTextContent('칸을 하나 이상')
    await user.click(within(row).getByRole('button', { name: '그룹 칸 추가' }))
    await user.type(within(row).getByLabelText('그룹 칸 1 이름'), '이름')
    await user.click(within(row).getByRole('button', { name: '그룹 칸 추가' }))
    await user.type(within(row).getByLabelText('그룹 칸 2 이름'), '난이도')
    await user.selectOptions(within(row).getByLabelText('그룹 칸 2 종류'), 'SELECT')
    await user.click(screen.getByRole('button', { name: '칸 저장' }))
    expect(within(row).getByRole('alert')).toHaveTextContent('선택지를 하나 이상')
    await user.click(within(row).getByRole('button', { name: '선택지 추가' }))
    await user.type(within(row).getByLabelText('선택지 1'), '쉬움')
    await user.click(within(row).getByRole('button', { name: '그룹 칸 2 위로' }))
    await user.click(screen.getByRole('button', { name: '칸 저장' }))
    await waitFor(() => expect(requests).toHaveLength(1))
    expect(sentField(1)).toMatchObject({
      label: '단계',
      field_type: 'GROUP',
      sub_fields: [
        { key: 'item_2', label: '난이도', field_type: 'SELECT', is_required: false, options: [{ value: 'opt_1', label: '쉬움' }] },
        { key: 'item_1', label: '이름', field_type: 'TEXT', is_required: false },
      ],
    })
  })

  it('저장 전 영향 — 걸리는 콘텐츠 · 위젯 · 섹션이 있으면 먼저 보여 준다', async () => {
    const user = userEvent.setup()
    impactResult = {
      current_version: 1,
      next_version: 2,
      changes: [
        {
          kind: 'removed',
          field_key: 'year',
          label: '연도',
          detail: 'NUMBER',
          items: 2,
          published_items: 1,
          widgets: 1,
          blocking: false,
          message: '',
        },
      ],
      sections: [{ section_id: 's1', label: '연혁', page_key: 'about', page_title: '회사 소개', is_active: true }],
      blocked: false,
    }
    renderAt('/admin/contents/types/id-history')
    await user.click(await screen.findByRole('button', { name: '연도 빼기' }))
    await user.click(screen.getByRole('button', { name: '칸 저장' }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText("'연도' 칸 빼기")).toBeInTheDocument()
    expect(within(dialog).getByText(/값이 있는 콘텐츠 2개\(공개 1개\)/)).toHaveTextContent('이 칸을 쓰는 위젯 1개')
    expect(within(dialog).getByText(/버전 2/)).toBeInTheDocument()
    expect(within(dialog).getByRole('link', { name: /회사 소개/ })).toBeInTheDocument()
    expect(requests).toHaveLength(0)
    await user.click(within(dialog).getByRole('button', { name: '그래도 저장' }))
    await waitFor(() => expect(requests).toHaveLength(1))
    expect((requests[0].body as { fields: unknown[] }).fields).toEqual([])
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it('막히는 변경이면 이유만 보여 주고 저장하지 않는다', async () => {
    const user = userEvent.setup()
    impactResult = {
      current_version: 1,
      next_version: 2,
      changes: [
        {
          kind: 'type_changed',
          field_key: 'year',
          label: '연도',
          detail: 'NUMBER',
          items: 2,
          published_items: 1,
          widgets: 0,
          blocking: true,
          message: '이 칸에 값이 있는 콘텐츠가 있어 종류를 바꿀 수 없습니다.',
        },
      ],
      sections: [],
      blocked: true,
    }
    renderAt('/admin/contents/types/id-history')
    const rows = await screen.findByRole('list', { name: '추가 칸 목록' })
    await user.selectOptions(within(rows).getByLabelText('종류'), 'TEXT')
    await user.click(screen.getByRole('button', { name: '칸 저장' }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByRole('alert')).toHaveTextContent('종류를 바꿀 수 없습니다')
    expect(within(dialog).getByText(/종류 바꿈 \(이전: 숫자\)/)).toBeInTheDocument()
    expect(within(dialog).queryByRole('button', { name: '그래도 저장' })).toBeNull()
    await user.click(within(dialog).getByRole('button', { name: '확인' }))
    expect(requests).toHaveLength(0)
  })

  it('칸 구성 버전과 변경 이력을 보여 준다', async () => {
    const user = userEvent.setup()
    renderAt('/admin/contents/types/id-history')
    expect(await screen.findByText('칸 구성 버전 1')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: '변경 이력' }))
    const dialog = await screen.findByRole('dialog')
    const versions = await within(dialog).findByRole('list', { name: '칸 구성 버전' })
    expect(within(versions).getByText("'연도' 이름 바꿈 (이전: '년')")).toBeInTheDocument()
    expect(within(versions).getByText(/owner@example.com/)).toBeInTheDocument()
    expect(within(versions).getByText('처음 버전')).toBeInTheDocument()
  })
})
