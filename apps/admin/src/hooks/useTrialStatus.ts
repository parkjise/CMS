import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'

export interface TrialStatus {
  is_trial: boolean
  status: string
  days_left: number
  trial_ends_at: string | null
}

export function useTrialStatus() {
  return useQuery<TrialStatus | null>({
    queryKey: ['billing', 'trial-status'],
    queryFn: async () => {
      try {
        const { data } = await api.get('/v1/billing/trial-status')
        // 구독이 없으면 data 가 null — 체험 아님 (T-319b)
        return (data.data as TrialStatus | null) ?? null
      } catch {
        return null
      }
    },
    staleTime: 1000 * 60 * 5,
  })
}
