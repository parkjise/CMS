'use client'
import { TemplateImage } from '../TemplateImage'
import { TemplateText } from '../TemplateText'
import { Hero } from './Hero'
import { resolveHero, type HeroContext } from './resolve'

export type TenantHeroProps = HeroContext

/**
 * CMS 섹션(HERO_BANNER / HERO_SLIDER) 계약과 공용 히어로 렌더러를 연결한다.
 */
export function TenantHero(props: TenantHeroProps) {
  const data = resolveHero(props)
  const { section, editable } = props

  return (
    <div data-tenant-hero={data.variant}>
      <Hero
        {...data}
        renderTitle={
          editable
            ? () => (
                <TemplateText
                  section={section}
                  field="title"
                  editable={editable}
                  as="h1"
                  className="thr-title"
                  multiline
                  maxLength={100}
                />
              )
            : undefined
        }
        renderSubtitle={
          editable && data.subtitle
            ? () => (
                <TemplateText
                  section={section}
                  field="subtitle"
                  editable={editable}
                  as="p"
                  className="thr-sub"
                  multiline
                  maxLength={200}
                />
              )
            : undefined
        }
        renderMedia={
          editable && data.imageUrl
            ? () => (
                <TemplateImage
                  section={section}
                  field="image_url"
                  alt={data.imageAlt}
                  editable={editable}
                  sizes="100vw"
                />
              )
            : undefined
        }
      />
    </div>
  )
}
