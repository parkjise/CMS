import type { CSSProperties } from 'react'
import { DEFAULT_POPUP_LAYOUT, type FloatingPlacement, type PopupLayout, type PopupSize } from '@cms/types'
import { placementVars } from '@/lib/floatingLayout'
import type { PublicPopup } from '@/lib/publicSite.types'

/**
 * 팝업 위치 · 크기 (T-381, 스튜디오 기획 5.3).
 * - PC: 자유 배치(비우면 가운데). 하나라도 자리 · 크기를 바꿨으면 팝업마다 따로 띄우고, 자리가 없는 것들은 가운데 나란히
 * - 휴대폰: 자유 배치 없음 — 가운데 또는 아래 시트, 첫 팝업 값을 따른다 (창 하나에 넘기기)
 * - 아무것도 안 바꿨으면 예전 그대로 (가운데 창 하나에 넘기기)
 */

/** 크기별 폭 (px) — 보통은 지금 폭 그대로 */
export const POPUP_WIDTH: Record<'code' | 'theme', Record<PopupSize, number>> = {
  code: { small: 300, medium: 380, large: 480 },
  theme: { small: 340, medium: 420, large: 540 },
}

export const popupLayoutOf = (popup: Pick<PublicPopup, 'layout'>): PopupLayout => ({
  ...DEFAULT_POPUP_LAYOUT,
  ...popup.layout,
})

/** PC 에서 팝업마다 따로 띄울지 */
export const separateOnPc = (popups: Pick<PublicPopup, 'layout'>[]): boolean =>
  popups.some((p) => {
    const layout = popupLayoutOf(p)
    return layout.pc !== null || layout.size !== 'medium'
  })

/** 휴대폰 — 첫 팝업의 가운데 · 아래 시트 */
export const mobileModeOf = (popups: Pick<PublicPopup, 'layout'>[]): PopupLayout['mobile'] =>
  popups[0] ? popupLayoutOf(popups[0]).mobile : 'center'

/** 스튜디오에서 끌 때 쓰는 이름 — 떠 있는 요소 이름과 겹치지 않게 */
export const popupFloatingKey = (id: string) => `popup:${id}`

/** PC 에서 자리를 정한 팝업 — 화면에 고정, 가장자리 기준 자리 (globals.css `[data-fe-pc]`) */
export function placedPopupAttrs(
  pc: FloatingPlacement,
  width: number
): { style: CSSProperties; 'data-fe-pc': '' } {
  return {
    style: { ...placementVars(pc, 'pc'), width: `min(${width}px, calc(100vw - 40px))` } as CSSProperties,
    'data-fe-pc': '',
  }
}

export interface PopupGroups<T> {
  /** 자리를 정한 팝업 */
  placed: { popup: T; pc: FloatingPlacement; width: number }[]
  /** 자리가 없는 팝업 — 가운데 나란히 */
  centered: { popup: T; width: number }[]
}

export function groupPopups<T extends Pick<PublicPopup, 'layout'>>(popups: T[], kind: 'code' | 'theme'): PopupGroups<T> {
  const groups: PopupGroups<T> = { placed: [], centered: [] }
  for (const popup of popups) {
    const layout = popupLayoutOf(popup)
    const width = POPUP_WIDTH[kind][layout.size]
    if (layout.pc) groups.placed.push({ popup, pc: layout.pc, width })
    else groups.centered.push({ popup, width })
  }
  return groups
}
