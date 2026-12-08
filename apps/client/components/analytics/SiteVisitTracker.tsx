'use client'

import { useEffect } from 'react'
import { useClientAuthStore } from '@/lib/authStore'
import { flushEvents, setTrackingSite, track } from '@/lib/contentTracker'

interface SiteVisitTrackerProps {
  slug: string
  /** 화면 이름 — notice · b/{게시판} */
  siteKey: string
}

/**
 * 사이트 방문 수집 (T-297) — 테마형 게시판 · 공지 화면은 페이지가 아니라 콘텐츠 성과에는
 * 넣지 않고, 대시보드 · 분석 화면의 사이트 전체 방문 숫자에만 센다.
 * 사업체 계정으로 로그인한 사람(관리자 · 편집)은 세지 않는다 (ContentTracker 와 같다).
 */
const SiteVisitTracker = ({ slug, siteKey }: SiteVisitTrackerProps) => {
  const isInitialized = useClientAuthStore((s) => s.isInitialized)
  const isLoggedIn = useClientAuthStore((s) => s.isLoggedIn)
  const active = isInitialized && !isLoggedIn

  useEffect(() => {
    setTrackingSite(slug, active)
    if (!active) return undefined
    track({ type: 'view', kind: 'site', key: siteKey })
    const onHide = () => {
      if (document.visibilityState === 'hidden') flushEvents()
    }
    document.addEventListener('visibilitychange', onHide)
    return () => {
      document.removeEventListener('visibilitychange', onHide)
      flushEvents()
    }
  }, [slug, siteKey, active])

  return null
}

export default SiteVisitTracker
