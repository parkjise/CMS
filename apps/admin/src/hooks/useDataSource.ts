import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'

/** 데이터 연결 (T-282, PM-05) — 서버 `/sections/{id}/data-source` 와 같은 모양 */

export type SlotKind = 'text' | 'image' | 'link'
export type SourceKind = 'content_type' | 'board'

export interface DataSlot {
  key: string
  label: string
  kind: SlotKind
  required: boolean
}

export interface DataSourceField {
  key: string
  label: string
  /** null 이면 위젯 자리에 넣을 수 없는 칸 (reason) */
  kind: SlotKind | null
  reason: string | null
}

export interface DataSourceOption {
  kind: SourceKind
  id: string
  name: string
  is_active: boolean
  fields: DataSourceField[]
  categories: { id: string; name: string }[]
  sorts: string[]
  suggested_mapping: Record<string, string>
}

export interface DataSourceValue {
  mode: 'content' | 'manual'
  source?: { kind: SourceKind; id: string }
  category_id?: string | null
  tag_id?: string | null
  sort?: string
  limit?: number
  empty_text?: string
  mapping?: Record<string, string>
}

export interface DataSourceView {
  section_id: string
  section_type: string
  supported: boolean
  widget: { label: string; repeat: boolean; slots: DataSlot[] } | null
  data_source: DataSourceValue | null
  sources: DataSourceOption[]
  block_name: string | null
}

export interface DataSourcePreview {
  available: boolean
  items: Record<string, string>[]
  empty_text: string | null
}

/** 자리 종류 → 넣을 수 있는 칸 종류 (서버 ACCEPTS 와 같게) */
export const ACCEPTS: Record<SlotKind, SlotKind[]> = {
  text: ['text', 'link'],
  image: ['image'],
  link: ['link'],
}
export const KIND_LABEL: Record<SlotKind, string> = { text: '글자', image: '사진', link: '링크' }

/** 그 자리에 그 칸을 넣을 수 없는 까닭 — 넣을 수 있으면 null */
export function mismatchReason(slot: DataSlot, field: DataSourceField): string | null {
  if (field.kind === null) return field.reason ?? '넣을 수 없는 칸이에요.'
  // 게시판 글 주소는 홈페이지가 사이트 주소로 바꾸는 값 — 링크 자리에만 (서버와 같게)
  if (field.key === 'url' && slot.kind !== 'link') return '글 주소는 링크 자리에만 넣을 수 있어요.'
  if (ACCEPTS[slot.kind].includes(field.kind)) return null
  return `${KIND_LABEL[slot.kind]} 자리에는 ${KIND_LABEL[field.kind]} 칸을 넣을 수 없어요.`
}

const key = (sectionId: string) => ['data-source', sectionId] as const

export function useDataSource(sectionId: string) {
  return useQuery({
    queryKey: key(sectionId),
    queryFn: async (): Promise<DataSourceView> => {
      const { data } = await api.get(`/v1/sections/${sectionId}/data-source`)
      return data.data
    },
  })
}

export function useSaveDataSource(sectionId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (dataSource: DataSourceValue): Promise<DataSourceView> => {
      const { data } = await api.put(`/v1/sections/${sectionId}/data-source`, {
        data_source: dataSource,
      })
      return data.data
    },
    onSuccess: (view) => queryClient.setQueryData(key(sectionId), view),
  })
}

export function usePreviewDataSource(sectionId: string) {
  return useMutation({
    mutationFn: async (dataSource: DataSourceValue): Promise<DataSourcePreview> => {
      const { data } = await api.post(`/v1/sections/${sectionId}/data-source/preview`, {
        data_source: dataSource,
      })
      return data.data
    },
  })
}
