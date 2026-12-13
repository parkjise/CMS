'use client'

import type { ReactNode } from 'react'

/** 퀵메뉴의 간편예약 창을 여는 이벤트 이름 — QuickMenu 가 듣는다 */
export const CONSULT_OPEN_EVENT = 'luma:consult-open'

interface Props {
  /** 간편예약 창이 없을 때(퀵메뉴를 끈 경우) 갈 주소 */
  href: string
  className: string
  label: string
  children: ReactNode
}

/**
 * 간편예약 창 열기 링크 — 목업 data-consult-open (T-318a).
 * 퀵메뉴가 있으면 창을 열고, 없으면 링크 그대로 이동한다.
 */
export function ConsultOpenLink({ href, className, label, children }: Props) {
  return (
    <a
      href={href}
      className={className}
      aria-label={label}
      onClick={(e) => {
        if (e.defaultPrevented || e.metaKey || e.ctrlKey) return
        const opened = !window.dispatchEvent(new CustomEvent(CONSULT_OPEN_EVENT, { cancelable: true }))
        if (opened) e.preventDefault()
      }}
    >
      {children}
    </a>
  )
}
