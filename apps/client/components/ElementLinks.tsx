'use client'

import { useEffect, useMemo } from 'react'
import { useEditStore } from '@/lib/editStore'
import { CONSULT_OPEN_EVENT, type ResolvedLink } from '@/lib/elementLinks'

const MARK = 'data-element-link'
// 누르면 그 자체로 동작하는 것 — 아래 사진 링크로 넘기지 않는다
const INTERACTIVE = 'a, button, input, select, textarea, label, summary, [role="button"], [role="link"]'

const esc = (value: string) => (typeof CSS !== 'undefined' && CSS.escape ? CSS.escape(value) : value.replace(/"/g, '\\"'))

const elementsOf = (link: ResolvedLink): Element[] =>
  Array.from(
    document.querySelectorAll(`[data-section-id="${esc(link.sectionId)}"][data-field="${esc(link.field)}"]`),
  )

const sectionRoot = (id: string): Element | null =>
  document.querySelector(
    `[data-section-root="${esc(id)}"], [data-section-wrapper="${esc(id)}"], [data-section-id="${esc(id)}"]`,
  )

/** 링크 하나로 가기 — 새 창 · 내려받기 · 섹션 · 간편상담 */
export function followElementLink(link: ResolvedLink): void {
  if (link.action === 'anchor' && link.target) {
    sectionRoot(link.target)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    return
  }
  if (link.action === 'consult') {
    // 퀵메뉴가 창을 열면 preventDefault — 없으면 문의 페이지로
    const opened = !window.dispatchEvent(new CustomEvent(CONSULT_OPEN_EVENT, { cancelable: true }))
    if (opened || link.href === '#') return
  }
  if (link.newTab || link.download) {
    const a = document.createElement('a')
    a.href = link.href
    a.target = '_blank'
    a.rel = 'noopener noreferrer'
    if (link.download) a.download = ''
    document.body.appendChild(a)
    a.click()
    a.remove()
    return
  }
  window.location.assign(link.href)
}

interface Props {
  links: ResolvedLink[]
}

/**
 * 요소 링크 달기 (T-417) — 스튜디오에서 글 · 사진 · 버튼에 단 링크를 방문자 화면에서 동작하게.
 * 템플릿마다 칸을 그리는 부품이 달라 `data-section-id` · `data-field` 표식으로 찾아
 * 링크 역할(role=link · Tab · Enter)을 붙인다 — 글자 스타일(widgetStyle)과 같은 방식.
 * 이미 링크 · 버튼 안에 있는 칸은 템플릿 링크가 먼저라 건드리지 않는다.
 * 편집 모드에서는 달지 않는다 (누르면 고치기). 스튜디오 판은 DesignBridge 가 클릭을 먼저 막는다.
 */
export function ElementLinks({ links }: Props) {
  const editing = useEditStore((s) => s.isEditMode && !s.isPreview)
  // 다시 그릴 때마다 새 배열이 와도 같은 링크면 다시 달지 않는다
  const key = JSON.stringify(links)
  const stable = useMemo(() => JSON.parse(key) as ResolvedLink[], [key])

  useEffect(() => {
    const links = stable
    if (editing || links.length === 0) return
    const byKey = new Map(links.map((l) => [`${l.sectionId}:${l.field}`, l]))
    const marked = new Set<Element>()

    const mark = () => {
      for (const link of links) {
        for (const el of elementsOf(link)) {
          if (el.hasAttribute(MARK) || el.parentElement?.closest('a, button')) continue
          if (el.matches('a, button')) continue
          el.setAttribute(MARK, `${link.sectionId}:${link.field}`)
          el.setAttribute('role', 'link')
          el.setAttribute('tabindex', '0')
          marked.add(el)
        }
      }
    }
    mark()
    // 슬라이드 · 목록이 나중에 그려져도 단다
    let frame = 0
    const observer = new MutationObserver(() => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(mark)
    })
    observer.observe(document.body, { childList: true, subtree: true })

    const linkOf = (target: EventTarget | null): ResolvedLink | null => {
      const el = (target as Element | null)?.closest?.(`[${MARK}]`)
      // 글 안 링크(서식 글의 <a>)를 누르면 그 링크가 먼저
      if (!el || (target as Element).closest('a, button') !== null) return null
      return byKey.get(el.getAttribute(MARK) ?? '') ?? null
    }
    // 배경 사진처럼 위에 글 · 덮개가 얹힌 사진 — 누른 자리 아래의 링크 단 사진 (스튜디오 판이 고르는 방식과 같게)
    const photoUnder = (e: MouseEvent): ResolvedLink | null => {
      if ((e.target as Element | null)?.closest?.(INTERACTIVE)) return null
      for (const el of document.elementsFromPoint(e.clientX, e.clientY)) {
        if (!el.hasAttribute(MARK)) continue
        if (el.tagName !== 'IMG' && el.getAttribute('data-editable') !== 'image') return null
        return byKey.get(el.getAttribute(MARK) ?? '') ?? null
      }
      return null
    }
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0) return
      const link = linkOf(e.target) ?? photoUnder(e)
      if (!link) return
      e.preventDefault()
      followElementLink(e.metaKey || e.ctrlKey ? { ...link, newTab: true } : link)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' || e.defaultPrevented) return
      const link = linkOf(e.target)
      if (!link) return
      e.preventDefault()
      followElementLink(link)
    }
    document.addEventListener('click', onClick)
    document.addEventListener('keydown', onKey)
    return () => {
      observer.disconnect()
      cancelAnimationFrame(frame)
      document.removeEventListener('click', onClick)
      document.removeEventListener('keydown', onKey)
      for (const el of marked) {
        el.removeAttribute(MARK)
        el.removeAttribute('role')
        el.removeAttribute('tabindex')
      }
    }
  }, [stable, editing])

  return null
}
