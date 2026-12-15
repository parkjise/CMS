'use client'

import { useEffect } from 'react'
import { usePathname } from 'next/navigation'
import { useClientAuthStore } from '@/lib/authStore'

/** 미리보기(`/{slug}/preview`)는 초안 토큰으로 그리고 편집 UI 도 없어 로그인 확인이 필요 없다 */
export const isPreviewPath = (pathname: string | null) =>
  /^\/[^/]+\/preview(\/|$)/.test(pathname ?? '')

export function AuthInitializer({ tenantId = null }: { tenantId?: string | null }) {
  const initialize = useClientAuthStore((s) => s.initialize)
  const setSiteTenant = useClientAuthStore((s) => s.setSiteTenant)
  // 관리자 디자인 편집기 안 미리보기에서 토큰 갱신 요청(실패 시 401)을 보내지 않게 (T-320)
  const skip = isPreviewPath(usePathname())

  useEffect(() => {
    setSiteTenant(tenantId)
    if (!skip) initialize()
  }, [tenantId, setSiteTenant, initialize, skip])

  return null
}
