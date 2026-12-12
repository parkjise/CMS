'use client'

import { useEffect } from 'react'

/**
 * 미리보기 배너 높이를 `--preview-bar-h` 로 알린다 (T-317).
 * 화면 맨 위에 고정되는 템플릿 헤더(oliva 등)가 배너를 가리지 않게 그만큼 내려온다.
 */
export function PreviewBarHeight({ targetId }: { targetId: string }) {
  useEffect(() => {
    const bar = document.getElementById(targetId)
    if (!bar) return
    const root = document.documentElement
    const apply = () => root.style.setProperty('--preview-bar-h', `${bar.offsetHeight}px`)
    apply()
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(apply)
    observer?.observe(bar)
    return () => {
      observer?.disconnect()
      root.style.removeProperty('--preview-bar-h')
    }
  }, [targetId])
  return null
}
