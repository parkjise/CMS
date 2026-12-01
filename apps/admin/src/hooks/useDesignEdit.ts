import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { PAGES_KEY } from '@/hooks/usePages'
import { type DraftSection, pageDraftKey } from '@/hooks/usePageDraft'
import type { SectionSetting } from '@/hooks/useSections'
import { type DesignOp, fieldValueOf } from '@/lib/designOps'
import { writeField } from '@/lib/fieldPath'

/** 캔버스에서 고친 칸 하나 — 목록 안 칸(slides.0.title)도 된다 */
export interface CanvasChange {
  field: string
  value: string
  format?: 'plain' | 'rich'
}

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
 * 칸 변경 기록 (T-271) — 캔버스 글자 · 사진 · 링크 창에서 고친 값을 이전 · 이후 값으로.
 * 목록 안 칸은 목록 전체가 한 칸. 경로가 어긋나면 null.
 */
export function fieldsOp(section: DraftSection, changes: CanvasChange[], label: string): DesignOp | null {
  const batch = buildChanges(section.settings, changes)
  if (!batch) return null
  return {
    kind: 'fields',
    sectionId: section.id,
    label,
    before: Object.fromEntries(batch.map((c) => [c.field, fieldValueOf(section.settings, c.field)])),
    after: Object.fromEntries(batch.map((c) => [c.field, { value: c.value, format: c.format }])),
  }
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
