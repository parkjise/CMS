import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'

/** 발행 · 승인 (T-287, CM-07 ②) — 서버 `/reviews` */

export type ReviewStatus = 'pending' | 'approved' | 'rejected' | 'published' | 'cancelled'
export type ReviewTarget = 'content_item' | 'page'

export interface ReviewRow {
  id: string
  target_kind: ReviewTarget
  target_key: string
  target_label: string
  status: ReviewStatus
  status_label: string
  memo: string | null
  requested_by: string | null
  decided_by: string | null
  decided_at: string | null
  created_at: string
  updated_at: string
}

export interface ReviewDiffField {
  key: string
  label: string
  before: string
  after: string
}

export interface ReviewDetail extends ReviewRow {
  events: { action: string; body: string | null; author: string | null; created_at: string }[]
  diff: {
    fields?: ReviewDiffField[]
    layout?: {
      sections: {
        id: string
        label: string | null
        change: string
        fields: { field_key: string; before: string; after: string }[]
      }[]
      summary: { added: number; removed: number; changed: number; unchanged: number }
    }
  }
  can_approve: boolean
  can_reject: boolean
  can_publish: boolean
  can_cancel: boolean
}

const KEY = ['reviews'] as const

export function useReviews(
  state: string | undefined,
  target?: { kind: ReviewTarget; key: string }
) {
  return useQuery({
    queryKey: [...KEY, 'list', state ?? 'all', target?.kind, target?.key],
    queryFn: async (): Promise<{ items: ReviewRow[]; counts: Record<string, number> }> => {
      const { data } = await api.get('/v1/reviews', {
        params: {
          ...(state ? { state } : {}),
          ...(target ? { target_kind: target.kind, target_key: target.key } : {}),
        },
      })
      return data.data
    },
  })
}

export function useReview(id: string | null) {
  return useQuery({
    queryKey: [...KEY, 'one', id],
    enabled: Boolean(id),
    queryFn: async (): Promise<ReviewDetail> => {
      const { data } = await api.get(`/v1/reviews/${id}`)
      return data.data
    },
  })
}

function useInvalidate() {
  const queryClient = useQueryClient()
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: KEY }),
      queryClient.invalidateQueries({ queryKey: ['content-items'] }),
      queryClient.invalidateQueries({ queryKey: ['pages'] }),
    ])
}

export function useRequestReview() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (input: {
      target_kind: ReviewTarget
      target_key: string
      memo?: string
    }): Promise<ReviewDetail> => {
      const { data } = await api.post('/v1/reviews', input)
      return data.data
    },
    onSuccess: invalidate,
  })
}

type Action = 'comments' | 'approve' | 'reject' | 'publish' | 'cancel'

export function useReviewAction(id: string) {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async ({
      action,
      body,
    }: {
      action: Action
      body?: Record<string, unknown>
    }): Promise<ReviewDetail> => {
      const { data } = await api.post(`/v1/reviews/${id}/${action}`, body ?? {})
      return data.data
    },
    onSuccess: invalidate,
  })
}

/** 새 초안을 공개본으로 (발행자 · 관리자) */
export function usePublishItem() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (itemId: string) => {
      const { data } = await api.post(`/v1/contents/items/${itemId}/publish`)
      return data.data
    },
    onSuccess: invalidate,
  })
}
