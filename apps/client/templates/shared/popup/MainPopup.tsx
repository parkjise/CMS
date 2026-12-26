'use client'

import { useEffect, useRef } from 'react'
import Swiper from 'swiper'
import { A11y, Autoplay, Pagination } from 'swiper/modules'
import type { PublicPopup } from '@/lib/publicSite.types'
import { usePopupDialog } from '@/lib/usePopupDialog'
import { popupHref } from '@/lib/popupLink'
import { popupGate } from './popupGate'
import { groupPopups, mobileModeOf, placedPopupAttrs, popupFloatingKey, separateOnPc } from '@/lib/popupLayout'
import { useNarrowScreen } from '@/lib/useNarrowScreen'

export { hiddenKey } from '@/lib/usePopupDialog'

interface MainPopupProps {
  popups: PublicPopup[]
  tenantSlug: string
}

/**
 * 메인 팝업 — 목업 components/popup.html + assets/js/popup.js (T-299)
 * - 관리자 [사이트 관리 › 팝업 관리]에서 올린 팝업 중 지금 노출 기간인 것만, 여러 장이면 넘기기(1 / 3)
 * - 열고 닫기 · 오늘 하루 보지 않기 · Esc · 편집 모드 처리는 공용 usePopupDialog (테마형과 같이)
 * - 열린 동안 메인 슬라이드를 멈춘다 (popupGate)
 * - 위치 · 크기 (T-381): PC 는 팝업마다 따로(자리 · 크기를 바꿨으면), 휴대폰은 가운데 · 아래 시트
 */
export function MainPopup({ popups, tenantSlug }: MainPopupProps) {
  const dialog = usePopupDialog({ popups, tenantSlug, onOpenChange: popupGate.set })
  const { items, visible, hideToday, onHideTodayChange, close, closeOne, closeRef, canvas } = dialog
  const narrow = useNarrowScreen()
  const viewportRef = useRef<HTMLDivElement>(null)
  const paginationRef = useRef<HTMLDivElement>(null)
  const separate = !narrow && (canvas || separateOnPc(items))

  // 두 장 이상이면 넘기기 — 자동 넘김 · 1 / 3 표시
  useEffect(() => {
    if (!visible || separate || items.length < 2 || !viewportRef.current) return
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
  }, [visible, separate, items.length])

  if (items.length === 0) return null

  const visibleClass = visible ? ' is-visible' : ''
  // 스튜디오 캔버스에서는 배경 없이 고른 팝업만
  const backdrop = !canvas && (
    <div
      className={`main-popup-bg${visibleClass}`}
      aria-hidden="true"
      onClick={() => close(hideToday)}
    />
  )
  const image = (popup: PublicPopup) => {
    const img = <img src={popup.image_url} alt={popup.title} decoding="async" />
    return (
      <div className="main-popup__img">
        {popup.link_url ? (
          <a
            href={popupHref(tenantSlug, popup.link_url)}
            {...(popup.new_window ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
          >
            {img}
          </a>
        ) : (
          img
        )}
      </div>
    )
  }
  const bar = (onClose: () => void, focus: boolean, fraction?: boolean) => (
    <div className="main-popup-close-wrap">
      <label className="main-popup__check-label">
        <input
          type="checkbox"
          className="sr-only"
          checked={hideToday}
          onChange={(e) => onHideTodayChange(e.target.checked)}
        />
        <span className="main-popup__check-icon" aria-hidden="true">
          <svg viewBox="0 0 512 512" fill="currentColor">
            <path d="M256 512A256 256 0 1 0 256 0a256 256 0 1 0 0 512zM369 209L241 337c-9.4 9.4-24.6 9.4-33.9 0l-64-64c-9.4-9.4-9.4-24.6 0-33.9s24.6-9.4 33.9 0l47 47L335 175c9.4-9.4 24.6-9.4 33.9 0s9.4 24.6 0 33.9z" />
          </svg>
        </span>
        <span className="main-popup__check-text">오늘 하루 보지 않기</span>
      </label>

      {fraction && <div className="swiper-pagination" ref={paginationRef} />}

      <button type="button" className="main-popup-close" ref={focus ? closeRef : undefined} onClick={onClose}>
        닫기
      </button>
    </div>
  )

  // PC · 팝업마다 따로 (T-381) — 자리를 정한 것은 그 자리, 나머지는 가운데 나란히
  if (separate) {
    const { placed, centered } = groupPopups(items, 'code')
    const popupWindow = (popup: PublicPopup, first: boolean) => (
      <div className={`main-popup-wrap main-popup-wrap--placed${visibleClass}`} role="dialog" aria-label={`알림 팝업 ${popup.title}`}>
        <div className="main-popup">
          <div className="main-popup__body">{image(popup)}</div>
          {bar(() => closeOne(popup.id), first)}
        </div>
      </div>
    )
    return (
      <>
        {backdrop}
        {centered.length > 0 && (
          <div className="main-popup-row" data-testid="main-popup-row">
            {centered.map(({ popup, width }, i) => (
              <div
                key={popup.id}
                className="main-popup-row__item"
                data-floating-key={popupFloatingKey(popup.id)}
                data-floating-drag=""
                style={{ width: `min(${width}px, calc(100vw - 40px))` }}
              >
                {popupWindow(popup, i === 0)}
              </div>
            ))}
          </div>
        )}
        {placed.map(({ popup, pc, width }, i) => (
          <div
            key={popup.id}
            className="main-popup-place"
            data-floating-key={popupFloatingKey(popup.id)}
            {...placedPopupAttrs(pc, width)}
          >
            {popupWindow(popup, centered.length === 0 && i === 0)}
          </div>
        ))}
      </>
    )
  }

  const sheet = mobileModeOf(items) === 'sheet' ? ' main-popup-wrap--sheet' : ''
  return (
    <>
      {backdrop}
      <div
        className={`main-popup-wrap${sheet}${visibleClass}`}
        role="dialog"
        aria-modal="true"
        aria-label="알림 팝업"
      >
        <div className="main-popup">
          <div className="main-popup__body">
            <div className="swiper main-popup-slide" ref={viewportRef}>
              <div className="swiper-wrapper">
                {items.map((popup) => (
                  <div className="swiper-slide" key={popup.id}>
                    {image(popup)}
                  </div>
                ))}
              </div>
            </div>
          </div>
          {bar(() => close(hideToday), true, items.length > 1)}
        </div>
      </div>
    </>
  )
}
