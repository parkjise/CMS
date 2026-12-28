import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ReactNode } from 'react'
import { act, renderHook } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useLibraryInsert } from '@/hooks/useLibraryInsert'
import type { Page } from '@/hooks/usePages'
import { pageDraftKey } from '@/hooks/usePageDraft'
import { useDesignSessionStore } from '@/stores/designSessionStore'
import { useDesignStore } from '@/stores/designStore'

// T-378e — 라이브러리 바로 넣기: 저장 → 만들기 → 고른 자리로 → 기록 비움 → 고르고 깜빡임, 되돌리기는 빼기

const { post, del, apply, flush, toastError } = vi.hoisted(() => ({
  post: vi.fn(),
  del: vi.fn(),
  apply: vi.fn(),
  flush: vi.fn(),
  toastError: vi.fn(),
}))
vi.mock('@/lib/api', () => ({ api: { post, delete: del } }))
vi.mock('@/hooks/useDesignSession', () => ({ useDesignSession: () => ({ apply, flush }) }))
vi.mock('@cms/ui', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@cms/ui')>()
  return { ...actual, toast: { ...actual.toast, error: toastError } }
})

const page = { id: 'p1', page_key: 'about' } as Page
const row = (id: string, order: number) => ({
  id,
  label: id,
  section_type: 'CONTENT_BLOCK',
  display_order: order,
  parent_section_id: null,
  is_active: true,
  settings: [],
  style: {},
})

let client: QueryClient
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={client}>{children}</QueryClientProvider>
)

beforeEach(() => {
  for (const fn of [post, del, apply, flush, toastError]) fn.mockReset()
  client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } })
  client.setQueryData(pageDraftKey('p1'), { sections: [row('a', 0), row('b', 1)] })
  flush.mockResolvedValue(true)
  // 서버가 만들면 맨 아래에 붙는다 — 초안을 다시 읽으면 보인다
  post.mockImplementation(async () => {
    client.setQueryData(pageDraftKey('p1'), { sections: [row('a', 0), row('b', 1), row('new', 2)] })
    return { data: { data: { id: 'new' } } }
  })
  del.mockResolvedValue({})
  useDesignSessionStore.getState().clearHistory()
  useDesignStore.getState().reset()
})

describe('useLibraryInsert', () => {
  it('고른 자리로 옮기고 고른 뒤 깜빡인다', async () => {
    const { result } = renderHook(() => useLibraryInsert(page), { wrapper })
    let fresh: unknown
    await act(async () => {
      fresh = await result.current.insert(
        { section_type: 'CONTENT_BLOCK', variant: 'common-map', label: '지도' },
        'a'
      )
    })
    expect(post).toHaveBeenCalledWith('/v1/sections', {
      section_type: 'CONTENT_BLOCK',
      variant: 'common-map',
      page_key: 'about',
    })
    expect((fresh as { id: string }).id).toBe('new')
    expect(apply).toHaveBeenCalledWith(
      expect.objectContaining({ kind: 'structure', label: 'new 넣기' })
    )
    expect(flush).toHaveBeenCalledTimes(2)
    expect(useDesignStore.getState().selection.sectionId).toBe('new')
    expect(useDesignStore.getState().flashRequest?.id).toBe('new')
  })

  it('맨 아래면 옮기지 않는다, 저장 못 하면 만들지 않는다', async () => {
    const { result } = renderHook(() => useLibraryInsert(page), { wrapper })
    await act(async () => {
      await result.current.insert({ section_type: 'MAP', label: '지도' }, undefined)
    })
    expect(apply).not.toHaveBeenCalled()
    flush.mockResolvedValue(false)
    post.mockClear()
    await act(async () => {
      expect(await result.current.insert({ section_type: 'MAP', label: '지도' }, null)).toBeNull()
    })
    expect(post).not.toHaveBeenCalled()
    expect(toastError).toHaveBeenCalled()
  })

  it('되돌리기는 그 섹션을 빼고 선택을 페이지로', async () => {
    useDesignStore.setState({ selection: { sectionId: 'new', field: null } as never })
    const { result } = renderHook(() => useLibraryInsert(page), { wrapper })
    await act(async () => {
      expect(await result.current.undo('new')).toBe(true)
    })
    expect(del).toHaveBeenCalledWith('/v1/sections/new')
    expect(useDesignStore.getState().selection.sectionId).toBeNull()
  })
})
