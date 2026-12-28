import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { isAxiosError } from 'axios'
import { api } from '@/lib/api'
import type { SampleBlock, SwitchDesignReset, TemplateSwitchDetail } from '@/hooks/useTemplates'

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
    /** 더는 고를 수 없게 돼 뺀 선택 — 블록 id · 페이지 (T-362) */
    dropped?: string[]
  }
  /** 직접 고른 배치 (T-362) */
  manual_choices: TransitionChoices
  /** 적용한 시각 (T-363) */
  applied_at?: string | null
  /** AI 배치 추천 안내 (T-364) — 켜져 있는지 · 분석할 블록 수 · 남은 횟수 */
  ai?: TransitionAiInfo | null
  /** 적용 응답에만 — 아직 예시 내용이 남은 블록 (T-372) */
  sample_blocks?: SampleBlock[]
  /** 적용 응답에만 — 정한 디자인이 바뀐 블록 (T-374) */
  design_reset?: SwitchDesignReset[]
}

/** AI 사용량 — 문구 추천 · AI 보조와 함께 세는 이번 달 한도 */
export interface AiUsage {
  used: number
  limit: number | null
  remaining: number | null
}

export interface TransitionAiInfo {
  available: boolean
  eligible: number
  usage: AiUsage
}

/** AI 배치 추천 결과 — 실패 · 한도 초과여도 기본 배치로 적용할 수 있다 */
export type TransitionAiOutcome = 'recommended' | 'cached' | 'none' | 'limit' | 'failed'

export interface TransitionRecommendResult {
  outcome: TransitionAiOutcome
  message: string
  analyzed: number
  picked: number
  usage: AiUsage
  plan: TransitionPlan
}

/** 직접 고른 배치 — 블록별 디자인 · 페이지별 내 블록 순서 · 추가할 예시 페이지 */
export interface TransitionChoices {
  layouts?: Record<string, string>
  orders?: Record<string, string[]>
  add_pages?: string[]
  /** AI 추천 (T-364) — 직접 고른 layouts 가 먼저 */
  ai?: Record<string, { layout: string; reason: string }>
  /** 내가 정한 블록 디자인도 옮기기 (T-373) — 미리보기 · 적용이 함께 따른다 */
  keep_style?: boolean
}

/** 고르기 요청 — 보낸 것만 바뀐다. 디자인 null 은 기본 배치로 복원 */
export interface TransitionPlanUpdate {
  version: number
  layouts?: Record<string, string | null>
  orders?: Record<string, string[]>
  add_pages?: string[]
  keep_style?: boolean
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

/** 블록별 디자인 · 위치 · 새 메뉴 고르기 (T-362) — 버전이 낡으면 409, 최신을 다시 읽는다 */
export function useUpdateTransitionPlan(planId: string | undefined) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (body: TransitionPlanUpdate): Promise<TransitionPlan> => {
      const { data } = await api.patch(`/v1/transition-plans/${planId}`, body)
      return data.data
    },
    onSuccess: (plan) => queryClient.setQueryData(planKey(plan.id), plan),
    onError: (error) => {
      if (isAxiosError(error) && error.response?.status === 409) {
        void queryClient.invalidateQueries({ queryKey: planKey(planId) })
      }
    },
    meta: { useGlobalError: false },
  })
}

/** 검토한 전환안 적용 (T-363) — 버전이 낡았거나 발행 안 한 수정이 있으면 409 */
export function useApplyTransitionPlan(planId: string | undefined) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (body: {
      version: number
      idempotency_key: string
    }): Promise<TransitionPlan> => {
      const { data } = await api.post(`/v1/transition-plans/${planId}/apply`, body)
      return data.data
    },
    onSuccess: (plan) => {
      queryClient.setQueryData(planKey(plan.id), plan)
      // 템플릿 목록 · 지금 템플릿 · 섹션 · 페이지가 바뀌었다
      void queryClient.invalidateQueries({ queryKey: ['templates'] })
      void queryClient.invalidateQueries({ queryKey: ['sections'] })
      void queryClient.invalidateQueries({ queryKey: ['pages'] })
    },
    onError: (error) => {
      if (isAxiosError(error) && error.response?.status === 409) {
        void queryClient.invalidateQueries({ queryKey: planKey(planId) })
      }
    },
    meta: { useGlobalError: false },
  })
}

/** AI 배치 추천 받기 (T-364) — 보고 있는 버전으로, 그 사이 바뀌었으면 409 */
export function useRecommendTransitionLayouts(planId: string | undefined) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (version: number): Promise<TransitionRecommendResult> => {
      const { data } = await api.post(`/v1/transition-plans/${planId}/recommendations`, {
        version,
      })
      return data.data
    },
    onSuccess: (result) => queryClient.setQueryData(planKey(result.plan.id), result.plan),
    onError: (error) => {
      if (isAxiosError(error) && error.response?.status === 409) {
        void queryClient.invalidateQueries({ queryKey: planKey(planId) })
      }
    },
    meta: { useGlobalError: false },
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
