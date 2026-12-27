import { useQueryClient } from '@tanstack/react-query'
import { toast } from '@cms/ui'
import { useDesignSession } from '@/hooks/useDesignSession'
import type { Page } from '@/hooks/usePages'
import { type DraftSection, pageDraftKey } from '@/hooks/usePageDraft'
import { useCreateSection, useDeleteSection } from '@/hooks/useSections'
import { PAGE_SELECTION, placeAfter, structureOf } from '@/lib/designTree'
import type { LibraryKind } from '@/lib/designLibrary'
import { pickErrorMessage } from '@/lib/errorMessages'
import { useDesignSessionStore } from '@/stores/designSessionStore'
import { useDesignStore } from '@/stores/designStore'

/**
 * 디자인 라이브러리에서 바로 넣기 · 되돌리기 (T-378e) — 블록 추가 창과 같은 순서:
 * 기다리던 변경 저장 → 서버가 섹션을 만들면 고른 자리로 옮김 → 기록 비움 → 고르고 깜빡임.
 * place: 섹션 id 아래, null 맨 위, undefined 맨 아래.
 */
export function useLibraryInsert(page: Page) {
  const queryClient = useQueryClient()
  const create = useCreateSection()
  const remove = useDeleteSection()
  const { apply, flush } = useDesignSession(page.id)

  const draftSections = () =>
    queryClient.getQueryData<{ sections: DraftSection[] }>(pageDraftKey(page.id))?.sections ?? []
  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: pageDraftKey(page.id) })
    useDesignStore.getState().reloadCanvas()
  }

  const insert = async (
    kind: LibraryKind,
    place: string | null | undefined,
    /** 만드는 방법을 바꿀 때 — 내 디자인 넣기 (T-389). 없으면 섹션 추가 */
    make?: () => Promise<unknown>
  ): Promise<DraftSection | null> => {
    if (!(await flush())) {
      toast.error('저장하지 못한 변경이 있어요. 상태 줄에서 다시 시도한 뒤 해 주세요.')
      return null
    }
    const before = new Set(draftSections().map((s) => s.id))
    try {
      if (make) await make()
      else
        await create.mutateAsync({
          section_type: kind.section_type,
          variant: kind.variant ?? undefined,
          page_key: page.page_key,
        })
    } catch (error) {
      toast.error(pickErrorMessage(error, '블록을 넣지 못했어요.'))
      return null
    }
    await refresh()
    const fresh = draftSections().find((s) => !before.has(s.id)) ?? null
    if (fresh && place !== undefined) {
      const items = placeAfter(draftSections(), fresh.id, place)
      if (items) {
        apply({
          kind: 'structure',
          label: `${fresh.label} 넣기`,
          before: structureOf(draftSections()),
          after: items,
        })
        await flush()
      }
    }
    // 서버가 만든 섹션이라 되돌리기 기록은 비운다 (블록 추가 창과 같게)
    useDesignSessionStore.getState().clearHistory()
    if (fresh) {
      const { select, flashSection } = useDesignStore.getState()
      select({ sectionId: fresh.id, field: null })
      flashSection(fresh.id)
    }
    return fresh
  }

  /** 넣은 블록 빼기 — [되돌리기] · 미리 보기 [취소] */
  const undo = async (sectionId: string): Promise<boolean> => {
    try {
      await remove.mutateAsync(sectionId)
    } catch (error) {
      toast.error(pickErrorMessage(error, '되돌리지 못했어요. 레이어에서 지워 주세요.'))
      return false
    }
    await refresh()
    useDesignSessionStore.getState().clearHistory()
    const { selection, select } = useDesignStore.getState()
    if (selection.sectionId === sectionId) select(PAGE_SELECTION)
    return true
  }

  return { insert, undo, busy: create.isPending || remove.isPending }
}
