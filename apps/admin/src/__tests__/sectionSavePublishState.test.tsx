import { describe, expect, it, vi } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { useUpdateSection } from '@/hooks/useSection'
import { useToggleSection } from '@/hooks/useSections'

// 섹션을 저장하면 페이지는 '발행 대기' — 발행 버튼 안내를 다시 읽는다 (T-324)
const { patch } = vi.hoisted(() => ({ patch: vi.fn() }))
vi.mock('@/lib/api', () => ({ api: { patch } }))

const setup = () => {
  const qc = new QueryClient()
  const spy = vi.spyOn(qc, 'invalidateQueries')
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={qc}>{children}</QueryClientProvider>
  )
  return { spy, wrapper }
}

describe('섹션 저장 뒤 페이지 발행 상태 (T-324)', () => {
  it('섹션 저장', async () => {
    patch.mockResolvedValue({ data: { data: { id: 's1' } } })
    const { spy, wrapper } = setup()
    const { result } = renderHook(() => useUpdateSection('s1'), { wrapper })
    await result.current.mutateAsync({ settings: [] })
    expect(spy).toHaveBeenCalledWith({ queryKey: ['pages'] })
  })

  it('섹션 켜기 · 끄기', async () => {
    patch.mockResolvedValue({ data: { data: { id: 's1' } } })
    const { spy, wrapper } = setup()
    const { result } = renderHook(() => useToggleSection(), { wrapper })
    result.current.mutate('s1')
    await waitFor(() => expect(spy).toHaveBeenCalledWith({ queryKey: ['pages'] }))
  })
})
