'use client'

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import {
  BUTTON_SIZES,
  BUTTON_SIZE_LABEL,
  type ButtonSize,
  PHOTO_RATIO_LABEL,
  type PhotoRatio,
  nearestRatio,
  pick,
  sizeAfterDrag,
} from '@/lib/basicBlock'
import { type Box, type DesignMessage, designMessage, targetElements } from '@/lib/designBridge'

interface Props {
  sectionId: string
  post: (msg: DesignMessage) => void
}

type Target =
  | { kind: 'button'; row: HTMLElement; el: HTMLElement }
  | { kind: 'image'; frame: HTMLElement }

/** 고른 섹션이 기본 블록이면 손잡이를 달 요소 — 버튼 줄의 마지막 버튼 · 이미지 틀 */
export function handleTarget(doc: Document, sectionId: string): Target | null {
  for (const el of targetElements(doc, { sectionId, field: null })) {
    const row = el.querySelector<HTMLElement>('[data-basic-button]')
    const last = row?.querySelector<HTMLElement>('.cb-button:last-of-type')
    if (row && last) return { kind: 'button', row, el: last }
    const frame = el.querySelector<HTMLElement>('[data-basic-image]')
    if (frame) return { kind: 'image', frame }
  }
  return null
}

const boxOfEl = (el: HTMLElement): Box => {
  const r = el.getBoundingClientRect()
  return { top: r.top, left: r.left, width: r.width, height: r.height }
}

/**
 * 기본 블록 손잡이 (T-378c, 스튜디오 기획 4장) — 버튼 오른쪽 손잡이를 좌우로 끌면 크기가 한 단계씩,
 * 사진 아래 손잡이를 위아래로 끌면 가까운 비율(16:9 · 4:3 · 1:1 · 3:4)에 붙는다. 끄는 동안 캔버스에서
 * 미리 바꾸고, 놓으면 관리자에게 칸 값을 보낸다(관리자가 저장하고 되돌리기 기록 · 다시 그리기).
 */
export function BasicHandles({ sectionId, post }: Props) {
  const [target, setTarget] = useState<Target | null>(null)
  const [box, setBox] = useState<Box | null>(null)
  const [hint, setHint] = useState<string | null>(null)
  const drag = useRef<{ x: number; y: number; start: string; value: string; width: number } | null>(
    null
  )

  useEffect(() => {
    let frame = 0
    const tick = () => {
      const next = handleTarget(document, sectionId)
      setTarget((prev) =>
        prev?.kind === next?.kind &&
        (prev?.kind === 'button'
          ? prev.el === (next as typeof prev).el
          : prev?.frame === (next as typeof prev)?.frame)
          ? prev
          : next
      )
      const el = next ? (next.kind === 'button' ? next.el : next.frame) : null
      const b = el ? boxOfEl(el) : null
      setBox((prev) =>
        prev &&
        b &&
        prev.top === b.top &&
        prev.left === b.left &&
        prev.width === b.width &&
        prev.height === b.height
          ? prev
          : b
      )
      frame = window.requestAnimationFrame(tick)
    }
    tick()
    return () => window.cancelAnimationFrame(frame)
  }, [sectionId])

  if (!target || !box) return null

  const start = (e: ReactPointerEvent<HTMLButtonElement>) => {
    e.preventDefault()
    e.stopPropagation()
    ;(e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId)
    const value =
      target.kind === 'button'
        ? pick(BUTTON_SIZES, target.row.dataset.size ?? '', 'md')
        : (target.frame.dataset.ratio ?? '4:3')
    drag.current = { x: e.clientX, y: e.clientY, start: value, value, width: box.width }
  }
  const move = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const d = drag.current
    if (!d) return
    if (target.kind === 'button') {
      const size = sizeAfterDrag(d.start as ButtonSize, e.clientX - d.x)
      d.value = size
      target.row.dataset.size = size
      setHint(BUTTON_SIZE_LABEL[size])
    } else {
      const height = Math.max(20, box.height + (e.clientY - d.y))
      const ratio = nearestRatio(d.width, height)
      d.value = ratio
      target.frame.dataset.ratio = ratio
      setHint(PHOTO_RATIO_LABEL[ratio])
    }
  }
  const end = () => {
    const d = drag.current
    drag.current = null
    setHint(null)
    if (!d || d.value === d.start) return
    const field = target.kind === 'button' ? 'button_size' : 'photo_ratio'
    post(designMessage('setting', sectionId, field, { value: d.value }))
  }

  const button = target.kind === 'button'
  const label = button ? '버튼 크기 바꾸기 (좌우로 끌기)' : '사진 비율 바꾸기 (위아래로 끌기)'
  const at = button
    ? { top: box.top + box.height / 2 - 12, left: box.left + box.width + 4 }
    : { top: box.top + box.height + 4, left: box.left + box.width / 2 - 12 }
  return (
    <>
      <button
        type="button"
        data-design-handle={button ? 'button-size' : 'photo-ratio'}
        aria-label={label}
        title={label}
        onPointerDown={start}
        onPointerMove={move}
        onPointerUp={end}
        onPointerCancel={end}
        className={`fixed z-[2147483647] flex h-6 w-6 items-center justify-center rounded-full border-2 border-white bg-blue-600 shadow ${
          button ? 'cursor-ew-resize' : 'cursor-ns-resize'
        }`}
        // 손잡이 자리는 요소마다 달라 계산한 값 그대로
        style={at}
      >
        <span aria-hidden className="text-[10px] leading-none text-white">
          {button ? '↔' : '↕'}
        </span>
      </button>
      {hint && (
        <div
          role="status"
          className="pointer-events-none fixed z-[2147483647] rounded bg-slate-900 px-2 py-1 text-xs text-white"
          style={{ top: at.top - 30, left: at.left - 20 }}
        >
          {hint}
        </div>
      )}
    </>
  )
}

export type { ButtonSize, PhotoRatio }
