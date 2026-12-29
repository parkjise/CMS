'use client'

import { useEffect } from 'react'
import {
  BOARD_CSS,
  boardViewportHeight,
  eagerMedia,
  freezeViewportUnits,
  layoutKey,
  measureBoard,
  pinFixed,
  showSlide,
} from '@/lib/boardMode'
import {
  designAdminOrigins,
  designMessage,
  parseDesignMessage,
} from '@/lib/designBridge'

interface Props {
  /** 판 화면 높이 (주소 `vh`) — 없으면 폭으로 PC 900 · 휴대폰 844 */
  viewport?: string
  /** 메시지를 주고받을 관리자 주소 — 기본은 NEXT_PUBLIC_ADMIN_URL */
  adminUrl?: string
}

/** 다시 재는 간격 — 사진이 늦게 떠 높이가 바뀌는 것까지 모아서 한 번 */
const SETTLE_MS = 120
/** 화면이 계속 조금씩 바뀌어도(슬라이드 · 늦게 뜨는 사진) 이만큼 지나면 보낸다 */
const MAX_WAIT_MS = 400

/**
 * 디자인 판 모드 (T-405a) — 캔버스 연결(DesignBridge)과 함께, 주소에 `board=1` 이 있을 때만.
 * 화면 높이 단위 · 붙은 요소를 판에 맞게 고정하고, 섹션 · 칸 자리를 관리자에게 보낸다
 * (처음 · 크기 바뀜 · 다시 그림 · 사진 뜸 때마다, 바뀐 때만). 관리자가 보낸 슬라이드 장으로 바꾼다.
 * 방문자 화면 · 지금 스튜디오 캔버스 · 미리보기는 이 부품이 없으니 그대로다.
 */
export function BoardMode({ viewport, adminUrl = process.env.NEXT_PUBLIC_ADMIN_URL }: Props) {
  useEffect(() => {
    if (window.parent === window) return
    const allowed = designAdminOrigins(adminUrl)
    if (allowed.length === 0) return
    const vh = boardViewportHeight(viewport, window.innerWidth)
    const root = document.documentElement
    root.setAttribute('data-board-mode', '')
    const style = document.createElement('style')
    style.setAttribute('data-design-freeze', 'board')
    style.textContent = BOARD_CSS
    document.head.appendChild(style)

    const seen = new WeakSet<object>()
    let last = ''
    let timer: number | undefined
    let waitingSince: number | null = null
    const send = () => {
      waitingSince = null
      freezeViewportUnits(document, vh, seen)
      pinFixed(document, vh)
      eagerMedia(document)
      const layout = measureBoard(document, vh)
      const key = layoutKey(layout)
      if (key === last) return
      last = key
      const msg = designMessage('layout', null, null, { value: key })
      for (const origin of allowed) window.parent.postMessage(msg, origin)
    }
    const later = () => {
      window.clearTimeout(timer)
      const now = Date.now()
      waitingSince ??= now
      // 기다린 지 오래면 바로 — 계속 미뤄지지 않게
      timer = window.setTimeout(send, now - waitingSince >= MAX_WAIT_MS ? 0 : SETTLE_MS)
    }
    send()
    // 슬라이드 · 늦게 그려지는 부분이 자리 잡을 때까지 몇 번 더
    const early = [300, 1000, 2500].map((ms) => window.setTimeout(send, ms))

    const resize = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(later)
    resize?.observe(document.body)
    const mutation =
      typeof MutationObserver === 'undefined'
        ? null
        : new MutationObserver((records) => {
            // 편집 도구 덮개만 바뀐 것은 자리와 상관없다
            if (records.every((r) => (r.target as Element).closest?.('[data-board-ignore], [data-design-handle]'))) return
            later()
          })
    mutation?.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style', 'src'] })
    const onLoad = (e: Event) => {
      const tag = (e.target as Element | null)?.tagName
      if (tag === 'IMG' || tag === 'IFRAME' || tag === 'VIDEO') later()
    }
    document.addEventListener('load', onLoad, true)
    void document.fonts?.ready.then(later)

    const onMessage = (e: MessageEvent) => {
      if (!allowed.includes(e.origin)) return
      const msg = parseDesignMessage(e.data)
      if (msg?.type !== 'slide' || !msg.sectionId) return
      if (showSlide(document, msg.sectionId, Number(msg.value))) later()
    }
    window.addEventListener('message', onMessage)

    // 판 안은 스크롤이 없다 — 휠은 관리자에게 넘겨 판을 옮기거나(⌘ · Ctrl 이면) 확대한다 (T-405b)
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const scale = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? window.innerHeight : 1
      const value = JSON.stringify({
        dx: Math.round(e.deltaX * scale * 10) / 10,
        dy: Math.round(e.deltaY * scale * 10) / 10,
        x: Math.round(e.clientX),
        y: Math.round(e.clientY + window.scrollY),
        zoom: e.ctrlKey || e.metaKey,
      })
      const msg = designMessage('wheel', null, null, { value })
      for (const origin of allowed) window.parent.postMessage(msg, origin)
    }
    window.addEventListener('wheel', onWheel, { passive: false })

    return () => {
      window.clearTimeout(timer)
      for (const t of early) window.clearTimeout(t)
      resize?.disconnect()
      mutation?.disconnect()
      document.removeEventListener('load', onLoad, true)
      window.removeEventListener('message', onMessage)
      window.removeEventListener('wheel', onWheel)
      style.remove()
      root.removeAttribute('data-board-mode')
    }
  }, [viewport, adminUrl])

  return null
}
