'use client'

import { useEffect, useState } from 'react'
import { type DesignMessage, designMessage } from '@/lib/designBridge'
import { DRAG_THRESHOLD, type DragBox, floatingElementOf, overlapsOther, snapBox } from '@/lib/floatingDrag'

interface Props {
  /** 고칠 수 있을 때만 끈다 — 보기 전용은 누르면 고르기만 */
  editable: boolean
  post: (msg: DesignMessage) => void
}

interface Dragging {
  el: HTMLElement
  key: string
  x: number
  y: number
  rect: DragBox
  others: DragBox[]
  moved: boolean
}

const rectOf = (el: Element): DragBox => {
  const r = el.getBoundingClientRect()
  return { left: r.left, top: r.top, width: r.width, height: r.height }
}

const viewport = () => ({ width: document.documentElement.clientWidth, height: window.innerHeight })

/**
 * 캔버스 안 떠 있는 요소 끌기 (T-380c, 스튜디오 기획 5.1) — 누르면 고르기, 끌면 옮기기.
 * 가장자리 8px 안이면 착 붙고, 다른 요소와 겹치면 빨간 테두리. 놓은 상자는 관리자에 보내고
 * 관리자가 초안에 저장한 뒤 캔버스를 다시 그린다.
 */
export function FloatingDrag({ editable, post }: Props) {
  const [box, setBox] = useState<{ box: DragBox; overlap: boolean } | null>(null)

  useEffect(() => {
    let drag: Dragging | null = null

    const onDown = (e: PointerEvent) => {
      if (e.button !== 0) return
      const el = floatingElementOf(e.target as Element | null, window)
      const key = el?.getAttribute('data-floating-key')
      if (!el || !key) return
      e.preventDefault()
      e.stopPropagation()
      const others = Array.from(document.querySelectorAll<HTMLElement>('[data-floating], [data-floating-key]'))
        .filter((o) => o !== el && !o.contains(el) && !el.contains(o) && getComputedStyle(o).position === 'fixed')
        .map(rectOf)
      drag = { el, key, x: e.clientX, y: e.clientY, rect: rectOf(el), others, moved: false }
    }

    const onMove = (e: PointerEvent) => {
      if (!drag || !editable) return
      const dx = e.clientX - drag.x
      const dy = e.clientY - drag.y
      if (!drag.moved && Math.hypot(dx, dy) < DRAG_THRESHOLD) return
      drag.moved = true
      e.preventDefault()
      const next = snapBox({ ...drag.rect, left: drag.rect.left + dx, top: drag.rect.top + dy }, viewport())
      drag.el.style.translate = `${next.left - drag.rect.left}px ${next.top - drag.rect.top}px`
      setBox({ box: next, overlap: overlapsOther(next, drag.others) })
    }

    const onUp = () => {
      const done = drag
      drag = null
      if (!done) return
      setBox(null)
      if (!done.moved) {
        post(designMessage('floating', null, done.key))
        return
      }
      const vp = viewport()
      const moved = snapBox(rectOf(done.el), vp)
      post(designMessage('floating', null, done.key, { value: JSON.stringify({ ...moved, vw: vp.width, vh: vp.height }) }))
    }

    document.addEventListener('pointerdown', onDown, true)
    document.addEventListener('pointermove', onMove, true)
    document.addEventListener('pointerup', onUp, true)
    return () => {
      document.removeEventListener('pointerdown', onDown, true)
      document.removeEventListener('pointermove', onMove, true)
      document.removeEventListener('pointerup', onUp, true)
    }
  }, [editable, post])

  if (!box) return null
  return (
    <div
      aria-hidden
      data-testid="floating-drag-box"
      data-overlap={box.overlap ? '' : undefined}
      className={`pointer-events-none fixed z-[2147483646] rounded-lg border-2 ${
        box.overlap ? 'border-red-500' : 'border-blue-500'
      }`}
      style={{ left: box.box.left - 3, top: box.box.top - 3, width: box.box.width + 6, height: box.box.height + 6 }}
    />
  )
}
