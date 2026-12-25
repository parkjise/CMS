import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { PopupLayout } from '@cms/types'
import { api } from '@/lib/api'

/** 홈페이지 팝업 (T-299) — 서버 `/site-settings/popups` */

export interface Popup {
  id: string
  title: string
  image_url: string
  link_url: string | null
  new_window: boolean
  starts_at: string | null
  ends_at: string | null
  display_order: number
  is_active: boolean
  /** 공개된 위치 (T-379) — 고치기는 스튜디오 · useFloatingLayout */
  layout?: PopupLayout | null
  created_at: string
  updated_at: string
}

export type PopupInput = Pick<
  Popup,
  'title' | 'image_url' | 'link_url' | 'new_window' | 'starts_at' | 'ends_at' | 'is_active'
>

/** 서버 한도 (schemas/popup.py MAX_POPUPS) */
export const MAX_POPUPS = 20

export const POPUPS_KEY = ['site-popups'] as const
const URL = '/v1/site-settings/popups'

export function usePopups() {
  return useQuery({
    queryKey: POPUPS_KEY,
    queryFn: async (): Promise<Popup[]> => {
      const { data } = await api.get(URL)
      return data.data
    },
  })
}

export function useSavePopup() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, input }: { id?: string; input: PopupInput }): Promise<Popup> => {
      const { data } = id ? await api.put(`${URL}/${id}`, input) : await api.post(URL, input)
      return data.data
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: POPUPS_KEY }),
  })
}

export function useDeletePopup() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`${URL}/${id}`)
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: POPUPS_KEY }),
  })
}

export function useReorderPopups() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (ids: string[]): Promise<Popup[]> => {
      const { data } = await api.put(`${URL}/order`, { ids })
      return data.data
    },
    onSuccess: (popups) => queryClient.setQueryData(POPUPS_KEY, popups),
    onError: () => queryClient.invalidateQueries({ queryKey: POPUPS_KEY }),
  })
}

export type PopupStatus = 'live' | 'scheduled' | 'ended' | 'off'

/** 지금 홈페이지에 보이는지 — 꺼짐 · 예약(시작 전) · 끝남 · 노출 중 */
export function popupStatus(popup: Pick<Popup, 'is_active' | 'starts_at' | 'ends_at'>, now = Date.now()): PopupStatus {
  if (!popup.is_active) return 'off'
  if (popup.ends_at && Date.parse(popup.ends_at) <= now) return 'ended'
  if (popup.starts_at && now < Date.parse(popup.starts_at)) return 'scheduled'
  return 'live'
}
