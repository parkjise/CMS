import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { PAGES_KEY } from '@/hooks/usePages'

/** 발행 이력 한 줄 (T-275) */
export interface Publication {
  status: 'PUBLISHED' | 'UNPUBLISHED'
  version: number | null
  memo: string | null
  published_by_email: string | null
  created_at: string
}

/**
 * 발행 (T-275, PM-06) — 그 페이지들의 초안을 공개 화면으로. 바뀐 것이 없으면 published 가 빈 목록.
 * 페이지 목록 · 초안 · 이력이 함께 바뀐다.
 */
export function usePublishPages() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (pageKeys: string[]): Promise<string[]> => {
      const { data } = await api.post('/v1/pages/publish', { page_keys: pageKeys })
      return data.data.published
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: PAGES_KEY }),
  })
}

/** 발행 취소 (T-275) — previous: 이전 발행본으로 / hide: 비공개 */
export function useUnpublishPage() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ pageId, mode }: { pageId: string; mode: 'previous' | 'hide' }) => {
      await api.post(`/v1/pages/${pageId}/unpublish`, { mode })
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: PAGES_KEY }),
  })
}

export function usePublications(pageId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: [...PAGES_KEY, 'publications', pageId],
    enabled: Boolean(pageId) && enabled,
    queryFn: async (): Promise<Publication[]> => {
      const { data } = await api.get(`/v1/pages/${pageId}/publications`)
      return data.data
    },
    staleTime: 0,
  })
}
