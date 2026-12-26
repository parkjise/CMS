import { useQueryClient } from '@tanstack/react-query'
import { toast } from '@cms/ui'
import { useDesignSession } from '@/hooks/useDesignSession'
import type { Page } from '@/hooks/usePages'
import { type DraftSection, pageDraftKey } from '@/hooks/usePageDraft'
import { useAddPlaced, useDeleteSection } from '@/hooks/useSections'
import { PAGE_SELECTION, topAncestor } from '@/lib/designTree'
import { pickErrorMessage } from '@/lib/errorMessages'
import { PLACED_KINDS, type PlacedLayout } from '@/lib/placeBox'
import { useDesignSessionStore } from '@/stores/designSessionStore'
import { useDesignStore } from '@/stores/designStore'

const UNDO_MS = 6000

/**
 * 섹션 위에 요소 얹기 (T-384b) — 고른 섹션(얹은 요소 · 하위 블록을 골랐으면 그 맨 위 섹션) 위에.
 * 라이브러리 넣기와 같은 순서: 기다리던 변경 저장 → 서버가 만들면 다시 그림 → 기록 비움 → 고르고 깜빡임.
 * 토스트 [되돌리기] 로 뺀다.
 */
export function usePlaceElement(page: Page, sections: DraftSection[]) {
  const queryClient = useQueryClient()
  const add = useAddPlaced()
  const remove = useDeleteSection()
  const { flush } = useDesignSession(page.id)
  const selection = useDesignStore((s) => s.selection)
  const parentId = selection.sectionId ? topAncestor(sections, selection.sectionId) : null
  const parent = parentId ? sections.find((s) => s.id === parentId) : undefined

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: pageDraftKey(page.id) })
    useDesignStore.getState().reloadCanvas()
  }

  const undo = async (id: string) => {
    try {
      await remove.mutateAsync(id)
    } catch (error) {
      toast.error(pickErrorMessage(error, '되돌리지 못했어요. 레이어에서 지워 주세요.'))
      return
    }
    await refresh()
    useDesignSessionStore.getState().clearHistory()
    const { selection: now, select } = useDesignStore.getState()
    if (now.sectionId === id) select(PAGE_SELECTION)
  }

  const place = async (layout: PlacedLayout) => {
    const kind = PLACED_KINDS.find((k) => k.layout === layout)
    if (!parent || !kind) return
    if (!(await flush())) {
      toast.error('저장하지 못한 변경이 있어요. 상태 줄에서 다시 시도한 뒤 해 주세요.')
      return
    }
    let made: { id: string } | null = null
    try {
      made = await add.mutateAsync({ parentId: parent.id, layout, place: { pc: { ...kind.place } } })
    } catch (error) {
      toast.error(pickErrorMessage(error, '요소를 얹지 못했어요.'))
      return
    }
    await refresh()
    useDesignSessionStore.getState().clearHistory()
    const { select, flashSection } = useDesignStore.getState()
    select({ sectionId: made.id, field: null })
    flashSection(made.id)
    const id = made.id
    toast.action(
      `‘${parent.label}’ 위에 ${kind.label} 요소를 얹었어요. 캔버스에서 끌어 옮겨요.`,
      { label: '되돌리기', onClick: () => void undo(id) },
      { duration: UNDO_MS }
    )
  }

  return { parent, place, busy: add.isPending || remove.isPending }
}
