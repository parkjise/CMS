import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'

/** 내 디자인 (T-389) — 꾸민 블록을 저장해 둔 것, 지금 템플릿 것만 */
export interface SavedDesign {
  id: string
  name: string
  section_type: string
  variant: string | null
  created_at: string
}

export interface SavedDesignList {
  designs: SavedDesign[]
  limit: number
}

/** 이름 길이 — 서버와 같다 */
export const DESIGN_NAME_MAX = 40

export const SAVED_DESIGNS_KEY = ['saved-designs'] as const
const URL = '/v1/saved-designs'

export function useSavedDesigns() {
  return useQuery({
    queryKey: SAVED_DESIGNS_KEY,
    queryFn: async (): Promise<SavedDesignList> => {
      const { data } = await api.get(URL)
      return data.data
    },
  })
}

export function useSaveDesign() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: { section_id: string; name: string }): Promise<SavedDesign> => {
      const { data } = await api.post(URL, input)
      return data.data
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: SAVED_DESIGNS_KEY }),
  })
}

export function useRenameDesign() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, name }: { id: string; name: string }) => {
      await api.patch(`${URL}/${id}`, { name })
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: SAVED_DESIGNS_KEY }),
  })
}

export function useDeleteDesign() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`${URL}/${id}`)
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: SAVED_DESIGNS_KEY }),
  })
}

/** 페이지 맨 아래에 새 블록으로 — 자리는 라이브러리 넣기가 옮긴다 */
export const insertSavedDesign = (id: string, pageKey: string) =>
  api.post(`${URL}/${id}/insert`, { page_key: pageKey })
