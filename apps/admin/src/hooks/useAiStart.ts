import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import type { IndustryType } from '@/hooks/useTemplates'

/** AI 로 처음 만들기 (스튜디오 기획 14.1 ②, T-394) — 백엔드 schemas/ai_start.py 대응 */

export interface StartBrief {
  industry: IndustryType
  description: string
  has_logo: boolean
  has_photos: boolean
  color: string | null
}

export interface StartQuestion {
  id: string
  text: string
  kind: 'choice' | 'text'
  choices: string[]
  placeholder: string | null
}

export interface StartUsage {
  used: number
  limit: number
  remaining: number
  industry: IndustryType | null
}

export interface StartAnswer {
  id: string
  question: string
  answer: string
}

export interface PlanBlock {
  /** 템플릿 예시 블록 자리 "{페이지}:{순서}" */
  ref: string
  section_type: string
  label: string
  look: string | null
  review: boolean
}

export interface PlanPage {
  key: string
  title: string
  blocks: PlanBlock[]
}

export interface TemplatePlan {
  template_id: string
  code: string
  name: string
  reason: string
  pages: PlanPage[]
}

export interface PlanResponse {
  plans: TemplatePlan[]
  catalogs: Record<string, PlanPage[]>
  usage: StartUsage
  source: 'ai' | 'rule'
}

export interface QuestionsResponse {
  questions: StartQuestion[]
  usage: StartUsage
  source: 'ai' | 'rule'
}

export const START_USAGE_KEY = ['ai-start', 'usage'] as const

export function useStartUsage(enabled = true) {
  return useQuery({
    queryKey: START_USAGE_KEY,
    queryFn: async (): Promise<StartUsage> => {
      const { data } = await api.get('/v1/ai/start/usage')
      return data.data
    },
    enabled,
    staleTime: 60 * 1000,
  })
}

/** 짧은 질문 — 저장하지 않고 횟수도 쓰지 않는다 */
export function useStartQuestions() {
  return useMutation({
    mutationFn: async (brief: StartBrief): Promise<QuestionsResponse> => {
      const { data } = await api.post('/v1/ai/start/questions', brief)
      return data.data
    },
  })
}

/** 구성안 — 추천 템플릿 3개와 페이지 · 블록 (횟수는 초안 만들기 T-395 에서) */
export function useStartPlan() {
  return useMutation({
    mutationFn: async (body: {
      brief: StartBrief
      answers: StartAnswer[]
    }): Promise<PlanResponse> => {
      const { data } = await api.post('/v1/ai/start/plan', body)
      return data.data
    },
  })
}

// ─── 초안 만들기 (T-395) ───────────────────────────────────────────

export interface BuildPage {
  key: string
  refs: string[]
  /** 구성안에서 확인 필요로 보인 블록 자리 — 만든 블록에도 표시 (T-397) */
  review?: string[]
}

export interface BuildRequest {
  request_id: string
  brief: StartBrief
  answers: StartAnswer[]
  template_id: string
  pages: BuildPage[]
  confirm_switch: boolean
  photos: string[]
}

export type BuildStatus = 'pending' | 'done' | 'failed'

export interface BuildPageState {
  key: string
  title: string
  status: BuildStatus
  message: string | null
}

export interface BuildJob {
  request_id: string
  template_code: string
  template_name: string
  switched: boolean
  pages: BuildPageState[]
  usage: StartUsage
}

/** [초안 만들기] — 처음 만들기 횟수 1번. 같은 request_id 로 다시 보내면 같은 작업 */
export function useStartBuild() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (body: BuildRequest): Promise<BuildJob> => {
      const { data } = await api.post('/v1/ai/start/build', body)
      return data.data
    },
    onSuccess: (job) => queryClient.setQueryData(START_USAGE_KEY, job.usage),
  })
}

export const CURRENT_BUILD_KEY = ['ai-start', 'build', 'current'] as const

/** 마지막 [초안 만들기] 작업 — 만드는 중 새로 고침해도 이어서 (T-397). 없으면 null */
export function useCurrentBuild(enabled = true) {
  return useQuery({
    queryKey: CURRENT_BUILD_KEY,
    queryFn: async (): Promise<BuildJob | null> => {
      const { data } = await api.get('/v1/ai/start/build/current')
      return data.data ?? null
    },
    enabled,
    staleTime: 0,
    gcTime: 0,
    retry: false,
  })
}

/** 페이지 하나 만들기 — 실패한 페이지만 다시 불러도 된다 (횟수 그대로) */
export const buildStartPage = async (requestId: string, pageKey: string): Promise<BuildJob> => {
  const { data } = await api.post(
    `/v1/ai/start/build/${requestId}/pages/${encodeURIComponent(pageKey)}`,
  )
  return data.data
}
