import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { PAGES_KEY, type Page } from '@/hooks/usePages'

/** 사이트 언어 · 언어 버전 (T-284, CM-08 · G-4) — 서버 `/site-settings/locales` · `/pages/{id}/translations` */

export const DEFAULT_LOCALE = 'ko'

export interface SiteLocale {
  code: string
  label: string
  is_default: boolean
  is_on: boolean
  home_page_id: string | null
  home_public: boolean
  page_count: number
}

export interface SiteLocales {
  /** 다국어 페이지 스위치 (SITE_LANGUAGES) */
  enabled: boolean
  default_locale: string
  locales: SiteLocale[]
}

export interface PageTranslation {
  id: string
  page_key: string
  title: string
  locale: string
  label: string
  is_public: boolean
  is_original: boolean
}

const LOCALES_KEY = ['site-locales'] as const
const translationsKey = (pageId: string) => ['page-translations', pageId] as const

export const LOCALE_LABELS: Record<string, string> = {
  ko: '한국어',
  en: 'English',
  ja: '日本語',
  zh: '中文',
}
export const localeOf = (page: Pick<Page, 'locale'>) => page.locale ?? DEFAULT_LOCALE

export function useSiteLocales() {
  return useQuery({
    queryKey: LOCALES_KEY,
    queryFn: async (): Promise<SiteLocales> => {
      const { data } = await api.get('/v1/site-settings/locales')
      return data.data
    },
    staleTime: 30 * 1000,
  })
}

export function useSaveSiteLocales() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (locales: string[]): Promise<SiteLocales> => {
      const { data } = await api.put('/v1/site-settings/locales', { locales })
      return data.data
    },
    onSuccess: (view) => {
      queryClient.setQueryData(LOCALES_KEY, view)
      return queryClient.invalidateQueries({ queryKey: PAGES_KEY })
    },
  })
}

export function usePageTranslations(pageId: string | undefined) {
  return useQuery({
    queryKey: translationsKey(pageId ?? ''),
    enabled: Boolean(pageId),
    queryFn: async (): Promise<PageTranslation[]> => {
      const { data } = await api.get(`/v1/pages/${pageId}/translations`)
      return data.data
    },
  })
}

/** 원문 페이지의 언어 버전 — 섹션을 복사한 숨김 페이지 /{lang}/{원문 주소} */
export function useCreateTranslation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ pageId, locale }: { pageId: string; locale: string }): Promise<Page> => {
      const { data } = await api.post(`/v1/pages/${pageId}/translations`, { locale })
      return data.data
    },
    onSuccess: (_page, { pageId }) =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: PAGES_KEY }),
        queryClient.invalidateQueries({ queryKey: translationsKey(pageId) }),
        queryClient.invalidateQueries({ queryKey: LOCALES_KEY }),
      ]),
  })
}
