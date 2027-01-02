'use client'

import { useEffect } from 'react'
import { useDesignCanvas } from '@/lib/designCanvas'
import { selectEditingUi, useEditStore } from '@/lib/editStore'
import {
  MOBILE_QUERY,
  findMotion,
  findScenes,
  isMobileView,
  runScenes,
  sceneSignature,
} from '@/lib/sceneRunner'
import { readSceneScroll } from '@/lib/scrollScene'

/** 늦게 그려지는 섹션 · 페이지 이동 뒤 다시 살피는 간격 */
const RESCAN_MS = 300

/**
 * 스크롤 장면 · 페이지 전체 움직임을 켜고 끈다 (T-415).
 * 움직이는 것이 바뀔 때만 다시 만든다. 스튜디오 판 · 편집 모드 · 움직임 줄이기에서는 움직이지 않는다
 */
export function startScrollScenes(doc: Document): () => void {
  const view = doc.defaultView
  if (!view || view.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return () => {}
  let signature = ''
  let stop: () => void = () => {}
  let timer: number | undefined

  const scan = () => {
    const items = findScenes(doc)
    const motion = findMotion(doc)
    const next = sceneSignature(items, motion, isMobileView(view))
    if (next === signature) return
    stop()
    signature = next
    stop = next ? runScenes(doc, items, motion) : () => {}
  }
  scan()
  const mo = new view.MutationObserver(() => {
    view.clearTimeout(timer)
    timer = view.setTimeout(scan, RESCAN_MS)
  })
  mo.observe(doc.body, { childList: true, subtree: true })
  const media = view.matchMedia?.(MOBILE_QUERY)
  media?.addEventListener?.('change', scan)
  // 스튜디오 스크롤 장면 편집기(T-415b)의 작은 미리 보기 — 창 바깥(관리자)이 보낸 스크롤 위치(0~1)로
  const onMessage = (e: MessageEvent) => {
    if (e.source !== view.parent || view.parent === view) return
    const p = readSceneScroll(e.data)
    if (p === null) return
    const max = doc.documentElement.scrollHeight - view.innerHeight
    view.scrollTo({ top: Math.round(max * p), behavior: 'instant' as ScrollBehavior })
  }
  view.addEventListener('message', onMessage)
  return () => {
    view.removeEventListener('message', onMessage)
    mo.disconnect()
    view.clearTimeout(timer)
    media?.removeEventListener?.('change', scan)
    stop()
  }
}

export function ScrollScenes() {
  const inCanvas = useDesignCanvas((s) => s.active)
  const editing = useEditStore(selectEditingUi)
  useEffect(() => {
    if (inCanvas || editing) return
    return startScrollScenes(document)
  }, [inCanvas, editing])
  return null
}
