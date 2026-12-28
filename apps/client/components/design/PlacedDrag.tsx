'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { type DesignMessage, type DesignTarget, designMessage, parseDesignMessage } from '@/lib/designBridge'
import { DRAG_THRESHOLD } from '@/lib/floatingDrag'
import { isMobileWidth } from '@/lib/fieldMove'
import { type PlaceDraft, clampPlace, toPlaceBox } from '@/lib/placeBox'

interface Props {
  /** 관리자가 고칠 수 있다고 알렸는지 (mode 'edit') */
  editable: boolean
  /** 고른 블록 — 얹은 요소를 고르면 그 상자가 끌린다 */
  selected: DesignTarget | null
  adminOrigin: string | null
  post: (msg: DesignMessage) => void
}

type Mode = 'move' | 'width' | 'height'

interface Dragging {
  box: HTMLElement
  host: HTMLElement
  sectionId: string
  mode: Mode
  px: number
  py: number
  start: PlaceDraft
  others: PlaceDraft[]
  moved: boolean
  last: PlaceDraft
}

const HOLDING = 'data-design-placing'
const q = (v: string) => v.replace(/["\\]/g, '')

const boxOf = (doc: Document, sectionId: string): HTMLElement | null =>
  doc.querySelector<HTMLElement>(`[data-placed="${q(sectionId)}"]`)

/** 섹션 왼쪽 위 기준 상자 — offset 은 화면 맞춤(translate)을 빼고 잰다 */
const draftOf = (box: HTMLElement): PlaceDraft => ({
  left: box.offsetLeft,
  top: box.offsetTop,
  width: box.offsetWidth,
  height: box.offsetHeight,
})

const isImage = (box: HTMLElement) => Boolean(box.querySelector('[data-basic-image], .cb-image'))

const deviceNow = (): 'pc' | 'mobile' => (isMobileWidth(document.documentElement.clientWidth) ? 'mobile' : 'pc')

/** 끄는 동안 상자를 그 자리에 — 이 상자는 브라우저가 만든 것(PlacedLayer)이라 직접 단다 */
function hold(box: HTMLElement, d: PlaceDraft, mode: Mode) {
  box.setAttribute(HOLDING, '')
  box.style.setProperty('--place-fit-x', '0px')
  box.style.left = `${d.left}px`
  box.style.top = `${d.top}px`
  if (mode === 'width' || mode === 'move') box.style.width = `${d.width}px`
  if (mode === 'height') box.style.height = `${d.height}px`
}

function release(box: HTMLElement) {
  box.removeAttribute(HOLDING)
  for (const prop of ['left', 'top', 'width', 'height', '--place-fit-x']) box.style.removeProperty(prop)
}

/**
 * 섹션 위에 얹은 요소 끌기 · 폭 바꾸기 (T-384b, 스튜디오 기획 2장 2번) — 관리자가 켠 템플릿에서만.
 * 얹은 요소를 고르면 상자를 끌어 섹션 안에서 옮기고, 오른쪽 손잡이로 폭 · 이미지는 아래 손잡이로 높이.
 * 섹션 가운데 · 다른 얹은 요소 끝에 오면 빨간 선으로 붙는다. 놓으면 자리를 관리자에 보내 초안에 저장.
 * 화살표 1px · Shift 10px. 지우기 · 되돌리기는 스튜디오 단축키 그대로.
 */
export function PlacedDrag({ editable, selected, adminOrigin, post }: Props) {
  const [on, setOn] = useState(false)
  const [frame, setFrame] = useState<DOMRect | null>(null)
  const [view, setView] = useState<{ box: PlaceDraft; guides: { axis: 'x' | 'y'; pos: number }[]; host: DOMRect } | null>(null)
  const drag = useRef<Dragging | null>(null)
  const selectedRef = useRef(selected)
  selectedRef.current = selected
  const active = editable && on
  const pickedId = selected?.sectionId ?? null

  useEffect(() => {
    if (!adminOrigin) return
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== adminOrigin) return
      const msg = parseDesignMessage(e.data)
      if (msg?.type === 'move') setOn(msg.value === 'on')
      // 저장된 자리가 스타일시트로 오면 끄는 동안 붙인 값을 뗀다
      if (msg?.type === 'style' && msg.sectionId) {
        const box = boxOf(document, msg.sectionId)
        if (box?.hasAttribute(HOLDING)) release(box)
      }
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [adminOrigin])

  // 고른 얹은 요소 테두리 · 손잡이 자리 — 스크롤 · 크기가 바뀌면 다시 잰다
  const measure = useCallback(() => {
    const box = pickedId ? boxOf(document, pickedId) : null
    setFrame(box ? box.getBoundingClientRect() : null)
  }, [pickedId])

  useEffect(() => {
    if (!active) return
    measure()
    window.addEventListener('scroll', measure, true)
    window.addEventListener('resize', measure)
    return () => {
      window.removeEventListener('scroll', measure, true)
      window.removeEventListener('resize', measure)
    }
  }, [active, measure])

  const send = useCallback(
    (sectionId: string, box: HTMLElement, d: PlaceDraft, hostWidth: number) => {
      const device = deviceNow()
      const image = isImage(box)
      const place = toPlaceBox(d, hostWidth, device, { w: true, h: image && Boolean(box.style.height || box.dataset.placedH) })
      post(designMessage('place', sectionId, null, { value: JSON.stringify({ ...place, device }) }))
    },
    [post],
  )

  const begin = useCallback((e: PointerEvent | React.PointerEvent, sectionId: string, mode: Mode) => {
    const box = boxOf(document, sectionId)
    const host = box?.parentElement
    if (!box || !host) return false
    const start = draftOf(box)
    const others = Array.from(host.querySelectorAll<HTMLElement>(':scope > [data-placed]'))
      .filter((o) => o !== box)
      .map(draftOf)
    drag.current = { box, host, sectionId, mode, px: e.clientX, py: e.clientY, start, others, moved: false, last: start }
    return true
  }, [])

  useEffect(() => {
    if (!active) return
    const onDown = (e: PointerEvent) => {
      const target = selectedRef.current
      if (e.button !== 0 || !target) return
      const box = (e.target as Element | null)?.closest<HTMLElement>('[data-placed]')
      if (!box || box.getAttribute('data-placed') !== target.sectionId) return
      if ((e.target as Element).closest('[data-design-editing]')) return
      begin(e, target.sectionId, 'move')
    }
    const onMove = (e: PointerEvent) => {
      const d = drag.current
      if (!d) return
      const dx = e.clientX - d.px
      const dy = e.clientY - d.py
      if (!d.moved && Math.hypot(dx, dy) < DRAG_THRESHOLD) return
      if (!d.moved) {
        document.documentElement.style.userSelect = 'none'
        window.getSelection()?.removeAllRanges()
      }
      d.moved = true
      e.preventDefault()
      const raw: PlaceDraft =
        d.mode === 'move'
          ? { ...d.start, left: d.start.left + dx, top: d.start.top + dy }
          : d.mode === 'width'
            ? { ...d.start, width: Math.min(d.start.width + dx, d.host.clientWidth - d.start.left) }
            : { ...d.start, height: Math.max(16, d.start.height + dy) }
      const next = clampPlace(raw, d.host.clientWidth, d.mode === 'move' ? d.others : [])
      d.last = next.box
      if (d.mode === 'height') d.box.dataset.placedH = '1'
      hold(d.box, next.box, d.mode)
      setView({ box: next.box, guides: next.guides, host: d.host.getBoundingClientRect() })
      setFrame(d.box.getBoundingClientRect())
    }
    const onUp = () => {
      const d = drag.current
      drag.current = null
      if (!d?.moved) return
      document.documentElement.style.removeProperty('user-select')
      setView(null)
      send(d.sectionId, d.box, d.last, d.host.clientWidth)
    }
    // 얹은 버튼 · 이미지는 브라우저가 링크 · 그림째 끌어 가며 포인터를 끊는다 — 고른 상자에서는 막는다
    const onDragStart = (e: DragEvent) => {
      const target = selectedRef.current
      const box = (e.target as Element | null)?.closest?.('[data-placed]')
      if (drag.current || (target && box?.getAttribute('data-placed') === target.sectionId)) e.preventDefault()
    }
    const onKey = (e: KeyboardEvent) => {
      const target = selectedRef.current
      const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]
      if (!step || !target || e.altKey || e.metaKey || e.ctrlKey) return
      if ((e.target as Element | null)?.closest?.('[data-design-editing], input, textarea, select')) return
      const box = boxOf(document, target.sectionId)
      const host = box?.parentElement
      if (!box || !host) return
      e.preventDefault()
      const size = e.shiftKey ? 10 : 1
      const start = draftOf(box)
      const next = clampPlace({ ...start, left: start.left + step[0] * size, top: start.top + step[1] * size }, host.clientWidth, [])
      hold(box, next.box, 'move')
      send(target.sectionId, box, next.box, host.clientWidth)
    }
    document.addEventListener('pointerdown', onDown, true)
    document.addEventListener('pointermove', onMove, true)
    document.addEventListener('pointerup', onUp, true)
    document.addEventListener('pointercancel', onUp, true)
    document.addEventListener('dragstart', onDragStart, true)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown, true)
      document.removeEventListener('pointermove', onMove, true)
      document.removeEventListener('pointerup', onUp, true)
      document.removeEventListener('pointercancel', onUp, true)
      document.removeEventListener('dragstart', onDragStart, true)
      document.removeEventListener('keydown', onKey)
    }
  }, [active, begin, send])

  const box = pickedId && active ? boxOf(document, pickedId) : null
  if (!box || !frame) return null
  const image = isImage(box)
  const handle = (mode: Mode, style: React.CSSProperties, label: string) => (
    <div
      role="presentation"
      data-testid={`placed-handle-${mode}`}
      title={label}
      onPointerDown={(e) => {
        e.stopPropagation()
        e.preventDefault()
        if (pickedId) begin(e, pickedId, mode)
      }}
      className="fixed z-[2147483647] h-3 w-3 rounded-sm border-2 border-[#0d99ff] bg-white"
      style={style}
    />
  )
  return (
    <>
      <div
        aria-hidden
        data-testid="placed-frame"
        className="pointer-events-none fixed z-[2147483646] border border-dashed border-[#0d99ff]"
        style={{ left: frame.left, top: frame.top, width: frame.width, height: frame.height }}
      />
      {handle('width', { left: frame.right - 6, top: frame.top + frame.height / 2 - 6, cursor: 'ew-resize' }, '폭')}
      {image && handle('height', { left: frame.left + frame.width / 2 - 6, top: frame.bottom - 6, cursor: 'ns-resize' }, '높이')}
      {view?.guides.map((g) => (
        <div
          key={`${g.axis}-${g.pos}`}
          aria-hidden
          data-testid={`placed-guide-${g.axis}`}
          className="pointer-events-none fixed z-[2147483646] bg-red-500"
          style={
            g.axis === 'x'
              ? { left: view.host.left + g.pos, top: 0, width: 1, height: '100vh' }
              : { top: view.host.top + g.pos, left: 0, height: 1, width: '100vw' }
          }
        />
      ))}
      {view && (
        <div
          aria-hidden
          data-testid="placed-readout"
          className="pointer-events-none fixed z-[2147483647] rounded bg-[#0d99ff] px-1.5 py-0.5 text-[11px] font-medium text-white tabular-nums"
          style={{ left: frame.left, top: Math.max(0, frame.top - 22) }}
        >
          X {view.box.left} · Y {view.box.top} · W {view.box.width}
          {image ? ` · H ${view.box.height}` : ''}
        </div>
      )}
    </>
  )
}
