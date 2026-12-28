'use client'
import { TemplateText } from '../TemplateText'
import type { CodeSectionProps } from '../contracts'
import type { SharedSubHeroId } from './registry'
import { resolveSubHero } from './resolve'
import { SharedSubHero } from './SubHero'

export interface TenantSubHeroProps extends CodeSectionProps {
  variant?: SharedSubHeroId
  previewQuery?: string
  onCustomDomain?: boolean
}

export function TenantSubHero({
  variant,
  section,
  tenantSlug,
  editable = false,
  previewQuery,
  onCustomDomain,
}: TenantSubHeroProps) {
  const data = resolveSubHero({
    variant,
    section,
    tenantSlug,
    editable,
    previewQuery,
    onCustomDomain,
  })

  return (
    <div data-tenant-sub-hero={data.variant}>
      <SharedSubHero
        variant={data.variant}
        eyebrow={data.eyebrow}
        displayTitle={data.displayTitle}
        title={data.title}
        subtitle={data.subtitle}
        imageUrl={data.imageUrl}
        imageCaption={data.imageCaption}
        breadcrumbs={data.breadcrumbs}
        tabs={data.tabs}
        ctaLabel={data.ctaLabel}
        ctaHref={data.ctaHref}
        renderTitle={
          editable
            ? () => <TemplateText section={section} editable={editable} field="title" as="h1" />
            : undefined
        }
        renderSubtitle={
          editable
            ? () => (
                <TemplateText
                  section={section}
                  editable={editable}
                  field="subtitle"
                  as="p"
                  multiline
                />
              )
            : undefined
        }
      />
    </div>
  )
}
