'use client'

import { useCallback, useEffect, useState } from 'react'
import {
  type Box,
  type DesignMessage,
  type DesignTarget,
  designMessage,
  originOf,
  parseDesignMessage,
  resolveTarget,
  sameTarget,
  targetElements,
  unionBox,
} from '@/lib/designBridge'

interface Props {
  /** 미리보기 시간이 지나 그릴 수 없을 때 — 관리자 편집기가 새 주소로 다시 연다 */
  expired?: boolean
  /** 메시지를 주고받을 관리자 주소 — 기본은 NEXT_PUBLIC_ADMIN_URL */
  adminUrl?: string
}

const boxOf = (target: DesignTarget | null): Box | null =>
  target
    ? unionBox(targetElements(document, target).map((el) => el.getBoundingClientRect()))
    : null

/**
 * 디자인 편집기 캔버스 (T-269, PM-03) — 관리자 편집기 iframe 안에서만 동작한다.
 * 요소에 마우스를 올리면 테두리, 누르면 선택해 관리자 트리 · 속성 패널과 맞춘다.
 * 캔버스 안 링크 · 버튼 · 폼은 동작하지 않는다(누르면 선택).
 */
export function DesignBridge({ expired = false, adminUrl = process.env.NEXT_PUBLIC_ADMIN_URL }: Props) {
  const [hover, setHover] = useState<DesignTarget | null>(null)
  const [selected, setSelected] = useState<DesignTarget | null>(null)
  const [boxes, setBoxes] = useState<{ hover: Box | null; selected: Box | null }>({
    hover: null,
    selected: null,
  })

  const adminOrigin = originOf(adminUrl)
  const framed = typeof window !== 'undefined' && window.parent !== window

  const post = useCallback(
    (msg: DesignMessage) => {
      if (framed && adminOrigin) window.parent.postMessage(msg, adminOrigin)
    },
    [framed, adminOrigin],
  )

  useEffect(() => {
    if (!framed || !adminOrigin) return
    post(designMessage(expired ? 'expired' : 'ready'))
    if (expired) return

    const onClick = (e: MouseEvent) => {
      e.preventDefault()
      e.stopPropagation()
      const target = resolveTarget(e.target as Element | null)
      setSelected(target)
      post(designMessage('select', target?.sectionId ?? null, target?.field ?? null))
    }
    const block = (e: Event) => {
      e.preventDefault()
      e.stopPropagation()
    }
    const onOver = (e: MouseEvent) => setHover(resolveTarget(e.target as Element | null))
    const onLeave = () => setHover(null)
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== adminOrigin) return
      const msg = parseDesignMessage(e.data)
      if (msg?.type !== 'select') return
      const target = msg.sectionId ? { sectionId: msg.sectionId, field: msg.field } : null
      setSelected(target)
      if (target) {
        targetElements(document, target)[0]?.scrollIntoView({ block: 'center', behavior: 'smooth' })
      }
    }

    document.addEventListener('click', onClick, true)
    document.addEventListener('submit', block, true)
    document.addEventListener('auxclick', block, true)
    document.addEventListener('mouseover', onOver)
    document.documentElement.addEventListener('mouseleave', onLeave)
    window.addEventListener('message', onMessage)
    return () => {
      document.removeEventListener('click', onClick, true)
      document.removeEventListener('submit', block, true)
      document.removeEventListener('auxclick', block, true)
      document.removeEventListener('mouseover', onOver)
      document.documentElement.removeEventListener('mouseleave', onLeave)
      window.removeEventListener('message', onMessage)
    }
  }, [framed, adminOrigin, expired, post])

  // 테두리 위치 — 스크롤 · 크기 변경 · 이미지 로드에도 따라가게 매 프레임 확인
  useEffect(() => {
    if (!framed) return
    let frame = 0
    const tick = () => {
      setBoxes((prev) => {
        const next = {
          hover: sameTarget(hover, selected) ? null : boxOf(hover),
          selected: boxOf(selected),
        }
        return sameBox(prev.hover, next.hover) && sameBox(prev.selected, next.selected) ? prev : next
      })
      frame = window.requestAnimationFrame(tick)
    }
    tick()
    return () => window.cancelAnimationFrame(frame)
  }, [framed, hover, selected])

  if (!framed) return null
  return (
    <>
      {boxes.hover && <Outline box={boxes.hover} kind="hover" />}
      {boxes.selected && <Outline box={boxes.selected} kind="selected" />}
    </>
  )
}

const sameBox = (a: Box | null, b: Box | null) =>
  a === b ||
  (!!a && !!b && a.top === b.top && a.left === b.left && a.width === b.width && a.height === b.height)

function Outline({ box, kind }: { box: Box; kind: 'hover' | 'selected' }) {
  return (
    <div
      aria-hidden
      data-design-outline={kind}
      className={`pointer-events-none fixed z-[2147483646] rounded-sm ${
        kind === 'selected' ? 'outline outline-2 outline-blue-600' : 'outline-dashed outline-1 outline-blue-400'
      }`}
      // 위치는 요소마다 달라 계산한 값 그대로 (Tailwind 로 표현할 수 없는 값)
      style={{ top: box.top, left: box.left, width: box.width, height: box.height }}
    />
  )
}
