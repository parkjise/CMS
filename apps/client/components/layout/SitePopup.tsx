'use client'

import { useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { PublicPopup } from '@/lib/publicSite.types'
import { usePopupDialog } from '@/lib/usePopupDialog'
import { popupHref } from '@/lib/popupLink'

const AUTOPLAY_MS = 4500

interface SitePopupProps {
  popups: PublicPopup[]
  tenantSlug: string
}

/**
 * 테마형 홈페이지 팝업 (T-300) — dyna 메인 팝업(T-299)과 같은 동작을 테마 색으로
 * - 열고 닫기 · 오늘 하루 보지 않기 · Esc · 편집 모드 처리는 공용 usePopupDialog
 * - 여러 장이면 좌우 넘기기 · 1 / 3 표시 · 자동 넘김(마우스를 올리거나 움직임 줄이기 설정이면 멈춤)
 */
export function SitePopup({ popups, tenantSlug }: SitePopupProps) {
  const { items, visible, hideToday, onHideTodayChange, close, closeRef } = usePopupDialog({
    popups,
    tenantSlug,
  })
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const count = items.length
  const current = count > 0 ? index % count : 0

  useEffect(() => {
    if (!visible || count < 2 || paused) return
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    const timer = window.setInterval(() => setIndex((i) => (i + 1) % count), AUTOPLAY_MS)
    return () => window.clearInterval(timer)
  }, [visible, count, paused])

  if (count === 0) return null

  const go = (step: number) => setIndex((i) => (i + step + count) % count)
  const fade = visible ? 'opacity-100' : 'pointer-events-none opacity-0'

  return (
    <>
      <div
        className={`fixed inset-0 z-[900] bg-black/60 transition-opacity duration-[250ms] ${fade}`}
        aria-hidden="true"
        data-testid="site-popup-bg"
        onClick={() => close(hideToday)}
      />
      <div
        className={`fixed left-1/2 top-1/2 z-[910] w-[calc(100%-32px)] max-w-[420px] -translate-x-1/2 -translate-y-1/2 transition-opacity duration-[250ms] ${fade}`}
        role="dialog"
        aria-modal="true"
        aria-label="알림 팝업"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
      >
        <div className="overflow-hidden rounded-2xl bg-[var(--color-background)] shadow-2xl">
          <div className="relative">
            {items.map((popup, i) => {
              const img = (
                <img
                  src={popup.image_url}
                  alt={popup.title}
                  decoding="async"
                  className="block max-h-[70vh] w-full object-contain"
                />
              )
              return (
                <div
                  key={popup.id}
                  className={i === current ? 'block' : 'hidden'}
                  aria-hidden={i !== current}
                  role={count > 1 ? 'group' : undefined}
                  aria-label={count > 1 ? `${i + 1} / ${count}` : undefined}
                >
                  {popup.link_url ? (
                    <a
                      href={popupHref(tenantSlug, popup.link_url)}
                      {...(popup.new_window
                        ? { target: '_blank', rel: 'noopener noreferrer' }
                        : {})}
                    >
                      {img}
                    </a>
                  ) : (
                    img
                  )}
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
