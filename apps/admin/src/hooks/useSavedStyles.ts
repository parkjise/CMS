import { useCallback, useEffect, useRef } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { type SavedStyles, savable } from '@/lib/savedStyles'

/**
 * 저장한 스타일 (T-414, 스튜디오 기획 16.7-13) — 서버 `/site-settings/saved-styles`.
 * 고치면 초안에만 저장되고, 떠 있는 요소와 같은 [발행]으로 홈페이지에 나온다.
 */
export interface SavedStylesView {
  /** 스튜디오가 그릴 값 — 초안이 있으면 초안 */
  styles: SavedStyles | null
  published: SavedStyles | null
  has_draft: boolean
  /** 색 · 글자 스타일마다 연결한 요소 수 (지금 블록) */
  usage: Record<string, number>
}

export const SAVED_STYLES_KEY = ['saved-styles'] as const
const URL = '/v1/site-settings/saved-styles'

export function useSavedStyles(options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: SAVED_STYLES_KEY,
    queryFn: async (): Promise<SavedStylesView> => {
      const { data } = await api.get(URL)
      return data.data
    },
    enabled: options.enabled ?? true,
  })
}

/** 연달아 고칠 때 한 번만 저장 */
export const SAVED_STYLES_DELAY = 400

/**
 * 저장한 스타일 고치기 — 화면 값(판 포함)은 바로, 서버 초안은 잠깐 뒤 한 번에.
 * 실패하면 `onError` 뒤 서버 값으로 되돌린다.
 */
export function useSavedStylesEditor({ onError }: { onError?: () => void } = {}) {
  const queryClient = useQueryClient()
  const view = useSavedStyles()
  const timer = useRef<number | undefined>(undefined)
  const pending = useRef<SavedStyles | null>(null)
  const onErrorRef = useRef(onError)
  onErrorRef.current = onError

  const flush = useCallback(async () => {
    window.clearTimeout(timer.current)
    const styles = pending.current
    pending.current = null
    if (!styles) return
    try {
      const { data } = await api.put(URL, { styles })
      // 그 사이 또 고쳤으면 화면 값은 그대로 두고 쓰는 곳 수 · 초안 표시만
      const saved: SavedStylesView = data.data
      queryClient.setQueryData<SavedStylesView>(SAVED_STYLES_KEY, (prev) =>
        pending.current && prev ? { ...saved, styles: prev.styles } : saved
      )
    } catch {
      onErrorRef.current?.()
      void queryClient.invalidateQueries({ queryKey: SAVED_STYLES_KEY })
    }
  }, [queryClient])

  const change = useCallback(
    (styles: SavedStyles) => {
      queryClient.setQueryData<SavedStylesView>(SAVED_STYLES_KEY, (prev) =>
        prev
          ? { ...prev, styles, has_draft: true }
          : { styles, published: null, has_draft: true, usage: {} }
      )
      window.clearTimeout(timer.current)
      // 이름을 비운 채로는 보내지 않는다 — 다 채우면 그때
      if (!savable(styles)) {
        pending.current = null
        return
      }
      pending.current = styles
      timer.current = window.setTimeout(() => void flush(), SAVED_STYLES_DELAY)
    },
    [flush, queryClient]
  )

  // 화면을 떠날 때 기다리던 값도 저장
  useEffect(
    () => () => {
      if (pending.current) void flush()
    },
    [flush]
  )

  return { view, styles: view.data?.styles ?? null, usage: view.data?.usage ?? {}, change, flush }
}
