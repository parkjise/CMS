import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { sectionQueryKey } from '@/hooks/useSection'
import { api } from '@/lib/api'

/** 데이터 연결 (T-282, PM-05) — 서버 `/sections/{id}/data-source` 와 같은 모양 */

/** flag: 예 · 아니오 — 강조 표시 같은 자리만 (T-347) */
/** video: 동영상 칸 — 영상 자리에만 (T-348) */
export type SlotKind = 'text' | 'image' | 'link' | 'flag' | 'video'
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
  /** 출력 방식 (T-296) — 위젯이 displays 를 줄 때만 */
  display?: DataDisplay
  mapping?: Record<string, string>
}

/** 출력 방식 (T-296, 원본 PM-05) — 카드형 · 목록형 · 갤러리형 */
export type DataDisplay = 'CARD' | 'LIST' | 'GALLERY'
export const DISPLAY_LABEL: Record<DataDisplay, { label: string; hint: string }> = {
  CARD: { label: '카드형', hint: '사진 · 제목 · 설명을 칸으로 나란히' },
  LIST: { label: '목록형', hint: '작은 사진 옆에 제목 · 설명을 한 줄씩' },
  GALLERY: { label: '갤러리형', hint: '사진을 크게, 제목은 사진 위에' },
}

/** 원본 변경 경고 (T-283) — 발행 전 검사와 같은 말, error 는 발행을 막는다 */
export interface DataSourceProblem {
  level: 'error' | 'warning'
  code: string
  message: string
  field: string | null
}

export interface DataSourceView {
  section_id: string
  section_type: string
  supported: boolean
  widget: {
    label: string
    repeat: boolean
    displays?: DataDisplay[]
    /** 반복 위젯 개수 상한 — 코드형 템플릿 블록은 블록마다 (T-309) */
    max_limit?: number
    /** [지금 내용으로 콘텐츠 만들고 연결] — 대표 인사말처럼 한 번 나오는 블록 (T-367) */
    starter?: boolean
    slots: DataSlot[]
  } | null
  data_source: DataSourceValue | null
  sources: DataSourceOption[]
  block_name: string | null
  problems?: DataSourceProblem[]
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
  flag: ['flag'],
  video: ['video', 'link'],
}
export const KIND_LABEL: Record<SlotKind, string> = {
  text: '글자',
  image: '사진',
  link: '링크',
  flag: '예 · 아니오',
  video: '동영상',
}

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

/** 지금 블록 값으로 시작용 콘텐츠를 만들고 이 블록을 연결 (T-367) */
export function useStarterContent(sectionId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (): Promise<DataSourceView> => {
      const { data } = await api.post(`/v1/sections/${sectionId}/data-source/from-section`)
      return data.data
    },
    onSuccess: (view) => queryClient.setQueryData(key(sectionId), view),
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

/** 연결 해제하고 이 위젯만 고치기 (T-283) — 지금 연결 결과를 위젯 값으로 복사하고 직접 입력으로 */
export function useDetachDataSource(sectionId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (): Promise<DataSourceView> => {
      const { data } = await api.post(`/v1/sections/${sectionId}/data-source/detach`)
      return data.data
    },
    onSuccess: (view) => {
      queryClient.setQueryData(key(sectionId), view)
      return queryClient.invalidateQueries({ queryKey: sectionQueryKey(sectionId) })
    },
  })
}
