import type { Metadata } from 'next'
import { commonStyleCss, commonStyleOf } from '@/templates/shared/common/commonStyle'
import { buildCssVarBody } from '@/lib/theme'
import { headers } from 'next/headers'
import { CUSTOM_HOST_HEADER } from '@/lib/siteHost'
import { fetchPublicSite } from '@/lib/publicSite'
import { findTemplateMeta } from '@/templates/meta'
import { isLoginId } from '@/templates/shared/login/registry'
import MemberShell from '@/components/member/MemberShell'
import MemberLoginForm from '@/components/member/MemberLoginForm'
import { firstParam, type MemberPageProps } from '../page-utils'

export const metadata: Metadata = { title: '로그인' }

export default async function Page({ params, searchParams }: MemberPageProps) {
  const { tenant_slug } = await params
  const query = await searchParams
  const site = await fetchPublicSite(tenant_slug)
  const meta = findTemplateMeta(site?.template?.code)
  const variant = meta?.manifest.login_variant
  if (site && meta && isLoginId(variant)) {
    const { TenantLogin } = await import('@/templates/shared/login/TenantLogin')
    const style = commonStyleCss(meta.manifest.key, commonStyleOf(meta.manifest))
    const overrides = buildCssVarBody(site.template?.css_variables)
    return (
      <div data-template={meta.manifest.key}>
        <style
          dangerouslySetInnerHTML={{
            __html: style + `[data-template='${meta.manifest.key}'] { ${overrides} }`,
          }}
        />
        <TenantLogin
          tenantSlug={tenant_slug}
          variant={variant}
          brand={site.tenant.name}
          logoUrl={site.site_settings?.logo_url ?? undefined}
          next={firstParam(query.next)}
          onCustomDomain={!!(await headers()).get(CUSTOM_HOST_HEADER)}
        />
      </div>
    )
  }
  return (
    <MemberShell slug={tenant_slug} siteName={site?.tenant.name ?? tenant_slug} title="로그인">
      <MemberLoginForm slug={tenant_slug} next={firstParam(query.next)} />
    </MemberShell>
  )
}
