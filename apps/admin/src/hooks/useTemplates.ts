import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'

export type IndustryType = 'HOSPITAL' | 'PENSION' | 'RESTAURANT' | 'STARTUP' | 'GENERAL'

export interface TemplateItem {
  id: string
  template_type: IndustryType
  name: string
  description: string | null
  thumbnail_url: string | null
  css_variables: Record<string, string>
  section_layouts: string[]
  is_active: boolean
  min_plan: string
  locked: boolean
  /** 코드형 템플릿 (기획서 11.7) */
  code?: string | null
  renderer?: 'theme' | 'code'
  styling?: 'tailwind' | 'scss'
  /** 샘플로 교체(replace_with_sample) 가능 여부 (기획서 11.8) */
  has_sample_content?: boolean
}

/** 템플릿 적용 시 콘텐츠 처리 — keep: 유지(기본) / replace_with_sample: 샘플로 교체 */
export type ContentMode = 'keep' | 'replace_with_sample'

export interface TemplateList {
  templates: TemplateItem[]
  current_template_id: string | null
  /** 지금 템플릿에 저장한 색 · 글꼴 — 꾸미기 창을 다시 열 때 이 값으로 (T-351) */
  current_css_overrides?: Record<string, string>
}

export interface TemplateOverride {
  id: string
  tenant_id: string
  template_id: string
  css_overrides: Record<string, string>
  applied_at: string
  /** 적용하며 새로 추가 · 채운 섹션 수 (T-055-A) */
  added_section_count?: number
  /** 이전 템플릿에서 고친 글 · 이미지를 옮긴 블록 수 (T-327) */
  carried_count?: number
  /** 아직 예시 내용이 남은 블록 — 고칠 곳 안내 (T-372) */
  sample_blocks?: SampleBlock[]
  /** 정한 디자인이 새 템플릿 디자인으로 바뀐 블록 (T-374) */
  design_reset?: SwitchDesignReset[]
}

/** 정한 디자인이 새 템플릿 디자인으로 바뀌는 블록 하나 (T-374) */
export interface SwitchDesignReset {
  section_id: string
  page_key: string
  page_title: string
  label: string
  /** 정한 칸 수 · 그중 바뀌는 칸 수 */
  total: number
  lost: number
  /** not_kept: 유지를 안 고름 · no_pair: 이어 받을 블록 없음 · dropped: 못 옮기는 칸 */
  reason: 'not_kept' | 'no_pair' | 'dropped'
  message: string
}

/** 예시 내용이 남은 블록 하나 (T-372) */
export interface SampleBlock {
  section_id: string
  page_key: string
  page_title: string
  label: string
  sample_count: number
}

/** 업종 한국어 라벨 (필터 탭/카드 태그용) */
export const INDUSTRY_LABELS: Record<IndustryType, string> = {
  HOSPITAL: '병원·의원',
  PENSION: '펜션·숙박',
  RESTAURANT: '음식점·카페',
  STARTUP: '스타트업·IT',
  GENERAL: '범용',
}

/**
 * 고객이 고를 수 있는 템플릿 — 판매는 코드형만 (T-312, 2026-12-10 결정).
 * 지금 쓰고 있는 테마형은 남겨 자기 템플릿을 보고 되돌아갈 수 있게 한다.
 */
export function sellableTemplates(
  templates: TemplateItem[],
  currentId: string | null,
): TemplateItem[] {
  return templates.filter((t) => t.renderer === 'code' || t.id === currentId)
}

const templatesKey = (industry?: string) =>
  ['templates', industry ?? 'all'] as const

export function useTemplates(industry?: IndustryType) {
  return useQuery({
    queryKey: templatesKey(industry),
    queryFn: async (): Promise<TemplateList> => {
      const { data } = await api.get('/v1/templates', {
        params: industry ? { industry } : undefined,
      })
      return data.data
    },
    staleTime: 60 * 1000,
  })
}

function useInvalidateTemplates() {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: ['templates'] })
}

export function useApplyTemplate() {
  const invalidate = useInvalidateTemplates()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({
      templateId,
      contentMode = 'keep',
      keepStyle = false,
    }: {
      templateId: string
      contentMode?: ContentMode
      /** 내가 정한 블록 디자인도 옮기기 (T-373) */
      keepStyle?: boolean
    }): Promise<TemplateOverride> => {
      const { data } = await api.post('/v1/templates/apply', {
        template_id: templateId,
        content_mode: contentMode,
        keep_style: contentMode === 'keep' && keepStyle,
      })
      return data.data
    },
    onSuccess: () => {
      invalidate()
      // 빠진 섹션을 샘플로 채우거나(유지 — 코드형 · 테마형 모두, T-055-A) 교체하므로 섹션 목록도 갱신
      queryClient.invalidateQueries({ queryKey: ['sections'] })
      // 템플릿 기본 페이지가 바뀐다 (T-237)
      queryClient.invalidateQueries({ queryKey: ['pages'] })
    },
  })
}

/** 템플릿을 바꾸면 생기는 일 — 적용 확인 창 숫자 (T-307 · T-308, 기획서 11.12) */
export interface TemplateSwitchImpact {
  /** 지금 템플릿에서 쓰던 블록 중 보관되는 수 (연결 섹션 제외) */
  archived_count: number
  /** 그 템플릿을 쓰던 때 보관한 블록 — 되살아나는 수 */
  restored_count: number
  /** 그 템플릿 처음 구성(샘플)으로 시작하는 페이지 수 */
  fresh_page_count: number
  /** 내 콘텐츠 유지일 때 지금 템플릿에서 고친 글 · 이미지가 옮겨지는 블록 수 (T-327) */
  carried_count?: number
  /** 내 콘텐츠 유지일 때 지금 템플릿에서 고친 메뉴가 옮겨지는지 (T-329) */
  menu_carried?: boolean
}

export function useSwitchImpact(templateId: string | null) {
  return useQuery({
    queryKey: ['templates', 'switch-impact', templateId],
    queryFn: async (): Promise<TemplateSwitchImpact> => {
      const { data } = await api.get(`/v1/templates/${templateId}/switch-impact`)
      return data.data
    },
    enabled: Boolean(templateId),
    staleTime: 0,
    meta: { suppressGlobalError: true },
    retry: false,
  })
}

/** 전환 영향 상세 결과 (T-354) — excluded 는 페이지만: 예시 그대로라 빠지는 제외 후보 (T-359) */
export type SwitchResult =
  | 'kept'
  | 'new_block'
  | 'sample'
  | 'common_planned'
  | 'review'
  | 'excluded'

export interface SwitchSectionDetail {
  id: string
  label: string
  section_type: string
  edited_count: number
  bound: boolean
  result: SwitchResult
  reason: string
  /** 고를 수 있는 다른 디자인 (T-362) — 공통 블록으로 바뀌는 목록만 */
  design?: SwitchDesign | null
}

/** 항목을 하나도 잃지 않는 공통 디자인 후보 (T-362) */
export interface SwitchDesign {
  candidates: string[]
  /** 규칙이 고른 기본값 */
  default: string
  /** 지금 쓰는 디자인 */
  layout: string
  /** 직접 골라 잠근 블록 — AI 다시 추천에서 빠진다 */
  locked: boolean
  /** AI 가 추천해 쓰고 있는 디자인 (T-364) — 직접 고르면 사라진다 */
  ai?: SwitchDesignAi | null
}

/** AI 배치 추천 — 서버가 후보 · 사유를 검사한 것 (T-364) */
export interface SwitchDesignAi {
  layout: string
  reason: string
  /** 사유를 풀어 쓴 문구 */
  message: string
}

export interface SwitchPageDetail {
  page_key: string
  title: string
  result: SwitchResult
  reason: string
  sections: SwitchSectionDetail[]
}

export interface SwitchMenuDetail {
  label: string
  type: string
  target: string | null
  depth: number
  visible: boolean
  /** changed: 같은 메뉴인데 이름 · 위치 · 보이기가 바뀜 (T-374) */
  result: 'kept' | 'dropped' | 'new' | 'changed'
  reason: string
}

export interface SwitchPageFlag {
  page_key: string
  title: string
  kind: 'hidden' | 'members' | 'password' | 'noindex' | 'redirect' | 'draft'
  note: string
  kept: boolean
}

/** 템플릿을 바꾸면 생기는 일 상세 — 저장 없이 계산, '내 콘텐츠 유지' 기준 (T-354) */
export interface TemplateSwitchDetail {
  summary: {
    kept: number
    new_block: number
    sample: number
    common_planned: number
    review: number
    pages_kept: number
    pages_common: number
    /** 예시 그대로라 빠지는 페이지 (T-359) — 예전 응답에는 없다 */
    pages_excluded?: number
    pages_new: number
    menu_kept: number
    menu_dropped: number
    menu_new: number
    blocking: number
    /** 이름 · 위치 · 보이기가 바뀌는 메뉴 (T-374) — 예전 응답에는 없다 */
    menu_changed?: number
    /** 정한 디자인이 바뀌는 블록 (T-374) */
    design_reset?: number
    /** 적용 뒤 예시가 남는 블록 (T-374) */
    samples_left?: number
  }
  menu_saved: boolean
  menu_carried: boolean
  pages: SwitchPageDetail[]
  new_pages: { page_key: string; title: string }[]
  menu: SwitchMenuDetail[]
  flags: SwitchPageFlag[]
  /** 공통 블록으로 보여 줄 수 없어 적용을 막는 블록 (T-359) */
  blocked?: SwitchBlockedSection[]
  /** 예시 그대로라 빠지는 페이지 — 제외 후보 (T-359) */
  excluded_pages?: { page_key: string; title: string }[]
  /** 내가 정한 블록 디자인 — 유지를 고르면 옮길 칸 수 · 못 옮기는 칸 (T-373) */
  styles?: SwitchStyleMove[]
  /** 바꾸기 전에 보여 줄 것 — 디자인 초기화 · 남는 예시 (T-374, 적용 결과와 같은 계산) */
  design_reset?: SwitchDesignReset[]
  samples_left?: SampleBlock[]
}

export interface SwitchStyleMove {
  section_id: string
  page_key: string
  page_title: string
  label: string
  kept_count: number
  dropped: {
    /** 글자 스타일(T-378b) · 옮긴 거리 · 링크 · 자동 간격 묶음 · 모양 · 애니메이션(T-409)은 기기 대신 그 이름, key 는 칸 경로 */
    device: 'pc' | 'tablet' | 'mobile' | 'text' | 'move' | 'link' | 'groups' | 'look' | 'anim' | 'hover' | 'cards' | 'card'
    key: string
    /** shape: 블록 모양이 다름 · code: 새 템플릿이 안 쓰는 칸 · contrast: 배경 대비 · invalid: 형식 · 나머지는 device 와 같은 이름 */
    reason: 'shape' | 'code' | 'contrast' | 'invalid' | 'text' | 'move' | 'link' | 'groups' | 'look' | 'anim' | 'hover' | 'cards'
    message: string
  }[]
}

export interface SwitchBlockedSection {
  section_id: string
  page_key: string
  label: string
  section_type: string
  /** 문제가 된 칸 (동영상 칸 등) — 기능 블록이면 빈 목록 */
  fields: string[]
  /** values: 재현할 수 없는 칸 · function: 새 템플릿에 없는 기능 */
  reason: 'values' | 'function'
}

/** keepStyle: 내가 정한 디자인 유지를 골랐나 — 디자인 초기화 안내가 따른다 (T-374) */
export function useSwitchDetail(templateId: string | null, enabled: boolean, keepStyle = false) {
  return useQuery({
    queryKey: ['templates', 'switch-detail', templateId, keepStyle],
    queryFn: async (): Promise<TemplateSwitchDetail> => {
      const { data } = await api.get(`/v1/templates/${templateId}/switch-detail`, {
        params: keepStyle ? { keep_style: true } : undefined,
      })
      return data.data
    },
    enabled: Boolean(templateId) && enabled,
    staleTime: 0,
    meta: { suppressGlobalError: true },
    retry: false,
  })
}

/** 되돌리기 사유 (T-365b) — 고르지 않아도 된다 */
export type RollbackReason = 'design' | 'content' | 'layout' | 'other'

export interface RollbackRequest {
  reason: RollbackReason | null
  note: string | null
}

export function useRollbackTemplate() {
  const invalidate = useInvalidateTemplates()
  const queryClient = useQueryClient()
  return useMutation({
    // 첫 적용까지 되돌리면 템플릿 선택이 없어져 null (T-326)
    mutationFn: async (body?: RollbackRequest): Promise<TemplateOverride | null> => {
      const { data } = await api.post('/v1/templates/rollback', body ?? {})
      return data.data
    },
    onSuccess: () => {
      invalidate()
      // 샘플 교체를 되돌리면 이전 섹션이 복원된다
      queryClient.invalidateQueries({ queryKey: ['sections'] })
    },
  })
}

/** 초기화면으로 되돌리기 (T-329) — 지금 템플릿의 처음 상태로, 7일 안 [롤백] 가능 */
export function useResetTemplate() {
  const invalidate = useInvalidateTemplates()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (): Promise<TemplateOverride> => {
      const { data } = await api.post('/v1/templates/reset')
      return data.data
    },
    onSuccess: () => {
      invalidate()
      queryClient.invalidateQueries({ queryKey: ['sections'] })
      queryClient.invalidateQueries({ queryKey: ['pages'] })
    },
  })
}

export function useCustomizeTemplate() {
  const invalidate = useInvalidateTemplates()
  return useMutation({
    mutationFn: async (
      cssOverrides: Record<string, string>,
    ): Promise<TemplateOverride> => {
      const { data } = await api.patch('/v1/templates/customize', {
        css_overrides: cssOverrides,
      })
      return data.data
    },
    onSuccess: invalidate,
  })
}

// ── AI 템플릿 추천 (기획서 13.4, T-070-A) ─────────────────────────────────

export interface TemplateRecommendation {
  template_id: string
  name: string
  reason: string
}

export interface TemplateRecommendResult {
  recommendations: TemplateRecommendation[]
  /** ai: 모델 추천 / rule: 업종 기준 기본 추천 */
  source: 'ai' | 'rule'
}

const RECOMMEND_KEY = ['templates', 'recommend'] as const

const fetchRecommendations = async (refresh: boolean): Promise<TemplateRecommendResult> => {
  const { data } = await api.post('/v1/ai/recommend-templates', { refresh })
  return data.data
}

/** 화면을 열 때 한 번 (서버가 1시간 저장) — enabled 는 기능 플래그 */
export function useTemplateRecommendations(enabled: boolean) {
  return useQuery({
    queryKey: RECOMMEND_KEY,
    queryFn: () => fetchRecommendations(false),
    enabled,
    staleTime: 10 * 60 * 1000,
    retry: false,
  })
}

/** [다시 추천] — 저장된 추천을 쓰지 않고 새로 */
export function useRefreshRecommendations() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => fetchRecommendations(true),
    onSuccess: (result) => queryClient.setQueryData(RECOMMEND_KEY, result),
  })
}
