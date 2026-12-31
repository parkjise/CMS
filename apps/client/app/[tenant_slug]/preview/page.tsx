import type { ReactNode } from 'react'
import { notFound } from 'next/navigation'
import {
  fetchPublicSite,
  fetchSectionDraft,
  fetchTemplatePreview,
  fetchTransitionPreview,
} from '@/lib/publicSite'
import { type PublicPage, type PublicSite, routePages, withPreviewPage } from '@/lib/publicSite.types'
import { boardPageKey } from '@/lib/publicPosts'
import { buildCssVarBody } from '@/lib/theme'
import { hiddenInThemeCount, themeHomeSections, themePageSections } from '@/lib/themeSections'
import { SectionRenderer } from '@/components/sections/SectionRenderer'
import { Navbar } from '@/components/layout/Navbar'
import { Footer } from '@/components/layout/Footer'
import { PreviewBanner } from '@/components/preview/PreviewBanner'
import { DesignBridge } from '@/components/design/DesignBridge'
import { BoardMode } from '@/components/design/BoardMode'
import { parseLookPreviews, withLookPreviews } from '@/lib/lookPreview'
import { PreviewDeviceFrame, PreviewDeviceSwitch } from '@/components/preview/PreviewDevices'
import { previewDevice } from '@/lib/previewDevice'
import { CodeTemplateRenderer } from '@/templates/CodeTemplateRenderer'
import { findCodeTemplate } from '@/templates/registry'
import { isLoginId } from '@/templates/shared/login/registry'
import { isGnbId } from '@/templates/shared/gnb/registry'

interface Props {
  params: Promise<{ tenant_slug: string }>
  searchParams: Promise<PreviewQuery>
}

type PreviewQuery = {
  login?: string
  gnb?: string
  tpl?: string
  draft?: string
  content?: string
  page?: string
  id?: string
  q?: string
  p?: string
  c?: string
  /** 기기 폭 (T-246) — tablet · mobile 이면 그 폭의 틀 안에 같은 미리보기 */
  device?: string
  /** 디자인 편집기 캔버스 (T-269) — 관리자 편집기 iframe 안, 배너 · 기기 전환 없이 선택 테두리 */
  design?: string
  /** 템플릿 전환안 미리보기 토큰 (T-361) — 관리자 전환안 화면 iframe 안 */
  plan?: string
  /** 전환안 버전 — 배너에 보인다 */
  v?: string
  /** 모양 미리 보기 (T-388b) — 편집기 캔버스에서만, `블록 id:모양` · `header:모양` · `footer:모양` */
  look?: string
  /** 디자인 판 모드 (T-405a) — design=1 과 함께일 때만, 멈춘 그림 · 칸 자리 보내기 */
  board?: string
  /** 판 화면 높이 (T-405a) — 화면 높이 단위를 이 값으로 고정, 없으면 PC 900 · 휴대폰 844 */
  vh?: string
}

// 미리보기는 검색엔진 색인 대상이 아니다.
export const metadata = {
  title: '템플릿 미리보기',
  robots: { index: false, follow: false },
}

export default async function TemplatePreviewPage({ params, searchParams }: Props) {
  const { tenant_slug } = await params
  const query = await searchParams
  // 편집기 캔버스는 기기 폭을 관리자 화면이 iframe 폭으로 정한다
  if (query.design === '1' && query.draft) {
    return await previewContent(tenant_slug, query)
  }
  // 전환안 미리보기 — PC · 모바일 · 비교는 관리자 화면이 iframe 폭으로 정한다 (T-361)
  if (query.plan) {
    return await previewContent(tenant_slug, query)
  }
  const device = previewDevice(query.device)
  if (device !== 'pc') {
    return <PreviewDeviceFrame device={device} query={query} />
  }
  return (
    <>
      {await previewContent(tenant_slug, query)}
      <PreviewDeviceSwitch current="pc" query={query} floating />
    </>
  )
}

async function previewContent(tenant_slug: string, query: PreviewQuery) {
  const { tpl, draft, content, page, id, q, p, c, design, plan, v, look, board, vh } = query
  if (plan) {
    return (
      <TransitionPreview
        tenantSlug={tenant_slug}
        token={plan}
        version={v}
        pageKey={page}
        detailId={id}
        query={{ q, p, c }}
      />
    )
  }

  // 저장 전 미리보기 (T-206) — 관리자 섹션 편집의 [미리보기]
  if (draft) {
    return <SectionDraftPreview
        tenantSlug={tenant_slug}
        token={draft}
        pageKey={page}
        detailId={id}
        query={{ q, p, c }}
        design={design === '1'}
        look={design === '1' ? look : undefined}
        board={design === '1' && board === '1'}
        viewport={vh}
      />
  }

  if (!tpl) {
    notFound()
  }

  // 코드형 템플릿 미리보기: 기본은 템플릿 샘플 그대로(디자인 원본),
  // &content=mine 이면 테넌트 실제 콘텐츠 + 빈 항목만 샘플
  const codeTemplate = findCodeTemplate(tpl)
  if (codeTemplate) {
    const tenantSite = await fetchPublicSite(tenant_slug)
    if (!tenantSite) {
      notFound()
    }
    const pageKey = page ?? 'home'
    // 새 게시판은 내 콘텐츠 미리보기에서만 — 샘플 미리보기는 디자인 원본 (T-140-B)
    const board =
      content === 'mine' ? tenantSite.boards?.find((b) => boardPageKey(b.slug) === pageKey) : undefined
    const custom = content === 'mine' && routePages(tenantSite).some(p => p.page_key === pageKey)
    if (!board && !custom && !codeTemplate.manifest.pages.some((p) => p.key === pageKey)) {
      notFound()
    }
    const gnbVariant = isGnbId(query.gnb) ? query.gnb : undefined
    const loginVariant = isLoginId(query.login) ? query.login : undefined
    const templateQuery = `tpl=${encodeURIComponent(tpl)}${gnbVariant ? '&gnb='+gnbVariant : ''}${loginVariant ? '&login=' + loginVariant : ''}`
    const previewQuery = templateQuery + (content === 'mine' ? '&content=mine' : '')
    // 예시 내용 / 내 내용 전환 — 같은 페이지에서 내용만 바꾼다 (T-317)
    const home = `/${encodeURIComponent(tenant_slug)}/preview?${templateQuery}`
    const base = pageKey !== 'home' ? `${home}&page=${encodeURIComponent(pageKey)}` : home
    const applied =
      tenantSite.template?.code?.toLowerCase() === codeTemplate.manifest.id.toLowerCase()
    return (
      <>
        <PreviewBanner
          templateName={codeTemplate.manifest.name}
          applied={applied}
          contentLinks={{
            current: content === 'mine' ? 'mine' : 'sample',
            // 새 게시판은 예시에 없다 — 예시 홈으로
            sampleHref: board || custom ? home : base,
            mineHref: `${base}&content=mine`,
          }}
        />
        <CodeTemplateRenderer
          entry={codeTemplate}
          loginVariant={loginVariant}
          gnbVariant={gnbVariant}
          site={tenantSite}
          tenantSlug={tenant_slug}
          pageKey={pageKey}
          preview
          contentSource={content === 'mine' ? 'tenant' : 'sample'}
          previewQuery={previewQuery}
          detailId={id}
          query={{ q, p, c }}
          board={board}
        />
      </>
    )
  }

  const site = await fetchTemplatePreview(tenant_slug, tpl)
  if (!site) {
    notFound()
  }

  return (
    <ThemePreview
      site={site}
      tenantSlug={tenant_slug}
      cssVarBody={buildCssVarBody(site.template?.css_variables)}
      banner={<PreviewBanner templateName={site.template?.name} hiddenCount={hiddenInThemeCount(site.sections)} />}
    />
  )
}

interface TransitionProps {
  tenantSlug: string
  token: string
  version?: string
  pageKey?: string
  detailId?: string
  query: { q?: string; p?: string; c?: string }
}

/**
 * 템플릿 전환안 미리보기 (T-361) — 전환안대로 바꾼 내 홈페이지. 토큰은 10분.
 * 새 템플릿 예시 페이지는 '추가 가능한 메뉴'라 고르기 전까지 비공개다.
 */
async function TransitionPreview({ tenantSlug, token, version, pageKey, detailId, query }: TransitionProps) {
  const site = await fetchTransitionPreview(tenantSlug, token)
  const banner = <PreviewBanner transition={{ version }} />
  const codeTemplate = site?.template?.code ? findCodeTemplate(site.template.code) : undefined
  if (!site || !codeTemplate) {
    return (
      <>
        {banner}
        <section className="px-6 py-24 text-center">
          <p className="text-base text-slate-600">
            미리보기 시간이 지났거나 전환안이 바뀌었어요. 관리자 화면에서 [다시 불러오기]를 눌러 주세요.
          </p>
        </section>
      </>
    )
  }
  const key = pageKey ?? 'home'
  const own = routePages(site).find((pg) => pg.page_key === key)
  const board = site.boards?.find((b) => boardPageKey(b.slug) === key)
  const unpicked = site.pages?.some((pg) => pg.page_key === key && !pg.is_public && pg.origin === 'TEMPLATE')
  if (unpicked) {
    return (
      <>
        {banner}
        <section className="px-6 py-24 text-center">
          <p className="text-base text-slate-600">
            새 템플릿의 예시 페이지예요. 메뉴에 추가하기로 고르기 전까지는 공개되지 않아요.
          </p>
        </section>
      </>
    )
  }
  if (!board && !own && !codeTemplate.manifest.pages.some((pg) => pg.key === key)) {
    notFound()
  }
  return (
    <>
      {banner}
      <CodeTemplateRenderer
        entry={codeTemplate}
        site={site}
        tenantSlug={tenantSlug}
        pageKey={key}
        preview
        contentSource="tenant"
        previewQuery={`plan=${encodeURIComponent(token)}${version ? `&v=${encodeURIComponent(version)}` : ''}`}
        detailId={detailId}
        query={query}
        board={board}
      />
    </>
  )
}

interface DraftProps {
  tenantSlug: string
  token: string
  pageKey?: string
  detailId?: string
  query: { q?: string; p?: string; c?: string }
  design?: boolean
  look?: string
  board?: boolean
  viewport?: string
}

/** 저장하지 않은 섹션 설정을 덮어 지금 템플릿으로 그린다 (T-206). 토큰은 10분 */
async function SectionDraftPreview({
  tenantSlug,
  token,
  pageKey,
  detailId,
  query,
  design,
  look,
  board,
  viewport,
}: DraftProps) {
  const fetched = await fetchSectionDraft(tenantSlug, token)
  // 스튜디오에서 모양 카드에 마우스를 올린 동안만 — 저장하지 않는다 (T-388b)
  const draftSite = fetched ? withLookPreviews(fetched, parseLookPreviews(look)) : fetched
  // 편집기 캔버스는 배너 대신 선택 연결 (T-269)
  // 디자인 판(T-405a)은 같은 연결에 판 모드를 더한다
  const banner = design ? (
    <>
      <DesignBridge />
      {board && <BoardMode viewport={viewport} />}
    </>
  ) : (
    <PreviewBanner draft />
  )
  if (!draftSite) {
    return (
      <>
        {design ? <DesignBridge expired /> : <PreviewBanner draft />}
        <section className="px-6 py-24 text-center">
          <p className="text-base text-slate-600">
            미리보기 시간이 지났어요. 관리자 화면에서 [미리보기]를 다시 눌러주세요.
          </p>
        </section>
      </>
    )
  }
  const key = pageKey ?? 'home'
  // 미리보는 페이지는 숨김이어도 보인다 (T-244) — 직접 만든 페이지도 함께
  const site = withPreviewPage(draftSite, key)
  const custom = routePages(site).find((pg) => pg.page_key === key)
  const codeTemplate = site.template?.code ? findCodeTemplate(site.template.code) : undefined
  if (codeTemplate) {
    const board = site.boards?.find((b) => boardPageKey(b.slug) === key)
    if (!board && !custom && !codeTemplate.manifest.pages.some((pg) => pg.key === key)) {
      notFound()
    }
    return (
      <>
        {banner}
        <CodeTemplateRenderer
          entry={codeTemplate}
          site={site}
          tenantSlug={tenantSlug}
          pageKey={key}
          preview
          contentSource="tenant"
          previewQuery={`draft=${encodeURIComponent(token)}${design ? '&design=1' : ''}${board ? '&board=1' : ''}`}
          draftToken={token}
          detailId={detailId}
          query={query}
          board={board}
        />
      </>
    )
  }
  // 테마형은 지금 템플릿 CSS 가 레이아웃에 이미 있다. 직접 만든 페이지면 그 페이지를 (T-240 화면)
  if (key !== 'home' && !custom) notFound()
  return (
    <ThemePreview
      site={site}
      tenantSlug={tenantSlug}
      banner={banner}
      page={custom}
      draftToken={token}
    />
  )
}

interface ThemePreviewProps {
  site: PublicSite
  tenantSlug: string
  banner: ReactNode
  /** 미리보는 템플릿 CSS — 부모 레이아웃의 현재 템플릿 위에 덮어쓴다 */
  cssVarBody?: string
  /** 직접 만든 페이지 미리보기 (T-244) — 없으면 홈 */
  page?: PublicPage
  /** 저장 전 미리보기 토큰 — 콘텐츠 연결 섹션에 초안도 함께 (T-261) */
  draftToken?: string
}

function ThemePreview({ site, tenantSlug, banner, cssVarBody, page, draftToken }: ThemePreviewProps) {
  // 홈 페이지의 그릴 수 있는 섹션만 — 메뉴가 넘치거나 하위 페이지 섹션이 섞이지 않게 (T-057-A)
  const homeSections = themeHomeSections(site.sections, site.boards)
  const activeSections = page ? themePageSections(site.sections, page.page_key) : homeSections

  return (
    <div className="flex min-h-screen flex-col bg-[var(--color-background)]">
      {cssVarBody && (
        <style
          dangerouslySetInnerHTML={{ __html: `:root { ${cssVarBody} }` }}
        />
      )}

      {banner}

      {/* 편집 UI(EditToolbar·FloatingButtons) 없이 순수 미리보기만 렌더링 */}
      <Navbar tenantName={site.tenant.name} logoUrl={site.site_settings?.logo_url} menuItems={site.site_settings?.menu_items} menuTree={site.site_settings?.menu_tree} sections={homeSections} />

      <main className="flex-1">
        {page && (
          <header className="border-b border-[var(--color-border)] bg-[var(--color-surface)] px-6 py-14 text-center md:py-20">
            <h1 className="text-2xl font-bold text-[color:var(--color-text-primary)] md:text-4xl">
              {page.title}
            </h1>
          </header>
        )}
        {activeSections.length === 0 ? (
          <section className="px-6 py-24 text-center">
            <p className="text-base text-[color:var(--color-text-muted)]">
              아직 표시할 섹션이 없습니다.
            </p>
          </section>
        ) : (
          activeSections.map((section) => (
            <SectionRenderer
              key={section.id}
              section={section}
              tenantSlug={tenantSlug}
              boards={site.boards}
              draftToken={draftToken}
            />
          ))
        )}
      </main>

      <Footer tenantName={site.tenant.name} sns={site.sns_settings} info={site.site_settings} />
    </div>
  )
}
