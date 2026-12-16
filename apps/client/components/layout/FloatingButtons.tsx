'use client'

import { useEffect, useState } from 'react'
import { ArrowUp, MessageCircle, Pencil } from 'lucide-react'
import { canEditSite, useClientAuthStore } from '@/lib/authStore'
import { useEditStore } from '@/lib/editStore'
import type { FloatingPosition } from '@/lib/publicSite.types'

interface FloatingButtonsProps {
  /** 예전 로그인 창용 — 지금은 쓰지 않는다 (T-332). 부르는 곳을 그대로 두려고 남김 */
  tenantSlug?: string
  kakaoUrl: string | null
  /** 카카오톡 플로팅 노출 · 위치 (T-038-A) — 관리자 'SNS 노출 위치' */
  showKakao?: boolean
  kakaoPosition?: FloatingPosition
  /**
   * 맨 위로 버튼 — 코드형 템플릿은 자체 퀵메뉴(상단으로 · 카카오)가 있어 끈다 (T-125-A)
   */
  withScrollTop?: boolean
  /** 버튼 묶음 위치 — 코드형 템플릿은 오른쪽 퀵메뉴와 겹치지 않게 왼쪽 */
  side?: 'right' | 'left'
}

const SCROLL_TRIGGER = 200

export function FloatingButtons({
  kakaoUrl,
  showKakao = true,
  kakaoPosition = 'BOTTOM_RIGHT',
  withScrollTop = true,
  side = 'right',
}: FloatingButtonsProps) {
  const isLoggedIn = useClientAuthStore((s) => s.isLoggedIn)
  const isInitialized = useClientAuthStore((s) => s.isInitialized)
  const canEdit = useClientAuthStore(canEditSite)
  const isEditMode = useEditStore((s) => s.isEditMode)
  const enterEditMode = useEditStore((s) => s.enterEditMode)

  const [showScrollTop, setShowScrollTop] = useState(false)
  useEffect(() => {
    const onScroll = () => setShowScrollTop(window.scrollY > SCROLL_TRIGGER)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  // 편집 모드 진입 시에는 EditToolbar가 저장/종료를 담당하므로
  // 우하단 토글 버튼은 숨긴다 (중복 UI 제거).
  // 보기 전용 계정은 편집할 수 없으니 버튼도 없다 (T-130)
  // 방문자에게는 [관리자 로그인]을 보이지 않는다 (T-332, 2026-12-16 사용자 결정) — 편집할
  // 수 있는 계정으로 로그인했을 때만 [편집 모드]. 로그인은 /{slug}/login · 관리자 화면에서.
  // 로그인 확인이 끝나기 전에도 그리지 않는다 — 먼저 보였다 사라지는 깜빡임
  const showAuthButton = isInitialized && isLoggedIn && canEdit && !isEditMode

  const kakaoVisible = Boolean(kakaoUrl) && showKakao
  // 고른 쪽이 버튼 묶음과 같으면 묶음 안에, 다르면 따로 띄운다 — 코드형 템플릿은 묶음이
  // 왼쪽이라 오른쪽을 고르면 따로 (T-331)
  const kakaoSide = kakaoPosition === 'BOTTOM_LEFT' ? 'left' : 'right'
  const kakaoButton = kakaoUrl ? (
    <a
      href={kakaoUrl}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="카카오톡 채널"
      className="pointer-events-auto flex h-12 w-12 items-center justify-center rounded-[var(--border-radius-pill)] bg-[var(--color-kakao)] text-[color:var(--color-kakao-text)] shadow-[var(--shadow-floating)] transition hover:brightness-95"
    >
      <MessageCircle className="h-5 w-5" />
    </a>
  ) : null

  return (
    <>
      <div
        data-testid="floating-buttons"
        className={`pointer-events-none fixed bottom-6 z-50 flex flex-col gap-3 ${
          side === 'left' ? 'left-6 items-start' : 'right-6 items-end'
        }`}
      >
        {withScrollTop && showScrollTop && (
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            aria-label="맨 위로"
            className="pointer-events-auto flex h-12 w-12 items-center justify-center rounded-[var(--border-radius-pill)] border border-[color:var(--color-border)] bg-[var(--color-background)] text-[color:var(--color-text-secondary)] shadow-[var(--shadow-floating)] transition hover:bg-[var(--color-surface)]"
          >
            <ArrowUp className="h-5 w-5" />
          </button>
        )}

        {kakaoVisible && kakaoSide === side && kakaoButton}

        {showAuthButton && (
          <button
            type="button"
            onClick={enterEditMode}
            aria-label="편집 모드"
            className={[
              'pointer-events-auto flex items-center gap-2 rounded-[var(--border-radius-pill)] px-4 py-3 text-sm font-medium shadow-[var(--shadow-floating)] transition',
              'bg-[var(--color-primary)] text-[color:var(--color-on-primary)] hover:bg-[var(--color-primary-hover)]',
            ].join(' ')}
          >
            <Pencil className="h-4 w-4" />
            <span className="hidden sm:inline">편집 모드</span>
          </button>
        )}
      </div>

      {/* 버튼 묶음과 다른 쪽을 고르면 카카오톡만 그쪽에 — 편집 · 맨 위로 버튼은 그대로 */}
      {kakaoVisible && kakaoSide !== side && (
        <div
          className={`pointer-events-none fixed bottom-6 z-50 ${kakaoSide === 'left' ? 'left-6' : 'right-6'}`}
          data-testid={`kakao-${kakaoSide}`}
        >
          {kakaoButton}
        </div>
      )}

    </>
  )
}
