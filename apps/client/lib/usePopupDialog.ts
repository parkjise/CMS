'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { selectEditingUi, useEditStore } from '@/lib/editStore'
import { useDesignCanvas } from '@/lib/designCanvas'
import { livePopups, type PublicPopup } from '@/lib/publicSite.types'

/** '오늘 하루 보지 않기' — 사업체마다 따로, 24시간 */
export const hiddenKey = (tenantSlug: string) => `cms_popup_hidden_until:${tenantSlug}`
const HIDE_MS = 24 * 60 * 60 * 1000
// 닫힐 때 흐려지는 시간 (스타일 transition 과 같게)
export const POPUP_FADE_MS = 250

const hiddenNow = (tenantSlug: string): boolean => {
  try {
    const until = Number(window.localStorage.getItem(hiddenKey(tenantSlug)))
    return Number.isFinite(until) && Date.now() < until
  } catch {
    return false
  }
}

const hideForToday = (tenantSlug: string) => {
  try {
    window.localStorage.setItem(hiddenKey(tenantSlug), String(Date.now() + HIDE_MS))
  } catch {
    // 저장할 수 없는 환경(사생활 보호 모드 등) — 이번만 닫는다
  }
}

interface Options {
  popups: PublicPopup[]
  tenantSlug: string
  /** 열리고 닫힐 때 — dyna 는 메인 슬라이드를 멈춘다 (popupGate) */
  onOpenChange?: (open: boolean) => void
}

/**
 * 홈페이지 팝업 열기 · 닫기 (T-299, 테마형 공용 T-300)
 * - 지금 노출 기간인 팝업만, 오늘 하루 보지 않기(24시간) · Esc · 편집 모드에서는 띄우지 않음
 * - 열린 동안 본문 스크롤 잠금 · 닫기 버튼에 초점, 닫으면 원래 초점으로
 * 화면(마크업 · 스타일)은 템플릿마다 따로 — dyna 는 SCSS, 테마형은 Tailwind
 */
export function usePopupDialog({ popups, tenantSlug, onOpenChange }: Options) {
  const live = usePopupDialogLive({ popups, tenantSlug, onOpenChange })
  // 스튜디오 캔버스 (T-381) — 저절로 띄우지 않고, 스튜디오에서 고른 팝업 하나만 (기간 밖이어도)
  const canvas = useDesignCanvas()
  if (canvas.active) {
    const chosen = popups.filter((p) => p.id === canvas.popupId)
    return { ...live, items: chosen, visible: chosen.length > 0, canvas: true, closeOne: () => {} }
  }
  return { ...live, canvas: false }
}

function usePopupDialogLive({ popups, tenantSlug, onOpenChange }: Options) {
  const isEditing = useEditStore(selectEditingUi)
  const canvasActive = useDesignCanvas((s) => s.active)
  // 노출 기간 · 숨김 여부는 브라우저 시각 · 저장소로 — 서버 화면과 어긋나지 않게 그린 뒤 정한다
  const [items, setItems] = useState<PublicPopup[]>([])
  const [visible, setVisible] = useState(false)
  const [hideToday, setHideToday] = useState(false)
  const closeRef = useRef<HTMLButtonElement>(null)
  const returnFocus = useRef<HTMLElement | null>(null)
  // 한 번 닫으면 이 화면에서는 다시 띄우지 않는다 (편집 모드를 나와도)
  const dismissed = useRef(false)
  const hideTodayRef = useRef(false)
  const onOpenChangeRef = useRef(onOpenChange)
  useEffect(() => {
    hideTodayRef.current = hideToday
    onOpenChangeRef.current = onOpenChange
  }, [hideToday, onOpenChange])

  useEffect(() => {
    if (canvasActive || dismissed.current || isEditing || hiddenNow(tenantSlug)) return
    const live = livePopups(popups, Date.now())
    if (live.length === 0) return
    returnFocus.current = document.activeElement as HTMLElement | null
    setItems(live)
    setVisible(true)
  }, [popups, tenantSlug, isEditing, canvasActive])

  const close = useCallback(
    (forToday: boolean) => {
      if (forToday) hideForToday(tenantSlug)
      dismissed.current = true
      setVisible(false)
      window.setTimeout(() => setItems([]), POPUP_FADE_MS)
      returnFocus.current?.focus?.({ preventScroll: true })
    },
    [tenantSlug]
  )

  // 열린 동안: 본문 스크롤 잠금 · Esc 로 닫기 · 닫기 버튼에 초점
  useEffect(() => {
    if (!visible) return
    onOpenChangeRef.current?.(true)
    const { overflow } = document.body.style
    document.body.style.overflow = 'hidden'
    closeRef.current?.focus({ preventScroll: true })
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close(hideTodayRef.current)
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = overflow
      onOpenChangeRef.current?.(false)
    }
  }, [visible, close])

  // 편집 모드로 들어가면 바로 닫는다 (다시 보이지 않게 저장하지는 않음)
  useEffect(() => {
    if (isEditing && visible) close(false)
  }, [isEditing, visible, close])

  /** 오늘 하루 보지 않기 — 고르면 바로 닫고 저장한다 (목업 동작) */
  const onHideTodayChange = (checked: boolean) => {
    setHideToday(checked)
    if (checked) close(true)
  }

  /** 팝업마다 따로 띄울 때 그 창만 닫기 — 마지막 창이면 전체 닫기 (T-381) */
  const closeOne = (id: string) => {
    const rest = items.filter((p) => p.id !== id)
    if (rest.length === 0) close(hideToday)
    else setItems(rest)
  }

  return { items, visible, hideToday, onHideTodayChange, close, closeOne, closeRef }
}
