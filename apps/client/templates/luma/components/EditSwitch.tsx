'use client'

import type { ReactNode } from 'react'
import { selectEditingUi, useEditStore } from '@/lib/editStore'

/**
 * 편집 모드일 때만 다른 모양 — 서버에서 두 모양을 다 그려 넘기고, 여기서 하나를 고른다.
 * (editable 은 '실제 섹션이 있음'이라 방문자에게도 true — 편집 중인지는 편집 상태로 본다)
 */
export function EditSwitch({ editable, editing, view }: { editable: boolean; editing: ReactNode; view: ReactNode }) {
  const isEditing = useEditStore(selectEditingUi) && editable
  return <>{isEditing ? editing : view}</>
}

/** 편집 모드 여부 — 클라이언트 부품 안에서 */
export const useLumaEditing = (editable: boolean) => useEditStore(selectEditingUi) && editable
