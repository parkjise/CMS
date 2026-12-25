import { canonicalMeta } from '@/lib/seoMeta'
import ContentTracker from '@/components/analytics/ContentTracker'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { fetchPublicSite } from '@/lib/publicSite'
import { SectionRenderer } from '@/components/sections/SectionRenderer'
import { Navbar } from '@/components/layout/Navbar'
import { Footer } from '@/components/layout/Footer'
import { FloatingButtons } from '@/components/layout/FloatingButtons'
import { floatingConfig } from '@/lib/floatingLayout'
import { SitePopup } from '@/components/layout/SitePopup'
import { EditToolbar } from '@/components/edit/EditToolbar'
import { buildLocalBusinessJsonLd, serializeJsonLd } from '@/lib/jsonLd'
import { countSampleSettings } from '@/lib/sampleCount'
import { customPages, memberEnabled } from '@/lib/publicSite.types'
import { themeHomeSections } from '@/lib/themeSections'
import { hreflangOf, languageLinks, siteOrigin } from '@/lib/siteLocale'
import { usesCodeTemplate } from '@/templates/manifests'
import { TemplateSwitching } from '@/templates/shared/TemplateSwitching'

interface Props {
  params: Promise<{ tenant_slug: string }>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { tenant_slug } = await params
  const site = await fetchPublicSite(tenant_slug)
  // 전환 안내 화면은 검색엔진 색인 제외 (T-037-F)
  if (!site) return {}
  if (usesCodeTemplate(site)) return { robots: { index: false, follow: false } }
  const canonical = canonicalMeta(site)
  // 언어 홈 (T-284) — hreflang
  const languages = hreflangOf({ site, key: 'home' }, siteOrigin(site, tenant_slug))
  return languages ? { alternates: { ...canonical.alternates, languages } } : canonical
}

export default async function TenantHomePage({ params }: Props) {
  const { tenant_slug } = await params
  const site = await fetchPublicSite(tenant_slug)

  if (!site) {
    notFound()
  }

  // 방금 코드형 템플릿으로 바꿨는데 미들웨어가 아직 테마형으로 기억하는 중 — 곧 다시 불러온다 (T-037-F)
  if (usesCodeTemplate(site)) {
    return <TemplateSwitching />
  }

  const jsonLd = buildLocalBusinessJsonLd(site)
  const sampleCount = countSampleSettings(site.sections)

  // 코드형 템플릿 테넌트는 middleware.ts 가 템플릿 전용 라우트(app/(code)/tpl-{key})로 보낸다.
  // 이 라우트는 테마형 전용 — 코드형 템플릿 화면을 import 하지 않아야 다른 템플릿 CSS·JS 가 섞이지 않는다.

  // 홈 페이지의 그릴 수 있는 섹션만 — 코드형 템플릿용 하위 페이지 섹션이 섞이지 않게 (T-057-A)
  const activeSections = themeHomeSections(site.sections, site.boards)

  return (
    <div className="flex min-h-screen flex-col bg-[var(--color-background)]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />

      <EditToolbar sampleCount={sampleCount} />
      <ContentTracker slug={tenant_slug} pageKey="home" />
      <Navbar
        tenantName={site.tenant.name}
        logoUrl={site.site_settings?.logo_url}
        menuItems={site.site_settings?.menu_items}
        menuTree={site.site_settings?.menu_tree}
        sections={activeSections}
        tenantSlug={memberEnabled(site) ? site.tenant.slug : undefined}
        site={{ slug: tenant_slug, boards: site.boards, pages: customPages(site) }}
        languages={languageLinks({ site, key: 'home' }, `/${tenant_slug}`)}
      />

      <main className="flex-1">
        {activeSections.length === 0 ? (
          <EmptySectionsPlaceholder />
        ) : (
          activeSections.map((section) => (
            <SectionRenderer
              key={section.id}
              section={section}
              tenantSlug={tenant_slug}
              boards={site.boards}
            />
          ))
        )}
      </main>

      <Footer
        tenantName={site.tenant.name}
        sns={site.sns_settings}
        info={site.site_settings}
        policyBase={`/${tenant_slug}`}
      />

      <FloatingButtons
        tenantSlug={tenant_slug}
        kakaoUrl={site.sns_settings?.kakao_url ?? null}
        showKakao={site.sns_settings?.show_floating ?? true}
        kakaoPosition={site.sns_settings?.floating_position ?? 'BOTTOM_RIGHT'}
        floating={floatingConfig(site, 'home', `/${tenant_slug}`)}
      />

      {/* 관리자 [사이트 관리 › 팝업 관리] — 홈에서만 (T-300) */}
      <SitePopup popups={site.popups ?? []} tenantSlug={tenant_slug} />
    </div>
  )
}

function EmptySectionsPlaceholder() {
  return (
    <section className="px-6 py-24 text-center">
      <p className="text-base text-[color:var(--color-text-muted)]">아직 표시할 섹션이 없습니다.</p>
    </section>
  )
}
