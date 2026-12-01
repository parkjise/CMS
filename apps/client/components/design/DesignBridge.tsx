'use client'

import { useCallback, useEffect, useState } from 'react'
import { sectionStyleCss } from '@/lib/widgetStyle'
import {
  applyLiveStyle,
  rendererOf,
  type Box,
  type DesignMessage,
  type DesignTarget,
  designKeyOf,
  designMessage,
  editKindOf,
  editedValue,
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
 * 관리자가 고칠 수 있다고 알리면(mode 'edit', T-270) 두 번 눌러 글자는 그 자리에서 고치고
 * (Enter · 바깥 누름 = 저장, Esc = 취소, 여러 줄 칸은 Shift+Enter 줄바꿈),
 * 사진 · 버튼은 관리자에게 바꾸기 창을 열어 달라고 보낸다.
 */
export function DesignBridge({ expired = false, adminUrl = process.env.NEXT_PUBLIC_ADMIN_URL }: Props) {
  const [hover, setHover] = useState<DesignTarget | null>(null)
  const [selected, setSelected] = useState<DesignTarget | null>(null)
  const [boxes, setBoxes] = useState<{ hover: Box | null; selected: Box | null }>({
    hover: null,
    selected: null,
  })

  const [editable, setEditable] = useState(false)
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
      // 고치는 중인 글자 안 클릭은 커서 옮기기 그대로
      if ((e.target as Element | null)?.closest?.('[data-design-editing]')) return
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
      if (msg?.type === 'mode') setEditable(msg.value === 'edit')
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
          sectionStyleCss(msg.sectionId, style, rendererOf(document, msg.sectionId)),
        )
      }
      if (msg?.type !== 'select') return
      const target = msg.sectionId ? { sectionId: msg.sectionId, field: msg.field } : null
      setSelected(target)
      if (target) {
        targetElements(document, target)[0]?.scrollIntoView({ block: 'center', behavior: 'smooth' })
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
    document.documentElement.addEventListener('mouseleave', onLeave)
    window.addEventListener('message', onMessage)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('click', onClick, true)
      document.removeEventListener('submit', block, true)
      document.removeEventListener('auxclick', block, true)
      document.removeEventListener('mouseover', onOver)
      document.documentElement.removeEventListener('mouseleave', onLeave)
      window.removeEventListener('message', onMessage)
    }
  }, [framed, adminOrigin, expired, post])

  // 두 번 눌러 고치기 (T-270) — 관리자가 고칠 수 있다고 알린 뒤에만
  useEffect(() => {
    if (!framed || !adminOrigin || !editable || expired) return
    const onDouble = (e: MouseEvent) => {
      const found = editKindOf(e.target as Element | null)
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
  }, [framed, adminOrigin, editable, expired, post])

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
