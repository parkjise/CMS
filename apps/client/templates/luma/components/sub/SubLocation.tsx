'use client'

import { useEffect, useRef, useState } from 'react'

export interface LocationLink {
  href: string
  title: string
  current: boolean
}

interface Props {
  homeHref: string
  /** 상위 메뉴 (상단 메뉴 전체) */
  primary: LocationLink[]
  /** 지금 묶음의 하위 페이지 — 비어 있으면 둘째 칸 없이 */
  secondary: LocationLink[]
}

const Arrow = () => (
  <svg className="luma-sub-top-menu__arrow" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
    <path d="m4 6 4 4 4-4" />
  </svg>
)

function Dropdown({ id, kind, label, links, open, onToggle, onClose }: {
  id: string
  kind: 'primary' | 'secondary'
  label: string
  links: LocationLink[]
  open: boolean
  onToggle: () => void
  onClose: () => void
}) {
  const current = links.find((l) => l.current)?.title ?? links[0]?.title ?? ''
  const button = useRef<HTMLButtonElement>(null)
  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      onClose()
      button.current?.focus()
      event.preventDefault()
      return
    }
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return
    event.preventDefault()
    if (!open) onToggle()
    const anchors = [...event.currentTarget.querySelectorAll<HTMLAnchorElement>('.luma-sub-top-menu__list a')]
    const index = anchors.indexOf(document.activeElement as HTMLAnchorElement)
    const next =
      event.key === 'Home' ? 0 : event.key === 'End' ? anchors.length - 1 : event.key === 'ArrowDown' ? (index + 1) % anchors.length : index <= 0 ? anchors.length - 1 : index - 1
    // 패널이 열린 뒤 (inert 해제) 옮긴다
    requestAnimationFrame(() => anchors[next]?.focus())
  }
  return (
    <div className={`luma-sub-top-menu__location luma-sub-top-menu__location--${kind}${open ? ' is-open' : ''}`} onKeyDown={onKeyDown}>
      <button ref={button} className="luma-sub-top-menu__button" type="button" aria-expanded={open} aria-controls={id} aria-label={`${label}: ${current}`} onClick={onToggle}>
        <span>{current}</span>
        <Arrow />
      </button>
      <div className="luma-sub-top-menu__panel" id={id} aria-hidden={!open} inert={!open}>
        <div className="luma-sub-top-menu__overflow">
          <ul className="luma-sub-top-menu__list">
            {links.map((link) => (
              <li key={link.href} className={link.current ? 'is-current' : undefined}>
                <a href={link.href} aria-current={link.current ? 'page' : undefined}>
                  {link.title}
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  )
}

/** 서브 페이지 위치 메뉴 — 목업 .dental-sub-top-menu (홈 · 상위 메뉴 · 하위 페이지를 눌러 펼침, T-318b) */
export function SubLocation({ homeHref, primary, secondary }: Props) {
  const [open, setOpen] = useState<'primary' | 'secondary' | null>(null)
  const nav = useRef<HTMLElement>(null)
  useEffect(() => {
    if (!open) return
    const close = (event: Event) => {
      if (!nav.current?.contains(event.target as Node)) setOpen(null)
    }
    document.addEventListener('pointerdown', close)
    document.addEventListener('focusin', close)
    return () => {
      document.removeEventListener('pointerdown', close)
      document.removeEventListener('focusin', close)
    }
  }, [open])
  const toggle = (kind: 'primary' | 'secondary') => () => setOpen((now) => (now === kind ? null : kind))
  return (
    <nav ref={nav} className="luma-sub-top-menu" aria-label="현재 페이지 경로">
      <div className="luma-sub-top-menu__inner">
        <a href={homeHref} className="luma-sub-home" aria-label="홈으로">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
            <path d="m3 10 9-7 9 7M5 9v12h14V9M10 21v-8h4v8" />
          </svg>
        </a>
        <Dropdown id="luma-location-primary" kind="primary" label="상위 메뉴" links={primary} open={open === 'primary'} onToggle={toggle('primary')} onClose={() => setOpen(null)} />
        {secondary.length > 0 && (
          <Dropdown id="luma-location-secondary" kind="secondary" label="서브페이지" links={secondary} open={open === 'secondary'} onToggle={toggle('secondary')} onClose={() => setOpen(null)} />
        )}
      </div>
    </nav>
  )
}
