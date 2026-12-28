import type { ContentItemInput } from '@/hooks/useContentItems'

/** 연결된 블록의 항목 하나 (T-378d) — 백엔드 BoundItemView */
export interface BoundItemField {
  slot: string
  label: string
  /** title · summary · thumbnail · field:키 */
  field: string
  kind: string
  value: string
  editable: boolean
}

export interface BoundItem {
  source_kind: 'content_type' | 'board'
  source_id: string
  source_name: string
  item_id: string
  title: string
  status: 'PUBLISHED' | 'DRAFT'
  published_at: string
  editable: boolean
  fields: BoundItemField[]
}

export interface BoundTarget {
  index: number
  slot: string
}

/**
 * 캔버스에서 누른 칸이 연결 결과 칸이면 몇 번째 항목의 어느 자리인지.
 * 목록 블록은 `dishes.1.name`, 한 항목 블록은 `title` 처럼 자리 이름만.
 */
export const boundTarget = (
  section: { bound_keys?: string[] },
  exactField: string | null | undefined
): BoundTarget | null => {
  const bound = section.bound_keys ?? []
  if (!exactField || bound.length === 0) return null
  const [key, index, slot] = exactField.split('.')
  if (!bound.includes(key)) return null
  if (index === undefined) return { index: 0, slot: key }
  if (!/^\d+$/.test(index) || !slot) return null
  return { index: Number(index), slot }
}

/** 원본 칸 하나를 고치는 콘텐츠 수정 요청 — 글자 칸만 */
export const contentPatch = (field: string, value: string): ContentItemInput | null => {
  if (field === 'title') return { title: value.trim() }
  if (field === 'summary') return { summary: value }
  if (field.startsWith('field:')) {
    return { data: { [field.slice('field:'.length)]: value } }
  }
  return null
}

export const contentEditPath = (itemId: string): string => `/admin/contents/${itemId}`

export const postEditPath = (boardId: string, postId: string): string =>
  `/admin/boards/${boardId}/posts/${postId}/edit`
