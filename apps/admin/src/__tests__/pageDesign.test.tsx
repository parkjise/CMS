import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { http, HttpResponse } from 'msw'
import { server } from './server'
import type { MenuNode } from '@cms/types'
import type { Page } from '@/hooks/usePages'
import type { DraftSection } from '@/hooks/usePageDraft'
import {
  buildDesignTree,
  indent,
  knownSelection,
  moveBy,
  moveToSibling,
  outdent,
  PAGE_SELECTION,
  structureOf,
} from '@/lib/designTree'
import { linkError, linkUrlField, readField, writeField } from '@/lib/fieldPath'
import { buildChanges } from '@/hooks/useDesignEdit'
import { designMessage, parseDesignMessage } from '@/lib/designMessages'
import { buildDesignCanvasUrl, clientOrigin } from '@/lib/previewUrl'
import { PageDesignPage } from '@/pages/PageDesignPage'
import { PageDetailPage } from '@/pages/PageDetailPage'
import { useAuthStore } from '@/stores/authStore'
import { useDesignStore } from '@/stores/designStore'
import { useFeatureStore } from '@/stores/featureStore'
import { useDesignSessionStore } from '@/stores/designSessionStore'
import { designKeyOf } from '@/hooks/useDesignKeyboard'
import { placeAfter, topAncestor } from '@/lib/designTree'
import { addWrites, applyToDraft, EMPTY_WRITES, isNoop, type DesignOp } from '@/lib/designOps'
import {
  effectiveValue,
  fieldsFor,
  setStyleValue,
  styleValueError,
  STYLE_FIELDS,
} from '@/lib/styleSchema'

// 비주얼 디자인 편집기 ① 틀 (T-269, 페이지 기획서 PM-03) — 3단 · 툴바 · 트리 · 캔버스 · 선택 동기화

const { toastSuccess, toastError, toastInfo, toastAction } = vi.hoisted(() => ({
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
  toastInfo: vi.fn(),
  toastAction: vi.fn(),
}))
vi.mock('@cms/ui', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@cms/ui')>()
  return { ...actual, toast: { success: toastSuccess, error: toastError, info: toastInfo, action: toastAction } }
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
  settings: [
    setting('main_title', '안녕하세요'),
    setting('sub_copy', '소개'),
    setting('mobile_hidden', 'false'),
  ],
})
const INTRO = section('intro', {
  label: '소개',
  section_type: 'INTRO',
  is_active: false,
  settings: [setting('intro_text', '우리는')],
})

let requests: { method: string; url: string; body?: unknown }[]
let previewCount: number
let sections: DraftSection[]
let limits: Record<string, unknown>
let templateRenderer: 'theme' | 'code'
let templateCode: string | undefined
let checkResult: { errors: unknown[]; warnings: unknown[] }

beforeEach(() => {
  toastSuccess.mockReset()
  toastError.mockReset()
  useAuthStore.setState({ user: { role: 'TENANT_ADMIN' }, tenantSlug: 'hana' } as never)
  useDesignStore.getState().reset()
  // 왼쪽 패널은 페이지를 옮겨도 그대로라 reset 이 건드리지 않는다 — 테스트마다 처음(레이어)으로
  useDesignStore.setState({ leftPanel: 'layers', pageSettingsFor: null })
  useDesignSessionStore.getState().reset()
  requests = []
  previewCount = 0
  sections = [HERO, INTRO]
  templateRenderer = 'theme'
  templateCode = undefined
  checkResult = { errors: [], warnings: [] }
  limits = {
    plan_type: 'STANDARD',
    count: 2,
    limit: 10,
    can_add: true,
    can_delete: true,
    reason: null,
    addable_types: [
      { section_type: 'HERO_BANNER', label: '메인 배너' },
      { section_type: 'INTRO', label: '소개' },
    ],
    deletable_types: null,
  }
  useFeatureStore.setState({ loaded: true, flags: { DRAG_SECTION_ORDER: true } } as never)
  server.use(
    // '/sections/:id' 보다 먼저 — limits 를 섹션 id 로 읽지 않게
    http.get(`${BASE}/v1/sections/limits`, () =>
      HttpResponse.json({ success: true, data: limits })
    ),
    // 내 디자인 (T-389) — 저장한 것 없음
    http.get(`${BASE}/v1/saved-designs`, () =>
      HttpResponse.json({ success: true, data: { designs: [], limit: 30 } })
    ),
    // 모양 목록 (T-388) — 이 테스트들은 고를 모양 없음
    http.get(`${BASE}/v1/sections/looks`, () =>
      HttpResponse.json({ success: true, data: { code: null, blocks: {}, header: null, footer: null } })
    ),
    http.post(`${BASE}/v1/pages/publish`, async ({ request }) => {
      const body = (await request.json()) as { page_keys: string[] }
      requests.push({ method: 'POST', url: '/v1/pages/publish', body })
      return HttpResponse.json({ success: true, data: { published: body.page_keys } })
    }),
    // 발행 전 검사 (T-276) — 기본은 문제 없음
    http.post(`${BASE}/v1/pages/:id/publish-check`, ({ params }) => {
      requests.push({ method: 'POST', url: `/v1/pages/${params.id}/publish-check` })
      return HttpResponse.json({ success: true, data: checkResult })
    }),
    http.post(`${BASE}/v1/pages/:id/unpublish`, async ({ request, params }) => {
      requests.push({
        method: 'POST',
        url: `/v1/pages/${params.id}/unpublish`,
        body: await request.json(),
      })
      return HttpResponse.json({ success: true, data: null })
    }),
    http.get(`${BASE}/v1/pages/:id/publications`, () =>
      HttpResponse.json({
        success: true,
        data: [
          {
            status: 'PUBLISHED',
            version: 3,
            memo: null,
            published_by_email: 'a@b.c',
            created_at: '2026-12-01T01:00:00Z',
          },
          {
            status: 'PUBLISHED',
            version: 2,
            memo: '자동 발행',
            published_by_email: null,
            created_at: '2026-11-30T01:00:00Z',
          },
        ],
      })
    ),
    http.get(`${BASE}/v1/pages`, () =>
      HttpResponse.json({
        success: true,
        data: {
          enabled: true,
          pages: [PAGE],
          trash: [],
          limits: { plan: 'STANDARD', limit: 10, used: 1, can_create: true, reason: null },
        },
      })
    ),
    http.get(`${BASE}/v1/pages/:id/draft`, ({ params }) =>
      params.id === PAGE.id
        ? HttpResponse.json({ success: true, data: { page: PAGE, sections, version: 7 } })
        : HttpResponse.json({ success: false, error: { code: 'NOT_FOUND' } }, { status: 404 })
    ),
    http.post(`${BASE}/v1/pages/:id/preview`, () => {
      previewCount += 1
      return HttpResponse.json({
        success: true,
        data: { token: `tok${previewCount}`, page_key: 'about', expires_in: 600 },
      })
    }),
    http.get(`${BASE}/v1/sections/:id`, ({ params }) =>
      HttpResponse.json({ success: true, data: params.id === 'intro' ? INTRO : HERO })
    ),
    http.patch(`${BASE}/v1/sections/:id`, ({ request, params }) => {
      requests.push({ method: 'PATCH', url: `/v1/sections/${params.id}` })
      void request
      return HttpResponse.json({ success: true, data: HERO })
    }),
    http.patch(`${BASE}/v1/sections/:id/toggle`, ({ params }) => {
      requests.push({ method: 'PATCH', url: `/v1/sections/${params.id}/toggle` })
      return HttpResponse.json({ success: true, data: HERO })
    }),
    http.post(`${BASE}/v1/sections/:id/duplicate`, ({ params }) => {
      requests.push({ method: 'POST', url: `/v1/sections/${params.id}/duplicate` })
      return HttpResponse.json(
        { success: true, data: { ...HERO, id: 'hero-copy', label: '메인 배너 (복사)' } },
        { status: 201 }
      )
    }),
    http.put(`${BASE}/v1/pages/:id/structure`, async ({ request }) => {
      const body = (await request.json()) as {
        items: { id: string; parent_section_id: string | null }[]
      }
      requests.push({ method: 'PUT', url: '/v1/pages/structure', body })
      sections = body.items.map((item, order) => ({
        ...sections.find((s) => s.id === item.id)!,
        parent_section_id: item.parent_section_id,
        display_order: order,
      }))
      return HttpResponse.json({ success: true, data: { page: PAGE, sections } })
    }),
    http.put(`${BASE}/v1/sections/:id/style`, async ({ request, params }) => {
      requests.push({
        method: 'PUT',
        url: `/v1/sections/${params.id}/style`,
        body: await request.json(),
      })
      return HttpResponse.json({ success: true, data: HERO })
    }),
    http.get(`${BASE}/v1/templates`, () =>
      HttpResponse.json({
        success: true,
        data: {
          templates: [{ id: 'tpl', renderer: templateRenderer, code: templateCode }],
          current_template_id: 'tpl',
        },
      })
    ),
    http.post(`${BASE}/v1/edit/batch-save`, async ({ request }) => {
      const body = await request.json()
      requests.push({ method: 'POST', url: '/v1/edit/batch-save', body })
      return HttpResponse.json({
        success: true,
        data: { saved_count: 1, failed_count: 0, cache_purged: true },
      })
    })
  )
})

afterEach(() => cleanup())

/** 위 막대 펼침 메뉴에서 한 줄 고르기 (T-405c) — 메뉴 · 기록 · 확대 비율 · 발행 더 보기 */
const pickMenu = async (user: ReturnType<typeof userEvent.setup>, menu: string, item: string | RegExp) => {
  await user.click(screen.getByRole('button', { name: menu }))
  await user.click(await screen.findByRole('menuitem', { name: item }))
}

const renderAt = (path: string) => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const router = createMemoryRouter(
    [
      { path: '/admin/pages/:pageKey/design', element: <PageDesignPage /> },
      { path: '/admin/pages/:pageKey', element: <PageDetailPage /> },
      { path: '/admin/pages/:pageKey/versions', element: <p>버전 화면</p> },
    ],
    { initialEntries: [path] }
  )
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>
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
    expect(tree[2].children.map((c) => (c.kind === 'section' ? c.section.id : c.field))).toEqual([
      'b',
    ])
  })

  it('캔버스 선택이 이 페이지에 없으면 페이지, 모르는 칸이면 섹션', () => {
    expect(knownSelection([HERO], { sectionId: 'other', field: null })).toEqual(PAGE_SELECTION)
    expect(knownSelection([HERO], { sectionId: 'hero', field: 'nope' })).toEqual({
      sectionId: 'hero',
      field: null,
    })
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
      `${CLIENT}/hana/preview?draft=t&page=about%2Fteam&design=1`
    )
    expect(clientOrigin()).toBe(CLIENT)
    expect(parseDesignMessage(designMessage('select', 'hero'))).toEqual(
      designMessage('select', 'hero')
    )
    expect(parseDesignMessage({ source: 'x', type: 'select' })).toBeNull()
  })
})

describe('디자인 편집기 화면 (T-269, PM-03)', () => {
  it('3단 — 툴바 · 트리 · 캔버스(편집 전용 미리보기) · 속성 탭', async () => {
    renderAt('/admin/pages/about/design')
    const frame = await canvas()
    expect(frame).toHaveAttribute('src', `${CLIENT}/hana/preview?draft=tok1&page=about&design=1&board=1`)
    expect(screen.getByRole('heading', { name: '회사 소개' })).toBeInTheDocument()
    // 다른 페이지 디자인으로 바로 옮기는 선택 칸 (T-338)
    expect(screen.getByRole('combobox', { name: '페이지 고르기' })).toHaveValue('about')
    // 관리자로 돌아가기는 왼쪽 [▦ ▾] 메뉴 안 (T-405c)
    expect(screen.getByRole('button', { name: '메뉴' })).toHaveAttribute('aria-haspopup', 'menu')
    expect(screen.getByRole('button', { name: '되돌리기' })).toBeDisabled()
    expect(screen.getByRole('button', { name: '다시 실행' })).toBeDisabled()
    // 발행 (T-275) — 켜져 있다
    expect(screen.getByRole('button', { name: /^발행(?! 이력| 더 보기)/ })).toBeEnabled()
    const tree = screen.getByRole('tree', { name: '페이지 구조' })
    expect(within(tree).getByRole('button', { name: /^메인 배너$/ })).toBeInTheDocument()
    expect(within(tree).getByRole('button', { name: /^소개\s*숨김$/ })).toBeInTheDocument()
    // 오른쪽은 디자인만 (T-405c) — 아무것도 안 고르면 안내만
    expect(screen.queryByRole('tablist', { name: '오른쪽 패널' })).toBeNull()
    expect(screen.queryByRole('tablist', { name: '속성' })).toBeNull()
    expect(screen.getByText(/섹션을 고르면 여기에/)).toBeInTheDocument()
    // 블록을 고르면 [디자인] — 안에 [내용][모양][데이터 연결]
    const user = userEvent.setup()
    await user.click(within(tree).getByRole('button', { name: /^메인 배너$/ }))
    expect(
      within(screen.getByRole('tablist', { name: '속성' }))
        .getAllByRole('tab')
        .map((t) => t.textContent),
    ).toEqual(['내용', '모양', '데이터 연결'])
    // 페이지 설정은 창으로 — 열어도 고르던 블록 · 디자인 패널은 그대로 (T-405c)
    await pickMenu(user, '메뉴', '회사 소개 페이지 설정')
    expect(await screen.findByRole('form', { name: '페이지 설정' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /고급 설정/ })).toHaveAttribute(
      'href',
      '/admin/pages/about?tab=settings',
    )
    expect(screen.getByRole('tablist', { name: '속성' })).toBeInTheDocument()
  }, 20000) // 첫 테스트는 편집기 화면을 처음 불러와 CI 에서 5초를 넘기기도 한다

  it('기기를 바꾸면 캔버스 폭이 그 기기 폭', async () => {
    const user = userEvent.setup()
    renderAt('/admin/pages/about/design')
    const frame = await canvas()
    // PC 는 실제 PC 폭으로 그린 뒤 자리에 맞게 줄인다 (T-341)
    expect(frame).toHaveAttribute('data-device-width', '1440')
    expect(frame.parentElement).toHaveStyle({ width: '1440px', height: '900px' })
    await user.click(screen.getByRole('radio', { name: '모바일' }))
    expect((await canvas()).getAttribute('data-device-width')).toBe('390')
    expect(screen.getByRole('radio', { name: '모바일' })).toHaveAttribute('aria-checked', 'true')
    await user.click(screen.getByRole('radio', { name: /^태블릿/ }))
    expect((await canvas()).getAttribute('data-device-width')).toBe('768')
  })

  it('트리에서 고르면 속성 패널에 그 섹션 폼, 준비된 캔버스에 선택을 보낸다', async () => {
    const user = userEvent.setup()
    renderAt('/admin/pages/about/design')
    const frame = await canvas()
    const post = vi.spyOn(frame.contentWindow!, 'postMessage')
    fromCanvas(frame, designMessage('ready'))

    const tree = screen.getByRole('tree', { name: '페이지 구조' })
    await user.click(within(tree).getByRole('button', { name: /^메인 배너$/ }))
    expect(post).toHaveBeenLastCalledWith(designMessage('select', 'hero', null), CLIENT)
    expect(await screen.findByDisplayValue('안녕하세요')).toBeInTheDocument()

    // 섹션을 고르면 펼쳐져 위젯이 보인다
    await user.click(within(tree).getByRole('button', { name: '메인 제목' }))
    expect(post).toHaveBeenLastCalledWith(designMessage('select', 'hero', 'main_title'), CLIENT)
    expect(screen.getByText('선택한 요소: 메인 제목')).toBeInTheDocument()
    expect(within(tree).getByRole('button', { name: '메인 제목' }).closest('li')).toHaveAttribute(
      'aria-selected',
      'true'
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
      within(screen.getByRole('tree')).getByRole('button', { name: '서브 문구' }).closest('li')
    ).toHaveAttribute('aria-selected', 'true')
    expect(post).not.toHaveBeenCalled()

    // 머리글 등 섹션 밖 → 페이지
    fromCanvas(frame, designMessage('select', null))
    expect(await screen.findByText(/섹션을 고르면 여기에/)).toBeInTheDocument()
  })

  it('다른 곳(origin · 창)에서 온 메시지는 무시한다', async () => {
    renderAt('/admin/pages/about/design')
    const frame = await canvas()
    fromCanvas(frame, designMessage('select', 'hero'), 'http://evil.test')
    act(() => {
      window.dispatchEvent(
        new MessageEvent('message', {
          data: designMessage('select', 'hero'),
          origin: CLIENT,
          source: window,
        })
      )
    })
    expect(screen.queryByText('메인 배너', { selector: 'p' })).toBeNull()
    expect(screen.getByText(/섹션을 고르면 여기에/)).toBeInTheDocument()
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
        `${CLIENT}/hana/preview?draft=tok2&page=about&design=1&board=1`
      )
    )
    now.mockRestore()
  })

  it('모양 카드에 마우스를 멈추면 그 모양으로 캔버스 안에서 바꾸고 띠, 떼면 원래대로 (T-388b)', async () => {
    renderAt('/admin/pages/about/design')
    const frame = await canvas()
    const base = frame.getAttribute('src')!
    const post = vi.spyOn(frame.contentWindow!, 'postMessage')
    fromCanvas(frame, designMessage('ready'))
    const path = (url: string) => {
      const u = new URL(url)
      return `${u.pathname}${u.search}`
    }
    act(() => useDesignStore.getState().setLookPreview({ target: 'hero', look: 'split', label: '글 · 사진' }))
    // 캔버스는 다시 불러오지 않고(주소 그대로) 안에서 그 모양 주소로 옮긴다
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(
        designMessage('refresh', null, null, { value: path(`${base}&look=hero%3Asplit`) }),
        CLIENT
      )
    )
    expect(screen.getByTitle('회사 소개 편집 화면')).toHaveAttribute('src', base)
    expect(screen.getByText(/미리 보는 중/)).toHaveTextContent('미리 보는 중: 글 · 사진 — 마우스를 떼면 원래대로 돌아가요')
    act(() => useDesignStore.getState().setLookPreview(null))
    await waitFor(() =>
      expect(post).toHaveBeenLastCalledWith(designMessage('refresh', null, null, { value: path(base) }), CLIENT)
    )
    expect(screen.queryByText(/미리 보는 중/)).toBeNull()
  })

  it('콘텐츠를 저장하면 캔버스를 다시 불러오지 않고 안에서 바꾼다', async () => {
    const user = userEvent.setup()
    renderAt('/admin/pages/about/design')
    const frame = await canvas()
    const post = vi.spyOn(frame.contentWindow!, 'postMessage')
    fromCanvas(frame, designMessage('ready'))
    await user.click(within(screen.getByRole('tree')).getByRole('button', { name: /^메인 배너$/ }))
    await screen.findByDisplayValue('안녕하세요')
    await user.click(screen.getByRole('button', { name: /저장/ }))
    await waitFor(() =>
      expect(toastSuccess).toHaveBeenCalledWith(
        '초안에 저장했습니다. [발행]하면 홈페이지에 보여요.'
      )
    )
    expect(requests).toEqual([{ method: 'PATCH', url: '/v1/sections/hero' }])
    // 다시 불러오지 않고 새 열쇠(저장된 값) 주소로 안에서 옮긴다 (보던 자리 그대로)
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(
        designMessage('refresh', null, null, { value: '/hana/preview?draft=tok2&page=about&design=1&board=1' }),
        CLIENT
      )
    )
    expect(screen.getByTitle('회사 소개 편집 화면').getAttribute('src')).toContain('draft=tok1')
  })

  it('숨긴 섹션은 안내, 디자인 · 데이터 연결 탭', async () => {
    // 데이터 연결 탭 (T-282) — 소개 섹션은 연결을 쓸 수 없는 위젯
    server.use(
      http.get('http://localhost:8000/api/v1/sections/:id/data-source', ({ params }) =>
        HttpResponse.json({
          success: true,
          data: {
            section_id: params.id,
            section_type: 'INTRO',
            supported: false,
            widget: null,
            sources: [],
          },
        })
      )
    )
    const user = userEvent.setup()
    renderAt('/admin/pages/about/design')
    await canvas()
    await user.click(
      within(screen.getByRole('tree')).getByRole('button', { name: /^소개\s*숨김$/ })
    )
    expect(await screen.findByText('숨긴 섹션이라 화면에는 보이지 않아요.')).toBeInTheDocument()
    await user.click(screen.getByRole('tab', { name: '모양' }))
    // 모양 탭 (T-272) — 고른 섹션의 디자인 칸
    expect(screen.getByLabelText('위 여백')).toBeInTheDocument()
    await user.click(screen.getByRole('tab', { name: '데이터 연결' }))
    expect(await screen.findByText(/데이터 연결을 쓸 수 없어요/)).toBeInTheDocument()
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

describe('디자인 편집기 — 저장 안 한 입력 · 한글 이름 · 휴대폰 설정 (T-328, QA 2026-12-16)', () => {
  it('입력칸을 고친 채 다른 섹션을 고르면 묻고, [머무르기]면 글이 남는다', async () => {
    const user = userEvent.setup()
    renderAt('/admin/pages/about/design')
    await canvas()
    const tree = screen.getByRole('tree', { name: '페이지 구조' })
    await user.click(within(tree).getByRole('button', { name: /^메인 배너$/ }))
    const input = await screen.findByDisplayValue('안녕하세요')
    // 내부 코드(HERO_BANNER) 대신 한글 종류 이름
    expect(screen.queryByText('HERO_BANNER')).not.toBeInTheDocument()
    expect(screen.getByText('히어로 배너')).toBeInTheDocument()

    await user.clear(input)
    await user.type(input, '새 문구')
    // 고친 채로는 '저장됨'이라 하지 않는다
    expect(screen.getByText('입력칸 저장 안 됨')).toBeInTheDocument()
    expect(screen.queryByText('저장됨')).toBeNull()

    await user.click(within(tree).getByRole('button', { name: /^소개\s*숨김$/ }))
    expect(await screen.findByText('저장하지 않은 입력이 있어요')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: '머무르기' }))
    expect(screen.getByDisplayValue('새 문구')).toBeInTheDocument()

    // [저장하지 않고 이동]이면 다른 섹션으로
    await user.click(within(tree).getByRole('button', { name: /^소개\s*숨김$/ }))
    await user.click(await screen.findByRole('button', { name: '저장하지 않고 이동' }))
    expect(await screen.findByText('숨긴 섹션이라 화면에는 보이지 않아요.')).toBeInTheDocument()
    expect(useDesignStore.getState().formDirty).toBe(false)
  })

  it('[저장하고 이동]은 저장한 뒤 고른 섹션으로', async () => {
    const user = userEvent.setup()
    renderAt('/admin/pages/about/design')
    await canvas()
    const tree = screen.getByRole('tree', { name: '페이지 구조' })
    await user.click(within(tree).getByRole('button', { name: /^메인 배너$/ }))
    const input = await screen.findByDisplayValue('안녕하세요')
    await user.type(input, '!')
    await user.click(within(tree).getByRole('button', { name: /^소개\s*숨김$/ }))
    await user.click(await screen.findByRole('button', { name: '저장하고 이동' }))
    await waitFor(() => expect(requests).toContainEqual({ method: 'PATCH', url: '/v1/sections/hero' }))
    expect(await screen.findByText('숨긴 섹션이라 화면에는 보이지 않아요.')).toBeInTheDocument()
  })

  it('휴대폰 숨김은 글자 칸이 아닌 스위치로', async () => {
    const user = userEvent.setup()
    renderAt('/admin/pages/about/design')
    await canvas()
    await user.click(within(screen.getByRole('tree')).getByRole('button', { name: /^메인 배너$/ }))
    await screen.findByDisplayValue('안녕하세요')
    expect(screen.queryByLabelText('mobile_hidden')).not.toBeInTheDocument()
    await user.click(screen.getByText('휴대폰 설정'))
    expect(await screen.findByText(/휴대폰에서 숨기기/)).toBeInTheDocument()
  })

  it('좁은 화면용 구조 · 화면 · 속성 칸 전환', async () => {
    const user = userEvent.setup()
    renderAt('/admin/pages/about/design')
    await canvas()
    const panes = screen.getByRole('tablist', { name: '편집 칸' })
    expect(within(panes).getAllByRole('tab').map((t) => t.textContent)).toEqual(['구조', '화면', '속성'])
    await user.click(within(panes).getByRole('tab', { name: '구조' }))
    expect(within(panes).getByRole('tab', { name: '구조' })).toHaveAttribute('aria-selected', 'true')
    // 구조에서 섹션을 고르면 속성 칸으로
    await user.click(within(screen.getByRole('tree')).getByRole('button', { name: /^메인 배너$/ }))
    expect(within(panes).getByRole('tab', { name: '속성' })).toHaveAttribute('aria-selected', 'true')
  })
})

describe('디자인 편집기 ② 도우미 (T-270)', () => {
  const list = JSON.stringify([
    { title: '첫째', link_url: '/a', image_url: '/1.png' },
    { title: '둘째', months: [{ text: '1월' }] },
  ])
  const settings = [
    setting('main_title', '제목'),
    setting('cta_url', '/go'),
    { ...setting('cards', list), value_type: 'JSON' },
  ]

  it('목록 안 칸 읽기 · 쓰기 — 그 자리만 바꾼 목록 전체, 없는 자리는 null', () => {
    expect(readField(settings, 'main_title')).toBe('제목')
    expect(readField(settings, 'cards.1.months.0.text')).toBe('1월')
    expect(readField(settings, 'cards.9.title')).toBe('')
    expect(writeField(settings, 'main_title', '새')).toEqual({ field: 'main_title', value: '새' })
    const written = writeField(settings, 'cards.0.title', '바뀜')!
    expect(written.field).toBe('cards')
    expect(JSON.parse(written.value)[0]).toEqual({
      title: '바뀜',
      link_url: '/a',
      image_url: '/1.png',
    })
    expect(JSON.parse(written.value)[1].title).toBe('둘째')
    expect(writeField(settings, 'cards.5.title', 'x')).toBeNull()
    expect(writeField(settings, 'main_title.0', 'x')).toBeNull()
  })

  it('같은 목록 두 자리는 한 목록에 쌓아 한 번에', () => {
    const batch = buildChanges(settings, [
      { field: 'cards.0.title', value: '글' },
      { field: 'cards.0.link_url', value: '/b' },
      { field: 'main_title', value: '<b>굵게</b>', format: 'rich' },
    ])!
    expect(batch.map((c) => [c.field, c.format])).toEqual([
      ['cards', 'plain'],
      ['main_title', 'rich'],
    ])
    expect(JSON.parse(batch[0].value)[0]).toMatchObject({ title: '글', link_url: '/b' })
    expect(buildChanges(settings, [{ field: 'cards.7.title', value: 'x' }])).toBeNull()
  })

  it('링크 주소 칸 — 알려 준 칸, 같은 항목의 주소 칸(사진 제외), 섹션의 주소 칸', () => {
    expect(linkUrlField(settings, 'cta_text', 'cta_url')).toBe('cta_url')
    expect(linkUrlField(settings, 'cards.0.title')).toBe('cards.0.link_url')
    expect(linkUrlField(settings, 'cards.1.title')).toBeNull()
    expect(linkUrlField(settings, 'main_title')).toBe('cta_url')
    expect(linkError('/about')).toBeUndefined()
    expect(linkError('https://a.com')).toBeUndefined()
    expect(linkError('javascript:alert(1)')).toMatch(/주소만/)
    expect(linkError('/a b')).toMatch(/주소만/)
    // 사이트 페이지 (T-314e)
    expect(linkError('page:inquiry')).toBeUndefined()
    expect(linkError('page:../x')).toMatch(/주소/)
  })

  it('트리 순서 · 계층 — 위아래, 끌어 놓기(같은 상위만), 들이기 · 내기', () => {
    const a = section('a')
    const b = section('b')
    const c = section('c', { parent_section_id: 'b' })
    const d = section('d')
    const all = [a, b, c, d]
    const ids = (items: { id: string; parent_section_id: string | null }[] | null) =>
      items?.map((i) => `${i.id}:${i.parent_section_id ?? '-'}`)
    expect(ids(structureOf(all))).toEqual(['a:-', 'b:-', 'c:b', 'd:-'])
    expect(ids(moveBy(all, 'd', -1))).toEqual(['a:-', 'd:-', 'b:-', 'c:b'])
    expect(moveBy(all, 'a', -1)).toBeNull()
    expect(ids(moveToSibling(all, 'a', 'd'))).toEqual(['b:-', 'c:b', 'd:-', 'a:-'])
    expect(moveToSibling(all, 'a', 'c')).toBeNull()
    expect(ids(indent(all, 'd'))).toEqual(['a:-', 'b:-', 'c:b', 'd:b'])
    expect(indent(all, 'a')).toBeNull()
    expect(indent(all, 'c')).toBeNull()
    expect(ids(outdent(all, 'c'))).toEqual(['a:-', 'b:-', 'c:-', 'd:-'])
    expect(outdent(all, 'a')).toBeNull()
  })
})

describe('디자인 편집기 ② 캔버스 직접 편집 · 트리 편집 (T-270, PM-03)', () => {
  const ready = async () => {
    renderAt('/admin/pages/about/design')
    const frame = await canvas()
    const post = vi.spyOn(frame.contentWindow!, 'postMessage')
    fromCanvas(frame, designMessage('ready'))
    return { frame, post }
  }
  const tree = () => screen.getByRole('tree', { name: '페이지 구조' })
  const lastBatch = () =>
    (requests.filter((r) => r.url === '/v1/edit/batch-save').at(-1)?.body as { changes: unknown[] })
      ?.changes

  it('준비되면 캔버스에 고칠 수 있다고 알린다 — 보기 전용은 view, 고치기 메시지도 무시', async () => {
    const { post } = await ready()
    expect(post).toHaveBeenCalledWith(designMessage('mode', null, null, { value: 'edit' }), CLIENT)
    cleanup()

    useAuthStore.setState({ user: { role: 'TENANT_VIEWER' }, tenantSlug: 'hana' } as never)
    const viewer = await ready()
    expect(viewer.post).toHaveBeenCalledWith(
      designMessage('mode', null, null, { value: 'view' }),
      CLIENT
    )
    fromCanvas(viewer.frame, designMessage('edit', 'hero', 'main_title', { value: '해킹' }))
    fromCanvas(viewer.frame, designMessage('image', 'hero', 'bg_image_url'))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(lastBatch()).toBeUndefined()
    expect(within(tree()).queryByRole('button', { name: /메뉴$/ })).toBeNull()
    expect(within(tree()).queryByRole('button', { name: /숨기기$/ })).toBeNull()
  })

  it('캔버스에서 고친 글자를 인라인 편집 API 로 저장한다 (서식 글은 rich)', async () => {
    const { frame } = await ready()
    fromCanvas(
      frame,
      designMessage('edit', 'hero', 'main_title', { value: '새 제목', format: 'rich' })
    )
    // 자동저장 — 1초 뒤 (T-271)
    expect(lastBatch()).toBeUndefined()
    await waitFor(
      () =>
        expect(lastBatch()).toEqual([
          { section_id: 'hero', field: 'main_title', value: '새 제목', format: 'rich' },
        ]),
      { timeout: 3000 }
    )
  })

  it('목록 안 칸이 어긋나면 저장하지 않고 캔버스를 다시 그린다', async () => {
    const { frame } = await ready()
    fromCanvas(frame, designMessage('edit', 'hero', 'slides.3.title', { value: 'x' }))
    await waitFor(() =>
      expect(toastError).toHaveBeenCalledWith('고친 칸을 찾지 못했어요. 화면을 새로 불러올게요.')
    )
    expect(lastBatch()).toBeUndefined()
    await waitFor(() =>
      expect(screen.getByTitle('회사 소개 편집 화면').getAttribute('src')).toContain('draft=tok2')
    )
  })

  it('서버가 칸을 거절하면(failed_count) 오류와 함께 다시 그린다', async () => {
    server.use(
      http.post(`${BASE}/v1/edit/batch-save`, () =>
        HttpResponse.json({
          success: true,
          data: { saved_count: 0, failed_count: 1, cache_purged: false },
        })
      )
    )
    const { frame } = await ready()
    fromCanvas(frame, designMessage('edit', 'hero', 'main_title', { value: 'a'.repeat(50) }))
    expect(
      await screen.findByText(
        '저장 실패 — 저장하지 못한 칸이 있어요. 글자 수 · 형식을 확인해 주세요.',
        {},
        { timeout: 3000 }
      )
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '다시 시도' })).toBeInTheDocument()
    await waitFor(() =>
      expect(screen.getByTitle('회사 소개 편집 화면').getAttribute('src')).toContain('draft=tok2')
    )
  })

  it('버튼을 두 번 누르면 링크 창 — 요소 칸 [링크]와 같은 고르기로 글자 · 주소를 함께 저장', async () => {
    const user = userEvent.setup()
    sections = [
      {
        ...HERO,
        settings: [...HERO.settings, setting('cta_text', '예약'), setting('cta_url', '/book')],
      },
      INTRO,
    ]
    const { frame } = await ready()
    fromCanvas(frame, designMessage('link', 'hero', 'cta_text', { urlField: 'cta_url' }))
    const dialog = await screen.findByRole('dialog', { name: '링크 고치기' })
    // 고를 수 없는 예전 주소는 그대로 알려 주고, 고르지 않으면 그대로 둔다
    expect(within(dialog).getByText(/지금 주소: \/book/)).toBeInTheDocument()
    await user.selectOptions(within(dialog).getByRole('combobox', { name: '링크 가는 곳' }), 'url')
    const url = within(dialog).getByRole('textbox', { name: '링크 주소' })
    await user.type(url, 'javascript:x')
    expect(within(dialog).getByRole('button', { name: '저장' })).toBeDisabled()
    await user.clear(url)
    await user.type(url, 'https://book.test')
    const text = within(dialog).getByRole('textbox', { name: '글자' })
    await user.clear(text)
    await user.type(text, '바로 예약')
    await user.click(within(dialog).getByRole('button', { name: '저장' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    await waitFor(() => expect(lastBatch()).toBeDefined(), { timeout: 3000 })
    expect(lastBatch()).toEqual([
      { section_id: 'hero', field: 'cta_text', value: '바로 예약' },
      { section_id: 'hero', field: 'cta_url', value: 'https://book.test' },
    ])
  })

  it('링크 창 — 페이지로 고르면 page: 로, 글자만 고치면 주소는 그대로', async () => {
    const user = userEvent.setup()
    sections = [
      { ...HERO, settings: [...HERO.settings, setting('cta_text', '예약'), setting('cta_url', '/book')] },
      INTRO,
    ]
    const { frame } = await ready()
    fromCanvas(frame, designMessage('link', 'hero', 'cta_text', { urlField: 'cta_url' }))
    let dialog = await screen.findByRole('dialog', { name: '링크 고치기' })
    await user.clear(within(dialog).getByRole('textbox', { name: '글자' }))
    await user.type(within(dialog).getByRole('textbox', { name: '글자' }), '예약하기')
    await user.click(within(dialog).getByRole('button', { name: '저장' }))
    await waitFor(() => expect(lastBatch()).toBeDefined(), { timeout: 3000 })
    expect(lastBatch()).toEqual([
      { section_id: 'hero', field: 'cta_text', value: '예약하기' },
      { section_id: 'hero', field: 'cta_url', value: '/book' },
    ])
    fromCanvas(frame, designMessage('link', 'hero', 'cta_text', { urlField: 'cta_url' }))
    dialog = await screen.findByRole('dialog', { name: '링크 고치기' })
    await user.selectOptions(within(dialog).getByRole('combobox', { name: '링크 페이지' }), 'about')
    await user.click(within(dialog).getByRole('button', { name: '저장' }))
    await waitFor(() => expect(lastBatch()?.at(-1)).toEqual({ section_id: 'hero', field: 'cta_url', value: 'page:about' }), {
      timeout: 3000,
    })
  })

  it('사진을 두 번 누르면 사진 바꾸기 창', async () => {
    sections = [
      { ...HERO, settings: [...HERO.settings, setting('bg_image_url', '/old.png')] },
      INTRO,
    ]
    const { frame } = await ready()
    fromCanvas(frame, designMessage('image', 'hero', 'bg_image_url'))
    const dialog = await screen.findByRole('dialog', { name: '사진 바꾸기' })
    expect(within(dialog).getByText('배경 사진')).toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: '저장' })).toBeEnabled()
  })

  it('트리: 눈 아이콘으로 숨기기 · 보이기', async () => {
    const user = userEvent.setup()
    await ready()
    await user.click(within(tree()).getByRole('button', { name: '메인 배너 숨기기' }))
    // 바로 트리에 보이고, 1초 뒤 숨김 값을 저장 (T-271)
    expect(within(tree()).getByRole('button', { name: '메인 배너 보이기' })).toBeInTheDocument()
    await waitFor(
      () => expect(requests).toContainEqual({ method: 'PATCH', url: '/v1/sections/hero' }),
      {
        timeout: 3000,
      }
    )
    expect(within(tree()).getByRole('button', { name: '소개 보이기' })).toBeInTheDocument()
  })

  it('트리 메뉴: 복제하면 복사본을 고르고, 들이기 · 아래로는 순서 · 계층을 저장한다', async () => {
    const user = userEvent.setup()
    await ready()
    await user.click(within(tree()).getByRole('button', { name: '메인 배너 메뉴' }))
    let menu = screen.getByRole('menu', { name: '메인 배너 메뉴' })
    expect(within(menu).getByRole('menuitem', { name: '위로 이동' })).toBeDisabled()
    expect(within(menu).getByRole('menuitem', { name: /안으로 들이기/ })).toBeDisabled()
    await user.click(within(menu).getByRole('menuitem', { name: '복제' }))
    await waitFor(() =>
      expect(toastSuccess).toHaveBeenCalledWith("'메인 배너' 섹션을 복제했습니다.")
    )
    expect(useDesignStore.getState().selection).toEqual({ sectionId: 'hero-copy', field: null })

    await user.click(within(tree()).getByRole('button', { name: '소개 메뉴' }))
    menu = screen.getByRole('menu', { name: '소개 메뉴' })
    await user.click(within(menu).getByRole('menuitem', { name: /안으로 들이기/ }))
    await waitFor(
      () =>
        expect(requests.find((r) => r.method === 'PUT')?.body).toEqual({
          items: [
            { id: 'hero', parent_section_id: null },
            { id: 'intro', parent_section_id: 'hero' },
          ],
        }),
      { timeout: 3000 }
    )
    await waitFor(() =>
      expect(within(tree()).getByRole('button', { name: '소개 메뉴' })).toBeInTheDocument()
    )
    await user.click(within(tree()).getByRole('button', { name: '소개 메뉴' }))
    menu = screen.getByRole('menu', { name: '소개 메뉴' })
    await user.click(within(menu).getByRole('menuitem', { name: /밖으로 내기/ }))
    await waitFor(
      () =>
        expect(requests.filter((r) => r.method === 'PUT').at(-1)?.body).toEqual({
          items: [
            { id: 'hero', parent_section_id: null },
            { id: 'intro', parent_section_id: null },
          ],
        }),
      { timeout: 3000 }
    )
    // 메뉴를 여러 번 여닫아 느린 CI 에서 5초를 넘길 때가 있다 (로컬 약 2초)
  }, 15_000)

  it('우클릭 메뉴 · Esc 로 닫기, 삭제는 확인 창, 한도면 복제 잠김', async () => {
    const user = userEvent.setup()
    limits = { ...limits, can_add: false }
    await ready()
    const row = within(tree()).getByRole('button', { name: /^메인 배너$/ })
    act(() => {
      row.dispatchEvent(
        new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 10, clientY: 20 })
      )
    })
    const menu = screen.getByRole('menu', { name: '메인 배너 메뉴' })
    expect(within(menu).getByRole('menuitem', { name: '복제' })).toBeDisabled()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('menu')).toBeNull()
    expect(screen.queryByRole('button', { name: '섹션 추가' })).toBeNull()

    await user.click(within(tree()).getByRole('button', { name: '메인 배너 메뉴' }))
    await user.click(screen.getByRole('menuitem', { name: '삭제' }))
    expect(await screen.findByRole('dialog', { name: '섹션을 삭제할까요?' })).toBeInTheDocument()
  })

  it('[섹션 추가]는 이 페이지에 넣는 추가 창을 연다', async () => {
    const user = userEvent.setup()
    await ready()
    await user.click(screen.getByRole('button', { name: '섹션 추가' }))
    expect(await screen.findByRole('dialog')).toBeInTheDocument()
  })
})

describe('디자인 편집기 ③ 변경 기록 도우미 (T-271)', () => {
  const op: DesignOp = {
    kind: 'fields',
    sectionId: 'hero',
    label: '제목',
    before: { main_title: { value: '안녕하세요', format: 'plain' } },
    after: { main_title: { value: '<b>새</b>', format: 'rich' } },
  }

  it('초안에 바로 — 앞으로 · 뒤로, 서식 값 형식까지', () => {
    const draft = { page: PAGE, sections: [HERO, INTRO] }
    const forward = applyToDraft(draft, op, 'forward')
    const title = forward.sections[0].settings.find((x) => x.field_key === 'main_title')!
    expect([title.field_value, title.value_type]).toEqual(['<b>새</b>', 'RICH_TEXT'])
    const back = applyToDraft(forward, op, 'backward')
    const again = back.sections[0].settings.find((x) => x.field_key === 'main_title')!
    expect([again.field_value, again.value_type]).toEqual(['안녕하세요', 'STRING'])
    const hidden = applyToDraft(
      draft,
      { kind: 'visibility', sectionId: 'intro', label: '', before: false, after: true },
      'forward'
    )
    expect(hidden.sections[1].is_active).toBe(true)
    const moved = applyToDraft(
      draft,
      {
        kind: 'structure',
        label: '',
        before: [],
        after: [
          { id: 'intro', parent_section_id: null },
          { id: 'hero', parent_section_id: 'intro' },
        ],
      },
      'forward'
    )
    expect(moved.sections.map((x) => [x.id, x.parent_section_id])).toEqual([
      ['intro', null],
      ['hero', 'intro'],
    ])
  })

  it('저장 대기는 같은 칸 · 섹션의 마지막 값만, 바뀐 것 없는 변경은 기록 안 함', () => {
    let w = addWrites(EMPTY_WRITES, op, 'forward', { reload: false })
    w = addWrites(w, op, 'backward', { reload: false })
    expect(w.fields).toEqual({ hero: { main_title: { value: '안녕하세요', format: 'plain' } } })
    expect(w.reload).toBe(false)
    expect(isNoop({ ...op, after: op.before })).toBe(true)
    expect(
      isNoop({ kind: 'visibility', sectionId: 'x', label: '', before: true, after: true })
    ).toBe(true)
  })

  it('단축키 규칙', () => {
    const k = (init: Partial<KeyboardEvent>) =>
      designKeyOf({
        key: '',
        metaKey: false,
        ctrlKey: false,
        shiftKey: false,
        altKey: false,
        ...init,
      })
    expect(k({ key: 'z', ctrlKey: true })).toBe('undo')
    expect(k({ key: 'z', metaKey: true, shiftKey: true })).toBe('redo')
    expect(k({ key: 'ArrowDown', altKey: true })).toBe('down')
    expect(k({ key: 'Delete' })).toBe('delete')
    expect(k({ key: 'x' })).toBeNull()
  })
})

describe('디자인 편집기 ③ 자동저장 · 상태 줄 · 되돌리기 · 이탈 경고 · 키보드 (T-271, PM-03)', () => {
  const ready = async (path = '/admin/pages/about/design') => {
    const router = renderAt(path)
    const frame = await canvas()
    fromCanvas(frame, designMessage('ready'))
    return { frame, router }
  }
  const tree = () => screen.getByRole('tree', { name: '페이지 구조' })
  const batches = () =>
    requests
      .filter((r) => r.url === '/v1/edit/batch-save')
      .map((r) => (r.body as { changes: unknown[] }).changes)
  const saved = () => screen.findByText('저장됨', {}, { timeout: 3000 })

  it('상태 줄 — 저장 기다리는 중 → 저장됨, 초안 버전 · 변경 내역', async () => {
    const user = userEvent.setup()
    const { frame } = await ready()
    expect(screen.getByText('저장됨')).toBeInTheDocument()
    // 상단 저장 상태를 누르면 초안 버전 · 변경 내역 (T-376)
    await user.click(screen.getByRole('button', { name: '변경 내역 0' }))
    expect(
      within(screen.getByRole('dialog', { name: '변경 내역' })).getByText('마지막 버전 7'),
    ).toBeInTheDocument()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog', { name: '변경 내역' })).toBeNull()
    fromCanvas(frame, designMessage('edit', 'hero', 'main_title', { value: '새 제목' }))
    expect(screen.getByText('저장 기다리는 중 (1)')).toBeInTheDocument()
    await saved()
    await user.click(screen.getByRole('button', { name: '변경 내역 1' }))
    expect(
      within(screen.getByRole('dialog', { name: '변경 내역' })).getByText(
        '메인 배너 · 메인 제목 고침'
      )
    ).toBeInTheDocument()
  })

  it('1초 안에 고치고 되돌리면 원래 값 하나만 저장 — 다시 실행하면 새 값', async () => {
    const user = userEvent.setup()
    const { frame } = await ready()
    fromCanvas(frame, designMessage('edit', 'hero', 'main_title', { value: '새 제목' }))
    const undo = screen.getByRole('button', { name: '되돌리기' })
    expect(undo).toBeEnabled()
    await user.click(undo)
    expect(screen.getByRole('button', { name: '되돌리기' })).toBeDisabled()
    await saved()
    expect(batches()).toEqual([[{ section_id: 'hero', field: 'main_title', value: '안녕하세요' }]])
    await user.click(screen.getByRole('button', { name: '다시 실행' }))
    await waitFor(() => expect(batches()).toHaveLength(2), { timeout: 3000 })
    expect(batches()[1]).toEqual([{ section_id: 'hero', field: 'main_title', value: '새 제목' }])
  })

  it('저장 실패 → [다시 시도] 로 저장, 실패하는 동안 변경은 남아 있다', async () => {
    const user = userEvent.setup()
    let fail = true
    server.use(
      http.post(`${BASE}/v1/edit/batch-save`, async ({ request }) => {
        const body = await request.json()
        if (fail)
          return HttpResponse.json(
            { success: false, error: { code: 'INTERNAL_ERROR' } },
            { status: 500 }
          )
        requests.push({ method: 'POST', url: '/v1/edit/batch-save', body })
        return HttpResponse.json({
          success: true,
          data: { saved_count: 1, failed_count: 0, cache_purged: true },
        })
      })
    )
    const { frame } = await ready()
    fromCanvas(frame, designMessage('edit', 'hero', 'main_title', { value: '새 제목' }))
    await screen.findByRole('button', { name: '다시 시도' }, { timeout: 3000 })
    fail = false
    await user.click(screen.getByRole('button', { name: '다시 시도' }))
    await saved()
    expect(batches()).toEqual([[{ section_id: 'hero', field: 'main_title', value: '새 제목' }]])
  })

  it('단축키 — Ctrl+Z · Shift 되돌리기/다시 실행, 캔버스에서 온 키도 같게, 입력칸 안은 무시', async () => {
    const user = userEvent.setup()
    const { frame } = await ready()
    fromCanvas(frame, designMessage('edit', 'hero', 'main_title', { value: '새 제목' }))
    await user.keyboard('{Control>}z{/Control}')
    expect(useDesignSessionStore.getState().future).toHaveLength(1)
    fromCanvas(frame, designMessage('key', null, null, { value: 'redo' }))
    expect(useDesignSessionStore.getState().past).toHaveLength(1)
    // 속성 폼 입력칸 안에서는 브라우저 되돌리기 그대로
    await user.click(within(tree()).getByRole('button', { name: /^메인 배너$/ }))
    // 폼은 서버 값(테스트 서버는 늘 처음 값)
    const input = await screen.findByDisplayValue('안녕하세요')
    await user.click(input)
    await user.keyboard('{Control>}z{/Control}')
    expect(useDesignSessionStore.getState().past).toHaveLength(1)
  })

  it('Alt+↓ 고른 섹션 아래로, Delete 는 확인 창, Esc 는 페이지 선택', async () => {
    const user = userEvent.setup()
    await ready()
    await user.click(within(tree()).getByRole('button', { name: /^메인 배너$/ }))
    await user.keyboard('{Alt>}{ArrowDown}{/Alt}')
    await waitFor(
      () =>
        expect(requests.find((r) => r.method === 'PUT')?.body).toEqual({
          items: [
            { id: 'intro', parent_section_id: null },
            { id: 'hero', parent_section_id: null },
          ],
        }),
      { timeout: 3000 }
    )
    await saved()
    act(() => {
      ;(document.activeElement as HTMLElement | null)?.blur()
    })
    await user.keyboard('{Delete}')
    expect(await screen.findByRole('dialog', { name: '섹션을 삭제할까요?' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: '취소' }))
    await user.keyboard('{Escape}')
    expect(useDesignStore.getState().selection).toEqual(PAGE_SELECTION)
  })

  it('보기 전용은 단축키 · 되돌리기로 바꾸지 못한다', async () => {
    useAuthStore.setState({ user: { role: 'TENANT_VIEWER' }, tenantSlug: 'hana' } as never)
    const user = userEvent.setup()
    await ready()
    await user.click(within(tree()).getByRole('button', { name: /^메인 배너$/ }))
    await user.keyboard('{Alt>}{ArrowDown}{/Alt}')
    expect(useDesignSessionStore.getState().past).toHaveLength(0)
    expect(screen.getByRole('button', { name: '되돌리기' })).toBeDisabled()
  })

  it('저장 안 된 변경이 있으면 [뒤로]에서 묻는다 — 머무르기 · 저장하고 나가기', async () => {
    const user = userEvent.setup()
    const { frame, router } = await ready()
    fromCanvas(frame, designMessage('edit', 'hero', 'main_title', { value: '새 제목' }))
    await pickMenu(user, '메뉴', '관리자 화면으로 돌아가기')
    const dialog = await screen.findByRole('dialog', { name: '저장되지 않은 변경이 있어요' })
    await user.click(within(dialog).getByRole('button', { name: '머무르기' }))
    expect(router.state.location.pathname).toBe('/admin/pages/about/design')
    await pickMenu(user, '메뉴', '관리자 화면으로 돌아가기')
    await user.click(await screen.findByRole('button', { name: '저장하고 나가기' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/admin/pages/about'))
    expect(batches()).toEqual([[{ section_id: 'hero', field: 'main_title', value: '새 제목' }]])
  }, 15000) // 위 막대 펼침을 여러 번 — CI 에서 5초를 넘기기도 한다

  it('저장 안 된 변경이 있으면 창 닫기 · 새로고침도 경고', async () => {
    const { frame } = await ready()
    const quiet = new Event('beforeunload', { cancelable: true })
    window.dispatchEvent(quiet)
    expect(quiet.defaultPrevented).toBe(false)
    fromCanvas(frame, designMessage('edit', 'hero', 'main_title', { value: '새 제목' }))
    const warn = new Event('beforeunload', { cancelable: true })
    window.dispatchEvent(warn)
    expect(warn.defaultPrevented).toBe(true)
  })

  it('속성 폼 저장도 되돌리기 기록에, 복제하면 기록을 비운다', async () => {
    const user = userEvent.setup()
    await ready()
    await user.click(within(tree()).getByRole('button', { name: /^메인 배너$/ }))
    const input = await screen.findByDisplayValue('안녕하세요')
    await user.clear(input)
    await user.type(input, '폼에서 고침')
    await user.click(screen.getByRole('button', { name: /저장/ }))
    await waitFor(() => expect(screen.getByRole('button', { name: '되돌리기' })).toBeEnabled())
    expect(useDesignSessionStore.getState().past[0].op.label).toBe('메인 배너 폼 저장')
    await user.click(within(tree()).getByRole('button', { name: '메인 배너 메뉴' }))
    await user.click(screen.getByRole('menuitem', { name: '복제' }))
    await waitFor(() => expect(useDesignSessionStore.getState().past).toHaveLength(0))
  })
})

describe('속성 폼이 서버 값을 따라간다 (T-271)', () => {
  it('캔버스에서 고쳐 저장되면 열린 폼도 새 값 — 예전 값으로 덮어쓰지 않게', async () => {
    const user = userEvent.setup()
    let title = '안녕하세요'
    server.use(
      http.get(`${BASE}/v1/sections/:id`, ({ params }) =>
        HttpResponse.json({
          success: true,
          data:
            params.id === 'intro'
              ? INTRO
              : { ...HERO, settings: [setting('main_title', title), setting('sub_copy', '소개')] },
        })
      ),
      http.post(`${BASE}/v1/edit/batch-save`, async () => {
        title = '캔버스에서'
        return HttpResponse.json({
          success: true,
          data: { saved_count: 1, failed_count: 0, cache_purged: true },
        })
      })
    )
    renderAt('/admin/pages/about/design')
    const frame = await canvas()
    fromCanvas(frame, designMessage('ready'))
    await user.click(within(screen.getByRole('tree')).getByRole('button', { name: /^메인 배너$/ }))
    expect(await screen.findByDisplayValue('안녕하세요')).toBeInTheDocument()
    fromCanvas(frame, designMessage('edit', 'hero', 'main_title', { value: '캔버스에서' }))
    expect(await screen.findByDisplayValue('캔버스에서', {}, { timeout: 3000 })).toBeInTheDocument()
  })
})

describe('디자인 탭 · 기기별 스타일 도우미 (T-272)', () => {
  it('태블릿은 PC, 휴대폰은 태블릿 → PC 값을 따른다', () => {
    const style = { pc: { paddingTop: 40, gap: 8 }, tablet: { paddingTop: 20 } }
    expect(effectiveValue(style, 'pc', 'paddingTop')).toEqual({ value: 40, from: 'pc' })
    expect(effectiveValue(style, 'tablet', 'paddingTop')).toEqual({ value: 20, from: 'tablet' })
    expect(effectiveValue(style, 'mobile', 'paddingTop')).toEqual({ value: 20, from: 'tablet' })
    expect(effectiveValue(style, 'mobile', 'gap')).toEqual({ value: 8, from: 'pc' })
    expect(effectiveValue(style, 'mobile', 'columns')).toEqual({ value: undefined, from: null })
  })

  it('값 바꾸기 · 지우기 — 빈 기기는 뺀다', () => {
    const a = setStyleValue({}, 'mobile', 'hidden', true)
    expect(a).toEqual({ mobile: { hidden: true } })
    expect(setStyleValue(a, 'mobile', 'hidden', undefined)).toEqual({})
    expect(setStyleValue({ pc: { gap: 1 } }, 'pc', 'gap', Number.NaN)).toEqual({})
  })

  it('칸 범위 · 형식 검사, 섹션 종류별 칸', () => {
    const field = (key: string) => STYLE_FIELDS.find((f) => f.key === key)!
    expect(styleValueError(field('paddingTop'), '300')).toMatch(/0~240px/)
    expect(styleValueError(field('paddingTop'), '30')).toBeUndefined()
    expect(styleValueError(field('bgColor'), 'red')).toMatch(/#RRGGBB/)
    expect(styleValueError(field('bgImage'), 'javascript:x')).toMatch(/사진 주소/)
    expect(styleValueError(field('bgImage'), '/media/a.png')).toBeUndefined()
    expect(styleValueError(field('bgImage'), '/a;b')).toMatch(/사진 주소/)
    expect(styleValueError(field('bgImage'), '/a\\b')).toMatch(/사진 주소/)
    const codeKeys = fieldsFor('CONTENT_BLOCK', 'pc', 'code').map((f) => f.key)
    expect(codeKeys).toEqual(
      expect.arrayContaining(['columns', 'cardShadow', 'mediaRatio', 'paddingTop'])
    )
    expect(codeKeys).not.toContain('accent')
    expect(codeKeys).not.toContain('faqSingle')
    const keys = (t: string) => fieldsFor(t).map((f) => f.key)
    expect(keys('INTRO')).toContain('mediaPosition')
    expect(keys('INTRO')).not.toContain('columns')
    expect(keys('HERO_BANNER')).toContain('accent')
    expect(keys('SERVICES')).toEqual(expect.arrayContaining(['columns', 'cardShadow']))
  })
})

describe('디자인 탭 (T-272, PM-04)', () => {
  const ready = async () => {
    renderAt('/admin/pages/about/design')
    const frame = await canvas()
    const post = vi.spyOn(frame.contentWindow!, 'postMessage')
    fromCanvas(frame, designMessage('ready'))
    return { frame, post }
  }
  const openDesign = async (user: ReturnType<typeof userEvent.setup>, name: RegExp) => {
    await user.click(within(screen.getByRole('tree')).getByRole('button', { name }))
    await user.click(screen.getByRole('tab', { name: '모양' }))
  }
  const styleWrites = () => requests.filter((r) => r.url.endsWith('/style'))

  it('PC 값을 바꾸면 캔버스에 바로 보내고 1초 뒤 저장, 잇단 입력은 기록 하나', async () => {
    const user = userEvent.setup()
    const { post } = await ready()
    await openDesign(user, /^메인 배너$/)
    const top = screen.getByLabelText('위 여백')
    await user.type(top, '40')
    expect(useDesignSessionStore.getState().past).toHaveLength(1)
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(
        designMessage('style', 'hero', null, { value: JSON.stringify({ pc: { paddingTop: 40 } }) }),
        CLIENT
      )
    )
    await waitFor(() => expect(styleWrites()).toHaveLength(1), { timeout: 3000 })
    expect(styleWrites()[0]).toMatchObject({
      url: '/v1/sections/hero/style',
      body: { style: { pc: { paddingTop: 40 } } },
    })
    // 되돌리면 처음(빈 디자인)으로
    await user.click(screen.getByRole('button', { name: '되돌리기' }))
    await waitFor(() => expect(styleWrites()).toHaveLength(2), { timeout: 3000 })
    expect(styleWrites()[1].body).toEqual({ style: {} })
  })

  it('휴대폰은 PC 값을 따르다가 바꾸면 휴대폰에만, [↺]로 다시 따른다', async () => {
    const user = userEvent.setup()
    sections = [{ ...HERO, style: { pc: { paddingTop: 40 } } }, INTRO]
    await ready()
    await openDesign(user, /^메인 배너$/)
    await user.click(screen.getByRole('radio', { name: '모바일' }))
    expect(screen.getByText(/휴대폰/, { selector: 'span' })).toBeInTheDocument()
    expect(screen.getByLabelText('위 여백')).toHaveValue(40)
    expect(screen.getByText('PC 값 사용 중')).toBeInTheDocument()
    await user.clear(screen.getByLabelText('위 여백'))
    await user.type(screen.getByLabelText('위 여백'), '8')
    await user.click(screen.getByLabelText('이 기기에서 숨기기'))
    await waitFor(() => expect(styleWrites().length).toBeGreaterThan(0), { timeout: 3000 })
    expect(styleWrites().at(-1)!.body).toEqual({
      style: { pc: { paddingTop: 40 }, mobile: { paddingTop: 8, hidden: true } },
    })
    await user.click(screen.getByRole('button', { name: '위 여백 되돌리기' }))
    expect(screen.getByLabelText('위 여백')).toHaveValue(40)
  })

  it('틀린 값은 안내만 하고 저장하지 않는다, 섹션 종류에 맞는 칸만', async () => {
    const user = userEvent.setup()
    await ready()
    await openDesign(user, /^메인 배너$/)
    await user.type(screen.getByLabelText('배경색'), 'red')
    expect(screen.getByText('#RRGGBB 형식으로 넣어 주세요.')).toBeInTheDocument()
    expect(useDesignSessionStore.getState().past).toHaveLength(0)
    expect(screen.getByLabelText('버튼 색')).toBeInTheDocument()
    expect(screen.queryByLabelText('칸 수')).toBeNull()
    await openDesign(user, /^소개\s*숨김$/)
    expect(screen.getByLabelText('사진 위치')).toBeInTheDocument()
  })

  it('코드형 템플릿(T-274)은 목록 · 카드 · 사진 칸도 보이고 해당 요소가 있을 때만 적용된다고 알린다', async () => {
    const user = userEvent.setup()
    templateRenderer = 'code'
    await ready()
    await openDesign(user, /^메인 배너$/)
    expect(await screen.findByText(/그 요소가 있을 때만 적용돼요/)).toBeInTheDocument()
    expect(screen.getByLabelText('칸 수')).toBeInTheDocument()
    expect(screen.getByLabelText('사진 비율')).toBeInTheDocument()
    expect(screen.queryByLabelText('버튼 색')).toBeNull()
    expect(screen.queryByText(/다음 업데이트/)).toBeNull()
  })

  it('보기 전용은 디자인 칸이 잠긴다', async () => {
    const user = userEvent.setup()
    useAuthStore.setState({ user: { role: 'TENANT_VIEWER' }, tenantSlug: 'hana' } as never)
    await ready()
    await openDesign(user, /^메인 배너$/)
    expect(screen.getByLabelText('위 여백')).toBeDisabled()
  })
})

describe('발행 · 발행 취소 · 발행 이력 (T-275, PM-06)', () => {
  const ready = async () => {
    renderAt('/admin/pages/about/design')
    const frame = await canvas()
    fromCanvas(frame, designMessage('ready'))
    return frame
  }

  it('[발행]은 기다리던 변경을 먼저 저장하고 그 페이지를 발행한다', async () => {
    const user = userEvent.setup()
    const frame = await ready()
    fromCanvas(frame, designMessage('edit', 'hero', 'main_title', { value: '새 제목' }))
    await user.click(screen.getByRole('button', { name: /^발행(?! 이력| 더 보기)/ }))
    await waitFor(() =>
      expect(toastSuccess).toHaveBeenCalledWith('발행했습니다. 홈페이지에 반영됐어요.')
    )
    const order = requests.map((r) => r.url)
    expect(order.indexOf('/v1/edit/batch-save')).toBeLessThan(order.indexOf('/v1/pages/publish'))
    expect(requests.find((r) => r.url === '/v1/pages/publish')?.body).toEqual({
      page_keys: ['about'],
    })
  })

  it('발행 이력 — 누가 · 버전 · 메모, 이전 발행본으로 · 비공개', async () => {
    const user = userEvent.setup()
    PAGE.publish_status = 'published'
    await ready()
    await pickMenu(user, '기록', '발행 이력')
    const dialog = await screen.findByRole('dialog', { name: '회사 소개 발행 이력' })
    expect(await within(dialog).findByText('버전 3 발행')).toBeInTheDocument()
    expect(within(dialog).getByText('a@b.c')).toBeInTheDocument()
    expect(within(dialog).getByText('자동 · 자동 발행')).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: '이전 발행본으로 되돌리기' }))
    await waitFor(() => expect(toastSuccess).toHaveBeenCalledWith('이전 발행본으로 되돌렸어요.'))
    await user.click(within(dialog).getByRole('button', { name: '비공개로 (발행 취소)' }))
    await waitFor(() =>
      expect(requests.filter((r) => r.url.endsWith('/unpublish')).map((r) => r.body)).toEqual([
        { mode: 'previous' },
        { mode: 'hide' },
      ])
    )
    PAGE.publish_status = 'none'
  })

  it('자동저장 뒤 페이지 목록을 다시 읽어 발행 상태가 바뀐다', async () => {
    let listCalls = 0
    server.use(
      http.get(`${BASE}/v1/pages`, () => {
        listCalls += 1
        return HttpResponse.json({
          success: true,
          data: {
            enabled: true,
            pages: [{ ...PAGE, publish_status: listCalls > 1 ? 'changed' : 'published' }],
            trash: [],
            limits: { plan: 'STANDARD', limit: 10, used: 1, can_create: true, reason: null },
          },
        })
      })
    )
    const frame = await ready()
    expect(screen.getByText('발행됨')).toBeInTheDocument()
    fromCanvas(frame, designMessage('edit', 'hero', 'main_title', { value: '새 제목' }))
    expect(await screen.findByText(/발행 뒤 바뀜/, {}, { timeout: 3000 })).toBeInTheDocument()
  })

  it('상태 줄에 발행 상태 — 발행 뒤 바뀌면 알림', async () => {
    PAGE.publish_status = 'changed'
    await ready()
    expect(screen.getByText('발행 뒤 바뀜')).toBeInTheDocument()
    await userEvent.setup().click(screen.getByRole('button', { name: /^변경 내역/ }))
    expect(screen.getByText(/발행 뒤 바뀜 — \[발행\]해야 홈페이지에 보여요/)).toBeInTheDocument()
    PAGE.publish_status = 'none'
  })

  it('발행 전 검사 — 경고만 있으면 확인 뒤 [그래도 발행] (T-276)', async () => {
    const user = userEvent.setup()
    checkResult = {
      errors: [],
      warnings: [
        {
          level: 'warning',
          code: 'ALT_MISSING',
          message: '사진 대체 텍스트(설명)가 비었어요.',
          page_key: 'about',
          section_id: 'hero',
          section_label: '메인 배너',
          field_key: 'cards',
        },
      ],
    }
    await ready()
    await user.click(screen.getByRole('button', { name: /^발행(?! 이력| 더 보기)/ }))
    const dialog = await screen.findByRole('dialog', { name: '회사 소개 발행 전 검사' })
    expect(within(dialog).getByText('사진 대체 텍스트(설명)가 비었어요.')).toBeInTheDocument()
    // 스튜디오에서는 [고치기]가 다른 화면으로 가지 않고 그 블록을 고른다 (T-396b)
    expect(within(dialog).getByRole('button', { name: '고치기' })).toBeInTheDocument()
    expect(requests.some((r) => r.url === '/v1/pages/publish')).toBe(false)
    await user.click(within(dialog).getByRole('button', { name: '그래도 발행' }))
    await waitFor(() =>
      expect(toastSuccess).toHaveBeenCalledWith('발행했습니다. 홈페이지에 반영됐어요.')
    )
    expect(requests.map((r) => r.url).filter((u) => u.includes('publish'))).toEqual([
      '/v1/pages/p-about/publish-check',
      '/v1/pages/publish',
    ])
  })

  it('발행 전 검사 — 오류가 있으면 발행하지 않는다 (T-276)', async () => {
    const user = userEvent.setup()
    checkResult = {
      errors: [
        {
          level: 'error',
          code: 'REQUIRED_EMPTY',
          message: '꼭 필요한 칸이 비었어요: 제목',
          page_key: 'about',
          section_id: 'hero',
          section_label: '메인 배너',
          field_key: 'main_title',
        },
      ],
      warnings: [],
    }
    await ready()
    await user.click(screen.getByRole('button', { name: /^발행(?! 이력| 더 보기)/ }))
    const dialog = await screen.findByRole('dialog', { name: '회사 소개 발행 전 검사' })
    expect(within(dialog).getByText('고쳐야 발행할 수 있는 문제가 1개 있어요.')).toBeInTheDocument()
    expect(within(dialog).queryByRole('button', { name: '그래도 발행' })).toBeNull()
    await user.click(within(dialog).getByRole('button', { name: '확인' }))
    expect(requests.some((r) => r.url === '/v1/pages/publish')).toBe(false)
  })

  it('[기록 ▾] 버전은 버전 비교 화면으로 (T-276 → T-405c)', async () => {
    const router = renderAt('/admin/pages/about/design')
    fromCanvas(await canvas(), designMessage('ready'))
    await pickMenu(userEvent.setup(), '기록', /^버전/)
    await waitFor(() => expect(router.state.location.pathname).toBe('/admin/pages/about/versions'))
  }, 15000) // 위 막대 펼침을 여러 번 — CI 에서 5초를 넘기기도 한다

  it('보기 전용은 [발행]이 없고 이력만 본다', async () => {
    useAuthStore.setState({ user: { role: 'TENANT_VIEWER' }, tenantSlug: 'hana' } as never)
    await ready()
    expect(screen.queryByRole('button', { name: /^발행$/ })).toBeNull()
    expect(screen.queryByRole('button', { name: '발행 더 보기' })).toBeNull()
    await pickMenu(userEvent.setup(), '기록', '발행 이력')
    expect(await screen.findByRole('dialog', { name: '회사 소개 발행 이력' })).toBeInTheDocument()
  })
})

describe('스튜디오 틀 (T-376, 스튜디오 기획 3장)', () => {
  const ready = async () => {
    renderAt('/admin/pages/about/design')
    const frame = await canvas()
    fromCanvas(frame, designMessage('ready'))
    return frame
  }
  const world = () => screen.getByTestId('canvas-world')
  const zoomText = () => screen.getByTestId('canvas-zoom').textContent

  it('[나란히] — PC · 모바일 두 화면, 누른 화면이 고치는 기기 · 다른 화면은 선택을 따라온다', async () => {
    const user = userEvent.setup()
    await ready()
    await user.click(screen.getByRole('radio', { name: 'PC · 모바일 나란히' }))
    const pc = (await screen.findByTitle('회사 소개 편집 화면 (PC)')) as HTMLIFrameElement
    const mobile = screen.getByTitle('회사 소개 편집 화면 (모바일)') as HTMLIFrameElement
    expect(pc).toHaveAttribute('data-device-width', '1440')
    expect(mobile).toHaveAttribute('data-device-width', '390')
    expect(pc.getAttribute('src')).toBe(mobile.getAttribute('src'))
    fromCanvas(pc, designMessage('ready'))
    fromCanvas(mobile, designMessage('ready'))
    const toPc = vi.spyOn(pc.contentWindow!, 'postMessage')
    const toMobile = vi.spyOn(mobile.contentWindow!, 'postMessage')

    fromCanvas(mobile, designMessage('select', 'hero', 'main_title'))
    expect(await screen.findByText('선택한 요소: 메인 제목')).toBeInTheDocument()
    expect(useDesignStore.getState().device).toBe('mobile')
    // 누른 모바일 화면으로는 되돌려 보내지 않고, PC 화면에는 같은 선택을
    expect(toPc).toHaveBeenLastCalledWith(designMessage('select', 'hero', 'main_title'), CLIENT)
    expect(toMobile).not.toHaveBeenCalledWith(designMessage('select', 'hero', 'main_title'), CLIENT)

    // 화면 이름을 누르면 그 기기로
    await user.click(screen.getByRole('button', { name: /^PC — 회사 소개/ }))
    expect(useDesignStore.getState().device).toBe('pc')
    // 한 화면으로 돌아가면 그 기기만
    await user.click(screen.getByRole('radio', { name: '모바일' }))
    expect(screen.queryByTitle('회사 소개 편집 화면 (PC)')).toBeNull()
    expect(await canvas()).toHaveAttribute('data-device-width', '390')
  })

  it('확대 상자 — [+] [−] · 누르면 맞춤, ⌘+ · ⌘− · ⌘0', async () => {
    const user = userEvent.setup()
    await ready()
    // 자리를 모르는 테스트 화면에서는 맞춤이 100%
    expect(zoomText()).toBe('100%')
    await user.click(screen.getByRole('button', { name: '확대' }))
    expect(zoomText()).toBe('125%')
    expect(world().style.transform).toContain('scale(1.25)')
    await user.click(screen.getByRole('button', { name: '축소' }))
    await user.click(screen.getByRole('button', { name: '축소' }))
    expect(zoomText()).toBe('80%')
    await user.click(screen.getByRole('button', { name: /% — 화면에 맞추기$/ }))
    expect(zoomText()).toBe('100%')

    fireEvent.keyDown(window, { key: '=', metaKey: true })
    expect(zoomText()).toBe('125%')
    fireEvent.keyDown(window, { key: '-', ctrlKey: true })
    fireEvent.keyDown(window, { key: '-', ctrlKey: true })
    expect(zoomText()).toBe('80%')
    fireEvent.keyDown(window, { key: '0', metaKey: true })
    expect(zoomText()).toBe('100%')
    // 200% 보다 크게는 안 된다
    for (let i = 0; i < 8; i += 1) fireEvent.keyDown(window, { key: '+', metaKey: true })
    expect(zoomText()).toBe('200%')
  })

  it('화면 이동 — [이동] 도구 · H · Space 를 누른 채 끌면 옮겨지고, V 로 고르기', async () => {
    const user = userEvent.setup()
    await ready()
    expect(screen.queryByTestId('pan-layer')).toBeNull()
    await user.click(screen.getByRole('button', { name: '화면 이동' }))
    expect(screen.getByRole('button', { name: '화면 이동' })).toHaveAttribute('aria-pressed', 'true')
    const before = world().style.transform
    const layer = screen.getByTestId('pan-layer')
    fireEvent.pointerDown(layer, { clientX: 100, clientY: 100, pointerId: 1 })
    fireEvent.pointerMove(layer, { clientX: 160, clientY: 130, pointerId: 1 })
    fireEvent.pointerUp(layer, { pointerId: 1 })
    expect(world().style.transform).not.toBe(before)
    expect(world().style.transform).toContain('translate(60px, 106px)')

    fireEvent.keyDown(window, { key: 'v' })
    expect(screen.queryByTestId('pan-layer')).toBeNull()
    fireEvent.keyDown(window, { key: 'h' })
    expect(screen.getByTestId('pan-layer')).toBeInTheDocument()
    fireEvent.keyDown(window, { key: 'v' })
    // Space 는 누르는 동안만
    fireEvent.keyDown(window, { key: ' ' })
    expect(screen.getByTestId('pan-layer')).toBeInTheDocument()
    fireEvent.keyUp(window, { key: ' ' })
    expect(screen.queryByTestId('pan-layer')).toBeNull()
  })

  it('글자를 치는 곳에서는 캔버스 단축키를 쓰지 않는다', async () => {
    const user = userEvent.setup()
    await ready()
    await user.click(within(screen.getByRole('tree')).getByRole('button', { name: /^메인 배너$/ }))
    const input = await screen.findByDisplayValue('안녕하세요')
    fireEvent.keyDown(input, { key: 'h' })
    fireEvent.keyDown(input, { key: ' ' })
    expect(screen.queryByTestId('pan-layer')).toBeNull()
  })

  it('아래 도구 막대 [블록] · B 는 블록 추가 창, 추가할 수 없으면 버튼이 없다', async () => {
    const user = userEvent.setup()
    await ready()
    const toolbar = screen.getByRole('toolbar', { name: '캔버스 도구' })
    await user.click(await within(toolbar).findByRole('button', { name: '블록' }))
    expect(await screen.findByRole('dialog')).toBeInTheDocument()
    cleanup()

    limits = { ...limits, can_add: false }
    await ready()
    expect(within(screen.getByRole('toolbar', { name: '캔버스 도구' })).queryByRole('button', { name: '블록' })).toBeNull()
  })

  it('B 단축키도 블록 추가 창', async () => {
    await ready()
    await within(screen.getByRole('toolbar', { name: '캔버스 도구' })).findByRole('button', { name: '블록' })
    fireEvent.keyDown(window, { key: 'b' })
    expect(await screen.findByRole('dialog')).toBeInTheDocument()
  })

  it('[미리보기] — 화면 전체가 미리보기로, 기기 바꾸기 · Esc 로 돌아오면 고르던 블록 그대로', async () => {
    const user = userEvent.setup()
    await ready()
    await user.click(within(screen.getByRole('tree')).getByRole('button', { name: /^메인 배너$/ }))
    await user.click(screen.getByRole('button', { name: '미리보기' }))
    const preview = await screen.findByRole('dialog', { name: '회사 소개 미리보기' })
    const frame = (await within(preview).findByTitle('회사 소개 미리보기 (PC)')) as HTMLIFrameElement
    // 배너 · 선택 연결 없는 공개 전 주소
    expect(frame.getAttribute('src')).toBe(`${CLIENT}/hana/preview?draft=tok2&page=about`)
    expect(within(preview).getByRole('link', { name: /새 탭/ })).toHaveAttribute(
      'href',
      `${CLIENT}/hana/preview?draft=tok2&page=about`,
    )

    await user.click(within(preview).getByRole('radio', { name: '모바일' }))
    const phone = within(preview).getByTitle('회사 소개 미리보기 (모바일)')
    expect(phone).toHaveAttribute('data-device', 'mobile')
    expect(phone).toHaveStyle({ width: '390px', height: '844px' })
    expect(within(preview).getByRole('link', { name: /새 탭/ }).getAttribute('href')).toContain('&device=mobile')

    // 미리보기 중에는 편집 단축키를 막는다 — Delete 로 지우기 창이 안 뜬다
    fireEvent.keyDown(window, { key: 'Delete' })
    expect(screen.queryByRole('dialog', { name: '섹션을 삭제할까요?' })).toBeNull()

    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog', { name: '회사 소개 미리보기' })).toBeNull()
    expect(useDesignStore.getState().selection.sectionId).toBe('hero')

    // [편집으로 돌아가기]
    await user.click(screen.getByRole('button', { name: '미리보기' }))
    await user.click(await screen.findByRole('button', { name: '편집으로 돌아가기' }))
    expect(screen.queryByRole('dialog', { name: '회사 소개 미리보기' })).toBeNull()
  }, 15000)
  it('[나란히]에서 미리보기는 지금 고치던 기기로 연다', async () => {
    const user = userEvent.setup()
    await ready()
    await user.click(screen.getByRole('radio', { name: 'PC · 모바일 나란히' }))
    await user.click(await screen.findByRole('button', { name: /^모바일 — 회사 소개/ }))
    await user.click(screen.getByRole('button', { name: '미리보기' }))
    expect(
      await screen.findByTitle('회사 소개 미리보기 (모바일)'),
    ).toBeInTheDocument()
  })

  it('오른쪽은 디자인만 — 섹션 폼을 고친 채 페이지 설정 창을 열어도 입력은 그대로 (T-405c)', async () => {
    const user = userEvent.setup()
    await ready()
    expect(screen.queryByRole('tab', { name: '페이지' })).toBeNull()
    await user.click(within(screen.getByRole('tree')).getByRole('button', { name: /^메인 배너$/ }))
    const input = await screen.findByDisplayValue('안녕하세요')
    await user.clear(input)
    await user.type(input, '새 문구')
    await pickMenu(user, '메뉴', '회사 소개 페이지 설정')
    expect(await screen.findByRole('dialog', { name: '회사 소개 페이지 설정' })).toBeInTheDocument()
    expect(screen.queryByText('저장하지 않은 입력이 있어요')).toBeNull()
    expect(screen.getByDisplayValue('새 문구')).toBeInTheDocument()
  })
})

describe('왼쪽 메뉴 · 페이지 · AI (T-377, 스튜디오 기획 3장 · 목업)', () => {
  const node = (id: string, label: string, target: string, over: Partial<MenuNode> = {}): MenuNode => ({
    id,
    label,
    type: 'page',
    target,
    new_window: false,
    visible: true,
    children: [],
    ...over,
  })
  const pageOf = (key: string, title: string, over: Partial<Page> = {}): Page => ({
    ...PAGE,
    id: `p-${key.replace('/', '-')}`,
    page_key: key,
    title,
    slug: key.split('/').pop() ?? key,
    ...over,
  })
  let menuNodes: MenuNode[]
  let menuSaved: boolean
  let puts: MenuNode[][]
  let pagesList: Page[]
  let canCreate: boolean
  let customPages: boolean

  beforeEach(() => {
    menuNodes = [
      node('n-about', '회사 소개', 'about'),
      node('n-services', '서비스', 'services', { children: [node('n-team', '팀', 'services/team')] }),
      { ...node('n-news', '소식', 'b1'), type: 'board' },
    ]
    menuSaved = true
    puts = []
    canCreate = true
    customPages = true
    pagesList = [
      pageOf('home', '홈', { origin: 'TEMPLATE' }),
      PAGE,
      pageOf('services', '서비스'),
      pageOf('services/team', '팀', { parent_key: 'services' }),
      pageOf('event', '이벤트', { show_in_menu: false }),
    ]
    const menuBody = () => ({
      mode: 'code',
      reorderable: true,
      saved: menuSaved,
      max_depth: 3,
      nodes: menuNodes,
      pages: [],
      boards: [],
      items: [],
    })
    server.use(
      http.get(`${BASE}/v1/pages`, () =>
        HttpResponse.json({
          success: true,
          data: {
            enabled: customPages,
            pages: pagesList,
            trash: [],
            limits: { plan: 'STANDARD', limit: 10, used: 4, can_create: canCreate, reason: null },
          },
        }),
      ),
      http.get(`${BASE}/v1/site-settings/menu`, () => HttpResponse.json({ success: true, data: menuBody() })),
      http.put(`${BASE}/v1/site-settings/menu`, async ({ request }) => {
        const body = (await request.json()) as { nodes: MenuNode[] }
        puts.push(body.nodes)
        menuNodes = body.nodes
        menuSaved = true
        return HttpResponse.json({ success: true, data: menuBody() })
      }),
      http.post(`${BASE}/v1/pages`, async ({ request }) => {
        const body = (await request.json()) as { title: string; page_key: string }
        requests.push({ method: 'POST', url: '/v1/pages', body })
        const created = pageOf(body.page_key, body.title)
        pagesList = [...pagesList, created]
        return HttpResponse.json({ success: true, data: created }, { status: 201 })
      }),
      http.patch(`${BASE}/v1/pages/:id`, async ({ request, params }) => {
        const body = (await request.json()) as Partial<Page>
        requests.push({ method: 'PATCH', url: `/v1/pages/${params.id}`, body })
        const saved = { ...PAGE, ...body }
        return HttpResponse.json({ success: true, data: saved })
      }),
      http.get(`${BASE}/v1/pages/check-key`, () =>
        HttpResponse.json({ success: true, data: { available: true, reason: null } }),
      ),
      http.get(`${BASE}/v1/ai/usage`, () =>
        HttpResponse.json({
          success: true,
          data: {
            plan_type: 'STANDARD',
            copy_suggest: { used: 2, limit: 20, remaining: 18, exceeded: false, supported: true },
            chat_edit: { used: 0, limit: 0, remaining: 0, exceeded: false, supported: false },
            estimated_cost_usd: 0,
          },
        }),
      ),
      http.post(`${BASE}/v1/ai/suggest-copy`, async ({ request }) => {
        requests.push({ method: 'POST', url: '/v1/ai/suggest-copy', body: await request.json() })
        return HttpResponse.json({
          success: true,
          data: { suggestions: ['따뜻한 첫인사', '반가워요, 하나입니다'], tokens_used: 1, usage: {}, prompt_version: 'v1' },
        })
      }),
    )
  })

  const open = async () => {
    const router = renderAt('/admin/pages/about/design')
    const frame = await canvas()
    fromCanvas(frame, designMessage('ready'))
    return { router, frame }
  }
  const rail = () => screen.getByRole('navigation', { name: '스튜디오 메뉴' })
  const openPanel = async (name: string) => {
    const user = userEvent.setup()
    await user.click(within(rail()).getByRole('button', { name }))
    return user
  }
  const pagesTree = () => screen.findByRole('tree', { name: '페이지와 메뉴' })
  /** 왼쪽 [페이지] 줄 ⚙ 로 페이지 설정 창 (T-405c — 예전 오른쪽 [페이지] 탭) */
  const openSettings = async (title = '회사 소개') => {
    const user = await openPanel('페이지')
    await user.click(within(await pagesTree()).getByRole('button', { name: `${title} 페이지 설정` }))
    return screen.findByRole('form', { name: '페이지 설정' })
  }

  it('세로 메뉴 7개 — 처음은 레이어, 같은 메뉴를 다시 누르거나 ✕ 면 닫혀 캔버스가 넓어진다', async () => {
    await open()
    const buttons = within(rail()).getAllByRole('button')
    expect(buttons.map((b) => b.textContent)).toEqual(['페이지', '디자인', '요소', '레이어', '미디어', 'AI', '관리'])
    expect(within(rail()).getByRole('button', { name: '레이어' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('tree', { name: '페이지 구조' })).toBeInTheDocument()

    const user = await openPanel('레이어')
    expect(screen.queryByRole('tree', { name: '페이지 구조' })).toBeNull()
    expect(screen.queryByRole('button', { name: '패널 닫기' })).toBeNull()

    await user.click(within(rail()).getByRole('button', { name: '관리' }))
    const admin = screen.getByRole('region', { name: '관리' })
    expect(within(admin).getByRole('link', { name: /문의/ })).toHaveAttribute('target', '_blank')
    await user.click(within(admin).getByRole('button', { name: '패널 닫기' }))
    expect(screen.queryByRole('region', { name: '관리' })).toBeNull()
  })

  it('레이어를 닫아도 아래 [＋ 블록] · Delete 키가 된다', async () => {
    await open()
    await openPanel('레이어')
    fireEvent.click(within(screen.getByRole('toolbar', { name: '캔버스 도구' })).getByRole('button', { name: '블록' }))
    expect(await screen.findByRole('dialog')).toBeInTheDocument()
  })

  it('[페이지] — 홈 · 메뉴 트리(하위 메뉴 들여쓰기) · 메뉴에 없는 페이지, 누르면 그 페이지를 연다', async () => {
    const { router } = await open()
    await openPanel('페이지')
    const tree = await pagesTree()
    expect(screen.getByText('5개 페이지')).toBeInTheDocument()
    const items = within(tree).getAllByRole('treeitem')
    expect(items.map((i) => i.textContent?.replace(/\s+/g, ''))).toEqual([
      '홈/',
      '회사소개/about',
      '서비스/services',
      '팀/services/team',
      '소식게시판',
    ])
    expect(items[1]).toHaveAttribute('aria-selected', 'true')
    expect(items[3]).toHaveAttribute('aria-level', '2')
    const outside = screen.getByRole('list', { name: '메뉴에 없는 페이지' })
    expect(within(outside).getByText('이벤트')).toBeInTheDocument()

    const user = userEvent.setup()
    await user.click(within(items[2]).getAllByRole('button')[0])
    expect(router.state.location.pathname).toBe('/admin/pages/services/design')
  })

  it('눈 아이콘 · [⋯] 메뉴 — 숨기기, 위 메뉴의 하위로 넣기 · 꺼내기, 메뉴에 없는 페이지 넣기 — 바로 저장', async () => {
    await open()
    const user = await openPanel('페이지')
    const tree = await pagesTree()
    await user.click(within(tree).getByRole('button', { name: '서비스 메뉴에서 숨기기' }))
    await waitFor(() => expect(puts).toHaveLength(1))
    expect(puts[0][1]).toMatchObject({ id: 'n-services', visible: false })
    expect(toastSuccess).toHaveBeenCalledWith('메뉴에서 숨겼어요')

    await user.click(within(tree).getByRole('button', { name: '서비스 메뉴' }))
    await user.click(screen.getByRole('menuitem', { name: '위 메뉴의 하위 메뉴로 넣기' }))
    await waitFor(() => expect(puts).toHaveLength(2))
    expect(puts[1].map((n) => n.id)).toEqual(['n-about', 'n-news'])
    expect(puts[1][0].children.map((n) => n.id)).toEqual(['n-services'])

    await user.click(within(tree).getByRole('button', { name: '서비스 메뉴' }))
    await user.click(screen.getByRole('menuitem', { name: '하위 메뉴에서 꺼내기' }))
    await waitFor(() => expect(puts).toHaveLength(3))
    expect(puts[2].map((n) => n.id)).toEqual(['n-about', 'n-services', 'n-news'])

    await user.click(screen.getByRole('button', { name: '이벤트 메뉴에 보이기' }))
    await waitFor(() => expect(puts).toHaveLength(4))
    expect(puts[3].at(-1)).toMatchObject({ type: 'page', target: 'event', label: '이벤트', visible: true })
  })

  it('이름은 두 번 눌러 바꾸고 Enter 로 저장, Esc 는 취소', async () => {
    await open()
    const user = await openPanel('페이지')
    const tree = await pagesTree()
    await user.dblClick(within(within(tree).getAllByRole('treeitem')[1]).getAllByRole('button')[0])
    const input = screen.getByRole('textbox', { name: '메뉴 이름' })
    await user.clear(input)
    await user.type(input, '우리 회사{Enter}')
    await waitFor(() => expect(puts).toHaveLength(1))
    expect(puts[0][0].label).toBe('우리 회사')
    // 저장이 끝나야 다음 편집 — 저장 중에는 메뉴를 잠근다
    await waitFor(() => expect(toastSuccess).toHaveBeenCalledWith('메뉴 이름을 바꿨어요'))

    await user.dblClick(within(within(tree).getAllByRole('treeitem')[1]).getAllByRole('button')[0])
    await user.type(screen.getByRole('textbox', { name: '메뉴 이름' }), '바뀜{Escape}')
    expect(screen.queryByRole('textbox', { name: '메뉴 이름' })).toBeNull()
    expect(puts).toHaveLength(1)
  })

  it('[＋] — 새 페이지를 바로 만들어 메뉴 끝에 넣고 연다', async () => {
    const { router } = await open()
    const user = await openPanel('페이지')
    await pagesTree()
    await user.click(screen.getByRole('button', { name: '페이지 추가' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/admin/pages/new-page/design'))
    expect(requests.find((r) => r.url === '/v1/pages')?.body).toEqual({
      title: '새 페이지',
      page_key: 'new-page',
      show_in_menu: true,
    })
    await waitFor(() => expect(puts).toHaveLength(1))
    expect(puts[0].at(-1)).toMatchObject({ target: 'new-page', label: '새 페이지' })
  })

  it('보기 전용 · 페이지 추가가 막힌 사업체는 고치는 버튼이 없다', async () => {
    useAuthStore.setState({ user: { role: 'TENANT_VIEWER' }, tenantSlug: 'hana' } as never)
    canCreate = false
    await open()
    await openPanel('페이지')
    const tree = await pagesTree()
    expect(within(tree).queryByRole('button', { name: /메뉴에서 숨기기/ })).toBeNull()
    expect(screen.queryByRole('button', { name: '페이지 추가' })).toBeNull()
    expect(screen.getByText(/보기 전용 계정은 메뉴를 바꿀 수 없어요/)).toBeInTheDocument()
  })

  it('페이지 설정 창 — 이름 · 주소 · 검색 설명을 [저장]으로, 메뉴 보이기는 바로, 주소가 바뀌면 새 주소로', async () => {
    const { router } = await open()
    const user = userEvent.setup()
    const form = await openSettings()
    expect(within(form).queryByRole('button', { name: '저장' })).toBeNull()
    await user.clear(within(form).getByRole('textbox', { name: '페이지 이름' }))
    await user.type(within(form).getByRole('textbox', { name: '페이지 이름' }), '하나 소개')
    await user.type(within(form).getByRole('textbox', { name: '검색 설명' }), '하나를 소개해요')
    expect(within(form).getByLabelText('검색 결과 미리 보기')).toHaveTextContent('하나 소개')
    await user.click(within(form).getByRole('button', { name: '저장' }))
    await waitFor(() =>
      expect(requests.find((r) => r.method === 'PATCH' && r.url === '/v1/pages/p-about')?.body).toEqual({
        title: '하나 소개',
        seo_description: '하나를 소개해요',
      }),
    )

    // 메뉴 보이기 — 저장 버튼 없이 메뉴 트리로
    await user.click(screen.getByRole('checkbox', { name: '상단 메뉴에 보이기' }))
    await waitFor(() => expect(puts).toHaveLength(1))
    expect(puts[0][0]).toMatchObject({ id: 'n-about', visible: false })

    const key = screen.getByRole('textbox', { name: /주소/ })
    await user.clear(key)
    await user.type(key, 'company')
    await user.click(within(form).getByRole('button', { name: '저장' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/admin/pages/company/design'))
    // 창은 새 주소 페이지로 그대로 열려 있다
    expect(useDesignStore.getState().pageSettingsFor).toBe('company')
  }, 20000)

  it('페이지 직접 추가가 꺼진 사업체 — 페이지 설정 창은 보기만, 메뉴 보이기는 바꿀 수 있다', async () => {
    customPages = false
    await open()
    const form = await openSettings()
    expect(screen.getByText(/볼 수만 있어요/)).toBeInTheDocument()
    expect(within(form).getByRole('textbox', { name: '페이지 이름' })).toBeDisabled()
    expect(within(form).getByRole('textbox', { name: '검색 제목' })).toBeDisabled()
    expect(screen.queryByRole('link', { name: /고급 설정/ })).toBeNull()
    const user = userEvent.setup()
    await user.click(screen.getByRole('checkbox', { name: '상단 메뉴에 보이기' }))
    await waitFor(() => expect(puts).toHaveLength(1))
  })

  it('페이지 설정 창에서 고친 채 닫으면 먼저 묻는다 — 블록 고르기는 막지 않는다 (T-405c)', async () => {
    await open()
    const user = userEvent.setup()
    const form = await openSettings()
    await user.type(within(form).getByRole('textbox', { name: '검색 제목' }), '제목')
    // 창은 그대로 두고 판에서 블록을 고를 수 있다
    useDesignStore.getState().select({ sectionId: 'hero', field: null }, 'canvas')
    expect(useDesignStore.getState().selection.sectionId).toBe('hero')
    expect(screen.queryByText('저장하지 않은 입력이 있어요')).toBeNull()
    // 닫기 → 묻기 → 머무르기
    await user.click(screen.getByRole('button', { name: '페이지 설정 닫기' }))
    expect(await screen.findByText('저장하지 않은 입력이 있어요')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: '머무르기' }))
    expect(within(form).getByRole('textbox', { name: '검색 제목' })).toHaveValue('제목')
    // 닫기 → 버리기
    await user.click(screen.getByRole('button', { name: '페이지 설정 닫기' }))
    await user.click(await screen.findByRole('button', { name: '저장하지 않고 이동' }))
    await waitFor(() => expect(screen.queryByRole('dialog', { name: '회사 소개 페이지 설정' })).toBeNull())
    expect(useDesignStore.getState().formDirty).toBe(false)
  }, 15000) // 위 막대 펼침을 여러 번 — CI 에서 5초를 넘기기도 한다

  it('⚙ 는 다른 페이지 설정도 연다 — 스튜디오는 지금 페이지 그대로, 블록 수 없음 (T-405c)', async () => {
    const { router } = await open()
    const user = userEvent.setup()
    const form = await openSettings('서비스')
    expect(screen.getByRole('dialog', { name: '서비스 페이지 설정' })).toBeInTheDocument()
    expect(within(form).getByRole('textbox', { name: '페이지 이름' })).toHaveValue('서비스')
    expect(screen.queryByText(/블록 \d+개/)).toBeNull()
    expect(router.state.location.pathname).toBe('/admin/pages/about/design')
    // 같은 ⚙ 를 다시 누르면 닫힌다
    await user.click(within(await pagesTree()).getByRole('button', { name: '서비스 페이지 설정' }))
    await waitFor(() => expect(screen.queryByRole('dialog', { name: '서비스 페이지 설정' })).toBeNull())
  })

  it('[AI] — 블록을 고르고 빠른 요청을 누르면 제안 3개, [적용]은 초안에 넣고 ⌘Z 로 되돌린다', async () => {
    useFeatureStore.setState({ loaded: true, flags: { DRAG_SECTION_ORDER: true, AI_COPY_SUGGEST: true } } as never)
    await open()
    const user = userEvent.setup()
    // 아래 도구 막대 [AI] 도 이 패널을 연다
    await user.click(within(screen.getByRole('toolbar', { name: '캔버스 도구' })).getByRole('button', { name: 'AI' }))
    const panel = screen.getByRole('region', { name: 'AI 편집' })
    expect(within(panel).getByText('무엇을 바꿀까요?')).toBeInTheDocument()
    expect(within(panel).getByRole('button', { name: '따뜻한 말투로' })).toBeDisabled()
    // 블록이 있는 페이지에는 [AI 로 처음부터 만들기] 입구가 없다 (빈 페이지에만, T-395b)
    expect(within(panel).queryByRole('button', { name: 'AI 로 처음부터 만들기' })).not.toBeInTheDocument()
    // 블록을 고르기 전에는 페이지 전체 (T-393a)
    expect(within(panel).getByText(/^◎ 페이지 · .* 전체$/)).toBeInTheDocument()
    expect(within(panel).getByRole('button', { name: '이 블록' })).toBeDisabled()

    act(() => useDesignStore.getState().select({ sectionId: 'hero', field: null }, 'canvas'))
    expect(await within(panel).findByText(/이번 달 남은 횟수 18/)).toBeInTheDocument()
    // 블록만 고르면 블록 전체(말로 꾸미기) — 빠른 요청은 첫 문구 칸
    expect(within(panel).getByText(/메인 배너 · 블록 전체/)).toBeInTheDocument()
    await user.click(within(panel).getByRole('button', { name: '따뜻한 말투로' }))
    const list = await within(panel).findByRole('list', { name: '제안 문구' })
    expect(requests.find((r) => r.url === '/v1/ai/suggest-copy')?.body).toEqual({
      section_type: 'HERO_BANNER',
      field: 'main_title',
      current_value: '안녕하세요',
      tone: 'warm',
      count: 3,
    })
    await user.click(within(list).getAllByRole('button', { name: '적용' })[0])
    expect(toastSuccess).toHaveBeenCalledWith('적용했어요 · ⌘Z 로 되돌릴 수 있어요')
    expect(useDesignSessionStore.getState().past.at(-1)?.op).toMatchObject({
      kind: 'fields',
      sectionId: 'hero',
      after: { main_title: { value: '따뜻한 첫인사' } },
    })
  })

  it('[AI] 직접 요청 (T-385) — 칸에 쓰고 Enter 로 보내면 요청 문장이 서버로, Shift+Enter · 한글 조합 중 Enter 는 안 보낸다', async () => {
    useFeatureStore.setState({ loaded: true, flags: { DRAG_SECTION_ORDER: true, AI_COPY_SUGGEST: true } } as never)
    await open()
    const user = userEvent.setup()
    await user.click(within(screen.getByRole('toolbar', { name: '캔버스 도구' })).getByRole('button', { name: 'AI' }))
    const panel = screen.getByRole('region', { name: 'AI 편집' })
    const box = within(panel).getByRole('textbox', { name: 'AI 에게 요청' })
    // 블록을 고르기 전에도 페이지 전체로 쓸 수 있다 (T-393a)
    expect(box).toBeEnabled()
    expect(box).toHaveAttribute('maxlength', '500')

    // 글 칸을 고르면 그 칸의 문구 3개
    act(() => useDesignStore.getState().select({ sectionId: 'hero', field: 'main_title' }, 'canvas'))
    expect(await within(panel).findByText(/메인 배너 › /)).toBeInTheDocument()
    await waitFor(() => expect(box).toBeEnabled())
    expect(within(panel).getByRole('button', { name: '보내기' })).toBeDisabled()

    await user.type(box, '주말 브런치를 강조해서{Shift>}{Enter}{/Shift}짧게')
    expect(box).toHaveValue('주말 브런치를 강조해서\n짧게')
    expect(within(panel).getByLabelText('글자 수')).toHaveTextContent('15/500')
    // 한글 조합 중 Enter — 글자 확정만, 보내지 않는다
    fireEvent.keyDown(box, { key: 'Enter', isComposing: true })
    expect(requests.some((r) => r.url === '/v1/ai/suggest-copy')).toBe(false)

    await user.keyboard('{Enter}')
    const list = await within(panel).findByRole('list', { name: '제안 문구' })
    expect(requests.find((r) => r.url === '/v1/ai/suggest-copy')?.body).toEqual({
      section_type: 'HERO_BANNER',
      field: 'main_title',
      current_value: '안녕하세요',
      tone: 'professional',
      count: 3,
      instruction: '주말 브런치를 강조해서\n짧게',
    })
    // 보낸 요청이 대화에 남고 칸은 비워진다
    expect(within(panel).getByText(/주말 브런치를 강조해서/)).toBeInTheDocument()
    expect(box).toHaveValue('')
    expect(within(panel).queryByLabelText('글자 수')).not.toBeInTheDocument()
    expect(within(list).getAllByRole('button', { name: '적용' })).toHaveLength(2)
  })

  it('[AI] 직접 요청 — 빈칸 · 띄어쓰기만은 보내지 않는다', async () => {
    useFeatureStore.setState({ loaded: true, flags: { DRAG_SECTION_ORDER: true, AI_COPY_SUGGEST: true } } as never)
    await open()
    const user = userEvent.setup()
    await user.click(within(screen.getByRole('toolbar', { name: '캔버스 도구' })).getByRole('button', { name: 'AI' }))
    const panel = screen.getByRole('region', { name: 'AI 편집' })
    act(() => useDesignStore.getState().select({ sectionId: 'hero', field: null }, 'canvas'))
    const box = within(panel).getByRole('textbox', { name: 'AI 에게 요청' })
    await waitFor(() => expect(box).toBeEnabled())
    await user.type(box, '   {Enter}')
    expect(within(panel).getByRole('button', { name: '보내기' })).toBeDisabled()
    expect(requests.some((r) => r.url === '/v1/ai/suggest-copy')).toBe(false)
    expect(within(panel).getByText('무엇을 바꿀까요?')).toBeInTheDocument()
  })

  it('[AI] 말로 꾸미기 (T-392) — 블록을 고르고 요청하면 바뀌는 것 목록 · 미리 보기, 체크를 뺀 줄은 빼고 묶음 하나로 넣는다', async () => {
    useFeatureStore.setState({ loaded: true, flags: { DRAG_SECTION_ORDER: true, AI_COPY_SUGGEST: true } } as never)
    server.use(
      http.post(`${BASE}/v1/ai/studio-edit`, async ({ request }) => {
        requests.push({ method: 'POST', url: '/v1/ai/studio-edit', body: await request.json() })
        return HttpResponse.json({
          success: true,
          data: {
            summary: '휴대폰은 한 줄로, 제목은 짧게 바꿨어요',
            results: [
              {
                index: 0,
                op: 'set_fields',
                ok: true,
                reason: null,
                block: 'b1',
                section_id: 'hero',
                after: { main_title: { value: '반가워요', format: 'plain' } },
              },
              {
                index: 1,
                op: 'set_style',
                ok: true,
                reason: null,
                block: 'b1',
                section_id: 'hero',
                after: { pc: { paddingTop: 80 }, mobile: { textAlign: 'left' } },
              },
              {
                index: 2,
                op: 'publish',
                ok: false,
                reason: '공개은(는) AI 가 하지 않아요. 직접 해 주세요.',
                block: null,
                section_id: null,
                after: null,
              },
            ],
            ok_count: 2,
            rejected_count: 1,
            usage: { used: 3, limit: 20, remaining: 17 },
            prompt_version: 'studio-v1',
          },
        })
      }),
    )
    await open()
    const user = userEvent.setup()
    await user.click(within(screen.getByRole('toolbar', { name: '캔버스 도구' })).getByRole('button', { name: 'AI' }))
    const panel = screen.getByRole('region', { name: 'AI 편집' })
    act(() => useDesignStore.getState().select({ sectionId: 'hero', field: null }, 'canvas'))
    const box = within(panel).getByRole('textbox', { name: 'AI 에게 요청' })
    await waitFor(() => expect(box).toBeEnabled())
    expect(box).toHaveAttribute('placeholder', '예) 휴대폰에서는 한 줄에 하나씩, 사진은 크게')
    const before = useDesignSessionStore.getState().past.length

    await user.type(box, '휴대폰은 왼쪽 정렬, 위 여백 넉넉히{Enter}')
    const list = await within(panel).findByRole('list', { name: '바뀌는 것' })
    expect(requests.find((r) => r.url === '/v1/ai/studio-edit')?.body).toEqual({
      page_id: PAGE.id,
      section_id: 'hero',
      scope: 'block',
      instruction: '휴대폰은 왼쪽 정렬, 위 여백 넉넉히',
    })
    expect(requests.some((r) => r.url === '/v1/ai/suggest-copy')).toBe(false)
    expect(within(panel).getByText('휴대폰은 한 줄로, 제목은 짧게 바꿨어요')).toBeInTheDocument()
    const rows = within(list).getAllByRole('checkbox')
    expect(rows).toHaveLength(3)
    expect(within(list).getByText('메인 제목')).toBeInTheDocument()
    expect(within(list).getByText('PC 위 여백')).toBeInTheDocument()
    expect(within(list).getByText('휴대폰 정렬')).toBeInTheDocument()
    // 전 → 후 (지금 값이 없으면 기본, 휴대폰은 위 기기 값을 따른다)
    expect(list).toHaveTextContent('메인 제목안녕하세요 → 반가워요')
    expect(list).toHaveTextContent('PC 위 여백기본 → 80px')
    expect(list).toHaveTextContent('휴대폰 정렬기본 → 왼쪽')
    // 하지 않은 것은 이유와 함께
    expect(within(within(panel).getByRole('list', { name: '하지 않은 것' })).getByText(/공개은\(는\) AI 가 하지 않아요/)).toBeInTheDocument()

    // 미리 보기 — 캔버스 띠, 기록 · 저장은 아직 없다
    expect(useDesignStore.getState().aiPreview).toBe(true)
    expect(screen.getByText(/AI 제안 미리 보는 중 — 아직 바뀌지 않았어요/)).toBeInTheDocument()
    expect(useDesignSessionStore.getState().past).toHaveLength(before)
    expect(useDesignSessionStore.getState().status).toBe('saved')

    // 정렬 줄은 빼고 적용 — 묶음 하나(⌘Z 한 번)
    await user.click(within(list).getByRole('checkbox', { name: /휴대폰 정렬/ }))
    await user.click(within(panel).getByRole('button', { name: '적용' }))
    expect(toastSuccess).toHaveBeenCalledWith('적용했어요 · ⌘Z 한 번이면 모두 되돌려요')
    expect(useDesignStore.getState().aiPreview).toBe(false)
    const past = useDesignSessionStore.getState().past
    expect(past).toHaveLength(before + 1)
    const op = past.at(-1)?.op as { kind: string; ops: { kind: string; after: unknown }[] }
    expect(op.kind).toBe('batch')
    expect(op.ops.map((o) => o.kind)).toEqual(['style', 'fields'])
    expect(op.ops[0].after).toEqual({ pc: { paddingTop: 80 } })
    expect(op.ops[1].after).toEqual({ main_title: { value: '반가워요', format: 'plain' } })
    expect(within(panel).getByText('적용했어요 · ⌘Z 한 번이면 모두 되돌려요.')).toBeInTheDocument()
    expect(within(panel).queryByRole('button', { name: '적용' })).not.toBeInTheDocument()
  })

  it('[AI] 이 페이지 전체 (T-393a) — 블록 없이 보내면 페이지 범위, 블록 이름별 줄 · 글 미리 보기, 블록 넣기는 알림 [되돌리기]', async () => {
    useFeatureStore.setState({ loaded: true, flags: { DRAG_SECTION_ORDER: true, AI_COPY_SUGGEST: true } } as never)
    toastAction.mockClear()
    const NEW = section('fresh', { label: '새 소개', section_type: 'INTRO', display_order: 2 })
    server.use(
      http.post(`${BASE}/v1/sections`, async ({ request }) => {
        requests.push({ method: 'POST', url: '/v1/sections', body: await request.json() })
        sections = [...sections, NEW]
        return HttpResponse.json({ success: true, data: NEW }, { status: 201 })
      }),
      http.post(`${BASE}/v1/ai/studio-edit`, async ({ request }) => {
        requests.push({ method: 'POST', url: '/v1/ai/studio-edit', body: await request.json() })
        const ok = (index: number, op: string, sectionId: string | null, after: unknown) => ({
          index,
          op,
          ok: true,
          reason: null,
          block: sectionId === 'hero' ? 'b1' : sectionId ? 'b2' : null,
          section_id: sectionId,
          after,
        })
        return HttpResponse.json({
          success: true,
          data: {
            scope: 'page',
            summary: '소개를 맨 위로 올리고 새 소개를 넣었어요',
            results: [
              ok(0, 'set_fields', 'hero', { main_title: { value: '반가워요', format: 'plain' } }),
              ok(1, 'move_block', 'intro', { after_section_id: null }),
              ok(2, 'set_visible', 'hero', { visible: false }),
              ok(3, 'insert_block', null, {
                section_type: 'INTRO',
                variant: null,
                label: '소개',
                saved_design: null,
                after_section_id: 'hero',
                settings: {},
              }),
            ],
            ok_count: 4,
            rejected_count: 0,
            usage: { used: 3, limit: 20, remaining: 17 },
            prompt_version: 'studio-page-v1',
            boards: {},
          },
        })
      }),
    )
    await open()
    const user = userEvent.setup()
    await user.click(within(screen.getByRole('toolbar', { name: '캔버스 도구' })).getByRole('button', { name: 'AI' }))
    const panel = screen.getByRole('region', { name: 'AI 편집' })
    const box = within(panel).getByRole('textbox', { name: 'AI 에게 요청' })
    expect(box.getAttribute('placeholder')).toMatch(/공지사항 최근 글/)
    expect(within(panel).getByRole('button', { name: '이 페이지 전체' })).toHaveAttribute('aria-pressed', 'true')

    await user.type(box, '소개를 맨 위로{Enter}')
    const list = await within(panel).findByRole('list', { name: '바뀌는 것' })
    expect(requests.find((r) => r.url === '/v1/ai/studio-edit')?.body).toEqual({
      page_id: PAGE.id,
      scope: 'page',
      instruction: '소개를 맨 위로',
    })
    // 블록 순서대로 · 블록 이름과 함께, 넣을 블록은 뒤에
    expect(list).toHaveTextContent('메인 배너메인 제목안녕하세요 → 반가워요')
    expect(list).toHaveTextContent('메인 배너보이기보임 → 숨김')
    expect(list).toHaveTextContent('소개순서지금 자리 → 맨 위로')
    expect(list).toHaveTextContent('새 블록‘소개’ 넣기없음 → ‘메인 배너’ 뒤')
    // 글은 캔버스에 글자만 바꿔 보인다
    expect(useDesignStore.getState().textPreview).toEqual([{ sectionId: 'hero', field: 'main_title', value: '반가워요' }])

    // 블록을 고르면 [이 블록]으로 — 다시 [이 페이지 전체]를 누를 수 있다
    act(() => useDesignStore.getState().select({ sectionId: 'hero', field: null }, 'canvas'))
    expect(await within(panel).findByText(/메인 배너 · 블록 전체/)).toBeInTheDocument()
    await user.click(within(panel).getByRole('button', { name: '이 페이지 전체' }))
    expect(within(panel).getByText(/^◎ 페이지 · 회사 소개 전체$/)).toBeInTheDocument()

    await user.click(within(panel).getByRole('button', { name: '적용' }))
    await waitFor(() => expect(requests.some((r) => r.url === '/v1/sections')).toBe(true))
    expect(requests.find((r) => r.url === '/v1/sections')?.body).toMatchObject({ section_type: 'INTRO', page_key: 'about' })
    await waitFor(() => expect(toastAction).toHaveBeenCalled())
    const [message, action] = toastAction.mock.calls.at(-1) as [string, { label: string }]
    expect(message).toMatch(/블록 1개를 넣고/)
    expect(action.label).toBe('되돌리기')
    expect(useDesignStore.getState().textPreview).toEqual([])
    expect(within(panel).getByText('적용했어요 · 알림의 [되돌리기]를 누르면 모두 되돌려요.')).toBeInTheDocument()
  })

  it('[AI] 사이트 전체 (T-393b) — 다른 페이지 블록까지 페이지 · 블록 수와 목록, [적용]은 그 페이지에 바로 저장 · 알림 [되돌리기] 하나', async () => {
    useFeatureStore.setState({ loaded: true, flags: { DRAG_SECTION_ORDER: true, AI_COPY_SUGGEST: true } } as never)
    toastAction.mockClear()
    const HOME = { ...PAGE, id: 'p-home', page_key: 'home', title: '홈' }
    const TOP = section('top', { label: '위쪽 제목', page_key: 'home', style: { pc: { gap: 8 } } })
    server.use(
      http.get(`${BASE}/v1/pages/p-home/draft`, () =>
        HttpResponse.json({ success: true, data: { page: HOME, sections: [TOP], version: 1 } }),
      ),
      http.put(`${BASE}/v1/sections/top/style`, async ({ request }) => {
        requests.push({ method: 'PUT', url: '/v1/sections/top/style', body: await request.json() })
        return HttpResponse.json({ success: true, data: TOP })
      }),
      http.post(`${BASE}/v1/ai/studio-edit`, async ({ request }) => {
        requests.push({ method: 'POST', url: '/v1/ai/studio-edit', body: await request.json() })
        return HttpResponse.json({
          success: true,
          data: {
            scope: 'site',
            summary: '제목 블록 위 여백을 넓혔어요',
            results: [
              { index: 0, op: 'set_style', ok: true, reason: null, block: 'b1', section_id: 'hero', page_id: PAGE.id, after: { pc: { paddingTop: 80 } } },
              { index: 1, op: 'set_style', ok: true, reason: null, block: 'b3', section_id: 'top', page_id: 'p-home', after: { pc: { gap: 8, paddingTop: 80 } } },
              {
                index: 2,
                op: 'set_fields',
                ok: false,
                reason: '사이트 전체에서는 디자인 · 모양 · 헤더 · 푸터만 바꿔요.',
                block: 'b1',
                section_id: null,
                page_id: null,
                after: null,
              },
            ],
            ok_count: 2,
            rejected_count: 1,
            usage: { used: 3, limit: 20, remaining: 17 },
            prompt_version: 'studio-site-v1',
            boards: {},
            pages: { [PAGE.id]: PAGE.title, 'p-home': '홈' },
          },
        })
      }),
    )
    await open()
    const user = userEvent.setup()
    await user.click(within(screen.getByRole('toolbar', { name: '캔버스 도구' })).getByRole('button', { name: 'AI' }))
    const panel = screen.getByRole('region', { name: 'AI 편집' })
    await user.click(within(panel).getByRole('button', { name: '사이트 전체' }))
    expect(within(panel).getByText(/^◎ 사이트 전체$/)).toBeInTheDocument()
    const box = within(panel).getByRole('textbox', { name: 'AI 에게 요청' })
    expect(box.getAttribute('placeholder')).toMatch(/모든 페이지/)
    await user.type(box, '모든 페이지 제목 블록 위 여백을 넓게{Enter}')

    const list = await within(panel).findByRole('list', { name: '바뀌는 것' })
    expect(requests.find((r) => r.url === '/v1/ai/studio-edit')?.body).toEqual({
      page_id: PAGE.id,
      scope: 'site',
      instruction: '모든 페이지 제목 블록 위 여백을 넓게',
    })
    expect(within(panel).getByText(/2개 페이지, 블록 2개가 바뀌어요/)).toBeInTheDocument()
    const pages = within(panel).getByRole('list', { name: '바뀌는 페이지' })
    expect(pages).toHaveTextContent('회사 소개홈')
    expect(list).toHaveTextContent('회사 소개 · 메인 배너PC 위 여백기본 → 80px')
    expect(list).toHaveTextContent('홈 · 위쪽 제목PC 위 여백기본 → 80px')
    expect(within(panel).getByRole('list', { name: '하지 않은 것' })).toHaveTextContent('사이트 전체에서는')
    // 지금 페이지만 캔버스 미리 보기
    expect(useDesignStore.getState().aiPreview).toBe(true)

    await user.click(within(panel).getByRole('button', { name: '적용' }))
    await waitFor(() => expect(requests.some((r) => r.url === '/v1/sections/top/style')).toBe(true))
    expect(requests.find((r) => r.url === '/v1/sections/top/style')?.body).toEqual({
      style: { pc: { gap: 8, paddingTop: 80 } },
    })
    await waitFor(() => expect(toastAction).toHaveBeenCalled())
    const [message, action] = toastAction.mock.calls.at(-1) as [string, { label: string; onClick: () => void }]
    expect(message).toBe('사이트 전체에 적용했어요 · 페이지 2개')
    // 다른 페이지는 이 페이지 ⌘Z 에 없다 — 기록을 비우고 알림 하나로
    expect(useDesignSessionStore.getState().past).toHaveLength(0)
    expect(within(pages).getByRole('button', { name: '홈' })).toBeInTheDocument()

    // [되돌리기] — 다른 페이지도 처음 값으로
    requests.length = 0
    act(() => action.onClick())
    await waitFor(() =>
      expect(requests.find((r) => r.url === '/v1/sections/top/style')?.body).toEqual({ style: { pc: { gap: 8 } } }),
    )
  })

  it('[AI] 말로 꾸미기 — [취소]는 미리 보기를 거두고, [다시 요청]은 요청을 칸에 돌려놓는다 · 실패하면 다시 요청 안내', async () => {
    useFeatureStore.setState({ loaded: true, flags: { DRAG_SECTION_ORDER: true, AI_COPY_SUGGEST: true } } as never)
    let fail = false
    server.use(
      http.post(`${BASE}/v1/ai/studio-edit`, () =>
        fail
          ? HttpResponse.json(
              { success: false, error: { code: 'INTERNAL_ERROR', message: 'AI 가 답을 만들지 못했어요. 다시 요청해 주세요.' } },
              { status: 502 },
            )
          : HttpResponse.json({
              success: true,
              data: {
                summary: '여백을 넓혔어요',
                results: [
                  {
                    index: 0,
                    op: 'set_style',
                    ok: true,
                    reason: null,
                    block: 'b1',
                    section_id: 'hero',
                    after: { pc: { paddingBottom: 120 } },
                  },
                ],
                ok_count: 1,
                rejected_count: 0,
                usage: { used: 3, limit: 20, remaining: 17 },
                prompt_version: 'studio-v1',
              },
            }),
      ),
    )
    await open()
    const user = userEvent.setup()
    await user.click(within(screen.getByRole('toolbar', { name: '캔버스 도구' })).getByRole('button', { name: 'AI' }))
    const panel = screen.getByRole('region', { name: 'AI 편집' })
    act(() => useDesignStore.getState().select({ sectionId: 'hero', field: null }, 'canvas'))
    const box = within(panel).getByRole('textbox', { name: 'AI 에게 요청' })
    await waitFor(() => expect(box).toBeEnabled())
    const before = useDesignSessionStore.getState().past.length

    await user.type(box, '아래 여백 넓게{Enter}')
    await within(panel).findByRole('list', { name: '바뀌는 것' })
    expect(useDesignStore.getState().aiPreview).toBe(true)
    await user.click(within(panel).getByRole('button', { name: '취소' }))
    expect(useDesignStore.getState().aiPreview).toBe(false)
    expect(useDesignSessionStore.getState().past).toHaveLength(before)
    expect(within(panel).getByText('넣지 않았어요.')).toBeInTheDocument()

    await user.type(box, '아래 여백 더{Enter}')
    await waitFor(() => expect(within(panel).getAllByRole('list', { name: '바뀌는 것' })).toHaveLength(2))
    await user.click(within(panel).getByRole('button', { name: '다시 요청' }))
    expect(box).toHaveValue('아래 여백 더')
    expect(useDesignStore.getState().aiPreview).toBe(false)

    fail = true
    await user.clear(box)
    await user.type(box, '또{Enter}')
    expect(await within(panel).findByText('AI 가 답을 만들지 못했어요. 다시 요청해 주세요.')).toBeInTheDocument()
    expect(useDesignSessionStore.getState().past).toHaveLength(before)
    // 실패한 답에는 '바꿀 것 0개'를 쓰지 않는다 (T-397)
    expect(within(panel).queryByText(/바꿀 것 0개/)).not.toBeInTheDocument()
  })

  it('[미디어] — 이 페이지 사진 목록, 사진 칸을 고르고 누르면 그 사진으로', async () => {
    sections = [
      section('hero', {
        label: '메인 배너',
        settings: [
          setting('main_title', '안녕하세요'),
          setting('hero_image_url', 'https://img.test/a.webp'),
          setting('side_image_url', 'https://img.test/c.webp'),
          setting('cards', JSON.stringify([{ title: '하나', image_url: 'https://img.test/b.webp' }])),
        ],
      }),
    ]
    await open()
    const user = await openPanel('미디어')
    const photos = screen.getByRole('list', { name: '사진' })
    expect(within(photos).getAllByRole('button')).toHaveLength(3)
    await user.click(within(photos).getByRole('button', { name: /b\.webp/ }))
    expect(toastInfo).toHaveBeenCalledWith('사진이 있는 블록을 먼저 골라 주세요.')

    act(() => useDesignStore.getState().select({ sectionId: 'hero', field: 'hero_image_url' }, 'canvas'))
    expect(within(photos).getAllByRole('button')[0]).toHaveAttribute('aria-pressed', 'true')
    await user.click(within(photos).getByRole('button', { name: /b\.webp/ }))
    expect(useDesignSessionStore.getState().past.at(-1)?.op).toMatchObject({
      kind: 'fields',
      after: { hero_image_url: { value: 'https://img.test/b.webp' } },
    })

    // 칸 표시가 없는 템플릿 — 블록만 골라도 사진 칸을 여기서 고른다 (목록 안 사진도)
    act(() => useDesignStore.getState().select({ sectionId: 'hero', field: null }, 'tree'))
    const choose = screen.getByRole('combobox', { name: '바꿀 사진 칸' })
    expect(within(choose).getAllByRole('option').map((o) => o.getAttribute('value'))).toEqual([
      'hero_image_url',
      'side_image_url',
      'cards.0.image_url',
    ])
    await user.selectOptions(choose, 'cards.0.image_url')
    await user.click(within(photos).getByRole('button', { name: /c\.webp/ }))
    expect(useDesignSessionStore.getState().past.at(-1)?.op).toMatchObject({ kind: 'fields', sectionId: 'hero' })
    expect(Object.keys((useDesignSessionStore.getState().past.at(-1)?.op as { after: object }).after)).toEqual(['cards'])
  })
})

describe('블록 사이 ＋ · 잠긴 영역 · 깜빡임 (T-378a)', () => {
  const NEW = section('fresh', { label: '새 소개', section_type: 'INTRO', display_order: 2 })

  beforeEach(() => {
    server.use(
      http.post(`${BASE}/v1/sections`, async ({ request }) => {
        requests.push({ method: 'POST', url: '/v1/sections', body: await request.json() })
        sections = [...sections, NEW]
        return HttpResponse.json({ success: true, data: NEW }, { status: 201 })
      })
    )
  })

  const ready = async () => {
    renderAt('/admin/pages/about/design')
    const frame = await canvas()
    fromCanvas(frame, designMessage('ready'))
    return frame
  }

  it('도우미 — 맨 위 단계에서 고른 섹션 바로 아래 · 맨 위로, 하위면 그 바깥 섹션 아래', () => {
    const child = section('child', { parent_section_id: 'hero' })
    const list = [HERO, child, INTRO, NEW]
    expect(topAncestor(list, 'child')).toBe('hero')
    expect(placeAfter(list, 'fresh', 'hero')?.map((i) => i.id)).toEqual(['hero', 'child', 'fresh', 'intro'])
    expect(placeAfter(list, 'fresh', 'child')?.map((i) => i.id)).toEqual(['hero', 'child', 'fresh', 'intro'])
    expect(placeAfter(list, 'fresh', null)?.map((i) => i.id)).toEqual(['fresh', 'hero', 'child', 'intro'])
    // 이미 그 자리 · 모르는 id
    expect(placeAfter(list, 'fresh', 'intro')).toBeNull()
    expect(placeAfter(list, 'nope', 'hero')).toBeNull()
  })

  it('캔버스 ＋ — 그 자리 안내로 창을 열고, 넣은 블록을 그 자리로 옮겨 고른 뒤 깜빡인다', async () => {
    const user = userEvent.setup()
    const frame = await ready()
    const post = vi.spyOn(frame.contentWindow!, 'postMessage')
    fromCanvas(frame, designMessage('insert', 'hero'))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByTestId('add-place')).toHaveTextContent('‘메인 배너’ 아래에 넣어요.')
    await user.click(within(dialog).getByRole('radio', { name: /소개/ }))
    await user.click(within(dialog).getByRole('button', { name: '추가' }))

    await waitFor(() =>
      expect(requests.find((r) => r.url === '/v1/pages/structure')?.body).toMatchObject({
        items: [{ id: 'hero' }, { id: 'fresh' }, { id: 'intro' }],
      })
    )
    expect(toastSuccess).toHaveBeenCalledWith("'새 소개' 섹션을 추가했습니다. ‘메인 배너’ 아래에 넣어요.")
    await waitFor(() => expect(useDesignStore.getState().selection.sectionId).toBe('fresh'))
    // 넣은 직후 기록은 비운다 — ⌘Z 로 서버가 만든 섹션을 되돌리지 않게
    expect(useDesignSessionStore.getState().past).toHaveLength(0)
    expect(useDesignStore.getState().flashRequest?.id).toBe('fresh')

    // 캔버스는 다시 불러오지 않고 안에서 바꾼 뒤 그 블록으로 깜빡인다
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(
        expect.objectContaining({ type: 'refresh', value: expect.stringContaining('draft=tok2') }),
        CLIENT
      )
    )
    await waitFor(() => expect(post).toHaveBeenCalledWith(designMessage('flash', 'fresh'), CLIENT))
  })

  it('맨 위 ＋ 는 맨 위 안내, 한도가 차면 창 대신 이유', async () => {
    const frame = await ready()
    fromCanvas(frame, designMessage('insert', null))
    expect(await screen.findByTestId('add-place')).toHaveTextContent('이 페이지 맨 위에 넣어요.')
    cleanup()

    limits = { ...limits, can_add: false, reason: '이 요금제는 블록을 10개까지 넣을 수 있어요.' }
    const full = await ready()
    await screen.findByRole('tree', { name: '페이지 구조' })
    await waitFor(() => expect(screen.queryByRole('button', { name: '섹션 추가' })).toBeNull())
    fromCanvas(full, designMessage('insert', 'hero'))
    await waitFor(() => expect(toastInfo).toHaveBeenCalledWith('이 요금제는 블록을 10개까지 넣을 수 있어요.'))
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('보기 전용 계정은 ＋ 를 보내도 창이 열리지 않는다', async () => {
    useAuthStore.setState({ user: { role: 'TENANT_VIEWER' } } as never)
    const frame = await ready()
    fromCanvas(frame, designMessage('insert', 'hero'))
    await act(() => new Promise((r) => setTimeout(r, 50)))
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('머리글 · 바닥글을 누르면 고칠 곳을 알려 준다', async () => {
    const frame = await ready()
    fromCanvas(frame, designMessage('locked', null, null, { value: 'header' }))
    expect(toastInfo).toHaveBeenLastCalledWith(expect.stringContaining('메뉴는 왼쪽 [페이지]에서'))
    fromCanvas(frame, designMessage('locked', null, null, { value: 'footer' }))
    expect(toastInfo).toHaveBeenLastCalledWith(expect.stringContaining('바닥글은 모든 페이지에'))
  })

  it('레이어 — 공통 블록 · 지울 수 없는 블록 표시', async () => {
    sections = [{ ...HERO, block_id: 'b1' }, INTRO]
    limits = { ...limits, deletable_types: ['HERO_BANNER'] }
    await ready()
    const tree = screen.getByRole('tree', { name: '페이지 구조' })
    const hero = within(tree).getByRole('button', { name: /^메인 배너\s?공통 블록$/ })
    expect(hero).toHaveTextContent('공통 블록')
    expect(hero).not.toHaveTextContent('잠김')
    expect(await within(tree).findByRole('button', { name: /^소개\s?숨김\s?잠김 · 지울 수 없음$/ })).toBeInTheDocument()
  })
})

describe('배치 아이콘 · 글자 스타일 (T-378b)', () => {
  const ready = async () => {
    renderAt('/admin/pages/about/design')
    const frame = await canvas()
    const post = vi.spyOn(frame.contentWindow!, 'postMessage')
    fromCanvas(frame, designMessage('ready'))
    return { frame, post }
  }
  const styleWrites = () => requests.filter((r) => r.url.endsWith('/style'))
  const lastOp = () => useDesignSessionStore.getState().past.at(-1)?.op as { after: Record<string, unknown> } | undefined

  it('정렬 · 위아래 여백 아이콘 — 지금 값 글자, 같은 것을 다시 누르면 기본', async () => {
    const user = userEvent.setup()
    await ready()
    await user.click(within(screen.getByRole('tree')).getByRole('button', { name: /^메인 배너$/ }))
    await user.click(screen.getByRole('tab', { name: '모양' }))
    // 정렬 칸은 아이콘으로 옮겼다
    expect(screen.queryByLabelText('글자 정렬')).toBeNull()
    const layout = screen.getByRole('region', { name: '배치' })
    expect(within(layout).getByText('정렬 · 디자인 기본')).toBeInTheDocument()
    await user.click(within(layout).getByRole('button', { name: '가운데 정렬' }))
    expect(within(layout).getByRole('button', { name: '가운데 정렬' })).toHaveAttribute('aria-pressed', 'true')
    expect(within(layout).getByText('정렬 · 가운데')).toBeInTheDocument()
    await user.click(within(layout).getByRole('button', { name: /넓게/ }))
    expect(within(layout).getByText('여백 · 넓게 (위 120px · 아래 120px)')).toBeInTheDocument()
    expect(lastOp()?.after).toEqual({ pc: { textAlign: 'center', paddingTop: 120, paddingBottom: 120 } })
    // 위 여백 숫자 칸은 그대로 — 아이콘 값과 같다
    expect(screen.getByLabelText('위 여백')).toHaveValue(120)
    await user.click(within(layout).getByRole('button', { name: /넓게/ }))
    expect(within(layout).getByText('여백 · 디자인 기본')).toBeInTheDocument()

    // 휴대폰은 PC 값을 따르다가 고르면 휴대폰에만
    await user.click(screen.getByRole('radio', { name: '모바일' }))
    expect(within(layout).getByText('정렬 · 가운데 (PC 값)')).toBeInTheDocument()
    await user.click(within(layout).getByRole('button', { name: '왼쪽 정렬' }))
    expect(lastOp()?.after).toEqual({ pc: { textAlign: 'center' }, mobile: { textAlign: 'left' } })
    await waitFor(() => expect(styleWrites().length).toBeGreaterThan(0), { timeout: 3000 })
  })

  it('글 하나를 고르면 요소 디자인 칸 — 굵게 · 글꼴 · 크기(PC · 휴대폰) · 템플릿 색 견본, 저장은 그 글에만', async () => {
    const user = userEvent.setup()
    const { frame, post } = await ready()
    fromCanvas(frame, designMessage('palette', null, null, { value: JSON.stringify(['#0066ff', 'red', '#111111']) }))
    // 블록만 고르면 요소 칸은 없다
    await user.click(within(screen.getByRole('tree')).getByRole('button', { name: /^메인 배너$/ }))
    await user.click(screen.getByRole('tab', { name: '모양' }))
    expect(screen.queryByTestId('element-design')).toBeNull()

    fromCanvas(frame, designMessage('select', 'hero', 'main_title'))
    await user.click(screen.getByRole('tab', { name: '모양' }))
    const panel = await screen.findByTestId('element-design')
    expect(panel).toHaveTextContent('메인 제목')
    // 요소를 고르면 블록 디자인 칸 대신
    expect(screen.queryByRole('region', { name: '배치' })).toBeNull()
    const text = within(panel).getByRole('region', { name: '글자' })
    await user.click(within(text).getByRole('button', { name: '굵게' }))
    expect(within(text).getByRole('button', { name: '굵게' })).toHaveAttribute('aria-pressed', 'true')
    await user.selectOptions(within(text).getByRole('combobox', { name: '글꼴' }), 'serif')
    await user.type(within(text).getByLabelText('크기 (PC)'), '50')
    // 견본 — 템플릿 색(#RRGGBB 만) 먼저
    const fill = within(panel).getByRole('region', { name: '채우기' })
    const swatches = within(within(fill).getByRole('group', { name: '글자색 견본' })).getAllByRole('button')
    expect(swatches.slice(0, 2).map((b) => b.getAttribute('aria-label'))).toEqual(['색 #0066ff', '색 #111111'])
    expect(swatches.some((b) => b.getAttribute('aria-label') === '색 red')).toBe(false)
    await user.click(within(fill).getByRole('button', { name: '색 #0066ff' }))
    expect(lastOp()?.after).toEqual({
      text: { main_title: { pc: { bold: true, font: 'serif', size: 50, color: '#0066ff' } } },
    })
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(
        designMessage('style', 'hero', null, {
          value: JSON.stringify({ text: { main_title: { pc: { bold: true, font: 'serif', size: 50, color: '#0066ff' } } } }),
        }),
        CLIENT
      )
    )

    // 휴대폰 — PC 크기를 줄인 자동 값을 보여 주고, 정하면 휴대폰에만
    await user.click(screen.getByRole('radio', { name: '모바일' }))
    const mobileSize = within(screen.getByRole('region', { name: '글자' })).getByLabelText('크기 (휴대폰)')
    expect(mobileSize).toHaveAttribute('placeholder', '40')
    await user.type(mobileSize, '28')
    expect((lastOp()?.after.text as Record<string, unknown>).main_title).toMatchObject({ mobile: { size: 28 } })

    // ⌘B 로 끄기 — 입력칸 밖에서만
    await user.click(screen.getByRole('radio', { name: 'PC' }))
    act(() => {
      ;(document.activeElement as HTMLElement | null)?.blur()
    })
    fireEvent.keyDown(window, { key: 'b', metaKey: true })
    expect((lastOp()?.after.text as Record<string, { pc: object }>).main_title.pc).toMatchObject({ bold: false })

    await user.click(within(screen.getByTestId('element-design')).getByRole('button', { name: '이 요소 디자인 기본으로' }))
    expect(lastOp()?.after).toEqual({})
    // [섹션 디자인] — 블록 칸으로 돌아간다
    await user.click(within(screen.getByTestId('element-design')).getByRole('button', { name: '섹션 디자인' }))
    expect(screen.queryByTestId('element-design')).toBeNull()
    await waitFor(() => expect(styleWrites().length).toBeGreaterThan(0), { timeout: 3000 })
  }, 15000)

  it('저장한 스타일 연결 (T-414b) — 글자 스타일 · 저장한 색 고르기, 따로 고치면 지금 모양을 옮겨 적고 풀기', async () => {
    const user = userEvent.setup()
    const STYLES = {
      colors: [
        { id: 'c1', name: '주 색', value: '#e11d48' },
        { id: 'c2', name: '제목 색', value: '#0f172a' },
        { id: 'c3', name: '본문 색', value: '#333333' },
        { id: 'c4', name: '바탕 색', value: '#ffffff' },
      ],
      texts: [
        { id: 'title', name: '큰 제목', font: 'serif', size: 56, mobileSize: 32, weight: 800, lineHeight: 64, letterSpacing: -1, color: '@c2' },
        { id: 'heading', name: '중간 제목', font: 'sans', size: 36, mobileSize: 24, weight: 700, lineHeight: 46, letterSpacing: 0, color: '@c2' },
        { id: 'body', name: '본문', font: 'sans', size: 16, mobileSize: 15, weight: 400, lineHeight: 26, letterSpacing: 0, color: '#333333' },
        { id: 'small', name: '작은 글', font: 'sans', size: 13, mobileSize: 12, weight: 400, lineHeight: 20, letterSpacing: 0, color: '#666666' },
      ],
    }
    server.use(
      http.get(`${BASE}/v1/site-settings/saved-styles`, () =>
        HttpResponse.json({ success: true, data: { styles: STYLES, published: null, has_draft: false, usage: { heading: 3, c1: 2 } } })
      )
    )
    const { frame, post } = await ready()
    fromCanvas(frame, designMessage('select', 'hero', 'main_title'))
    await user.click(screen.getByRole('tab', { name: '모양' }))
    const panel = await screen.findByTestId('element-design')
    const text = within(panel).getByRole('region', { name: '글자' })
    // 판에도 저장한 스타일을 보낸다 — 고치는 대로 바로
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(designMessage('savedStyles', null, null, { value: JSON.stringify(STYLES) }), CLIENT)
    )

    await user.selectOptions(await within(text).findByRole('combobox', { name: '글자 스타일' }), 'heading')
    expect(lastOp()?.after).toEqual({ text: { main_title: { pc: { preset: 'heading' } } } })
    expect(within(text).getByText('3곳에서 씀')).toBeInTheDocument()
    // 연결한 글은 스타일 값이 보인다
    expect(within(text).getByLabelText('크기 (PC)')).toHaveValue(36)

    // 크기를 따로 고치면 — 스타일 값을 옮겨 적고 연결을 푼다
    const size = within(text).getByLabelText('크기 (PC)')
    await user.clear(size)
    await user.type(size, '40')
    expect(lastOp()?.after).toEqual({
      text: {
        main_title: {
          pc: { font: 'sans', size: 40, weight: 700, lineHeight: 46, letterSpacing: 0, color: '@c2' },
          mobile: { size: 24 },
        },
      },
    })
    expect(toastInfo).toHaveBeenCalledWith(expect.stringContaining("'중간 제목' 스타일 연결을 풀고"))

    // 저장한 색 견본 — 글자색을 저장한 색에 연결
    const fill = within(panel).getByRole('region', { name: '채우기' })
    await user.click(within(fill).getByRole('button', { name: '글자색 저장한 색 주 색' }))
    expect((lastOp()?.after.text as Record<string, { pc: object }>).main_title.pc).toMatchObject({ color: '@c1' })
    expect(within(fill).getByText(/저장한 색 '주 색'을 써요 — 그 색을 고치면 2곳이/)).toBeInTheDocument()
    await waitFor(() => expect(styleWrites().length).toBeGreaterThan(0), { timeout: 3000 })
  }, 15000)

  it('사진 칸은 사진 요소 칸, 목록 묶음은 블록 디자인 칸', async () => {
    const user = userEvent.setup()
    sections = [
      section('hero', {
        label: '메인 배너',
        settings: [
          setting('main_title', '안녕하세요'),
          setting('hero_image_url', 'https://img.test/a.webp'),
          setting('cards', JSON.stringify([{ title: '하나' }])),
        ],
      }),
      INTRO,
    ]
    const { frame } = await ready()
    // 사진 칸 — 사진 요소 칸 (글자 칸은 없다)
    fromCanvas(frame, designMessage('select', 'hero', 'hero_image_url'))
    await user.click(screen.getByRole('tab', { name: '모양' }))
    const photo = await screen.findByTestId('element-design')
    expect(within(photo).getByRole('region', { name: '사진' })).toBeInTheDocument()
    expect(within(photo).queryByRole('region', { name: '글자' })).toBeNull()
    // 목록 묶음은 요소가 아니다 — 블록 디자인 칸
    fromCanvas(frame, designMessage('select', 'hero', 'cards'))
    await user.click(screen.getByRole('tab', { name: '모양' }))
    await waitFor(() => expect(screen.queryByTestId('element-design')).toBeNull())
    fromCanvas(frame, designMessage('select', 'hero', 'cards.0.title'))
    await user.click(screen.getByRole('tab', { name: '모양' }))
    expect(await screen.findByTestId('element-design')).toHaveTextContent('카드 1 · 제목')
  })
})

describe('기본 블록 버튼 · 구분선 · 이미지 (T-378c)', () => {
  const BUTTON = section('btn', {
    label: '버튼',
    section_type: 'CONTENT_BLOCK',
    settings: [
      setting('layout', 'common-button'),
      setting('button_label', '자세히 보기'),
      setting('button_url', '/'),
      setting('button_size', 'md'),
    ],
  })
  const IMAGE = section('img', {
    label: '이미지',
    section_type: 'CONTENT_BLOCK',
    settings: [setting('layout', 'common-image'), setting('image_url', ''), setting('photo_ratio', '4:3')],
  })
  const ready = async () => {
    templateRenderer = 'code'
    renderAt('/admin/pages/about/design')
    const frame = await canvas()
    fromCanvas(frame, designMessage('ready'))
    return frame
  }
  const lastOp = () =>
    useDesignSessionStore.getState().past.at(-1)?.op as
      | { kind: string; sectionId: string; after: Record<string, { value: string }> }
      | undefined
  const openShape = async (user: ReturnType<typeof userEvent.setup>, name: RegExp) => {
    await user.click(within(screen.getByRole('tree')).getByRole('button', { name }))
    await user.click(screen.getByRole('tab', { name: '모양' }))
    return screen.getByRole('group', { name: '블록 모양' })
  }

  it('버튼 — 크기 · 폭 · 모양 단추, 누르면 전화 · 페이지 고르기, 틀린 번호는 안내만', async () => {
    const user = userEvent.setup()
    sections = [BUTTON, INTRO]
    await ready()
    const shape = await openShape(user, /^버튼$/)
    const size = within(shape).getByRole('group', { name: '크기' })
    expect(within(size).getByRole('button', { name: '보통' })).toHaveAttribute('aria-pressed', 'true')
    await user.click(within(size).getByRole('button', { name: '크게' }))
    expect(lastOp()).toMatchObject({ kind: 'fields', sectionId: 'btn', after: { button_size: { value: 'lg' } } })
    // 처음 값이 없던 칸(폭)도 쓴다
    await user.click(within(within(shape).getByRole('group', { name: '폭' })).getByRole('button', { name: '가득' }))
    expect(lastOp()?.after).toEqual({ button_width: { value: 'full', format: 'plain' } })

    // 모양 칸은 레이어에 보이지 않는다 — 버튼 문구 · 주소만
    const tree = within(screen.getByRole('tree'))
    expect(tree.queryByRole('button', { name: /button_size|button_shape/ })).toBeNull()
    expect(tree.getByRole('button', { name: '버튼 문구' })).toBeInTheDocument()
    await user.selectOptions(within(shape).getByLabelText('누르면'), 'tel')
    await user.type(within(shape).getByLabelText('전화번호'), '12{Enter}')
    expect(within(shape).getByText('전화번호를 숫자로 넣어 주세요.')).toBeInTheDocument()
    await user.clear(within(shape).getByLabelText('전화번호'))
    await user.type(within(shape).getByLabelText('전화번호'), '02-123-4567{Enter}')
    expect(lastOp()?.after).toEqual({ button_url: { value: 'tel:021234567', format: 'plain' } })

    await user.selectOptions(within(shape).getByLabelText('누르면'), 'page')
    await user.selectOptions(within(shape).getByLabelText('이동할 페이지'), '/about')
    expect(lastOp()?.after).toEqual({ button_url: { value: '/about', format: 'plain' } })
    await waitFor(() => expect(requests.some((r) => r.url === '/v1/edit/batch-save')).toBe(true), { timeout: 3000 })
  })

  it('캔버스 손잡이 값 — 맞는 값만 기록하고, 틀린 값은 다시 그리기만', async () => {
    sections = [IMAGE, INTRO]
    const frame = await ready()
    fromCanvas(frame, designMessage('setting', 'img', 'photo_ratio', { value: '16:9' }))
    await waitFor(() => expect(lastOp()?.after).toEqual({ photo_ratio: { value: '16:9', format: 'plain' } }))
    const before = useDesignSessionStore.getState().past.length
    fromCanvas(frame, designMessage('setting', 'img', 'photo_ratio', { value: '2:1' }))
    fromCanvas(frame, designMessage('setting', 'img', 'image_url', { value: 'https://evil.test/a.png' }))
    fromCanvas(frame, designMessage('setting', 'intro', 'photo_ratio', { value: '1:1' }))
    expect(useDesignSessionStore.getState().past).toHaveLength(before)
  })

  it('구분선 · 이미지 — 블록 모양 단추, 다른 블록에는 없다', async () => {
    const user = userEvent.setup()
    sections = [
      section('div', { label: '구분선', section_type: 'CONTENT_BLOCK', settings: [setting('layout', 'common-divider')] }),
      IMAGE,
      HERO,
    ]
    await ready()
    let shape = await openShape(user, /^구분선$/)
    await user.click(within(within(shape).getByRole('group', { name: '두께' })).getByRole('button', { name: '굵게' }))
    expect(lastOp()?.after).toEqual({ divider_weight: { value: 'thick', format: 'plain' } })
    shape = await openShape(user, /^이미지$/)
    expect(within(shape).getByRole('heading', { name: '이미지' })).toBeInTheDocument()
    await user.click(within(within(shape).getByRole('group', { name: '모서리' })).getByRole('button', { name: '둥글게' }))
    expect(lastOp()?.after).toEqual({ photo_radius: { value: '24', format: 'plain' } })
    // 다른 블록에는 없다
    await user.click(within(screen.getByRole('tree')).getByRole('button', { name: /^메인 배너$/ }))
    await user.click(screen.getByRole('tab', { name: '모양' }))
    expect(screen.queryByRole('group', { name: '블록 모양' })).toBeNull()
  })
})

describe('템플릿 안 글 · 버튼 옮기기 (T-384a, 스튜디오 기획 2장 2번)', () => {
  const ready = async () => {
    renderAt('/admin/pages/about/design')
    const frame = await canvas()
    const post = vi.spyOn(frame.contentWindow!, 'postMessage')
    fromCanvas(frame, designMessage('ready'))
    return { frame, post }
  }
  const lastOp = () =>
    useDesignSessionStore.getState().past.at(-1)?.op as { label: string; after: Record<string, unknown> } | undefined
  const moved = (x: number, y: number, device: 'pc' | 'mobile' = 'pc') =>
    designMessage('move', 'hero', 'main_title', { value: JSON.stringify({ x, y, device }) })

  it('올리바 — 캔버스에 끌기를 켜고, 끌어 놓은 거리를 그 글에 저장 · ⌘Z', async () => {
    templateRenderer = 'code'
    templateCode = 'TPL_OLIVA'
    const user = userEvent.setup()
    const { frame, post } = await ready()
    await waitFor(() => expect(post).toHaveBeenCalledWith(designMessage('move', null, null, { value: 'on' }), CLIENT))

    fromCanvas(frame, moved(24, -12))
    expect(lastOp()).toMatchObject({ label: '메인 배너 · 메인 제목 옮김', after: { move: { main_title: { pc: { x: 24, y: -12 } } } } })
    // 저장 전에도 캔버스에 바로
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(
        designMessage('style', 'hero', null, { value: JSON.stringify({ move: { main_title: { pc: { x: 24, y: -12 } } } }) }),
        CLIENT
      )
    )
    // 오른쪽 위치 — 지금 거리, 휴대폰은 PC 를 따라 줄어든다 (모의 서버 저장 응답에는 모양이 없어 저장 전에 본다)
    fromCanvas(frame, designMessage('select', 'hero', 'main_title'))
    await user.click(screen.getByRole('tab', { name: '모양' }))
    const place = await screen.findByRole('region', { name: '위치 · 크기' })
    expect(within(place).getByText(/옮김 · 오른쪽 24 · 위 12px/)).toBeInTheDocument()
    // X · Y 칸 — 지금 거리
    expect(within(place).getByLabelText('X')).toHaveValue(24)
    expect(within(place).getByLabelText('Y')).toHaveValue(-12)
    await user.click(screen.getByRole('radio', { name: '모바일' }))
    const mobile = screen.getByRole('region', { name: '위치 · 크기' })
    expect(within(mobile).getByText(/PC 배치를 따라 화면 폭만큼 줄여서/)).toBeInTheDocument()
    expect(within(mobile).queryByRole('button', { name: 'PC 배치 따르기' })).toBeNull()
    await user.click(within(mobile).getByRole('button', { name: /원래 자리로/ }))
    expect(lastOp()?.after).toEqual({ move: { main_title: { pc: { x: 24, y: -12 }, mobile: { x: 0, y: 0 } } } })
    expect(within(mobile).getByText(/휴대폰에서는 원래 자리/)).toBeInTheDocument()
    await user.click(within(mobile).getByRole('button', { name: 'PC 배치 따르기' }))
    expect(lastOp()?.after).toEqual({ move: { main_title: { pc: { x: 24, y: -12 } } } })

    // PC [원래 자리로] 는 그 글의 거리를 모두 지운다
    await user.click(screen.getByRole('radio', { name: 'PC' }))
    await user.click(within(screen.getByRole('region', { name: '위치 · 크기' })).getByRole('button', { name: /원래 자리로/ }))
    expect(lastOp()?.after).toEqual({})
    expect(within(screen.getByRole('region', { name: '위치 · 크기' })).getByText('원래 자리')).toBeInTheDocument()
    await waitFor(() => expect(requests.some((r) => r.url === '/v1/sections/hero/style')).toBe(true), { timeout: 3000 })
  })

  it('다른 템플릿 · 옮길 수 없는 칸 · 틀린 값은 저장하지 않는다', async () => {
    templateRenderer = 'code'
    // 켜지 않은 코드형 템플릿 (새로 들어온 템플릿은 화면 확인 뒤 켠다)
    templateCode = 'TPL_NEW'
    toastInfo.mockClear()
    const user = userEvent.setup()
    const { frame, post } = await ready()
    await waitFor(() => expect(post).toHaveBeenCalledWith(designMessage('move', null, null, { value: 'off' }), CLIENT))
    fromCanvas(frame, moved(10, 0))
    expect(toastInfo).toHaveBeenCalledWith('이 칸은 옮길 수 없어요. 연결한 콘텐츠 · 게시판 글은 제자리에 둬요.')
    expect(useDesignSessionStore.getState().past).toHaveLength(0)
    // 켜지 않은 템플릿은 위치 구역이 없다
    fromCanvas(frame, designMessage('select', 'hero', 'main_title'))
    await user.click(screen.getByRole('tab', { name: '모양' }))
    await screen.findByRole('region', { name: '글자' })
    expect(screen.queryByLabelText('X')).toBeNull()
  })

  it.each(['TPL_DYNA', 'TPL_LUMA'])('%s 도 켜져 있다 (T-384c)', async (code) => {
    templateRenderer = 'code'
    templateCode = code
    const { frame, post } = await ready()
    await waitFor(() => expect(post).toHaveBeenCalledWith(designMessage('move', null, null, { value: 'on' }), CLIENT))
    fromCanvas(frame, moved(24, -12))
    expect(lastOp()?.after).toEqual({ move: { main_title: { pc: { x: 24, y: -12 } } } })
  })

  it('올리바여도 너무 먼 거리 · 사진 칸은 받지 않는다', async () => {
    templateRenderer = 'code'
    templateCode = 'TPL_OLIVA'
    toastInfo.mockClear()
    const { frame } = await ready()
    fromCanvas(frame, moved(5000, 0))
    fromCanvas(frame, designMessage('move', 'hero', 'hero_image_url', { value: JSON.stringify({ x: 1, y: 1, device: 'pc' }) }))
    expect(toastInfo).toHaveBeenCalledTimes(2)
    expect(useDesignSessionStore.getState().past).toHaveLength(0)
  })
})

describe('섹션 위에 얹은 요소 (T-384b, 스튜디오 기획 2장 2번)', () => {
  const PLACED = section('placed', {
    label: '제목',
    section_type: 'CONTENT_BLOCK',
    parent_section_id: 'hero',
    display_order: 1,
    settings: [setting('layout', 'common-heading'), setting('title', '얹은 제목')],
    style: { place: { pc: { x: 480, y: 40, w: 480 } } },
  })
  const ready = async () => {
    renderAt('/admin/pages/about/design')
    const frame = await canvas()
    const post = vi.spyOn(frame.contentWindow!, 'postMessage')
    fromCanvas(frame, designMessage('ready'))
    return { frame, post }
  }
  const lastOp = () =>
    useDesignSessionStore.getState().past.at(-1)?.op as { label: string; key: string; after: Record<string, unknown> } | undefined
  const placed = (id: string, box: Record<string, unknown>) =>
    designMessage('place', id, null, { value: JSON.stringify(box) })

  it('올리바 — 끌어 놓은 자리를 그 요소에 저장 · 휴대폰은 따로, 위치 구역에 보인다', async () => {
    templateRenderer = 'code'
    templateCode = 'TPL_OLIVA'
    sections = [HERO, PLACED, INTRO]
    const user = userEvent.setup()
    const { frame } = await ready()
    fromCanvas(frame, placed('placed', { x: 600, y: 80, w: 360, device: 'pc' }))
    expect(lastOp()).toMatchObject({
      key: 'place.pc',
      label: '제목 옮김',
      after: { place: { pc: { x: 600, y: 80, w: 360 } } },
    })
    fromCanvas(frame, placed('placed', { x: 16, y: 20, w: 200, device: 'mobile' }))
    expect(lastOp()?.after).toEqual({ place: { pc: { x: 600, y: 80, w: 360 }, mobile: { x: 16, y: 20, w: 200 } } })

    // 오른쪽 위치 — 얹은 요소 안 글을 골라도 글 옮기기 대신 상자 자리
    fromCanvas(frame, designMessage('select', 'placed', 'title'))
    await user.click(screen.getByRole('tab', { name: '모양' }))
    const region = await screen.findByRole('region', { name: '위치' })
    expect(within(region).getByText('X 600 · Y 80 · 폭 360')).toBeInTheDocument()
    await user.click(screen.getByRole('radio', { name: /^모바일$/ }))
    // 기기를 바꾼 뒤 다시 그려질 때까지 — 느린 CI 에서 앞 기기 글을 읽지 않게
    expect(await screen.findByText(/휴대폰에서 따로 놓음/)).toBeInTheDocument()
    const mobile = screen.getByRole('region', { name: '위치' })
    await user.click(within(mobile).getByRole('button', { name: 'PC 배치 따르기' }))
    expect(lastOp()?.after).toEqual({ place: { pc: { x: 600, y: 80, w: 360 } } })
  })

  it('얹은 요소가 아니거나 · 다른 템플릿 · 틀린 값은 저장하지 않는다', async () => {
    templateRenderer = 'code'
    templateCode = 'TPL_OLIVA'
    sections = [HERO, PLACED, INTRO]
    const { frame } = await ready()
    fromCanvas(frame, placed('hero', { x: 1, y: 1, device: 'pc' }))
    fromCanvas(frame, placed('placed', { x: 5000, y: 1, device: 'pc' }))
    fromCanvas(frame, placed('placed', { x: 1, y: 1, w: 4, device: 'pc' }))
    expect(useDesignSessionStore.getState().past).toHaveLength(0)
  })

  it('[요소] 탭 — 고른 섹션 위에 얹고 [되돌리기]', async () => {
    templateRenderer = 'code'
    templateCode = 'TPL_OLIVA'
    toastAction.mockClear()
    const user = userEvent.setup()
    let body: unknown = null
    server.use(
      http.post(`${BASE}/v1/sections/:id/placed`, async ({ request, params }) => {
        body = { parent: params.id, ...((await request.json()) as object) }
        sections = [HERO, PLACED, INTRO]
        return HttpResponse.json({ success: true, data: PLACED }, { status: 201 })
      })
    )
    useDesignStore.setState({ leftPanel: 'elem' })
    const { frame } = await ready()
    const panel = await screen.findByRole('region', { name: '섹션 위에 얹기' })
    // 섹션을 고르기 전에는 못 누른다
    expect(within(panel).getByRole('button', { name: '제목' })).toBeDisabled()
    fromCanvas(frame, designMessage('select', 'hero', null))
    expect(await within(panel).findByText('‘메인 배너’')).toBeInTheDocument()
    await user.click(within(panel).getByRole('button', { name: '제목' }))
    await waitFor(() =>
      expect(body).toEqual({ parent: 'hero', layout: 'common-heading', place: { pc: { x: 480, y: 40, w: 480 } } })
    )
    await waitFor(() => expect(useDesignStore.getState().selection.sectionId).toBe('placed'))
    expect(toastAction).toHaveBeenCalledWith(
      '‘메인 배너’ 위에 제목 요소를 얹었어요. 캔버스에서 끌어 옮겨요.',
      expect.objectContaining({ label: '되돌리기' }),
      expect.anything()
    )
  })

  it('켜지 않은 템플릿은 얹기 대신 안내', async () => {
    templateRenderer = 'code'
    templateCode = 'TPL_NEW'
    useDesignStore.setState({ leftPanel: 'elem' })
    await ready()
    expect(await screen.findByText(/지금 디자인\(템플릿\)에서는 아직 쓸 수 없어요/)).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: '섹션 위에 얹기' })).toBeNull()
  })
})

describe('확인 필요 표시 · [보기] · [확인했어요] (T-396b, 스튜디오 기획 14.3)', () => {
  const MENU = section('menu', {
    label: '대표 메뉴',
    section_type: 'INTRO',
    display_order: 1,
    settings: [setting('intro_text', '파스타 18,000원')],
    style: { review: ['intro_text'] },
  })
  const REVIEWS = section('reviews', {
    label: '손님 이야기',
    section_type: 'INTRO',
    display_order: 2,
    settings: [setting('intro_text', '맛있어요')],
    style: { review: ['*'] },
  })
  const HIDDEN = section('hidden', { label: '숨긴 블록', is_active: false, display_order: 3, style: { review: ['*'] } })

  it('위쪽 N곳 · [보기] 차례로 · 레이어 점 · 캔버스 테두리 · [확인했어요]', async () => {
    sections = [HERO, MENU, REVIEWS, HIDDEN]
    const confirms: unknown[] = []
    server.use(
      http.post(`${BASE}/v1/sections/:id/review/confirm`, async ({ params, request }) => {
        confirms.push({ id: params.id, body: await request.json() })
        sections = sections.map((s) => (s.id === params.id ? { ...s, style: {} } : s))
        return HttpResponse.json({ success: true, data: {} })
      })
    )
    const user = userEvent.setup()
    renderAt('/admin/pages/about/design')
    const frame = await canvas()
    const post = vi.spyOn(frame.contentWindow!, 'postMessage')
    fromCanvas(frame, designMessage('ready'))

    // 숨긴 블록은 공개를 막지 않아 세지 않는다 — 표시는 남는다
    const bar = await screen.findByRole('status', { name: '확인 필요' })
    expect(bar).toHaveTextContent('확인 필요 2곳')
    const tree = screen.getByRole('tree', { name: '페이지 구조' })
    expect(within(tree).getAllByText('확인 필요')).toHaveLength(3)
    expect(post).toHaveBeenCalledWith(
      designMessage('review', null, null, { value: JSON.stringify(['menu', 'reviews', 'hidden']) }),
      CLIENT
    )

    await user.click(within(bar).getByRole('button', { name: '보기' }))
    expect(useDesignStore.getState().selection).toEqual({ sectionId: 'menu', field: 'intro_text' })
    const box = await screen.findByRole('region', { name: '확인 필요 칸' })
    expect(box).toHaveTextContent('실제 정보로 고치면 저절로 풀리고')
    await user.click(within(bar).getByRole('button', { name: '보기' }))
    expect(useDesignStore.getState().selection).toEqual({ sectionId: 'reviews', field: null })
    // 끝이면 처음으로
    await user.click(within(bar).getByRole('button', { name: '보기' }))
    expect(useDesignStore.getState().selection.sectionId).toBe('menu')

    await user.click(within(screen.getByRole('region', { name: '확인 필요 칸' })).getByRole('button', { name: /확인했어요$/ }))
    await waitFor(() => expect(confirms).toEqual([{ id: 'menu', body: { field_key: 'intro_text' } }]))
    expect(await screen.findByText('확인 필요 1곳')).toBeInTheDocument()

    await user.click(within(screen.getByRole('status', { name: '확인 필요' })).getByRole('button', { name: '보기' }))
    const all = await screen.findByRole('region', { name: '확인 필요 칸' })
    expect(all).toHaveTextContent('AI 가 예시 글을 넣은 블록이에요')
    await user.click(within(all).getByRole('button', { name: '블록 전체 (예시 글) 확인했어요' }))
    await waitFor(() => expect(confirms).toHaveLength(2))
    expect(confirms[1]).toEqual({ id: 'reviews', body: {} })
    await waitFor(() => expect(screen.queryByRole('status', { name: '확인 필요' })).toBeNull())
  })

  it('발행이 막히면 [고치기]가 그 블록을 고른다', async () => {
    sections = [HERO, MENU]
    checkResult = {
      errors: [
        {
          level: 'error',
          code: 'REVIEW_NEEDED',
          message: '확인 필요 칸이 남았어요: 소개 글. 고치거나 [확인했어요]를 눌러 주세요.',
          page_key: 'about',
          section_id: 'menu',
          section_label: '대표 메뉴',
          field_key: 'intro_text',
        },
      ],
      warnings: [],
    }
    const user = userEvent.setup()
    renderAt('/admin/pages/about/design')
    fromCanvas(await canvas(), designMessage('ready'))
    await user.click(await screen.findByRole('button', { name: /^발행(?! 이력| 더 보기)/ }))
    const dialog = await screen.findByRole('dialog', { name: '회사 소개 발행 전 검사' })
    await user.click(within(dialog).getByRole('button', { name: '고치기' }))
    expect(screen.queryByRole('dialog', { name: '회사 소개 발행 전 검사' })).toBeNull()
    expect(useDesignStore.getState().selection).toEqual({ sectionId: 'menu', field: 'intro_text' })
    expect(await screen.findByRole('region', { name: '확인 필요 칸' })).toBeInTheDocument()
  })

  it('보기 전용 계정은 [확인했어요]가 없다', async () => {
    sections = [MENU]
    useAuthStore.setState({ user: { ...useAuthStore.getState().user, role: 'TENANT_VIEWER' } } as never)
    renderAt('/admin/pages/about/design')
    fromCanvas(await canvas(), designMessage('ready'))
    act(() => useDesignStore.getState().select({ sectionId: 'menu', field: null }, 'tree'))
    expect(await screen.findByRole('region', { name: '확인 필요 칸' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /확인했어요$/ })).toBeNull()
  })
})

describe('디자인 판 (T-405b, 스튜디오 기획 16장)', () => {
  const layoutMsg = (height: number, slides = true) =>
    designMessage('layout', null, null, {
      value: JSON.stringify({
        width: 1440,
        height,
        viewport: 900,
        sections: [
          { id: 'hero', type: 'HERO', box: { top: 0, left: 0, width: 1440, height: 900 }, ...(slides ? { slides: { count: 3, current: 0 } } : {}) },
          { id: 'intro', type: 'INTRO', box: { top: 900, left: 0, width: 1440, height: 400 } },
        ],
        fields: [],
        header: { top: 0, left: 0, width: 1440, height: 80 },
        footer: null,
        floating: [],
      }),
    })

  beforeEach(() => {
    act(() => {
      useDesignStore.getState().setSurface('board')
      useDesignStore.getState().setView('pc')
    })
  })

  it('판 높이는 홈페이지가 알려 준 페이지 높이 — 모르면 화면 한 칸, 섹션 이름 · 크기를 그린다', async () => {
    renderAt('/admin/pages/about/design')
    const frame = await canvas()
    const box = frame.parentElement as HTMLElement
    expect(box.style.height).toBe('900px')
    fromCanvas(frame, designMessage('ready'))
    fromCanvas(frame, layoutMsg(5200))
    await waitFor(() => expect(box.style.height).toBe('5200px'))
    const overlay = screen.getByTestId('board-overlay')
    expect(within(overlay).getByRole('button', { name: /^메인 배너/ })).toHaveTextContent('메인 배너1440 × 900')
    expect(within(overlay).getByText('소개')).toBeInTheDocument()
    expect(screen.getByText(/1440 × 5200/)).toBeInTheDocument()
  })

  it('이상한 자리 메시지 · 다른 주소에서 온 자리는 무시한다', async () => {
    renderAt('/admin/pages/about/design')
    const frame = await canvas()
    fromCanvas(frame, designMessage('layout', null, null, { value: '{"width":"x"}' }))
    fromCanvas(frame, layoutMsg(4000), 'https://evil.example')
    await new Promise((r) => setTimeout(r, 50))
    expect(screen.queryByTestId('board-overlay')).toBeNull()
  })

  it('이름표를 누르면 그 섹션을 고르고 파란 틀', async () => {
    const user = userEvent.setup()
    renderAt('/admin/pages/about/design')
    const frame = await canvas()
    fromCanvas(frame, layoutMsg(5200))
    await user.click(within(await screen.findByTestId('board-overlay')).getByRole('button', { name: /^소개/ }))
    expect(useDesignStore.getState().selection).toEqual({ sectionId: 'intro', field: null })
    const sections = screen.getAllByTestId('board-section')
    expect(sections.find((s) => s.dataset.section === 'intro')?.className).toContain('outline-[#0d99ff]')
  })

  it('슬라이드 단추를 누르면 판에 그 장으로 보낸다', async () => {
    const user = userEvent.setup()
    renderAt('/admin/pages/about/design')
    const frame = await canvas()
    const post = vi.spyOn(frame.contentWindow!, 'postMessage')
    fromCanvas(frame, designMessage('ready'))
    fromCanvas(frame, layoutMsg(5200))
    const group = await screen.findByRole('group', { name: '메인 배너 슬라이드' })
    expect(within(group).getByRole('button', { name: '슬라이드 1' })).toHaveAttribute('aria-pressed', 'true')
    await user.click(within(group).getByRole('button', { name: '슬라이드 3' }))
    expect(post).toHaveBeenCalledWith(designMessage('slide', 'hero', null, { value: '2' }), CLIENT)
  })

  it('판 안 휠은 판을 옮기고, ⌘ 휠은 확대한다', async () => {
    renderAt('/admin/pages/about/design')
    const frame = await canvas()
    fromCanvas(frame, layoutMsg(5200))
    const world = screen.getByTestId('canvas-world')
    const before = world.style.transform
    fromCanvas(frame, designMessage('wheel', null, null, { value: JSON.stringify({ dx: 0, dy: 300, x: 100, y: 100, zoom: false }) }))
    await waitFor(() => expect(world.style.transform).not.toBe(before))
    const zoom = Number(world.dataset.zoom)
    fromCanvas(frame, designMessage('wheel', null, null, { value: JSON.stringify({ dx: 0, dy: -100, x: 100, y: 100, zoom: true }) }))
    await waitFor(() => expect(Number(world.dataset.zoom)).toBeGreaterThan(zoom))
  })

  it('[실제 화면]을 고르면 예전 캔버스 — 판 표시 없이, 높이는 화면 한 칸', async () => {
    const user = userEvent.setup()
    renderAt('/admin/pages/about/design')
    const frame = await canvas()
    expect(frame.getAttribute('src')).toContain('&board=1')
    await user.click(screen.getByRole('radio', { name: '실제 화면' }))
    await waitFor(() => expect(screen.getByTitle('회사 소개 편집 화면').getAttribute('src')).not.toContain('board=1'))
    const live = screen.getByTitle('회사 소개 편집 화면') as HTMLIFrameElement
    fromCanvas(live, layoutMsg(5200))
    await new Promise((r) => setTimeout(r, 50))
    expect((live.parentElement as HTMLElement).style.height).toBe('900px')
    expect(screen.queryByTestId('board-overlay')).toBeNull()
    expect(screen.getByRole('radio', { name: '실제 화면' })).toHaveAttribute('aria-checked', 'true')
  })
})

describe('위 막대 · 왼쪽 패널 피그마식 (T-405c, 스튜디오 기획 16장)', () => {
  const ready = async () => {
    const router = renderAt('/admin/pages/about/design')
    const frame = await canvas()
    fromCanvas(frame, designMessage('ready'))
    return { router, frame }
  }

  it('가운데 화면 너비 — 기기마다, 나란히는 두 너비', async () => {
    const user = userEvent.setup()
    await ready()
    expect(screen.getByTestId('view-width')).toHaveTextContent('1440')
    await user.click(screen.getByRole('radio', { name: '모바일' }))
    expect(screen.getByTestId('view-width')).toHaveTextContent('390')
    await user.click(screen.getByRole('radio', { name: 'PC · 모바일 나란히' }))
    expect(screen.getByTestId('view-width')).toHaveTextContent('1440 · 390')
  })

  it('[확대 ▾] — 50 · 100 · 200% 와 확대 · 축소, 위 막대 숫자가 판 배율을 따른다', async () => {
    const user = userEvent.setup()
    await ready()
    await pickMenu(user, '확대 비율', '100%')
    await waitFor(() => expect(useDesignStore.getState().canvasZoom).toBeCloseTo(1, 2))
    expect(screen.getByRole('button', { name: '확대 비율' })).toHaveTextContent('100%')
    await pickMenu(user, '확대 비율', '200%')
    await waitFor(() => expect(useDesignStore.getState().canvasZoom).toBeCloseTo(2, 2))
    await pickMenu(user, '확대 비율', '50%')
    await waitFor(() => expect(useDesignStore.getState().canvasZoom).toBeCloseTo(0.5, 2))
    await pickMenu(user, '확대 비율', /^확대/)
    await waitFor(() => expect(useDesignStore.getState().canvasZoom).toBeGreaterThan(0.5))
    const fit = useDesignStore.getState().fitVersion
    await pickMenu(user, '확대 비율', /화면에 맞추기/)
    expect(useDesignStore.getState().fitVersion).toBe(fit + 1)
  }, 15000) // 위 막대 펼침을 여러 번 — CI 에서 5초를 넘기기도 한다

  it('[기록 ▾] — 이번에 고친 것을 누르면 그 전으로 되돌린다', async () => {
    const user = userEvent.setup()
    const { frame } = await ready()
    fromCanvas(frame, designMessage('edit', 'hero', 'main_title', { value: '새 제목' }))
    await waitFor(() => expect(useDesignSessionStore.getState().past).toHaveLength(1))
    const label = useDesignSessionStore.getState().past[0].op.label
    await pickMenu(user, '기록', label)
    expect(useDesignSessionStore.getState().past).toHaveLength(0)
    expect(useDesignSessionStore.getState().future).toHaveLength(1)
  })

  it('[발행 ▾] — 예약 발행 창 · 발행 안 한 페이지는 발행 취소가 꺼짐 · 미리보기', async () => {
    const user = userEvent.setup()
    await ready()
    await user.click(screen.getByRole('button', { name: '발행 더 보기' }))
    expect(screen.getByRole('menuitem', { name: /^발행 취소/ })).toBeDisabled()
    await user.click(screen.getByRole('menuitem', { name: /^예약 발행/ }))
    expect(await screen.findByRole('dialog', { name: '예약 발행' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: '취소' }))
    await waitFor(() => expect(screen.queryByRole('dialog', { name: '예약 발행' })).toBeNull())
    await pickMenu(user, '발행 더 보기', /발행 전에 미리보기/)
    expect(useDesignStore.getState().previewing).toBe('pc')
  }, 15000) // 위 막대 펼침을 여러 번 — CI 에서 5초를 넘기기도 한다

  it('⌘P 는 미리보기, 펼침은 Esc 로 닫힌다', async () => {
    const user = userEvent.setup()
    await ready()
    await user.click(screen.getByRole('button', { name: '기록' }))
    expect(screen.getByRole('menu', { name: '기록' })).toBeInTheDocument()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('menu', { name: '기록' })).toBeNull()
    await user.keyboard('{Meta>}p{/Meta}')
    expect(useDesignStore.getState().previewing).toBe('pc')
  })

  it('보는 사람 표시 · [메뉴] 에서 관리자 화면 · 사이트 설정으로', async () => {
    const user = userEvent.setup()
    const { router } = await ready()
    expect(screen.getByRole('img', { name: /^지금 보는 사람/ })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: '메뉴' }))
    expect(screen.getByRole('menuitem', { name: '사이트 설정' })).toBeInTheDocument()
    await user.click(screen.getByRole('menuitem', { name: '관리자 화면으로 돌아가기' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/admin/pages/about'))
  }, 15000) // 위 막대 펼침을 여러 번 — CI 에서 5초를 넘기기도 한다
})

describe('요소 디자인 칸 (T-406b, 스튜디오 기획 16.3 · 목업 오른쪽 칸)', () => {
  const ready = async () => {
    renderAt('/admin/pages/about/design')
    const frame = await canvas()
    const post = vi.spyOn(frame.contentWindow!, 'postMessage')
    fromCanvas(frame, designMessage('ready'))
    return { frame, post }
  }
  const lastOp = () =>
    useDesignSessionStore.getState().past.at(-1)?.op as { label: string; after: Record<string, unknown> } | undefined
  const textOf = (field: string) => (lastOp()?.after.text as Record<string, unknown> | undefined)?.[field]
  const pick = async (user: ReturnType<typeof userEvent.setup>, frame: HTMLIFrameElement, field: string) => {
    fromCanvas(frame, designMessage('select', 'hero', field))
    await user.click(screen.getByRole('tab', { name: '모양' }))
    return screen.findByTestId('element-design')
  }
  const layoutMsg = (fields: unknown[]) =>
    designMessage('layout', null, null, {
      value: JSON.stringify({
        width: 1440,
        height: 1300,
        viewport: 900,
        sections: [{ id: 'hero', type: 'HERO', box: { top: 0, left: 0, width: 1440, height: 900 } }],
        fields,
        header: null,
        footer: null,
        floating: [],
      }),
    })
  const photoHero = () =>
    section('hero', {
      label: '메인 배너',
      settings: [setting('main_title', '안녕하세요'), setting('sub_copy', '소개'), setting('hero_image_url', 'https://img.test/a.webp')],
    })

  it('글 — 굵기 · 줄 높이 · 글자 사이 · 정렬 · 투명도 · 글 뒤 배경(투명도 · 모서리)을 그 글에만, ⌘Z', async () => {
    const user = userEvent.setup()
    const { frame } = await ready()
    const panel = await pick(user, frame, 'main_title')
    const type = within(panel).getByRole('region', { name: '글자' })
    await user.selectOptions(within(type).getByRole('combobox', { name: '굵기' }), '600')
    // 굵기가 있으면 [굵게]도 켜진 것으로
    expect(within(type).getByRole('button', { name: '굵게' })).toHaveAttribute('aria-pressed', 'true')
    await user.type(within(type).getByLabelText('줄 높이'), '32')
    await user.type(within(type).getByLabelText('글자 사이'), '-0.5')
    await user.click(within(type).getByRole('button', { name: '가운데 정렬' }))
    const fill = within(panel).getByRole('region', { name: '채우기' })
    await user.clear(within(fill).getByLabelText('투명도'))
    await user.type(within(fill).getByLabelText('투명도'), '80')
    await user.type(within(fill).getByLabelText('글자색 16진수'), '112233')
    expect(textOf('main_title')).toEqual({
      pc: { weight: 600, lineHeight: 32, letterSpacing: -0.5, align: 'center', opacity: 80, color: '#112233' },
    })

    // 글 뒤 배경 — ＋ 로 넣고, 투명도는 색 안에(#RRGGBBAA), － 로 뺀다
    const bg = within(panel).getByRole('region', { name: '글 뒤 배경' })
    expect(bg).toHaveTextContent('없음')
    await user.click(within(bg).getByRole('button', { name: '글 뒤 배경 넣기' }))
    await user.click(within(bg).getByRole('button', { name: '색 #ffffff' }))
    await user.clear(within(bg).getByLabelText('글 뒤 배경 투명도'))
    await user.type(within(bg).getByLabelText('글 뒤 배경 투명도'), '50')
    await user.type(within(bg).getByLabelText('모서리'), '8')
    expect(textOf('main_title')).toMatchObject({ pc: { bg: '#ffffff80', radius: 8 } })
    await user.click(within(bg).getByRole('button', { name: '글 뒤 배경 빼기' }))
    expect((textOf('main_title') as { pc: Record<string, unknown> }).pc.bg).toBeUndefined()

    // ⌘Z — 뺀 배경이 다시
    act(() => {
      ;(document.activeElement as HTMLElement | null)?.blur()
    })
    fireEvent.keyDown(window, { key: 'z', metaKey: true })
    expect(
      await within(screen.getByTestId('element-design')).findByLabelText('글 뒤 배경 투명도')
    ).toHaveValue(50)
  }, 15000)

  it('여백 — 지금 기기만, 휴대폰은 PC 값을 흐리게 따르다가 정하면 휴대폰에만 · 네 방향 같이', async () => {
    const user = userEvent.setup()
    const { frame } = await ready()
    const panel = await pick(user, frame, 'sub_copy')
    const space = within(panel).getByRole('region', { name: '여백 · 간격' })
    await user.type(within(space).getByLabelText('바깥 여백 위'), '8')
    await user.click(within(space).getByRole('button', { name: '안쪽 여백 네 방향 같이' }))
    await user.type(within(space).getByLabelText('안쪽 여백 왼쪽'), '12')
    expect(textOf('sub_copy')).toEqual({ pc: { margin: { t: 8 }, padding: { t: 12, r: 12, b: 12, l: 12 } } })

    await user.click(screen.getByRole('radio', { name: '모바일' }))
    const mobile = within(screen.getByTestId('element-design')).getByRole('region', { name: '여백 · 간격' })
    const top = within(mobile).getByLabelText('바깥 여백 위')
    expect(top).toHaveValue(null)
    expect(top).toHaveAttribute('placeholder', '8')
    await user.type(top, '4')
    expect(textOf('sub_copy')).toMatchObject({ mobile: { margin: { t: 4 } } })
    await user.click(within(mobile).getByRole('button', { name: '여백 모두 기본으로' }))
    expect((textOf('sub_copy') as Record<string, unknown>).mobile).toBeUndefined()
    expect(textOf('sub_copy')).toMatchObject({ pc: { margin: { t: 8 } } })
  }, 15000)

  it('사진 — 채우기 · 비율 고정(판이 잰 크기로 높이도) · 모서리 · 테두리 · 투명도, [바꾸기]는 사진 창', async () => {
    sections = [photoHero(), INTRO]
    act(() => {
      useDesignStore.getState().setSurface('board')
      useDesignStore.getState().setView('pc')
    })
    const user = userEvent.setup()
    const { frame } = await ready()
    fromCanvas(
      frame,
      layoutMsg([{ sectionId: 'hero', field: 'hero_image_url', kind: 'image', box: { top: 100, left: 100, width: 800, height: 600 } }])
    )
    const panel = await pick(user, frame, 'hero_image_url')
    // 판이 잰 크기를 흐리게
    const size = within(panel).getByRole('region', { name: '위치 · 크기' })
    await waitFor(() => expect(within(size).getByLabelText('W')).toHaveAttribute('placeholder', '800'))
    // 사진은 X · Y 가 없다
    expect(within(size).queryByLabelText('X')).toBeNull()
    await user.click(within(size).getByRole('button', { name: '비율 고정' }))
    await user.type(within(size).getByLabelText('W'), '400')
    expect(textOf('hero_image_url')).toEqual({ pc: { ratioLock: true, w: 400, h: 300 } })

    const photo = within(panel).getByRole('region', { name: '사진' })
    await user.click(within(photo).getByRole('button', { name: '다 보이기' }))
    const corner = within(panel).getByRole('region', { name: '모서리 · 테두리' })
    await user.type(within(corner).getByLabelText('모서리'), '24')
    await user.click(within(corner).getByRole('button', { name: '테두리' }))
    fireEvent.change(within(within(panel).getByRole('region', { name: '효과' })).getByLabelText('투명도 막대'), {
      target: { value: '70' },
    })
    expect(textOf('hero_image_url')).toEqual({
      pc: { ratioLock: true, w: 400, h: 300, fit: 'contain', radius: 24, border: true, opacity: 70 },
    })
    await user.click(within(photo).getByRole('button', { name: /바꾸기/ }))
    expect(useDesignStore.getState().dialog).toEqual({ kind: 'image', sectionId: 'hero', field: 'hero_image_url' })
  }, 15000)

  it('버튼 — 판이 버튼이라고 알려 준 칸은 버튼 색 · 글자색 · 모서리', async () => {
    act(() => {
      useDesignStore.getState().setSurface('board')
      useDesignStore.getState().setView('pc')
    })
    const user = userEvent.setup()
    const { frame } = await ready()
    fromCanvas(
      frame,
      layoutMsg([{ sectionId: 'hero', field: 'sub_copy', kind: 'button', box: { top: 500, left: 100, width: 160, height: 48 } }])
    )
    const panel = await pick(user, frame, 'sub_copy')
    await waitFor(() => expect(within(panel).getByRole('region', { name: '모서리' })).toBeInTheDocument())
    expect(within(panel).queryByRole('region', { name: '글 뒤 배경' })).toBeNull()
    const fill = within(panel).getByRole('region', { name: '채우기' })
    await user.click(within(within(fill).getByRole('group', { name: '버튼 색 견본' })).getByRole('button', { name: '색 #0064ff' }))
    await user.type(within(fill).getByLabelText('글자색 16진수'), 'fff')
    await user.tab()
    await user.type(within(within(panel).getByRole('region', { name: '모서리' })).getByLabelText('모서리'), '99')
    expect(textOf('sub_copy')).toEqual({ pc: { bg: '#0064ff', color: '#ffffff', radius: 99 } })
  }, 15000)

  it('올리바 — X · Y 칸으로 옮기고, [섹션 가운데]는 판이 잰 자리로 거리를 정한다', async () => {
    templateRenderer = 'code'
    templateCode = 'TPL_OLIVA'
    act(() => {
      useDesignStore.getState().setSurface('board')
      useDesignStore.getState().setView('pc')
    })
    const user = userEvent.setup()
    const { frame } = await ready()
    fromCanvas(
      frame,
      layoutMsg([{ sectionId: 'hero', field: 'main_title', kind: 'text', box: { top: 200, left: 100, width: 200, height: 60 } }])
    )
    const panel = await pick(user, frame, 'main_title')
    const size = within(panel).getByRole('region', { name: '위치 · 크기' })
    await user.clear(within(size).getByLabelText('X'))
    await user.type(within(size).getByLabelText('X'), '30')
    expect(lastOp()?.after).toEqual({ move: { main_title: { pc: { x: 30, y: 0 } } } })
    await user.click(within(size).getByRole('button', { name: '섹션 가운데' }))
    // 지금 거리 30 + (가운데 620 − 판이 잰 왼쪽 100)
    expect(lastOp()?.after).toEqual({ move: { main_title: { pc: { x: 550, y: 0 } } } })
  }, 15000)
})

describe('링크 칸 (T-417b, 스튜디오 기획 16.3-1 · 목업 링크)', () => {
  const ready = async () => {
    act(() => {
      useDesignStore.getState().setSurface('board')
      useDesignStore.getState().setView('pc')
    })
    renderAt('/admin/pages/about/design')
    const frame = await canvas()
    fromCanvas(frame, designMessage('ready'))
    return frame
  }
  const lastOp = () =>
    useDesignSessionStore.getState().past.at(-1)?.op as { kind: string; label: string; after: Record<string, unknown> } | undefined
  const layoutMsg = (fields: unknown[]) =>
    designMessage('layout', null, null, {
      value: JSON.stringify({
        width: 1440,
        height: 1300,
        viewport: 900,
        sections: [{ id: 'hero', type: 'HERO', box: { top: 0, left: 0, width: 1440, height: 900 } }],
        fields,
        header: null,
        footer: null,
        floating: [],
      }),
    })
  const box = { top: 100, left: 100, width: 400, height: 60 }
  const pick = async (user: ReturnType<typeof userEvent.setup>, frame: HTMLIFrameElement, field: string) => {
    fromCanvas(frame, designMessage('select', 'hero', field))
    await user.click(screen.getByRole('tab', { name: '모양' }))
    const panel = await screen.findByTestId('element-design')
    return within(panel).getByRole('region', { name: '링크' })
  }

  it('글 — ＋ 로 걸고 페이지 · 다른 사이트(새 탭)로, － 로 빼면 디자인 값에서 지운다', async () => {
    const user = userEvent.setup()
    const frame = await ready()
    fromCanvas(frame, layoutMsg([{ sectionId: 'hero', field: 'main_title', kind: 'text', box }]))
    const link = await pick(user, frame, 'main_title')
    expect(link).toHaveTextContent('글 전체에 링크가 없어요')
    await user.click(within(link).getByRole('button', { name: '링크 걸기' }))
    const region = within(screen.getByTestId('element-design')).getByRole('region', { name: '링크' })
    await user.selectOptions(within(region).getByRole('combobox', { name: '링크 페이지' }), 'about')
    expect(lastOp()?.after).toEqual({ link: { main_title: { kind: 'page', page: 'about' } } })
    expect(within(region).getByTestId('link-to')).toHaveTextContent('📄 회사 소개 /about')

    await user.selectOptions(within(region).getByRole('combobox', { name: '링크 가는 곳' }), 'url')
    // 주소를 아직 안 넣었으면 저장하지 않는다
    expect(within(region).getByText('https:// 로 시작하는 주소를 넣어 주세요.')).toBeInTheDocument()
    await user.type(within(region).getByLabelText('링크 주소'), 'https://e.test{Enter}')
    await user.click(within(region).getByRole('button', { name: '새 탭으로 열기' }))
    expect(lastOp()?.after).toEqual({ link: { main_title: { kind: 'url', url: 'https://e.test', newTab: true } } })

    await user.click(within(region).getByRole('button', { name: '링크 빼기' }))
    expect(lastOp()?.after).toEqual({})
    expect(lastOp()?.label).toBe('메인 배너 · 링크 뺌')
  }, 15000)

  it('버튼 — 템플릿 주소 칸이 있으면 그 칸에 주소 글자로 (섹션으로 · 문의 창)', async () => {
    sections = [
      section('hero', {
        label: '메인 배너',
        settings: [setting('main_title', '안녕하세요'), setting('button_text', '상담'), setting('button_url', 'page:about')],
      }),
      INTRO,
    ]
    const user = userEvent.setup()
    const frame = await ready()
    fromCanvas(frame, layoutMsg([{ sectionId: 'hero', field: 'button_text', kind: 'button', box }]))
    const link = await pick(user, frame, 'button_text')
    // 지금 주소 칸 값을 그대로 보여 준다 — 버튼은 링크 빼기가 없다
    expect(within(link).getByRole('combobox', { name: '링크 가는 곳' })).toHaveValue('page')
    expect(within(link).getByRole('combobox', { name: '링크 페이지' })).toHaveValue('about')
    expect(within(link).queryByRole('button', { name: '링크 빼기' })).toBeNull()

    await user.selectOptions(within(link).getByRole('combobox', { name: '링크 가는 곳' }), 'anchor')
    await user.selectOptions(within(link).getByRole('combobox', { name: '링크 섹션' }), 'intro')
    expect(lastOp()).toMatchObject({ kind: 'fields', after: { button_url: { value: '#section-intro' } } })
    await user.selectOptions(within(link).getByRole('combobox', { name: '링크 가는 곳' }), 'consult')
    expect(lastOp()).toMatchObject({ kind: 'fields', after: { button_url: { value: '#consult' } } })
    // 새 탭은 템플릿이 정한다
    await user.selectOptions(within(link).getByRole('combobox', { name: '링크 가는 곳' }), 'url')
    expect(within(link).queryByRole('button', { name: '새 탭으로 열기' })).toBeNull()
  }, 15000)

  it('주소 칸이 없는 템플릿 링크 — 🔒 · 메뉴 관리로, 판에는 고른 섹션만 🔒 · 링크 단 칸은 🔗', async () => {
    sections = [
      section('hero', {
        label: '메인 배너',
        settings: [setting('main_title', '안녕하세요'), setting('sub_copy', '소개')],
        style: { link: { sub_copy: { kind: 'page', page: 'about' } } },
      }),
      INTRO,
    ]
    const user = userEvent.setup()
    const frame = await ready()
    fromCanvas(
      frame,
      layoutMsg([
        { sectionId: 'hero', field: 'main_title', kind: 'link', box },
        { sectionId: 'hero', field: 'sub_copy', kind: 'text', box: { ...box, top: 200 } },
      ])
    )
    // 고르기 전에는 🔗 하나만
    await waitFor(() => expect(screen.getAllByTestId('link-badge')).toHaveLength(1))
    expect(screen.getByTestId('link-badge')).toHaveAttribute('title', '🔗 📄 회사 소개 /about')
    const link = await pick(user, frame, 'main_title')
    expect(link).toHaveTextContent('🔒 템플릿이 정한 링크예요')
    expect(within(link).getByRole('link', { name: /메뉴 관리에서 바꾸기/ })).toHaveAttribute('href', '/admin/site/menu')
    await waitFor(() => expect(screen.getAllByTestId('link-badge')).toHaveLength(2))
  }, 15000)

  it('지운 페이지로 가는 링크 — 판 ⚠ · 칸 경고', async () => {
    sections = [
      section('hero', {
        label: '메인 배너',
        settings: [setting('main_title', '안녕하세요')],
        style: { link: { main_title: { kind: 'page', page: 'event-2025' } } },
      }),
      INTRO,
    ]
    const user = userEvent.setup()
    const frame = await ready()
    fromCanvas(frame, layoutMsg([{ sectionId: 'hero', field: 'main_title', kind: 'text', box }]))
    await waitFor(() => expect(screen.getByTestId('link-badge')).toHaveTextContent('⚠'))
    const link = await pick(user, frame, 'main_title')
    expect(within(link).getByText(/이 페이지는 지웠어요/)).toBeInTheDocument()
  }, 15000)
  it('글 일부 링크 (T-417c) — 판의 ⌘K 로 창, 고른 주소 · 빼기 · 그만두기를 판에 돌려준다', async () => {
    sections = [
      section('hero', { label: '메인 배너', settings: [setting('main_title', '안녕하세요'), { ...setting('sub_copy', '소개 글'), value_type: 'RICH_TEXT' }] }),
      INTRO,
    ]
    const user = userEvent.setup()
    const frame = await ready()
    const post = vi.spyOn(frame.contentWindow!, 'postMessage')
    const sent = () => post.mock.calls.map(([m]) => m as { type: string; value?: string | null }).filter((m) => m.type === 'textlink')

    // 서식 글 칸은 [링크]에 ⌘K 안내
    fromCanvas(frame, layoutMsg([{ sectionId: 'hero', field: 'sub_copy', kind: 'text', box }]))
    const link = await pick(user, frame, 'sub_copy')
    expect(link).toHaveTextContent('몇 글자를 고르면 [🔗 링크] 단추가 나와요')

    fromCanvas(frame, designMessage('textlink', 'hero', 'sub_copy', { value: JSON.stringify({ text: '소개', href: null }) }))
    let dialog = await screen.findByRole('dialog', { name: '글 일부에 링크' })
    expect(dialog).toHaveTextContent('고른 글 · 소개')
    expect(within(dialog).queryByRole('button', { name: '링크 빼기' })).toBeNull()
    expect(within(dialog).getByRole('button', { name: '링크 걸기' })).toBeDisabled()
    await user.selectOptions(within(dialog).getByRole('combobox', { name: '링크 페이지' }), 'about')
    await user.click(within(dialog).getByRole('button', { name: '링크 걸기' }))
    await waitFor(() => expect(sent().at(-1)?.value).toBe('page:about'))
    expect(screen.queryByRole('dialog', { name: '글 일부에 링크' })).toBeNull()

    // 링크 안 — 지금 주소로 열고 [링크 빼기]는 빈 답
    fromCanvas(frame, designMessage('textlink', 'hero', 'sub_copy', { value: JSON.stringify({ text: '소개', href: 'https://e.test' }) }))
    dialog = await screen.findByRole('dialog', { name: '글 일부에 링크' })
    expect(within(dialog).getByLabelText('링크 주소')).toHaveValue('https://e.test')
    await user.click(within(dialog).getByRole('button', { name: '링크 빼기' }))
    await waitFor(() => expect(sent().at(-1)?.value).toBe(''))

    // 취소는 null — 판이 고치기를 이어 간다
    fromCanvas(frame, designMessage('textlink', 'hero', 'sub_copy', { value: JSON.stringify({ text: '소개', href: null }) }))
    dialog = await screen.findByRole('dialog', { name: '글 일부에 링크' })
    await user.click(within(dialog).getByRole('button', { name: '취소' }))
    await waitFor(() => expect(sent()).toHaveLength(3))
    expect(sent().at(-1)?.value).toBeNull()
  }, 15000)

  it('지운 섹션으로 가는 링크는 판 ⚠ · 발행 창 [고치기]는 그 칸의 [모양] → [링크]로 (T-417c)', async () => {
    sections = [
      section('hero', {
        label: '메인 배너',
        settings: [setting('main_title', '안녕하세요')],
        style: { link: { main_title: { kind: 'anchor', section: 'gone-section' } } },
      }),
      INTRO,
    ]
    checkResult = {
      errors: [],
      warnings: [
        {
          level: 'warning',
          code: 'LINK_BROKEN',
          message: '이 페이지에 없는 섹션으로 가는 링크예요',
          page_key: 'about',
          section_id: 'hero',
          section_label: '메인 배너',
          field_key: 'main_title',
        },
      ],
    }
    const user = userEvent.setup()
    const frame = await ready()
    fromCanvas(frame, layoutMsg([{ sectionId: 'hero', field: 'main_title', kind: 'text', box }]))
    await waitFor(() => expect(screen.getByTestId('link-badge')).toHaveTextContent('⚠'))
    await user.click(await screen.findByRole('button', { name: /^발행(?! 이력| 더 보기)/ }))
    const dialog = await screen.findByRole('dialog', { name: '회사 소개 발행 전 검사' })
    expect(within(dialog).getByRole('note')).toHaveTextContent('고칠 링크 1개')
    await user.click(within(dialog).getByRole('button', { name: '고치기' }))
    expect(useDesignStore.getState().selection).toEqual({ sectionId: 'hero', field: 'main_title' })
    expect(useDesignStore.getState().tab).toBe('design')
    const panel = await screen.findByTestId('element-design')
    expect(within(panel).getByRole('region', { name: '링크' })).toBeInTheDocument()
    await waitFor(() => expect(useDesignStore.getState().linkFocus).toBeNull())
  }, 15000)
  it('글 안 링크 목록 (T-417c, 목업 inlBox) — 가는 곳을 보이고 하나씩 빼면 글자는 남긴다', async () => {
    sections = [
      section('hero', {
        label: '메인 배너',
        settings: [
          setting('main_title', '안녕하세요'),
          {
            ...setting('sub_copy', '<a href="page:about">회사</a> 소개와 <a href="https://e.test">바깥</a>'),
            value_type: 'RICH_TEXT',
          },
        ],
      }),
      INTRO,
    ]
    const user = userEvent.setup()
    const frame = await ready()
    fromCanvas(frame, layoutMsg([{ sectionId: 'hero', field: 'sub_copy', kind: 'text', box }]))
    const link = await pick(user, frame, 'sub_copy')
    expect(link).toHaveTextContent('글 안 링크 2개')
    const list = within(link).getByRole('list', { name: '글 안 링크' })
    expect(within(list).getAllByRole('listitem').map((li) => li.textContent)).toEqual([
      '“회사”📄 회사 소개 /about',
      '“바깥”🌐 https://e.test',
    ])
    await user.click(within(list).getByRole('button', { name: '“회사” 링크 빼기' }))
    expect(lastOp()).toMatchObject({
      kind: 'fields',
      label: '메인 배너 · 글 안 링크 뺌',
      after: { sub_copy: { value: '회사 소개와 <a href="https://e.test">바깥</a>', format: 'rich' } },
    })
  }, 15000)
})

describe('작은 도구 (T-407, 스튜디오 기획 16.4 · 목업 copyBtns · 단축키 모음)', () => {
  const ready = async () => {
    act(() => {
      useDesignStore.getState().setSurface('board')
      useDesignStore.getState().setView('pc')
      useDesignStore.setState({ designClip: null, shortcutsOpen: false })
    })
    renderAt('/admin/pages/about/design')
    const frame = await canvas()
    fromCanvas(frame, designMessage('ready'))
    return frame
  }
  const lastOp = () =>
    useDesignSessionStore.getState().past.at(-1)?.op as
      | { kind: string; label: string; sectionId: string; after: Record<string, unknown> }
      | undefined
  const panelOf = async (user: ReturnType<typeof userEvent.setup>, frame: HTMLIFrameElement, field: string) => {
    fromCanvas(frame, designMessage('select', 'hero', field))
    await user.click(screen.getByRole('tab', { name: '모양' }))
    return screen.findByTestId('element-design')
  }

  it('디자인 복사 · 붙이기 — 단추와 판에서 누른 ⌘⌥V 가 같고, 모양만 옮긴다', async () => {
    sections = [
      section('hero', {
        label: '메인 배너',
        settings: [setting('main_title', '안녕하세요'), setting('sub_copy', '소개')],
        style: { text: { main_title: { pc: { color: '#ff0000', size: 40, w: 300 } } } },
      }),
      INTRO,
    ]
    const user = userEvent.setup()
    const frame = await ready()
    let panel = await panelOf(user, frame, 'sub_copy')
    // 아직 복사한 게 없으면 붙이기는 흐리게
    expect(within(panel).getByRole('button', { name: '디자인 붙이기' })).toBeDisabled()
    await user.click(within(panel).getByRole('button', { name: '디자인 복사' }))
    expect(toastInfo).toHaveBeenLastCalledWith('이 요소는 아직 디자인을 바꾸지 않았어요.')

    panel = await panelOf(user, frame, 'main_title')
    await user.click(within(panel).getByRole('button', { name: '디자인 복사' }))
    expect(toastSuccess).toHaveBeenLastCalledWith('디자인을 복사했어요 — 다른 요소를 고르고 붙이기 (⌘⌥V)')

    panel = await panelOf(user, frame, 'sub_copy')
    expect(within(panel).getByRole('button', { name: '디자인 붙이기' })).toBeEnabled()
    // 판 안에서 누른 단축키는 key 메시지로 온다
    fromCanvas(frame, designMessage('key', null, null, { value: 'pasteDesign' }))
    await waitFor(() => expect(lastOp()?.label).toBe('메인 배너 · 서브 문구 디자인 붙임'))
    expect(lastOp()?.after).toMatchObject({
      text: { main_title: { pc: { color: '#ff0000', size: 40, w: 300 } }, sub_copy: { pc: { color: '#ff0000', size: 40 } } },
    })
    expect((lastOp()?.after as { text: { sub_copy: { pc: object } } }).text.sub_copy.pc).not.toHaveProperty('w')
  }, 15000)

  it('단축키 모음 — ⌘ / 와 왼쪽 위 메뉴로 열린다', async () => {
    const user = userEvent.setup()
    await ready()
    await user.keyboard('{Meta>}/{/Meta}')
    const dialog = await screen.findByRole('dialog', { name: '단축키 모음' })
    expect(within(dialog).getByText('디자인만 복사')).toBeInTheDocument()
    expect(within(dialog).getByRole('region', { name: '확대 · 축소' })).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: /닫기/ }))
    expect(screen.queryByRole('dialog', { name: '단축키 모음' })).toBeNull()
    await user.click(screen.getByRole('button', { name: '메뉴' }))
    await user.click(await screen.findByRole('menuitem', { name: /단축키 모음/ }))
    expect(await screen.findByRole('dialog', { name: '단축키 모음' })).toBeInTheDocument()
  }, 15000)
})

describe('여러 개 고르기 (T-408a, 스튜디오 기획 16.3 · 목업 multiPanel)', () => {
  const ready = async () => {
    act(() => {
      useDesignStore.getState().setSurface('board')
      useDesignStore.getState().setView('pc')
      useDesignStore.setState({ designClip: null, multi: [] })
    })
    renderAt('/admin/pages/about/design')
    const frame = await canvas()
    const post = vi.spyOn(frame.contentWindow!, 'postMessage')
    fromCanvas(frame, designMessage('ready'))
    return { frame, post }
  }
  const lastOp = () =>
    useDesignSessionStore.getState().past.at(-1)?.op as { label: string; after: Record<string, unknown> } | undefined
  const hero = () =>
    section('hero', {
      label: '메인 배너',
      settings: [setting('main_title', '안녕하세요'), setting('sub_copy', '소개'), setting('cta_text', '문의')],
      style: { text: { main_title: { pc: { color: '#ff0000', size: 40 } } } },
    })

  it('Shift 로 더하고 빼면 "N개 고름" 칸 — 캔버스에 목록을 알리고, 줄 맞추기 · 같은 간격 · 함께 끈 거리를 한 번에 저장', async () => {
    templateRenderer = 'code'
    templateCode = 'TPL_OLIVA'
    sections = [hero(), INTRO]
    const user = userEvent.setup()
    const { frame, post } = await ready()
    fromCanvas(frame, designMessage('select', 'hero', 'main_title'))
    fromCanvas(frame, designMessage('multi', 'hero', 'sub_copy'))
    await user.click(screen.getByRole('tab', { name: '모양' }))
    const panel = await screen.findByTestId('multi-design')
    expect(within(panel).getByText('2개 고름')).toBeInTheDocument()
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(
        designMessage('multi', 'hero', null, { value: JSON.stringify(['main_title', 'sub_copy']) }),
        CLIENT
      )
    )
    // 하나 더 · 레이어 목록에서도 Shift 로 고른 줄
    fromCanvas(frame, designMessage('multi', 'hero', 'cta_text'))
    expect(await within(panel).findByText('3개 고름')).toBeInTheDocument()

    // 왼쪽 맞춤 — 캔버스가 재도록 요청
    await user.click(within(panel).getByRole('button', { name: '왼쪽 맞춤' }))
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(
        designMessage('arrange', 'hero', null, {
          value: JSON.stringify({ fields: ['main_title', 'sub_copy', 'cta_text'], action: 'l' }),
        }),
        CLIENT
      )
    )
    fromCanvas(
      frame,
      designMessage('moves', 'hero', null, {
        value: JSON.stringify({
          device: 'pc',
          action: 'l',
          moves: [
            { field: 'sub_copy', x: -30, y: 0 },
            { field: 'cta_text', x: -12, y: 0 },
          ],
        }),
      })
    )
    expect(lastOp()).toMatchObject({
      label: '메인 배너 · 2개 왼쪽 맞춤',
      after: { move: { sub_copy: { pc: { x: -30, y: 0 } }, cta_text: { pc: { x: -12, y: 0 } } } },
    })
    // 같은 간격 — 가로 · 40px
    await user.click(within(panel).getByRole('button', { name: '가로로' }))
    const gap = within(panel).getByLabelText('간격')
    await user.clear(gap)
    await user.type(gap, '40')
    await user.click(within(panel).getByRole('button', { name: /지금 한 번 맞추기/ }))
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(
        designMessage('arrange', 'hero', null, {
          value: JSON.stringify({ fields: ['main_title', 'sub_copy', 'cta_text'], action: 'h', gap: 40 }),
        }),
        CLIENT
      )
    )
    // 빼기 — 2개 아래면 하나 고르기로
    fromCanvas(frame, designMessage('multi', 'hero', 'cta_text'))
    fromCanvas(frame, designMessage('multi', 'hero', 'sub_copy'))
    await waitFor(() => expect(screen.queryByTestId('multi-design')).toBeNull())
    expect(useDesignStore.getState().exactField).toBe('main_title')
    // 다른 섹션 칸은 그 칸 하나만
    fromCanvas(frame, designMessage('multi', 'hero', 'sub_copy'))
    fromCanvas(frame, designMessage('multi', 'intro', 'main_title'))
    expect(useDesignStore.getState().multi).toEqual([])
    expect(useDesignStore.getState().selection.sectionId).toBe('intro')
  }, 20000)

  it('레이어 목록에서도 Shift 로 — 고른 줄이 둘 다 파랗다', async () => {
    templateRenderer = 'code'
    templateCode = 'TPL_OLIVA'
    sections = [hero(), INTRO]
    const user = userEvent.setup()
    await ready()
    const tree = screen.getByRole('tree')
    await user.click(within(tree).getByRole('button', { name: /^메인 배너$/ }))
    await user.click(await within(tree).findByRole('button', { name: '메인 제목' }))
    await user.keyboard('{Shift>}')
    await user.click(within(tree).getByRole('button', { name: '서브 문구' }))
    await user.keyboard('{/Shift}')
    expect(useDesignStore.getState().multi).toEqual(['main_title', 'sub_copy'])
    const rows = within(tree).getAllByRole('treeitem', { selected: true }).map((r) => r.textContent)
    expect(rows.some((t) => t?.includes('안녕하세요'))).toBe(true)
    expect(rows.some((t) => t?.includes('소개'))).toBe(true)
  }, 20000)

  it('옮기기를 안 켠 템플릿은 줄 맞추기를 막고, 디자인 붙이기는 고른 칸마다 한 번에', async () => {
    templateRenderer = 'theme'
    templateCode = 'TPL_THEME'
    sections = [hero(), INTRO]
    const user = userEvent.setup()
    const { frame } = await ready()
    fromCanvas(frame, designMessage('select', 'hero', 'main_title'))
    await user.click(screen.getByRole('tab', { name: '모양' }))
    await user.click(within(await screen.findByTestId('element-design')).getByRole('button', { name: '디자인 복사' }))
    fromCanvas(frame, designMessage('select', 'hero', 'sub_copy'))
    fromCanvas(frame, designMessage('multi', 'hero', 'cta_text'))
    const panel = await screen.findByTestId('multi-design')
    expect(within(panel).getByRole('button', { name: '왼쪽 맞춤' })).toBeDisabled()
    expect(within(panel).getByText(/아직 글을 옮길 수 없어서/)).toBeInTheDocument()
    await user.click(within(panel).getByRole('button', { name: '고른 요소에 디자인 붙이기' }))
    expect(lastOp()).toMatchObject({
      label: '메인 배너 · 2개 디자인 붙임',
      after: {
        text: {
          sub_copy: { pc: { color: '#ff0000', size: 40 } },
          cta_text: { pc: { color: '#ff0000', size: 40 } },
        },
      },
    })
    // Esc — 다 풀기
    fromCanvas(frame, designMessage('key', null, null, { value: 'escape' }))
    await waitFor(() => expect(useDesignStore.getState().multi).toEqual([]))
  }, 20000)
})

describe('자동 간격 묶음 (T-408b, 스튜디오 기획 16.3 · 목업 groupSec)', () => {
  const ready = async () => {
    act(() => {
      useDesignStore.getState().setSurface('board')
      useDesignStore.getState().setView('pc')
      useDesignStore.setState({ designClip: null, multi: [] })
    })
    renderAt('/admin/pages/about/design')
    const frame = await canvas()
    fromCanvas(frame, designMessage('ready'))
    return frame
  }
  const lastOp = () =>
    useDesignSessionStore.getState().past.at(-1)?.op as { label: string; after: Record<string, unknown> } | undefined
  const hero = (style = {}) =>
    section('hero', {
      label: '메인 배너',
      settings: [setting('main_title', '안녕하세요'), setting('sub_copy', '소개'), setting('cta_text', '문의')],
      style,
    })

  it('여러 개 고른 뒤 [묶기] — 판에 보이는 차례대로 · 정한 방향 · 간격, 묶인 요소를 고르면 묶음 칸 · 풀기', async () => {
    templateRenderer = 'code'
    templateCode = 'TPL_OLIVA'
    sections = [hero(), INTRO]
    const user = userEvent.setup()
    const frame = await ready()
    // 판 자리 — sub_copy 가 위, main_title 이 아래
    act(() =>
      useDesignStore.getState().setBoardLayout('pc', {
        width: 1440,
        height: 900,
        viewport: 900,
        sections: [],
        fields: [
          { sectionId: 'hero', field: 'main_title', kind: 'text', box: { top: 300, left: 0, width: 100, height: 40 } },
          { sectionId: 'hero', field: 'sub_copy', kind: 'text', box: { top: 100, left: 0, width: 100, height: 40 } },
        ],
        header: null,
        footer: null,
        floating: [],
      })
    )
    fromCanvas(frame, designMessage('select', 'hero', 'main_title'))
    fromCanvas(frame, designMessage('multi', 'hero', 'sub_copy'))
    await user.click(screen.getByRole('tab', { name: '모양' }))
    const panel = await screen.findByTestId('multi-design')
    const gap = within(panel).getByRole('spinbutton', { name: '간격' })
    await user.clear(gap)
    await user.type(gap, '32')
    await user.click(within(panel).getByRole('button', { name: '묶기' }))
    const op = lastOp()!
    expect(op.label).toBe('메인 배너 · 2개 자동 간격으로 묶음')
    const groups = op.after.groups as { id: string; dir: string; gap: number; fields: string[] }[]
    expect(groups).toHaveLength(1)
    expect(groups[0]).toMatchObject({ dir: 'v', gap: 32, fields: ['sub_copy', 'main_title'] })
  }, 20000)

  it('묶인 요소 하나를 고르면 [자동 간격 묶음] 칸 — 방향 · 간격 바꾸기 · 풀기', async () => {
    templateRenderer = 'code'
    templateCode = 'TPL_OLIVA'
    sections = [hero({ groups: [{ id: 'g1', dir: 'v', gap: 24, fields: ['main_title', 'sub_copy'] }] }), INTRO]
    const user = userEvent.setup()
    const frame = await ready()
    fromCanvas(frame, designMessage('select', 'hero', 'sub_copy'))
    await user.click(screen.getByRole('tab', { name: '모양' }))
    const sec = within(await screen.findByTestId('element-design')).getByRole('region', { name: '자동 간격 묶음' })
    expect(within(sec).getByText(/2개가 묶여 있어요/)).toBeInTheDocument()
    await user.click(within(sec).getByRole('button', { name: '가로로 놓기' }))
    expect(lastOp()).toMatchObject({
      label: '메인 배너 · 자동 간격 묶음 방향',
      after: { groups: [{ id: 'g1', dir: 'h', gap: 24, fields: ['main_title', 'sub_copy'] }] },
    })
    await user.click(within(sec).getByRole('button', { name: /묶음 풀기/ }))
    expect(lastOp()?.label).toBe('메인 배너 · 자동 간격 묶음 풀기')
    expect(lastOp()?.after).not.toHaveProperty('groups')
  }, 20000)
})
