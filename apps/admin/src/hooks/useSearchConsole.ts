import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'

/** 구글 서치 콘솔 연결 (T-316) — 서버 `/v1/search-console` */
export type SearchConsoleState = 'SITE_REQUIRED' | 'CONNECTED' | 'REAUTH_REQUIRED'

export interface SearchConsoleStatus {
  /** 운영사가 구글 OAuth 키를 넣었는지 (test 모드는 늘 true) */
  configured: boolean
  test_mode: boolean
  connected: boolean
  status: SearchConsoleState | null
  google_email: string | null
  site_url: string | null
  last_synced_at: string | null
  last_error: string | null
}

export interface SearchConsoleSite {
  site_url: string
  permission: string | null
  /** 홈페이지 주소를 포함하는 사이트 */
  recommended: boolean
}

export interface SearchConsoleSites {
  sites: SearchConsoleSite[]
  homepage_url: string
}

export const SEARCH_CONSOLE_KEY = ['search-console'] as const
const SITES_KEY = ['search-console', 'sites'] as const
// 콘텐츠 성과 화면 — 받은 숫자가 바뀌면 다시 읽는다
const METRICS_KEY = ['content-performance'] as const

export function useSearchConsoleStatus(enabled = true) {
  return useQuery({
    queryKey: SEARCH_CONSOLE_KEY,
    enabled,
    queryFn: async (): Promise<SearchConsoleStatus> => {
      const { data } = await api.get('/v1/search-console')
      return data.data
    },
    staleTime: 30 * 1000,
  })
}

export function useSearchConsoleSites(enabled: boolean) {
  return useQuery({
    queryKey: SITES_KEY,
    enabled,
    queryFn: async (): Promise<SearchConsoleSites> => {
      const { data } = await api.get('/v1/search-console/sites')
      return data.data
    },
    staleTime: 60 * 1000,
  })
}

/** 구글 동의 화면으로 이동 — 테스트에서 바꿔 끼운다 */
export const browser = {
  goTo: (url: string) => window.location.assign(url),
}

/** [구글로 연결] — 구글 동의 화면 주소를 받아 그리로 이동한다 */
export function useConnectSearchConsole() {
  return useMutation({
    mutationFn: async (): Promise<string> => {
      const { data } = await api.post('/v1/search-console/connect')
      return data.data.auth_url
    },
  })
}

export function useChooseSearchConsoleSite() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (siteUrl: string): Promise<SearchConsoleStatus> => {
      const { data } = await api.put('/v1/search-console/site', { site_url: siteUrl })
      return data.data
    },
    onSuccess: (status) => {
      qc.setQueryData(SEARCH_CONSOLE_KEY, status)
      void qc.invalidateQueries({ queryKey: METRICS_KEY })
    },
  })
}

export function useSyncSearchConsole() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (): Promise<number> => {
      const { data } = await api.post('/v1/search-console/sync')
      return data.data.saved
    },
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: SEARCH_CONSOLE_KEY })
      void qc.invalidateQueries({ queryKey: METRICS_KEY })
    },
  })
}

export function useDisconnectSearchConsole() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (): Promise<SearchConsoleStatus> => {
      const { data } = await api.delete('/v1/search-console')
      return data.data
    },
    onSuccess: (status) => {
      qc.setQueryData(SEARCH_CONSOLE_KEY, status)
      qc.removeQueries({ queryKey: SITES_KEY })
      void qc.invalidateQueries({ queryKey: METRICS_KEY })
    },
  })
}

/** 구글에서 돌아온 주소(`?search_console=…&reason=…`) → 안내 문구 */
export function callbackMessage(
  result: string | null,
  reason: string | null
): { ok: boolean; message: string } | null {
  if (result === 'connected') {
    return { ok: true, message: '구글 서치 콘솔을 연결했어요.' }
  }
  if (result !== 'error') return null
  const messages: Record<string, string> = {
    denied: '구글 연결을 취소했어요.',
    state: '연결 요청이 만료됐어요. 다시 [구글로 연결]을 눌러 주세요.',
    google: '구글에서 연결을 마치지 못했어요. 잠시 뒤 다시 시도해 주세요.',
  }
  return { ok: false, message: messages[reason ?? ''] ?? messages.google }
}
