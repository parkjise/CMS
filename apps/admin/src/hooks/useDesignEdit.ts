import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { PAGES_KEY } from '@/hooks/usePages'
import { type PageDraft, pageDraftKey } from '@/hooks/usePageDraft'
import type { SectionSetting } from '@/hooks/useSections'
import type { StructureItem } from '@/lib/designTree'
import { writeField } from '@/lib/fieldPath'

/** 캔버스에서 고친 칸 하나 — 목록 안 칸(slides.0.title)도 된다 */
export interface CanvasChange {
  field: string
  value: string
  format?: 'plain' | 'rich'
}

export class CanvasSaveError extends Error {}

/**
 * 고친 칸들을 저장할 묶음 — 같은 목록의 여러 자리(버튼 글자 + 주소)도 차례로 한 목록에 쌓는다.
 * 어긋난 경로가 있으면 null.
 */
export function buildChanges(
  settings: SectionSetting[],
  changes: CanvasChange[],
): { field: string; value: string; format: 'plain' | 'rich' }[] | null {
  let working = settings
  const out = new Map<string, { field: string; value: string; format: 'plain' | 'rich' }>()
  for (const change of changes) {
    const written = writeField(working, change.field, change.value)
    if (!written) return null
    const format = written.field === change.field ? (change.format ?? 'plain') : 'plain'
    out.set(written.field, { ...written, format })
    working = working.some((s) => s.field_key === written.field)
      ? working.map((s) => (s.field_key === written.field ? { ...s, field_value: written.value } : s))
      : [...working, { id: '', field_key: written.field, field_value: written.value, value_type: 'STRING' }]
  }
  return [...out.values()]
}

/**
 * 캔버스에서 고친 값 저장 (T-270, PM-03) — 홈페이지 인라인 편집과 같은 API(/edit/batch-save):
 * 칸마다 길이 · 목록 · 서식 검사, 공통 블록 동기화, 사이트 캐시 비우기.
 */
export function useCanvasSave(pageId: string | undefined) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ sectionId, changes }: { sectionId: string; changes: CanvasChange[] }) => {
      const draft = queryClient.getQueryData<PageDraft>(pageDraftKey(pageId))
      const section = draft?.sections.find((s) => s.id === sectionId)
      const batch = section ? buildChanges(section.settings, changes) : null
      if (!batch) throw new CanvasSaveError('고친 칸을 찾지 못했어요. 화면을 새로 불러올게요.')
      const { data } = await api.post('/v1/edit/batch-save', {
        changes: batch.map((c) => ({
          section_id: sectionId,
          field: c.field,
          value: c.value,
          ...(c.format === 'rich' ? { format: 'rich' } : {}),
        })),
      })
      if (data.data.failed_count > 0) {
        throw new CanvasSaveError('저장하지 못한 칸이 있어요. 글자 수 · 형식을 확인해 주세요.')
      }
      return data.data
    },
    onSuccess: (_, { sectionId }) => {
      queryClient.invalidateQueries({ queryKey: pageDraftKey(pageId) })
      queryClient.invalidateQueries({ queryKey: ['section', sectionId] })
      queryClient.invalidateQueries({ queryKey: ['sections'] })
    },
  })
}

/** 섹션 복제 (T-270) — 원본 바로 아래 */
export function useDuplicateSection(pageId: string | undefined) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (sectionId: string) => {
      const { data } = await api.post(`/v1/sections/${sectionId}/duplicate`)
      return data.data as { id: string; label: string }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: pageDraftKey(pageId) })
      queryClient.invalidateQueries({ queryKey: ['sections'] })
      queryClient.invalidateQueries({ queryKey: PAGES_KEY })
    },
  })
}

/**
 * 트리 순서 · 계층 저장 (T-270) — 바로 트리에 보이게 먼저 바꾸고, 실패하면 되돌린다.
 * 서버 응답(새 초안)으로 맞춘다.
 */
export function useSaveStructure(pageId: string | undefined) {
  const queryClient = useQueryClient()
  const key = pageDraftKey(pageId)
  return useMutation({
    mutationFn: async (items: StructureItem[]): Promise<PageDraft> => {
      const { data } = await api.put(`/v1/pages/${pageId}/structure`, { items })
      return data.data
    },
    onMutate: async (items) => {
      await queryClient.cancelQueries({ queryKey: key })
      const previous = queryClient.getQueryData<PageDraft>(key)
      if (previous) {
        const byId = new Map(previous.sections.map((s) => [s.id, s]))
        queryClient.setQueryData<PageDraft>(key, {
          ...previous,
          sections: items.flatMap((item, order) => {
            const s = byId.get(item.id)
            return s ? [{ ...s, parent_section_id: item.parent_section_id, display_order: order }] : []
          }),
        })
      }
      return { previous }
    },
    onError: (_e, _items, context) => {
      if (context?.previous) queryClient.setQueryData(key, context.previous)
    },
    onSuccess: (draft) => {
      queryClient.setQueryData(key, draft)
      queryClient.invalidateQueries({ queryKey: ['sections'] })
    },
  })
}
