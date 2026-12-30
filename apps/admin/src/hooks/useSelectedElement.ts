import type { DraftSection } from '@/hooks/usePageDraft'
import { elementKindOf } from '@/lib/textStyle'
import { useDesignStore } from '@/stores/designStore'
/** 판 · 레이어에서 고른 글 · 사진 · 버튼 — 요소 디자인 칸을 보일 때 (T-406b) */
export function useSelectedElement(section: DraftSection | undefined) {
  const selection = useDesignStore((s) => s.selection)
  const exactField = useDesignStore((s) => s.exactField)
  const device = useDesignStore((s) => s.device)
  const boardKind = useDesignStore(
    (s) =>
      s.boardLayouts[device === 'mobile' ? 'mobile' : 'pc']?.fields.find(
        (f) => f.sectionId === section?.id && f.field === exactField
      )?.kind ?? null
  )
  if (!section || selection.sectionId !== section.id || !exactField) return null
  const kind = elementKindOf(section, exactField, boardKind)
  return kind ? { field: exactField, kind } : null
}
