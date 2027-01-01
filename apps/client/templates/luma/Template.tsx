// 아이콘 — 공용 축소본 (공용 화면이 쓴다)
import '../shared/styles/remixicon-subset.css'
import './styles/index.scss'
import { CommonBlock } from '../shared/common/CommonBlock'
import { snsShown } from '../shared/snsDisplay'

import { Fragment, type ReactNode } from 'react'
import type { PublicBoard, TemplatePage, WeeklyHours } from '@cms/types'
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
import { customPages, memberEnabled, pageHidden, routePages } from '@/lib/publicSite.types'
import { MobileHideMarker } from '@/components/MobileHideMarker'
import { ElementLinks } from '@/components/ElementLinks'
import { elementLinkProps } from '../shared/elementLinkContext'
import { sectionStyleCss } from '@/lib/widgetStyle'
import { isMobileHidden } from '@/lib/mobileSettings'
import { applyMenu } from '@/lib/menuSettings'
import { menuLinks, type MenuLink } from '@/lib/menuTree'
import { boardPageKey } from '@/lib/publicPosts'
import { hasWeeklyHours } from '@/lib/siteHours'
import { lumaManifest } from './manifest'
import { Header, type LumaNavLink } from './components/Header'
import { Footer } from './components/Footer'
import { footerDesign, headerDesign } from '../shared/headerDesign'
import { chromeLook } from '../shared/looks'
import { lumaLooks } from './looks'
import { siteHoursRows } from '../shared/siteHoursRows'
import { QuickMenu, type QuickLink } from './components/QuickMenu'
import { quickMenuPlacement } from '@/lib/floatingLayout'
import { MobileBar } from './components/MobileBar'
import { PageTitle } from './components/PageTitle'
import { Hero } from './components/sections/Hero'
import { About } from './components/sections/About'
import { Location } from './components/sections/Location'
import { ReservationCta } from './components/sections/ReservationCta'
import { QuickInfo } from './components/blocks/QuickInfo'
import { Treatments } from './components/blocks/Treatments'
import { Doctors } from './components/blocks/Doctors'
import { ClinicTour } from './components/blocks/ClinicTour'
import { Media } from './components/blocks/Media'
import { Faq } from './components/blocks/Faq'
import { SubLocation, type LocationLink } from './components/sub/SubLocation'
import { SubIntro } from './components/sub/SubIntro'
import { SubCta } from './components/sub/SubCta'
import { DetailList, SubProcess, SubStory, SubValues } from './components/sub/AboutBlocks'
import { DoctorProfiles } from './components/sub/DoctorProfiles'
import { Equipment } from './components/sub/Equipment'
import { VisitInfo, VisitMap } from './components/sub/Visit'
import { TourGallery } from './components/sub/TourGallery'
import { TreatmentGuide, TreatmentOptions, TreatmentProcess } from './components/sub/Treatment'
import { StoryBoard } from './components/sub/StoryBoard'
import { FaqSearch } from './components/sub/FaqSearch'
import { Reservation } from './components/sub/Reservation'

// 웹폰트 (목업 index.html — Pretendard Variable) — 첫 화면을 막지 않게 늦게 적용 (T-125 와 같은 방식)
const FONT_URLS = [
  'https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css',
]

/** 샘플 미리보기의 '오늘 진료' 계산용 운영시간 — 목업 main.js HOURS (월·목 야간, 일 휴진) */
const SAMPLE_WEEKLY: WeeklyHours = {
  mon: { status: 'open', open: '09:30', close: '20:30', break_start: '13:00', break_end: '14:00' },
  tue: { status: 'open', open: '09:30', close: '18:30', break_start: '13:00', break_end: '14:00' },
  wed: { status: 'open', open: '09:30', close: '18:30', break_start: '13:00', break_end: '14:00' },
  thu: { status: 'open', open: '09:30', close: '20:30', break_start: '13:00', break_end: '14:00' },
  fri: { status: 'open', open: '09:30', close: '18:30', break_start: '13:00', break_end: '14:00' },
  sat: { status: 'open', open: '09:30', close: '14:00', break_start: null, break_end: null },
  sun: { status: 'closed', open: null, close: null, break_start: null, break_end: null },
}

/** 간편예약 상담 분야 (목업 quick-menu.html select) */
const CONSULT_TOPICS = ['심미치료 · 라미네이트', '임플란트', '치아교정', '일반진료 · 스케일링 · 충치', '기타 진료 및 비용 문의']

/** 메뉴 트리 → 헤더 링크 (T-223). 묶음은 주소가 없다 */
const toNavLinks = (links: MenuLink[]): LumaNavLink[] =>
  links.map((link) => ({
    href: link.href,
    title: link.label,
    newWindow: link.newWindow,
    children: toNavLinks(link.children),
  }))

/**
 * luma 템플릿 루트 — 목업 index.html (Phase 31, T-318a)
 * 섹션 순서는 매니페스트 페이지 정의를 따른다 (resolvePageSections).
 * 공지 · 새 게시판 · 회원 · 약관 화면은 공용 화면(templates/shared)에 이 템플릿 색 · 글꼴.
 */
export default function LumaTemplate({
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
  const boardHref = (extra?: { id?: string; q?: string; p?: number; c?: string }) =>
    pageHref(tenantSlug, pageKey, previewQuery, { ...extra, noSlug })
  const searchTarget: SearchTarget = previewQuery
    ? { action: `/${tenantSlug}/preview`, hidden: [...new URLSearchParams(previewQuery).entries(), ['page', pageKey]] }
    : { action: `${siteBase}/${pageKey}`, hidden: [] }
  const listPage = Math.max(1, Number(query?.p) || 1)
  // 숨긴 기본 페이지는 빼고, 직접 만든 공개 페이지를 더한다 (T-239)
  const pages: TemplatePage[] = [
    ...lumaManifest.pages.filter((p) => !pageHidden(site, p.key)),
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
  const customPage = routePages(site).find((p) => p.page_key === pageKey)
  const gnbKeys = new Set(pages.filter((p) => p.menu === 'gnb').map((p) => p.key))
  // 페이지 묶음 아래에 넣은 게시판은 상단 메뉴 대신 그 묶음의 하위 메뉴 (T-216)
  const parentOf = (b: PublicBoard) => (b.menu_parent && gnbKeys.has(b.menu_parent) ? b.menu_parent : null)
  // 기본 상단 메뉴의 하위 메뉴 — 같은 묶음의 페이지 · 묶음 아래 게시판 (목업 큰 하위 메뉴)
  const subLinks = (key: string): LumaNavLink[] => [
    ...pages.filter((p) => p.key === key || p.parent === key).map((p) => ({ href: hrefFor(p.key), title: p.tab_title ?? p.title })),
    ...(boards ?? [])
      .filter((b) => parentOf(b) === key)
      .map((b) => ({ href: hrefFor(boardPageKey(b.slug)), title: b.name })),
  ]
  const menu: LumaNavLink[] = menuTree
    ? // 메뉴 트리 (T-223) — 하위 메뉴는 큰 하위 메뉴. 서버가 숨긴 메뉴 · 갈 곳 없는 메뉴를 이미 뺐다
      toNavLinks(
        menuLinks(menuTree, {
          page: (key) => (pageKeys.has(key) ? { href: hrefFor(key) } : null),
          board: (slug) => hrefFor(boardPageKey(slug)),
        }),
      )
    : // 관리자 상단 메뉴 설정 — 이름 · 보이기 · 순서 (T-036-B). 새 게시판은 페이지 뒤에 (T-140-B)
      applyMenu(
        [
          ...pages.filter((p) => p.menu === 'gnb').map((p) => ({ key: p.key, label: p.title, href: hrefFor(p.key) })),
          ...(boards ?? [])
            .filter((b) => !parentOf(b))
            .map((b) => ({ key: `board:${b.id}`, label: b.name, href: hrefFor(boardPageKey(b.slug)) })),
        ],
        menuItems,
        true,
      ).map((p) => {
        const children = subLinks(p.key)
        return { href: p.href, title: p.label, children: children.length > 1 ? children : undefined }
      })
  const home = hrefFor('home')
  const onHome = pageKey === 'home'
  // 예약 — 메인의 섹션으로. 오시는 길 — 서브 페이지에서는 진료시간 · 오시는 길 페이지 (T-318b)
  const reservationHref = onHome ? '#reservation' : `${home}#reservation`
  // 서브 페이지 · 상단 메뉴의 [예약] — 온라인 예약 페이지가 있으면 그 페이지 (목업 reservation.html, T-318d)
  const bookingHref = pageKeys.has('reservation') ? hrefFor('reservation') : reservationHref
  // 카드 게시판 상세 주소로 들어왔는지 (/{페이지}/{id}, T-318d)
  const onDetail = detailId !== undefined && Boolean(lumaManifest.pages.find((p) => p.key === pageKey)?.detail)
  const locationHref = onHome ? '#location' : pageKeys.has('visit') ? hrefFor('visit') : `${home}#location`
  const privacyHref = previewQuery ? undefined : `${siteBase}/privacy`
  const kakaoUrl = siteInfo.kakao_url && siteInfo.kakao_url !== '#' ? siteInfo.kakao_url : undefined
  const sns = site.sns_settings
  // 관리자 SNS 노출 위치 (T-331) — 빠른 메뉴 카톡상담 = 플로팅, 푸터 아이콘 = 푸터
  const snsShow = snsShown(sns)
  const quickLinks: QuickLink[] = [
    sns?.naver_url && { key: 'naver', href: sns.naver_url, label: '네이버', external: true },
    snsShow.floating && kakaoUrl && { key: 'kakao', href: kakaoUrl, label: '카톡상담', external: true },
    sns?.instagram_url && { key: 'instagram', href: sns.instagram_url, label: '인스타', external: true },
    sns?.youtube_url && { key: 'youtube', href: sns.youtube_url, label: '유튜브', external: true },
    sns?.blog_url && { key: 'blog', href: sns.blog_url, label: '블로그', external: true },
    { key: 'location', href: locationHref, label: '오시는길' },
  ].filter(Boolean) as QuickLink[]
  const settingsWeekly = site.site_settings?.weekly_hours
  const weeklyFor = (editable: boolean): WeeklyHours | null =>
    hasWeeklyHours(settingsWeekly) ? settingsWeekly : editable ? null : SAMPLE_WEEKLY

  const hrefOfPage = (key: string): string | undefined => (pageKeys.has(key) ? hrefFor(key) : undefined)

  const renderBlock = (props: CodeSectionProps): ReactNode => {
    switch (getString(props.section.settings, 'layout')) {
      case 'quick-info':
        return <QuickInfo {...props} weekly={weeklyFor(props.editable)} />
      case 'treatments':
        return <Treatments {...props} pageHref={hrefOfPage} />
      case 'doctors':
        return <Doctors {...props} reservationHref={reservationHref} />
      case 'clinic-tour':
        return <ClinicTour {...props} />
      case 'media':
        return <Media {...props} />
      case 'faq':
        return <Faq {...props} />
      // 병원 소개 묶음 (T-318b)
      case 'sub-story':
        return <SubStory {...props} />
      case 'sub-values':
        return <SubValues {...props} />
      case 'sub-process': {
        const linkPage = getString(props.section.settings, 'link_page')
        return <SubProcess {...props} linkHref={linkPage ? hrefOfPage(linkPage) : undefined} />
      }
      case 'sub-cta':
        return <SubCta {...props} reservationHref={bookingHref} />
      case 'doctor-profiles':
        return <DoctorProfiles {...props} reservationHref={bookingHref} />
      case 'equipment':
        return <Equipment {...props} />
      case 'visit-info':
        return <VisitInfo {...props} business={siteInfo} />
      case 'visit-map':
        return <VisitMap {...props} business={siteInfo} />
      case 'tour-gallery':
        return <TourGallery {...props} />
      case 'detail-list':
        return <DetailList {...props} />
      // 진료 묶음 (T-318c)
      case 'treatment-guide':
        return <TreatmentGuide {...props} reservationHref={bookingHref} />
      case 'treatment-options':
        return <TreatmentOptions {...props} pageHref={hrefOfPage} />
      case 'treatment-process':
        return <TreatmentProcess {...props} />
      // 치료사례 · 커뮤니티 (T-318d)
      case 'story-board':
        return (
          <StoryBoard
            {...props}
            variant={getString(props.section.settings, 'variant') === 'media' ? 'media' : 'reviews'}
            detailHref={(id) => boardHref({ id })}
            listHref={hrefFor(pageKey)}
            detailId={onDetail ? detailId : undefined}
          />
        )
      case 'faq-search':
        return <FaqSearch {...props} />
      case 'reservation-form':
        return <Reservation {...props} phone={siteInfo.phone} privacyHref={privacyHref} />
      default:
        // 공통 블록 (T-356) — 어느 템플릿에서든 그 템플릿 스타일로
        return <CommonBlock {...props} />
    }
  }

  const renderSection = (props: CodeSectionProps): ReactNode => {
    switch (props.section.section_type) {
      case 'HERO_SLIDER':
        return <Hero {...props} />
      case 'INTRO':
        return <About {...props} />
      case 'CONTENT_BLOCK':
        return renderBlock(props)
      case 'SUB_HERO':
        // 카드 게시판의 글 화면은 상단 소개 없이 글부터 (목업 cases-view.html)
        return onDetail ? null : <SubIntro {...props} />
      case 'MAP':
        return <Location {...props} business={siteInfo} />
      case 'RESERVATION':
        return <ReservationCta {...props} reservationHref={reservationHref} phone={siteInfo.phone} kakaoUrl={kakaoUrl} />
      case 'BOARD': {
        // 다른 템플릿에서 옮겨 온 상담 게시판 — 그리지 않으면 글 · 안내 문구가 통째로 사라졌다 (T-371)
        if (getString(props.section.settings, 'board') === 'consult') {
          return (
            <div data-section-root={props.section.id} data-section-contents className="contents">
              <ConsultBoard
                {...props}
                brandName={siteInfo.brand_name}
                detailId={detailId}
                q={query?.q}
                page={listPage}
                hrefFor={boardHref}
                searchTarget={searchTarget}
              />
            </div>
          )
        }
        // 공지 게시판 — 샘플 미리보기(편집 불가 섹션)는 샘플 그대로, 실제 섹션은 게시글 (T-139)
        if (getString(props.section.settings, 'board') !== 'notice') return null
        const Notice = props.editable ? NoticeBoardLive : NoticeBoard
        return (
          <div data-section-root={props.section.id} data-section-contents className="contents">
            <Notice
              {...props}
              detailId={detailId}
              q={query?.q}
              page={listPage}
              hrefFor={boardHref}
              searchTarget={searchTarget}
              noticeBoard={site.notice_board}
            />
          </div>
        )
      }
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

  // 서브 페이지 위치 메뉴 (목업 .dental-sub-top-menu) — 지금 페이지가 든 상단 메뉴 묶음을 찾는다
  const currentHref = hrefFor(pageKey)
  const topLinks = menu.filter((l): l is LumaNavLink & { href: string } => Boolean(l.href))
  const group = topLinks.find((l) => l.href === currentHref || l.children?.some((c) => c.href === currentHref))
  const location =
    !onHome && !member && !policy && group
      ? {
          primary: topLinks.map((l): LocationLink => ({ href: l.href, title: l.title, current: l === group })),
          secondary: (group.children ?? [])
            .filter((c): c is LumaNavLink & { href: string } => Boolean(c.href))
            .map((c): LocationLink => ({ href: c.href, title: c.title, current: c.href === currentHref })),
        }
      : null

  const headerLook = chromeLook(lumaLooks, 'header', site.site_settings?.floating_layout)
  const firstHours = siteHoursRows(siteInfo)[0]
  // 위 안내 띠는 헤더 높이에 들어가 본문 여백(--header-h)도 같이 늘린다 — 띠에 쓸 글이 있을 때만
  const withBar = headerLook === 'bar' && Boolean(firstHours || siteInfo.phone)
  // 헤더 디자인 (T-413a) — 숨길 페이지 · 안내 띠 · CSS. 안내 띠도 헤더 높이에 들어간다
  // 푸터 · 떠 있는 버튼 묶음 디자인 (T-413b)
  const footer = footerDesign(site.site_settings?.floating_layout, 'luma')
  const header = headerDesign(site.site_settings?.floating_layout, 'luma', {
    pageKey,
    visual: onHome,
    bar: withBar,
    toPage: (key) => (pageKeys.has(key) ? hrefFor(key) : undefined),
  })
  const withStrip = !header.hidden && (withBar || Boolean(header.notice))
  const rootClass = [onHome ? '' : 'luma-sub-page', withStrip ? 'luma-has-header-bar' : ''].filter(Boolean).join(' ')

  return (
    <div className={rootClass || undefined} data-luma-root="">
      {header.css}
      <DeferredStylesheets hrefs={FONT_URLS} />

      <a className="skip-link" href="#main">
        본문 바로가기
      </a>
      {!header.hidden && (
        <Header
          brandName={siteInfo.brand_name}
          brandSub={siteInfo.brand_sub ?? ''}
          logoUrl={siteInfo.logo_url || undefined}
          homeHref={home}
          menu={menu}
          reservationHref={bookingHref}
          loginHref={memberEnabled(site) ? `${siteBase}/member/login` : undefined}
          phone={siteInfo.phone}
          currentHref={currentHref}
          overlay={onHome && !member && !policy && !board && !locked && header.style?.place !== 'above'}
          look={withBar || headerLook !== 'bar' ? headerLook : 'basic'}
          barText={firstHours ? `${firstHours.days} ${firstHours.time}` : undefined}
          notice={header.notice}
          styleAttrs={header.attrs}
        />
      )}

      <main className={`luma-main${onHome ? '' : ' luma-main--sub'}`} id="main" tabIndex={-1}>
        {location && <SubLocation homeHref={home} primary={location.primary} secondary={location.secondary} />}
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
            <PageTitle eyebrow="MEMBER" title={MEMBER_PAGES[member.page]} />
            <MemberScreen slug={tenantSlug} brandName={siteInfo.brand_name} route={member} />
          </>
        ) : policy ? (
          // 이용약관 · 개인정보처리방침 (T-200)
          <>
            <PageTitle eyebrow="POLICY" title={policy.title} />
            <PolicyView policy={policy} />
          </>
        ) : board ? (
          // 새 게시판 (T-140-B) — 템플릿 페이지가 아니라 섹션이 없다
          <>
            <PageTitle eyebrow="BOARD" title={board.name} />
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
            <PageTitle eyebrow="PRIVATE" title={locked.title} />
            {locked.gate}
          </>
        ) : (
          <>
            {/* 직접 만든 · 공통 페이지에 상단이 없으면 이름만 있는 상단 (T-239 · T-359) */}
            {customPage && !sections.some(({ section }) => section.section_type === 'SUB_HERO') && (
              <PageTitle eyebrow="PAGE" title={customPage.title} />
            )}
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
        look={chromeLook(lumaLooks, 'footer', site.site_settings?.floating_layout)}
        info={siteInfo}
        sns={snsShow.footer ? sns : null}
        menu={menu
          .filter((l): l is LumaNavLink & { href: string } => Boolean(l.href))
          .slice(0, 4)
          .map((l) => ({ href: l.href, title: l.title }))}
        reservationHref={reservationHref}
        termsUrl={previewQuery ? undefined : `${siteBase}/terms`}
        privacyUrl={privacyHref}
      />
      <QuickMenu
        tenantSlug={tenantSlug}
        links={quickLinks}
        topics={CONSULT_TOPICS}
        privacyHref={privacyHref}
        placement={quickMenuPlacement(site.site_settings?.floating_layout, pageKey, {
          toPage: hrefFor,
          phone: siteInfo.phone,
          kakaoUrl: snsShow.floating ? kakaoUrl : undefined,
          locationHref,
          labels: { consult: '간편예약', kakao: '카톡상담', location: '오시는길' },
        })}
      />
      <MobileBar phone={siteInfo.phone} reservationHref={reservationHref} locationHref={locationHref} />
      {/* 관리자 팝업 (T-299) — 메인 화면에서만 */}
      {onHome && !member && !policy && !board && <MainPopup popups={site.popups ?? []} tenantSlug={tenantSlug} />}
    </div>
  )
}
