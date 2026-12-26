import { create } from 'zustand'

/**
 * 스튜디오 캔버스 안에서만 쓰는 상태 (T-381) — DesignBridge 가 켠다.
 * 팝업은 저절로 뜨지 않고, 스튜디오에서 고른 팝업 하나만 배경 없이 띄운다.
 */
interface DesignCanvasState {
  active: boolean
  /** 스튜디오에서 고른 팝업 id — null 이면 팝업을 띄우지 않는다 */
  popupId: string | null
  setActive: (active: boolean) => void
  showPopup: (popupId: string | null) => void
}

export const useDesignCanvas = create<DesignCanvasState>()((set) => ({
  active: false,
  popupId: null,
  setActive: (active) => set({ active }),
  showPopup: (popupId) => set({ popupId }),
}))
