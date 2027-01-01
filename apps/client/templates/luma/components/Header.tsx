'use client'

import type { ReactNode } from 'react'
import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'

export interface LumaNavLink {
  /** 없으면 묶음 제목 (메뉴 트리의 그룹) */
  href?: string
  title: string
  newWindow?: boolean
  /** 큰 하위 메뉴 왼쪽의 영문 이름 · 설명 (목업 depth-tit .en · .desc) */
  en?: string
  desc?: string
  children?: LumaNavLink[]
}

interface HeaderProps {
  brandName: string
  brandSub: string
  logoUrl?: string
  homeHref: string
  menu: LumaNavLink[]
  reservationHref: string
  /** 방문자 회원 기능을 켰으면 로그인 주소 */
  loginHref?: string
  phone?: string
  /** 지금 페이지 주소 — aria-current */
  currentHref?: string
  /** 메인처럼 맨 위에서 비주얼 위에 투명하게 겹칠 때 — 서브 페이지는 처음부터 흰 배경 */
  overlay: boolean
  /** 모양 (T-387c) — bar: 위 안내 띠(오늘 진료 시간 · 전화) · solid: 처음부터 흰 바탕 */
  look?: string
  /** 위 안내 띠 왼쪽 글 — 첫 진료 시간 줄 */
  barText?: string
  /** 위 안내 띠 (T-413a) — 있으면 모양 '위 안내 띠'의 영업시간 띠 대신 */
  notice?: ReactNode
  /** 헤더 디자인 표시 (T-413a, shared/headerStyle) */
  styleAttrs?: Record<string, string>
}

const external = (link: LumaNavLink) => (link.newWindow ? { target: '_blank', rel: 'noopener noreferrer' } : {})

/**
 * 헤더 — 목업 components/header.html · main.js initHeader (T-318a)
 * - 스크롤하면 흰 배경(is-scrolled), 메뉴에 마우스 · 키보드가 오면 큰 하위 메뉴(is-open · is-hovered, 150ms 늦게 닫힘)
 * - 좁은 화면은 오른쪽 드로어 (Esc · 배경 · 링크 누르면 닫힘, 열린 동안 스크롤 잠금)
 * - 목업의 언어 선택은 옮기지 않는다 (코드형 템플릿은 다국어 화면이 없다)
 */
export function Header({
  brandName,
  brandSub,
  logoUrl,
  homeHref,
  menu,
  reservationHref,
  loginHref,
  phone,
  currentHref,
  overlay,
  look = 'basic',
  notice,
  styleAttrs,
  barText,
}: HeaderProps) {
  const [scrolled, setScrolled] = useState(false)
  const [drawer, setDrawer] = useState(false)
  const [openIndex, setOpenIndex] = useState<number | null>(null)
  const closeTimer = useRef<number | undefined>(undefined)
  const headerRef = useRef<HTMLElement>(null)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    if (!drawer) return
    const { overflow } = document.body.style
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawer(false)
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = overflow
      window.removeEventListener('keydown', onKey)
    }
  }, [drawer])

  useEffect(() => () => window.clearTimeout(closeTimer.current), [])

  const openMenu = (i: number) => {
    window.clearTimeout(closeTimer.current)
    setOpenIndex(i)
  }
  const closeMenu = () => {
    window.clearTimeout(closeTimer.current)
    closeTimer.current = window.setTimeout(() => setOpenIndex(null), 150)
  }
  const current = (href?: string) => (href && href === currentHref ? ({ 'aria-current': 'page' } as const) : {})
  const tel = phone ? `tel:${phone.replace(/[^0-9+]/g, '')}` : ''
  const solid = look === 'solid' || !overlay || scrolled
  const classes = [
    'luma-header',
    look === 'basic' ? '' : `luma-header--look-${look}`,
    solid ? 'is-scrolled' : '',
    drawer ? 'is-open' : '',
    openIndex !== null ? 'is-hovered' : '',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <header
      className={classes}
      id="header"
      ref={headerRef}
      {...styleAttrs}
      // 실제로 스크롤했을 때만 — is-scrolled 는 겹치지 않는 헤더에서 늘 붙는다 (헤더 디자인 '스크롤한 뒤')
      data-scrolled={scrolled ? '' : undefined}
      onBlur={(e) => {
        if (!headerRef.current?.contains(e.relatedTarget as Node | null)) setOpenIndex(null)
      }}
    >
      {notice}
      {!notice && look === 'bar' && (
        // 위 안내 띠 (T-387c) — 헤더 높이에 들어간다(본문 여백 --header-h 도 같이 늘어남). 휴대폰은 전화만
        <div className={`luma-header__bar${phone ? '' : ' luma-header__bar--hours-only'}`}>
          {barText && <span className="luma-header__bar-hours">{barText}</span>}
          {phone && (
            <a className="luma-header__bar-phone" href={tel}>
              {phone}
            </a>
          )}
        </div>
      )}
      <div className="luma-header__inner">
        <Link href={homeHref} className="luma-brand" aria-label={`${brandName} 홈으로 이동`}>
          {logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- 고객이 올린 로고 (크기 모름)
            <img className="luma-brand__logo" src={logoUrl} alt="" />
          ) : (
            <span className="luma-brand__mark" aria-hidden="true">
              {brandName.trim().charAt(0).toUpperCase()}
            </span>
          )}
          <span className="luma-brand__text">
            <span className="luma-brand__name">{brandName}</span>
            {brandSub && <span className="luma-brand__sub">{brandSub}</span>}
          </span>
        </Link>

        {menu.length > 0 && (
          <nav className="luma-header__nav" aria-label="주요 메뉴">
            <ul className="luma-nav-list" onMouseLeave={closeMenu}>
              {menu.map((link, i) => {
                const children = link.children ?? []
                return (
                  <li
                    className={`luma-nav-list__item${children.length ? ' has-sub' : ''}${openIndex === i ? ' is-open' : ''}`}
                    key={`${link.title}-${i}`}
                    onMouseEnter={() => openMenu(i)}
                  >
                    <a
                      href={link.href ?? children[0]?.href ?? homeHref}
                      className="luma-nav-link"
                      onFocus={() => openMenu(i)}
                      {...current(link.href)}
                      {...external(link)}
                    >
                      <span>{link.title}</span>
                    </a>
                    {children.length > 0 && (
                      <div className="luma-depth2-wrap" aria-label={`${link.title} 세부메뉴`}>
                        <div className="luma-depth-in">
                          <div className="luma-depth-tit">
                            <p className="tit">{link.title}</p>
                            {link.en && <p className="en">{link.en}</p>}
                            {link.desc && <p className="desc">{link.desc}</p>}
                          </div>
                          <ul className="luma-depth2">
                            {children.map((child, j) => (
                              <li key={`${child.title}-${j}`}>
                                <a
                                  href={child.href ?? homeHref}
                                  onFocus={() => openMenu(i)}
                                  {...current(child.href)}
                                  {...external(child)}
                                >
                                  {child.title}
                                </a>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    )}
                  </li>
                )
              })}
            </ul>
          </nav>
        )}

        <div className="luma-header__actions">
          <a href={reservationHref} className="luma-btn luma-btn--primary luma-header__btn">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="3" y="5" width="18" height="16" rx="2" />
              <path d="M3 10h18M8 3v4M16 3v4" />
            </svg>
            예약·상담
          </a>
          {loginHref && (
            <a href={loginHref} className="luma-header__icon" aria-label="로그인">
              <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="12" cy="8" r="4" />
                <path d="M4 21c0-4.2 3.6-7 8-7s8 2.8 8 7" />
              </svg>
            </a>
          )}
          {menu.length > 0 && (
            <button
              type="button"
              className="luma-header__toggle"
              aria-label={drawer ? '전체 메뉴 닫기' : '전체 메뉴 열기'}
              aria-expanded={drawer}
              aria-controls="luma-drawer"
              onClick={() => setDrawer((v) => !v)}
            >
              <span />
              <span />
              <span />
            </button>
          )}
        </div>
      </div>

      <div className={`luma-drawer-backdrop${drawer ? ' is-open' : ''}`} aria-hidden="true" onClick={() => setDrawer(false)} />
      <nav
        className={`luma-drawer${drawer ? ' is-open' : ''}`}
        id="luma-drawer"
        aria-label="모바일 전체 메뉴"
        aria-hidden={!drawer}
        inert={!drawer}
      >
        <div className="luma-drawer__inner">
          <ul className="luma-drawer__list">
            {menu.map((link, i) => (
              <li className="luma-drawer__group" key={`${link.title}-${i}`}>
                <a
                  href={link.href ?? link.children?.[0]?.href ?? homeHref}
                  className="luma-drawer__link"
                  onClick={() => setDrawer(false)}
                  {...current(link.href)}
                  {...external(link)}
                >
                  {String(i + 1).padStart(2, '0')} {link.title}
                </a>
                {(link.children ?? []).length > 0 && (
                  <ul className="luma-drawer__sub">
                    {link.children!.map((child, j) => (
                      <li key={`${child.title}-${j}`}>
                        <a href={child.href ?? homeHref} onClick={() => setDrawer(false)} {...current(child.href)} {...external(child)}>
                          {child.title}
                        </a>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
          <div className="luma-drawer__footer">
            <a href={reservationHref} className="luma-btn luma-btn--primary luma-drawer__cta" onClick={() => setDrawer(false)}>
              온라인 간편 예약
            </a>
            {tel && (
              <p className="luma-drawer__tel">
                대표전화 <a href={tel}>{phone}</a>
              </p>
            )}
          </div>
        </div>
      </nav>
    </header>
  )
}
