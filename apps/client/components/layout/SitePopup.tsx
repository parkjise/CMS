'use client'

import { useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { PublicPopup } from '@/lib/publicSite.types'
import { usePopupDialog } from '@/lib/usePopupDialog'
import { popupHref } from '@/lib/popupLink'
import { groupPopups, mobileModeOf, placedPopupAttrs, popupFloatingKey, separateOnPc } from '@/lib/popupLayout'
import { useNarrowScreen } from '@/lib/useNarrowScreen'

const AUTOPLAY_MS = 4500

interface SitePopupProps {
  popups: PublicPopup[]
  tenantSlug: string
}

/**
 * 테마형 홈페이지 팝업 (T-300) — dyna 메인 팝업(T-299)과 같은 동작을 테마 색으로
 * - 열고 닫기 · 오늘 하루 보지 않기 · Esc · 편집 모드 처리는 공용 usePopupDialog
 * - 여러 장이면 좌우 넘기기 · 1 / 3 표시 · 자동 넘김(마우스를 올리거나 움직임 줄이기 설정이면 멈춤)
 * - 위치 · 크기 (T-381): PC 는 팝업마다 따로(자리 · 크기를 바꿨으면), 휴대폰은 가운데 · 아래 시트
 */
export function SitePopup({ popups, tenantSlug }: SitePopupProps) {
  const { items, visible, hideToday, onHideTodayChange, close, closeOne, closeRef, canvas } = usePopupDialog({
    popups,
    tenantSlug,
  })
  const narrow = useNarrowScreen()
  const separate = !narrow && (canvas || separateOnPc(items))
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const count = items.length
  const current = count > 0 ? index % count : 0

  useEffect(() => {
    if (!visible || separate || count < 2 || paused) return
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    const timer = window.setInterval(() => setIndex((i) => (i + 1) % count), AUTOPLAY_MS)
    return () => window.clearInterval(timer)
  }, [visible, separate, count, paused])

  if (count === 0) return null

  const go = (step: number) => setIndex((i) => (i + step + count) % count)
  const fade = visible ? 'opacity-100' : 'pointer-events-none opacity-0'

  // 스튜디오 캔버스에서는 배경 없이 고른 팝업만
  const backdrop = !canvas && (
    <div
      className={`fixed inset-0 z-[900] bg-black/60 transition-opacity duration-[250ms] ${fade}`}
      aria-hidden="true"
      data-testid="site-popup-bg"
      onClick={() => close(hideToday)}
    />
  )

  // PC · 팝업마다 따로 (T-381) — 자리를 정한 것은 그 자리, 나머지는 가운데 나란히
  if (separate) {
    const { placed, centered } = groupPopups(items, 'theme')
    const popupWindow = (popup: PublicPopup, first: boolean) => (
      <div
        role="dialog"
        aria-label={`알림 팝업 ${popup.title}`}
        className={`overflow-hidden rounded-2xl bg-[var(--color-background)] shadow-2xl transition-opacity duration-[250ms] ${fade}`}
      >
        <PopupImage popup={popup} tenantSlug={tenantSlug} />
        <div className="flex items-center gap-3 bg-[var(--color-primary)] px-4 py-3 text-sm text-[var(--color-on-primary)]">
          <label className="flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              className="h-4 w-4 accent-[var(--color-on-primary)]"
              checked={hideToday}
              onChange={(e) => onHideTodayChange(e.target.checked)}
            />
            오늘 하루 보지 않기
          </label>
          <button
            type="button"
            ref={first ? closeRef : undefined}
            onClick={() => closeOne(popup.id)}
            className="ml-auto font-semibold hover:underline"
          >
            닫기
          </button>
        </div>
      </div>
    )
    return (
      <>
        {backdrop}
        {centered.length > 0 && (
          <div
            data-testid="site-popup-row"
            className="pointer-events-none fixed inset-0 z-[910] flex flex-wrap items-center justify-center gap-5 p-5"
          >
            {centered.map(({ popup, width }, i) => (
              <div
                key={popup.id}
                className="pointer-events-auto"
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
            className="fixed z-[910]"
            data-floating-key={popupFloatingKey(popup.id)}
            {...placedPopupAttrs(pc, width)}
          >
            {popupWindow(popup, centered.length === 0 && i === 0)}
          </div>
        ))}
      </>
    )
  }

  // 휴대폰 아래 시트 — 화면 아래에 붙여 올라온다
  const sheet =
    mobileModeOf(items) === 'sheet'
      ? 'max-md:bottom-0 max-md:left-0 max-md:top-auto max-md:w-full max-md:max-w-none max-md:translate-x-0 max-md:translate-y-0 max-md:[&>div]:rounded-b-none'
      : ''
  return (
    <>
      {backdrop}
      <div
        className={`fixed left-1/2 top-1/2 z-[910] w-[calc(100%-32px)] max-w-[420px] -translate-x-1/2 -translate-y-1/2 transition-opacity duration-[250ms] ${sheet} ${fade}`}
        role="dialog"
        aria-modal="true"
        aria-label="알림 팝업"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
      >
        <div className="overflow-hidden rounded-2xl bg-[var(--color-background)] shadow-2xl">
          <div className="relative">
            {items.map((popup, i) => {
              return (
                <div
                  key={popup.id}
                  className={i === current ? 'block' : 'hidden'}
                  aria-hidden={i !== current}
                  role={count > 1 ? 'group' : undefined}
                  aria-label={count > 1 ? `${i + 1} / ${count}` : undefined}
                >
                  <PopupImage popup={popup} tenantSlug={tenantSlug} />
                </div>
              )
            })}

            {count > 1 && (
              <>
                <button
                  type="button"
                  aria-label="이전 팝업"
                  onClick={() => go(-1)}
                  className="absolute left-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/40 text-white transition-colors hover:bg-black/60"
                >
                  <ChevronLeft size={20} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label="다음 팝업"
                  onClick={() => go(1)}
                  className="absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/40 text-white transition-colors hover:bg-black/60"
                >
                  <ChevronRight size={20} aria-hidden="true" />
                </button>
              </>
            )}
          </div>

          <div className="flex items-center gap-3 bg-[var(--color-primary)] px-4 py-3 text-sm text-[var(--color-on-primary)]">
            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                className="h-4 w-4 accent-[var(--color-on-primary)]"
                checked={hideToday}
                onChange={(e) => onHideTodayChange(e.target.checked)}
              />
              오늘 하루 보지 않기
            </label>

            {count > 1 && (
              <span className="ml-auto tabular-nums" data-testid="site-popup-fraction">
                {current + 1} / {count}
              </span>
            )}

            <button
              type="button"
              ref={closeRef}
              onClick={() => close(hideToday)}
              className={`${count > 1 ? '' : 'ml-auto '}font-semibold hover:underline`}
            >
              닫기
            </button>
          </div>
        </div>
      </div>
    </>
  )
}

function PopupImage({ popup, tenantSlug }: { popup: PublicPopup; tenantSlug: string }) {
  const img = (
    <img src={popup.image_url} alt={popup.title} decoding="async" className="block max-h-[70vh] w-full object-contain" />
  )
  return popup.link_url ? (
    <a
      href={popupHref(tenantSlug, popup.link_url)}
      {...(popup.new_window ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
    >
      {img}
    </a>
  ) : (
    img
  )
}
