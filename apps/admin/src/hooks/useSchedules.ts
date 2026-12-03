import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import type { ReviewTarget } from '@/hooks/useReviews'

/** 예약 발행 (T-288, CM-07 ③) — 서버 `/schedules` */

export type ScheduleStatus = 'scheduled' | 'done' | 'failed' | 'cancelled'

export interface ScheduleRow {
  id: string
  target_kind: ReviewTarget
  target_key: string
  target_label: string
  run_at: string
  /** 고른 시간대로 본 시각 — YYYY-MM-DD HH:MM */
  run_at_local: string
  timezone: string
  timezone_label: string
  status: ScheduleStatus
  status_label: string
  result: string | null
  created_by: string | null
  executed_at: string | null
  created_at: string
}

export interface ScheduleList {
  items: ScheduleRow[]
  counts: Record<string, number>
  timezones: Record<string, string>
}

export const DEFAULT_TIMEZONES: Record<string, string> = {
  'Asia/Seoul': '한국 (KST)',
  UTC: '협정 세계시 (UTC)',
}

const KEY = ['schedules'] as const

export function useSchedules(state?: ScheduleStatus, target?: { kind: ReviewTarget; key: string }) {
  return useQuery({
    queryKey: [...KEY, state ?? 'all', target?.kind, target?.key],
    queryFn: async (): Promise<ScheduleList> => {
      const { data } = await api.get('/v1/schedules', {
        params: {
          ...(state ? { state } : {}),
          ...(target ? { target_kind: target.kind, target_key: target.key } : {}),
        },
      })
      return data.data
    },
  })
}

function useInvalidate() {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: KEY })
}

export function useCreateSchedule() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (input: {
      target_kind: ReviewTarget
      target_key: string
      run_at: string
      timezone: string
    }): Promise<ScheduleRow> => {
      const { data } = await api.post('/v1/schedules', input)
      return data.data
    },
    onSuccess: invalidate,
  })
}

export function useCancelSchedule() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (id: string): Promise<ScheduleRow> => {
      const { data } = await api.post(`/v1/schedules/${id}/cancel`)
      return data.data
    },
    onSuccess: invalidate,
  })
}
