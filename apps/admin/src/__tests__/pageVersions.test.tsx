import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { http, HttpResponse } from 'msw'
import { server } from './server'
import type { Page } from '@/hooks/usePages'
import type { DiffSection, PageDiff, PageVersions, RollbackResult } from '@/hooks/usePageVersions'
import {
  defaultPair,
  diffValueText,
  issueLink,
  sectionNotes,
  versionSourceLabel,
  versionsPagePath,
} from '@/lib/pageVersions'
import { PageVersionsPage } from '@/pages/PageVersionsPage'
import { useAuthStore } from '@/stores/authStore'

// 버전 비교 · 롤백 · 발행 전 검사 (T-276, 페이지 기획서 PM-06 ②)

const { toastSuccess, toastError } = vi.hoisted(() => ({
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}))
vi.mock('@cms/ui', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@cms/ui')>()
  return { ...actual, toast: { success: toastSuccess, error: toastError } }
})

const BASE = 'http://localhost:8000/api'

const PAGE: Page = {
  id: 'p-about',
  page_key: 'about',
  title: '회사 소개',
  origin: 'CUSTOM',
  parent_key: null,
  show_in_menu: true,
  is_public: true,
  display_order: 1,
  seo_title: null,
  seo_description: null,
  og_image_url: null,
  canonical_url: null,
  noindex: false,
  section_count: 2,
  updated_at: '2026-12-01T00:00:00Z',
  deleted_at: null,
  slug: 'about',
  depth: 0,
  updated_by_email: null,
  publish_status: 'changed',
}

const VERSIONS: PageVersions = {
  published_version: 2,
  draft_version: null,
  versions: [
    { version: 2, source: 'publish', memo: null, author_email: 'a@b.c', section_count: 2, created_at: '2026-12-01T01:00:00Z' },
    { version: 1, source: 'auto', memo: '자동 발행', author_email: null, section_count: 1, created_at: '2026-11-30T01:00:00Z' },
  ],
}

const diffSection = (over: Partial<DiffSection> = {}): DiffSection => ({
  id: 'hero',
  label: '메인 배너',
  section_type: 'HERO_BANNER',
  change: 'changed',
  fields: [],
  style_changed: false,
  visibility: null,
  moved: false,
  parent_changed: false,
  renamed: null,
  ...over,
})

let requests: { url: string; body?: unknown }[]
let versions: PageVersions
let rollbackResult: RollbackResult
let scheduled: Record<string, unknown>[]
let scheduleQuery: string

beforeEach(() => {
  toastSuccess.mockReset()
  toastError.mockReset()
  useAuthStore.setState({ user: { role: 'TENANT_ADMIN' }, tenantSlug: 'hana' } as never)
  requests = []
  versions = structuredClone(VERSIONS)
  rollbackResult = { published_version: 3, backup_version: null, errors: [] }
  scheduled = []
  scheduleQuery = ''
  server.use(
    http.get(`${BASE}/v1/pages`, () =>
      HttpResponse.json({
        success: true,
        data: {
          enabled: true,
          pages: [PAGE],
          trash: [],
          limits: { plan: 'STANDARD', limit: 10, used: 1, can_create: true, reason: null },
        },
      }),
    ),
    http.get(`${BASE}/v1/pages/:id/versions`, () => HttpResponse.json({ success: true, data: versions })),
    http.get(`${BASE}/v1/pages/:id/versions/:base/diff/:target`, ({ params }) => {
      requests.push({ url: `diff/${params.base}/${params.target}` })
      const data: PageDiff = {
        base: String(params.base),
        target: String(params.target),
        summary: { added: 1, removed: 0, changed: 1, unchanged: 3 },
        sections: [
          diffSection({
            fields: [{ field_key: 'main_title', before: '옛 제목', after: '<p>새 제목</p>' }],
            visibility: 'hidden',
          }),
          diffSection({ id: 'faq', label: '자주 묻는 질문', section_type: 'FAQ', change: 'added' }),
        ],
      }
      return HttpResponse.json({ success: true, data })
    }),
    http.post(`${BASE}/v1/pages/:id/rollback`, async ({ request }) => {
      requests.push({ url: 'rollback', body: await request.json() })
      return HttpResponse.json({ success: true, data: rollbackResult })
    }),
    http.get(`${BASE}/v1/pages/:id/publications`, () => HttpResponse.json({ success: true, data: [] })),
    http.get(`${BASE}/v1/schedules`, ({ request }) => {
      scheduleQuery = new URL(request.url).search
      return HttpResponse.json({
        success: true,
        data: { items: scheduled, counts: {}, timezones: {} },
      })
    }),
  )
})

afterEach(() => cleanup())

const renderPage = (path = '/admin/pages/about/versions') => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const router = createMemoryRouter(
    [
      { path: '/admin/pages/:pageKey/versions', element: <PageVersionsPage /> },
      { path: '/admin/pages/:pageKey', element: <p>페이지 화면</p> },
    ],
    { initialEntries: [path] },
  )
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
}

describe('버전 화면 도우미', () => {
  it('비교 칸 값 — 서식은 글자만, 목록은 개수, 빈 값 · 긴 값', () => {
    expect(diffValueText('<p>안녕 <b>하세요</b></p>')).toBe('안녕 하세요')
    expect(diffValueText('[{"a":1},{"a":2}]')).toBe('2개 항목')
    expect(diffValueText('[잘못된')).toBe('[잘못된')
    expect(diffValueText(null)).toBe('(비어 있음)')
    expect(diffValueText('<p> </p>')).toBe('(비어 있음)')
    expect(diffValueText('가'.repeat(200))).toHaveLength(141)
  })

  it('섹션 메모 · 출처 이름 · 링크', () => {
    expect(
      sectionNotes(
        diffSection({ moved: true, style_changed: true, visibility: 'shown', renamed: { before: '가', after: '나' } }),
      ),
    ).toEqual(['이름: 가 → 나', '보이게 바뀜', '순서 바뀜', '디자인(여백 · 배경 등) 바뀜'])
    expect(versionSourceLabel('backup')).toBe('초안 보관')
    expect(versionSourceLabel('migration')).toBe('처음 버전')
    expect(versionSourceLabel('weird')).toBe('weird')
    expect(versionsPagePath('about/team')).toBe('/admin/pages/about%2Fteam/versions')
    const issue = {
      level: 'error' as const,
      code: 'X',
      message: 'm',
      page_key: 'about',
      section_id: null,
      section_label: null,
      field_key: null,
    }
    expect(issueLink(issue)).toBe('/admin/pages/about')
    expect(issueLink({ ...issue, section_id: 's1' })).toBe('/admin/pages/about/sections/s1')
  })

  it('처음 비교 쌍 — 초안이 바뀌었으면 공개본 ↔ 초안, 아니면 앞 버전 ↔ 마지막', () => {
    expect(defaultPair(VERSIONS)).toEqual(['2', 'draft'])
    expect(defaultPair({ ...VERSIONS, draft_version: 2 })).toEqual(['1', '2'])
    expect(defaultPair({ ...VERSIONS, published_version: null })).toEqual(['2', 'draft'])
    expect(defaultPair({ published_version: 1, draft_version: 1, versions: [VERSIONS.versions[1]] })).toBeNull()
    expect(defaultPair({ published_version: null, draft_version: null, versions: [] })).toBeNull()
  })
})

describe('버전 요약 카드 (T-295, PM-06 와이어프레임)', () => {
  const cards = () => screen.findByLabelText('버전 요약')

  it('현재 상태 · 공개 버전 · 편집 초안 · 예약 — 초안에 변경이 있을 때', async () => {
    scheduled = [
      { id: 's2', run_at: '2026-12-20T01:00:00Z', run_at_local: '2026-12-20 10:00', timezone_label: '한국 (KST)' },
      { id: 's1', run_at: '2026-12-10T01:00:00Z', run_at_local: '2026-12-10 10:00', timezone_label: '한국 (KST)' },
    ]
    renderPage()
    const summary = await cards()
    await waitFor(() => expect(summary).toHaveTextContent('2건'))
    expect(summary).toHaveTextContent('현재 상태발행 뒤 바뀜공개 페이지')
    expect(summary).toHaveTextContent('공개 버전v2홈페이지에 보이는 버전')
    expect(summary).toHaveTextContent('편집 초안변경 있음발행하면 새 버전이 돼요')
    // 가장 가까운 예약
    expect(summary).toHaveTextContent('다음 2026-12-10 10:00 (한국 (KST))')
    expect(scheduleQuery).toBe('?state=scheduled&target_kind=page&target_key=about')
  })

  it('초안이 공개본과 같고 공개 버전 · 예약이 없을 때', async () => {
    versions = { ...structuredClone(VERSIONS), published_version: null, draft_version: 2 }
    renderPage()
    const summary = await cards()
    await waitFor(() => expect(summary).toHaveTextContent('0건'))
    expect(summary).toHaveTextContent('공개 버전없음홈페이지에 공개된 버전이 없어요')
    expect(summary).toHaveTextContent('편집 초안v2버전 2과 같아요')
    expect(summary).toHaveTextContent('예약된 발행이 없어요')
  })
})

describe('버전 비교 화면 (T-276)', () => {
  it('버전 목록 — 공개 중 · 출처 · 지금 초안 상태', async () => {
    renderPage()
    const list = await screen.findByRole('region', { name: '버전 목록' })
    expect(within(list).getByText('발행 안 한 변경이 있어요')).toBeInTheDocument()
    expect(within(list).getByText('버전 2')).toBeInTheDocument()
    expect(within(list).getByText('공개 중')).toBeInTheDocument()
    expect(within(list).getByText('자동 발행', { selector: 'span' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: '회사 소개 버전' })).toBeInTheDocument()
    // 버전 화면 안에서는 [버전] 링크를 다시 두지 않는다
    expect(screen.queryByRole('link', { name: '버전' })).toBeNull()
  })

  it('처음엔 공개본 ↔ 초안 비교 — 칸 전/후 · 숨김 · 추가', async () => {
    renderPage()
    const compare = await screen.findByRole('region', { name: '버전 비교' })
    expect(await within(compare).findByText(/버전 2 → 지금 초안: 추가 1 · 삭제 0 · 변경 1 · 그대로 3/)).toBeInTheDocument()
    expect(within(compare).getByText('옛 제목')).toBeInTheDocument()
    expect(within(compare).getByText('새 제목')).toBeInTheDocument()
    expect(within(compare).getByText('숨김으로 바뀜')).toBeInTheDocument()
    expect(within(compare).getByText('추가')).toBeInTheDocument()
    expect(requests.map((r) => r.url)).toContain('diff/2/draft')
  })

  it('기준 · 비교를 고르면 그 두 버전을 비교, 같은 버전이면 안내', async () => {
    const user = userEvent.setup()
    renderPage()
    await screen.findByText(/버전 2 → 지금 초안/)
    await user.selectOptions(screen.getByLabelText('기준 버전'), '1')
    await user.selectOptions(screen.getByLabelText('비교 버전'), '2')
    await waitFor(() => expect(requests.map((r) => r.url)).toContain('diff/1/2'))
    await user.selectOptions(screen.getByLabelText('비교 버전'), '1')
    expect(screen.getByText('같은 버전이에요. 다른 버전을 골라 주세요.')).toBeInTheDocument()
  })

  it('[초안과 비교] 는 그 버전 ↔ 지금 초안', async () => {
    const user = userEvent.setup()
    renderPage()
    await screen.findByText(/버전 2 → 지금 초안/)
    const list = screen.getByRole('region', { name: '버전 목록' })
    await user.click(within(list).getAllByRole('button', { name: '초안과 비교' })[1])
    await waitFor(() => expect(requests.map((r) => r.url)).toContain('diff/1/draft'))
  })

  it('되돌리기 — 기본은 바로 발행, 초안 보관 안내', async () => {
    const user = userEvent.setup()
    renderPage()
    const list = await screen.findByRole('region', { name: '버전 목록' })
    await user.click(within(list).getAllByRole('button', { name: '이 버전으로 되돌리기' })[1])
    const dialog = await screen.findByRole('dialog', { name: '버전 1으로 되돌리기' })
    expect(within(dialog).getByText(/초안 보관/)).toBeInTheDocument()
    expect(within(dialog).getByLabelText('되돌린 뒤 바로 발행')).toBeChecked()
    await user.click(within(dialog).getByRole('button', { name: '되돌리기' }))
    await waitFor(() => expect(toastSuccess).toHaveBeenCalledWith('버전 1(으)로 되돌려 발행했어요.'))
    expect(requests.find((r) => r.url === 'rollback')?.body).toEqual({ version: 1, publish: true })
  })

  it('되돌리기 — 발행 끄면 초안만', async () => {
    const user = userEvent.setup()
    rollbackResult = { published_version: null, backup_version: null, errors: [] }
    versions = { ...versions, draft_version: 2 }
    renderPage()
    const list = await screen.findByRole('region', { name: '버전 목록' })
    await user.click(within(list).getAllByRole('button', { name: '이 버전으로 되돌리기' })[1])
    const dialog = await screen.findByRole('dialog', { name: '버전 1으로 되돌리기' })
    expect(within(dialog).queryByText(/초안 보관/)).toBeNull()
    await user.click(within(dialog).getByLabelText('되돌린 뒤 바로 발행'))
    await user.click(within(dialog).getByRole('button', { name: '되돌리기' }))
    await waitFor(() =>
      expect(toastSuccess).toHaveBeenCalledWith('버전 1을 초안으로 되돌렸어요. [발행]하면 홈페이지에 보여요.'),
    )
    expect(requests.find((r) => r.url === 'rollback')?.body).toEqual({ version: 1, publish: false })
  })

  it('되돌리기 — 발행 전 검사 오류면 초안까지만, 문제 목록', async () => {
    const user = userEvent.setup()
    rollbackResult = {
      published_version: null,
      backup_version: 3,
      errors: [
        {
          level: 'error',
          code: 'REF_DELETED',
          message: '연결한 게시판이 지워졌어요. 게시판을 다시 골라 주세요.',
          page_key: 'about',
          section_id: 'b1',
          section_label: '게시판 연결',
          field_key: 'latest_board',
        },
      ],
    }
    renderPage()
    const list = await screen.findByRole('region', { name: '버전 목록' })
    await user.click(within(list).getAllByRole('button', { name: '이 버전으로 되돌리기' })[1])
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: '되돌리기' }))
    const blocked = await screen.findByRole('dialog', { name: /발행은 막혔어요/ })
    expect(within(blocked).getByText('연결한 게시판이 지워졌어요. 게시판을 다시 골라 주세요.')).toBeInTheDocument()
    expect(toastSuccess).not.toHaveBeenCalled()
  })

  it('보기 전용은 되돌리기가 없다', async () => {
    useAuthStore.setState({ user: { role: 'TENANT_VIEWER' }, tenantSlug: 'hana' } as never)
    renderPage()
    const list = await screen.findByRole('region', { name: '버전 목록' })
    expect(within(list).queryByRole('button', { name: '이 버전으로 되돌리기' })).toBeNull()
    expect(within(list).getAllByRole('button', { name: '초안과 비교' })).toHaveLength(2)
  })

  it('버전이 없으면 안내, 없는 페이지면 안내', async () => {
    versions = { published_version: null, draft_version: null, versions: [] }
    renderPage()
    expect(await screen.findByText('아직 버전이 없어요. [발행]하면 첫 버전이 생겨요.')).toBeInTheDocument()
    cleanup()
    renderPage('/admin/pages/nope/versions')
    expect(await screen.findByText(/페이지를 찾을 수 없어요/)).toBeInTheDocument()
  })
})
