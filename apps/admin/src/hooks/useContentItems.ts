import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { BodyNode } from '@cms/types'
import { api } from '@/lib/api'
import { CONTENT_TYPES_KEY } from '@/hooks/useContentTypes'

/** 콘텐츠 항목 (T-254 · T-256, 콘텐츠 관리 기획서 CM-01 · 02) */
export type ContentStatus = 'DRAFT' | 'PUBLISHED'

export interface ContentTagRef {
  id: string
  name: string
}

export interface ContentItem {
  id: string
  type: { id: string; type_key: string; name: string }
  category_id: string | null
  category_name: string | null
  title: string
  summary: string
  body: BodyNode[]
  data: Record<string, unknown>
  thumbnail_url: string | null
  /** SEO 메타 (T-279) — 비우면 제목 · 요약 · 대표 사진 */
  seo?: ContentSeo
  status: ContentStatus
  published_at: string | null
  /** 공개 중인데 공개본과 다른 새 초안 (T-287) */
  has_draft?: boolean
  display_order: number
  tags: ContentTagRef[]
  created_at: string
  updated_at: string
  deleted_at: string | null
  /** 검색어가 걸린 곳 (T-279) — 검색할 때만 */
  matched?: ContentMatch[]
}

export interface ContentSeo {
  title: string
  description: string
  image: string | null
  noindex: boolean
}

export type ContentMatch = 'title' | 'summary' | 'body' | 'fields'

export const EMPTY_SEO: ContentSeo = { title: '', description: '', image: null, noindex: false }

export interface ContentItemCounts {
  all: number
  published: number
  draft: number
  trash: number
  /** 열린 검토 요청이 있는 콘텐츠 (T-292) */
  review?: number
}

export interface ContentItemList {
  items: ContentItem[]
  total: number
  page: number
  size: number
  counts: ContentItemCounts
}

export interface ContentItemFilters {
  page: number
  size: number
  type_id?: string
  /** IN_REVIEW — 열린 검토 요청이 있는 것 (목록 필터 전용, T-292) */
  status?: ContentStatus | 'IN_REVIEW'
  category_id?: string
  tag_id?: string
  q?: string
  trash?: boolean
}

export interface ContentItemInput {
  type_id?: string
  title?: string
  summary?: string
  body?: BodyNode[]
  /** 보낸 칸만 바뀐다 — null 은 그 칸을 비운다 */
  data?: Record<string, unknown>
  thumbnail_url?: string | null
  category_id?: string | null
  /** 태그 이름 — 없는 이름은 서버가 만든다 */
  tags?: string[]
  seo?: ContentSeo
  status?: ContentStatus
}

/** 편집 중인 내용 — 서버 자동저장 · 미리보기 (T-279) */
export interface ContentItemDraft {
  title: string
  summary: string
  body: BodyNode[]
  data: Record<string, unknown>
  thumbnail_url: string | null
  category_id: string | null
  tags: string[]
  seo: ContentSeo
}

export type ContentVersionSource = 'migration' | 'save' | 'autosave' | 'publish' | 'rollback'

export interface ContentVersionSummary {
  version: number
  source: ContentVersionSource
  memo: string | null
  author_email: string | null
  created_at: string
  is_current: boolean
  is_published: boolean
  changed: string[]
}

export interface ContentPendingAutosave {
  version: number
  saved_at: string
  author_email: string | null
  data: Partial<ContentItemDraft>
}

export interface ContentVersionList {
  versions: ContentVersionSummary[]
  pending_autosave: ContentPendingAutosave | null
}

export interface ContentVersionDetail {
  version: number
  source: ContentVersionSource
  created_at: string
  author_email: string | null
  diff: { key: string; label: string; before: string; after: string }[]
  can_rollback: boolean
}

export interface ContentClassifyInput {
  ids: string[]
  change_category: boolean
  category_id: string | null
  add_tags: string[]
  remove_tag_ids: string[]
}

export type ContentBulkAction = 'publish' | 'draft' | 'trash' | 'restore'

export interface ContentCategoryNode {
  id: string
  name: string
  parent_id: string | null
  display_order: number
  item_count: number
  children: ContentCategoryNode[]
}

export interface ContentTag {
  id: string
  name: string
  item_count: number
}

export const CONTENT_ITEMS_KEY = ['content-items'] as const
export const CONTENT_TAGS_KEY = ['content-tags'] as const

const cleanParams = (filters: ContentItemFilters) =>
  Object.fromEntries(
    Object.entries(filters).filter(
      ([, value]) => value !== undefined && value !== '' && value !== false
    )
  )

export function useContentItems(filters: ContentItemFilters, options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: [...CONTENT_ITEMS_KEY, 'list', filters],
    enabled: options.enabled ?? true,
    queryFn: async (): Promise<ContentItemList> => {
      const { data } = await api.get('/v1/contents/items', { params: cleanParams(filters) })
      return data.data
    },
    placeholderData: keepPreviousData,
    staleTime: 15 * 1000,
  })
}

export function useContentItem(id: string | undefined) {
  return useQuery({
    queryKey: [...CONTENT_ITEMS_KEY, 'one', id],
    enabled: Boolean(id),
    queryFn: async (): Promise<ContentItem> => {
      const { data } = await api.get(`/v1/contents/items/${id}`)
      return data.data
    },
  })
}

/** 항목이 바뀌면 유형의 콘텐츠 수 · 태그 수도 다시 읽는다 */
function useInvalidateItems() {
  const queryClient = useQueryClient()
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: CONTENT_ITEMS_KEY }),
      queryClient.invalidateQueries({ queryKey: CONTENT_TYPES_KEY }),
      queryClient.invalidateQueries({ queryKey: CONTENT_TAGS_KEY }),
      queryClient.invalidateQueries({ queryKey: ['content-categories'] }),
    ])
}

export function useCreateContentItem() {
  const invalidate = useInvalidateItems()
  return useMutation({
    mutationFn: async (input: ContentItemInput): Promise<ContentItem> => {
      const { data } = await api.post('/v1/contents/items', input)
      return data.data
    },
    onSuccess: invalidate,
  })
}

export function useUpdateContentItem() {
  const invalidate = useInvalidateItems()
  return useMutation({
    mutationFn: async ({
      id,
      ...input
    }: ContentItemInput & { id: string }): Promise<ContentItem> => {
      const { data } = await api.patch(`/v1/contents/items/${id}`, input)
      return data.data
    },
    onSuccess: invalidate,
  })
}

export function useDeleteContentItem() {
  const invalidate = useInvalidateItems()
  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/v1/contents/items/${id}`)
    },
    onSuccess: invalidate,
  })
}

export function useRestoreContentItem() {
  const invalidate = useInvalidateItems()
  return useMutation({
    mutationFn: async (id: string): Promise<ContentItem> => {
      const { data } = await api.post(`/v1/contents/items/${id}/restore`)
      return data.data
    },
    onSuccess: invalidate,
  })
}

export function useDuplicateContentItem() {
  const invalidate = useInvalidateItems()
  return useMutation({
    mutationFn: async (id: string): Promise<ContentItem> => {
      const { data } = await api.post(`/v1/contents/items/${id}/duplicate`)
      return data.data
    },
    onSuccess: invalidate,
  })
}

export function useBulkContentItems() {
  const invalidate = useInvalidateItems()
  return useMutation({
    mutationFn: async (input: {
      ids: string[]
      action: ContentBulkAction
    }): Promise<{ changed: number; skipped: string[] }> => {
      const { data } = await api.post('/v1/contents/items/bulk', input)
      return data.data
    },
    onSuccess: invalidate,
  })
}

export function useReorderContentItems() {
  const invalidate = useInvalidateItems()
  return useMutation({
    mutationFn: async (input: { type_id: string; ids: string[] }) => {
      await api.patch('/v1/contents/items/order', input)
    },
    onSettled: invalidate,
  })
}

/** 유형의 카테고리 트리 — 고르기 · 필터용 (관리 화면은 T-257) */
export function useContentCategories(typeId: string | undefined) {
  return useQuery({
    queryKey: ['content-categories', typeId],
    enabled: Boolean(typeId),
    queryFn: async (): Promise<ContentCategoryNode[]> => {
      const { data } = await api.get(`/v1/contents/types/${typeId}/categories`)
      return data.data
    },
    staleTime: 30 * 1000,
  })
}

/** 사업체 공통 태그 — 입력 추천 · 필터용 */
export function useContentTags(enabled = true) {
  return useQuery({
    queryKey: CONTENT_TAGS_KEY,
    enabled,
    queryFn: async (): Promise<ContentTag[]> => {
      const { data } = await api.get('/v1/contents/tags')
      return data.data
    },
    staleTime: 30 * 1000,
  })
}

/** 트리 → [{id, label}] — 하위는 '상위 › 하위' */
export function flattenCategories(nodes: ContentCategoryNode[]): { id: string; label: string }[] {
  return nodes.flatMap((node) => [
    { id: node.id, label: node.name },
    ...node.children.map((child) => ({ id: child.id, label: `${node.name} › ${child.name}` })),
  ])
}

// ── 카테고리 · 태그 관리 (T-257, CM-05) ─────────────────────────────────────

function useInvalidateTaxonomy() {
  const queryClient = useQueryClient()
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ['content-categories'] }),
      queryClient.invalidateQueries({ queryKey: CONTENT_TAGS_KEY }),
      queryClient.invalidateQueries({ queryKey: CONTENT_ITEMS_KEY }),
    ])
}

export function useCreateContentCategory(typeId: string) {
  const invalidate = useInvalidateTaxonomy()
  return useMutation({
    mutationFn: async (input: { name: string; parent_id?: string | null }) => {
      const { data } = await api.post(`/v1/contents/types/${typeId}/categories`, input)
      return data.data as ContentCategoryNode
    },
    onSuccess: invalidate,
  })
}

/** AI 분류 제안 적용 한 줄 (T-281) — 있는 카테고리 id 또는 새 이름 · 위치 */
export interface CategoryAssignmentInput {
  item_id: string
  category_id?: string
  new_name?: string
  parent_id?: string | null
}

/** 새 카테고리 만들기 + 콘텐츠에 붙이기를 한 번에 (하나라도 어긋나면 아무것도 안 바뀜) */
export function useApplyCategorySuggestions(typeId: string) {
  const invalidate = useInvalidateTaxonomy()
  return useMutation({
    mutationFn: async (
      assignments: CategoryAssignmentInput[]
    ): Promise<{ changed: number; created: string[]; skipped: string[] }> => {
      const { data } = await api.post(`/v1/contents/types/${typeId}/categories/apply`, {
        assignments,
      })
      return data.data
    },
    onSuccess: invalidate,
  })
}

export function useRenameContentCategory() {
  const invalidate = useInvalidateTaxonomy()
  return useMutation({
    mutationFn: async ({ id, name }: { id: string; name: string }) => {
      await api.patch(`/v1/contents/categories/${id}`, { name })
    },
    onSuccess: invalidate,
  })
}

/** 트리 전체 — 목록 순서가 순서, parent_id 로 2단계 */
export function useSaveContentCategoryTree(typeId: string) {
  const invalidate = useInvalidateTaxonomy()
  return useMutation({
    mutationFn: async (nodes: { id: string; parent_id: string | null }[]) => {
      await api.put(`/v1/contents/types/${typeId}/categories/tree`, { nodes })
    },
    onSettled: invalidate,
  })
}

export function useDeleteContentCategory() {
  const invalidate = useInvalidateTaxonomy()
  return useMutation({
    mutationFn: async ({ id, moveTo }: { id: string; moveTo: string | null }) => {
      const { data } = await api.delete(`/v1/contents/categories/${id}`, {
        params: moveTo ? { move_to: moveTo } : undefined,
      })
      return data.data as { moved: number }
    },
    onSuccess: invalidate,
  })
}

export function useCreateContentTag() {
  const invalidate = useInvalidateTaxonomy()
  return useMutation({
    mutationFn: async (name: string) => {
      const { data } = await api.post('/v1/contents/tags', { name })
      return data.data as ContentTag
    },
    onSuccess: invalidate,
  })
}

export function useRenameContentTag() {
  const invalidate = useInvalidateTaxonomy()
  return useMutation({
    mutationFn: async ({ id, name }: { id: string; name: string }) => {
      await api.patch(`/v1/contents/tags/${id}`, { name })
    },
    onSuccess: invalidate,
  })
}

export function useDeleteContentTag() {
  const invalidate = useInvalidateTaxonomy()
  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/v1/contents/tags/${id}`)
    },
    onSuccess: invalidate,
  })
}

export function useMergeContentTags() {
  const invalidate = useInvalidateTaxonomy()
  return useMutation({
    mutationFn: async (input: { source_ids: string[]; target_id: string }) => {
      const { data } = await api.post('/v1/contents/tags/merge', input)
      return data.data as { moved: number }
    },
    onSuccess: invalidate,
  })
}

// ── 사용 위치 (T-258) ───────────────────────────────────────────────────────

/** 이 유형 · 항목을 보여 주는 홈페이지 섹션 */
export interface ContentUsage {
  section_id: string
  label: string
  page_key: string
  page_title: string
  is_active: boolean
}

export function useContentUsage(kind: 'types' | 'items', id: string | null | undefined) {
  return useQuery({
    queryKey: ['content-usage', kind, id],
    enabled: Boolean(id),
    queryFn: async (): Promise<ContentUsage[]> => {
      const { data } = await api.get(`/v1/contents/${kind}/${id}/usage`)
      return data.data
    },
    staleTime: 0,
    meta: { suppressGlobalError: true },
  })
}

/** 일괄 분류 (T-279, CM-01) — 카테고리 바꾸기 · 태그 더하기 · 빼기 */
export function useClassifyContentItems() {
  const invalidate = useInvalidateItems()
  return useMutation({
    mutationFn: async (
      input: ContentClassifyInput
    ): Promise<{ changed: number; skipped: string[] }> => {
      const { data } = await api.post('/v1/contents/items/classify', input)
      return data.data
    },
    onSuccess: invalidate,
  })
}

/** 버전 이력 (T-279) — 최근부터, 불러올 자동저장 */
export function useContentVersions(id: string | null | undefined) {
  return useQuery({
    queryKey: [...CONTENT_ITEMS_KEY, 'versions', id],
    enabled: Boolean(id),
    queryFn: async (): Promise<ContentVersionList> => {
      const { data } = await api.get(`/v1/contents/items/${id}/versions`)
      return data.data
    },
  })
}

export function useContentVersion(id: string, version: number | null) {
  return useQuery({
    queryKey: [...CONTENT_ITEMS_KEY, 'version', id, version],
    enabled: version !== null,
    queryFn: async (): Promise<ContentVersionDetail> => {
      const { data } = await api.get(`/v1/contents/items/${id}/versions/${version}`)
      return data.data
    },
  })
}

export function useRollbackContentItem() {
  const invalidate = useInvalidateItems()
  return useMutation({
    mutationFn: async ({ id, version }: { id: string; version: number }): Promise<ContentItem> => {
      const { data } = await api.post(`/v1/contents/items/${id}/versions/${version}/rollback`)
      return data.data
    },
    onSuccess: invalidate,
  })
}

/** 서버 자동저장 (T-279) — 공개 내용은 그대로 */
export function useAutosaveContentItem() {
  return useMutation({
    mutationFn: async ({
      id,
      draft,
    }: {
      id: string
      draft: ContentItemDraft
    }): Promise<{ version: number; saved_at: string }> => {
      const { data } = await api.put(`/v1/contents/items/${id}/autosave`, draft)
      return data.data
    },
  })
}

export function useDiscardContentAutosave() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/v1/contents/items/${id}/autosave`)
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: [...CONTENT_ITEMS_KEY, 'versions'] }),
  })
}

/** 저장 전 미리보기 (T-279) — 이 유형을 보여 주는 페이지 */
export function usePreviewContentItem() {
  return useMutation({
    mutationFn: async (
      input: ContentItemDraft & { type_id: string; item_id?: string }
    ): Promise<{ token: string; page_key: string; section_label: string | null }> => {
      const { data } = await api.post('/v1/contents/items/preview', input)
      return data.data
    },
  })
}
