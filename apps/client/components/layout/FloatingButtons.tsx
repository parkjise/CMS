'use client'

import { type ReactNode, useEffect, useState } from 'react'
import { ArrowUp, CalendarCheck, MessageCircle, Pencil, Phone } from 'lucide-react'
import type { FloatingKey, FloatingLayout } from '@cms/types'
import {
  arrangeFloatingIn,
  consultHref,
  enabledOr,
  floatingAttrs,
  hiddenOn,
  isExternal,
} from '@/lib/floatingLayout'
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
  /** 스튜디오에서 저장한 자리 · 켜기 (T-380a) — 없거나 layout 이 비면 예전 그대로 */
  floating?: FloatingConfig
}

export interface FloatingConfig {
  layout: FloatingLayout | null | undefined
  /** 지금 페이지 — 페이지마다 숨기기 */
  pageKey?: string
  /** 전화 버튼 번호 — 사이트 기본정보 */
  phone?: string | null
  /** 이 사이트 주소 앞부분 — 상담 버튼 page:{주소} 를 잇는다 ('' = 연결 도메인, '/{slug}') */
  pageBase: string
}

const SCROLL_TRIGGER = 200

export function FloatingButtons({
  kakaoUrl,
  showKakao = true,
  kakaoPosition = 'BOTTOM_RIGHT',
  withScrollTop = true,
  side = 'right',
  floating,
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

  // 화면 밖 · 겹침 비키기 (T-380a) — 처음 · 화면 크기 바뀔 때 · 맨 위로 버튼이 나타날 때
  useEffect(() => {
    let frame = 0
    const run = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => arrangeFloatingIn(document, window))
    }
    run()
    const later = window.setTimeout(run, 400)
    window.addEventListener('resize', run)
    return () => {
      cancelAnimationFrame(frame)
      window.clearTimeout(later)
      window.removeEventListener('resize', run)
    }
  }, [showScrollTop, floating?.layout])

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

  // 관리자가 스튜디오에서 저장한 자리 (T-380a) — 없으면 예전 그대로
  if (floating?.layout) {
    return (
      <PlacedButtons
        floating={floating as FloatingConfig & { layout: FloatingLayout }}
        side={side}
        kakaoButton={kakaoButton}
        kakaoDefault={kakaoVisible}
        kakaoSide={kakaoSide}
        withScrollTop={withScrollTop}
        showScrollTop={showScrollTop}
        editButton={showAuthButton ? <EditModeButton onClick={enterEditMode} /> : null}
      />
    )
  }

  return (
    <>
      <div
        data-testid="floating-buttons"
        data-floating-key="buttons"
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

        {showAuthButton && <EditModeButton onClick={enterEditMode} />}
      </div>

      {/* 버튼 묶음과 다른 쪽을 고르면 카카오톡만 그쪽에 — 편집 · 맨 위로 버튼은 그대로 */}
      {kakaoVisible && kakaoSide !== side && (
        <div
          className={`pointer-events-none fixed bottom-6 z-50 ${kakaoSide === 'left' ? 'left-6' : 'right-6'}`}
          data-testid={`kakao-${kakaoSide}`}
          data-floating-key="kakao"
        >
          {kakaoButton}
        </div>
      )}
    </>
  )
}

const ROUND =
  'pointer-events-auto flex h-12 w-12 items-center justify-center rounded-[var(--border-radius-pill)] shadow-[var(--shadow-floating)] transition'
const PLAIN = `${ROUND} border border-[color:var(--color-border)] bg-[var(--color-background)] text-[color:var(--color-text-secondary)] hover:bg-[var(--color-surface)]`

const EditModeButton = ({ onClick }: { onClick: () => void }) => (
  <button
    type="button"
    onClick={onClick}
    aria-label="편집 모드"
    className={[
      'pointer-events-auto flex items-center gap-2 rounded-[var(--border-radius-pill)] px-4 py-3 text-sm font-medium shadow-[var(--shadow-floating)] transition',
      'bg-[var(--color-primary)] text-[color:var(--color-on-primary)] hover:bg-[var(--color-primary-hover)]',
    ].join(' ')}
  >
    <Pencil className="h-4 w-4" />
    <span className="hidden sm:inline">편집 모드</span>
  </button>
)

interface PlacedButtonsProps {
  floating: FloatingConfig & { layout: FloatingLayout }
  side: 'right' | 'left'
  kakaoButton: ReactNode
  kakaoDefault: boolean
  kakaoSide: 'right' | 'left'
  withScrollTop: boolean
  showScrollTop: boolean
  editButton: ReactNode
}

const corner = (side: 'right' | 'left') =>
  side === 'left' ? 'left-6 items-start' : 'right-6 items-end'

/**
 * 저장한 자리대로 (T-380a, 기획 5.4) — 묶음(기본)이면 한 덩어리로, 풀면 버튼마다 따로.
 * 편집 모드 버튼은 옮기지 않고 늘 기본 자리 — 다른 버튼이 비켜 간다.
 */
function PlacedButtons({
  floating,
  side,
  kakaoButton,
  kakaoDefault,
  kakaoSide,
  withScrollTop,
  showScrollTop,
  editButton,
}: PlacedButtonsProps) {
  const { layout, pageKey, phone } = floating
  const items = layout.items
  const groupHidden = layout.grouped && hiddenOn(items.buttons, pageKey)
  const on = (key: FloatingKey, fallback: boolean) =>
    enabledOr(items[key], fallback) && !hiddenOn(items[key], pageKey) && !groupHidden

  const consult = consultHref(layout, (key) =>
    key === 'home' ? floating.pageBase || '/' : `${floating.pageBase}/${key}`
  )
  const tel = phone ? phone.replace(/[^0-9+]/g, '') : ''
  const buttons: { key: FloatingKey; node: ReactNode }[] = []
  if (on('top', withScrollTop) && showScrollTop) {
    buttons.push({
      key: 'top',
      node: (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          aria-label="맨 위로"
          className={PLAIN}
        >
          <ArrowUp className="h-5 w-5" />
        </button>
      ),
    })
  }
  if (tel && on('call', false)) {
    buttons.push({
      key: 'call',
      node: (
        <a href={`tel:${tel}`} aria-label="전화 걸기" className={PLAIN}>
          <Phone className="h-5 w-5" />
        </a>
      ),
    })
  }
  if (consult && on('consult', false)) {
    const external = isExternal(consult)
    buttons.push({
      key: 'consult',
      node: (
        <a
          href={consult}
          aria-label={external ? '상담 · 예약 (새 창)' : '상담 · 예약'}
          {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
          className={`${ROUND} bg-[var(--color-primary)] text-[color:var(--color-on-primary)] hover:bg-[var(--color-primary-hover)]`}
        >
          <CalendarCheck className="h-5 w-5" />
        </a>
      ),
    })
  }
  if (kakaoButton && on('kakao', kakaoDefault)) buttons.push({ key: 'kakao', node: kakaoButton })

  // 묶음인데 묶음 자리가 없고 예전 카카오 위치가 다른 쪽이면 카카오만 그쪽에 (T-331 그대로)
  const groupPlaced = Boolean(items.buttons?.pc || items.buttons?.mobile)
  const kakaoApart = layout.grouped && !groupPlaced && kakaoSide !== side

  const box = (
    key: string,
    attrs: ReturnType<typeof floatingAttrs>,
    cornerSide: 'right' | 'left',
    children: ReactNode
  ) => (
    <div
      key={key}
      data-testid={`floating-${key}`}
      data-floating=""
      data-floating-key={key}
      {...attrs}
      className={`pointer-events-none fixed bottom-6 z-50 flex flex-col gap-3 ${corner(cornerSide)}`}
    >
      {children}
    </div>
  )

  let placed: ReactNode
  if (layout.grouped) {
    const inGroup = buttons.filter((b) => !(kakaoApart && b.key === 'kakao'))
    const apart = buttons.find((b) => kakaoApart && b.key === 'kakao')
    placed = (
      <>
        {inGroup.length > 0 &&
          box(
            'buttons',
            floatingAttrs(items.buttons),
            side,
            inGroup.map((b) => (
              <span key={b.key} className="contents">
                {b.node}
              </span>
            ))
          )}
        {apart && box('kakao', {}, kakaoSide, apart.node)}
      </>
    )
  } else {
    placed = buttons.map((b) =>
      box(b.key, floatingAttrs(items[b.key]), b.key === 'kakao' ? kakaoSide : side, b.node)
    )
  }

  return (
    <>
      {placed}
      {editButton && (
        <div
          data-testid="floating-edit"
          data-floating="fixed"
          className={`pointer-events-none fixed bottom-6 z-50 flex flex-col ${corner(side)}`}
        >
          {editButton}
        </div>
      )}
    </>
  )
}
