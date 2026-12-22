import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'

/** 페이지 (T-237 · T-238, 페이지 관리 기획서 PM-01 · PM-02) */
export interface Page {
  id: string
  page_key: string
  title: string
  /** 템플릿 기본 페이지 · 직접 만든 페이지 · 공통 페이지(템플릿을 바꿀 때 이전 템플릿에서 같은 주소로 남긴 페이지, T-359) */
  origin: 'TEMPLATE' | 'CUSTOM' | 'COMMON'
  parent_key: string | null
  show_in_menu: boolean
  is_public: boolean
  display_order: number
  seo_title: string | null
  seo_description: string | null
  og_image_url: string | null
  noindex: boolean
  /** 고급 — 대표 주소 (T-268). null = 사이트 대표 주소 + 경로 */
  canonical_url: string | null
  section_count: number
  updated_at: string
  deleted_at: string | null
  /** 여러 단계 주소의 마지막 단계 (T-267) — page_key 는 전체 경로 */
  slug: string
  /** 트리 깊이 — 맨 위 0 */
  depth: number
  /** 수정자 (T-267, 원본 PM-01) */
  updated_by_email: string | null
  /** 발행 상태 — 발행됨 · 발행 뒤 바뀜 · 발행 취소 · 기록 없음 */
  publish_status: 'published' | 'changed' | 'unpublished' | 'none'
  /** 언어 (T-284) — 기본 언어 ko, 언어 버전은 원문 id */
  locale?: string
  source_page_id?: string | null
  /** 접근 권한 (T-305, PM-02) — 누구나 · 로그인 회원만 · 비밀번호 */
  access_level?: PageAccessLevel
  has_access_password?: boolean
  /** 잠글 수 없는 이유 (홈 · 게시판 페이지) — 잠글 수 있으면 null */
  access_lock_problem?: string | null
}

export type PageAccessLevel = 'PUBLIC' | 'MEMBERS' | 'PASSWORD'

export interface PageLimits {
  plan: string
  /** null = 제한 없음 */
  limit: number | null
  used: number
  can_create: boolean
  reason: string | null
}

export interface PageList {
  /** CUSTOM_PAGES 스위치 — 꺼져 있으면 목록만 */
  enabled: boolean
  pages: Page[]
  trash: Page[]
  limits: PageLimits
  /** 방문자 회원 기능 — 꺼져 있으면 접근 권한 '회원만'을 못 고른다 (T-305) */
  member_enabled?: boolean
}

export interface PageInput {
  title?: string
  page_key?: string
  /** 추천 구성으로 만들기 (T-247) — usePageRecipes 의 key */
  recipe?: string
  /** 언어 (T-284) — 기본 언어가 아니면 그 언어 홈 아래 */
  locale?: string
  /** "" = 맨 위로 */
  parent_key?: string
  show_in_menu?: boolean
  is_public?: boolean
  /** "" = 지우기 */
  seo_title?: string
  seo_description?: string
  /** null = 지우기 (사이트 공유 이미지 사용) */
  og_image_url?: string | null
  noindex?: boolean
  /** "" = 지우기 (T-268) */
  canonical_url?: string
  /** 접근 권한 (T-305) — 비밀번호는 PASSWORD 로 처음 바꿀 때 · 바꿀 때만 */
  access_level?: PageAccessLevel
  access_password?: string
}

export const HOME_PAGE = 'home'
export const PAGES_KEY = ['pages'] as const

export function usePages() {
  return useQuery({
    queryKey: PAGES_KEY,
    queryFn: async (): Promise<PageList> => {
      const { data } = await api.get('/v1/pages')
      return data.data
    },
    staleTime: 30 * 1000,
  })
}

/** 페이지 추가의 '추천 구성' — 지금 템플릿 기준 (T-247, 기획서 PM-02) */
export interface PageRecipe {
  key: string
  label: string
  /** 넣을 섹션 이름 — 순서대로 */
  sections: string[]
}

export function usePageRecipes(enabled: boolean) {
  return useQuery({
    queryKey: [...PAGES_KEY, 'recipes'],
    enabled,
    queryFn: async (): Promise<PageRecipe[]> => {
      const { data } = await api.get('/v1/pages/recipes')
      return data.data
    },
    staleTime: 5 * 60 * 1000,
    meta: { suppressGlobalError: true },
  })
}

/** 주소 미리 확인 — 형식이 맞을 때만 서버에 묻는다 (쓸 수 없는 주소 · 사용 중) */
/** 주소 미리 확인 — key 는 slug, parentKey 아래 전체 경로로 (T-267) */
export function usePageKeyCheck(key: string, parentKey = '', exclude = '') {
  return useQuery({
    queryKey: [...PAGES_KEY, 'check-key', key, parentKey, exclude],
    enabled: key.length >= 2,
    queryFn: async (): Promise<{ available: boolean; reason: string | null }> => {
      const { data } = await api.get('/v1/pages/check-key', {
        params: {
          key,
          ...(parentKey ? { parent_key: parentKey } : {}),
          ...(exclude ? { exclude } : {}),
        },
      })
      return data.data
    },
    staleTime: 10 * 1000,
    meta: { suppressGlobalError: true },
  })
}

/** 페이지가 바뀌면 섹션(주소 · 삭제) · 메뉴 후보도 함께 다시 읽는다 */
function useInvalidatePages() {
  const queryClient = useQueryClient()
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: PAGES_KEY }),
      queryClient.invalidateQueries({ queryKey: ['sections'] }),
      queryClient.invalidateQueries({ queryKey: ['site-settings'] }),
    ])
}

export function useCreatePage() {
  const invalidate = useInvalidatePages()
  return useMutation({
    mutationFn: async (input: PageInput): Promise<Page> => {
      const { data } = await api.post('/v1/pages', input)
      return data.data
    },
    onSuccess: invalidate,
  })
}

export function useDuplicatePage() {
  const invalidate = useInvalidatePages()
  return useMutation({
    mutationFn: async ({
      id,
      ...input
    }: PageInput & {
      id: string
      title: string
      page_key: string
    }): Promise<Page> => {
      const { data } = await api.post(`/v1/pages/${id}/duplicate`, input)
      return data.data
    },
    onSuccess: invalidate,
  })
}

export function useUpdatePage() {
  const invalidate = useInvalidatePages()
  return useMutation({
    mutationFn: async ({ id, ...input }: PageInput & { id: string }): Promise<Page> => {
      const { data } = await api.patch(`/v1/pages/${id}`, input)
      return data.data
    },
    onSuccess: invalidate,
  })
}

/** 순서 — 낙관적으로 바로 바꾸고 실패하면 되돌린다 */
export function useReorderPages() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (ids: string[]) => {
      await api.patch('/v1/pages/order', { ids })
    },
    onMutate: async (ids) => {
      await queryClient.cancelQueries({ queryKey: PAGES_KEY })
      const previous = queryClient.getQueryData<PageList>(PAGES_KEY)
      if (previous) {
        const byId = new Map(previous.pages.map((p) => [p.id, p]))
        const pages = ids
          .map((id, order) => {
            const page = byId.get(id)
            return page ? { ...page, display_order: order } : null
          })
          .filter((p): p is Page => p !== null)
        queryClient.setQueryData<PageList>(PAGES_KEY, { ...previous, pages })
      }
      return { previous }
    },
    onError: (_err, _ids, ctx) => {
      if (ctx?.previous) queryClient.setQueryData(PAGES_KEY, ctx.previous)
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: PAGES_KEY }),
  })
}

export function useDeletePage() {
  const invalidate = useInvalidatePages()
  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/v1/pages/${id}`)
    },
    onSuccess: invalidate,
  })
}

export function useRestorePage() {
  const invalidate = useInvalidatePages()
  return useMutation({
    mutationFn: async (id: string): Promise<Page> => {
      const { data } = await api.post(`/v1/pages/${id}/restore`)
      return data.data
    },
    onSuccess: invalidate,
  })
}

/** 이 페이지를 가리키는 메뉴 · 섹션 링크 (T-242) — 지우기 전 안내 */
export interface PageUsage {
  menu: string[]
  sections: { id: string; label: string; page_key: string }[]
}

/** 페이지 미리보기 주소 (T-244, PM-06) — 숨김 페이지도 10분 동안 관리자만 */
export function usePreviewPage() {
  return useMutation({
    mutationFn: async (id: string): Promise<{ token: string; page_key: string }> => {
      const { data } = await api.post(`/v1/pages/${id}/preview`)
      return data.data
    },
  })
}

export function usePageUsage(id: string | null) {
  return useQuery({
    queryKey: [...PAGES_KEY, 'usage', id],
    enabled: Boolean(id),
    queryFn: async (): Promise<PageUsage> => {
      const { data } = await api.get(`/v1/pages/${id}/usage`)
      return data.data
    },
    staleTime: 0,
    meta: { suppressGlobalError: true },
  })
}
