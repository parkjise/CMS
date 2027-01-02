import type { BoardLooks } from '@/lib/savedStyles'
import { create } from 'zustand'
import type { FloatingKey } from '@cms/types'
import { type DesignSelection, PAGE_SELECTION } from '@/lib/designTree'
import { type NativeSlider, parseCardField } from '@/lib/cardGroup'
import type { BoardLayout } from '@/lib/boardLayout'

export type DesignDevice = 'pc' | 'tablet' | 'mobile'
export type InspectorTab = 'content' | 'design' | 'data'
/** 상단 화면 전환 (T-376) — 나란히는 PC · 모바일을 같이 띄운다 */
export type DesignView = DesignDevice | 'both'

/** 넓은 화면(1440px 이상)이면 목업처럼 PC · 휴대폰을 나란히, 좁으면 PC 만 (T-375 목업) */
export const WIDE_START = 1440
export const startView = (): DesignView =>
  typeof window !== 'undefined' && window.innerWidth >= WIDE_START ? 'both' : 'pc'
/** 아래 도구 막대 — 고르기 · 화면 이동 */
export type CanvasTool = 'select' | 'hand'
/** 가운데 화면 (T-405b) — 디자인 판(멈춘 그림 · 페이지 전체) 또는 예전 실제 화면 캔버스 (Phase 40 QA 뒤 뺀다) */
export type CanvasSurface = 'board' | 'live'
/** 오른쪽 [페이지] [디자인] (T-376) */
export type RightView = 'page' | 'design'
/** 고른 떠 있는 요소 — 팝업은 `popup:{id}` (T-381) */
export type FloatingTarget = FloatingKey | `popup:${string}`
/** 공통 영역 판 (T-413c, 기획 16.6) — 모든 페이지가 같이 쓰는 칸 */
export type ChromePart = 'header' | 'footer' | 'dock'
/** 왼쪽 세로 메뉴 7개 (T-377, 목업 RAIL) */
export type LeftPanel = 'pages' | 'design' | 'elem' | 'layers' | 'media' | 'ai' | 'admin'

/** 캔버스에서 두 번 눌러 연 바꾸기 창 (T-270) */
export interface CanvasDialog {
  kind: 'image' | 'link' | 'textlink'
  sectionId: string
  field: string
  /** 링크 — 홈페이지가 알려 준 주소 칸 */
  urlField?: string | null
  /** 글 일부 링크 (T-417c) — 고른 글 · 지금 걸린 주소 */
  text?: string
  href?: string | null
}

/** 글 일부 링크 창의 답 (T-417c) — 캔버스에 보낸다. 주소 · 빈 글자(빼기) · null(그만두기) */
export interface TextLinkReply {
  href: string | null
  n: number
}

/** 캔버스 폭 — 홈페이지 미리보기 기기 폭(T-246)과 같다. PC 는 화면 폭 그대로 */
export const DEVICE_WIDTHS: Record<DesignDevice, number | null> = {
  pc: null,
  tablet: 768,
  mobile: 390,
}

/** 입력칸을 고친 채 다른 섹션 · 탭으로 가려 할 때 기다리는 이동 (T-328) */
export interface PendingMove {
  selection?: DesignSelection
  selectedFrom?: 'tree' | 'canvas'
  selectedFrame?: DesignDevice | null
  tab?: InspectorTab
  rightView?: RightView
  /** 페이지 설정 창 닫기 · 다른 페이지로 (T-405c) */
  pageSettingsFor?: string | null
}

interface DesignState {
  selection: DesignSelection
  /** 고른 떠 있는 요소 (T-380c) — 있으면 오른쪽 패널이 그 요소 설정을 보여 준다 */
  floatingTarget: FloatingTarget | null
  setFloatingTarget: (key: FloatingTarget | null) => void
  /** 공통 영역 판 (T-413c) — 열려 있으면 오른쪽 패널이 헤더 · 푸터 · 떠 있는 버튼 설정을 보여 준다 */
  chromePart: ChromePart | null
  openChrome: (part: ChromePart) => void
  closeChrome: () => void
  /** 공통 영역이 열린 동안 ⌘Z · ⇧⌘Z 를 받는 곳 — 되돌린 게 있으면 true */
  chromeHistory: { undo: () => boolean; redo: () => boolean } | null
  setChromeHistory: (history: { undo: () => boolean; redo: () => boolean } | null) => void
  /** 판에서 마우스 올렸을 때 모습 보기 (T-410) — 이 칸만, 다른 것을 고르면 꺼진다 */
  hoverView: { sectionId: string; field: string } | null
  setHoverView: (target: { sectionId: string; field: string } | null) => void
  /** 판에서 고른 카드 묶음이 템플릿 원래 슬라이드면 (T-411c) — 그 슬라이드 설정만 보여 준다 */
  nativeSlider: NativeSlider | null
  setNativeSlider: (slider: NativeSlider | null) => void
  /** 선택을 바꾼 곳 — 캔버스에서 누른 선택은 캔버스로 되돌려 스크롤하지 않는다 */
  selectedFrom: 'tree' | 'canvas'
  /** 캔버스에서 누른 선택이 온 화면 — 나란히 볼 때 다른 화면에는 선택을 알려 준다 */
  selectedFrame: DesignDevice | null
  /** 고치는 기기 — 디자인 값을 PC · 모바일 중 어디에 넣을지. 나란히 볼 때는 마지막에 누른 화면 */
  device: DesignDevice
  view: DesignView
  tool: CanvasTool
  surface: CanvasSurface
  /** 맞춤 요청 — 숫자가 바뀌면 캔버스가 화면에 맞춘다 */
  fitVersion: number
  /** 지금 캔버스 확대 비율 (T-405c) — 위 막대 [57% ▾] 가 보여 준다. 캔버스가 정한다 */
  canvasZoom: number
  setCanvasZoom: (zoom: number) => void
  /** 위 막대 확대 펼침에서 고른 것 — seq 가 바뀌면 캔버스가 따른다 (in · out · 숫자 = 그 배율) */
  zoomRequest: { kind: 'in' | 'out' | number; seq: number } | null
  requestZoom: (kind: 'in' | 'out' | number) => void
  /** 판에서 섹션 슬라이드를 그 장으로 (T-405b 판 단추 · T-412c 장 목록) */
  slideRequest: { sectionId: string; index: number; seq: number } | null
  requestSlide: (sectionId: string, index: number) => void
  /** 왼쪽 [페이지] ⚙ 로 연 페이지 설정 창 (T-405c) — 그 페이지 주소 키, 닫으면 null */
  pageSettingsFor: string | null
  setPageSettingsFor: (pageKey: string | null) => void
  /** 미리보기 중인 기기 — null 이면 편집 중 (T-376) */
  previewing: DesignDevice | null
  /** 스크롤 장면 편집기 창 (T-415b) */
  sceneOpen: boolean
  setSceneOpen: (open: boolean) => void
  rightView: RightView
  /** 아래 도구 막대 [＋ 블록] — 숫자가 바뀌면 레이어 트리가 블록 추가 창을 연다 */
  addRequest: number
  /**
   * 넣을 자리 (T-378a) — 섹션 id 면 그 아래, null 이면 맨 위, undefined 면 고른 섹션 아래(없으면 맨 아래).
   * 캔버스 블록 사이 ＋ 가 정한다
   */
  addAfter: string | null | undefined
  /** 새로 넣은 섹션 — 캔버스가 그쪽으로 내리고 잠깐 깜빡인다 (n 이 바뀔 때마다) */
  flashRequest: { id: string; n: number } | null
  flashSection: (id: string) => void
  /** 캔버스가 알려 준 템플릿 색 — 글자색 견본 (T-378b) */
  palette: string[]
  setPalette: (palette: string[]) => void
  /** 디자인 판이 잰 자리 (T-406b) — 요소 디자인 칸의 크기 · 섹션에 붙이기에 쓴다 */
  boardLayouts: Partial<Record<DesignDevice, BoardLayout>>
  /** 디자인 판이 잰 지금 글자 · 색 모양 (T-414b) — 저장한 스타일을 처음 뽑는다 */
  boardLooks: Partial<Record<DesignDevice, BoardLooks>>
  setBoardLooks: (device: DesignDevice, looks: BoardLooks | null) => void
  setBoardLayout: (device: DesignDevice, layout: BoardLayout | null) => void
  /** 디자인 라이브러리 [크게 보기] 창 (T-378e) */
  libraryOpen: boolean
  setLibraryOpen: (open: boolean) => void
  /** 라이브러리 [미리 보기]로 캔버스에 끼워 둔 블록 — "이걸로 할까요?" 띠 (T-378e) */
  libraryPreview: { sectionId: string; label: string } | null
  /** 모양 카드에 마우스를 올린 동안 캔버스에 그 모양으로 (T-388b) — 저장하지 않는다 */
  lookPreview: LookPreview | null
  setLookPreview: (preview: LookPreview | null) => void
  /** AI 제안을 캔버스에 미리 보는 중 (T-392) — "아직 바뀌지 않았어요" 띠, 저장하지 않는다 */
  aiPreview: boolean
  setAiPreview: (on: boolean) => void
  /** AI 제안 글 — 캔버스에 글자만 바꿔 보인다, 비우면 캔버스를 다시 그린다 (T-393a) */
  textPreview: TextPreview[]
  setTextPreview: (texts: TextPreview[]) => void
  setLibraryPreview: (preview: { sectionId: string; label: string } | null) => void
  /** 왼쪽 세로 메뉴에서 연 패널 — null 이면 닫혀 캔버스가 넓어진다 (T-377) */
  leftPanel: LeftPanel | null
  /** 같은 메뉴를 다시 누르면 닫는다 (목업과 같다) */
  toggleLeftPanel: (panel: LeftPanel) => void
  openLeftPanel: (panel: LeftPanel | null) => void
  tab: InspectorTab
  /** 캔버스 다시 그리기 — 저장한 뒤 새 미리보기 주소로 */
  canvasVersion: number
  /** 캔버스를 다시 불러오지 않고 저장된 값으로 조용히 바꾸기 — 늘 때마다 한 번 */
  canvasRefresh: number
  dialog: CanvasDialog | null
  /** 편집기 단축키 처리 (T-271) — 캔버스 안에서 누른 키도 여기로 */
  keyHandler: ((command: string) => void) | null
  /** 디자인만 복사한 것 (T-407) — 페이지를 옮겨도 남는다 */
  designClip: import('@/lib/designClip').DesignClip | null
  setDesignClip: (clip: import('@/lib/designClip').DesignClip | null) => void
  /** 단축키 모음 창 (T-407, ⌘ /) */
  /**
   * Shift 로 여러 개 고른 칸 (T-408a) — 고른 섹션 안 칸 경로 2개 이상, 아니면 빈 목록.
   * selection 은 그중 첫 칸. 다른 것을 고르면 비운다
   */
  multi: string[]
  /** Shift 로 누른 칸 더하기 · 빼기 — 다른 섹션이면 그 칸 하나만. selectionOf 는 칸 → 선택(목록 칸 정리) */
  toggleMulti: (
    sectionId: string,
    field: string,
    selectionOf: (field: string | null) => DesignSelection,
    from?: 'tree' | 'canvas',
    frame?: DesignDevice | null,
  ) => void
  /** 여러 칸 줄 맞추기 · 같은 간격 요청 (T-408a) — 고치는 기기 캔버스가 재서 'moves' 로 돌려준다 */
  arrangeRequest: { seq: number; sectionId: string; fields: string[]; action: string; gap?: number } | null
  requestArrange: (sectionId: string, fields: string[], action: string, gap?: number) => void
  shortcutsOpen: boolean
  setShortcutsOpen: (open: boolean) => void
  setKeyHandler: (handler: ((command: string) => void) | null) => void
  /** 지울지 묻는 섹션 — 트리 메뉴 · Delete 키 */
  deleteRequest: string | null
  requestDelete: (sectionId: string | null) => void
  openDialog: (dialog: CanvasDialog | null) => void
  textLinkReply: TextLinkReply | null
  replyTextLink: (href: string | null) => void
  /** 발행 창 [고치기]로 온 링크 칸 — 그 칸의 [링크] 영역을 보이게 (T-417c) */
  linkFocus: string | null
  setLinkFocus: (key: string | null) => void
  /**
   * 캔버스에서 누른 칸 그대로 (T-378b) — selection 은 목록 안 칸(slides.0.title)을 목록(slides)으로
   * 묶지만, 글자 스타일은 누른 그 글에 준다
   */
  exactField: string | null
  select: (
    selection: DesignSelection,
    from?: 'tree' | 'canvas',
    frame?: DesignDevice | null,
    exactField?: string | null,
  ) => void
  setDevice: (device: DesignDevice) => void
  setView: (view: DesignView) => void
  setTool: (tool: CanvasTool) => void
  setSurface: (surface: CanvasSurface) => void
  requestFit: () => void
  setPreviewing: (device: DesignDevice | null) => void
  setRightView: (view: RightView) => void
  /** 블록 추가 창 열기 — 인자는 넣을 자리(addAfter). 버튼 onClick 에 그대로 걸어도 이벤트는 무시한다 */
  requestAdd: (after?: unknown) => void
  setTab: (tab: InspectorTab) => void
  /**
   * 속성 패널 입력칸에 저장하지 않은 글이 있다 (T-328) — 폼은 [저장]을 눌러야 저장되므로
   * 다른 섹션 · 탭으로 가면 사라진다. 그동안 이동은 pendingMove 로 멈추고 물어본다
   */
  formDirty: boolean
  /**
   * 페이지 설정 창(T-405c)에만 고친 글이 있는지 — 섹션 폼과 창이 함께 열려 있을 수 있어 따로 센다.
   * formDirty 는 둘 중 하나라도 (이동 막기 · 저장 상태 · 나가기 확인이 이것만 본다)
   */
  settingsDirty: boolean
  /** 오른쪽 섹션 폼에만 고친 글이 있는지 */
  contentDirty: boolean
  setSettingsDirty: (dirty: boolean) => void
  setFormDirty: (dirty: boolean) => void
  pendingMove: PendingMove | null
  /** 기다리던 이동을 한다 — 입력은 버린다 */
  confirmMove: () => void
  cancelMove: () => void
  /** 저장한 값으로 캔버스 맞추기 — 화면은 그대로 두고 내용만 바꾼다 (보던 자리 · 선택 유지) */
  reloadCanvas: () => void
  /** 캔버스를 처음부터 다시 불러오기 — 저장 실패처럼 캔버스 글자가 서버와 어긋났을 때만 */
  remountCanvas: () => void
  reset: () => void
}

/** 미리 보는 모양 (T-388b) — 대상은 블록 id 또는 header · footer */
export interface LookPreview {
  target: string
  look: string
  label: string
  /** 함께 미리 볼 모양 (T-393a AI 제안 — 블록 여럿 · 헤더 · 푸터) */
  more?: { target: string; look: string }[]
}

/** AI 제안 글 미리 보기 한 칸 (T-393a) */
export interface TextPreview {
  sectionId: string
  field: string
  value: string
}

/** 디자인 편집기 (T-269, PM-03) — 트리 · 캔버스 · 속성 패널이 같은 선택을 본다 */
/** 여러 개 고름이 없을 때 — 같은 배열이라 고를 때마다 캔버스에 다시 알리지 않는다 */
const NO_MULTI: string[] = []
/** 한 번에 고를 수 있는 칸 수 — 캔버스가 받는 수와 같다 */
export const MAX_MULTI = 50

/** 카드 묶음 · 카드 하나를 골랐나 (T-411b) — 섹션 선택 + '@cards' · '@card.N' */
const isCardPick = (selection: DesignSelection, exactField: string | null | undefined): boolean =>
  !!exactField && !selection.field && !!selection.sectionId && parseCardField(exactField) !== null

export const useDesignStore = create<DesignState>()((set, get) => ({
  selection: PAGE_SELECTION,
  floatingTarget: null,
  chromePart: null,
  openChrome: (chromePart) =>
    set({ chromePart, selection: PAGE_SELECTION, floatingTarget: null, exactField: null, multi: NO_MULTI, hoverView: null }),
  closeChrome: () => set({ chromePart: null }),
  chromeHistory: null,
  setChromeHistory: (chromeHistory) => set({ chromeHistory }),
  hoverView: null,
  setHoverView: (hoverView) => set({ hoverView }),
  nativeSlider: null,
  setNativeSlider: (nativeSlider) => set({ nativeSlider }),
  // 떠 있는 요소를 고르면 블록 선택은 페이지로 — 오른쪽 패널이 하나만 보여 준다
  setFloatingTarget: (floatingTarget) =>
    set(
      floatingTarget
        ? { floatingTarget, chromePart: null, selection: PAGE_SELECTION, exactField: null, multi: NO_MULTI, hoverView: null }
        : { floatingTarget }
    ),
  selectedFrom: 'tree',
  selectedFrame: null,
  device: 'pc',
  view: startView(),
  tool: 'select',
  surface: 'board',
  canvasZoom: 1,
  setCanvasZoom: (canvasZoom) => set({ canvasZoom }),
  zoomRequest: null,
  requestZoom: (kind) => set((s) => ({ zoomRequest: { kind, seq: (s.zoomRequest?.seq ?? 0) + 1 } })),
  slideRequest: null,
  requestSlide: (sectionId, index) =>
    set((s) => ({ slideRequest: { sectionId, index, seq: (s.slideRequest?.seq ?? 0) + 1 } })),
  pageSettingsFor: null,
  // 창을 닫거나 다른 페이지 설정으로 — 저장 안 한 글이 있으면 먼저 묻는다
  setPageSettingsFor: (pageSettingsFor) =>
    set((s) =>
      s.settingsDirty && s.pageSettingsFor && s.pageSettingsFor !== pageSettingsFor
        ? { pendingMove: { pageSettingsFor } }
        : { pageSettingsFor },
    ),
  fitVersion: 0,
  previewing: null,
  sceneOpen: false,
  setSceneOpen: (sceneOpen) => set({ sceneOpen }),
  rightView: 'page',
  addRequest: 0,
  addAfter: undefined,
  flashRequest: null,
  palette: [],
  setPalette: (palette) => set({ palette }),
  boardLayouts: {},
  boardLooks: {},
  setBoardLooks: (device, looks) =>
    set((s) => {
      const next = { ...s.boardLooks }
      if (looks) next[device] = looks
      else delete next[device]
      return { boardLooks: next }
    }),
  setBoardLayout: (device, layout) =>
    set((s) => {
      const next = { ...s.boardLayouts }
      if (layout) next[device] = layout
      else delete next[device]
      return { boardLayouts: next }
    }),
  flashSection: (id) => set((s) => ({ flashRequest: { id, n: (s.flashRequest?.n ?? 0) + 1 } })),
  libraryOpen: false,
  setLibraryOpen: (libraryOpen) => set({ libraryOpen }),
  libraryPreview: null,
  setLibraryPreview: (libraryPreview) => set({ libraryPreview }),
  lookPreview: null,
  // 같은 값이면 그대로 — 카드 위를 움직일 때마다 캔버스를 다시 그리지 않게
  setLookPreview: (lookPreview) =>
    set((s) =>
      s.lookPreview?.target === lookPreview?.target &&
      s.lookPreview?.look === lookPreview?.look &&
      JSON.stringify(s.lookPreview?.more ?? []) === JSON.stringify(lookPreview?.more ?? [])
        ? {}
        : { lookPreview }
    ),
  aiPreview: false,
  setAiPreview: (aiPreview) => set({ aiPreview }),
  textPreview: [],
  setTextPreview: (textPreview) => set({ textPreview }),
  leftPanel: 'layers',
  toggleLeftPanel: (panel) => set((s) => ({ leftPanel: s.leftPanel === panel ? null : panel })),
  openLeftPanel: (leftPanel) => set({ leftPanel }),
  tab: 'content',
  canvasVersion: 0,
  canvasRefresh: 0,
  dialog: null,
  keyHandler: null,
  designClip: null,
  setDesignClip: (designClip) => set({ designClip }),
  multi: NO_MULTI,
  toggleMulti: (sectionId, field, selectionOf, from = 'tree', frame = null) => {
    const s = get()
    const same = s.selection.sectionId === sectionId
    const cur = !same ? [] : s.multi.length > 1 ? s.multi : s.exactField ? [s.exactField] : []
    const next = (cur.includes(field) ? cur.filter((f) => f !== field) : [...cur, field]).slice(0, MAX_MULTI)
    const first = next[0] ?? null
    s.select(first ? selectionOf(first) : { sectionId, field: null }, from, frame, first)
    // 고친 글이 있어 이동을 기다리면 그대로 — 아니면 새 목록 (하나면 빈 목록, 그래도 캔버스에 알리게 새 배열)
    if (get().selection.sectionId === sectionId) set({ multi: next.length > 1 ? next : [] })
  },
  arrangeRequest: null,
  requestArrange: (sectionId, fields, action, gap) =>
    set((s) => ({ arrangeRequest: { seq: (s.arrangeRequest?.seq ?? 0) + 1, sectionId, fields, action, gap } })),
  shortcutsOpen: false,
  setShortcutsOpen: (shortcutsOpen) => set({ shortcutsOpen }),
  setKeyHandler: (keyHandler) => set({ keyHandler }),
  deleteRequest: null,
  requestDelete: (deleteRequest) => set({ deleteRequest }),
  openDialog: (dialog) => set({ dialog }),
  textLinkReply: null,
  replyTextLink: (href) => set((s) => ({ dialog: null, textLinkReply: { href, n: (s.textLinkReply?.n ?? 0) + 1 } })),
  linkFocus: null,
  setLinkFocus: (linkFocus) => set({ linkFocus }),
  exactField: null,
  select: (selection, from = 'tree', frame = null, exactField) =>
    set((s) =>
      s.contentDirty && s.selection.sectionId !== selection.sectionId
        ? { pendingMove: { selection, selectedFrom: from, selectedFrame: frame } }
        : {
            selection,
            floatingTarget: null,
            // 섹션 · 페이지를 고르면 공통 영역 판을 닫는다
            chromePart: null,
            hoverView: null,
            nativeSlider: null,
            ...(s.multi.length ? { multi: NO_MULTI } : {}),
            selectedFrom: from,
            selectedFrame: frame,
            // 목록 안 그 칸일 때만 — 나머지는 고른 칸 그대로. 카드 묶음 · 카드 하나(T-411b)는 '@cards' · '@card.N'
            exactField: isCardPick(selection, exactField)
              ? (exactField as string)
              : exactField && selection.field && exactField.startsWith(`${selection.field}.`)
                ? exactField
                : selection.field,
            ...viewFor(selection),
            // 카드는 내용이 없어 디자인 탭으로
            ...(isCardPick(selection, exactField) ? { tab: 'design' as const } : {}),
          }
    ),
  setDevice: (device) => set({ device }),
  setView: (view) =>
    set((s) => ({
      view,
      // 나란히 — 고치던 기기가 모바일이면 그대로, 아니면 PC
      device: view === 'both' ? (s.device === 'mobile' ? 'mobile' : 'pc') : view,
      fitVersion: s.fitVersion + 1,
    })),
  setTool: (tool) => set({ tool }),
  setSurface: (surface) => set((s) => ({ surface, fitVersion: s.fitVersion + 1 })),
  requestFit: () => set((s) => ({ fitVersion: s.fitVersion + 1 })),
  setPreviewing: (previewing) => set({ previewing }),
  // 탭을 바꾸면 그쪽 입력칸(섹션 폼 · 페이지 설정)이 닫힌다 — 저장 안 한 글이 있으면 먼저 묻는다
  setRightView: (rightView) =>
    set((s) =>
      s.contentDirty && s.rightView !== rightView ? { pendingMove: { rightView } } : { rightView },
    ),
  requestAdd: (after) =>
    set((s) => ({
      addRequest: s.addRequest + 1,
      addAfter: typeof after === 'string' || after === null ? after : undefined,
    })),
  setTab: (tab) =>
    set((s) => (s.contentDirty && s.tab === 'content' && tab !== 'content' ? { pendingMove: { tab } } : { tab })),
  formDirty: false,
  // 섹션 폼 — 페이지 설정 창이 고친 채면 계속 고친 상태
  setFormDirty: (contentDirty) => set((s) => ({ contentDirty, formDirty: contentDirty || s.settingsDirty })),
  settingsDirty: false,
  contentDirty: false,
  setSettingsDirty: (settingsDirty) =>
    set((s) => ({ settingsDirty, formDirty: settingsDirty || s.contentDirty })),
  pendingMove: null,
  // 창 닫기면 페이지 설정 입력만, 그 밖은 섹션 폼 입력만 버린다
  confirmMove: () =>
    set((s) => {
      const settings = Boolean(s.pendingMove && 'pageSettingsFor' in s.pendingMove)
      const settingsDirty = settings ? false : s.settingsDirty
      const contentDirty = settings ? s.contentDirty : false
      return {
        ...(s.pendingMove ?? {}),
        ...(s.pendingMove?.selection ? viewFor(s.pendingMove.selection) : {}),
        pendingMove: null,
        settingsDirty,
        contentDirty,
        formDirty: settingsDirty || contentDirty,
      }
    }),
  cancelMove: () => set({ pendingMove: null }),
  reloadCanvas: () => set((s) => ({ canvasRefresh: s.canvasRefresh + 1 })),
  remountCanvas: () => set((s) => ({ canvasVersion: s.canvasVersion + 1 })),
  reset: () =>
    set((s) => ({
      selection: PAGE_SELECTION,
      floatingTarget: null,
      chromePart: null,
      hoverView: null,
      nativeSlider: null,
      exactField: null,
      selectedFrom: 'tree',
      selectedFrame: null,
      device: 'pc',
      view: startView(),
      tool: 'select',
      fitVersion: s.fitVersion + 1,
      previewing: null,
      sceneOpen: false,
      rightView: 'page',
      tab: 'content',
      canvasVersion: 0,
      canvasRefresh: 0,
      dialog: null,
      deleteRequest: null,
      formDirty: false,
      settingsDirty: false,
      contentDirty: false,
      pendingMove: null,
      // 페이지 설정 창은 그대로 — 지금 페이지 주소를 바꿔 새 주소로 옮겨 와도 창이 이어진다 (T-405c)
      libraryOpen: false,
      libraryPreview: null,
      lookPreview: null,
      aiPreview: false,
      textPreview: [],
    })),
}))

/** 무엇을 골랐는지에 따라 오른쪽 탭 — 섹션이면 [디자인], 페이지면 [페이지] (목업과 같다) */
function viewFor(selection: DesignSelection): { rightView: RightView } {
  return { rightView: selection.sectionId ? 'design' : 'page' }
}
