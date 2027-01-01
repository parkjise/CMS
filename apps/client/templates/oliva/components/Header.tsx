'use client'

import type { ReactNode } from 'react'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { ArrowIcon } from './ArrowIcon'

export interface OlivaNavLink {
  href: string
  title: string
  /** 드로어에 함께 보일 이탈리아어 이름 (목업 oliva-drawer__link-it) */
  titleIt?: string
  newWindow?: boolean
}

interface HeaderProps {
  brandName: string
  brandSub: string
  homeHref: string
  menu: OlivaNavLink[]
  reservationHref: string
  /** 지금 페이지 주소 — 같은 메뉴에 밑줄(목업 is-active) · aria-current */
  currentHref?: string
  hours?: string
  phone?: string
  /** 헤더 모양 (T-387a) — basic 기본 · center 가운데 로고 · bar 위 안내 띠 (shared/looks chromeLook) */
  look?: string
  /** 위 안내 띠 (T-413a) — 있으면 모양 '위 안내 띠'의 영업시간 띠 대신 */
  notice?: ReactNode
  /** 헤더 디자인 표시 (T-413a, shared/headerStyle) */
  styleAttrs?: Record<string, string>
}

/**
 * 헤더 — 목업 components/header.html (T-303)
 * 스크롤하면 is-scrolled, 좁은 화면은 오른쪽 드로어(Esc · 배경 · 닫기 버튼, 열린 동안 스크롤 잠금)
 */
export function Header({
  brandName,
  brandSub,
  homeHref,
  menu,
  reservationHref,
  currentHref,
  hours,
  phone,
  look = 'basic',
  notice,
  styleAttrs,
}: HeaderProps) {
  const [scrolled, setScrolled] = useState(false)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    if (!open) return
    const { overflow } = document.body.style
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = overflow
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const close = () => setOpen(false)
  const current = (link: OlivaNavLink) =>
    link.href === currentHref ? ({ 'aria-current': 'page' } as const) : {}
  const external = (link: OlivaNavLink) =>
    link.newWindow ? { target: '_blank', rel: 'noopener noreferrer' } : {}

  return (
    <header className={`oliva-header${look !== 'basic' ? ` oliva-header--look-${look}` : ''}${scrolled ? ' is-scrolled' : ''}`}
      {...styleAttrs}
    >
      {notice}
      {!notice && look === 'bar' && (
        // 휴대폰은 전화만 — 전화가 없으면 영업시간을 남긴다
        <div className={`oliva-header__bar${phone ? '' : ' oliva-header__bar--hours-only'}`}>
          {hours && <span className="oliva-header__bar-hours">{hours}</span>}
          {phone && (
            <a className="oliva-header__bar-phone" href={`tel:${phone.replace(/[^0-9+]/g, '')}`}>
              {phone}
            </a>
          )}
        </div>
      )}
      <div className="oliva-header__inner">
        <div className="oliva-header__brand">
          <Link href={homeHref} className="oliva-brand" aria-label={`${brandName} 홈으로 이동`}>
            <span className="oliva-brand__name">{brandName}</span>
            {brandSub && <span className="oliva-brand__sub">{brandSub}</span>}
          </Link>
        </div>

        <nav className="oliva-header__nav" aria-label="주요 메뉴">
          <ul className="oliva-nav-list">
            {menu.map((link) => (
              <li className="oliva-nav-list__item" key={link.href}>
                <a
                  href={link.href}
                  className={`oliva-nav-link${link.href === currentHref ? ' is-active' : ''}`}
                  {...current(link)}
                  {...external(link)}
                >
                  {link.title}
                </a>
              </li>
            ))}
          </ul>
          <a href={reservationHref} className="oliva-btn oliva-btn--primary oliva-header__btn">
            <span>테이블 예약</span>
            <ArrowIcon />
          </a>
        </nav>

        <div className="oliva-header__mobile-actions">
          <a href={reservationHref} className="oliva-btn oliva-btn--primary oliva-header__btn oliva-header__btn--mobile">
            <span>예약</span>
            <ArrowIcon />
          </a>
          <button
            type="button"
            className={`oliva-header__toggle${open ? ' is-active' : ''}`}
            aria-label={open ? '전체 메뉴 닫기' : '전체 메뉴 열기'}
            aria-expanded={open}
            aria-controls="oliva-drawer"
            onClick={() => setOpen((v) => !v)}
          >
            <span className="oliva-header__toggle-bar" />
            <span className="oliva-header__toggle-bar" />
            <span className="oliva-header__toggle-bar" />
          </button>
        </div>
      </div>

      <div className={`oliva-drawer-backdrop${open ? ' is-visible' : ''}`} aria-hidden="true" onClick={close} />
      <nav
        className={`oliva-drawer${open ? ' is-open' : ''}`}
        id="oliva-drawer"
        aria-label="모바일 전체 메뉴"
        aria-hidden={!open}
        inert={!open}
      >
        <div className="oliva-drawer__header">
          <div className="oliva-drawer__brand">
            <span className="oliva-drawer__brand-name">{brandName}</span>
            {brandSub && <span className="oliva-drawer__brand-sub">{brandSub}</span>}
          </div>
          <button type="button" className="oliva-drawer__close" aria-label="메뉴 닫기" onClick={close}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>
        <div className="oliva-drawer__body">
          <ul className="oliva-drawer__list">
            {menu.map((link) => (
              <li className="oliva-drawer__item" key={link.href}>
                <a
                  href={link.href}
                  className={`oliva-drawer__link${link.href === currentHref ? ' is-active' : ''}`}
                  onClick={close}
                  {...current(link)}
                  {...external(link)}
                >
                  {link.titleIt && <span className="oliva-drawer__link-it">{link.titleIt}</span>}
                  <span className="oliva-drawer__link-kr">{link.title}</span>
                </a>
              </li>
            ))}
          </ul>
          <div className="oliva-drawer__action">
            <a href={reservationHref} className="oliva-btn oliva-btn--primary oliva-drawer__btn" onClick={close}>
              <span>테이블 예약하기</span>
              <ArrowIcon />
            </a>
          </div>
          {(hours || phone) && (
            <div className="oliva-drawer__footer">
              {hours && <p className="oliva-drawer__hours">{hours}</p>}
              {phone && (
                <p className="oliva-drawer__tel">
                  전화 문의 <a href={`tel:${phone.replace(/[^0-9+]/g, '')}`}>{phone}</a>
                </p>
              )}
            </div>
          )}
        </div>
      </nav>
    </header>
  )
}
