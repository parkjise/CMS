import type { Metadata } from 'next'
import ContentTracker from '@/components/analytics/ContentTracker'
import { cookies, headers } from 'next/headers'
import { notFound } from 'next/navigation'
import { EditToolbar } from '@/components/edit/EditToolbar'
import { FloatingButtons } from '@/components/layout/FloatingButtons'
import { floatingConfig } from '@/lib/floatingLayout'
import { Footer } from '@/components/layout/Footer'
import { Navbar } from '@/components/layout/Navbar'
import { SectionRenderer } from '@/components/sections/SectionRenderer'
import { fetchPublicSite } from '@/lib/publicSite'
import { customPages, memberEnabled, type PublicSite, routePages } from '@/lib/publicSite.types'
import { countSampleSettings } from '@/lib/sampleCount'
import { type PageLock, isLockedPage, loadLockedPage, withPageSections } from '@/lib/pageAccess'
import { canonicalMeta, pageSeoMeta } from '@/lib/seoMeta'
import { CUSTOM_HOST_HEADER } from '@/lib/siteHost'
import {
  DEFAULT_LOCALE,
  hreflangOf,
  isLocaleRoot,
  languageLinks,
  localePages,
  localizeMenu,
  pageLocale,
  siteOrigin,
} from '@/lib/siteLocale'
import { themeHomeSections, themePageSections } from '@/lib/themeSections'
import { usesCodeTemplate } from '@/templates/manifests'
import { TemplateSwitching } from '@/templates/shared/TemplateSwitching'
import { PageLockGate } from '@/templates/shared/lock/PageLockGate'

interface Props {
  params: Promise<{ tenant_slug: string; page_path: string[] }>
}

/**
 * 테마형 서브 페이지 (T-240, 페이지 관리 기획서) — 직접 만든 공개 페이지만.
 * 여러 단계 주소 (T-267) — /{slug}/about/team 의 전체 경로가 페이지 주소.
 * 게시판 · 공지 · 약관 · 회원 · 미리보기 주소는 앞선 정적 라우트가 먼저 받는다.
 * 코드형은 미들웨어가 템플릿 라우트로 보낸다.
 */
/** 경로 조각 → 페이지 주소 (여러 단계는 '/' 로 잇는다) */
const keyOf = (path: string[]): string => path.map((s) => decodeURIComponent(s)).join('/')

// 언어 버전(/{lang}/…, T-284)까지
const customPageOf = (site: PublicSite, key: string) =>
  routePages(site).find((p) => p.page_key === key)

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { tenant_slug, page_path } = await params
  const page_key = keyOf(page_path)
  const site = await fetchPublicSite(tenant_slug)
  if (!site) return {}
  // 전환 안내 화면은 검색엔진 색인 제외 (T-037-F)
  if (usesCodeTemplate(site)) return { robots: { index: false, follow: false } }
  const page = customPageOf(site, page_key)
  if (!page) return { title: '페이지를 찾을 수 없습니다', robots: { index: false, follow: false } }
  const canonical = canonicalMeta(site, `/${page_key}`, page)
  // 언어 버전 (T-284) — hreflang
  const languages = hreflangOf({ site, key: page_key, page }, siteOrigin(site, tenant_slug))
  return {
    ...pageSeoMeta(
      page,
      isLocaleRoot(page) ? site.tenant.name : `${page.title} | ${site.tenant.name}`
    ),
    ...(languages || canonical.alternates
      ? { alternates: { ...canonical.alternates, ...(languages ? { languages } : {}) } }
      : {}),
  }
}

export default async function ThemeCustomPage({ params }: Props) {
  const { tenant_slug, page_path } = await params
  const page_key = keyOf(page_path)
  let site = await fetchPublicSite(tenant_slug)
  if (!site) notFound()
  const page = customPageOf(site, page_key)
  // 없는 주소는 404 — 템플릿 전환 안내는 직접 만든 페이지일 때만
  if (!page) notFound()
  if (usesCodeTemplate(site)) return <TemplateSwitching />
  const noSlug = Boolean((await headers()).get(CUSTOM_HOST_HEADER))

  // 잠긴 페이지 (T-306) — 쿠키 토큰으로 섹션을 받고, 안 되면 잠금 화면
  let lock: PageLock | null = null
  if (isLockedPage(page)) {
    const result = await loadLockedPage(tenant_slug, page, await cookies())
    if (result.kind === 'open') site = withPageSections(site, result.sections)
    else lock = result.lock
  }
  const sections = lock ? [] : themePageSections(site.sections, page_key)
  // 언어 페이지 (T-284) — 그 언어 메뉴 · 언어 바꾸기, 언어 홈은 홈처럼(제목 띠 없이)
  const locale = pageLocale(page)
  const foreign = locale !== DEFAULT_LOCALE
  const root = isLocaleRoot(page)
  const menuTree = site.site_settings?.menu_tree
  const languages = languageLinks({ site, key: page_key, page }, `/${tenant_slug}`)

  return (
    <div lang={locale} className="flex min-h-screen flex-col bg-[var(--color-background)]">
      <EditToolbar sampleCount={countSampleSettings(sections)} />
      <ContentTracker slug={tenant_slug} pageKey={page_key} />
      <Navbar
        tenantName={site.tenant.name}
        logoUrl={site.site_settings?.logo_url}
        menuItems={site.site_settings?.menu_items}
        menuTree={foreign ? (menuTree ? localizeMenu(menuTree, site, locale) : null) : menuTree}
        sections={
          foreign
            ? root
              ? sections.filter((s) => s.is_active)
              : themePageSections(site.sections, locale)
            : themeHomeSections(site.sections, site.boards)
        }
        tenantSlug={memberEnabled(site) ? site.tenant.slug : undefined}
        site={{
          slug: tenant_slug,
          boards: site.boards,
          subPage: !root,
          pages: foreign ? localePages(site, locale) : customPages(site),
          homeKey: foreign ? locale : undefined,
        }}
        languages={languages}
      />
      <main className="flex-1">
        {!root && (
          <header className="border-b border-[var(--color-border)] bg-[var(--color-surface)] px-6 py-14 text-center md:py-20">
            <h1 className="text-2xl font-bold text-[color:var(--color-text-primary)] md:text-4xl">
              {page.title}
            </h1>
          </header>
        )}
        {lock && (
          <PageLockGate
            tenantSlug={tenant_slug}
            pageKey={page_key}
            title={page.title}
            lock={lock}
            memberEnabled={memberEnabled(site)}
          />
        )}
        {sections.map((section) => (
          <SectionRenderer
            key={section.id}
            section={section}
            tenantSlug={tenant_slug}
            boards={site.boards}
          />
        ))}
      </main>
      <Footer
        tenantName={site.tenant.name}
        sns={site.sns_settings}
        info={site.site_settings}
        policyBase={noSlug ? '' : `/${tenant_slug}`}
      />
      <FloatingButtons
        tenantSlug={tenant_slug}
        kakaoUrl={site.sns_settings?.kakao_url ?? null}
        showKakao={site.sns_settings?.show_floating ?? true}
        kakaoPosition={site.sns_settings?.floating_position ?? 'BOTTOM_RIGHT'}
        floating={floatingConfig(site, page_key, noSlug ? '' : `/${tenant_slug}`)}
      />
    </div>
  )
}
