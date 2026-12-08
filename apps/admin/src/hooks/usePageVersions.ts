import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { pageDraftKey } from '@/hooks/usePageDraft'
import { PAGES_KEY } from '@/hooks/usePages'

/** 버전 한 줄 (T-276, PM-06 ②) — source: publish · auto · rollback · backup(되돌리기 전 초안 보관) */
export interface PageVersionItem {
  version: number
  source: string
  memo: string | null
  author_email: string | null
  section_count: number
  created_at: string
}

export interface PageVersions {
  /** 지금 홈페이지에 공개된 버전 — 발행 취소(비공개)면 null */
  published_version: number | null
  /** 지금 초안과 같은 버전 — 초안에 발행 안 한 변경이 있으면 null */
  draft_version: number | null
  versions: PageVersionItem[]
}

export interface DiffField {
  field_key: string
  before: string | null
  after: string | null
}

export interface DiffSection {
  id: string
  label: string | null
  section_type: string | null
  change: 'added' | 'removed' | 'changed'
  fields: DiffField[]
  style_changed: boolean
  visibility: 'shown' | 'hidden' | null
  moved: boolean
  parent_changed: boolean
  renamed: { before: string | null; after: string | null } | null
}

export interface PageDiff {
  base: string
  target: string
  sections: DiffSection[]
  summary: { added: number; removed: number; changed: number; unchanged: number }
}

/** 발행 전 검사 문제 한 줄 (T-276) — error 는 발행을 막고 warning 은 알리기만 */
export interface CheckIssue {
  level: 'error' | 'warning'
  code: string
  message: string
  page_key: string
  section_id: string | null
  section_label: string | null
  field_key: string | null
}

export interface PageCheck {
  errors: CheckIssue[]
  warnings: CheckIssue[]
}

export interface RollbackResult {
  published_version: number | null
  backup_version: number | null
  errors: CheckIssue[]
}

/** 비교 대상 — 버전 번호 또는 지금 초안 */
export const DRAFT_REF = 'draft'

const versionsKey = (pageId: string | undefined) => [...PAGES_KEY, 'versions', pageId]

export function usePageVersions(pageId: string | undefined) {
  return useQuery({
    queryKey: versionsKey(pageId),
    enabled: Boolean(pageId),
    queryFn: async (): Promise<PageVersions> => {
      const { data } = await api.get(`/v1/pages/${pageId}/versions`)
      return data.data
    },
    staleTime: 0,
  })
}

export function usePageDiff(pageId: string | undefined, base: string | null, target: string | null) {
  return useQuery({
    queryKey: [...PAGES_KEY, 'diff', pageId, base, target],
    enabled: Boolean(pageId && base && target && base !== target),
    queryFn: async (): Promise<PageDiff> => {
      const { data } = await api.get(`/v1/pages/${pageId}/versions/${base}/diff/${target}`)
      return data.data
    },
    staleTime: 0,
  })
}

/** 발행 전 검사 — 발행 버튼을 누를 때마다 새로 본다 */
export function usePublishCheck() {
  return useMutation({
    mutationFn: async (pageId: string): Promise<PageCheck> => {
      const { data } = await api.post(`/v1/pages/${pageId}/publish-check`)
      return data.data
    },
  })
}

/** 롤백 — 그 버전을 초안으로, publish 면 이어서 발행 (지금 초안은 보관 버전으로 남는다) */
export function useRollbackPage() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (vars: { pageId: string; version: number; publish: boolean }): Promise<RollbackResult> => {
      const { data } = await api.post(`/v1/pages/${vars.pageId}/rollback`, {
        version: vars.version,
        publish: vars.publish,
      })
      return data.data
    },
    // 초안이 바뀌었으니 페이지 목록 · 섹션 · 디자인 편집기 초안을 함께 새로
    onSuccess: (_, vars) =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: PAGES_KEY }),
        queryClient.invalidateQueries({ queryKey: ['sections'] }),
        queryClient.invalidateQueries({ queryKey: pageDraftKey(vars.pageId) }),
      ]),
  })
}
