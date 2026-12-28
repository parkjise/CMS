import { create } from 'zustand'
import {
  type DesignOp,
  type Direction,
  EMPTY_WRITES,
  HISTORY_LIMIT,
  type PendingWrites,
  addWrites,
  hasWrites,
} from '@/lib/designOps'

export type SaveStatus = 'saved' | 'pending' | 'saving' | 'error'

export interface HistoryEntry {
  op: DesignOp
  at: number
}

interface DesignSessionState {
  past: HistoryEntry[]
  future: HistoryEntry[]
  /** 저장을 기다리는 것 */
  writes: PendingWrites
  /** 저장 중인 것 — 실패하면 writes 앞에 다시 합친다 */
  inFlight: PendingWrites | null
  status: SaveStatus
  error: string | null
  /** 실패 뒤 다시 시도한 횟수 — 자동은 3번까지 */
  attempts: number
  /** writes 가 바뀔 때마다 — 자동저장 디바운스 기준 */
  revision: number
  /**
   * 변경 기록 + 저장 대기 (T-271). persisted 면 이미 저장된 변경(속성 폼 저장)이라 기록만.
   * reload=false 는 캔버스에서 바로 고친 글자(화면에 이미 있음).
   */
  record: (op: DesignOp, options?: { persisted?: boolean; reload?: boolean }) => void
  /** 되돌리기 · 다시 실행할 변경 — 없으면 null. 저장 대기에 쌓고 기록을 옮긴다 */
  step: (dir: Direction) => DesignOp | null
  /** 저장 시작 — 기다리던 것을 꺼낸다 */
  takeWrites: () => PendingWrites | null
  saveSucceeded: () => void
  saveFailed: (message: string) => void
  /** 섹션 추가 · 복제 · 삭제처럼 기록으로 되돌릴 수 없는 변경 뒤 */
  clearHistory: () => void
  reset: () => void
}

const initial = {
  past: [],
  future: [],
  writes: EMPTY_WRITES,
  inFlight: null,
  status: 'saved' as SaveStatus,
  error: null,
  attempts: 0,
  revision: 0,
}

// 같은 디자인 칸을 이만큼 안에 잇달아 바꾸면(숫자 입력 · 색 고르기) 기록 하나로
export const COALESCE_MS = 1500

/** 디자인 칸을 잇달아 바꾼 것은 마지막 기록의 '이후'만 바꾼다 — 되돌리기 한 번에 처음 값으로 */
function coalesce(past: HistoryEntry[], op: DesignOp): HistoryEntry[] {
  const last = past.at(-1)
  const now = Date.now()
  if (
    op.kind === 'style' &&
    last?.op.kind === 'style' &&
    last.op.sectionId === op.sectionId &&
    last.op.key === op.key &&
    now - last.at < COALESCE_MS
  ) {
    return [...past.slice(0, -1), { op: { ...op, before: last.op.before }, at: now }]
  }
  return [...past, { op, at: now }]
}

/** 앞(실패한 저장)에 뒤(그 사이 새 변경)를 덮어 합친다 */
const merge = (older: PendingWrites, newer: PendingWrites): PendingWrites => ({
  fields: Object.fromEntries(
    [...new Set([...Object.keys(older.fields), ...Object.keys(newer.fields)])].map((id) => [
      id,
      { ...older.fields[id], ...newer.fields[id] },
    ]),
  ),
  visibility: { ...older.visibility, ...newer.visibility },
  styles: { ...older.styles, ...newer.styles },
  looks: { ...older.looks, ...newer.looks },
  structure: newer.structure ?? older.structure,
  reload: older.reload || newer.reload,
})

/** 디자인 편집기 변경 기록 · 자동저장 상태 (T-271, PM-03) */
export const useDesignSessionStore = create<DesignSessionState>()((set, get) => ({
  ...initial,
  record: (op, { persisted = false, reload = true } = {}) =>
    set((s) => ({
      past: coalesce(s.past, op).slice(-HISTORY_LIMIT),
      future: [],
      ...(persisted
        ? {}
        : {
            writes: addWrites(s.writes, op, 'forward', { reload }),
            status: s.status === 'saving' ? 'saving' : 'pending',
            revision: s.revision + 1,
          }),
    })),
  step: (dir) => {
    const { past, future } = get()
    const entry = dir === 'backward' ? past.at(-1) : future.at(-1)
    if (!entry) return null
    set((s) => ({
      past: dir === 'backward' ? s.past.slice(0, -1) : [...s.past, entry],
      future: dir === 'backward' ? [...s.future, entry] : s.future.slice(0, -1),
      writes: addWrites(s.writes, entry.op, dir),
      status: s.status === 'saving' ? 'saving' : 'pending',
      revision: s.revision + 1,
    }))
    return entry.op
  },
  takeWrites: () => {
    const { writes, inFlight } = get()
    if (inFlight) return null
    const hasAny = hasWrites(writes)
    if (!hasAny) return null
    set({ inFlight: writes, writes: EMPTY_WRITES, status: 'saving', error: null })
    return writes
  },
  saveSucceeded: () =>
    set((s) => {
      const more = hasWrites(s.writes)
      return { inFlight: null, attempts: 0, error: null, status: more ? 'pending' : 'saved' }
    }),
  saveFailed: (message) =>
    set((s) => ({
      writes: s.inFlight ? merge(s.inFlight, s.writes) : s.writes,
      inFlight: null,
      status: 'error',
      error: message,
      attempts: s.attempts + 1,
    })),
  clearHistory: () => set({ past: [], future: [] }),
  reset: () => set(initial),
}))

/** 저장 안 된 변경이 있는지 — 나가기 경고 */
export const isDirty = (s: Pick<DesignSessionState, 'status'>): boolean => s.status !== 'saved'
