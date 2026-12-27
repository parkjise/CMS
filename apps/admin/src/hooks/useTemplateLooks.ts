import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import type { TemplateLooks } from '@/lib/looks'

export const TEMPLATE_LOOKS_KEY = ['template-looks'] as const

/** 지금 템플릿의 블록 · 헤더 · 푸터 모양 목록 (T-388) — GET /sections/looks */
export function useTemplateLooks() {
  return useQuery({
    queryKey: TEMPLATE_LOOKS_KEY,
    queryFn: async (): Promise<TemplateLooks> => {
      const { data } = await api.get('/v1/sections/looks')
      return data.data
    },
    staleTime: 5 * 60 * 1000,
  })
}
