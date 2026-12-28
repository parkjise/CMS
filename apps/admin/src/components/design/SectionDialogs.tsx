import { useEffect, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from '@cms/ui'
import { AddSectionModal } from '@/components/content/AddSectionModal'
import { DeleteSectionDialog } from '@/components/content/DeleteSectionDialog'
import { useCanEdit } from '@/hooks/useCanEdit'
import { useDesignSession } from '@/hooks/useDesignSession'
import type { Page } from '@/hooks/usePages'
import { type DraftSection, pageDraftKey } from '@/hooks/usePageDraft'
import { useSectionLimits } from '@/hooks/useSections'
import { PAGE_SELECTION, placeAfter, structureOf, topAncestor } from '@/lib/designTree'
import { useDesignSessionStore } from '@/stores/designSessionStore'
import { useDesignStore } from '@/stores/designStore'

/**
 * 블록 추가 · 삭제 창 (T-270 → T-377) — 레이어 패널을 닫아도 아래 도구 막대 [＋ 블록] · B 키 ·
 * Delete 키가 되도록 스튜디오에 늘 붙어 있다. 서버가 섹션을 만들고 지우므로 기다리던 변경을 먼저
 * 저장하고, 끝나면 변경 기록을 비운다(되돌리면 없는 섹션을 가리키게 되어서) (T-271).
 */
export function SectionDialogs({ page, sections }: { page: Page; sections: DraftSection[] }) {
  const queryClient = useQueryClient()
  const canEdit = useCanEdit()
  const limits = useSectionLimits(page.page_key)
  const { apply, flush } = useDesignSession(page.id)
  const flashSection = useDesignStore((s) => s.flashSection)
  const selection = useDesignStore((s) => s.selection)
  const select = useDesignStore((s) => s.select)
  const reloadCanvas = useDesignStore((s) => s.reloadCanvas)
  const deleteRequest = useDesignStore((s) => s.deleteRequest)
  const requestDelete = useDesignStore((s) => s.requestDelete)
  const deleting = sections.find((s) => s.id === deleteRequest) ?? null
  const [adding, setAdding] = useState(false)
  // 넣을 자리 — 섹션 id 아래, null 맨 위, undefined 맨 아래 (창을 여는 순간 정한다, T-378a)
  const [place, setPlace] = useState<string | null | undefined>(undefined)
  const labelOf = (id: string) => sections.find((s) => s.id === id)?.label ?? '고른 블록'
  const placeText =
    place === undefined
      ? undefined
      : place === null
        ? '이 페이지 맨 위에 넣어요.'
        : `‘${labelOf(place)}’ 아래에 넣어요.`

  const draftSections = () =>
    queryClient.getQueryData<{ sections: DraftSection[] }>(pageDraftKey(page.id))?.sections ?? []
  const sectionIds = () =>
    draftSections()
      .map((s) => s.id)
      .join(',')
  const afterServerChange = async () => {
    await queryClient.invalidateQueries({ queryKey: pageDraftKey(page.id) })
    reloadCanvas()
  }

  // 아래 도구 막대 [＋ 블록] · B 키 · 레이어 [섹션 추가] · [디자인] 패널 — 요청 숫자가 바뀌면 연다
  const addRequest = useDesignStore((s) => s.addRequest)
  const seenAdd = useRef(addRequest)
  useEffect(() => {
    if (addRequest === seenAdd.current) return
    seenAdd.current = addRequest
    if (!canEdit) return
    if (limits.data && !limits.data.can_add) {
      toast.info(limits.data.reason ?? '지금은 블록을 더 넣을 수 없어요.')
      return
    }
    if (!limits.data) return
    const { addAfter } = useDesignStore.getState()
    // 정하지 않았으면 고른 블록 아래 (없으면 맨 아래)
    const picked = selection.sectionId ? topAncestor(sections, selection.sectionId) : null
    setPlace(addAfter !== undefined ? addAfter : (picked ?? undefined))
    void flush().then((saved) => {
      if (saved) setAdding(true)
      else toast.error('저장하지 못한 변경이 있어요. 상태 줄에서 다시 시도한 뒤 해 주세요.')
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 요청 숫자가 바뀔 때만
  }, [addRequest])

  return (
    <>
      <DeleteSectionDialog
        section={deleting}
        onClose={async () => {
          const before = sectionIds()
          requestDelete(null)
          await afterServerChange()
          // 정말 지웠으면 기록을 비운다 (취소면 그대로)
          if (sectionIds() !== before) {
            useDesignSessionStore.getState().clearHistory()
            if (deleting && selection.sectionId === deleting.id) select(PAGE_SELECTION)
          }
        }}
      />
      {adding && limits.data && (
        <AddSectionModal
          open={adding}
          limits={limits.data}
          pageKey={page.page_key}
          placeText={placeText}
          onClose={async () => {
            const before = sectionIds()
            setAdding(false)
            await afterServerChange()
            if (sectionIds() === before) return
            const known = new Set(before.split(','))
            const fresh = draftSections().find((s) => !known.has(s.id))
            // 맨 아래에 들어온 새 블록을 고른 자리로 — 저장까지 끝낸 뒤 기록을 비운다(서버가 만든 섹션이라)
            if (fresh && place !== undefined) {
              const items = placeAfter(draftSections(), fresh.id, place)
              if (items) {
                apply({ kind: 'structure', label: `${fresh.label} 넣기`, before: structureOf(draftSections()), after: items })
                await flush()
              }
            }
            useDesignSessionStore.getState().clearHistory()
            if (fresh) {
              select({ sectionId: fresh.id, field: null })
              flashSection(fresh.id)
            }
          }}
        />
      )}
    </>
  )
}
