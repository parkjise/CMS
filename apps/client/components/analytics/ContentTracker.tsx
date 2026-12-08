'use client'

import { useEffect } from 'react'
import { useClientAuthStore } from '@/lib/authStore'
import { clickEvent, flushEvents, setTrackingPage, track } from '@/lib/contentTracker'

interface ContentTrackerProps {
  slug: string
  pageKey: string
}

/**
 * 콘텐츠 성과 수집 (T-290, CM-09 ①) — 페이지 조회, 화면에 보인 콘텐츠 항목,
 * CTA · 콘텐츠 링크 클릭. 사업체 계정으로 로그인한 사람(관리자 · 편집)은 세지 않는다.
 */
const ContentTracker = ({ slug, pageKey }: ContentTrackerProps) => {
  const isInitialized = useClientAuthStore((s) => s.isInitialized)
  const isLoggedIn = useClientAuthStore((s) => s.isLoggedIn)
  const active = isInitialized && !isLoggedIn

  useEffect(() => {
    setTrackingPage(slug, pageKey, active)
    if (!active) return undefined
    track({ type: 'view', kind: 'page', key: pageKey })

    const onClick = (e: MouseEvent) => {
      const event = clickEvent(e.target instanceof Element ? e.target : null, pageKey)
      if (event) {
        track(event)
        flushEvents()
      }
    }
    document.addEventListener('click', onClick, true)

    const seen = new Set<string>()
    const observer =
      typeof IntersectionObserver === 'function'
        ? new IntersectionObserver(
            (entries) => {
              for (const entry of entries) {
                const id = entry.target.getAttribute('data-content-item')
                if (entry.isIntersecting && id && !seen.has(id)) {
                  seen.add(id)
                  track({ type: 'view', kind: 'content_item', key: id })
                  observer?.unobserve(entry.target)
                }
              }
            },
            { threshold: 0.5 }
          )
        : null
    const watch = (root: ParentNode) =>
      root.querySelectorAll('[data-content-item]').forEach((el) => observer?.observe(el))
    watch(document)
    // 콘텐츠 목록이 늦게 그려져도 — 새로 붙은 항목을 지켜본다
    const mutations =
      observer && typeof MutationObserver === 'function'
        ? new MutationObserver((records) => {
            for (const record of records)
              record.addedNodes.forEach((node) => {
                if (node instanceof Element) {
                  if (node.hasAttribute('data-content-item')) observer.observe(node)
                  watch(node)
                }
              })
          })
        : null
    mutations?.observe(document.body, { childList: true, subtree: true })

    const onHide = () => {
      if (document.visibilityState === 'hidden') flushEvents()
    }
    document.addEventListener('visibilitychange', onHide)
    return () => {
      document.removeEventListener('click', onClick, true)
      document.removeEventListener('visibilitychange', onHide)
      observer?.disconnect()
      mutations?.disconnect()
      flushEvents()
    }
  }, [slug, pageKey, active])

  return null
}

export default ContentTracker
