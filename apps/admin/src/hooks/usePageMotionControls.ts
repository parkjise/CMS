import { useEffect, useRef } from 'react'
import { toast } from 'sonner'
import { useCanEdit } from '@/hooks/useCanEdit'
import { usePageMotionEditor } from '@/hooks/usePageMotion'
import { registerPanelHistory } from '@/lib/panelHistory'
import { EditHistory } from '@/lib/savedStyles'
import type { PageMotion } from '@/lib/scrollScene'
import { useDesignSessionStore } from '@/stores/designSessionStore'
import { useDesignStore } from '@/stores/designStore'

/** 페이지 전체 움직임 칸 · 편집기 창이 함께 쓰는 고치기 (⌘Z 기록 포함) */
export function usePageMotionControls(pageId: string) {
  const canEdit = useCanEdit()
  const setChromeHistory = useDesignStore((s) => s.setChromeHistory)
  const { view, motion, latest, change } = usePageMotionEditor(pageId, {
    onError: () => toast.error('페이지 전체 움직임을 저장하지 못했어요. 다시 시도해 주세요.'),
  })
  const history = useRef(new EditHistory<PageMotion>())
  const blockMark = useRef(0)
  const editedAt = useRef(0)
  const blockSteps = () => useDesignSessionStore.getState().past.length
  useEffect(
    () =>
      registerPanelHistory(
        {
          undo: () => {
            if (blockSteps() > blockMark.current) return false
            const prev = history.current.undo(latest())
            if (prev) change(prev)
            return Boolean(prev)
          },
          redo: () => {
            const next = history.current.redo(latest())
            if (next) change(next)
            return Boolean(next)
          },
          lastAt: () => editedAt.current,
          blockNewer: () => blockSteps() > blockMark.current,
        },
        setChromeHistory
      ),
    [change, latest, setChromeHistory]
  )
  const put = (patch: Partial<PageMotion>, key: string) => {
    if (!canEdit) return
    const cur = latest()
    history.current.push(cur, key)
    blockMark.current = blockSteps()
    editedAt.current = Date.now()
    change({ ...cur, ...patch })
  }
  return { view, motion, put, canEdit }
}
