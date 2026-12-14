import type { ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { SERVER_SAVE_DELAY_MS, usePostTableLayoutSync } from '@/hooks/usePostTableLayoutSync'
import { usePostTableLayoutStore } from '@/stores/postTableLayoutStore'

const { get, put, del } = vi.hoisted(() => ({ get: vi.fn(), put: vi.fn(), del: vi.fn() }))
vi.mock('@/lib/api', () => ({ api: { get, put, delete: del } }))

describe('글 표 열 설정 서버 저장 순서', () => {
  it('늦게 온 예전 저장 응답이 그 뒤의 초기화를 되돌리지 않는다', async () => {
    vi.useFakeTimers()
    get.mockResolvedValue({ data: { data: null } })
    let finishWide: () => void = () => {}
    put.mockImplementation(() => new Promise((resolve) => (finishWide = () => resolve({}))))
    del.mockResolvedValue({})
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    )
    const { result } = renderHook(() => usePostTableLayoutSync('b1', 'scope-race', true), { wrapper })

    const wide = { order: [], sizes: { note: 'wide' as const } }
    act(() => result.current.persist(wide))
    await act(() => vi.advanceTimersByTimeAsync(SERVER_SAVE_DELAY_MS)) // 넓게 저장 요청이 서버로 가는 중
    act(() => result.current.persist(null)) // 그 사이 초기화
    await act(async () => finishWide()) // 넓게 저장 응답이 늦게 도착
    await act(() => vi.advanceTimersByTimeAsync(SERVER_SAVE_DELAY_MS))

    expect(usePostTableLayoutStore.getState().layouts['scope-race']).toBeUndefined()
    expect(client.getQueryData(['me', 'preferences', 'post-table', 'b1'])).toBeNull()
    vi.useRealTimers()
  })
})
