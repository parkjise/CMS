import { create } from 'zustand'
import { type DesignSelection, PAGE_SELECTION } from '@/lib/designTree'

export type DesignDevice = 'pc' | 'tablet' | 'mobile'
export type InspectorTab = 'content' | 'design' | 'data'

/** 캔버스에서 두 번 눌러 연 바꾸기 창 (T-270) */
export interface CanvasDialog {
  kind: 'image' | 'link'
  sectionId: string
  field: string
  /** 링크 — 홈페이지가 알려 준 주소 칸 */
  urlField?: string | null
}

/** 캔버스 폭 — 홈페이지 미리보기 기기 폭(T-246)과 같다. PC 는 화면 폭 그대로 */
export const DEVICE_WIDTHS: Record<DesignDevice, number | null> = {
  pc: null,
  tablet: 768,
  mobile: 390,
}

interface DesignState {
  selection: DesignSelection
  /** 선택을 바꾼 곳 — 캔버스에서 누른 선택은 캔버스로 되돌려 스크롤하지 않는다 */
  selectedFrom: 'tree' | 'canvas'
  device: DesignDevice
  tab: InspectorTab
  /** 캔버스 다시 그리기 — 저장한 뒤 새 미리보기 주소로 */
  canvasVersion: number
  dialog: CanvasDialog | null
  /** 편집기 단축키 처리 (T-271) — 캔버스 안에서 누른 키도 여기로 */
  keyHandler: ((command: string) => void) | null
  setKeyHandler: (handler: ((command: string) => void) | null) => void
  /** 지울지 묻는 섹션 — 트리 메뉴 · Delete 키 */
  deleteRequest: string | null
  requestDelete: (sectionId: string | null) => void
  openDialog: (dialog: CanvasDialog | null) => void
  select: (selection: DesignSelection, from?: 'tree' | 'canvas') => void
  setDevice: (device: DesignDevice) => void
  setTab: (tab: InspectorTab) => void
  reloadCanvas: () => void
  reset: () => void
}

/** 디자인 편집기 (T-269, PM-03) — 트리 · 캔버스 · 속성 패널이 같은 선택을 본다 */
export const useDesignStore = create<DesignState>()((set) => ({
  selection: PAGE_SELECTION,
  selectedFrom: 'tree',
  device: 'pc',
  tab: 'content',
  canvasVersion: 0,
  dialog: null,
  keyHandler: null,
  setKeyHandler: (keyHandler) => set({ keyHandler }),
  deleteRequest: null,
  requestDelete: (deleteRequest) => set({ deleteRequest }),
  openDialog: (dialog) => set({ dialog }),
  select: (selection, from = 'tree') => set({ selection, selectedFrom: from }),
  setDevice: (device) => set({ device }),
  setTab: (tab) => set({ tab }),
  reloadCanvas: () => set((s) => ({ canvasVersion: s.canvasVersion + 1 })),
  reset: () =>
    set({ selection: PAGE_SELECTION, selectedFrom: 'tree', device: 'pc', tab: 'content', canvasVersion: 0, dialog: null, deleteRequest: null }),
}))
