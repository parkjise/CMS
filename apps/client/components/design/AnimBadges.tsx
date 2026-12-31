'use client'

import { useEffect, useState } from 'react'
import { parseDesignMessage } from '@/lib/designBridge'
import { findAnimated } from './FieldAnim'
import { ownMark } from '@/lib/fieldAnim'

interface Badge {
  top: number
  left: number
  width: number
  kind: 'enter' | 'scroll' | 'hover'
  height: number
}

const same = (a: Badge[], b: Badge[]) =>
  a.length === b.length &&
  a.every(
    (x, i) =>
      x.top === b[i].top && x.left === b[i].left && x.width === b[i].width && x.kind === b[i].kind
  )

/**
 * 판의 애니메이션 · 마우스 올렸을 때 표시 (T-409b · T-410, 목업) — 판에서는 움직이지 않고 효과가 달린 요소 오른쪽 위에 ✦(나타날 때) ·
 * ↕(스크롤에 맞춰). 고를 수 없는 표시라 클릭은 그 아래 요소로 간다.
 * 달린 요소는 처음 · 관리자가 디자인을 보낼 때 · 다시 그려질 때 다시 찾고, 자리는 매 화면 따라간다.
 */
export function AnimBadges({ zoom = 1 }: { zoom?: number }) {
  const [items, setItems] = useState<{ el: HTMLElement; kind: Badge['kind'] }[]>([])
  const [badges, setBadges] = useState<Badge[]>([])

  useEffect(() => {
    let frame = 0
    let timer: number | undefined
    const find = () => {
      const next: { el: HTMLElement; kind: Badge['kind'] }[] = findAnimated(document).map(
        ({ el, anim }) => ({
          el,
          kind: anim.kind,
        })
      )
      // 마우스 올렸을 때 모양 (T-410) — 아래에 "↖ 올리면 바뀜"
      for (const el of Array.from(
        document.querySelectorAll<HTMLElement>('[data-section-id][data-field]')
      )) {
        if (ownMark(el, '--cms-hover')) next.push({ el, kind: 'hover' })
      }
      setItems((prev) =>
        prev.length === next.length &&
        prev.every((x, i) => x.el === next[i].el && x.kind === next[i].kind)
          ? prev
          : next
      )
    }
    find()
    const later = () => {
      window.clearTimeout(timer)
      timer = window.setTimeout(find, 150)
    }
    const onMessage = (e: MessageEvent) => {
      if (parseDesignMessage(e.data)?.type !== 'style') return
      window.cancelAnimationFrame(frame)
      frame = window.requestAnimationFrame(find)
    }
    window.addEventListener('message', onMessage)
    const mo = new MutationObserver(later)
    mo.observe(document.body, { childList: true, subtree: true })
    return () => {
      window.cancelAnimationFrame(frame)
      window.clearTimeout(timer)
      window.removeEventListener('message', onMessage)
      mo.disconnect()
    }
  }, [])

  useEffect(() => {
    if (!items.length) {
      setBadges([])
      return
    }
    let frame = 0
    const tick = () => {
      const next = items
        .filter(({ el }) => el.isConnected)
        .map(({ el, kind }) => {
          const r = el.getBoundingClientRect()
          return {
            top: Math.round(r.top),
            left: Math.round(r.left),
            width: Math.round(r.width),
            height: Math.round(r.height),
            kind,
          }
        })
        .filter((b) => b.width > 0)
      setBadges((prev) => (same(prev, next) ? prev : next))
      frame = window.requestAnimationFrame(tick)
    }
    tick()
    return () => window.cancelAnimationFrame(frame)
  }, [items])

  const k = 1 / zoom
  return (
    <>
      {badges.map((b, i) =>
        b.kind === 'hover' ? (
          // 마우스 올렸을 때 (T-410, 목업) — 요소 아래 오른쪽 파란 표시
          <span
            key={i}
            aria-hidden
            data-design-hover=""
            title="마우스를 올리면 모양이 바뀌어요"
            className="pointer-events-none fixed z-[2147483644] whitespace-nowrap rounded bg-[#0d99ff] px-1 py-0.5 text-[10px] font-semibold leading-none text-white shadow"
            // 자리 · 크기는 요소 · 확대 비율마다 계산한 값 (Tailwind 로 표현할 수 없는 값)
            style={{
              top: b.top + b.height + 2 * k,
              left: b.left + b.width,
              transform: `translateX(-100%) scale(${k})`,
              transformOrigin: 'top right',
            }}
          >
            ↖ 올리면 바뀜
          </span>
        ) : (
          <span
            key={i}
            aria-hidden
            data-design-anim={b.kind}
            title={b.kind === 'scroll' ? '스크롤에 맞춰 움직여요' : '나타날 때 움직여요'}
            className="pointer-events-none fixed z-[2147483644] grid h-4 min-w-4 place-items-center rounded bg-[#7c3aed] px-1 text-[10px] font-semibold leading-none text-white shadow"
            // 자리 · 크기는 요소 · 확대 비율마다 계산한 값 (Tailwind 로 표현할 수 없는 값)
            style={{
              top: b.top + 2 * k,
              left: b.left + b.width - 2 * k,
              transform: `translateX(-100%) scale(${k})`,
              transformOrigin: 'top right',
            }}
          >
            {b.kind === 'scroll' ? '↕' : '✦'}
          </span>
        )
      )}
    </>
  )
}
