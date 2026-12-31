'use client'

import { useEffect, useRef, useState } from 'react'
import { type DesignMessage, type DesignTarget, designMessage, editKindOf, parseDesignMessage, sameTarget } from '@/lib/designBridge'
import { DRAG_THRESHOLD, overlapsOther } from '@/lib/floatingDrag'
import {
  ARRANGE_ACTIONS,
  type ArrangeAction,
  arrangeMoves,
  type Guide,
  isMobileWidth,
  groupFieldsOf,
  parseTranslate,
  placeMove,
  type Rect,
} from '@/lib/fieldMove'

interface Props {
  /** 관리자가 고칠 수 있다고 알렸는지 (mode 'edit') */
  editable: boolean
  /** 고른 글 — 끌기는 조금 움직인 뒤에만 시작해 누르기 · 두 번 눌러 고치기와 섞이지 않는다 */
  selected: DesignTarget | null
  adminOrigin: string | null
  post: (msg: DesignMessage) => void
  /** 고르지 않은 글을 끌었을 때 — 캔버스 선택을 그 글로 (관리자에게도 알린다) */
  onSelect?: (target: DesignTarget) => void
  /** Shift 로 여러 개 고른 칸 (T-408a) — 그중 하나를 끌면 다 같이 움직인다 */
  multi?: { sectionId: string; fields: string[] } | null
}

/** 여러 칸을 같이 끌 때 한 칸 */
interface Member {
  el: HTMLElement
  field: string
  /** 지금 보이는 거리 (자동 간격 보정 포함) */
  start: { x: number; y: number }
  /** 자동 간격 보정 (T-408b) — 저장할 거리는 start − 보정 */
  fit: { x: number; y: number }
}

const px = (v: string) => {
  const n = Number.parseFloat(v)
  return Number.isFinite(n) ? Math.round(n) : 0
}
/** 자동 간격 묶음 보정 — GroupFit 이 단 --group-x · y */
const groupFitOf = (el: HTMLElement) => {
  const style = getComputedStyle(el)
  return { x: px(style.getPropertyValue('--group-x')), y: px(style.getPropertyValue('--group-y')) }
}

interface Dragging {
  el: HTMLElement
  target: DesignTarget
  px: number
  py: number
  start: { x: number; y: number }
  base: Rect
  section: Rect
  others: Rect[]
  moved: boolean
  last: { x: number; y: number }
  /** 여러 개를 같이 끌면 — 그 칸들 (base 는 전체 틀, start 는 0) */
  members?: Member[]
}

const MOVING = 'data-design-moving'
/** 선택자 안 값 — 섹션 id · 칸 경로라 따옴표 · 역슬래시만 뺀다 */
const q = (v: string) => v.replace(/["\\]/g, '')

const rectOf = (el: Element): Rect => {
  const r = el.getBoundingClientRect()
  return { left: r.left, top: r.top, width: r.width, height: r.height }
}

/** 지금 옮겨진 거리 — 계산된 translate (휴대폰 자동 축소도 px 로 풀려 있다) */
export const currentOffset = (el: HTMLElement): { x: number; y: number } => parseTranslate(getComputedStyle(el).translate)

const fieldElement = (doc: Document, target: DesignTarget): HTMLElement | null =>
  target.field
    ? doc.querySelector<HTMLElement>(
        `[data-section-id="${q(target.sectionId)}"][data-field="${q(target.field)}"]`,
      )
    : null

/** 섹션 상자 — 코드형 바깥 요소, 테마형 감싸개 */
const sectionOf = (el: HTMLElement, sectionId: string): Element | null =>
  el.closest(`[data-section-root="${q(sectionId)}"], [data-section-wrapper="${q(sectionId)}"]`)

/** 끌기 준비 — 원래 자리 상자 · 섹션 · 같은 섹션 다른 글 */
function prepare(el: HTMLElement, target: DesignTarget) {
  const section = sectionOf(el, target.sectionId)
  if (!section) return null
  const start = currentOffset(el)
  const now = rectOf(el)
  const base = { ...now, left: now.left - start.x, top: now.top - start.y }
  const others = Array.from(section.querySelectorAll<HTMLElement>('[data-field][data-section-id]'))
    .filter((o) => o !== el && !o.contains(el) && !el.contains(o))
    .map(rectOf)
    .filter((r) => r.width > 0 && r.height > 0)
  return { start, base, section: rectOf(section), others }
}

/** 여러 개 고른 칸 중 옮길 수 있는 것 — 사진 · 얹은 요소 안 글은 빼고, 화면에 있는 것만 */
function movableMembers(doc: Document, sectionId: string, fields: string[]): Member[] {
  const out: Member[] = []
  for (const field of fields) {
    const el = fieldElement(doc, { sectionId, field })
    if (!el || el.closest('[data-placed]') || editKindOf(el)?.kind === 'image') continue
    const r = rectOf(el)
    if (r.width <= 0 && r.height <= 0) continue
    out.push({ el, field, start: currentOffset(el), fit: groupFitOf(el) })
  }
  return out
}

const unionRect = (rects: Rect[]): Rect => {
  const left = Math.min(...rects.map((r) => r.left))
  const top = Math.min(...rects.map((r) => r.top))
  const right = Math.max(...rects.map((r) => r.left + r.width))
  const bottom = Math.max(...rects.map((r) => r.top + r.height))
  return { left, top, width: right - left, height: bottom - top }
}

/** 여러 칸 함께 옮기기 준비 — 전체 틀을 한 상자처럼 (섹션 안에 머물고 다른 글 줄에 붙는다) */
function prepareGroup(doc: Document, sectionId: string, fields: string[]) {
  const members = movableMembers(doc, sectionId, fields)
  if (members.length < 2) return null
  const section = sectionOf(members[0].el, sectionId)
  if (!section) return null
  const inGroup = (o: HTMLElement) => members.some((m) => m.el === o || m.el.contains(o) || o.contains(m.el))
  const others = Array.from(section.querySelectorAll<HTMLElement>('[data-field][data-section-id]'))
    .filter((o) => !inGroup(o))
    .map(rectOf)
    .filter((r) => r.width > 0 && r.height > 0)
  return { members, base: unionRect(members.map((m) => rectOf(m.el))), section: rectOf(section), others }
}

const deviceNow = (): 'pc' | 'mobile' => (isMobileWidth(document.documentElement.clientWidth) ? 'mobile' : 'pc')

/**
 * 템플릿 안 글 · 버튼 끌어 옮기기 (T-384a, 스튜디오 기획 2장 2번) — 관리자가 켠 템플릿(올리바 먼저)에서만.
 * 고른 글을 끌면 섹션 안에서만 움직이고, 섹션 가운데 · 다른 글 줄에 오면 빨간 선으로 붙는다.
 * 끄는 동안 옮긴 거리를 보여 주고, 놓으면 거리를 관리자에 보내 초안에 저장한다.
 * 화살표 1px · Shift 10px. 사진은 옮기지 않는다.
 */
export function FieldMoveDrag({ editable, selected, adminOrigin, post, onSelect, multi = null }: Props) {
  const multiRef = useRef(multi)
  multiRef.current = multi
  const onSelectRef = useRef(onSelect)
  onSelectRef.current = onSelect
  const [on, setOn] = useState(false)
  const [view, setView] = useState<{ box: Rect; x: number; y: number; guides: Guide[]; overlap: boolean } | null>(null)
  const selectedRef = useRef(selected)
  selectedRef.current = selected
  const active = editable && on

  // 관리자가 켜고 끈다 · 저장된 모양이 오면 끄는 동안 붙인 자리를 뗀다
  useEffect(() => {
    if (!adminOrigin) return
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== adminOrigin) return
      const msg = parseDesignMessage(e.data)
      if (msg?.type === 'move') setOn(msg.value === 'on')
      // 줄 맞추기 · 같은 간격 (T-408a) — 지금 상자로 재서 옮긴 거리를 한 번에 돌려보낸다
      if (msg?.type === 'arrange' && msg.sectionId && msg.value) {
        let req: { fields?: unknown; action?: unknown; gap?: unknown } = {}
        try {
          req = JSON.parse(msg.value)
        } catch {
          return
        }
        const fields = Array.isArray(req.fields) ? req.fields.filter((f): f is string => typeof f === 'string').slice(0, 50) : []
        if (typeof req.action !== 'string' || !ARRANGE_ACTIONS.has(req.action)) return
        const action = req.action as ArrangeAction
        const members = movableMembers(document, msg.sectionId, fields)
        const moves = arrangeMoves(
          members.map((m) => ({ field: m.field, rect: rectOf(m.el), offset: { x: m.start.x - m.fit.x, y: m.start.y - m.fit.y } })),
          action,
          typeof req.gap === 'number' ? req.gap : undefined,
        )
        for (const m of moves) {
          const member = members.find((x) => x.field === m.field)
          if (member) {
            member.el.setAttribute(MOVING, '')
            member.el.style.setProperty('translate', `${m.x + member.fit.x}px ${m.y + member.fit.y}px`, 'important')
          }
        }
        post(designMessage('moves', msg.sectionId, null, { value: JSON.stringify({ device: deviceNow(), action, moves }) }))
      }
      if (msg?.type === 'style' && msg.sectionId) {
        document
          .querySelectorAll<HTMLElement>(`[${MOVING}][data-section-id="${q(msg.sectionId)}"]`)
          .forEach((el) => {
            el.style.removeProperty('translate')
            el.removeAttribute(MOVING)
          })
      }
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [adminOrigin, post])

  useEffect(() => {
    if (!active) return
    let drag: Dragging | null = null

    const send = (target: DesignTarget, x: number, y: number) =>
      post(designMessage('move', target.sectionId, target.field, { value: JSON.stringify({ x, y, device: deviceNow() }) }))

    const hold = (el: HTMLElement, x: number, y: number) => {
      el.setAttribute(MOVING, '')
      el.style.setProperty('translate', `${x}px ${y}px`, 'important')
    }
    const sendMany = (sectionId: string, members: Member[], dx: number, dy: number) =>
      post(
        designMessage('moves', sectionId, null, {
          value: JSON.stringify({
            device: deviceNow(),
            action: 'drag',
            moves: members.map((m) => ({ field: m.field, x: m.start.x - m.fit.x + dx, y: m.start.y - m.fit.y + dy })),
          }),
        }),
      )
    /** 누른 칸이 여러 개 고른 것 중 하나면 그 묶음 */
    const groupOf = (sectionId: string, field: string, el: HTMLElement | null) => {
      const m = multiRef.current
      if (m && m.sectionId === sectionId && m.fields.length > 1 && m.fields.includes(field)) return m
      // 자동 간격 묶음 안 칸 — 묶음 전체 (T-408b)
      const fields = el ? groupFieldsOf(document, el, sectionId) : []
      return fields.length > 1 ? { sectionId, fields } : null
    }

    const onDown = (e: PointerEvent) => {
      if (e.button !== 0) return
      const el = (e.target as Element | null)?.closest<HTMLElement>('[data-field][data-section-id]')
      // 섹션 위에 얹은 요소 안 글은 상자째 옮긴다 (PlacedDrag, T-384b)
      if (!el || el.closest('[data-design-editing], [data-placed]')) return
      if (editKindOf(el)?.kind === 'image') return
      // 먼저 고르지 않아도 바로 잡아 끈다 (목업 — 피그마처럼). 끌고 나면 그 글을 고른다
      const sectionId = el.getAttribute('data-section-id')
      const field = el.getAttribute('data-field')
      if (!sectionId || !field) return
      const target: DesignTarget = { sectionId, field }
      // 여러 개 고른 것 중 하나 — 다 같이 (T-408a)
      const group = groupOf(sectionId, field, el)
      const many = group ? prepareGroup(document, sectionId, group.fields) : null
      if (many) {
        const { members, ...box } = many
        drag = { el, target, px: e.clientX, py: e.clientY, ...box, start: { x: 0, y: 0 }, members, moved: false, last: { x: 0, y: 0 } }
        return
      }
      const ready = prepare(el, target)
      if (!ready) return
      drag = { el, target, px: e.clientX, py: e.clientY, ...ready, moved: false, last: ready.start }
    }

    const onMove = (e: PointerEvent) => {
      if (!drag) return
      const dx = e.clientX - drag.px
      const dy = e.clientY - drag.py
      if (!drag.moved && Math.hypot(dx, dy) < DRAG_THRESHOLD) return
      if (!drag.moved) {
        // 끄는 동안 글자가 파랗게 잡히지 않게
        document.documentElement.style.userSelect = 'none'
        window.getSelection()?.removeAllRanges()
      }
      drag.moved = true
      e.preventDefault()
      const next = placeMove(drag.base, drag.section, drag.others, drag.start.x + dx, drag.start.y + dy)
      drag.last = { x: next.x, y: next.y }
      if (drag.members) for (const m of drag.members) hold(m.el, m.start.x + next.x, m.start.y + next.y)
      else hold(drag.el, next.x, next.y)
      const box = { ...drag.base, left: drag.base.left + next.x, top: drag.base.top + next.y }
      // 다른 글과 겹치면 빨갛게 알린다 (기획 2장 5번 — 놓는 것은 막지 않고 고객이 보고 정한다)
      setView({ box, x: next.x, y: next.y, guides: next.guides, overlap: overlapsOther(box, drag.others) })
    }

    const onUp = () => {
      const done = drag
      drag = null
      if (!done?.moved) return
      document.documentElement.style.removeProperty('user-select')
      setView(null)
      // 손을 뗄 때 따라오는 click 이 아래쪽(섹션)을 고르지 않게 한 번 막고, 끈 글을 고른다
      const swallow = (ev: MouseEvent) => {
        ev.preventDefault()
        ev.stopPropagation()
      }
      window.addEventListener('click', swallow, { capture: true, once: true })
      window.setTimeout(() => window.removeEventListener('click', swallow, true), 300)
      if (done.members) {
        sendMany(done.target.sectionId, done.members, done.last.x, done.last.y)
        return
      }
      if (!sameTarget(selectedRef.current, done.target)) onSelectRef.current?.(done.target)
      send(done.target, done.last.x, done.last.y)
    }

    // 버튼 · 링크 글은 브라우저가 링크째 끌어 가며 포인터를 끊는다 — 고른 칸에서는 막는다
    const onDragStart = (e: DragEvent) => {
      const target = selectedRef.current
      const el = (e.target as Element | null)?.closest?.('[data-field][data-section-id]')
      if (drag || (target?.field && el?.getAttribute('data-section-id') === target.sectionId)) e.preventDefault()
    }

    // 화살표 1px · Shift 10px — 고른 글이 있고 글자를 고치는 중이 아닐 때
    const onKey = (e: KeyboardEvent) => {
      const target = selectedRef.current
      const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]
      if (!step || !target?.field || e.altKey || e.metaKey || e.ctrlKey) return
      if ((e.target as Element | null)?.closest?.('[data-design-editing], input, textarea, select')) return
      const size = e.shiftKey ? 10 : 1
      // 여러 개 고름 — 다 같이 (T-408a)
      const group = groupOf(target.sectionId, target.field, fieldElement(document, target))
      const many = group ? prepareGroup(document, target.sectionId, group.fields) : null
      if (many) {
        e.preventDefault()
        const next = placeMove(many.base, many.section, [], step[0] * size, step[1] * size)
        for (const m of many.members) hold(m.el, m.start.x + next.x, m.start.y + next.y)
        sendMany(target.sectionId, many.members, next.x, next.y)
        return
      }
      const el = fieldElement(document, target)
      if (!el || el.closest('[data-placed]') || editKindOf(el)?.kind === 'image') return
      const ready = prepare(el, target)
      if (!ready) return
      e.preventDefault()
      const next = placeMove(ready.base, ready.section, [], ready.start.x + step[0] * size, ready.start.y + step[1] * size)
      hold(el, next.x, next.y)
      send(target, next.x, next.y)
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
  }, [active, post])

  if (!active || !view) return null
  return (
    <>
      {view.guides.map((g) => (
        <div
          key={`${g.axis}-${g.pos}`}
          aria-hidden
          data-testid={`move-guide-${g.axis}`}
          className="pointer-events-none fixed z-[2147483646] bg-red-500"
          style={g.axis === 'x' ? { left: g.pos, top: 0, width: 1, height: '100vh' } : { top: g.pos, left: 0, height: 1, width: '100vw' }}
        />
      ))}
      {view.overlap && (
        <div
          aria-hidden
          data-testid="move-overlap"
          className="pointer-events-none fixed z-[2147483646] rounded-sm border-2 border-red-500"
          style={{ left: view.box.left - 2, top: view.box.top - 2, width: view.box.width + 4, height: view.box.height + 4 }}
        />
      )}
      <div
        aria-hidden
        data-testid="move-readout"
        className={`pointer-events-none fixed z-[2147483647] rounded px-1.5 py-0.5 text-[11px] font-medium text-white tabular-nums ${
          view.overlap ? 'bg-red-500' : 'bg-[#0d99ff]'
        }`}
        style={{ left: view.box.left, top: Math.max(0, view.box.top - 22) }}
      >
        X {view.x} · Y {view.y}
        {view.overlap && ' · 다른 글과 겹쳐요'}
      </div>
    </>
  )
}
