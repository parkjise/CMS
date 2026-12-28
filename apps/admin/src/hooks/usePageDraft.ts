import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { PAGES_KEY, type Page } from '@/hooks/usePages'
import type { Section } from '@/hooks/useSections'

/** 편집기 섹션 (T-269) — 위젯 계층 · 디자인 · 데이터 연결 칸 (T-266) */
export interface DraftSection extends Section {
  /** 디자인 — PC 기본 + 태블릿 · 휴대폰 덮어쓰기 (V3-08) */
  style: Record<string, unknown>
  /** 입력 방식 · 연결 · 매핑 (V3-18) */
  data_source: Record<string, unknown> | null
  schema_version: number
  /** 위젯 계층 — 상위 섹션 */
  parent_section_id: string | null
}

export interface PageDraft {
  page: Page
  sections: DraftSection[]
  /** 마지막 페이지 버전 (T-271 상태 줄) */
  version?: number | null
}

export const pageDraftKey = (pageId: string | undefined) =>
  [...PAGES_KEY, 'draft', pageId ?? 'none'] as const

/** 페이지 초안 한 번 불러오기 — 사이트 전체 말로 꾸미기가 다른 페이지 블록을 볼 때도 (T-393b) */
export async function fetchPageDraft(pageId: string): Promise<PageDraft> {
  const { data } = await api.get(`/v1/pages/${pageId}/draft`)
  return data.data
}

/** 디자인 편집기 초안 (T-269, PM-03) — 페이지와 그 섹션 · 위젯 칸 한 번에, 숨긴 섹션 포함 */
export function usePageDraft(pageId: string | undefined) {
  return useQuery({
    queryKey: pageDraftKey(pageId),
    enabled: Boolean(pageId),
    queryFn: () => fetchPageDraft(pageId as string),
    staleTime: 0,
  })
}
