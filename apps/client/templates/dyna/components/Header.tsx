'use client'

import type { ReactNode } from 'react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import MemberAccountLinks from '@/components/member/MemberAccountLinks'
import { useIsMember } from '@/lib/memberStore'

export interface HeaderLink {
  /** 없으면 하위 메뉴 묶음 제목 (T-223) */
  href?: string
  title: string
  /** 새 창 — rel="noopener noreferrer" 를 함께 붙인다 */
  newWindow?: boolean
  /** 전체 메뉴 카드의 영문 이름 (COMPANY 등) — 없으면 안 보인다 */
  en?: string
  /** 하위 메뉴 (T-223) — 넓은 화면은 드롭다운, 전체 메뉴는 카드 안 목록 */
  children?: HeaderLink[]
}

/** 전체 메뉴 고객 상담 카드 · 아래 링크 (목업 all-menu) */
export interface AllMenuInfo {
  phone?: string
  hours: { days: string; time: string }[]
  hoursNote?: string
  /** 브랜드 카드 버튼 — 문의 페이지 */
  contact: { href: string; title: string }
  /** 아래 줄 링크 (약관 · 방침 · 오시는 길) */
  links: { href: string; title: string }[]
}

const newWindow = (link: HeaderLink) =>
  link.newWindow ? ({ target: '_blank', rel: 'noopener noreferrer' } as const) : {}

/** 메뉴 한 칸 — 주소가 없으면 묶음 제목 */
function MenuEntry({ link, className }: { link: HeaderLink; className: string }) {
  if (link.href) {
    return (
      <a className={className} href={link.href} {...newWindow(link)}>
        {link.title}
        {link.newWindow && <span className="sr-only">(새 창)</span>}
      </a>
    )
  }
  return (
    <button className={`${className} header__menu-group`} type="button" aria-haspopup="true">
      {link.title}
    </button>
  )
}

/** 하위 메뉴를 한 줄 목록으로 — 3단계 메뉴는 들여 쓴 칸 (목업 드롭다운은 2단계) */
const flatten = (links: HeaderLink[], depth = 0): { link: HeaderLink; depth: number }[] =>
  links.flatMap((link) => [{ link, depth }, ...flatten(link.children ?? [], depth + 1)])

function SubMenu({ links }: { links: HeaderLink[] }) {
  return (
    <ul className="header__sub-menu">
      {flatten(links).map(({ link, depth }, index) => (
        <li key={`${link.title}-${index}`}>
          <MenuEntry
            link={link}
            className={`header__sub-link${depth > 0 ? ' header__sub-link--child' : ''}`}
          />
        </li>
      ))}
    </ul>
  )
}

interface Props {
  brandName: string
  logoUrl: string
  homeHref: string
  menu: HeaderLink[]
  account: { href: string; title: string }[]
  /** 방문자 로그인 상태에 따라 계정 메뉴 전환 (T-113) */
  tenantSlug: string
  /** 회원 기능(SITE_MEMBER)이 꺼져 있으면 계정 메뉴 숨김 (T-115) */
  memberEnabled?: boolean
  allMenu: AllMenuInfo
  /** 모양 (T-387b) — bar: 위 안내 띠(영업시간 · 전화) · full: 가장자리까지 꽉 찬 띠 */
  look?: string
  /** 위 안내 띠 (T-413a) — 있으면 헤더 모양 '위 안내 띠'의 영업시간 띠 대신 */
  notice?: ReactNode
  /** 헤더 디자인 표시 (T-413a, shared/headerStyle) */
  styleAttrs?: Record<string, string>
}

const COLLAPSED = 'header--collapsed'

/** 로고 — 표식 그림 + 사업체 이름 (기본 로고는 글자 없는 표식이라 이름을 함께 쓴다) */
function Brand({ logoUrl, brandName, className }: { logoUrl: string; brandName: string; className: string }) {
  return (
    <>
      {logoUrl && (
        // eslint-disable-next-line @next/next/no-img-element -- 목업 마크업 유지 (SVG 로고)
        <img className={`${className}-image`} src={logoUrl} alt="" width={26} height={30} />
      )}
      <span className={`${className}-name`} title={brandName}>
        {brandName}
      </span>
    </>
  )
}

/**
 * 헤더 — 목업 components/header.html + assets/js/header.js (기업형, T-314a)
 * - 스크롤 시 .header--scrolled
 * - 넓은 화면: 메뉴 + 마우스를 올리면 하위 메뉴. 한 줄에 안 들어가면 메뉴를 숨긴다 (고객이 메뉴를 늘린다, T-140-B)
 * - 오른쪽 아이콘: 회원(로그인 · 마이페이지) · 전체 메뉴
 * - 전체 메뉴: 브랜드 카드 + 상단 메뉴마다 카드 + 고객 상담 카드 (Esc · 바깥 · 링크를 누르면 닫힘)
 * - 목업의 언어 선택(KO · EN · CH)은 다국어 기능이 없어 넣지 않는다
 */
export function Header({
  brandName,
  logoUrl,
  homeHref,
  menu,
  account,
  tenantSlug,
  memberEnabled = true,
  allMenu,
  look = 'basic',
  notice,
  styleAttrs,
}: Props) {
  const [scrolled, setScrolled] = useState(false)
  const [open, setOpen] = useState(false)
  const [collapsed, setCollapsed] = useState(false)
  const headerRef = useRef<HTMLElement>(null)
  const innerRef = useRef<HTMLDivElement>(null)
  const toggleRef = useRef<HTMLButtonElement>(null)
  const isMember = useIsMember(tenantSlug)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 16)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  // 전체 메뉴가 열리면 뒤 화면 스크롤을 막고, Esc 로 닫으면 버튼으로 포커스를 돌린다
  useEffect(() => {
    if (!open) return
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      setOpen(false)
      toggleRef.current?.focus()
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = previous
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  useLayoutEffect(() => {
    const header = headerRef.current
    const inner = innerRef.current
    if (!header || !inner) return
    // 펼친 상태로 재 보고 바로 되돌린다 — 그리기 전이라 깜빡이지 않는다
    const measure = () => {
      const wasCollapsed = header.classList.contains(COLLAPSED)
      header.classList.remove(COLLAPSED)
      const overflows = inner.scrollWidth > inner.clientWidth
      header.classList.toggle(COLLAPSED, wasCollapsed)
      setCollapsed(overflows)
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(inner)
    // 웹폰트가 늦게 적용되면 글자 폭이 바뀐다
    void document.fonts?.ready.then(measure)
    return () => observer.disconnect()
  }, [])

  const close = () => {
    setOpen(false)
    toggleRef.current?.focus()
  }
  const closeOnLink = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest('a')) setOpen(false)
  }
  const tel = allMenu.phone?.replace(/[^0-9]/g, '')
  const userHref = isMember
    ? `/${tenantSlug}/member/mypage`
    : (account[0]?.href ?? `/${tenantSlug}/member/login`)
  const userLabel = isMember ? '마이페이지' : '로그인'
  const firstHours = allMenu.hours[0]
  const lookMod = look === 'basic' ? '' : ` header--look-${look}`

  return (
    <>
      <a className="skip-link" href="#main">
        본문 바로가기
      </a>

      {notice}
      {!notice && look === 'bar' && (firstHours || allMenu.phone) && (
        // 위 안내 띠 (T-387b) — 스크롤하면 올라가고 메뉴 띠만 붙는다. 휴대폰은 전화만 (없으면 영업시간)
        <div className={`header-bar${allMenu.phone ? '' : ' header-bar--hours-only'}`}>
          <div className="page-container header-bar__inner">
            {firstHours && (
              <span className="header-bar__hours">
                {firstHours.days} {firstHours.time}
              </span>
            )}
            {allMenu.phone && (
              <a className="header-bar__phone" href={`tel:${tel}`}>
                <i className="ri-phone-line" aria-hidden="true" /> {allMenu.phone}
              </a>
            )}
          </div>
        </div>
      )}

      <header
        className={`header${lookMod}${scrolled ? ' header--scrolled' : ''}${collapsed ? ` ${COLLAPSED}` : ''}`}
        id="header"
        ref={headerRef}
        {...styleAttrs}
      >
        <div className="header__inner" ref={innerRef}>
          <h1 className="header__logo">
            <a className="header__logo-link" href={homeHref}>
              <Brand logoUrl={logoUrl} brandName={brandName} className="header__logo" />
            </a>
          </h1>

          <nav className="header__nav" id="header-nav" aria-label="주 메뉴">
            <ul className="header__menu">
              {menu.map((item, index) => (
                <li
                  className={`header__menu-item${item.children?.length ? ' header__menu-item--parent' : ''}`}
                  key={`${item.title}-${index}`}
                >
                  <MenuEntry link={item} className="header__menu-link" />
                  {item.children && item.children.length > 0 && <SubMenu links={item.children} />}
                </li>
              ))}
            </ul>
          </nav>

          <div className="header__actions">
            {memberEnabled && (
              <a
                className="header__action-btn header__action-btn--user"
                href={userHref}
                aria-label={userLabel}
                title={userLabel}
              >
                <i className="ri-user-line" aria-hidden="true" />
              </a>
            )}
            <button
              ref={toggleRef}
              className="header__menu-toggle header__action-btn"
              type="button"
              aria-label={open ? '전체 메뉴 닫기' : '전체 메뉴 열기'}
              aria-controls="all-menu"
              aria-expanded={open}
              title="전체메뉴"
              onClick={() => setOpen((v) => !v)}
            >
              <i className={open ? 'ri-close-line' : 'ri-menu-line'} aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      <div className={`all-menu${open ? ' all-menu--open' : ''}`} id="all-menu" aria-hidden={!open} inert={!open}>
        <div className="all-menu__backdrop" onClick={() => setOpen(false)} />
        <div className="all-menu__container">
          <div className="all-menu__panel" role="dialog" aria-modal="true" aria-labelledby="all-menu-title">
            <div className="all-menu__top">
              <button className="all-menu__close" type="button" aria-label="전체 메뉴 닫기" onClick={close}>
                <i className="ri-close-line" aria-hidden="true" />
              </button>
            </div>

            <div className="all-menu__scroll" onClick={closeOnLink}>
              <h2 className="sr-only" id="all-menu-title">
                사이트 전체메뉴
              </h2>

              <ul className="all-menu__grid">
                <li className="all-menu__card all-menu__card--brand">
                  <div className="all-menu__brand-inner">
                    <a className="all-menu__brand-logo" href={homeHref}>
                      <Brand logoUrl={logoUrl} brandName={brandName} className="all-menu__brand" />
                    </a>
                    <a className="all-menu__brand-cta" href={allMenu.contact.href}>
                      <span>{allMenu.contact.title}</span>
                      <i className="ri-arrow-right-line" aria-hidden="true" />
                    </a>
                  </div>
                </li>

                {menu.map((item, index) => (
                  <li className="all-menu__card" key={`${item.title}-${index}`}>
                    <div className="all-menu__card-head">
                      {item.en && (
                        <span className="all-menu__card-en" lang="en">
                          {item.en}
                        </span>
                      )}
                      <h3 className="all-menu__card-title">
                        {item.href ? (
                          <a href={item.href} {...newWindow(item)}>
                            {item.title}
                          </a>
                        ) : (
                          item.title
                        )}
                      </h3>
                    </div>
                    {item.children && item.children.length > 0 && (
                      <ul className="all-menu__sub-list">
                        {flatten(item.children).map(({ link, depth }, i) => (
                          <li
                            key={`${link.title}-${i}`}
                            className={depth > 0 ? 'all-menu__sub-item--child' : undefined}
                          >
                            {link.href ? (
                              <a href={link.href} {...newWindow(link)}>
                                {link.title}
                              </a>
                            ) : (
                              <span>{link.title}</span>
                            )}
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                ))}

                {(allMenu.phone || allMenu.hours.length > 0) && (
                  <li className="all-menu__card all-menu__card--support">
                    <div className="all-menu__card-head">
                      <span className="all-menu__card-en" lang="en">
                        Customer Support
                      </span>
                      <h3 className="all-menu__card-title">고객 상담</h3>
                    </div>
                    <div className="all-menu__support-content">
                      {allMenu.phone && (
                        <div className="all-menu__support-tel">
                          <span className="all-menu__support-label">대표 전화</span>
                          <a className="all-menu__support-phone" href={`tel:${tel}`}>
                            {allMenu.phone}
                          </a>
                        </div>
                      )}
                      {allMenu.hours.length > 0 && (
                        <p className="all-menu__support-hours">
                          {allMenu.hours.map((row) => (
                            <span className="all-menu__support-hours-row" key={row.days}>
                              {row.days} {row.time}
                            </span>
                          ))}
                          {allMenu.hoursNote && <span>({allMenu.hoursNote})</span>}
                        </p>
                      )}
                    </div>
                  </li>
                )}
              </ul>

              <div className="all-menu__bottom">
                <ul className="all-menu__link-box">
                  {memberEnabled && (
                    <MemberAccountLinks
                      slug={tenantSlug}
                      guestLinks={account}
                      linkClassName="all-menu__link"
                      asListItems
                    />
                  )}
                  {allMenu.links.map((link) => (
                    <li key={link.title}>
                      <a className="all-menu__link" href={link.href}>
                        {link.title}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  )
}
