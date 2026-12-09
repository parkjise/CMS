'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Swiper from 'swiper'
import { A11y, Autoplay, Pagination } from 'swiper/modules'
import { selectEditingUi, useEditStore } from '@/lib/editStore'
import { livePopups, type PublicPopup } from '@/lib/publicSite.types'
import { popupGate } from '../../popupGate'

/** '오늘 하루 보지 않기' — 사업체마다 따로, 24시간 */
export const hiddenKey = (tenantSlug: string) => `cms_popup_hidden_until:${tenantSlug}`
const HIDE_MS = 24 * 60 * 60 * 1000
// 닫힐 때 흐려지는 시간 (스타일 transition 과 같게)
const FADE_MS = 250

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

interface MainPopupProps {
  popups: PublicPopup[]
  tenantSlug: string
}

/**
 * 메인 팝업 — 목업 components/popup.html + assets/js/popup.js (T-299)
 * - 관리자 [사이트 관리 › 팝업 관리]에서 올린 팝업 중 지금 노출 기간인 것만, 여러 장이면 넘기기(1 / 3)
 * - 오늘 하루 보지 않기(24시간) · 닫기 · 배경 누르기 · Esc
 * - 열린 동안 본문 스크롤과 메인 슬라이드를 멈춘다 (popupGate)
 * - 편집 모드에서는 띄우지 않는다
 */
export function MainPopup({ popups, tenantSlug }: MainPopupProps) {
  const isEditing = useEditStore(selectEditingUi)
  // 노출 기간 · 숨김 여부는 브라우저 시각 · 저장소로 — 서버 화면과 어긋나지 않게 그린 뒤 정한다
  const [items, setItems] = useState<PublicPopup[]>([])
  const [visible, setVisible] = useState(false)
  const [hideToday, setHideToday] = useState(false)
  const viewportRef = useRef<HTMLDivElement>(null)
  const paginationRef = useRef<HTMLDivElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const returnFocus = useRef<HTMLElement | null>(null)
  // 한 번 닫으면 이 화면에서는 다시 띄우지 않는다 (편집 모드를 나와도)
  const dismissed = useRef(false)
  const hideTodayRef = useRef(false)
  useEffect(() => {
    hideTodayRef.current = hideToday
  }, [hideToday])

  useEffect(() => {
    if (dismissed.current || isEditing || hiddenNow(tenantSlug)) return
    const live = livePopups(popups, Date.now())
    if (live.length === 0) return
    returnFocus.current = document.activeElement as HTMLElement | null
    setItems(live)
    setVisible(true)
  }, [popups, tenantSlug, isEditing])

  const close = useCallback(
    (forToday: boolean) => {
      if (forToday) hideForToday(tenantSlug)
      dismissed.current = true
      setVisible(false)
      window.setTimeout(() => setItems([]), FADE_MS)
      returnFocus.current?.focus?.({ preventScroll: true })
    },
    [tenantSlug],
  )

  // 열린 동안: 본문 스크롤 잠금 · 메인 슬라이드 정지 · Esc 로 닫기 · 닫기 버튼에 초점
  useEffect(() => {
    if (!visible) return
    popupGate.set(true)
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
      popupGate.set(false)
    }
  }, [visible, close])

  // 편집 모드로 들어가면 바로 닫는다 (다시 보이지 않게 저장하지는 않음)
  useEffect(() => {
    if (isEditing && visible) close(false)
  }, [isEditing, visible, close])

  // 두 장 이상이면 넘기기 — 자동 넘김 · 1 / 3 표시
  useEffect(() => {
    if (!visible || items.length < 2 || !viewportRef.current) return
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const swiper = new Swiper(viewportRef.current, {
      modules: [A11y, Autoplay, Pagination],
      loop: true,
      speed: 800,
      autoplay: reduceMotion
        ? false
        : { delay: 4500, disableOnInteraction: false, pauseOnMouseEnter: true },
      pagination: { el: paginationRef.current, type: 'fraction' },
      a11y: { slideLabelMessage: '{{index}} / {{slidesLength}}' },
    })
    return () => swiper.destroy(true, true)
  }, [visible, items.length])

  if (items.length === 0) return null

  const visibleClass = visible ? ' is-visible' : ''
  return (
    <>
      <div className={`main-popup-bg${visibleClass}`} aria-hidden="true" onClick={() => close(hideToday)} />
      <div
        className={`main-popup-wrap${visibleClass}`}
        role="dialog"
        aria-modal="true"
        aria-label="알림 팝업"
      >
        <div className="main-popup">
          <div className="main-popup__body">
            <div className="swiper main-popup-slide" ref={viewportRef}>
              <div className="swiper-wrapper">
                {items.map((popup) => {
                  const img = <img src={popup.image_url} alt={popup.title} decoding="async" />
                  return (
                    <div className="swiper-slide" key={popup.id}>
                      <div className="main-popup__img">
                        {popup.link_url ? (
                          <a
                            href={popup.link_url}
                            {...(popup.new_window ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                          >
                            {img}
                          </a>
                        ) : (
                          img
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>

          <div className="main-popup-close-wrap">
            <label className="main-popup__check-label">
              <input
                type="checkbox"
                className="sr-only"
                checked={hideToday}
                // 목업처럼 고르면 바로 닫고 저장한다
                onChange={(e) => {
                  setHideToday(e.target.checked)
                  if (e.target.checked) close(true)
                }}
              />
              <span className="main-popup__check-icon" aria-hidden="true">
                <svg viewBox="0 0 512 512" fill="currentColor">
                  <path d="M256 512A256 256 0 1 0 256 0a256 256 0 1 0 0 512zM369 209L241 337c-9.4 9.4-24.6 9.4-33.9 0l-64-64c-9.4-9.4-9.4-24.6 0-33.9s24.6-9.4 33.9 0l47 47L335 175c9.4-9.4 24.6-9.4 33.9 0s9.4 24.6 0 33.9z" />
                </svg>
              </span>
              <span className="main-popup__check-text">오늘 하루 보지 않기</span>
            </label>

            {items.length > 1 && <div className="swiper-pagination" ref={paginationRef} />}

            <button type="button" className="main-popup-close" ref={closeRef} onClick={() => close(hideToday)}>
              닫기
            </button>
          </div>
        </div>
      </div>
    </>
  )
}
