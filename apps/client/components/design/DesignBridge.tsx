'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { freezeCanvas, revealSlide } from '@/lib/canvasFreeze'
import { FieldMoveDrag } from '@/components/design/FieldMoveDrag'
import { PlacedDrag } from '@/components/design/PlacedDrag'
import { livePlaceCss } from '@/lib/placeBox'
import { FloatingDrag } from '@/components/design/FloatingDrag'
import { useDesignCanvas } from '@/lib/designCanvas'
import { sectionStyleCss } from '@/lib/widgetStyle'
import { BasicHandles } from './BasicHandles'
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
  type DesignMessage,
  type DesignTarget,
  designKeyOf,
  designMessage,
  editKindOf,
  imageAt,
  editedValue,
  designAdminOrigins,
  originOf,
  parentOrigin,
  pickAdminOrigin,
  parseDesignMessage,
  resolveTarget,
  reviewIdsOf,
  safeCanvasPath,
  targetKindLabel,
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
export function DesignBridge({ expired = false, adminUrl = process.env.NEXT_PUBLIC_ADMIN_URL }: Props) {
  const [hover, setHover] = useState<DesignTarget | null>(null)
  const [selected, setSelected] = useState<DesignTarget | null>(null)
  const [boxes, setBoxes] = useState<{
    hover: Box | null
    selected: Box | null
    flash: Box | null
    review: Box[]
  }>({
    hover: null,
    selected: null,
    flash: null,
    review: [],
  })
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
    // 글자색 견본 — 이 템플릿 색 (T-378b)
    post(designMessage('palette', null, null, { value: JSON.stringify(templatePalette(document)) }))

    const onClick = (e: MouseEvent) => {
      // 고치는 중인 글자 안 클릭은 커서 옮기기 그대로
      if ((e.target as Element | null)?.closest?.('[data-design-editing]')) return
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
      const target = resolveTarget(e.target as Element | null)
      setLockedPick(null)
      setSelected(target)
      post(designMessage('select', target?.sectionId ?? null, target?.field ?? null))
    }
    const block = (e: Event) => {
      e.preventDefault()
      e.stopPropagation()
    }
    const onOver = (e: MouseEvent) => {
      const el = e.target as Element | null
      if (el?.closest?.('[data-design-insert]')) return
      setHover(resolveTarget(el))
      const area = lockedAreaOf(el)
      const r = area?.el.getBoundingClientRect()
      setLocked(area && r ? { kind: area.kind, box: { top: r.top, left: r.left, width: r.width, height: r.height } } : null)
    }
    const onMove = (e: MouseEvent) => {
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
        if (Number.isFinite(value) && value >= 0.05 && value <= 8) setZoom(value)
      }
      if (msg?.type === 'popup') useDesignCanvas.getState().showPopup(msg.field ?? null)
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
      if (msg?.type !== 'select') return
      const target = msg.sectionId ? { sectionId: msg.sectionId, field: msg.field } : null
      setLockedPick(null)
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

    document.addEventListener('keydown', onKey)
    document.addEventListener('click', onClick, true)
    document.addEventListener('submit', block, true)
    document.addEventListener('auxclick', block, true)
    document.addEventListener('mouseover', onOver)
    document.addEventListener('mousemove', onMove)
    window.addEventListener('scroll', onScroll)
    document.documentElement.addEventListener('mouseleave', onLeave)
    window.addEventListener('message', onMessage)
    return () => {
      unfreeze()
      document.removeEventListener('mousemove', onMove)
      window.removeEventListener('scroll', onScroll)
      window.clearTimeout(flashTimer.current)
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
          flash: flash ? boxOf({ sectionId: flash, field: null }) : null,
          review: review.map((id) => boxOf({ sectionId: id, field: null })).filter((b): b is Box => b !== null),
        }
        return sameBox(prev.hover, next.hover) &&
          sameBox(prev.selected, next.selected) &&
          sameBox(prev.flash, next.flash) &&
          prev.review.length === next.review.length &&
          prev.review.every((b, i) => sameBox(b, next.review[i]))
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
  }, [framed, hover, selected, flash, review, lockedPick])

  if (!framed) return null
  return (
    <>
      {boxes.review.map((box, i) => (
        <ReviewOutline key={i} box={box} />
      ))}
      {boxes.hover && <Outline box={boxes.hover} kind="hover" zoom={zoom} />}
      {boxes.selected && selected && (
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
function Outline({
  box,
  kind,
  label,
  zoom = 1,
  locked = false,
}: {
  box: Box
  kind: 'hover' | 'selected'
  label?: string
  zoom?: number
  locked?: boolean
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
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault()
      finish(false)
    } else if (e.key === 'Enter' && !(multiline && e.shiftKey)) {
      e.preventDefault()
      finish(true)
    }
  }
  const onBlur = () => finish(true)
  el.addEventListener('keydown', onKey)
  el.addEventListener('blur', onBlur)
}
