// 아이콘 — 쓰는 아이콘만 담은 축소본 (pnpm icons:subset 으로 생성, T-125)
import '../shared/styles/remixicon-subset.css'
import { snsShown } from '../shared/snsDisplay'
// 한글 글꼴 Pretendard — 글자 범위별로 나눈 파일이라 화면에 쓴 글자 묶음만 받는다 (T-314a)
import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css'
import './styles/index.scss'
import { CommonBlock } from '../shared/common/CommonBlock'


import { Fragment, type ReactNode } from 'react'
import DeferredStylesheets from '../shared/DeferredStylesheets'
import { getJson, getString } from '@/lib/sectionSettings'
import {
  pageHref,
  type CodeSectionProps,
  type CodeTemplateProps,
} from '../shared/contracts'
import { dynaManifest } from './manifest'
import { Footer } from './components/Footer'
import { footerDesign, headerDesign } from '../shared/headerDesign'
import { chromeLook } from '../shared/looks'
import { dynaLooks } from './looks'
import { Header, type AllMenuInfo, type HeaderLink } from './components/Header'
import { QuickMenu, type QuickLink } from './components/QuickMenu'
import { quickMenuPlacement } from '@/lib/floatingLayout'
import { ScrollReveal } from './components/ScrollReveal'
import { MainPopup } from '../shared/popup/MainPopup'
import { BrandIntro } from './components/sections/BrandIntro'
import { HeroSlider } from './components/sections/HeroSlider'
import { NoticeLatest } from './components/sections/NoticeLatest'
import { ServiceCards } from './components/sections/ServiceCards'
import { Stats } from './components/sections/Stats'
import { VideoPlaylist } from './components/sections/VideoPlaylist'
import { AreaRows } from './components/sub/AreaRows'
import { BannerSplit } from './components/sub/BannerSplit'
import { ConsultLinks } from './components/sub/ConsultLinks'
import { BoardConnect } from '../shared/connect/BoardConnect'
import { ContentList } from '../shared/connect/ContentList'
import { CriteriaCards } from './components/sub/CriteriaCards'
import { HistoryTimeline } from './components/sub/HistoryTimeline'
import { Location } from './components/sub/Location'
import { MediaRow } from './components/sub/MediaRow'
import { MilestoneSplit } from './components/sub/MilestoneSplit'
import { PageIntro } from './components/sub/PageIntro'
import { PhotoGallery } from './components/sub/PhotoGallery'
import { SplitStory } from './components/sub/SplitStory'
import { StrengthList } from './components/sub/StrengthList'
import { SubHero } from './components/sub/SubHero'
import { SubNav, type SubNavTab } from './components/sub/SubNav'
import { ValueCircles } from './components/sub/ValueCircles'
import {
  CorpBadges,
  CorpCards,
  CorpCta,
  CorpDownloads,
  CorpFaq,
  CorpGreeting,
  CorpInquiry,
  CorpJobs,
  CorpLocation,
  CorpMix,
  CorpOrg,
  CorpPartners,
  CorpProfile,
  CorpStatements,
  CorpStats,
  CorpTable,
  CorpValues,
} from './components/corp/CorpBlocks'
import { ConsultBoard } from '../shared/board/ConsultBoard'
import { CustomBoard } from '../shared/board/CustomBoard'
import { NoticeBoard } from '../shared/board/NoticeBoard'
import { NoticeBoardLive } from '../shared/board/NoticeBoardLive'
import { ReserveForm } from '../shared/board/ReserveForm'
import type { SearchTarget } from '../shared/board/BoardToolbar'
import { customPages, memberEnabled, pageHidden, routePages } from '@/lib/publicSite.types'
import type { PublicBoard, TemplatePage } from '@cms/types'
import type { PublicSection } from '@/lib/publicSite.types'
import { MEMBER_PAGES } from '../memberPages'
import { MemberScreen } from '../shared/member/MemberScreen'
import { PolicyView } from '../shared/policy/PolicyView'
import { MobileHideMarker } from '@/components/MobileHideMarker'
import { ElementLinks } from '@/components/ElementLinks'
import { elementLinkProps } from '../shared/elementLinkContext'
import { sectionStyleCss } from '@/lib/widgetStyle'
import { isMobileHidden } from '@/lib/mobileSettings'
import { applyMenu } from '@/lib/menuSettings'
import { menuLinks, type MenuLink } from '@/lib/menuTree'
import { boardPageKey } from '@/lib/publicPosts'
import { siteHoursRows } from '../shared/siteHoursRows'
import { withPageLinks } from '../shared/pageLinks'

// 웹폰트 (목업 _base.scss 의 @import)
// - Archivo: 영문 본문 · 제목 (기업형 목업, T-314a — Typekit 'the-seasons' 를 대신함)
// - Noto Serif KR: 국문 명조 소제목. Google Fonts CSS (한글 글리프를 unicode-range 로 나눠 받음 — next/font 는 한글 서브셋이 없어 사용 안 함)
// - 두 CSS 모두 첫 화면을 막지 않게 늦게 적용 (DeferredStylesheets, T-125)
// - 목업의 Cormorant Garamond 는 실제로 쓰는 곳이 없어 불러오지 않는다
const FONT_URLS = [
  'https://fonts.googleapis.com/css2?family=Archivo:wght@400..800&display=swap',
  'https://fonts.googleapis.com/css2?family=Noto+Serif+KR:wght@400;500&display=swap',
]

/** 회원 · 새 게시판 화면 상단 — 이미지 없는 서브 히어로 (목업 sub-hero-plain) */
const plainHero = (eyebrow: string, title: string, category: string, pageKey: string): PublicSection => ({
  id: `${eyebrow.toLowerCase()}-hero`,
  section_type: 'SUB_HERO',
  label: title,
  display_order: 0,
  is_active: true,
  page_key: pageKey,
  settings: [
    { field_key: 'eyebrow', field_value: eyebrow, value_type: 'STRING' },
    { field_key: 'title', field_value: title, value_type: 'STRING' },
    { field_key: 'category', field_value: category, value_type: 'STRING' },
    { field_key: 'plain', field_value: 'true', value_type: 'BOOLEAN' },
  ],
})

const IMG_BASE = `/templates/${dynaManifest.key}/${dynaManifest.version}`

/** 전체 메뉴 카드의 영문 이름 — 기본 페이지 묶음만 (목업 all-menu) */
const MENU_EN: Record<string, string> = {
  about: 'Company',
  business: 'Business',
  portfolio: 'Portfolio',
  notice: 'PR Center',
  pr: 'PR Center',
  support: 'Customer Support',
  inquiry: 'Customer Support',
  consult: 'Consulting',
}

/** 메뉴 트리 → 헤더 링크 (T-223). 묶음은 주소가 없다 */
const toHeaderLinks = (links: MenuLink[]): HeaderLink[] =>
  links.map((link) => ({
    href: link.href,
    title: link.label,
    newWindow: link.newWindow,
    children: toHeaderLinks(link.children),
  }))

/**
 * dyna 템플릿 루트 — 목업 _template.html · 서브 페이지 구성 (header · main · footer · quick-menu)
 * 섹션 순서는 매니페스트 페이지 정의를 따른다 (resolvePageSections)
 */
export default function DynaTemplate({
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
  latestNotices,
  latestFrom,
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
    ? {
        action: `/${tenantSlug}/preview`,
        hidden: [...new URLSearchParams(previewQuery).entries(), ['page', pageKey]],
      }
    : { action: `${siteBase}/${pageKey}`, hidden: [] }
  const listPage = Math.max(1, Number(query?.p) || 1)
  // 숨긴 기본 페이지는 빼고, 직접 만든 공개 페이지를 더한다 (T-239) — 맨 위는 상단 메뉴 후보,
  // 상위가 있으면 그 묶음의 하위 탭
  const pages: TemplatePage[] = [
    ...dynaManifest.pages.filter((p) => !pageHidden(site, p.key)),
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
  const customPage = routePages(site).find((p) => p.page_key === pageKey)
  // 상단 경로의 가운데 칸 — 묶음 페이지 이름 (없으면 '페이지')
  const groupTitle = customPage?.parent_key
    ? pages.find((p) => p.key === customPage.parent_key)?.title
    : undefined
  const gnbKeys = new Set(pages.filter((p) => p.menu === 'gnb').map((p) => p.key))
  // 페이지 묶음 아래에 넣은 게시판은 상단 메뉴 대신 그 묶음의 하위 탭 (T-216)
  const parentOf = (b: PublicBoard) =>
    b.menu_parent && gnbKeys.has(b.menu_parent) ? b.menu_parent : null
  const pageKeys = new Set(pages.map((p) => p.key))
  // 상단 메뉴 영문 이름은 주소로 찾는다 (메뉴 트리는 페이지 키 대신 주소를 준다)
  const enByHref = new Map(Object.entries(MENU_EN).map(([key, en]) => [hrefFor(key), en]))
  const withEn = (links: HeaderLink[]): HeaderLink[] =>
    links.map((link) => ({ ...link, en: link.href ? enByHref.get(link.href) : undefined }))
  // 기본 상단 메뉴의 하위 메뉴 — 같은 묶음의 페이지 · 묶음 아래 게시판 (목업 드롭다운 · 전체 메뉴 카드)
  const subLinks = (key: string): HeaderLink[] => [
    ...pages
      .filter((p) => p.key === key || p.parent === key)
      .map((p) => ({ href: hrefFor(p.key), title: p.tab_title ?? p.title })),
    ...(boards ?? [])
      .filter((b) => parentOf(b) === key)
      .map((b) => ({ href: hrefFor(boardPageKey(b.slug)), title: b.name })),
  ]
  const menu: HeaderLink[] = withEn(
    menuTree
      ? // 메뉴 트리 (T-223) — 하위 메뉴는 드롭다운. 서버가 숨긴 메뉴 · 갈 곳 없는 메뉴를 이미 뺐다
        toHeaderLinks(
          menuLinks(menuTree, {
            page: (key) => (pageKeys.has(key) ? { href: hrefFor(key) } : null),
            board: (slug) => hrefFor(boardPageKey(slug)),
          }),
        )
      : // 관리자 상단 메뉴 설정 — 이름 · 보이기 · 순서 (T-036-B). 새 게시판은 페이지 뒤에 (T-140-B)
        applyMenu(
          [
            ...pages.filter((p) => p.menu === 'gnb').map((p) => ({ key: p.key, label: p.title, href: hrefFor(p.key) })),
            ...(boards ?? []).filter((b) => !parentOf(b)).map((b) => ({
              key: `board:${b.id}`,
              label: b.name,
              href: hrefFor(boardPageKey(b.slug)),
            })),
          ],
          menuItems,
          true,
        ).map((p) => {
          const children = subLinks(p.key)
          return { href: p.href, title: p.label, children: children.length > 1 ? children : undefined }
        }),
  )
  // 방문자 회원 화면 — 기획서 16.0 (/{slug}/member/*, T-113)
  const account: { href: string; title: string }[] = [
    { href: `${siteBase}/member/login`, title: '로그인' },
    { href: `${siteBase}/member/join`, title: '회원가입' },
  ]
  const kakaoUrl = siteInfo.kakao_url || undefined
  // 관리자 SNS 노출 위치 (T-331) — 빠른 메뉴 카카오 = 플로팅, 푸터 카카오 버튼 = 푸터
  const snsShow = snsShown(site.sns_settings)
  const quickKakaoUrl = snsShow.floating ? kakaoUrl : undefined
  const quickLinks: QuickLink[] = [
    { href: hrefFor('about'), label: '회사 소개', icon: 'ri-building-line' },
    { href: hrefFor('about-history'), label: '연혁', icon: 'ri-history-line' },
    { href: '#contact', label: '운영 시간', icon: 'ri-time-line' },
    { href: hrefFor('about-location'), label: '오시는 길', icon: 'ri-map-pin-line' },
    ...(quickKakaoUrl
      ? [{ href: quickKakaoUrl, label: '카카오톡 상담', icon: 'ri-kakao-talk-line', external: true }]
      : []),
  ]

  // 링크 칸의 page:{키} — 있는 페이지 · 게시판만 주소로 (없으면 '#')
  const linkFor = (key: string) =>
    pageKeys.has(key) || (boards ?? []).some((b) => boardPageKey(b.slug) === key) ? hrefFor(key) : null

  // 전체 메뉴 — 문의 버튼 · 고객 상담 · 아래 링크 (목업 all-menu)
  const contactKey = ['inquiry', 'consult'].find((key) => pageKeys.has(key))
  const allMenu: AllMenuInfo = {
    phone: siteInfo.phone || undefined,
    hours: siteHoursRows(siteInfo),
    hoursNote: siteInfo.hours_note || undefined,
    contact: contactKey
      ? { href: hrefFor(contactKey), title: '문의하기' }
      : { href: '#contact', title: '연락처 보기' },
    links: [
      { href: previewQuery ? '#' : `${siteBase}/privacy`, title: '개인정보처리방침' },
      { href: previewQuery ? '#' : `${siteBase}/terms`, title: '이용약관' },
      ...(pageKeys.has('about-location') ? [{ href: hrefFor('about-location'), title: '오시는 길' }] : []),
    ],
  }

  // 하위 탭: 같은 묶음(parent)의 페이지가 둘 이상일 때만. 묶음 아래 게시판도 탭으로 (T-216)
  const page = pages.find((p) => p.key === pageKey)
  const group = page?.parent ?? page?.key ?? (board ? parentOf(board) : null)
  const tabs: SubNavTab[] = [
    ...pages
      .filter((p) => p.key === group || p.parent === group)
      .map((p) => ({ key: p.key, href: hrefFor(p.key), title: p.tab_title ?? p.title })),
    ...(boards ?? [])
      .filter((b) => group && parentOf(b) === group)
      .map((b) => ({ key: boardPageKey(b.slug), href: hrefFor(boardPageKey(b.slug)), title: b.name })),
  ]

  const renderBlock = (props: CodeSectionProps): ReactNode => {
    switch (getString(props.section.settings, 'layout')) {
      case 'page-intro':
        return <PageIntro {...props} />
      case 'media-row':
        return <MediaRow {...props} />
      case 'strength-list':
        return <StrengthList {...props} />
      case 'area-rows':
        return <AreaRows {...props} />
      case 'photo-gallery':
        return <PhotoGallery {...props} />
      case 'consult-links':
        return (
          <ConsultLinks {...props} consultHref={hrefFor('consult')} kakaoUrl={kakaoUrl} phone={siteInfo.phone} />
        )
      case 'split-story':
        return <SplitStory {...props} />
      case 'split-story-reverse':
        return <SplitStory {...props} reverse />
      case 'milestone-split':
        return <MilestoneSplit {...props} />
      case 'banner-split':
        return <BannerSplit {...props} />
      case 'criteria-cards':
        return <CriteriaCards {...props} />
      case 'value-circles':
        return <ValueCircles {...props} hrefFor={hrefFor} />
      // 기업형 회사 페이지 블록 (T-314b)
      case 'corp-stats':
        return <CorpStats {...props} />
      case 'corp-profile':
        return <CorpProfile {...props} />
      case 'corp-cards':
        return <CorpCards {...props} />
      case 'corp-cta':
        return <CorpCta {...props} />
      case 'corp-greeting':
        return <CorpGreeting {...props} />
      case 'corp-values':
        return <CorpValues {...props} />
      case 'corp-statements':
        return <CorpStatements {...props} />
      case 'corp-org':
        return <CorpOrg {...props} />
      case 'corp-location':
        return <CorpLocation {...props} business={siteInfo} />
      case 'corp-table':
        return <CorpTable {...props} />
      case 'corp-badges':
        return <CorpBadges {...props} />
      case 'corp-mix':
        return <CorpMix {...props} />
      case 'corp-partners':
        return <CorpPartners {...props} />
      case 'corp-downloads':
        return <CorpDownloads {...props} />
      case 'corp-faq':
        return <CorpFaq {...props} />
      case 'corp-jobs':
        return <CorpJobs {...props} />
      case 'corp-inquiry':
        return <CorpInquiry {...props} business={siteInfo} />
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
      case 'reservation':
        return (
          <ReserveForm
            tenantSlug={tenantSlug}
            times={getJson<string[]>(props.section.settings, 'times', [])}
          />
        )
      default:
        return null
    }
  }

  const renderSection = (props: CodeSectionProps): ReactNode => {
    switch (props.section.section_type) {
      case 'HERO_SLIDER':
        return <HeroSlider {...props} />
      case 'INTRO':
        return <BrandIntro {...props} />
      case 'STATS':
        return <Stats {...props} />
      case 'SERVICES':
        return <ServiceCards {...props} />
      case 'VIDEO_PLAYLIST':
        return <VideoPlaylist {...props} />
      case 'NOTICE_LATEST':
        return (
          <NoticeLatest
            {...props}
            latest={latestNotices}
            listHref={hrefFor(latestFrom?.pageKey ?? 'notice')}
            listName={latestFrom?.name ?? '공지사항'}
            itemHref={(id) =>
              pageHref(tenantSlug, latestFrom?.pageKey ?? 'notice', previewQuery, { id, noSlug })
            }
          />
        )
      case 'SUB_HERO':
        return (
          <>
            <SubHero {...props} homeHref={hrefFor('home')} scrollIconUrl={`${IMG_BASE}/scroll-down.svg`} />
            {tabs.length > 1 && <SubNav tabs={tabs} current={pageKey} />}
          </>
        )
      case 'CONTENT_BLOCK':
        return renderBlock(props)
      case 'HISTORY_TIMELINE':
        return <HistoryTimeline {...props} />
      case 'MAP':
        // 주소 · 전화 · 주차 · 운영 시간은 공통 설정(사업체 정보) — 비었으면 섹션 샘플 값 (T-125-F)
        return <Location {...props} business={siteInfo} />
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

  // 헤더 디자인 (T-413a) — 숨길 페이지 · 안내 띠 · CSS
  // 푸터 · 떠 있는 버튼 묶음 디자인 (T-413b)
  const footer = footerDesign(site.site_settings?.floating_layout, 'dyna')
  const header = headerDesign(site.site_settings?.floating_layout, 'dyna', {
    pageKey,
    toPage: (key) => (pageKeys.has(key) ? hrefFor(key) : undefined),
  })

  return (
    <>
      {/* 웹폰트는 CSS → 폰트 파일 두 단계라 미리 연결해 둔다 */}
      <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      {/* 웹폰트 CSS 는 첫 화면을 막지 않게 — 미리 받고 화면을 그린 뒤 적용 (T-125) */}
      <DeferredStylesheets hrefs={FONT_URLS} />

      {header.css}
      {!header.hidden && (
        <Header
          brandName={siteInfo.brand_name}
          logoUrl={siteInfo.logo_url}
          homeHref={hrefFor('home')}
          menu={menu}
          account={account}
          tenantSlug={tenantSlug}
          memberEnabled={memberEnabled(site)}
          allMenu={allMenu}
          look={chromeLook(dynaLooks, 'header', site.site_settings?.floating_layout)}
          notice={header.notice}
          styleAttrs={header.attrs}
        />
      )}

      <main className={`main${pageKey === 'home' ? '' : ' main--sub'}`} id="main" tabIndex={-1}>
        {/* 디자인 탭 값 (T-274, G-2) — 섹션을 감싸지 않는 템플릿이라 본문 맨 앞에 모아 둔다(섹션 사이에 두면 '다음 섹션' 규칙이 깨진다) */}
        {sections.map(({ section }) => {
          const css = sectionStyleCss(section.id, section.style, 'code')
          return css ? (
            <style key={`style-${section.id}`} data-section-style={section.id}>
              {css}
            </style>
          ) : null
        })}
        {/* 섹션을 감싸지 않는다 — 목업의 형제 선택자(.sub-nav + section 등)가 그대로 동작하도록 */}
        {member ? (
          // 방문자 회원 화면 (T-124) — 목업 sub-hero-plain + 회원 화면
          <>
            <SubHero
              section={plainHero('Member', MEMBER_PAGES[member.page], 'Member', 'member')}
              editable={false}
              tenantSlug={tenantSlug}
              homeHref={hrefFor('home')}
              scrollIconUrl={`${IMG_BASE}/scroll-down.svg`}
            />
            <MemberScreen slug={tenantSlug} brandName={siteInfo.brand_name} route={member} />
          </>
        ) : policy ? (
          // 이용약관 · 개인정보처리방침 (T-200)
          <>
            <SubHero
              section={plainHero('Policy', policy.title, '약관 · 방침', pageKey)}
              editable={false}
              tenantSlug={tenantSlug}
              homeHref={hrefFor('home')}
              scrollIconUrl={`${IMG_BASE}/scroll-down.svg`}
            />
            <PolicyView policy={policy} />
          </>
        ) : board ? (
          // 새 게시판 (T-140-B) — 템플릿 페이지가 아니라 섹션이 없다
          <>
            <SubHero
              section={plainHero('Board', board.name, '게시판', pageKey)}
              editable={false}
              tenantSlug={tenantSlug}
              homeHref={hrefFor('home')}
              scrollIconUrl={`${IMG_BASE}/scroll-down.svg`}
            />
            {/* 묶음 아래 게시판이면 그 묶음의 하위 탭 (T-216) */}
            {tabs.length > 1 && <SubNav tabs={tabs} current={pageKey} />}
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
            <SubHero
              section={plainHero('Private', locked.title, groupTitle ?? '페이지', pageKey)}
              editable={false}
              tenantSlug={tenantSlug}
              homeHref={hrefFor('home')}
              scrollIconUrl={`${IMG_BASE}/scroll-down.svg`}
            />
            {tabs.length > 1 && <SubNav tabs={tabs} current={pageKey} />}
            {locked.gate}
          </>
        ) : (
          <>
            {/* 직접 만든 페이지에 상단 비주얼이 없으면 이름만 있는 상단 (T-239) — 빈 화면 대신 */}
            {customPage && !sections.some(({ section }) => section.section_type === 'SUB_HERO') && (
              <>
                <SubHero
                  section={plainHero('Page', customPage.title, groupTitle ?? '페이지', pageKey)}
                  editable={false}
                  tenantSlug={tenantSlug}
                  homeHref={hrefFor('home')}
                  scrollIconUrl={`${IMG_BASE}/scroll-down.svg`}
                />
                {tabs.length > 1 && <SubNav tabs={tabs} current={pageKey} />}
              </>
            )}
            {sections.map(({ section, editable }) => (
            <Fragment key={section.id}>
              {/* 휴대폰에서 숨기기 (T-037-D) — 감싸지 않고 앞에 표식만 (globals.css) */}
              {isMobileHidden(section) && <MobileHideMarker />}
              {/* page:{키} 링크 → 이 사이트 주소 (T-314e). 편집 중에는 바꾸지 않는다 — 목록 글자를 고치면
                  목록 전체를 저장하므로 바꾼 주소가 page: 대신 저장된다 (편집 모드는 링크로 이동하지 않음) */}
              {renderSection({ section: editable ? section : withPageLinks(section, linkFor), editable, tenantSlug })}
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
        look={chromeLook(dynaLooks, 'footer', site.site_settings?.floating_layout)}
        contact={contactKey ? { href: hrefFor(contactKey), title: '온라인 문의' } : undefined}
        info={{
          ...siteInfo,
          ...(snsShow.footer ? {} : { kakao_url: '' }),
          // 약관 · 방침 페이지 (T-200) — 샘플의 '#' 대신. 미리보기는 샘플 그대로
          ...(previewQuery ? {} : { terms_url: `${siteBase}/terms`, privacy_url: `${siteBase}/privacy` }),
        }}
      />
      <QuickMenu
        tenantSlug={tenantSlug}
        links={quickLinks}
        phone={siteInfo.phone}
        kakaoUrl={quickKakaoUrl}
        locationHref={hrefFor('about-location')}
        placement={quickMenuPlacement(site.site_settings?.floating_layout, pageKey, {
          toPage: hrefFor,
          phone: siteInfo.phone,
          kakaoUrl: quickKakaoUrl,
          locationHref: hrefFor('about-location'),
        })}
      />
      <ScrollReveal templateKey={dynaManifest.key} />
      {/* 관리자 팝업 (T-299) — 메인 화면에서만 */}
      {pageKey === 'home' && !member && !policy && !board && (
        <MainPopup popups={site.popups ?? []} tenantSlug={tenantSlug} />
      )}
    </>
  )
}
