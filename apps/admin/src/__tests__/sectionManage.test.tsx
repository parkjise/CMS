import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes } from 'react-router'
import { http, HttpResponse } from 'msw'
import { server } from './server'
import { PageSections } from '@/components/content/PageSections'
import { ContentRedirect } from '@/components/pages/ContentRedirect'
import type { Section, SectionLimits } from '@/hooks/useSections'

// AD-02 섹션 추가 · 삭제 + 요금제 한도 (T-037-A) — 실제 훅 · API 호출을 MSW 로 확인

const { toastSuccess, toastError } = vi.hoisted(() => ({
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}))
vi.mock('@cms/ui', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@cms/ui')>()
  return { ...actual, toast: { success: toastSuccess, error: toastError } }
})

const BASE = 'http://localhost:8000/api'

const section = (id: string, label: string, order: number): Section => ({
  id,
  tenant_id: 't-1',
  section_type: 'INTRO',
  label,
  display_order: order,
  is_active: true,
  page_key: 'home',
  settings: [],
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
})

const TYPES = [
  { section_type: 'HERO_BANNER', label: '메인 배너' },
  { section_type: 'GALLERY', label: '갤러리' },
]

const limits = (over: Partial<SectionLimits> = {}): SectionLimits => ({
  plan_type: 'STANDARD',
  count: 2,
  limit: 10,
  can_add: true,
  can_delete: true,
  reason: null,
  addable_types: TYPES,
  ...over,
})

let sections: Section[]
let currentLimits: SectionLimits
let created: unknown
let deletedId: string | null

beforeEach(() => {
  toastSuccess.mockReset()
  toastError.mockReset()
  sections = [section('s-1', '소개', 0), section('s-2', '두 번째 소개', 1)]
  currentLimits = limits()
  created = null
  deletedId = null
  server.use(
    http.get(`${BASE}/v1/sections`, () => HttpResponse.json({ success: true, data: sections })),
    http.get(`${BASE}/v1/sections/limits`, () =>
      HttpResponse.json({ success: true, data: currentLimits })
    ),
    http.post(`${BASE}/v1/sections`, async ({ request }) => {
      created = await request.json()
      const body = created as { section_type: string; label?: string }
      const added = {
        ...section('s-new', body.label ?? '갤러리', 2),
        section_type: body.section_type,
      }
      sections = [...sections, added]
      currentLimits = limits({ count: 3 })
      return HttpResponse.json({ success: true, data: added }, { status: 201 })
    }),
    http.delete(`${BASE}/v1/sections/:id`, ({ params }) => {
      deletedId = params.id as string
      sections = sections.filter((s) => s.id !== params.id)
      return HttpResponse.json({ success: true, data: null })
    })
  )
})

const renderPage = (pageKey = 'home') =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <MemoryRouter initialEntries={[`/admin/pages/${pageKey}`]}>
        <PageSections pageKey={pageKey} />
      </MemoryRouter>
    </QueryClientProvider>
  )

describe('섹션 추가', () => {
  it('사용량을 보여 주고, 종류 · 이름을 골라 추가하면 목록에 나타난다', async () => {
    const user = userEvent.setup()
    renderPage()
    expect(await screen.findByText('섹션 2 / 10개')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: '섹션 추가' }))
    const dialog = await screen.findByRole('dialog')
    await user.click(within(dialog).getByLabelText('갤러리'))
    await user.type(within(dialog).getByLabelText('섹션 이름 (선택)'), '시설 사진')
    expect(within(dialog).getByText(/8개 더 추가할 수 있어요/)).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: '추가' }))

    await waitFor(() =>
      expect(created).toEqual({ section_type: 'GALLERY', label: '시설 사진', page_key: 'home' })
    )
    expect(await screen.findByText('시설 사진')).toBeInTheDocument()
    expect(await screen.findByText('섹션 3 / 10개')).toBeInTheDocument()
    expect(toastSuccess).toHaveBeenCalled()
  })

  it('섹션 라이브러리 — 종류마다 도식 그림 · 이름 · 한 줄 설명 타일 (T-294, PM-04)', async () => {
    currentLimits = limits({
      addable_types: [
        ...TYPES,
        { section_type: 'CONTENT_BLOCK', label: '좌우 이야기 (반대)', variant: 'split-story-reverse' },
        { section_type: 'UNKNOWN_KIND', label: '새 종류' },
      ],
    })
    const user = userEvent.setup()
    renderPage()
    await user.click(await screen.findByRole('button', { name: '섹션 추가' }))
    const library = within(await screen.findByRole('dialog')).getByTestId('section-library')
    const radios = within(library).getAllByRole('radio')
    expect(radios.map((r) => r.getAttribute('aria-label'))).toEqual([
      '메인 배너',
      '갤러리',
      '좌우 이야기 (반대)',
      '새 종류',
    ])
    // 설명은 라디오 설명으로 읽힌다
    expect(within(library).getByRole('radio', { name: '갤러리' })).toHaveAccessibleDescription(
      '사진 여러 장'
    )
    // 배치(variant)가 있으면 배치 모양, 모르는 종류는 글 모양
    const shapes = [...library.querySelectorAll('[data-shape]')].map((el) =>
      el.getAttribute('data-shape')
    )
    expect(shapes).toEqual(['hero', 'gallery', 'split-reverse', 'text'])
    expect(radios[0]).toBeChecked()
    await user.click(within(library).getByText('좌우 이야기 (반대)'))
    expect(radios[2]).toBeChecked()
  })

  it('요금제 고정이면 추가 버튼이 잠기고 이유 · 삭제 버튼 없음', async () => {
    currentLimits = limits({
      plan_type: 'BASIC',
      limit: 5,
      can_add: false,
      can_delete: false,
      reason: '현재 요금제에서는 섹션 구성이 고정되어 있습니다. STANDARD 이상에서 …',
      addable_types: [],
    })
    renderPage()
    expect(await screen.findByRole('note')).toHaveTextContent('STANDARD 이상')
    expect(screen.getByRole('button', { name: '섹션 추가' })).toBeDisabled()
    expect(screen.queryByRole('button', { name: /삭제$/ })).toBeNull()
  })

  it('PREMIUM 무제한은 개수만 표시', async () => {
    currentLimits = limits({ plan_type: 'PREMIUM', limit: null })
    renderPage()
    expect(await screen.findByText('섹션 2개 사용 중')).toBeInTheDocument()
  })

  it('서버가 한도 초과(422)로 거절하면 그 안내를 보여 준다', async () => {
    server.use(
      http.post(`${BASE}/v1/sections`, () =>
        HttpResponse.json(
          {
            success: false,
            error: {
              code: 'PLAN_LIMIT_EXCEEDED',
              message: '현재 요금제는 섹션을 10개까지 쓸 수 있습니다.',
            },
          },
          { status: 422 }
        )
      )
    )
    const user = userEvent.setup()
    renderPage()
    await user.click(await screen.findByRole('button', { name: '섹션 추가' }))
    await user.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: '추가' })
    )
    await waitFor(() =>
      expect(toastError).toHaveBeenCalledWith('현재 요금제는 섹션을 10개까지 쓸 수 있습니다.')
    )
  })
})

describe('섹션 삭제', () => {
  it('확인 창을 거쳐 삭제하면 목록에서 사라진다', async () => {
    const user = userEvent.setup()
    renderPage()
    await user.click(await screen.findByRole('button', { name: '두 번째 소개 삭제' }))
    const dialog = await screen.findByRole('dialog')
    expect(dialog).toHaveTextContent('노출 토글')
    await user.click(within(dialog).getByRole('button', { name: '삭제' }))

    await waitFor(() => expect(deletedId).toBe('s-2'))
    await waitFor(() => expect(screen.queryByText('두 번째 소개')).toBeNull())
    expect(toastSuccess).toHaveBeenCalled()
  })

  it('취소하면 삭제하지 않는다', async () => {
    const user = userEvent.setup()
    renderPage()
    await user.click(await screen.findByRole('button', { name: '소개 삭제' }))
    await user.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: '취소' })
    )
    expect(deletedId).toBeNull()
    expect(screen.getByRole('button', { name: '소개 삭제' })).toBeInTheDocument()
  })

  it('코드형 기본 페이지는 더한 연결 섹션만 지울 수 있다 (T-262)', async () => {
    sections = [
      section('s-1', '소개', 0),
      { ...section('s-2', '최신 글', 1), section_type: 'BOARD_LATEST' },
    ]
    currentLimits = limits({
      addable_types: [{ section_type: 'BOARD_LATEST', label: '게시판 연결', variant: null }],
      deletable_types: ['BOARD_LATEST', 'CONTENT_LIST'],
    })
    renderPage()
    expect(await screen.findByRole('button', { name: '최신 글 삭제' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '소개 삭제' })).toBeNull()
  })
})

describe('공통 설정은 사이트 관리로 (T-125-F → T-221)', () => {
  it('?tab=settings 로 들어오면 사이트 기본정보로 넘긴다 — 예전 홈페이지 편집 모드 안내 링크', () => {
    render(
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <MemoryRouter initialEntries={['/admin/content?tab=settings']}>
          <Routes>
            <Route path="/admin/content" element={<ContentRedirect />} />
            <Route path="/admin/site/info" element={<p>사이트 기본정보 화면</p>} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    )
    expect(screen.getByText('사이트 기본정보 화면')).toBeInTheDocument()
  })

  it('콘텐츠 편집에는 섹션 목록만 — 공통 설정 탭이 없다', () => {
    renderPage()
    expect(screen.queryByRole('button', { name: '공통 설정' })).not.toBeInTheDocument()
  })
})

describe('직접 만든 페이지에 섹션 추가 (T-241)', () => {
  it('그 페이지 한도로 묻고, 코드형 배치(variant)를 골라 그 페이지에 넣는다', async () => {
    const user = userEvent.setup()
    let askedPage: string | null = null
    sections = []
    currentLimits = limits({
      count: 0,
      addable_types: [
        { section_type: 'SUB_HERO', label: '상단 비주얼', variant: null },
        { section_type: 'CONTENT_BLOCK', label: '사진 + 글', variant: 'media-row' },
        { section_type: 'CONTENT_BLOCK', label: '좌우 이야기', variant: 'split-story' },
      ],
    })
    server.use(
      http.get(`${BASE}/v1/sections/limits`, ({ request }) => {
        askedPage = new URL(request.url).searchParams.get('page_key')
        return HttpResponse.json({ success: true, data: currentLimits })
      })
    )
    renderPage('event')
    expect(await screen.findByText(/아직 섹션이 없어요/)).toBeInTheDocument()
    await waitFor(() => expect(askedPage).toBe('event'))
    await user.click(await screen.findByRole('button', { name: '섹션 추가' }))
    const dialog = await screen.findByRole('dialog')
    await user.click(within(dialog).getByLabelText('좌우 이야기'))
    await user.click(within(dialog).getByRole('button', { name: '추가' }))
    await waitFor(() =>
      expect(created).toEqual({
        section_type: 'CONTENT_BLOCK',
        variant: 'split-story',
        page_key: 'event',
      })
    )
  })

  it('스위치가 꺼져 한도가 404 면 추가 막대 없이 목록만', async () => {
    server.use(
      http.get(`${BASE}/v1/sections/limits`, () =>
        HttpResponse.json(
          { success: false, error: { code: 'NOT_FOUND', message: '없음' } },
          { status: 404 }
        )
      )
    )
    renderPage('event')
    expect(await screen.findByText(/아직 섹션이 없어요/)).toBeInTheDocument()
    await new Promise((r) => setTimeout(r, 50))
    expect(screen.queryByRole('button', { name: '섹션 추가' })).not.toBeInTheDocument()
  })
})

describe('기본 구성으로 되돌리기 (T-308, 기획서 11.12)', () => {
  it('코드형 기본 페이지에만 버튼 — 확인하면 서버에 되돌리기를 요청한다', async () => {
    let resetBody: unknown = null
    server.use(
      http.post(`${BASE}/v1/sections/reset`, async ({ request }) => {
        resetBody = await request.json()
        return HttpResponse.json({ success: true, data: [] })
      })
    )
    currentLimits = limits({ can_reset: true })
    const user = userEvent.setup()
    renderPage('about')
    await user.click(await screen.findByRole('button', { name: '기본 구성으로 되돌리기' }))
    const dialog = await screen.findByRole('dialog', { name: '기본 구성으로 되돌릴까요?' })
    expect(within(dialog).getByText(/게시판 연결 · 콘텐츠 연결 섹션은 그대로/)).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: '기본 구성으로 되돌리기' }))
    await waitFor(() => expect(resetBody).toEqual({ page_key: 'about' }))
    expect(toastSuccess).toHaveBeenCalledWith('기본 구성으로 되돌렸어요. 발행하면 홈페이지에 보여요.')
  })

  it('테마형 · 직접 만든 페이지(can_reset 없음)는 버튼이 없다', async () => {
    renderPage()
    expect(await screen.findByText('섹션 2 / 10개')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '기본 구성으로 되돌리기' })).not.toBeInTheDocument()
  })

  it('되돌리기 실패면 서버 안내를 보여 준다', async () => {
    server.use(
      http.post(`${BASE}/v1/sections/reset`, () =>
        HttpResponse.json(
          { success: false, error: { code: 'PLAN_LIMIT_EXCEEDED', message: '요금제 고정이에요.' } },
          { status: 422 }
        )
      )
    )
    currentLimits = limits({ can_reset: true })
    const user = userEvent.setup()
    renderPage('about')
    await user.click(await screen.findByRole('button', { name: '기본 구성으로 되돌리기' }))
    const dialog = await screen.findByRole('dialog')
    await user.click(within(dialog).getByRole('button', { name: '기본 구성으로 되돌리기' }))
    await waitFor(() => expect(toastError).toHaveBeenCalled())
  })
})
