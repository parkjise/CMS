import { useCallback, useEffect, useRef } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { FloatingLayout, PopupLayout } from '@cms/types'
import { POPUPS_KEY } from '@/hooks/usePopups'
import { api } from '@/lib/api'
import { savable } from '@/lib/floatingStudio'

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

/** 저장 뒤 초안이 캔버스에 보이기까지 — 거리 칸을 연달아 고칠 때 한 번만 저장 */
export const FLOATING_SAVE_DELAY = 400

/**
 * 스튜디오에서 떠 있는 요소 고치기 (T-380c) — 화면 값은 바로 바꾸고, 서버 초안은 잠깐 뒤 한 번에.
 * 저장되면 `onSaved` (캔버스 다시 그리기), 실패하면 `onError` 뒤 서버 값으로 되돌린다.
 */
export function useFloatingEditor({ onSaved, onError }: { onSaved?: () => void; onError?: () => void } = {}) {
  const queryClient = useQueryClient()
  const view = useFloatingLayout()
  const save = useSaveFloatingDraft()
  const timer = useRef<number | undefined>(undefined)
  // 보낼 값 — 배치 전체와 바꾼 팝업만 (팝업은 T-381)
  const pending = useRef<{ layout: FloatingLayout; popups: Record<string, PopupLayout> } | null>(null)
  const callbacks = useRef({ onSaved, onError })
  callbacks.current = { onSaved, onError }

  const flush = useCallback(async () => {
    window.clearTimeout(timer.current)
    const draft = pending.current
    pending.current = null
    if (!draft) return
    try {
      await save.mutateAsync(draft)
      callbacks.current.onSaved?.()
    } catch {
      callbacks.current.onError?.()
      void queryClient.invalidateQueries({ queryKey: FLOATING_KEY })
    }
    // save 는 매번 새 객체 — mutateAsync 만 쓴다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryClient, save.mutateAsync])

  const schedule = useCallback(
    (layout: FloatingLayout, popups: Record<string, PopupLayout>) => {
      window.clearTimeout(timer.current)
      // 열 곳을 넣기 전인 퀵메뉴 버튼 — 다 채우면 그때 저장
      if (!savable(layout)) {
        pending.current = null
        return
      }
      pending.current = { layout, popups: { ...pending.current?.popups, ...popups } }
      timer.current = window.setTimeout(() => void flush(), FLOATING_SAVE_DELAY)
    },
    [flush]
  )

  const change = useCallback(
    (layout: FloatingLayout) => {
      queryClient.setQueryData<FloatingView>(FLOATING_KEY, (prev) =>
        prev ? { ...prev, layout, has_draft: true } : prev
      )
      schedule(layout, {})
    },
    [queryClient, schedule]
  )

  /** 팝업 하나의 위치 · 크기 (T-381) */
  const changePopup = useCallback(
    (id: string, popupLayout: PopupLayout) => {
      const prev = queryClient.getQueryData<FloatingView>(FLOATING_KEY)
      if (!prev) return
      queryClient.setQueryData<FloatingView>(FLOATING_KEY, {
        ...prev,
        has_draft: true,
        popups: prev.popups.map((p) => (p.id === id ? { ...p, layout: popupLayout, has_draft: true } : p)),
      })
      schedule(pending.current?.layout ?? prev.layout, { [id]: popupLayout })
    },
    [queryClient, schedule]
  )

  // 화면을 떠날 때 기다리던 값도 저장
  useEffect(
    () => () => {
      if (pending.current) void flush()
    },
    [flush]
  )

  return {
    view,
    layout: view.data?.layout ?? null,
    popups: view.data?.popups ?? [],
    change,
    changePopup,
    flush,
    saving: save.isPending,
  }
}
