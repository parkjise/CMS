import { useCallback, useEffect } from 'react'
import { type QueryClient, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { type PageDraft, pageDraftKey } from '@/hooks/usePageDraft'
import { PAGES_KEY } from '@/hooks/usePages'
import { SAVED_STYLES_KEY } from '@/hooks/useSavedStyles'
import { type DesignOp, type Direction, type PendingWrites, applyToDraft, isNoop } from '@/lib/designOps'
import { pickErrorMessage } from '@/lib/errorMessages'
import { useDesignSessionStore } from '@/stores/designSessionStore'
import { useDesignStore } from '@/stores/designStore'

/** 자동저장 디바운스 (PM-03 — 1초) */
export const AUTOSAVE_DELAY_MS = 1000
/** 실패 뒤 자동 재시도 — 2 · 4 · 8초, 그다음은 [다시 시도] */
export const AUTO_RETRIES = 3
const retryDelay = (attempt: number) => 1000 * 2 ** attempt

// 한 번에 보내는 칸 수 — 서버 batch-save 한도
const BATCH_LIMIT = 50

export class SaveError extends Error {}

/** 변경을 서버에 — 사이트 전체 말로 꾸미기가 지금 페이지가 아닌 페이지에 넣을 때도 (T-393b) */
export async function writeAll(pageId: string, writes: PendingWrites): Promise<void> {
  if (writes.structure) {
    await api.put(`/v1/pages/${pageId}/structure`, { items: writes.structure })
  }
  for (const [sectionId, isActive] of Object.entries(writes.visibility)) {
    await api.patch(`/v1/sections/${sectionId}`, { is_active: isActive })
  }
  // 모양이 먼저 — 서버가 옮긴 거리를 지우고 빈 사진 칸을 채운 뒤, 디자인 전체(옮긴 거리 포함)를 다시 둔다
  for (const [sectionId, look] of Object.entries(writes.looks)) {
    await api.put(`/v1/sections/${sectionId}/look`, { look })
  }
  for (const [sectionId, style] of Object.entries(writes.styles)) {
    await api.put(`/v1/sections/${sectionId}/style`, { style })
  }
  const changes = Object.entries(writes.fields).flatMap(([sectionId, fields]) =>
    Object.entries(fields).map(([field, v]) => ({
      section_id: sectionId,
      field,
      value: v.value,
      ...(v.format === 'rich' ? { format: 'rich' as const } : {}),
    })),
  )
  for (let i = 0; i < changes.length; i += BATCH_LIMIT) {
    const { data } = await api.post('/v1/edit/batch-save', { changes: changes.slice(i, i + BATCH_LIMIT) })
    if (data.data.failed_count > 0) {
      throw new SaveError('저장하지 못한 칸이 있어요. 글자 수 · 형식을 확인해 주세요.')
    }
  }
}

/** 저장 한 번 — 기다리던 변경을 모두 보낸다. 저장할 것이 없거나 저장 중이면 아무것도 안 한다 */
async function flushOnce(queryClient: QueryClient, pageId: string): Promise<void> {
  const session = useDesignSessionStore.getState()
  const writes = session.takeWrites()
  if (!writes) return
  try {
    await writeAll(pageId, writes)
  } catch (error) {
    session.saveFailed(
      error instanceof SaveError ? error.message : pickErrorMessage(error, '저장하지 못했어요.'),
    )
    // 서버 값과 어긋났을 수 있다 — 캔버스에서 직접 고친 글자까지 저장된 값으로 (처음부터 다시)
    useDesignStore.getState().remountCanvas()
    return
  }
  useDesignSessionStore.getState().saveSucceeded()
  // 저장한 스타일 쓰는 곳 수 (T-414b) — 글 · 버튼 연결이 바뀌었을 수 있다
  if (Object.keys(writes.styles).length) void queryClient.invalidateQueries({ queryKey: SAVED_STYLES_KEY })
  for (const id of new Set([...Object.keys(writes.fields), ...Object.keys(writes.visibility)])) {
    void queryClient.invalidateQueries({ queryKey: ['section', id] })
  }
  void queryClient.invalidateQueries({ queryKey: ['sections'] })
  // 페이지 목록의 발행 상태(발행 뒤 바뀜) — 상태 줄 · [발행] 표시 (T-275)
  void queryClient.invalidateQueries({ queryKey: PAGES_KEY, exact: true })
  // 그 사이 새 변경이 없을 때만 서버 초안으로 맞춘다 — 있으면 화면이 잠깐 예전 값으로 돌아간다
  if (useDesignSessionStore.getState().status === 'saved') {
    void queryClient.invalidateQueries({ queryKey: pageDraftKey(pageId) })
  }
  if (writes.reload) useDesignStore.getState().reloadCanvas()
}

/**
 * 디자인 편집기 변경 (T-271, PM-03) — 기록 · 화면에 바로 반영 · 자동저장 대기.
 * 저장은 `useAutosave` 가 1초 뒤에 한다. `flush` 는 지금 바로(섹션 추가 · 복제 · 삭제 전).
 */
export function useDesignSession(pageId: string | undefined) {
  const queryClient = useQueryClient()

  const patchDraft = useCallback(
    (op: DesignOp, dir: Direction) => {
      queryClient.setQueryData<PageDraft>(pageDraftKey(pageId), (draft) =>
        draft ? applyToDraft(draft, op, dir) : draft,
      )
    },
    [queryClient, pageId],
  )

  const apply = useCallback(
    (op: DesignOp, options?: { persisted?: boolean; reload?: boolean }) => {
      if (isNoop(op)) return
      if (!options?.persisted) patchDraft(op, 'forward')
      useDesignSessionStore.getState().record(op, options)
    },
    [patchDraft],
  )

  const step = useCallback(
    (dir: Direction) => {
      const op = useDesignSessionStore.getState().step(dir)
      if (op) patchDraft(op, dir)
      return op
    },
    [patchDraft],
  )

  /** 지금 바로 저장하고 끝날 때까지 — 실패하면 false */
  const flush = useCallback(async (): Promise<boolean> => {
    if (!pageId) return true
    for (;;) {
      const s = useDesignSessionStore.getState()
      if (s.inFlight) {
        await new Promise<void>((resolve) => {
          const stop = useDesignSessionStore.subscribe((next) => {
            if (!next.inFlight) {
              stop()
              resolve()
            }
          })
        })
        continue
      }
      if (s.status === 'saved') return true
      await flushOnce(queryClient, pageId)
      if (useDesignSessionStore.getState().status === 'error') return false
    }
  }, [queryClient, pageId])

  return {
    apply,
    /** 기록 · 저장 없이 초안에만 — AI 제안 미리 보기 (T-392), 되돌릴 땐 backward */
    preview: patchDraft,
    undo: useCallback(() => step('backward'), [step]),
    redo: useCallback(() => step('forward'), [step]),
    flush,
  }
}

/** 자동저장 — 마지막 변경 1초 뒤 저장, 실패하면 2 · 4 · 8초 뒤 다시 (편집기 화면에 하나) */
export function useAutosave(pageId: string | undefined) {
  const queryClient = useQueryClient()
  const revision = useDesignSessionStore((s) => s.revision)
  const status = useDesignSessionStore((s) => s.status)
  const attempts = useDesignSessionStore((s) => s.attempts)
  const inFlight = useDesignSessionStore((s) => s.inFlight)

  useEffect(() => {
    if (!pageId || status !== 'pending' || inFlight) return
    const timer = window.setTimeout(() => void flushOnce(queryClient, pageId), AUTOSAVE_DELAY_MS)
    return () => window.clearTimeout(timer)
  }, [pageId, revision, status, inFlight, queryClient])

  useEffect(() => {
    if (!pageId || status !== 'error' || attempts > AUTO_RETRIES) return
    const timer = window.setTimeout(() => void flushOnce(queryClient, pageId), retryDelay(attempts))
    return () => window.clearTimeout(timer)
  }, [pageId, status, attempts, queryClient])
}

/** 상태 줄 [다시 시도] */
export function useRetrySave(pageId: string | undefined) {
  const queryClient = useQueryClient()
  return useCallback(() => {
    if (pageId) void flushOnce(queryClient, pageId)
  }, [queryClient, pageId])
}
