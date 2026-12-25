import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import type { BoundItem } from '@/lib/boundItem'

export const boundItemKey = (sectionId: string, index: number) =>
  ['sections', sectionId, 'bound-item', index] as const

/** 연결된 블록의 index 번째 항목이 어느 콘텐츠 · 글인지 (T-378d) */
export function useBoundItem(sectionId: string, index: number | null) {
  return useQuery({
    queryKey: boundItemKey(sectionId, index ?? -1),
    queryFn: async (): Promise<BoundItem> => {
      const { data } = await api.get(`/v1/sections/${sectionId}/data-source/items/${index}`)
      return data.data
    },
    enabled: index !== null,
    retry: false,
  })
}
