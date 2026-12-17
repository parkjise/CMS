import { useEffect, useState } from 'react'

/** 관리자 화면 아래 저장 막대 자리 (T-337) — AdminLayout 이 그리고 SaveBar 가 이곳에 붙는다 */
export const SAVE_BAR_SLOT_ID = 'admin-save-bar'

/** 관리자 화면 아래 고정 자리 — 레이아웃 밖(단독 테스트)에서는 null 이라 제자리에 그린다 */
export function useSaveBarSlot(): HTMLElement | null {
  const [slot, setSlot] = useState<HTMLElement | null>(null)
  useEffect(() => {
    setSlot(document.getElementById(SAVE_BAR_SLOT_ID))
  }, [])
  return slot
}
