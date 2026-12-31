'use client'

import { useEffect, useState } from 'react'
import { type DesignTarget, parseCardField, targetElements } from '@/lib/designBridge'

interface Rect {
  top: number
  left: number
  width: number
  height: number
}

const same = (a: Rect[], b: Rect[]) =>
  a.length === b.length &&
  a.every(
    (x, i) =>
      x.top === b[i].top &&
      x.left === b[i].left &&
      x.width === b[i].width &&
      x.height === b[i].height
  )

/**
 * 카드 묶음 · 카드 하나를 골랐을 때 (T-411b, 목업 also) — 같은 묶음의 다른 카드에 파란 점선.
 * 고를 수 없는 표시 (pointer-events none), 자리는 매 화면 따라간다.
 */
export function CardOutlines({
  selected,
  zoom = 1,
}: {
  selected: DesignTarget | null
  zoom?: number
}) {
  const [rects, setRects] = useState<Rect[]>([])
  const pick = parseCardField(selected?.field)
  const sectionId = selected?.sectionId ?? null
  useEffect(() => {
    if (pick === null || !sectionId) {
      setRects([])
      return
    }
    let frame = 0
    const tick = () => {
      const grids = targetElements(document, { sectionId, field: '@cards' })
      const next = grids
        .flatMap((g) => Array.from(g.children).filter((_, i) => i !== pick))
        .map((el) => el.getBoundingClientRect())
        .filter((r) => r.width > 0 && r.height > 0)
        .map((r) => ({
          top: Math.round(r.top),
          left: Math.round(r.left),
          width: Math.round(r.width),
          height: Math.round(r.height),
        }))
      setRects((prev) => (same(prev, next) ? prev : next))
      frame = window.requestAnimationFrame(tick)
    }
    tick()
    return () => window.cancelAnimationFrame(frame)
  }, [pick, sectionId])
  const line = Math.max(1, 1.5 / zoom)
  return (
    <>
      {rects.map((r, i) => (
        <div
          key={i}
          aria-hidden
          data-design-card-also=""
          className="pointer-events-none fixed z-[2147483643] border-dashed border-[#049cff]"
          // 자리 · 굵기는 카드 · 확대 비율마다 계산한 값 (Tailwind 로 표현할 수 없는 값)
          style={{ top: r.top, left: r.left, width: r.width, height: r.height, borderWidth: line }}
        />
      ))}
    </>
  )
}
