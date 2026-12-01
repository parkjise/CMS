import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { http, HttpResponse } from 'msw'
import { server } from './server'
import type { Page } from '@/hooks/usePages'
import type { DraftSection } from '@/hooks/usePageDraft'
import { buildDesignTree, knownSelection, PAGE_SELECTION } from '@/lib/designTree'
import { designMessage, parseDesignMessage } from '@/lib/designMessages'
import { buildDesignCanvasUrl, clientOrigin } from '@/lib/previewUrl'
import { PageDesignPage } from '@/pages/PageDesignPage'
import { PageDetailPage } from '@/pages/PageDetailPage'
import { useAuthStore } from '@/stores/authStore'
import { useDesignStore } from '@/stores/designStore'

// 비주얼 디자인 편집기 ① 틀 (T-269, 페이지 기획서 PM-03) — 3단 · 툴바 · 트리 · 캔버스 · 선택 동기화

const { toastSuccess, toastError } = vi.hoisted(() => ({
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}))
vi.mock('@cms/ui', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@cms/ui')>()
  return { ...actual, toast: { success: toastSuccess, error: toastError } }
})

const BASE = 'http://localhost:8000/api'
const CLIENT = 'http://localhost:3000'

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
  publish_status: 'none',
}

const setting = (key: string, value: string) => ({
  id: `set-${key}`,
  field_key: key,
  field_value: value,
  value_type: 'STRING',
})

const section = (id: string, over: Partial<DraftSection> = {}): DraftSection => ({
  id,
  tenant_id: 't',
  section_type: 'HERO_BANNER',
  label: id,
  display_order: 0,
  is_active: true,
  page_key: 'about',
  settings: [],
  created_at: '2026-12-01T00:00:00Z',
  updated_at: '2026-12-01T00:00:00Z',
  style: {},
  data_source: null,
  schema_version: 1,
  parent_section_id: null,
  ...over,
})

const HERO = section('hero', {
  label: '메인 배너',
  settings: [setting('main_title', '안녕하세요'), setting('sub_copy', '소개'), setting('mobile_hidden', 'false')],
})
const INTRO = section('intro', {
  label: '소개',
  section_type: 'INTRO',
  is_active: false,
  settings: [setting('intro_text', '우리는')],
})

let requests: { method: string; url: string }[]
let previewCount: number

beforeEach(() => {
  toastSuccess.mockReset()
  toastError.mockReset()
  useAuthStore.setState({ user: { role: 'TENANT_ADMIN' }, tenantSlug: 'hana' } as never)
  useDesignStore.getState().reset()
  requests = []
  previewCount = 0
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
    http.get(`${BASE}/v1/pages/:id/draft`, ({ params }) =>
      params.id === PAGE.id
        ? HttpResponse.json({ success: true, data: { page: PAGE, sections: [HERO, INTRO] } })
        : HttpResponse.json({ success: false, error: { code: 'NOT_FOUND' } }, { status: 404 }),
    ),
    http.post(`${BASE}/v1/pages/:id/preview`, () => {
      previewCount += 1
      return HttpResponse.json({
        success: true,
        data: { token: `tok${previewCount}`, page_key: 'about', expires_in: 600 },
      })
    }),
    http.get(`${BASE}/v1/sections/:id`, ({ params }) =>
      HttpResponse.json({ success: true, data: params.id === 'intro' ? INTRO : HERO }),
    ),
    http.patch(`${BASE}/v1/sections/:id`, ({ request, params }) => {
      requests.push({ method: 'PATCH', url: `/v1/sections/${params.id}` })
      void request
      return HttpResponse.json({ success: true, data: HERO })
    }),
  )
})

afterEach(() => cleanup())

const renderAt = (path: string) => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const router = createMemoryRouter(
    [
      { path: '/admin/pages/:pageKey/design', element: <PageDesignPage /> },
      { path: '/admin/pages/:pageKey', element: <PageDetailPage /> },
    ],
    { initialEntries: [path] },
  )
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  return router
}

const canvas = () => screen.findByTitle('회사 소개 편집 화면') as Promise<HTMLIFrameElement>

/** 캔버스(홈페이지 iframe)가 보낸 메시지 */
const fromCanvas = (frame: HTMLIFrameElement, data: unknown, origin = CLIENT) =>
  act(() => {
    window.dispatchEvent(new MessageEvent('message', { data, origin, source: frame.contentWindow }))
  })

describe('디자인 편집기 도우미 (T-269)', () => {
  it('트리 — 섹션 아래 위젯(휴대폰 설정 칸 제외) · 하위 섹션, 잘못된 계층도 사라지지 않는다', () => {
    const child = section('child', { parent_section_id: 'hero', label: '하위' })
    const a = section('a', { parent_section_id: 'b' })
    const b = section('b', { parent_section_id: 'a' })
    const tree = buildDesignTree([HERO, child, INTRO, a, b])
    expect(tree.map((n) => n.section.id)).toEqual(['hero', 'intro', 'a'])
    expect(tree[0].children.map((c) => (c.kind === 'widget' ? c.label : c.section.id))).toEqual([
      '메인 제목',
      '서브 문구',
      'child',
    ])
    // a ↔ b 순환 — a 가 맨 위, b 는 그 아래
    expect(tree[2].children.map((c) => (c.kind === 'section' ? c.section.id : c.field))).toEqual(['b'])
  })

  it('캔버스 선택이 이 페이지에 없으면 페이지, 모르는 칸이면 섹션', () => {
    expect(knownSelection([HERO], { sectionId: 'other', field: null })).toEqual(PAGE_SELECTION)
    expect(knownSelection([HERO], { sectionId: 'hero', field: 'nope' })).toEqual({ sectionId: 'hero', field: null })
    expect(knownSelection([HERO], { sectionId: 'hero', field: 'main_title' })).toEqual({
      sectionId: 'hero',
      field: 'main_title',
    })
    // 목록 안 칸 → 그 목록 위젯
    const slider = section('s', { settings: [setting('slides', '[]')] })
    expect(knownSelection([slider], { sectionId: 's', field: 'slides.0.title' })).toEqual({
      sectionId: 's',
      field: 'slides',
    })
  })

  it('캔버스 주소 · 메시지 모양', () => {
    expect(buildDesignCanvasUrl('hana', 't', 'about/team')).toBe(
      `${CLIENT}/hana/preview?draft=t&page=about%2Fteam&design=1`,
    )
    expect(clientOrigin()).toBe(CLIENT)
    expect(parseDesignMessage(designMessage('select', 'hero'))).toEqual(designMessage('select', 'hero'))
    expect(parseDesignMessage({ source: 'x', type: 'select' })).toBeNull()
  })
})

describe('디자인 편집기 화면 (T-269, PM-03)', () => {
  it('3단 — 툴바 · 트리 · 캔버스(편집 전용 미리보기) · 속성 탭', async () => {
    renderAt('/admin/pages/about/design')
    const frame = await canvas()
    expect(frame).toHaveAttribute('src', `${CLIENT}/hana/preview?draft=tok1&page=about&design=1`)
    expect(screen.getByRole('heading', { name: '회사 소개' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '뒤로' })).toHaveAttribute('href', '/admin/pages/about')
    expect(screen.getByRole('button', { name: '되돌리기' })).toBeDisabled()
    expect(screen.getByRole('button', { name: '다시 실행' })).toBeDisabled()
    expect(screen.getByRole('button', { name: '발행' })).toBeDisabled()
    const tree = screen.getByRole('tree', { name: '페이지 구조' })
    expect(within(tree).getByRole('button', { name: /메인 배너/ })).toBeInTheDocument()
    expect(within(tree).getByRole('button', { name: /소개\s*숨김/ })).toBeInTheDocument()
    expect(screen.getAllByRole('tab').map((t) => t.textContent)).toEqual(['콘텐츠', '디자인', '데이터 연결'])
    expect(screen.getByText(/섹션 2개/)).toBeInTheDocument()
  })

  it('기기를 바꾸면 캔버스 폭이 그 기기 폭', async () => {
    const user = userEvent.setup()
    renderAt('/admin/pages/about/design')
    const frame = await canvas()
    expect(frame.className).toContain('w-full')
    await user.click(screen.getByRole('radio', { name: '휴대폰' }))
    expect(frame.className).toContain('w-[390px]')
    expect(screen.getByRole('radio', { name: '휴대폰' })).toHaveAttribute('aria-checked', 'true')
    await user.click(screen.getByRole('radio', { name: '태블릿' }))
    expect(frame.className).toContain('w-[768px]')
  })

  it('트리에서 고르면 속성 패널에 그 섹션 폼, 준비된 캔버스에 선택을 보낸다', async () => {
    const user = userEvent.setup()
    renderAt('/admin/pages/about/design')
    const frame = await canvas()
    const post = vi.spyOn(frame.contentWindow!, 'postMessage')
    fromCanvas(frame, designMessage('ready'))

    const tree = screen.getByRole('tree', { name: '페이지 구조' })
    await user.click(within(tree).getByRole('button', { name: /메인 배너/ }))
    expect(post).toHaveBeenLastCalledWith(designMessage('select', 'hero', null), CLIENT)
    expect(await screen.findByDisplayValue('안녕하세요')).toBeInTheDocument()

    // 섹션을 고르면 펼쳐져 위젯이 보인다
    await user.click(within(tree).getByRole('button', { name: '메인 제목' }))
    expect(post).toHaveBeenLastCalledWith(designMessage('select', 'hero', 'main_title'), CLIENT)
    expect(screen.getByText('선택한 요소: 메인 제목')).toBeInTheDocument()
    expect(within(tree).getByRole('button', { name: '메인 제목' }).closest('li')).toHaveAttribute(
      'aria-selected',
      'true',
    )
  })

  it('캔버스에서 누르면 트리 · 패널이 따라오고, 캔버스로는 되돌려 보내지 않는다', async () => {
    renderAt('/admin/pages/about/design')
    const frame = await canvas()
    const post = vi.spyOn(frame.contentWindow!, 'postMessage')
    fromCanvas(frame, designMessage('ready'))
    post.mockClear()

    fromCanvas(frame, designMessage('select', 'hero', 'sub_copy'))
    expect(await screen.findByText('선택한 요소: 서브 문구')).toBeInTheDocument()
    expect(
      within(screen.getByRole('tree')).getByRole('button', { name: '서브 문구' }).closest('li'),
    ).toHaveAttribute('aria-selected', 'true')
    expect(post).not.toHaveBeenCalled()

    // 머리글 등 섹션 밖 → 페이지
    fromCanvas(frame, designMessage('select', null))
    expect(await screen.findByText(/섹션 2개/)).toBeInTheDocument()
  })

  it('다른 곳(origin · 창)에서 온 메시지는 무시한다', async () => {
    renderAt('/admin/pages/about/design')
    const frame = await canvas()
    fromCanvas(frame, designMessage('select', 'hero'), 'http://evil.test')
    act(() => {
      window.dispatchEvent(
        new MessageEvent('message', { data: designMessage('select', 'hero'), origin: CLIENT, source: window }),
      )
    })
    expect(screen.queryByText('메인 배너', { selector: 'p' })).toBeNull()
    expect(screen.getByText(/섹션 2개/)).toBeInTheDocument()
  })

  it('미리보기 시간이 지나면 새 주소로 다시 연다', async () => {
    const now = vi.spyOn(Date, 'now')
    now.mockReturnValue(1_000_000)
    renderAt('/admin/pages/about/design')
    const frame = await canvas()
    now.mockReturnValue(1_000_000 + 60_000)
    fromCanvas(frame, designMessage('expired'))
    await waitFor(() =>
      expect(screen.getByTitle('회사 소개 편집 화면')).toHaveAttribute(
        'src',
        `${CLIENT}/hana/preview?draft=tok2&page=about&design=1`,
      ),
    )
    now.mockRestore()
  })

  it('콘텐츠를 저장하면 캔버스를 새 미리보기로 다시 그린다', async () => {
    const user = userEvent.setup()
    renderAt('/admin/pages/about/design')
    await canvas()
    await user.click(within(screen.getByRole('tree')).getByRole('button', { name: /메인 배너/ }))
    await screen.findByDisplayValue('안녕하세요')
    await user.click(screen.getByRole('button', { name: /저장/ }))
    await waitFor(() => expect(toastSuccess).toHaveBeenCalledWith('변경사항을 저장했습니다.'))
    expect(requests).toEqual([{ method: 'PATCH', url: '/v1/sections/hero' }])
    await waitFor(() =>
      expect(screen.getByTitle('회사 소개 편집 화면').getAttribute('src')).toContain('draft=tok2'),
    )
  })

  it('숨긴 섹션은 안내, 디자인 · 데이터 연결 탭은 다음 단계 안내', async () => {
    const user = userEvent.setup()
    renderAt('/admin/pages/about/design')
    await canvas()
    await user.click(within(screen.getByRole('tree')).getByRole('button', { name: /소개\s*숨김/ }))
    expect(await screen.findByText('숨긴 섹션이라 화면에는 보이지 않아요.')).toBeInTheDocument()
    await user.click(screen.getByRole('tab', { name: '디자인' }))
    expect(screen.getByText(/기기별\(PC · 태블릿 · 휴대폰\)/)).toBeInTheDocument()
    await user.click(screen.getByRole('tab', { name: '데이터 연결' }))
    expect(screen.getByText(/필드 매핑/)).toBeInTheDocument()
  })

  it('없는 페이지면 안내', async () => {
    renderAt('/admin/pages/nope/design')
    expect(await screen.findByText(/페이지를 찾을 수 없어요/)).toBeInTheDocument()
  })

  it('페이지 편집 화면에서 [디자인 편집]으로 들어간다', async () => {
    const user = userEvent.setup()
    const router = renderAt('/admin/pages/about')
    await user.click(await screen.findByRole('link', { name: '디자인 편집' }))
    expect(router.state.location.pathname).toBe('/admin/pages/about/design')
  })
})
