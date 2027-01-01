'use client'

import { AnimBadges } from './AnimBadges'
import { SLIDE_SHOW_EVENT } from '@/lib/cardSlide'
import { CardOutlines } from './CardOutlines'
import { CANVAS_ATTR, HOVER_ON } from '@/lib/fieldHover'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { freezeCanvas, revealSlide } from '@/lib/canvasFreeze'
import { FieldMoveDrag } from '@/components/design/FieldMoveDrag'
import { groupFieldsOf } from '@/lib/fieldMove'
import { PlacedDrag } from '@/components/design/PlacedDrag'
import { livePlaceCss } from '@/lib/placeBox'
import { FloatingDrag } from '@/components/design/FloatingDrag'
import { useDesignCanvas } from '@/lib/designCanvas'
import { sectionStyleCss } from '@/lib/widgetStyle'
import { BasicHandles } from './BasicHandles'
import { applySavedStyles, measureLooks } from '@/lib/boardLooks'
import {
  applyLiveStyle,
  insertSlots,
  type InsertSlot,
  LOCKED_LABEL,
  LOCKED_NAME,
  type LockedArea,
  lockedAreaOf,
  nearestSlot,
  rendererOf,
  templatePalette,
  topSections,
  type Box,
  distanceLines,
  type DesignMessage,
  type DesignTarget,
  designKeyOf,
  designMessage,
  editKindOf,
  imageAt,
  editedValue,
  withStoredHrefs,
  designAdminOrigins,
  originOf,
  parentOrigin,
  pickAdminOrigin,
  parseDesignMessage,
  reviewIdsOf,
  safeCanvasPath,
  targetKindLabel,
  pickTarget,
  CARDS_FIELD,
  cardOf,
  parseCardField,
  sliderOf,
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
 * 관리자가 고칠 수 있다고 알리면(mode 'edit', T-270) 두 번 눌러 글자는 그 자리에서 고치고
 * (Enter · 바깥 누름 = 저장, Esc = 취소, 여러 줄 칸은 Shift+Enter 줄바꿈),
 * 사진 · 버튼은 관리자에게 바꾸기 창을 열어 달라고 보낸다.
 */
/** 판이 준비된 뒤 글자 모양을 재기까지 (T-414b) — 글꼴 · 늦게 붙는 스타일을 기다린다 */
const LOOKS_DELAY_MS = 900

export function DesignBridge({ expired = false, adminUrl = process.env.NEXT_PUBLIC_ADMIN_URL }: Props) {
  const [hover, setHover] = useState<DesignTarget | null>(null)
  const [selected, setSelected] = useState<DesignTarget | null>(null)
  // 누를 때 지금 고른 것 (카드 묶음 → 카드 하나, T-411b) — 이벤트 처리기는 한 번만 단다
  const selectedRef = useRef<DesignTarget | null>(null)
  selectedRef.current = selected
  const [boxes, setBoxes] = useState<{
    hover: Box | null
    selected: Box | null
    /** 고른 칸이 든 섹션 — Option 거리의 기준 (마우스 밑에 다른 것이 없을 때, T-407) */
    section: Box | null
    flash: Box | null
    review: Box[]
    /** Shift 로 여러 개 고른 칸들과 전체 틀 (T-408a) */
    multi: Box[]
    multiAll: Box | null
    /** 고른 칸이 든 자동 간격 묶음 전체 틀 (T-408b) — 보라색 점선 */
    group: Box | null
  }>({
    hover: null,
    selected: null,
    section: null,
    flash: null,
    review: [],
    multi: [],
    multiAll: null,
    group: null,
  })
  // 고른 칸이 든 자동 간격 묶음의 칸들 (T-408b) — 고를 때 · 디자인이 바뀔 때 다시 찾는다 (매 화면마다 재지 않게)
  const [groupFields, setGroupFields] = useState<string[]>([])
  // 여러 개 고름 (T-408a) — 관리자가 알려 준 목록, 2개 이상일 때만
  const [multi, setMulti] = useState<{ sectionId: string; fields: string[] } | null>(null)
  // 확인 필요 블록 (T-396b) — 관리자가 보낸 섹션 id 들, 노란 테두리
  const [review, setReview] = useState<string[]>([])

  const [editable, setEditable] = useState(false)
  const router = useRouter()
  const routerRef = useRef(router)
  routerRef.current = router
  // 고른 고정 영역(상단 메뉴 · 하단 정보) — 목업처럼 잠김 표시
  const [lockedPick, setLockedPick] = useState<{ kind: LockedArea; el: Element } | null>(null)
  const [lockedBox, setLockedBox] = useState<Box | null>(null)
  // 스튜디오 확대 비율 — 1 보다 작으면 이름표 · 손잡이를 그만큼 키워 화면에서 같은 크기로
  const [zoom, setZoom] = useState(1)
  // Option(Alt) 을 누르고 있는 동안 고른 것과 마우스 밑 요소 사이 거리 (T-407)
  const [alt, setAlt] = useState(false)
  // 블록 사이 ＋ (T-378a) — 고칠 수 있을 때만, 마우스 가까운 자리 하나
  const [slot, setSlot] = useState<InsertSlot | null>(null)
  // 고정 영역(머리글 · 바닥글)에 마우스 — 🔒 와 이유
  const [locked, setLocked] = useState<{ kind: LockedArea; box: Box } | null>(null)
  // 새로 넣은 섹션 잠깐 깜빡임
  const [flash, setFlash] = useState<string | null>(null)
  const flashTimer = useRef<number | undefined>(undefined)
  const editableRef = useRef(editable)
  editableRef.current = editable
  const framed = typeof window !== 'undefined' && window.parent !== window
  // 내 컴퓨터 관리자 · 배포 관리자 둘 다 — 허용 목록 (쉼표 문자열로 두어 다시 그려도 같은 값)
  const allowedKey = designAdminOrigins(adminUrl).join(',')
  // 품은 관리자 주소 — 브라우저가 알려 주면 그 주소, 모르면 관리자가 처음 보낸 신호의 주소로 정한다
  const [adminOrigin, setAdminOrigin] = useState<string | null>(() =>
    framed ? pickAdminOrigin(designAdminOrigins(adminUrl), parentOrigin()) : originOf(adminUrl),
  )

  const post = useCallback(
    (msg: DesignMessage) => {
      if (!framed || !allowedKey) return
      // 허용한 주소마다 보낸다 — 브라우저는 실제 부모 주소와 같은 것만 전달하고 나머지는 버린다
      // (부모 주소를 숨기는 브라우저에서도 신호가 닿게)
      for (const origin of allowedKey.split(',')) window.parent.postMessage(msg, origin)
    },
    [framed, allowedKey],
  )

  useEffect(() => {
    if (!framed || !allowedKey) return
    const allowed = allowedKey.split(',')
    // 팝업은 저절로 띄우지 않고 스튜디오에서 고른 것만 (T-381)
    useDesignCanvas.getState().setActive(true)
    post(designMessage(expired ? 'expired' : 'ready'))
    if (expired) return
    // 캔버스는 고치는 곳 — 슬라이드 · 애니메이션 · 영상을 멈춘다 (미리보기는 그대로)
    const unfreeze = freezeCanvas(document)
    // 판에서는 마우스를 올려도 '올렸을 때 모양'을 바꾸지 않는다 (T-410, lib/fieldHover)
    document.documentElement.setAttribute(CANVAS_ATTR, '')
    // 글자색 견본 — 이 템플릿 색 (T-378b)
    post(designMessage('palette', null, null, { value: JSON.stringify(templatePalette(document)) }))
    // 지금 글자 · 색 모양 (T-414b) — 글꼴 · 늦게 붙는 스타일이 자리 잡은 뒤 한 번
    const looksTimer = window.setTimeout(
      () => post(designMessage('looks', null, null, { value: JSON.stringify(measureLooks(document)) })),
      LOOKS_DELAY_MS,
    )

    const onClick = (e: MouseEvent) => {
      // 고치는 중인 글자 · 글 일부 링크 막대 안 클릭은 그대로 (T-417c)
      if ((e.target as Element | null)?.closest?.('[data-design-editing], [data-design-linkbar]')) return
      // 손잡이는 끄는 것 — 선택을 바꾸지 않는다 (T-378c)
      if ((e.target as Element | null)?.closest?.('[data-design-handle]')) return
      // 떠 있는 요소 — 고르기 · 끌기는 FloatingDrag 가 (T-380c), 링크는 열지 않는다
      if ((e.target as Element | null)?.closest?.('[data-floating-key]')) {
        e.preventDefault()
        e.stopPropagation()
        return
      }
      e.preventDefault()
      e.stopPropagation()
      const insert = (e.target as Element | null)?.closest?.('[data-design-insert]')
      if (insert) {
        post(designMessage('insert', insert.getAttribute('data-design-insert') || null))
        return
      }
      const area = lockedAreaOf(e.target as Element | null)
      if (area) {
        setSelected(null)
        setLockedPick(area)
        post(designMessage('select'))
        post(designMessage('locked', null, null, { value: area.kind }))
        return
      }
      // 카드 안은 묶음 → 카드 하나 → 칸 차례로 (T-411b), ⌘ · Ctrl 은 바로 칸
      const target = pickTarget(e.target as Element | null, selectedRef.current, e.metaKey || e.ctrlKey)
      // Shift — 고른 것에 더하거나 빼기 (T-408a). 무엇을 고를지는 관리자가 정해 'multi' 로 알려 준다
      if (e.shiftKey && target?.field) {
        post(designMessage('multi', target.sectionId, target.field))
        return
      }
      setLockedPick(null)
      setSelected(target)
      // 템플릿 원래 슬라이드(T-411c)면 고칠 수 있는 넘기기 값을 같이 알려 준다
      const slider = target?.field === CARDS_FIELD ? sliderOf(e.target as Element | null) : null
      post(
        designMessage(
          'select',
          target?.sectionId ?? null,
          target?.field ?? null,
          slider ? { value: `slider:${slider.can.join(' ')};off:${slider.off.join(' ')}` } : undefined,
        ),
      )
    }
    // Shift 로 누를 때 브라우저가 그 사이 글자를 긁어 고르지 않게 (T-408a)
    const noShiftSelect = (e: MouseEvent) => {
      if (!e.shiftKey || e.button !== 0) return
      if ((e.target as Element | null)?.closest?.('[data-design-editing]')) return
      e.preventDefault()
    }
    const block = (e: Event) => {
      e.preventDefault()
      e.stopPropagation()
    }
    const onOver = (e: MouseEvent) => {
      const el = e.target as Element | null
      if (el?.closest?.('[data-design-insert]')) return
      setHover(pickTarget(el, selectedRef.current, (e as MouseEvent).metaKey || (e as MouseEvent).ctrlKey))
      const area = lockedAreaOf(el)
      const r = area?.el.getBoundingClientRect()
      setLocked(area && r ? { kind: area.kind, box: { top: r.top, left: r.left, width: r.width, height: r.height } } : null)
    }
    const onMove = (e: MouseEvent) => {
      // 관리자 쪽에 초점이 있어도 마우스 움직임은 Option 을 알려 준다
      setAlt(e.altKey)
      if (!editableRef.current) return
      if ((e.target as Element | null)?.closest?.('[data-design-insert]')) return
      // 머리글 · 바닥글 위에서는 ＋ 대신 🔒 (머리글이 아래 섹션 위에 겹쳐 있을 때)
      if (lockedAreaOf(e.target as Element | null)) {
        setSlot(null)
        return
      }
      const sections = topSections(document).map(({ id, el }) => ({ id, box: el.getBoundingClientRect() }))
      const next = nearestSlot(insertSlots(sections), e.clientY)
      setSlot((prev) => (prev?.after === next?.after && prev?.y === next?.y ? prev : next))
    }
    // 화면 자체를 내릴 때만 — 슬라이드 · 목록 안 스크롤(자동 넘김)에는 그대로 둔다
    const onScroll = () => {
      setSlot(null)
      setLocked(null)
    }
    const onLeave = () => {
      setHover(null)
      setSlot(null)
      setLocked(null)
    }
    const onMessage = (e: MessageEvent) => {
      if (!allowed.includes(e.origin)) return
      setAdminOrigin(e.origin)
      const msg = parseDesignMessage(e.data)
      if (msg?.type === 'mode') setEditable(msg.value === 'edit')
      if (msg?.type === 'zoom') {
        const value = Number(msg.value)
        if (Number.isFinite(value) && value >= 0.05 && value <= 8) {
          setZoom(value)
          canvasZoom = value
        }
      }
      if (msg?.type === 'popup') useDesignCanvas.getState().showPopup(msg.field ?? null)
      if (msg?.type === 'textlink') answerTextLink(msg.value ?? null)
      if (msg?.type === 'review') setReview(reviewIdsOf(msg.value))
      if (msg?.type === 'flash' && msg.sectionId) {
        const id = msg.sectionId
        // 새로 넣은 블록은 캔버스가 안에서 바뀐 뒤에 생긴다 — 보일 때까지 잠깐 기다린다
        let tries = 0
        const show = () => {
          const el = targetElements(document, { sectionId: id, field: null })[0]
          if (!el && tries++ < 30) {
            flashTimer.current = window.setTimeout(show, 100)
            return
          }
          el?.scrollIntoView({ block: 'center', behavior: 'smooth' })
          setFlash(id)
          flashTimer.current = window.setTimeout(() => setFlash(null), 1600)
        }
        window.clearTimeout(flashTimer.current)
        show()
      }
      // AI 제안 글 미리 보기 (T-393a) — 글자만 바꾼다(서식은 빼고). 거두면 관리자가 캔버스를 다시 그린다
      if (msg?.type === 'text' && msg.sectionId && msg.field) {
        for (const el of targetElements(document, { sectionId: msg.sectionId, field: msg.field })) {
          // 목록 안 칸(field.0.title)은 빼고 그 칸만
          if (el.getAttribute('data-field') === msg.field) el.textContent = msg.value ?? ''
        }
      }
      // 저장한 스타일 (T-414b) — 저장 전에도 판에 그 값으로
      if (msg?.type === 'savedStyles') applySavedStyles(document, msg.value ?? null)
      if (msg?.type === 'style' && msg.sectionId) {
        let style: unknown = null
        try {
          style = msg.value ? JSON.parse(msg.value) : null
        } catch {
          style = null
        }
        applyLiveStyle(
          document,
          msg.sectionId,
          sectionStyleCss(msg.sectionId, style, rendererOf(document, msg.sectionId)) +
            livePlaceCss(document, msg.sectionId, style),
        )
      }
      // 저장한 값으로 — 다시 불러오지 않고 이 화면 안에서 (보던 자리 · 고른 칸 그대로)
      if (msg?.type === 'refresh') {
        const path = safeCanvasPath(msg.value)
        if (path) routerRef.current.replace(path, { scroll: false })
        else routerRef.current.refresh()
        return
      }
      // 판에서 마우스 올렸을 때 모습 보기 (T-410) — 그 칸만 cms-hover-on
      if (msg?.type === 'hoverView') {
        for (const el of Array.from(document.querySelectorAll(`.${HOVER_ON}`))) el.classList.remove(HOVER_ON)
        if (msg.sectionId && msg.field) {
          const els = targetElements(document, { sectionId: msg.sectionId, field: msg.field })
          // 카드 묶음(T-411b)이면 목록 안 카드마다
          for (const el of msg.field === CARDS_FIELD ? els.flatMap((g) => Array.from(g.children)) : els) el.classList.add(HOVER_ON)
        }
        return
      }
      // 관리자가 정한 여러 개 고름 (T-408a) — 2개 미만이면 그 하나(또는 섹션)를 고른다
      if (msg?.type === 'multi') {
        let fields: string[] = []
        try {
          const raw = JSON.parse(msg.value ?? '[]')
          if (Array.isArray(raw)) fields = raw.filter((f): f is string => typeof f === 'string').slice(0, 50)
        } catch {
          fields = []
        }
        if (msg.sectionId && fields.length > 1) {
          setMulti({ sectionId: msg.sectionId, fields })
          setSelected({ sectionId: msg.sectionId, field: fields[0] })
        } else {
          setMulti(null)
          setSelected(msg.sectionId ? { sectionId: msg.sectionId, field: msg.field } : null)
        }
        setLockedPick(null)
        return
      }
      if (msg?.type !== 'select') return
      const target = msg.sectionId ? { sectionId: msg.sectionId, field: msg.field } : null
      setLockedPick(null)
      setMulti(null)
      setSelected(target)
      if (target) {
        const el = targetElements(document, target)[0]
        // 안 보이는 슬라이드 안 칸이면 그 슬라이드로 먼저
        revealSlide(el ?? null)
        el?.scrollIntoView({ block: 'center', behavior: 'smooth' })
      }
    }

    // 단축키는 편집기 화면과 같게 — 글자를 고치는 중이면 그 글자 편집이 먼저 (T-271)
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as Element | null)?.closest?.('[data-design-editing]')) return
      const command = designKeyOf(e)
      if (!command) return
      e.preventDefault()
      post(designMessage('key', null, null, { value: command }))
    }

    const onAlt = (e: KeyboardEvent) => {
      if (e.key === 'Alt') setAlt(e.type === 'keydown')
    }
    const offAlt = () => setAlt(false)
    document.addEventListener('keydown', onAlt)
    document.addEventListener('keyup', onAlt)
    window.addEventListener('blur', offAlt)
    document.addEventListener('keydown', onKey)
    document.addEventListener('click', onClick, true)
    document.addEventListener('mousedown', noShiftSelect, true)
    document.addEventListener('submit', block, true)
    document.addEventListener('auxclick', block, true)
    document.addEventListener('mouseover', onOver)
    document.addEventListener('mousemove', onMove)
    window.addEventListener('scroll', onScroll)
    document.documentElement.addEventListener('mouseleave', onLeave)
    window.addEventListener('message', onMessage)
    return () => {
      window.clearTimeout(looksTimer)
      unfreeze()
      document.documentElement.removeAttribute(CANVAS_ATTR)
      document.removeEventListener('mousemove', onMove)
      document.removeEventListener('mousedown', noShiftSelect, true)
      window.removeEventListener('scroll', onScroll)
      window.clearTimeout(flashTimer.current)
      document.removeEventListener('keydown', onAlt)
      document.removeEventListener('keyup', onAlt)
      window.removeEventListener('blur', offAlt)
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('click', onClick, true)
      document.removeEventListener('submit', block, true)
      document.removeEventListener('auxclick', block, true)
      document.removeEventListener('mouseover', onOver)
      document.documentElement.removeEventListener('mouseleave', onLeave)
      window.removeEventListener('message', onMessage)
    }
  }, [framed, allowedKey, expired, post])

  // 두 번 눌러 고치기 (T-270) — 관리자가 고칠 수 있다고 알린 뒤에만
  useEffect(() => {
    if (!framed || !allowedKey || !editable || expired) return
    const onDouble = (e: MouseEvent) => {
      const under = () => {
        const img = imageAt(document, e.clientX, e.clientY)
        return img ? { kind: 'image' as const, widget: img } : null
      }
      const found = editKindOf(e.target as Element | null) ?? under()
      if (!found) return
      e.preventDefault()
      e.stopPropagation()
      const sectionId = found.widget.getAttribute('data-section-id')
      const field = found.widget.getAttribute('data-field')
      if (found.kind === 'image') post(designMessage('image', sectionId, field))
      else if (found.kind === 'link') {
        post(
          designMessage('link', sectionId, field, {
            urlField: found.widget.getAttribute('data-url-field'),
          }),
        )
      } else startEditing(found.widget as HTMLElement, post)
    }
    document.addEventListener('dblclick', onDouble, true)
    return () => document.removeEventListener('dblclick', onDouble, true)
  }, [framed, allowedKey, editable, expired, post])

  // 테두리 위치 — 스크롤 · 크기 변경 · 이미지 로드에도 따라가게 매 프레임 확인
  useEffect(() => {
    if (!framed) return
    let frame = 0
    const tick = () => {
      setBoxes((prev) => {
        const next = {
          hover: sameTarget(hover, selected) ? null : boxOf(hover),
          selected: boxOf(selected),
          section: alt && selected?.field ? boxOf({ sectionId: selected.sectionId, field: null }) : null,
          flash: flash ? boxOf({ sectionId: flash, field: null }) : null,
          review: review.map((id) => boxOf({ sectionId: id, field: null })).filter((b): b is Box => b !== null),
          multi: multi
            ? multi.fields.map((field) => boxOf({ sectionId: multi.sectionId, field })).filter((b): b is Box => b !== null)
            : [],
          multiAll: null as Box | null,
          group:
            selected && groupFields.length > 1
              ? unionBox(
                  groupFields
                    .map((field) => boxOf({ sectionId: selected.sectionId, field }))
                    .filter((b): b is Box => b !== null)
                    .map((b) => ({ ...b, right: b.left + b.width, bottom: b.top + b.height })),
                )
              : null,
        }
        if (next.multi.length > 1) {
          next.multiAll = unionBox(next.multi.map((b) => ({ ...b, right: b.left + b.width, bottom: b.top + b.height })))
        }
        return sameBox(prev.hover, next.hover) &&
          sameBox(prev.selected, next.selected) &&
          sameBox(prev.section, next.section) &&
          sameBox(prev.flash, next.flash) &&
          prev.review.length === next.review.length &&
          prev.review.every((b, i) => sameBox(b, next.review[i])) &&
          sameBox(prev.group, next.group) &&
          prev.multi.length === next.multi.length &&
          prev.multi.every((b, i) => sameBox(b, next.multi[i]))
          ? prev
          : next
      })
      setLockedBox((prev) => {
        const r = lockedPick?.el.isConnected ? lockedPick.el.getBoundingClientRect() : null
        const next = r ? { top: r.top, left: r.left, width: r.width, height: r.height } : null
        return sameBox(prev, next) ? prev : next
      })
      frame = window.requestAnimationFrame(tick)
    }
    tick()
    return () => window.cancelAnimationFrame(frame)
  }, [framed, hover, selected, flash, review, lockedPick, alt, multi, groupFields])

  // 자동 간격 묶음 찾기 (T-408b) — 고른 칸이 바뀔 때, 관리자가 디자인을 보낸 뒤(스타일이 붙은 다음 화면)
  useEffect(() => {
    if (!framed) return
    let frame = 0
    const find = () => {
      const el = selected?.field ? (targetElements(document, selected)[0] as HTMLElement | undefined) : undefined
      const next = el && selected ? groupFieldsOf(document, el, selected.sectionId) : []
      setGroupFields((prev) => (prev.join('|') === next.join('|') ? prev : next))
    }
    find()
    const onMessage = (e: MessageEvent) => {
      if (parseDesignMessage(e.data)?.type !== 'style') return
      window.cancelAnimationFrame(frame)
      frame = window.requestAnimationFrame(find)
    }
    window.addEventListener('message', onMessage)
    return () => {
      window.cancelAnimationFrame(frame)
      window.removeEventListener('message', onMessage)
    }
  }, [framed, selected])

  // 슬라이드 목록(T-411c)의 카드 · 카드 안 칸을 고르면 그 카드가 보이게 넘긴다
  useEffect(() => {
    if (!selected?.field) return
    const card = parseCardField(selected.field)
    const el = typeof card === 'number' ? null : targetElements(document, selected)[0]
    const index = typeof card === 'number' ? card : el ? cardOf(el)?.index : undefined
    if (index === undefined) return
    document.dispatchEvent(new CustomEvent(SLIDE_SHOW_EVENT, { detail: { sectionId: selected.sectionId, index } }))
  }, [selected])

  if (!framed) return null
  return (
    <>
      {/* 판에서 글 안 링크는 파란 밑줄 (T-417c, 목업) */}
      <style>{BOARD_LINK_CSS}</style>
      {/* 애니메이션 표시 (T-409b) — 판에서는 움직이지 않고 ✦ · ↕ 만 */}
      <AnimBadges zoom={zoom} />
      {/* 카드 묶음 · 카드 하나 (T-411b) — 다른 카드에 점선 */}
      {!multi && <CardOutlines selected={selected} zoom={zoom} />}
      {boxes.review.map((box, i) => (
        <ReviewOutline key={i} box={box} />
      ))}
      {boxes.hover && <Outline box={boxes.hover} kind="hover" zoom={zoom} />}
      {alt && boxes.selected && (boxes.hover ?? boxes.section) && (
        <Distances from={boxes.selected} to={(boxes.hover ?? boxes.section) as Box} zoom={zoom} />
      )}
      {/* 자동 간격 묶음 (T-408b) — 고른 칸이 든 묶음을 보라색 점선으로 */}
      {boxes.group && <GroupOutline box={boxes.group} zoom={zoom} />}
      {/* 여러 개 고름 (T-408a) — 칸마다 파란 테두리, 전체에 큰 틀 하나 */}
      {boxes.multiAll &&
        boxes.multi.map((box, i) => <Outline key={i} box={box} kind="selected" zoom={zoom} multi />)}
      {boxes.multiAll && (
        <Outline box={boxes.multiAll} kind="selected" zoom={zoom} label={`${boxes.multi.length}개 고름`} multi />
      )}
      {!boxes.multiAll && boxes.selected && selected && (
        <Outline
          box={boxes.selected}
          kind="selected"
          zoom={zoom}
          label={targetKindLabel(targetElements(document, selected)[0] ?? null, selected.field)}
        />
      )}
      {lockedPick && lockedBox && <Outline box={lockedBox} kind="selected" zoom={zoom} label={LOCKED_NAME[lockedPick.kind]} locked />}
      {flash && boxes.flash && <Flash sectionId={flash} box={boxes.flash} />}
      {locked && <Locked area={locked.kind} box={locked.box} />}
      {editable && slot && <InsertLine slot={slot} />}
      {/* 기본 블록 손잡이 (T-378c) — 고칠 수 있을 때, 고른 블록이 버튼 · 이미지면 */}
      <FloatingDrag editable={editable} post={post} />
      {/* 템플릿 안 글 · 버튼 끌어 옮기기 (T-384a) — 관리자가 켠 템플릿에서, 고른 글만 */}
      <FieldMoveDrag
        editable={editable}
        selected={selected}
        adminOrigin={adminOrigin}
        post={post}
        multi={multi}
        onSelect={(target) => {
          setSelected(target)
          post(designMessage('select', target.sectionId, target.field))
        }}
      />
      <PlacedDrag editable={editable} selected={selected} adminOrigin={adminOrigin} post={post} />
      {editable && selected && <BasicHandles key={selected.sectionId} sectionId={selected.sectionId} post={post} />}
    </>
  )
}

const sameBox = (a: Box | null, b: Box | null) =>
  a === b ||
  (!!a && !!b && a.top === b.top && a.left === b.left && a.width === b.width && a.height === b.height)

/** 확인 필요 블록 테두리 (T-396b) — AI 가 예시로 둔 정보가 있는 블록 */
function ReviewOutline({ box }: { box: Box }) {
  return (
    <div
      aria-hidden
      data-design-review=""
      className="pointer-events-none fixed z-[2147483645] rounded-sm outline-dashed outline-2 outline-amber-400"
      // 위치는 요소마다 달라 계산한 값 그대로
      style={{ top: box.top, left: box.left, width: box.width, height: box.height }}
    >
      <span className="absolute right-1 top-1 rounded bg-amber-400 px-1.5 py-0.5 text-[11px] font-semibold text-amber-950">
        확인 필요
      </span>
    </div>
  )
}

const CORNERS = [
  { x: 'left', y: 'top' },
  { x: 'right', y: 'top' },
  { x: 'right', y: 'bottom' },
  { x: 'left', y: 'bottom' },
] as const

/**
 * 테두리 — 목업(스튜디오 기획 4장)처럼 마우스를 올리면 얇은 파란 선,
 * 고르면 파란 선 · 네 모서리 손잡이 · 위에 '텍스트 320 × 48' 이름표 (잠긴 곳은 손잡이 없이).
 * 스튜디오가 줄여 보여 줘도(zoom) 선 · 이름표 · 손잡이는 화면에서 같은 크기다.
 */
/** Option 거리 (T-407, 목업 .dist) — 다른 것은 빨간 테두리, 선마다 판 픽셀 숫자 */
function Distances({ from, to, zoom }: { from: Box; to: Box; zoom: number }) {
  const k = 1 / (zoom || 1)
  const red = '#f24822'
  return (
    <div aria-hidden data-design-distance="" className="pointer-events-none fixed inset-0 z-[2147483646]">
      <div
        className="absolute"
        // 위치는 요소마다 달라 계산한 값 그대로
        style={{ top: to.top, left: to.left, width: to.width, height: to.height, outline: `${k}px solid ${red}` }}
      />
      {distanceLines(from, to).map((line, i) => (
        <div
          key={i}
          data-design-distance-line={line.length}
          className="absolute"
          style={
            line.dir === 'h'
              ? { left: line.from, top: line.at, width: line.to - line.from, height: 1.5 * k, background: red }
              : { left: line.at, top: line.from, width: 1.5 * k, height: line.to - line.from, background: red }
          }
        >
          <b
            className="absolute left-1/2 top-1/2 whitespace-nowrap rounded px-1 text-[11px] font-semibold leading-4 text-white"
            style={{
              background: red,
              transform: `translate(-50%, ${line.dir === 'h' ? '-130%' : '-50%'}) translateX(${line.dir === 'v' ? '60%' : '0'}) scale(${k})`,
            }}
          >
            {line.length}
          </b>
        </div>
      ))}
    </div>
  )
}

function Outline({
  box,
  kind,
  label,
  zoom = 1,
  locked = false,
  multi = false,
}: {
  box: Box
  kind: 'hover' | 'selected'
  label?: string
  zoom?: number
  locked?: boolean
  /** 여러 개 고름 (T-408a) — 크기 손잡이 없이 */
  multi?: boolean
}) {
  const selected = kind === 'selected'
  const k = 1 / zoom
  const handle = 8 * k
  // 화면 맨 위에 붙은 요소는 이름표를 안쪽으로
  const labelInside = box.top < 24 * k
  return (
    <div
      aria-hidden
      data-design-outline={kind}
      data-design-multi={multi ? '' : undefined}
      className="pointer-events-none fixed z-[2147483646]"
      // 위치 · 선 굵기는 요소 · 확대 비율마다 계산한 값 그대로 (Tailwind 로 표현할 수 없는 값)
      style={{
        top: box.top,
        left: box.left,
        width: box.width,
        height: box.height,
        outline: `${1.5 * k}px solid ${selected ? '#049cff' : '#79c4ff'}`,
      }}
    >
      {selected && label && (
        <span
          data-design-outline-label=""
          className="absolute left-0 whitespace-nowrap rounded bg-[#078bf3] px-1.5 py-0.5 text-[11px] font-medium leading-4 text-white"
          style={{
            top: labelInside ? 4 * k : undefined,
            bottom: labelInside ? undefined : '100%',
            marginBottom: labelInside ? undefined : 4 * k,
            transform: `scale(${k})`,
            transformOrigin: labelInside ? 'top left' : 'bottom left',
          }}
        >
          {label}
          <span className="ml-1.5 opacity-80">
            {Math.round(box.width)} × {Math.round(box.height)}
          </span>
        </span>
      )}
      {selected &&
        !locked &&
        !multi &&
        CORNERS.map((c) => (
          <i
            key={`${c.x}-${c.y}`}
            className="absolute bg-white"
            style={{
              width: handle,
              height: handle,
              border: `${1.5 * k}px solid #049cff`,
              [c.x]: -handle / 2,
              [c.y]: -handle / 2,
            }}
          />
        ))}
    </div>
  )
}

/** 자동 간격 묶음 틀 (T-408b, 목업 보라색 점선) */
function GroupOutline({ box, zoom = 1 }: { box: Box; zoom?: number }) {
  const k = 1 / zoom
  const pad = 4 * k
  return (
    <div
      aria-hidden
      data-design-group=""
      className="pointer-events-none fixed z-[2147483645]"
      // 위치 · 선 굵기는 요소 · 확대 비율마다 계산한 값 (Tailwind 로 표현할 수 없는 값)
      style={{
        top: box.top - pad,
        left: box.left - pad,
        width: box.width + pad * 2,
        height: box.height + pad * 2,
        outline: `${1.5 * k}px dashed #9747ff`,
      }}
    >
      <span
        className="absolute right-0 whitespace-nowrap rounded bg-[#9747ff] px-1.5 py-0.5 text-[11px] font-medium leading-4 text-white"
        style={{ bottom: '100%', marginBottom: 4 * k, transform: `scale(${k})`, transformOrigin: 'bottom right' }}
      >
        자동 간격 묶음
      </span>
    </div>
  )
}

/** 블록 사이 ＋ 삽입선 (T-378a) — 누르면 관리자가 그 자리에 넣는 블록 고르기 창을 연다 */
function InsertLine({ slot }: { slot: InsertSlot }) {
  return (
    <div
      data-design-insert-line=""
      className="pointer-events-none fixed z-[2147483647] flex items-center justify-center"
      // 자리 · 폭은 섹션마다 계산한 값 그대로
      // 화면 위 · 아래 끝의 자리도 ＋ 가 반쯤 잘리지 않게 안쪽으로
      style={{
        top: Math.min(Math.max(slot.y - 12, 0), window.innerHeight - 24),
        left: slot.left,
        width: slot.width,
        height: 24,
      }}
    >
      <span aria-hidden className="absolute inset-x-0 top-1/2 h-0.5 -translate-y-1/2 bg-blue-600" />
      <button
        type="button"
        data-design-insert={slot.after ?? ''}
        aria-label={slot.after ? '여기에 블록 넣기' : '맨 위에 블록 넣기'}
        className="pointer-events-auto relative flex h-6 w-6 items-center justify-center rounded-full bg-blue-600 text-base leading-none text-white shadow-md hover:bg-blue-700"
      >
        +
      </button>
    </div>
  )
}

/** 고정 영역 (T-378a) — 회색 점선과 🔒 이유 */
function Locked({ area, box }: { area: LockedArea; box: Box }) {
  return (
    <div
      aria-hidden
      data-design-locked={area}
      className="pointer-events-none fixed z-[2147483646] rounded-sm outline-dashed outline-1 outline-slate-400"
      style={{ top: box.top, left: box.left, width: box.width, height: box.height }}
    >
      <span
        className={`absolute left-2 max-w-[calc(100%-1rem)] rounded-md bg-slate-800 px-3 py-1.5 text-base font-medium text-white shadow ${
          area === 'footer' ? 'bottom-full mb-1' : 'top-full mt-1'
        }`}
      >
        🔒 {LOCKED_LABEL[area]}
      </span>
    </div>
  )
}

/** 새로 넣은 섹션 — 보이게 내린 뒤 잠깐 파랗게 */
function Flash({ sectionId, box }: { sectionId: string; box: Box }) {
  return (
    <div
      aria-hidden
      data-design-flash={sectionId}
      className="pointer-events-none fixed z-[2147483646] animate-pulse rounded-sm bg-blue-500/15 outline outline-2 outline-blue-500"
      style={{ top: box.top, left: box.left, width: box.width, height: box.height }}
    />
  )
}

const BOARD_LINK_CSS =
  '[data-rich-text] a{color:#0d99ff!important;text-decoration:underline!important;text-underline-offset:2px}'

/** 관리자 확대 비율 — 글 일부 링크 막대를 화면에서 같은 크기로 (T-417c) */
let canvasZoom = 1

/** 글 일부 링크 막대 (T-417c, 목업 ilBar) — 고친 글 몇 글자를 고르면 그 위에 [🔗 링크] */
function linkBar(onOpen: () => void): { show: (rect: DOMRect, text: string) => void; hide: () => void; remove: () => void } {
  const bar = document.createElement('div')
  bar.setAttribute('data-design-linkbar', '')
  bar.setAttribute('role', 'toolbar')
  bar.setAttribute('aria-label', '글 일부 링크')
  Object.assign(bar.style, {
    position: 'fixed',
    zIndex: '2147483000',
    display: 'none',
    alignItems: 'center',
    gap: '8px',
    padding: '4px 8px 4px 4px',
    borderRadius: '8px',
    background: '#1e1e1e',
    color: '#fff',
    font: '12px/1.2 system-ui, sans-serif',
    boxShadow: '0 6px 20px rgba(0,0,0,.3)',
    transformOrigin: 'left bottom',
    whiteSpace: 'nowrap',
  })
  const button = document.createElement('button')
  button.type = 'button'
  button.textContent = '🔗 링크'
  Object.assign(button.style, {
    height: '26px',
    padding: '0 10px',
    border: '0',
    borderRadius: '5px',
    background: '#0d99ff',
    color: '#fff',
    fontWeight: '600',
    cursor: 'pointer',
  })
  const label = document.createElement('span')
  bar.append(button, label)
  // 막대를 눌러도 고른 글 · 편집이 풀리지 않게
  bar.addEventListener('mousedown', (e) => e.preventDefault())
  button.addEventListener('click', (e) => {
    e.preventDefault()
    e.stopPropagation()
    onOpen()
  })
  document.body.appendChild(bar)
  return {
    show: (rect, text) => {
      label.textContent = `“${text.slice(0, 16)}${text.length > 16 ? '…' : ''}”`
      const scale = 1 / (canvasZoom || 1)
      bar.style.transform = `scale(${scale})`
      bar.style.left = `${Math.max(8, rect.left)}px`
      bar.style.top = `${Math.max(8, rect.top - 6 - 34 * scale)}px`
      bar.style.display = 'flex'
    },
    hide: () => {
      bar.style.display = 'none'
    },
    remove: () => bar.remove(),
  }
}

/** 글 일부 링크를 고르는 중인 서식 글 (T-417c) — 관리자 답을 받으면 부른다 */
let pendingTextLink: ((href: string | null) => void) | null = null

export function answerTextLink(href: string | null): void {
  const answer = pendingTextLink
  pendingTextLink = null
  answer?.(href)
}

/** 고른 글이 걸린 링크 — 링크 안이면 그 a */
function anchorOf(el: HTMLElement, range: Range): HTMLAnchorElement | null {
  const node = range.commonAncestorContainer
  const start = node.nodeType === Node.ELEMENT_NODE ? (node as Element) : node.parentElement
  const a = start?.closest('a')
  return a && el.contains(a) ? a : null
}

/** 글자 칸을 서식 글로 — 줄바꿈은 <br> 로 (글 일부 링크를 처음 걸 때, T-417c) */
export function toRichValue(el: HTMLElement): string {
  const copy = withStoredHrefs(el) as HTMLElement
  const walker = document.createTreeWalker(copy, NodeFilter.SHOW_TEXT)
  const texts: Text[] = []
  for (let node = walker.nextNode(); node; node = walker.nextNode()) texts.push(node as Text)
  for (const text of texts) {
    const parts = (text.textContent ?? '').replace(/\u00a0/g, ' ').split('\n')
    if (parts.length < 2) continue
    const frag = document.createDocumentFragment()
    parts.forEach((part, i) => {
      if (i) frag.appendChild(document.createElement('br'))
      frag.appendChild(document.createTextNode(part))
    })
    text.replaceWith(frag)
  }
  return copy.innerHTML.trim()
}

/** 고른 글에 링크 걸기 · 빼기 — 링크 안을 골랐으면 그 링크 전체 */
export function setTextLink(el: HTMLElement, range: Range, href: string): void {
  const a = anchorOf(el, range)
  if (a) {
    a.removeAttribute('data-cms-href')
    if (href) a.setAttribute('href', href)
    else a.replaceWith(...Array.from(a.childNodes))
    el.normalize()
    return
  }
  if (!href || range.collapsed) return
  const link = document.createElement('a')
  link.setAttribute('href', href)
  link.appendChild(range.extractContents())
  // 고른 곳 안의 다른 링크는 풀어서 겹치지 않게
  link.querySelectorAll('a').forEach((inner) => inner.replaceWith(...Array.from(inner.childNodes)))
  range.insertNode(link)
  el.normalize()
}

/**
 * 글자 칸을 그 자리에서 고친다 — 끝나면 바뀐 값만 관리자에게 보낸다(저장은 관리자 API).
 * React 가 그린 글자를 잠깐 직접 고치는 것이라, 관리자가 저장에 실패하면 캔버스를 다시 그린다.
 */
function startEditing(el: HTMLElement, post: (msg: DesignMessage) => void) {
  if (el.isContentEditable) return
  const rich = el.hasAttribute('data-rich-text')
  const before = el.innerHTML
  const original = editedValue(el).value
  const multiline = /^(P|DIV)$/.test(el.tagName) || el.hasAttribute('aria-multiline')
  el.setAttribute('data-design-editing', '')
  el.contentEditable = rich ? 'true' : 'plaintext-only'
  // plaintext-only 를 모르는 브라우저는 일반 편집으로
  if (!el.isContentEditable) el.contentEditable = 'true'
  el.focus()
  const range = document.createRange()
  range.selectNodeContents(el)
  const selection = window.getSelection()
  selection?.removeAllRanges()
  selection?.addRange(range)

  const finish = (save: boolean) => {
    if (pendingTextLink) pendingTextLink = null
    document.removeEventListener('selectionchange', onSelection)
    bar?.remove()
    el.removeEventListener('keydown', onKey)
    el.removeEventListener('blur', onBlur)
    el.contentEditable = 'inherit'
    el.removeAttribute('data-design-editing')
    if (!save) {
      el.innerHTML = before
      return
    }
    const { value, format } = editedValue(el)
    if (value === original) return
    post(
      designMessage('edit', el.getAttribute('data-section-id'), el.getAttribute('data-field'), {
        value,
        format,
      }),
    )
  }
  const linkable = rich || el.hasAttribute('data-formatting')
  const askLink = () => {
    const picked = window.getSelection()
    const range = picked && picked.rangeCount ? picked.getRangeAt(0).cloneRange() : null
    if (!range || !el.contains(range.commonAncestorContainer)) return
    const a = anchorOf(el, range)
    if (!a && range.collapsed) return
    bar?.hide()
    pendingTextLink = (href) => {
      el.focus()
      const again = window.getSelection()
      again?.removeAllRanges()
      again?.addRange(range)
      if (href === null) return
      setTextLink(el, range, href)
      if (rich) finish(true)
      // 글자 칸이 처음 서식 글이 된다 — 줄바꿈을 지키고 서식 글로 보낸다
      else finishRich()
    }
    post(
      designMessage('textlink', el.getAttribute('data-section-id'), el.getAttribute('data-field'), {
        value: JSON.stringify({
          text: (a?.textContent ?? range.toString()).slice(0, 80),
          href: a ? (a.getAttribute('data-cms-href') ?? a.getAttribute('href')) : null,
        }),
      }),
    )
  }
  const bar = linkable ? linkBar(askLink) : null
  const onSelection = () => {
    if (!bar || pendingTextLink) return
    const picked = window.getSelection()
    const text = picked?.toString().trim() ?? ''
    const whole = (el.innerText ?? el.textContent ?? '').trim()
    if (!text || !picked?.rangeCount || !el.contains(picked.anchorNode) || text.length >= whole.length) {
      bar.hide()
      return
    }
    bar.show(picked.getRangeAt(0).getBoundingClientRect(), text)
  }
  if (bar) document.addEventListener('selectionchange', onSelection)
  const finishRich = () => {
    const value = toRichValue(el)
    finish(false)
    el.innerHTML = value
    el.setAttribute('data-rich-text', '')
    post(designMessage('edit', el.getAttribute('data-section-id'), el.getAttribute('data-field'), { value, format: 'rich' }))
  }
  const onKey = (e: KeyboardEvent) => {
    // 서식 글 · 서식을 받는 칸은 고른 곳에 링크 (T-417c) — 관리자가 고르는 동안 편집은 이어진다
    if (linkable && (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k' && !e.altKey && !e.shiftKey) {
      e.preventDefault()
      askLink()
      return
    }
    if (e.key === 'Escape') {
      e.preventDefault()
      finish(false)
    } else if (e.key === 'Enter' && !(multiline && e.shiftKey)) {
      e.preventDefault()
      finish(true)
    }
  }
  // 관리자 링크 창으로 초점이 옮겨 가도 고르는 동안은 끝내지 않는다
  const onBlur = () => {
    if (!pendingTextLink) finish(true)
  }
  el.addEventListener('keydown', onKey)
  el.addEventListener('blur', onBlur)
}
