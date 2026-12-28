import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router'
import { DEFAULT_POPUP_LAYOUT, EMPTY_FLOATING_LAYOUT } from '@cms/types'
import { FloatingElements } from '@/components/design/FloatingElements'
import { PopupInspector } from '@/components/design/PopupInspector'
import type { FloatingView } from '@/hooks/useFloatingLayout'
import { popupIdOf, popupLiveNow, popupTarget } from '@/lib/floatingStudio'
import { useDesignStore } from '@/stores/designStore'

// 스튜디오 팝업 위치 · 크기 · 휴대폰 시트 (T-381, 스튜디오 기획 5.3)

const { get, put } = vi.hoisted(() => ({ get: vi.fn(), put: vi.fn() }))
vi.mock('@/lib/api', () => ({ api: { get, put, post: vi.fn(), delete: vi.fn() } }))
vi.mock('@/hooks/useFloatingTemplate', () => ({ useFloatingTemplate: () => ({ isCode: true, quickMenu: false }) }))

const ok = (data: unknown) => Promise.resolve({ data: { data } })
const POPUP = {
  id: 'p1',
  title: '겨울 이벤트',
  image_url: '/a.webp',
  link_url: null,
  new_window: false,
  starts_at: null,
  ends_at: '2000-01-01T00:00:00Z',
  display_order: 0,
  is_active: true,
  created_at: '',
  updated_at: '',
}
const view = (): FloatingView => ({
  layout: EMPTY_FLOATING_LAYOUT,
  published: null,
  has_draft: false,
  popups: [{ id: 'p1', title: '겨울 이벤트', layout: DEFAULT_POPUP_LAYOUT, published: null, has_draft: false }],
})

let client: QueryClient
const wrapper = ({ children }: { children: ReactNode }) => (
  <MemoryRouter>
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  </MemoryRouter>
)

beforeEach(() => {
  vi.clearAllMocks()
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  useDesignStore.getState().reset()
  get.mockImplementation((url: string) => ok(url.endsWith('/popups') ? [POPUP] : view()))
  put.mockImplementation((_url, body) => ok({ ...view(), has_draft: true, popups: [{ ...view().popups[0], layout: body.popups.p1 }] }))
})
afterEach(cleanup)

describe('팝업 도우미', () => {
  it('popup:{id}', () => {
    expect(popupTarget('p1')).toBe('popup:p1')
    expect(popupIdOf('popup:p1')).toBe('p1')
    expect(popupIdOf('buttons')).toBeNull()
    expect(popupIdOf(null)).toBeNull()
  })

  it('지금 보일 기간인지', () => {
    const now = Date.parse('2026-12-26T00:00:00Z')
    expect(popupLiveNow({ is_active: true, starts_at: null, ends_at: null }, now)).toBe(true)
    expect(popupLiveNow({ is_active: false, starts_at: null, ends_at: null }, now)).toBe(false)
    expect(popupLiveNow({ is_active: true, starts_at: '2027-01-01T00:00:00Z', ends_at: null }, now)).toBe(false)
    expect(popupLiveNow({ is_active: true, starts_at: null, ends_at: '2026-12-01T00:00:00Z' }, now)).toBe(false)
  })
})

describe('스튜디오 팝업', () => {
  it('[요소] 목록에 팝업 — 누르면 고른다', async () => {
    render(<FloatingElements />, { wrapper })
    fireEvent.click(await screen.findByRole('button', { name: '팝업 · 겨울 이벤트' }))
    expect(useDesignStore.getState().floatingTarget).toBe('popup:p1')
  })

  it('PC — 9칸 · 크기를 바꾸면 그 팝업 초안만 저장', async () => {
    render(<PopupInspector popupId="p1" />, { wrapper })
    expect(await screen.findByRole('status')).toHaveTextContent('기간 밖')
    fireEvent.click(screen.getByRole('radio', { name: '오른쪽 아래' }))
    fireEvent.click(await screen.findByRole('radio', { name: '크게' }))
    await waitFor(() => expect(put).toHaveBeenCalled(), { timeout: 2000 })
    const body = put.mock.calls.at(-1)?.[1]
    expect(body.popups.p1).toMatchObject({ size: 'large', mobile: 'center', pc: { x_edge: 'right', y_edge: 'bottom' } })
    expect(body.layout).toEqual(EMPTY_FLOATING_LAYOUT)
  })

  it('모바일 — 자유 배치 없이 가운데 · 아래 시트', async () => {
    useDesignStore.getState().setDevice('mobile')
    render(<PopupInspector popupId="p1" />, { wrapper })
    fireEvent.click(await screen.findByRole('radio', { name: '아래 시트' }))
    expect(screen.queryByRole('radiogroup', { name: '9칸 위치' })).toBeNull()
    await waitFor(() => expect(put).toHaveBeenCalled(), { timeout: 2000 })
    expect(put.mock.calls.at(-1)?.[1].popups.p1.mobile).toBe('sheet')
  })

  it('이미지 · 링크 · 기간은 팝업 관리와 같은 폼', async () => {
    render(<PopupInspector popupId="p1" />, { wrapper })
    const edit = await screen.findByRole('button', { name: '이미지 · 링크 · 기간 고치기' })
    await waitFor(() => expect(edit).toBeEnabled())
    fireEvent.click(edit)
    expect(screen.getByRole('dialog', { name: '팝업 고치기' })).toBeInTheDocument()
    expect(screen.getByLabelText('팝업 이름')).toHaveValue('겨울 이벤트')
  })
})
