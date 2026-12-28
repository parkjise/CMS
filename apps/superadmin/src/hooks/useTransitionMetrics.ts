import { useQuery } from '@tanstack/react-query'
import { superApi } from '@/lib/superApi'

/** 템플릿 전환 출시 지표 (T-365b) — 변경 기록으로 계산, 비율은 0~1 · 기록이 없으면 null */
export interface RollbackReasonCount {
  reason: string
  label: string
  count: number
}

export interface TransitionMetrics {
  days: number
  plans_created: number
  applied: number
  completion_rate: number | null
  blocks: number
  manual_blocks: number
  manual_ratio: number | null
  ai_recommended: number
  ai_kept: number
  ai_keep_rate: number | null
  ai_tokens: number
  ai_cost_usd: number
  ai_cost_per_transition_usd: number | null
  rollbacks: number
  rollback_reasons: RollbackReasonCount[]
  rollback_notes: string[]
}

export function useTransitionMetrics(days: number) {
  return useQuery<TransitionMetrics>({
    queryKey: ['super', 'transition-metrics', days],
    queryFn: async () => {
      const { data } = await superApi.get('/v1/monitoring/transition-metrics', {
        params: { days },
      })
      return data.data as TransitionMetrics
    },
  })
}
