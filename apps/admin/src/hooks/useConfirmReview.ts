import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { pageDraftKey } from '@/hooks/usePageDraft'

/** [확인했어요] (T-396) — 칸 하나, field 가 없으면 블록 전체. 초안만 바뀐다 */
export function useConfirmReview(pageId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ sectionId, field }: { sectionId: string; field: string | null }) => {
      await api.post(`/v1/sections/${sectionId}/review/confirm`, field ? { field_key: field } : {})
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: pageDraftKey(pageId) }),
  })
}
