import { useEffect } from 'react'
import { toast } from 'sonner'
import { useCanEdit } from '@/hooks/useCanEdit'
import { usePageMotionEditor } from '@/hooks/usePageMotion'
import { bindPanel, dropPanels, recordPanel } from '@/lib/panelHistory'
import type { PageMotion } from '@/lib/scrollScene'

const MOTION_PREFIX = 'motion:'

/** 페이지 전체 움직임 칸 · 편집기 창이 함께 쓰는 고치기 (⌘Z 기록 포함) */
export function usePageMotionControls(pageId: string) {
  const canEdit = useCanEdit()
  const { view, motion, latest, change } = usePageMotionEditor(pageId, {
    onError: () => toast.error('페이지 전체 움직임을 저장하지 못했어요. 다시 시도해 주세요.'),
  })
  // ⌘Z 기록은 칸 밖에 — 섹션을 골라 이 칸이 닫혀도 되돌린다 (T-416 H3). 다른 페이지 기록은 지운다
  const key = `${MOTION_PREFIX}${pageId}`
  useEffect(() => {
    dropPanels(MOTION_PREFIX, key)
    bindPanel<PageMotion>(key, { latest, apply: change })
  }, [change, key, latest])
  const put = (patch: Partial<PageMotion>, sub: string) => {
    if (!canEdit) return
    const cur = latest()
    recordPanel(key, cur, sub)
    change({ ...cur, ...patch })
  }
  return { view, motion, put, canEdit }
}
