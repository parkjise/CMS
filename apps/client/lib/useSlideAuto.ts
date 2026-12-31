'use client'

import { type RefObject, useEffect, useRef } from 'react'
import { useDesignCanvas } from '@/lib/designCanvas'
import { selectEditingUi, useEditStore } from '@/lib/editStore'

/**
 * 템플릿 원래 슬라이드의 저절로 넘기기 (T-411c) — 몇 초마다 `tick`.
 * 스튜디오 판 · 편집 모드 · 움직임 줄이기면 넘기지 않고, 마우스를 올리거나 안을 고르면 멈춘다.
 */
export function useSlideAuto(ref: RefObject<HTMLElement | null>, seconds: number, tick: () => void): void {
  const inCanvas = useDesignCanvas((s) => s.active)
  const editing = useEditStore(selectEditingUi)
  const tickRef = useRef(tick)
  tickRef.current = tick
  useEffect(() => {
    const el = ref.current
    if (!el || seconds <= 0 || inCanvas || editing) return
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    let paused = false
    const pause = () => {
      paused = true
    }
    const resume = () => {
      paused = false
    }
    const events = [
      ['mouseenter', pause],
      ['mouseleave', resume],
      ['focusin', pause],
      ['focusout', resume],
    ] as const
    for (const [name, fn] of events) el.addEventListener(name, fn)
    const timer = window.setInterval(() => {
      if (!paused && !document.hidden) tickRef.current()
    }, seconds * 1000)
    return () => {
      window.clearInterval(timer)
      for (const [name, fn] of events) el.removeEventListener(name, fn)
    }
  }, [ref, seconds, inCanvas, editing])
}
