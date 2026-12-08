import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { BodyNode } from '@cms/types'
import { api } from '@/lib/api'

/** 콘텐츠 번역 (T-285, CM-08 ②) — 서버 `/contents/translations` · `/contents/items/{id}/translations/{locale}` */

export interface TranslationRow {
  item_id: string
  title: string
  status: 'DRAFT' | 'PUBLISHED'
  translation: {
    id: string
    title: string
    status: 'DRAFT' | 'PUBLISHED'
    updated_at: string
  } | null
  /** 번역 뒤 원문의 번역하는 칸이 바뀜 */
  needs_update: boolean
  changed: string[]
}

export interface TranslationSide {
  id: string
  title: string
  summary: string
  body: BodyNode[]
  data: Record<string, unknown>
  status: 'DRAFT' | 'PUBLISHED'
  seo: Record<string, unknown>
  updated_at: string
}

export interface TranslationChange {
  key: string
  label: string
  before: string
  after: string
}

export interface TranslationDetail {
  locale: string
  label: string
  type_id: string
  /** 번역하는 글자 칸 */
  fields: {
    field_key: string
    label: string
    field_type: 'TEXT' | 'TEXTAREA' | 'RICH_TEXT'
    is_required: boolean
  }[]
  original: TranslationSide
  translation: TranslationSide | null
  needs_update: boolean
  changes: TranslationChange[]
}

export interface TranslationInput {
  title: string
  summary: string
  body: BodyNode[]
  data: Record<string, unknown>
  status: 'DRAFT' | 'PUBLISHED'
}

const KEY = ['content-translations'] as const

export function useTranslationRows(typeId: string | undefined, locale: string | undefined) {
  return useQuery({
    queryKey: [...KEY, 'rows', typeId, locale],
    enabled: Boolean(typeId && locale),
    queryFn: async (): Promise<TranslationRow[]> => {
      const { data } = await api.get('/v1/contents/translations', {
        params: { type_id: typeId, locale },
      })
      return data.data
    },
  })
}

export function useTranslation(itemId: string | undefined, locale: string | undefined) {
  return useQuery({
    queryKey: [...KEY, 'one', itemId, locale],
    enabled: Boolean(itemId && locale),
    queryFn: async (): Promise<TranslationDetail> => {
      const { data } = await api.get(`/v1/contents/items/${itemId}/translations/${locale}`)
      return data.data
    },
  })
}

export function useSaveTranslation(itemId: string, locale: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: TranslationInput): Promise<TranslationDetail> => {
      const { data } = await api.put(`/v1/contents/items/${itemId}/translations/${locale}`, input)
      return data.data
    },
    onSuccess: (detail) => {
      queryClient.setQueryData([...KEY, 'one', itemId, locale], detail)
      return queryClient.invalidateQueries({ queryKey: [...KEY, 'rows'] })
    },
  })
}

export function useDeleteTranslation(itemId: string, locale: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async () => {
      await api.delete(`/v1/contents/items/${itemId}/translations/${locale}`)
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: KEY }),
  })
}
