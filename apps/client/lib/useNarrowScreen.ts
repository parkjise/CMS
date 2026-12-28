'use client'

import { useSyncExternalStore } from 'react'

/** 휴대폰 폭(768px 미만) — 서버에서는 PC 로 그린다 (팝업은 그린 뒤에 뜨므로 깜빡이지 않는다) */
const QUERY = '(max-width: 767.98px)'

const subscribe = (onChange: () => void) => {
  if (typeof window === 'undefined' || !window.matchMedia) return () => {}
  const mq = window.matchMedia(QUERY)
  mq.addEventListener?.('change', onChange)
  return () => mq.removeEventListener?.('change', onChange)
}

export function useNarrowScreen(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => (typeof window !== 'undefined' && window.matchMedia ? window.matchMedia(QUERY).matches : false),
    () => false
  )
}
