import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import type { SettingUpdate } from '@/hooks/useSection'

/** 공통 블록 (T-260, 콘텐츠 관리 기획서 CM-04) — 여러 페이지가 함께 쓰는 섹션 값 한 벌 */
export interface ContentBlockUsage {
  section_id: string
  label: string
  page_key: string
  is_active: boolean
}

export interface ContentBlock {
  id: string
  name: string
  section_type: string
  type_label: string
  usage: ContentBlockUsage[]
  /** 블록 값 · 지금 버전 (T-280) */
  settings: ContentBlockSetting[]
  version: number
  updated_at: string
}

export interface ContentBlockSetting {
  field_key: string
  field_value: string | null
  value_type: string
}

/** 직접 등록할 수 있는 종류 (T-280) */
export interface ContentBlockKind {
  section_type: string
  variant: string | null
  label: string
}

export interface ContentBlockVersion {
  version: number
  name: string
  source: 'migration' | 'create' | 'edit' | 'section' | 'rename' | 'rollback'
  memo: string | null
  author_email: string | null
  created_at: string
  is_current: boolean
  /** 앞 버전과 달라진 곳 — 'name' 또는 칸 키 */
  changed: string[]
  settings: ContentBlockSetting[]
}

export type ContentBlockCreateInput =
  | { section_id: string; name: string }
  | { section_type: string; variant: string | null; name: string }

/** reference: 블록을 고치면 함께 바뀜 · copy: 값만 복사 */
export type BlockMode = 'reference' | 'copy'

export const CONTENT_BLOCKS_KEY = ['content-blocks'] as const

export function useContentBlocks(enabled = true) {
  return useQuery({
    queryKey: CONTENT_BLOCKS_KEY,
    enabled,
    queryFn: async (): Promise<ContentBlock[]> => {
      const { data } = await api.get('/v1/contents/blocks')
      return data.data
    },
    staleTime: 15 * 1000,
    meta: { suppressGlobalError: true },
  })
}

/** 블록이 바뀌면 섹션 목록 · 섹션 하나(block_id)도 다시 읽는다 */
function useInvalidateBlocks() {
  const queryClient = useQueryClient()
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: CONTENT_BLOCKS_KEY }),
      queryClient.invalidateQueries({ queryKey: ['sections'] }),
      queryClient.invalidateQueries({ queryKey: ['section'] }),
    ])
}

export function useCreateContentBlock() {
  const invalidate = useInvalidateBlocks()
  return useMutation({
    mutationFn: async (input: ContentBlockCreateInput): Promise<ContentBlock> => {
      const { data } = await api.post('/v1/contents/blocks', input)
      return data.data
    },
    onSuccess: invalidate,
  })
}

export function useRenameContentBlock() {
  const invalidate = useInvalidateBlocks()
  return useMutation({
    mutationFn: async ({ id, name }: { id: string; name: string }) => {
      await api.patch(`/v1/contents/blocks/${id}`, { name })
    },
    onSuccess: invalidate,
  })
}

export function useDeleteContentBlock() {
  const invalidate = useInvalidateBlocks()
  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/v1/contents/blocks/${id}`)
    },
    onSuccess: invalidate,
  })
}

export function useAddBlockSection() {
  const invalidate = useInvalidateBlocks()
  return useMutation({
    mutationFn: async ({
      id,
      ...input
    }: {
      id: string
      page_key: string
      mode: BlockMode
    }): Promise<{ section_id: string }> => {
      const { data } = await api.post(`/v1/contents/blocks/${id}/sections`, input)
      return data.data
    },
    onSuccess: invalidate,
  })
}

export function useUnlinkBlock() {
  const invalidate = useInvalidateBlocks()
  return useMutation({
    mutationFn: async (sectionId: string) => {
      await api.post('/v1/contents/blocks/unlink', { section_id: sectionId })
    },
    onSuccess: invalidate,
  })
}

export function useContentBlock(id: string | undefined) {
  return useQuery({
    queryKey: [...CONTENT_BLOCKS_KEY, 'one', id],
    enabled: Boolean(id),
    queryFn: async (): Promise<ContentBlock> => {
      const { data } = await api.get(`/v1/contents/blocks/${id}`)
      return data.data
    },
  })
}

export function useContentBlockKinds(enabled = true) {
  return useQuery({
    queryKey: [...CONTENT_BLOCKS_KEY, 'kinds'],
    enabled,
    queryFn: async (): Promise<ContentBlockKind[]> => {
      const { data } = await api.get('/v1/contents/blocks/kinds')
      return data.data
    },
    staleTime: 60 * 1000,
  })
}

/** 블록 값 고치기 (T-280) — 참조형 섹션도 함께 바뀐다 */
export function useUpdateBlockSettings() {
  const invalidate = useInvalidateBlocks()
  return useMutation({
    mutationFn: async ({ id, settings }: { id: string; settings: SettingUpdate[] }): Promise<ContentBlock> => {
      const { data } = await api.put(`/v1/contents/blocks/${id}/settings`, { settings })
      return data.data
    },
    onSuccess: invalidate,
  })
}

export function useDuplicateContentBlock() {
  const invalidate = useInvalidateBlocks()
  return useMutation({
    mutationFn: async (id: string): Promise<ContentBlock> => {
      const { data } = await api.post(`/v1/contents/blocks/${id}/duplicate`)
      return data.data
    },
    onSuccess: invalidate,
  })
}

/** 블록 미리보기 (T-280) — 홈 자리에 이 블록 하나, 저장 전 값(settings)으로도 */
export function usePreviewContentBlock() {
  return useMutation({
    mutationFn: async ({ id, settings }: { id: string; settings?: SettingUpdate[] }): Promise<{ token: string }> => {
      const { data } = await api.post(`/v1/contents/blocks/${id}/preview`, settings ? { settings } : {})
      return data.data
    },
  })
}

export function useContentBlockVersions(id: string | null) {
  return useQuery({
    queryKey: [...CONTENT_BLOCKS_KEY, 'versions', id],
    enabled: Boolean(id),
    queryFn: async (): Promise<ContentBlockVersion[]> => {
      const { data } = await api.get(`/v1/contents/blocks/${id}/versions`)
      return data.data
    },
  })
}

export function useRollbackContentBlock() {
  const invalidate = useInvalidateBlocks()
  return useMutation({
    mutationFn: async ({ id, version }: { id: string; version: number }): Promise<ContentBlock> => {
      const { data } = await api.post(`/v1/contents/blocks/${id}/versions/${version}/rollback`)
      return data.data
    },
    onSuccess: invalidate,
  })
}
