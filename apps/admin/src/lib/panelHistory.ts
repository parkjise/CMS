/**
 * 아무것도 안 골랐을 때 오른쪽 칸들의 ⌘Z (T-415b) — 저장한 스타일(T-414b) · 페이지 전체 움직임.
 * 칸마다 자기 기록이 있고, 디자인 가게(designStore.chromeHistory) 자리는 하나라 여기서 묶는다.
 * ⌘Z 는 가장 최근에 고친 칸부터. 그 칸을 고친 뒤 블록을 또 고쳤으면(blockNewer) 블록부터 — 고친 차례대로.
 */
export interface PanelHistory {
  undo: () => boolean
  redo: () => boolean
  /** 마지막으로 고친 때 (없으면 0) */
  lastAt: () => number
  /** 이 칸을 고친 뒤 블록을 또 고쳤나 */
  blockNewer: () => boolean
}

type Slot = { undo: () => boolean; redo: () => boolean } | null

const entries = new Set<PanelHistory>()
const byRecent = () => [...entries].sort((a, b) => b.lastAt() - a.lastAt())

const dispatcher = {
  undo: () => {
    for (const e of byRecent()) {
      if (e.undo()) return true
      if (e.blockNewer()) return false
    }
    return false
  },
  redo: () => byRecent().some((e) => e.redo()),
}

/** 칸을 붙인다 — 떼는 함수를 돌려준다 */
export function registerPanelHistory(
  entry: PanelHistory,
  setSlot: (slot: Slot) => void
): () => void {
  entries.add(entry)
  setSlot(dispatcher)
  return () => {
    entries.delete(entry)
    if (!entries.size) setSlot(null)
  }
}
