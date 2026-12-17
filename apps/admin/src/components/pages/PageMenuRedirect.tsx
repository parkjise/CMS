import { Navigate } from 'react-router'
import { HOME_PAGE, usePages } from '@/hooks/usePages'
import { adminPagePath, lastPageKey } from '@/lib/pageKey'
import { PageFallback } from '@/components/layout/PageFallback'

/**
 * 하위 메뉴 [디자인 편집] · [버전 관리] (T-338) — 마지막으로 연 페이지로, 없거나 지웠으면 홈으로.
 * 열린 화면 위 '페이지' 선택 칸으로 다른 페이지로 옮긴다.
 */
export function PageMenuRedirect({ suffix }: { suffix: '/design' | '/versions' }) {
  const { data, isError } = usePages()
  if (!data && !isError) return <PageFallback />
  const last = lastPageKey()
  const key = data?.pages.some((p) => p.page_key === last) ? last : HOME_PAGE
  return <Navigate to={adminPagePath(key, suffix)} replace />
}
