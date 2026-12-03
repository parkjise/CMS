import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'

/** AI 콘텐츠 센터 (T-289, CM-06) — 서버 `/ai/center` */

export type CenterTask =
  | 'draft'
  | 'summary'
  | 'polish'
  | 'translate'
  | 'faq'
  | 'seo'
  | 'alt'
  | 'quality'
export type CenterTone = 'trust' | 'friendly' | 'expert' | 'casual'

export interface BrandVoice {
  tone: CenterTone
  description: string
  prefer: string[]
  avoid: string[]
}

export interface CenterOptions {
  tasks: Record<CenterTask, string>
  tones: Record<CenterTone, string>
  locales: Record<string, string>
  lengths: Record<string, string>
  checklist: Record<string, string>
  voice: BrandVoice
}

export interface CenterInput {
  tone?: CenterTone
  topic?: string
  keywords?: string[]
  length?: 'short' | 'medium' | 'long'
  text?: string
  title?: string
  content_item_id?: string
  locale?: string
  image_description?: string
  image_context?: string
}

export interface DraftBlockOut {
  type: 'p' | 'ul'
  text?: string
  items?: string[]
}

/** 작업마다 결과 모양이 다르다 — 화면은 칸이 있는지만 본다 */
export interface CenterOutput {
  title?: string
  summary?: string
  body?: DraftBlockOut[]
  points?: string[]
  text?: string
  notes?: string[]
  faqs?: { question: string; answer: string }[]
  meta_title?: string
  meta_description?: string
  keywords?: string[]
  alt?: string
  caption?: string
  score?: number | null
  issues?: { kind: string; label: string; message: string }[]
}

export interface Generation {
  id: string
  task: CenterTask
  task_label: string
  tone: string
  status: 'ok' | 'failed' | 'blocked'
  input: Record<string, unknown>
  output: CenterOutput | null
  masked: string[]
  error: string | null
  tokens: number
  cost_usd: number
  created_by: string | null
  used_at: string | null
  created_at: string
  model: string | null
  prompt_version: string | null
}

export interface GenerationResult extends Generation {
  usage: { used: number; limit: number | null; remaining: number | null }
}

export interface CenterHistory {
  items: Generation[]
  month: {
    count: number
    tokens: number
    cost_usd: number
    by_task: { task: string; task_label: string; count: number; tokens: number; cost_usd: number }[]
    quota_used: number
    quota_limit: number | null
  }
  scope: 'all' | 'mine'
}

const KEY = ['ai-center'] as const

export function useCenterOptions() {
  return useQuery({
    queryKey: [...KEY, 'options'],
    queryFn: async (): Promise<CenterOptions> => {
      const { data } = await api.get('/v1/ai/center/options')
      return data.data
    },
    staleTime: 60 * 1000,
  })
}

export function useCenterHistory(task?: CenterTask) {
  return useQuery({
    queryKey: [...KEY, 'history', task ?? 'all'],
    queryFn: async (): Promise<CenterHistory> => {
      const { data } = await api.get('/v1/ai/center/history', { params: task ? { task } : {} })
      return data.data
    },
  })
}

export function useGenerate() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({
      task,
      input,
    }: {
      task: CenterTask
      input: CenterInput
    }): Promise<GenerationResult> => {
      const { data } = await api.post(`/v1/ai/center/${task}`, input)
      return data.data
    },
    // 실패 · 막음도 이력에 남는다
    onSettled: () => queryClient.invalidateQueries({ queryKey: [...KEY, 'history'] }),
  })
}

export function useSaveBrandVoice() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (voice: BrandVoice): Promise<BrandVoice> => {
      const { data } = await api.put('/v1/ai/center/brand-voice', voice)
      return data.data
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [...KEY, 'options'] }),
  })
}

export function useImportDraft() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      id: string
      type_id: string
      checked: string[]
    }): Promise<{ id: string; title: string }> => {
      const { data } = await api.post(`/v1/ai/center/generations/${input.id}/import`, {
        type_id: input.type_id,
        checked: input.checked,
      })
      return data.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [...KEY, 'history'] })
      queryClient.invalidateQueries({ queryKey: ['content-items'] })
    },
  })
}

/** 결과 → 복사할 글자 */
export function outputText(task: CenterTask, out: CenterOutput | null): string {
  if (!out) return ''
  switch (task) {
    case 'draft':
      return [
        out.title,
        out.summary,
        ...(out.body ?? []).map((b) =>
          b.type === 'ul' ? (b.items ?? []).map((i) => `- ${i}`).join('\n') : b.text
        ),
      ]
        .filter(Boolean)
        .join('\n\n')
    case 'summary':
      return [out.summary, ...(out.points ?? []).map((p) => `- ${p}`)].filter(Boolean).join('\n')
    case 'polish':
      return out.text ?? ''
    case 'translate':
      return [out.title, out.text].filter(Boolean).join('\n\n')
    case 'faq':
      return (out.faqs ?? []).map((f) => `Q. ${f.question}\nA. ${f.answer}`).join('\n\n')
    case 'seo':
      return [out.meta_title, out.meta_description, (out.keywords ?? []).join(', ')]
        .filter(Boolean)
        .join('\n')
    case 'alt':
      return out.alt ?? ''
    default:
      return [out.summary, ...(out.issues ?? []).map((i) => `- [${i.label}] ${i.message}`)]
        .filter(Boolean)
        .join('\n')
  }
}
