import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { FloatingLayout, PopupLayout } from '@cms/types'
import { POPUPS_KEY } from '@/hooks/usePopups'
import { api } from '@/lib/api'

/**
 * 떠 있는 요소 위치 (T-379, 스튜디오 기획 5장 · 7장) — 서버 `/site-settings/floating`.
 * 옮기면 초안에만 저장되고, [공개]를 눌러야 홈페이지에 나온다.
 */

export interface FloatingPopupView {
  id: string
  title: string
  /** 스튜디오가 그릴 값 — 초안이 있으면 초안 */
  layout: PopupLayout
  published: PopupLayout | null
  has_draft: boolean
}

export interface FloatingView {
  /** 스튜디오가 그릴 값 — 초안이 있으면 초안, 없으면 공개본 · 템플릿 기본 */
  layout: FloatingLayout
  published: FloatingLayout | null
  /** [공개] 확인 창의 "떠 있는 요소 위치 변경됨" */
  has_draft: boolean
  popups: FloatingPopupView[]
}

export interface FloatingDraft {
  layout: FloatingLayout
  /** 넣은 팝업만 초안을 바꾼다 */
  popups?: Record<string, PopupLayout>
}

export const FLOATING_KEY = ['site-floating'] as const
const URL = '/v1/site-settings/floating'

export function useFloatingLayout(options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: FLOATING_KEY,
    queryFn: async (): Promise<FloatingView> => {
      const { data } = await api.get(URL)
      return data.data
    },
    enabled: options.enabled ?? true,
  })
}

export function useSaveFloatingDraft() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (draft: FloatingDraft): Promise<FloatingView> => {
      const { data } = await api.put(URL, { popups: {}, ...draft })
      return data.data
    },
    onSuccess: (view) => queryClient.setQueryData(FLOATING_KEY, view),
  })
}

export function useDiscardFloatingDraft() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (): Promise<FloatingView> => {
      const { data } = await api.delete(`${URL}/draft`)
      return data.data
    },
    onSuccess: (view) => queryClient.setQueryData(FLOATING_KEY, view),
  })
}

/** 초안을 홈페이지에 — 바뀐 게 있으면 true */
export function usePublishFloating() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (): Promise<boolean> => {
      const { data } = await api.post(`${URL}/publish`)
      return data.data.changed
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: FLOATING_KEY })
      // 팝업 목록의 공개된 위치도 바뀐다
      void queryClient.invalidateQueries({ queryKey: POPUPS_KEY })
    },
  })
}
