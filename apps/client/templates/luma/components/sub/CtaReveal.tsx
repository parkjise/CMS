'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useDesignCanvas } from '@/lib/designCanvas'
import { useEditStore, selectEditingUi } from '@/lib/editStore'

/**
 * 예약 안내 띠 — 화면에 들어오면 사진이 천천히 작아지고 글이 올라온다 (목업 initSubCta).
 * 움직임 줄이기 · 편집 중에는 처음부터 다 보인다.
 */
export function CtaReveal({ sectionId, labelledBy, children }: { sectionId: string; labelledBy: string; children: ReactNode }) {
  const ref = useRef<HTMLElement>(null)
  // 스튜디오 캔버스에서도 처음부터 보인다 (고치는 곳)
  const inCanvas = useDesignCanvas((s) => s.active)
  const editing = useEditStore(selectEditingUi) || inCanvas
  const [state, setState] = useState<'idle' | 'waiting' | 'active'>('idle')
  useEffect(() => {
    const el = ref.current
    if (!el || editing || !('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    setState('waiting')
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setState('active')
          observer.disconnect()
        }
      },
      { threshold: window.matchMedia('(max-width: 640px)').matches ? 0.2 : 0.35 },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [editing])
  const animated = !editing && state !== 'idle'
  const cls = ['luma-sub-bottom-cta', animated && 'is-animated', animated && state === 'active' && 'is-active'].filter(Boolean).join(' ')
  return (
    <section ref={ref} data-section-root={sectionId} className={cls} aria-labelledby={labelledBy} onFocus={() => state === 'waiting' && setState('active')}>
      {children}
    </section>
  )
}
