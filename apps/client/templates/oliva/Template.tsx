// 아이콘 — 공용 축소본 (공용 화면이 쓴다, T-302)
import '../shared/styles/remixicon-subset.css'
import './styles/index.scss'
import { CommonBlock } from '../shared/common/CommonBlock'
import { snsShown } from '../shared/snsDisplay'

import { Fragment, type ReactNode } from 'react'
import type { TemplatePage } from '@cms/types'
import DeferredStylesheets from '../shared/DeferredStylesheets'
import { getString } from '@/lib/sectionSettings'
import { pageHref, type CodeSectionProps, type CodeTemplateProps } from '../shared/contracts'
import { MainPopup } from '../shared/popup/MainPopup'
import { ConsultBoard } from '../shared/board/ConsultBoard'
import { NoticeBoard } from '../shared/board/NoticeBoard'
import { NoticeBoardLive } from '../shared/board/NoticeBoardLive'
import { CustomBoard } from '../shared/board/CustomBoard'
import type { SearchTarget } from '../shared/board/BoardToolbar'
import { MemberScreen } from '../shared/member/MemberScreen'
import { PolicyView } from '../shared/policy/PolicyView'
import { BoardConnect } from '../shared/connect/BoardConnect'
import { ContentList } from '../shared/connect/ContentList'
import { MEMBER_PAGES } from '../memberPages'
import { customPages, memberEnabled, pageHidden, routePages, type PublicSection } from '@/lib/publicSite.types'
import { MobileHideMarker } from '@/components/MobileHideMarker'
import { ElementLinks } from '@/components/ElementLinks'
import { elementLinkProps } from '../shared/elementLinkContext'
import { sectionStyleCss } from '@/lib/widgetStyle'
import { isMobileHidden } from '@/lib/mobileSettings'
import { applyMenu } from '@/lib/menuSettings'
import { menuLinks, type MenuLink } from '@/lib/menuTree'
import { boardPageKey } from '@/lib/publicPosts'
import { olivaManifest } from './manifest'
import { olivaLooks } from './looks'
import { footerDesign, headerDesign } from '../shared/headerDesign'
import { chromeLook } from '../shared/looks'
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
import { SubHero } from './components/sub/SubHero'
import { KitchenStory, SeasonStory, StoryIntro, StoryMoments } from './components/sub/StoryBlocks'
import { CourseFeature, DiningGuide, DrinkList, MenuCarte, MenuSignature } from './components/sub/MenuBlocks'
import { LightTime, PhotoCollection, SeatCards, SpaceMaterials } from './components/sub/SpaceBlocks'
import {
  BookingSteps,
  MapDetail,
  ReservationCta,
  TransitGuide,
  VisitChecklist,
  VisitFaq,
} from './components/sub/VisitBlocks'
import { ReserveBoard } from './components/sub/ReserveBoard'

// 웹폰트 (목업 index.html) — 첫 화면을 막지 않게 늦게 적용 (T-125 와 같은 방식)
const FONT_URLS = [
  'https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,600;0,700;1,400;1,600&family=Noto+Sans+KR:wght@300;400;500;700&family=Noto+Serif+KR:wght@400;500;600&display=swap',
]

/** 드로어에 함께 보일 이탈리아어 이름 (목업 header.html) — 페이지 주소별 */
const TITLE_IT: Record<string, string> = {
  story: 'La Filosofia',
  menu: 'Il Menu',
  space: 'Lo Spazio',
  location: 'Come Arrivare',
  notice: 'Notizie',
}

/** 회원 · 약관 · 새 게시판 · 직접 만든 페이지 상단 — 사진 없는 서브 상단 (dyna plainHero 와 같은 방식) */
const plainHero = (eyebrow: string, title: string, pageKey: string): PublicSection => ({
  id: `${eyebrow.toLowerCase()}-hero`,
  section_type: 'SUB_HERO',
  label: title,
  display_order: 0,
  is_active: true,
  page_key: pageKey,
  settings: [
    { field_key: 'variant', field_value: 'plain', value_type: 'STRING' },
    { field_key: 'eyebrow', field_value: eyebrow, value_type: 'STRING' },
    { field_key: 'title', field_value: title, value_type: 'STRING' },
  ],
})

/** 메뉴 트리 → 헤더 링크 (T-223) — 이 템플릿 헤더는 한 단계만, 하위 메뉴는 펼쳐 넣는다 */
const flatten = (links: MenuLink[]): OlivaNavLink[] =>
  links.flatMap((link) => [
    ...(link.href ? [{ href: link.href, title: link.label, newWindow: link.newWindow }] : []),
    ...flatten(link.children),
  ])

/**
 * oliva 템플릿 루트 — 목업 index.html · story/menu/space/reservation/location.html (Phase 26, T-303 · T-304)
 * 섹션 순서는 매니페스트 페이지 정의를 따른다 (resolvePageSections).
 * 공지 · 새 게시판 · 회원 · 약관 화면은 공용 화면(templates/shared)에 이 템플릿 색 · 글꼴.
 */
export default function OlivaTemplate({
  site,
  tenantSlug,
  pageKey,
  sections,
  siteInfo,
  previewQuery,
  detailId,
  query,
  member,
  policy,
  locked,
  menuItems,
  menuTree,
  onCustomDomain,
  boards,
  board,
  draftToken,
}: CodeTemplateProps) {
  const noSlug = Boolean(onCustomDomain) && !previewQuery
  const siteBase = noSlug ? '' : `/${tenantSlug}`
  const hrefFor = (key: string) => pageHref(tenantSlug, key, previewQuery, { noSlug })
  // 게시판 페이지 주소 (상세 id · 검색 q · 페이지 p) — 미리보기면 미리보기 주소 유지
  const boardHref = (extra?: { id?: string; q?: string; p?: number; c?: string }) =>
    pageHref(tenantSlug, pageKey, previewQuery, { ...extra, noSlug })
  const searchTarget: SearchTarget = previewQuery
    ? { action: `/${tenantSlug}/preview`, hidden: [...new URLSearchParams(previewQuery).entries(), ['page', pageKey]] }
    : { action: `${siteBase}/${pageKey}`, hidden: [] }
  const listPage = Math.max(1, Number(query?.p) || 1)
  // 숨긴 기본 페이지는 빼고, 직접 만든 공개 페이지를 더한다 (T-239)
  const pages: TemplatePage[] = [
    ...olivaManifest.pages.filter((p) => !pageHidden(site, p.key)),
    ...customPages(site).map(
      (p): TemplatePage => ({
        key: p.page_key,
        title: p.title,
        menu: p.parent_key ? 'sub' : p.show_in_menu ? 'gnb' : 'none',
        parent: p.parent_key ?? undefined,
        default_sections: [],
      }),
    ),
  ]
  const pageKeys = new Set(pages.map((p) => p.key))
  const page = pages.find((p) => p.key === pageKey)
  const customPage = routePages(site).find((p) => p.page_key === pageKey)
  const withIt = (link: OlivaNavLink): OlivaNavLink => {
    const key = Object.keys(TITLE_IT).find((k) => pageKeys.has(k) && link.href === hrefFor(k))
    return key ? { ...link, titleIt: TITLE_IT[key] } : link
  }
  const menu: OlivaNavLink[] = (
    menuTree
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
  ).map(withIt)
  // 예약 페이지를 숨겼으면 메인의 예약 섹션으로
  const reservationHref = pageKeys.has('reservation') ? hrefFor('reservation') : `${hrefFor('home')}#reservation`
  const hoursSummary = getString(
    sections.find(({ section }) => getString(section.settings, 'layout') === 'service-bar')?.section.settings ?? [],
    'hours',
  )

  const renderBlock = (props: CodeSectionProps): ReactNode => {
    switch (getString(props.section.settings, 'layout')) {
      // 메인 (T-303)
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
      // 이야기 (T-304)
      case 'story-intro':
        return <StoryIntro {...props} />
      case 'kitchen-story':
        return <KitchenStory {...props} />
      case 'season-story':
        return <SeasonStory {...props} />
      case 'story-moments':
        return <StoryMoments {...props} />
      // 메뉴
      case 'menu-signature':
        return <MenuSignature {...props} />
      case 'menu-carte':
        return <MenuCarte {...props} />
      case 'drink-list':
        return <DrinkList {...props} />
      case 'course-feature':
        return <CourseFeature {...props} />
      case 'dining-guide':
        return <DiningGuide {...props} />
      // 공간
      case 'space-materials':
        return <SpaceMaterials {...props} />
      case 'seat-cards':
        return <SeatCards {...props} />
      case 'light-time':
        return <LightTime {...props} />
      case 'photo-collection':
        return <PhotoCollection {...props} />
      // 오시는 길 · 예약
      case 'map-detail':
        return <MapDetail {...props} business={siteInfo} />
      case 'transit-guide':
        return <TransitGuide {...props} />
      case 'visit-checklist':
        return <VisitChecklist {...props} />
      case 'booking-steps':
        return <BookingSteps {...props} />
      case 'visit-faq':
        return <VisitFaq {...props} hrefFor={hrefFor} />
      case 'reservation-cta':
        return <ReservationCta {...props} reservationHref={reservationHref} hrefFor={hrefFor} phone={siteInfo.phone} />
      default:
        // 공통 블록 (T-356) — 어느 템플릿에서든 그 템플릿 스타일로
        return <CommonBlock {...props} />
    }
  }

  const renderBoard = (props: CodeSectionProps): ReactNode => {
    switch (getString(props.section.settings, 'board')) {
      case 'notice': {
        // 샘플 미리보기(편집 불가 섹션)는 샘플 그대로, 실제 섹션은 게시글 (T-139)
        const Notice = props.editable ? NoticeBoardLive : NoticeBoard
        return (
          <Notice
            {...props}
            detailId={detailId}
            q={query?.q}
            page={listPage}
            hrefFor={boardHref}
            searchTarget={searchTarget}
            noticeBoard={site.notice_board}
          />
        )
      }
      case 'reservation':
        return <ReserveBoard {...props} business={siteInfo} sns={site.sns_settings} />
      // 다른 템플릿에서 옮겨 온 상담 게시판 — 그리지 않으면 글 · 안내 문구가 통째로 사라졌다 (T-371)
      case 'consult':
        return (
          <ConsultBoard
            {...props}
            brandName={siteInfo.brand_name}
            detailId={detailId}
            q={query?.q}
            page={listPage}
            hrefFor={boardHref}
            searchTarget={searchTarget}
          />
        )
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
      case 'SUB_HERO':
        return <SubHero {...props} homeHref={hrefFor('home')} pageTitle={page?.title ?? customPage?.title ?? ''} />
      case 'BOARD':
        // 게시판 화면은 목록 · 글 · 쓰기마다 바깥 요소가 달라 상자 없는 감싸개로 표시 (T-274)
        return (
          <div data-section-root={props.section.id} data-section-contents className="contents">
            {renderBoard(props)}
          </div>
        )
      case 'CONTENT_LIST':
        return <ContentList {...props} draftToken={draftToken} />
      case 'BOARD_LATEST':
        return (
          <BoardConnect
            {...props}
            boards={boards}
            noticeBoard={site.notice_board}
            hrefFor={(key, id) => pageHref(tenantSlug, key, previewQuery, { id, noSlug })}
          />
        )
      default:
        return null
    }
  }

  /** 사진 없는 상단 (회원 · 약관 · 새 게시판 · 상단 없는 직접 만든 페이지) */
  const simpleHero = (eyebrow: string, title: string) => (
    <SubHero
      section={plainHero(eyebrow, title, pageKey)}
      editable={false}
      tenantSlug={tenantSlug}
      homeHref={hrefFor('home')}
      pageTitle={title}
    />
  )

  // 헤더 디자인 (T-413a) — 숨길 페이지 · 안내 띠 · CSS (겹치기는 못 한다 — shared/headerStyle)
  const headerLook = chromeLook(olivaLooks, 'header', site.site_settings?.floating_layout)
  // 푸터 · 떠 있는 버튼 묶음 디자인 (T-413b)
  const footer = footerDesign(site.site_settings?.floating_layout, 'oliva')
  const header = headerDesign(site.site_settings?.floating_layout, 'oliva', {
    pageKey,
    bar: headerLook === 'bar',
    toPage: (key) => (pageKeys.has(key) ? hrefFor(key) : undefined),
  })

  return (
    <>
      <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      <DeferredStylesheets hrefs={FONT_URLS} />

      <a className="skip-link" href="#main">
        본문 바로가기
      </a>
      {header.css}
      {!header.hidden && (
        <Header
          brandName={siteInfo.brand_name}
          brandSub={siteInfo.brand_sub ?? ''}
          homeHref={hrefFor('home')}
          menu={menu}
          reservationHref={reservationHref}
          currentHref={hrefFor(pageKey)}
          hours={hoursSummary || siteInfo.hours_note}
          phone={siteInfo.phone}
          look={headerLook}
          notice={header.notice}
          styleAttrs={header.attrs}
        />
      )}

      <main className={`oliva-main${pageKey === 'home' ? '' : ' oliva-main--sub'}`} id="main" tabIndex={-1}>
        {/* 디자인 탭 값 (T-274) — 섹션을 감싸지 않는 템플릿이라 본문 맨 앞에 모아 둔다 */}
        {sections.map(({ section }) => {
          const css = sectionStyleCss(section.id, section.style, 'code')
          return css ? (
            <style key={`style-${section.id}`} data-section-style={section.id}>
              {css}
            </style>
          ) : null
        })}
        {member ? (
          // 방문자 회원 화면 (T-124) — 공용 화면
          <>
            {simpleHero('Member', MEMBER_PAGES[member.page])}
            <MemberScreen slug={tenantSlug} brandName={siteInfo.brand_name} route={member} />
          </>
        ) : policy ? (
          // 이용약관 · 개인정보처리방침 (T-200)
          <>
            {simpleHero('Policy', policy.title)}
            <PolicyView policy={policy} />
          </>
        ) : board ? (
          // 새 게시판 (T-140-B) — 템플릿 페이지가 아니라 섹션이 없다
          <>
            {simpleHero('Board', board.name)}
            <CustomBoard
                board={board}
                tenantSlug={tenantSlug}
                detailId={detailId}
                q={query?.q}
                c={query?.c}
                page={listPage}
                hrefFor={boardHref}
                searchTarget={searchTarget}
                link={{ pageKey, previewQuery, noSlug }}
              memberEnabled={memberEnabled(site)}
            />
          </>
        ) : locked ? (
          // 잠긴 페이지 (T-306) — 샘플로 채우지 않고 잠금 화면만
          <>
            {simpleHero('Private', locked.title)}
            {locked.gate}
          </>
        ) : (
          <>
            {/* 직접 만든 페이지에 상단이 없으면 이름만 있는 상단 (T-239) */}
            {customPage &&
              !sections.some(({ section }) => section.section_type === 'SUB_HERO') &&
              simpleHero('Page', customPage.title)}
            {sections.map(({ section, editable }) => (
              <Fragment key={section.id}>
                {isMobileHidden(section) && <MobileHideMarker />}
                {renderSection({ section, editable, tenantSlug })}
              </Fragment>
            ))}
          </>
        )}
        {/* 스튜디오에서 단 글 · 사진 · 버튼 링크 (T-417) */}
        <ElementLinks
          {...elementLinkProps(
            sections.map(({ section }) => section),
            { tenantSlug, previewQuery, noSlug, pageKeys, boards, phone: siteInfo.phone },
          )}
        />
      </main>

      {footer.css}
      <Footer
        styleAttrs={footer.attrs}
        sns={snsShown(site.sns_settings).footer ? site.sns_settings : null}
        brandName={siteInfo.brand_name}
        tagline={siteInfo.tagline}
        ceo={siteInfo.ceo}
        businessNumber={siteInfo.business_number}
        termsUrl={previewQuery ? undefined : `${siteBase}/terms`}
        privacyUrl={previewQuery ? undefined : `${siteBase}/privacy`}
        look={chromeLook(olivaLooks, 'footer', site.site_settings?.floating_layout)}
      />
      {/* 관리자 팝업 (T-299) — 메인 화면에서만 */}
      {pageKey === 'home' && !member && !policy && !board && (
        <MainPopup popups={site.popups ?? []} tenantSlug={tenantSlug} />
      )}
    </>
  )
}
