import type { ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { DEFAULT_POPUP_LAYOUT, EMPTY_FLOATING_LAYOUT } from '@cms/types'
import {
  FLOATING_KEY,
  type FloatingView,
  useDiscardFloatingDraft,
  useFloatingLayout,
  usePublishFloating,
  useSaveFloatingDraft,
} from '@/hooks/useFloatingLayout'
import { POPUPS_KEY } from '@/hooks/usePopups'

// 떠 있는 요소 위치 (T-379) — 초안 저장 · 버리기 · 공개

const { get, put, post, del } = vi.hoisted(() => ({
  get: vi.fn(),
  put: vi.fn(),
  post: vi.fn(),
  del: vi.fn(),
}))
vi.mock('@/lib/api', () => ({ api: { get, put, post, delete: del } }))

const ok = (data: unknown) => Promise.resolve({ data: { data } })

const QUICK = { x_edge: 'right', x: 24, x_unit: 'px', y_edge: 'top', y: 40, y_unit: '%' } as const

const view = (extra: Partial<FloatingView> = {}): FloatingView => ({
  layout: EMPTY_FLOATING_LAYOUT,
  published: null,
  has_draft: false,
  popups: [],
  ...extra,
})

let client: QueryClient
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={client}>{children}</QueryClientProvider>
)

beforeEach(() => {
  vi.clearAllMocks()
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
})

describe('useFloatingLayout', () => {
  it('스튜디오가 그릴 위치를 불러온다', async () => {
    get.mockReturnValue(ok(view({ has_draft: true })))
    const { result } = renderHook(() => useFloatingLayout(), { wrapper })
    await waitFor(() => expect(result.current.data?.has_draft).toBe(true))
    expect(get).toHaveBeenCalledWith('/v1/site-settings/floating')
  })

  it('enabled 가 false 면 부르지 않는다', () => {
    renderHook(() => useFloatingLayout({ enabled: false }), { wrapper })
    expect(get).not.toHaveBeenCalled()
  })
})

describe('초안 저장 · 버리기', () => {
  it('저장하면 팝업을 빼도 빈 목록으로 보내고, 받은 값을 캐시에 넣는다', async () => {
    const saved = view({
      has_draft: true,
      layout: { grouped: true, items: { quick_menu: { pc: QUICK, mobile: null, hidden_pages: [] } } },
    })
    put.mockReturnValue(ok(saved))
    const { result } = renderHook(() => useSaveFloatingDraft(), { wrapper })
    const layout = saved.layout
    await act(() => result.current.mutateAsync({ layout }))
    expect(put).toHaveBeenCalledWith('/v1/site-settings/floating', { popups: {}, layout })
    expect(client.getQueryData(FLOATING_KEY)).toEqual(saved)
  })

  it('팝업 위치도 함께 보낸다', async () => {
    put.mockReturnValue(ok(view()))
    const { result } = renderHook(() => useSaveFloatingDraft(), { wrapper })
    const popups = { p1: { ...DEFAULT_POPUP_LAYOUT, mobile: 'sheet' as const } }
    await act(() => result.current.mutateAsync({ layout: EMPTY_FLOATING_LAYOUT, popups }))
    expect(put.mock.calls[0][1].popups).toEqual(popups)
  })

  it('버리면 공개본으로 돌아온 값을 캐시에 넣는다', async () => {
    del.mockReturnValue(ok(view()))
    client.setQueryData(FLOATING_KEY, view({ has_draft: true }))
    const { result } = renderHook(() => useDiscardFloatingDraft(), { wrapper })
    await act(() => result.current.mutateAsync())
    expect(del).toHaveBeenCalledWith('/v1/site-settings/floating/draft')
    expect(client.getQueryData<FloatingView>(FLOATING_KEY)?.has_draft).toBe(false)
  })
})

describe('usePublishFloating', () => {
  it('공개하면 바뀌었는지 돌려주고 위치 · 팝업 목록을 다시 받는다', async () => {
    post.mockReturnValue(ok({ changed: true }))
    const spy = vi.spyOn(client, 'invalidateQueries')
    const { result } = renderHook(() => usePublishFloating(), { wrapper })
    let changed = false
    await act(async () => {
      changed = await result.current.mutateAsync()
    })
    expect(changed).toBe(true)
    expect(post).toHaveBeenCalledWith('/v1/site-settings/floating/publish')
    expect(spy).toHaveBeenCalledWith({ queryKey: FLOATING_KEY })
    expect(spy).toHaveBeenCalledWith({ queryKey: POPUPS_KEY })
  })
})
