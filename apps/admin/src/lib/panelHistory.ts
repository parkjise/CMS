import { EditHistory } from '@/lib/savedStyles'
import { useDesignSessionStore } from '@/stores/designSessionStore'

/**
 * 아무것도 안 골랐을 때 오른쪽 칸들의 ⌘Z (T-415b) — 저장한 스타일(T-414b) · 페이지 전체 움직임.
 *
 * 기록은 칸 밖(이 모듈)에 둔다 — 섹션을 골라 칸이 화면에서 빠져도 ⌘Z 로 되돌릴 수 있게 (T-416 H3).
 * 칸 · 블록을 고친 차례는 하나다: ⌘Z 는 가장 나중에 고친 것부터, ⌘⇧Z 는 가장 나중에 되돌린 것부터.
 * 블록 기록(designSessionStore)과는 고친 · 되돌린 때의 블록 기록 길이로 차례를 맞춘다.
 */
export interface PanelTarget<T> {
  /** 지금 값 — 화면이 다시 그려지기 전에도 */
  latest: () => T | null
  /** 값을 넣는다 (화면 · 저장) — 칸이 닫혀 있어도 */
  apply: (value: T) => void
}

interface Entry {
  history: EditHistory<unknown>
  target: PanelTarget<unknown> | null
}

/** 칸 고침 한 번 — mark: 고친(되돌린) 때 블록 기록 길이 (되돌린 것은 다시 하기 쪽 길이) */
interface Step {
  key: string
  mark: number
}

const entries = new Map<string, Entry>()
let done: Step[] = []
let undone: Step[] = []
let seq = 0

const blockPast = () => useDesignSessionStore.getState().past.length
const blockFuture = () => useDesignSessionStore.getState().future.length

function entryOf(key: string): Entry {
  let entry = entries.get(key)
  if (!entry) {
    entry = { history: new EditHistory<unknown>(), target: null }
    entries.set(key, entry)
  }
  return entry
}

/**
 * 칸의 값 읽기 · 넣기를 붙인다. 칸이 닫혀도 떼지 않는다 — 읽기 · 넣기는 화면 밖 저장소(쿼리 캐시)를
 * 쓰므로 닫힌 뒤에도 ⌘Z 로 넣을 수 있다
 */
export function bindPanel<T>(key: string, target: PanelTarget<T>): void {
  entryOf(key).target = target as PanelTarget<unknown>
}

/** 고치기 전 값을 남긴다 — sub 가 같고 잠깐 사이면 한 번으로 묶는다 */
export function recordPanel<T>(key: string, before: T, sub: string): void {
  const entry = entryOf(key)
  const mark = blockPast()
  // 사이에 다른 칸 · 블록을 고쳤으면 묶지 않는다 — 고친 차례가 섞이지 않게
  const last = done.at(-1)
  const joinable = last !== undefined && last.key === key && last.mark === mark
  if (entry.history.push(before, joinable ? sub : `${sub}#${(seq += 1)}`)) done.push({ key, mark })
  else {
    for (let i = done.length - 1; i >= 0; i -= 1) {
      if (done[i].key === key) {
        done[i].mark = mark
        break
      }
    }
  }
  // 새로 고치면 되돌린 것은 다시 못 한다 (보통 되돌리기처럼)
  undone = []
}

/** prefix 로 시작하고 keep 이 아닌 칸 기록을 지운다 — 다른 페이지 움직임 등 */
export function dropPanels(prefix: string, keep?: string): void {
  for (const key of [...entries.keys()]) {
    if (key.startsWith(prefix) && key !== keep) entries.delete(key)
  }
  done = done.filter((s) => entries.has(s.key))
  undone = undone.filter((s) => entries.has(s.key))
}

/** ⌘Z — 칸 고침이 가장 나중이면 되돌리고 true, 블록이 더 나중이거나 없으면 false */
export function undoPanel(): boolean {
  for (;;) {
    const step = done.at(-1)
    if (!step) return false
    // 이 칸을 고친 뒤 블록을 또 고쳤으면 블록부터
    if (blockPast() > step.mark) return false
    done.pop()
    const entry = entries.get(step.key)
    const cur = entry?.target?.latest() ?? null
    const prev = entry && cur !== null ? entry.history.undo(cur) : null
    if (prev === null || !entry?.target) continue
    entry.target.apply(prev)
    undone.push({ key: step.key, mark: blockFuture() })
    return true
  }
}

/** ⌘⇧Z — 가장 나중에 되돌린 것이 칸이면 다시 하고 true, 블록이면 false */
export function redoPanel(): boolean {
  for (;;) {
    const step = undone.at(-1)
    if (!step) return false
    // 이 칸을 되돌린 뒤 블록도 되돌렸으면 블록부터
    if (blockFuture() > step.mark) return false
    undone.pop()
    const entry = entries.get(step.key)
    const cur = entry?.target?.latest() ?? null
    const next = entry && cur !== null ? entry.history.redo(cur) : null
    if (next === null || !entry?.target) continue
    entry.target.apply(next)
    done.push({ key: step.key, mark: blockPast() })
    return true
  }
}

/** 기록을 모두 비운다 (시험 · 스튜디오를 떠날 때) */
export function resetPanels(): void {
  entries.clear()
  done = []
  undone = []
}
