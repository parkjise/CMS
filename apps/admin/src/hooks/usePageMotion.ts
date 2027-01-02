import { useCallback, useEffect, useRef } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { PAGES_KEY } from '@/hooks/usePages'
import { type PageMotion, readMotion, storedMotion } from '@/lib/scrollScene'

/**
 * 페이지 전체 움직임 (T-415b, 스튜디오 기획 16.5) — 서버 `/pages/{id}/motion`.
 * 고치면 초안에만 저장되고, 그 페이지를 [발행]하면 홈페이지에 나온다 (페이지 목록 발행 상태 '바뀜').
 */
export interface PageMotionView {
  motion: Record<string, unknown>
  published: Record<string, unknown>
  has_draft: boolean
}

export const pageMotionKey = (pageId: string) => ['page-motion', pageId] as const
export const PAGE_MOTION_DELAY = 400

export function usePageMotion(pageId: string) {
  return useQuery({
    queryKey: pageMotionKey(pageId),
    queryFn: async (): Promise<PageMotionView> => {
      const { data } = await api.get(`/v1/pages/${pageId}/motion`)
      return data.data
    },
    enabled: Boolean(pageId),
  })
}

/** 화면 값은 바로, 서버 초안은 잠깐 뒤 한 번에. 실패하면 onError 뒤 서버 값으로 */
export function usePageMotionEditor(pageId: string, { onError }: { onError?: () => void } = {}) {
  const queryClient = useQueryClient()
  const view = usePageMotion(pageId)
  const timer = useRef<number | undefined>(undefined)
  const pending = useRef<PageMotion | null>(null)
  const onErrorRef = useRef(onError)
  onErrorRef.current = onError
  const key = pageMotionKey(pageId)

  const flush = useCallback(async () => {
    window.clearTimeout(timer.current)
    const motion = pending.current
    pending.current = null
    if (!motion) return
    try {
      const { data } = await api.put(`/v1/pages/${pageId}/motion`, { motion: storedMotion(motion) })
      const saved: PageMotionView = data.data
      queryClient.setQueryData<PageMotionView>(pageMotionKey(pageId), (prev) =>
        pending.current && prev ? { ...saved, motion: prev.motion } : saved
      )
      // 페이지 목록의 발행 상태 · [발행] 단추
      void queryClient.invalidateQueries({ queryKey: PAGES_KEY })
    } catch {
      onErrorRef.current?.()
      void queryClient.invalidateQueries({ queryKey: pageMotionKey(pageId) })
    }
  }, [pageId, queryClient])

  const change = useCallback(
    (motion: PageMotion) => {
      queryClient.setQueryData<PageMotionView>(pageMotionKey(pageId), (prev) => ({
        motion: storedMotion(motion),
        published: prev?.published ?? {},
        has_draft: true,
      }))
      pending.current = motion
      window.clearTimeout(timer.current)
      timer.current = window.setTimeout(() => void flush(), PAGE_MOTION_DELAY)
    },
    [flush, pageId, queryClient]
  )

  useEffect(
    () => () => {
      if (pending.current) void flush()
    },
    [flush]
  )

  const latest = useCallback(
    () => readMotion(queryClient.getQueryData<PageMotionView>(key)?.motion),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [pageId, queryClient]
  )
  return { view, motion: readMotion(view.data?.motion), latest, change, flush }
}
