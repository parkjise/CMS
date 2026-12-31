import { isLoginId, type LoginId } from './shared/login/registry'
import type { PublicBoard } from '@cms/types'
import { buildCssVarBody } from '@/lib/theme'
import { latestBoard, latestCount } from '@/lib/latestBoard'
import { NOTICE_BOARD, boardPageKey, fetchPublicPosts } from '@/lib/publicPosts'
import type { PublicSite } from '@/lib/publicSite.types'
import type { SitePolicy } from '@/lib/sitePolicy'
import type { CodeTemplateEntry, LockedPage, MemberRoute } from './shared/contracts'
import { resolvePageSections, resolveSiteInfo } from './shared/resolveSections'
import { commonStyleCss, commonStyleOf } from './shared/common/commonStyle'
import { sampleSiteInfo, sampleSiteView } from './shared/sampleSite'
import { CodeSectionControls } from '@/components/edit/CodeSectionControls'
import { codeSectionControls } from '@/lib/codeSectionControls'
import { isGnbId, type GnbId } from './shared/gnb/registry'
import { Fragment } from 'react'
import { isPlaced, placeCss, readPlace } from '@/lib/placeBox'
import { sectionStyleCss } from '@/lib/widgetStyle'
import { PlacedLayer } from '@/components/design/PlacedLayer'
import { CommonBlock } from './shared/common/CommonBlock'
import type { ResolvedSection } from './shared/contracts'

const LATEST_NOTICE_COUNT = 4

interface Props {
  loginVariant?: LoginId
  gnbVariant?: GnbId
  entry: CodeTemplateEntry
  site: PublicSite
  tenantSlug: string
  onCustomDomain?: boolean
  pageKey: string
  preview?: boolean
  /**
   * 'tenant'(기본): 테넌트 콘텐츠 + 빈 값만 샘플 / 'sample': 템플릿 샘플 그대로 (디자인 원본 확인용 미리보기)
   */
  contentSource?: 'tenant' | 'sample'
  /** 미리보기 안에서 페이지 이동 링크를 유지하기 위한 쿼리 ('tpl=…&content=…') */
  previewQuery?: string
  detailId?: string
  query?: { q?: string; p?: string; c?: string }
  member?: MemberRoute
  /** 지금 페이지가 새 게시판이면 그 게시판 (T-140-B) */
  board?: PublicBoard
  /** 이용약관 · 개인정보처리방침 (T-200) */
  policy?: SitePolicy
  /** 저장 전 미리보기 토큰 — 콘텐츠 연결 섹션이 초안도 함께 (T-263) */
  draftToken?: string
  /** 잠긴 페이지 (T-306) — 섹션 대신 잠금 화면 */
  locked?: LockedPage
}

/**
 * 코드형 템플릿 렌더링 (서버 컴포넌트).
 * - 페이지 루트에 data-template 을 달아 템플릿 스타일 범위를 제한한다 (기획서 11.7 스타일 격리)
 * - 실제 적용 중인 템플릿이면 테넌트 CSS 변수(색상 커스터마이징)를 템플릿 루트에 덮어쓴다.
 *   미리보기에서는 템플릿 기본 토큰을 그대로 보여준다.
 */
export async function CodeTemplateRenderer({
  gnbVariant,
  loginVariant,
  entry,
  site,
  tenantSlug,
  onCustomDomain,
  pageKey,
  preview = false,
  contentSource = 'tenant',
  previewQuery,
  detailId,
  query,
  member,
  board,
  policy,
  draftToken,
  locked,
}: Props) {
  const { default: Template } = await entry.load()
  const useSample = contentSource === 'sample'
  const drawn = resolvePageSections(
    entry.manifest,
    entry.sample,
    useSample ? [] : site.sections,
    pageKey,
  )
  // 섹션 위에 얹은 요소 (T-384b) — 차례대로 그리지 않고 상위 섹션 위에. 상위도 얹은 요소면 차례대로
  const { sections, placed } = splitPlaced(drawn)
  const siteInfo = useSample ? sampleSiteInfo(entry.sample.site) : resolveSiteInfo(entry.sample, site)
  // 예시 미리보기는 고객이 입력한 SNS · 요일별 운영시간 대신 예시 값 (T-321)
  const viewSite = useSample ? sampleSiteView(site) : site
  // 메인 최신 공지 — 샘플 미리보기가 아닌 실제 섹션일 때만 실제 글을 읽는다 (T-139).
  // 고객이 고른 게시판이 있으면 그 게시판, 없거나 찾을 수 없으면 공지 (T-185)
  const latestSection = locked ? undefined : sections.find(
    (s) => s.section.section_type === 'NOTICE_LATEST' && s.editable,
  )?.section
  const latestFrom = latestSection ? latestBoard(latestSection, site.boards) : null
  const latestNotices = latestSection
    ? await fetchPublicPosts(tenantSlug, latestFrom?.slug ?? NOTICE_BOARD, {
        size: latestCount(latestSection, LATEST_NOTICE_COUNT),
        order: 'latest',
      })
    : null
  const overrideBody = preview ? '' : buildCssVarBody(site.template?.css_variables)
  const navigation = {
    site: viewSite, tenantSlug, onCustomDomain, pageKey, siteInfo, previewQuery,
    menuItems: useSample ? null : site.site_settings?.menu_items,
    menuTree: useSample ? null : site.site_settings?.menu_tree,
    boards: useSample ? [] : site.boards,
  }
  const variant = gnbVariant ?? entry.manifest.gnb_variant
  const loginId = preview ? loginVariant : member?.page === 'login' ? entry.manifest.login_variant : undefined
  let loginScreen
  if (!locked && isLoginId(loginId)) {
    const design = { variant: loginId, brand: siteInfo.brand_name, logoUrl: siteInfo.logo_url }
    if (preview) {
      const { DemoLogin } = await import('./shared/login/DemoLogin')
      loginScreen = <><p role="note">미리보기 · 실제 계정 정보를 입력하지 마세요.</p><DemoLogin {...design} /></>
    } else {
      const { default: MemberProviders } = await import('@/components/member/MemberProviders')
      const { TenantLogin } = await import('./shared/login/TenantLogin')
      loginScreen = (
        <MemberProviders>
          <TenantLogin {...design} tenantSlug={tenantSlug} onCustomDomain={onCustomDomain} next={member?.query.next} />
        </MemberProviders>
      )
    }
  }
  let headerSlot
  if (isGnbId(variant)) {
    const { TenantGnb } = await import('./shared/gnb/TenantGnb')
    headerSlot = <TenantGnb {...navigation} manifest={entry.manifest} variant={variant} />
  }

  return (
    <div data-template={entry.manifest.key} data-template-version={entry.manifest.version}>
      {/* 공통 블록 변수 (T-356) — 템플릿 토큰 뒤에 와서 고객이 바꾼 색도 따른다 */}
      <style
        data-common-style={entry.manifest.key}
        dangerouslySetInnerHTML={{
          __html: commonStyleCss(entry.manifest.key, commonStyleOf(entry.manifest)),
        }}
      />
      {overrideBody && (
        <style
          dangerouslySetInnerHTML={{
            __html: `[data-template='${entry.manifest.key}'] { ${overrideBody} }`,
          }}
        />
      )}
      {loginScreen ?? (<Template
        {...navigation}
        headerSlot={headerSlot}
        sections={sections}
        preview={preview}
        board={board}
        latestNotices={latestNotices}
        latestFrom={latestFrom ? { pageKey: boardPageKey(latestFrom.slug), name: latestFrom.name } : null}
        detailId={detailId}
        query={query}
        member={member}
        policy={policy}
        draftToken={draftToken}
        locked={locked}
      />)}
      {!loginScreen && placed.map(({ section, editable }) => (
        <Fragment key={section.id}>
          {/* 스튜디오 바로 보기가 같은 태그를 바꾼다 (data-section-style) */}
          <style data-section-style={section.id}>
            {placeCss(section.id, section.parent_section_id ?? '', readPlace(section.style), '(max-width: 767px)') +
              sectionStyleCss(section.id, section.style, 'code')}
          </style>
          <PlacedLayer childId={section.id} parentId={section.parent_section_id ?? ''}>
            <CommonBlock section={section} editable={editable} tenantSlug={tenantSlug} />
          </PlacedLayer>
        </Fragment>
      ))}
      {/* 편집 모드 섹션 위/아래 · 숨기기 (T-308) — 실제 사업체 섹션일 때만 */}
      {!loginScreen && !preview && !locked && <CodeSectionControls sections={codeSectionControls(sections)} />}
    </div>
  )
}

/** 차례대로 그릴 섹션 · 상위 섹션 위에 얹을 요소로 나눈다 (T-384b) */
export function splitPlaced(drawn: ResolvedSection[]): { sections: ResolvedSection[]; placed: ResolvedSection[] } {
  const ids = new Set(drawn.map(({ section }) => section.id))
  const candidates = new Set(drawn.filter(({ section }) => isPlaced(section, ids)).map(({ section }) => section.id))
  const top = new Set([...ids].filter((id) => !candidates.has(id)))
  const placed = drawn.filter(({ section }) => candidates.has(section.id) && top.has(section.parent_section_id ?? ''))
  const placedIds = new Set(placed.map(({ section }) => section.id))
  return { sections: drawn.filter(({ section }) => !placedIds.has(section.id)), placed }
}
