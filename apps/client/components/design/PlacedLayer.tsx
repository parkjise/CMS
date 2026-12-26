'use client'

import { type ReactNode, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { isMobileWidth } from '@/lib/fieldMove'
import { hostSelector, placedMinHeight, placeFitX } from '@/lib/placeBox'

interface PlacedLayerProps {
  childId: string
  parentId: string
  children: ReactNode
}

const TAG_ID = 'cms-placed-host'
/** 상위 섹션마다 늘릴 높이 — 같은 섹션에 얹은 요소들이 함께 쓴다 */
const heights = new Map<string, number>()

/** 늘린 높이 스타일시트 — 머리(head)에 하나. 화면 그리기(하이드레이션)한 섹션 마크업은 건드리지 않는다 */
function writeHeights(doc: Document) {
  let tag = doc.getElementById(TAG_ID) as HTMLStyleElement | null
  if (!tag) {
    tag = doc.createElement('style')
    tag.id = TAG_ID
    doc.head.appendChild(tag)
  }
  const css = Array.from(heights)
    .filter(([, h]) => h > 0)
    .map(([id, h]) => `${hostSelector(id)}{min-height:${h}px}`)
    .join('')
  if (tag.textContent !== css) tag.textContent = css
}

/** 같은 상위 섹션에 얹은 요소 아래 끝으로 섹션 높이를 다시 잰다 */
export function measureHost(host: Element, parentId: string, doc: Document = document) {
  // 템플릿이 정한 높이(예: 루마 메인 비주얼 화면 가득)를 덮지 않게 — 늘린 높이를 잠깐 끄고 원래
  // 높이를 잰 뒤, 얹은 요소가 그보다 내려갈 때만 늘린다 (T-384c). 그리기 전이라 깜박이지 않는다
  const sheet = (doc.getElementById(TAG_ID) as HTMLStyleElement | null)?.sheet
  if (sheet) sheet.disabled = true
  const rect = host.getBoundingClientRect()
  if (sheet) sheet.disabled = false
  const bottoms = Array.from(host.querySelectorAll(`[data-placed-parent="${parentId}"]`)).map(
    (el) => el.getBoundingClientRect().bottom - rect.top,
  )
  heights.set(parentId, placedMinHeight(bottoms, rect.height))
  writeHeights(doc)
}

/** 휴대폰에서 섹션 밖으로 나간 요소를 안으로 당긴다 — 이 상자는 브라우저가 만든 것이라 직접 단다 */
export function fitPlaced(box: HTMLElement, host: Element, width: number) {
  box.style.removeProperty('--place-fit-x')
  if (!isMobileWidth(width)) return
  const h = host.getBoundingClientRect()
  const r = box.getBoundingClientRect()
  const fit = placeFitX(r.left - h.left, r.width, h.width)
  if (fit) box.style.setProperty('--place-fit-x', `${fit}px`)
}

/**
 * 섹션 위에 얹은 요소 (T-384b) — 홈페이지가 그린 뒤 상위 섹션 상자 안에 넣는다. 자리 CSS 는
 * 서버가 `placeCss` 로 함께 보낸다. 상위 섹션이 없으면(숨김 · 다른 템플릿) 그리지 않는다.
 */
export function PlacedLayer({ childId, parentId, children }: PlacedLayerProps) {
  const [host, setHost] = useState<Element | null>(null)
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    setHost(document.querySelector(hostSelector(parentId)))
  }, [parentId])

  useEffect(() => {
    const el = box.current
    if (!host || !el) return
    let frame = 0
    const update = () => {
      window.cancelAnimationFrame(frame)
      frame = window.requestAnimationFrame(() => {
        fitPlaced(el, host, document.documentElement.clientWidth)
        measureHost(host, parentId)
      })
    }
    update()
    window.addEventListener('resize', update)
    void document.fonts?.ready.then(update)
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(update)
    observer?.observe(el)
    return () => {
      window.cancelAnimationFrame(frame)
      window.removeEventListener('resize', update)
      observer?.disconnect()
      measureHost(host, parentId)
    }
  }, [host, parentId])

  if (!host) return null
  return createPortal(
    <div ref={box} data-placed={childId} data-placed-parent={parentId}>
      {children}
    </div>,
    host,
  )
}
