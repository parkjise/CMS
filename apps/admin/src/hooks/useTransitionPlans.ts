import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import type { TemplateSwitchDetail } from '@/hooks/useTemplates'

/** 전환안 상태 (T-360) — EXPIRED 는 만료된 검토 중 전환안 */
export type TransitionPlanStatus = 'DRAFT' | 'STALE' | 'APPLIED' | 'EXPIRED'

/** 템플릿 전환안 — 바꾸면 생기는 일을 저장한 것 (T-360) */
export interface TransitionPlan {
  id: string
  template_id: string
  from_template_id: string | null
  status: TransitionPlanStatus
  version: number
  expires_at: string
  detail: TemplateSwitchDetail
  validation: { blocking?: number }
  /** 마지막으로 다시 계산할 때 바뀐 것 — 다른 관리자가 고친 블록 · 페이지 · 메뉴 */
  changed: {
    sections: string[]
    pages: string[]
    menu: boolean
    template: boolean
    design: boolean
  }
}

/** 내 홈페이지로 미리보기 주소 (T-361) — 10분 */
export interface TransitionPreview {
  token: string
  preview_url: string
  expires_in: number
  version: number
}

const planKey = (id: string | undefined) => ['transition-plans', id] as const

/** 전환안 만들기 — 지금 규칙으로 계산해 저장 (T-360) */
export function useCreateTransitionPlan() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (templateId: string): Promise<TransitionPlan> => {
      const { data } = await api.post(`/v1/templates/${templateId}/transition-plans`)
      return data.data
    },
    onSuccess: (plan) => queryClient.setQueryData(planKey(plan.id), plan),
  })
}

/** 전환안 — 그 사이 바뀐 게 있으면 서버가 다시 계산한다 */
export function useTransitionPlan(planId: string | undefined) {
  return useQuery({
    queryKey: planKey(planId),
    queryFn: async (): Promise<TransitionPlan> => {
      const { data } = await api.get(`/v1/transition-plans/${planId}`)
      return data.data
    },
    enabled: Boolean(planId),
    staleTime: 0,
    retry: false,
    meta: { suppressGlobalError: true },
  })
}

/** 미리보기 주소 받기 — 받기 전에 서버가 전환안을 다시 확인한다 */
export function useTransitionPreview() {
  return useMutation({
    mutationFn: async (planId: string): Promise<TransitionPreview> => {
      const { data } = await api.post(`/v1/transition-plans/${planId}/preview`)
      return data.data
    },
    meta: { useGlobalError: false },
  })
}
