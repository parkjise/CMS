// 아이콘 — 공용 축소본 (공용 화면이 쓴다, T-302)
import '../shared/styles/remixicon-subset.css'
import './styles/index.scss'

import { Fragment, type ReactNode } from 'react'
import DeferredStylesheets from '../shared/DeferredStylesheets'
import { getString } from '@/lib/sectionSettings'
import { pageHref, type CodeSectionProps, type CodeTemplateProps } from '../shared/contracts'
import { MainPopup } from '../shared/popup/MainPopup'
import { customPages, pageHidden } from '@/lib/publicSite.types'
import { MobileHideMarker } from '@/components/MobileHideMarker'
import { sectionStyleCss } from '@/lib/widgetStyle'
import { isMobileHidden } from '@/lib/mobileSettings'
import { applyMenu } from '@/lib/menuSettings'
import { menuLinks, type MenuLink } from '@/lib/menuTree'
import { boardPageKey } from '@/lib/publicPosts'
import { restaurantOlivaManifest } from './manifest'
import { Header, type OlivaNavLink } from './components/Header'
import { Footer } from './components/Footer'
import { Hero } from './components/sections/Hero'
import { Philosophy } from './components/sections/Philosophy'
import { ReservationBar } from './components/sections/ReservationBar'
import { Location } from './components/sections/Location'
import { ServiceBar } from './components/blocks/ServiceBar'
import { SignatureMenu } from './components/blocks/SignatureMenu'
import { HandmadeStory } from './components/blocks/HandmadeStory'
import { SeasonalTable } from './components/blocks/SeasonalTable'
import { WineSelection } from './components/blocks/WineSelection'
import { SpaceGallery } from './components/blocks/SpaceGallery'
import { GuestReview } from './components/blocks/GuestReview'

// 웹폰트 (목업 index.html) — 첫 화면을 막지 않게 늦게 적용 (T-125 와 같은 방식)
const FONT_URLS = [
  'https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,600;0,700;1,400;1,600&family=Noto+Sans+KR:wght@300;400;500;700&family=Noto+Serif+KR:wght@400;500;600&display=swap',
]

/** 메뉴 트리 → 헤더 링크 (T-223) — 이 템플릿 헤더는 한 단계만, 하위 메뉴는 펼쳐 넣는다 */
const flatten = (links: MenuLink[]): OlivaNavLink[] =>
  links.flatMap((link) => [
    ...(link.href ? [{ href: link.href, title: link.label, newWindow: link.newWindow }] : []),
    ...flatten(link.children),
  ])

/**
 * restaurant-oliva 템플릿 루트 — 목업 index.html (header · main · footer) (Phase 26, T-303)
 * 섹션 순서는 매니페스트 페이지 정의를 따른다 (resolvePageSections).
 * 서브 페이지 · 게시판 · 회원 · 약관 화면은 T-304.
 */
export default function RestaurantOlivaTemplate({
  site,
  tenantSlug,
  pageKey,
  sections,
  siteInfo,
  previewQuery,
  member,
  policy,
  menuItems,
  menuTree,
  onCustomDomain,
  boards,
  board,
}: CodeTemplateProps) {
  const noSlug = Boolean(onCustomDomain) && !previewQuery
  const siteBase = noSlug ? '' : `/${tenantSlug}`
  const hrefFor = (key: string) => pageHref(tenantSlug, key, previewQuery, { noSlug })
  const pages = [
    ...restaurantOlivaManifest.pages.filter((p) => !pageHidden(site, p.key)),
    ...customPages(site).map((p) => ({ key: p.page_key, title: p.title, menu: p.show_in_menu && !p.parent_key ? 'gnb' : 'none' })),
  ]
  const pageKeys = new Set(pages.map((p) => p.key))
  const menu: OlivaNavLink[] = menuTree
    ? flatten(
        menuLinks(menuTree, {
          page: (key) => (pageKeys.has(key) ? { href: hrefFor(key) } : null),
          board: (slug) => hrefFor(boardPageKey(slug)),
        }),
      )
    : applyMenu(
        [
          ...pages.filter((p) => p.menu === 'gnb').map((p) => ({ key: p.key, label: p.title, href: hrefFor(p.key) })),
          ...(boards ?? []).map((b) => ({ key: `board:${b.id}`, label: b.name, href: hrefFor(boardPageKey(b.slug)) })),
        ],
        menuItems,
        true,
      ).map((p) => ({ href: p.href, title: p.label }))
  // 예약 페이지는 T-304 — 그 전에는 메인의 예약 섹션으로
  const reservationHref = pageKeys.has('reservation') ? hrefFor('reservation') : `${hrefFor('home')}#reservation`
  const hoursSummary = getString(
    sections.find(({ section }) => getString(section.settings, 'layout') === 'service-bar')?.section.settings ?? [],
    'hours',
  )

  const renderBlock = (props: CodeSectionProps): ReactNode => {
    switch (getString(props.section.settings, 'layout')) {
      case 'service-bar':
        return <ServiceBar {...props} />
      case 'menu-showcase':
        return <SignatureMenu {...props} />
      case 'handmade-story':
        return <HandmadeStory {...props} />
      case 'seasonal-table':
        return <SeasonalTable {...props} />
      case 'wine-selection':
        return <WineSelection {...props} />
      case 'space-gallery':
        return <SpaceGallery {...props} />
      case 'guest-review':
        return <GuestReview {...props} />
      default:
        return null
    }
  }

  const renderSection = (props: CodeSectionProps): ReactNode => {
    switch (props.section.section_type) {
      case 'HERO_SLIDER':
        return <Hero {...props} />
      case 'INTRO':
        return <Philosophy {...props} />
      case 'CONTENT_BLOCK':
        return renderBlock(props)
      case 'RESERVATION':
        return <ReservationBar {...props} reservationHref={reservationHref} phone={siteInfo.phone} />
      case 'MAP':
        return <Location {...props} business={siteInfo} sns={site.sns_settings} />
      default:
        return null
    }
  }

  return (
    <>
      <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      <DeferredStylesheets hrefs={FONT_URLS} />

      <a className="skip-link" href="#main">
        본문 바로가기
      </a>
      <Header
        brandName={siteInfo.brand_name}
        brandSub={siteInfo.brand_sub ?? ''}
        homeHref={hrefFor('home')}
        menu={menu}
        reservationHref={reservationHref}
        hours={hoursSummary}
        phone={siteInfo.phone}
      />

      <main className="oliva-main" id="main" tabIndex={-1}>
        {/* 디자인 탭 값 (T-274) — 섹션을 감싸지 않는 템플릿이라 본문 맨 앞에 모아 둔다 */}
        {sections.map(({ section }) => {
          const css = sectionStyleCss(section.id, section.style, 'code')
          return css ? (
            <style key={`style-${section.id}`} data-section-style={section.id}>
              {css}
            </style>
          ) : null
        })}
        {sections.map(({ section, editable }) => (
          <Fragment key={section.id}>
            {isMobileHidden(section) && <MobileHideMarker />}
            {renderSection({ section, editable, tenantSlug })}
          </Fragment>
        ))}
      </main>

      <Footer
        brandName={siteInfo.brand_name}
        tagline={siteInfo.tagline}
        ceo={siteInfo.ceo}
        businessNumber={siteInfo.business_number}
        termsUrl={previewQuery ? undefined : `${siteBase}/terms`}
        privacyUrl={previewQuery ? undefined : `${siteBase}/privacy`}
      />
      {/* 관리자 팝업 (T-299) — 메인 화면에서만 */}
      {pageKey === 'home' && !member && !policy && !board && (
        <MainPopup popups={site.popups ?? []} tenantSlug={tenantSlug} />
      )}
    </>
  )
}
