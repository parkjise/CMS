import { useMutation, useQuery } from '@tanstack/react-query'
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
