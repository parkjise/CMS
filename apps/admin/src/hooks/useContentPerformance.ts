import { useMutation, useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'

/** 콘텐츠 성과 (T-291, CM-09 ②) — 서버 `/analytics/content-metrics` */

export interface PerfTotals {
  views: number
  visitors: number
  clicks: number
  conversions: number
  /** 클릭률(%) — 조회가 없으면 null */
  ctr: number | null
  /** 전환율(%) — 방문자 대비 */
  conversion_rate: number | null
}

export interface PerfTarget {
  kind: 'page' | 'content_item'
  key: string
  title: string
  views: number
  visitors: number
  clicks: number
  conversions: number
  ctr: number | null
}

export interface SearchSample {
  sample: boolean
  note: string
  impressions: number
  clicks: number
  ctr: number
  position: number
  queries: { query: string; impressions: number; clicks: number; ctr: number }[]
}

export interface PerfOverview {
  range: { start: string; end: string; prev_start: string; prev_end: string; days: number }
  totals: PerfTotals
  previous: PerfTotals
  /** 앞 기간 대비 증감률(%) — 앞 기간이 0이면 null */
  change: Record<'views' | 'visitors' | 'clicks' | 'conversions', number | null>
  daily: { date: string; views: number; visitors: number; clicks: number; conversions: number }[]
  top_contents: PerfTarget[]
  top_pages: PerfTarget[]
  referrers: Record<string, number>
  search: SearchSample
  has_data: boolean
  max_days: number
}

export interface PerfSuggestion {
  target: string
  reason: string
  action: string
}

export function useContentPerformance(days: number) {
  return useQuery({
    queryKey: ['content-performance', days],
    queryFn: async (): Promise<PerfOverview> => {
      const { data } = await api.get('/v1/analytics/content-metrics/overview', { params: { days } })
      return data.data
    },
  })
}

export function usePerformanceSuggestions() {
  return useMutation({
    mutationFn: async (days: number): Promise<PerfSuggestion[]> => {
      const { data } = await api.post('/v1/analytics/content-metrics/suggestions', null, {
        params: { days },
      })
      return data.data.suggestions
    },
  })
}
