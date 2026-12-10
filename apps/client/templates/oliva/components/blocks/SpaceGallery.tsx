import { getString } from '@/lib/sectionSettings'
import type { CodeSectionProps } from '../../../shared/contracts'
import { TemplateText } from '../../../shared/TemplateText'
import { TemplateImage } from '../../../shared/TemplateImage'

/**
 * 공간 — 목업 sections/space-gallery.html (T-303, CONTENT_BLOCK space-gallery)
 * 설정 키: eyebrow · title · description · main_image_url · main_label_it · main_label ·
 *          sub_image_url · sub_title · sub_description · link_label · link_url
 */
export function SpaceGallery({ section, editable }: CodeSectionProps) {
  const linkUrl = getString(section.settings, 'link_url')
  const titleId = `oliva-space-title-${section.id}`
  return (
    <section data-section-root={section.id} className="oliva-space" aria-labelledby={titleId}>
      <div className="oliva-space__inner">
        <div className="oliva-space__header">
          <div className="oliva-space__title-group">
            <TemplateText section={section} editable={editable} field="eyebrow" as="p" className="oliva-eyebrow" maxLength={40} />
            <TemplateText section={section} editable={editable} field="title" as="h2" id={titleId} className="oliva-space__title" maxLength={60} />
          </div>
          <TemplateText section={section} editable={editable} field="description" as="p" className="oliva-space__desc" multiline maxLength={200} />
        </div>
        <div className="oliva-space__gallery">
          <article className="oliva-space-card oliva-space-card--main">
            <div className="oliva-space-card__media">
              <TemplateImage section={section} editable={editable} field="main_image_url" className="oliva-space-card__img" sizes="(min-width: 821px) 60vw, 100vw" maxWidth={1600} alt="" loading="lazy" />
            </div>
            <div className="oliva-space-card__caption">
              <TemplateText section={section} editable={editable} field="main_label_it" as="span" className="oliva-space-card__label-it" lang="it" maxLength={30} />
              <TemplateText section={section} editable={editable} field="main_label" as="span" className="oliva-space-card__label-kr" maxLength={40} />
            </div>
          </article>
          <article className="oliva-space-card oliva-space-card--sub">
            <div className="oliva-space-card__media">
              <TemplateImage section={section} editable={editable} field="sub_image_url" className="oliva-space-card__img" sizes="(min-width: 821px) 35vw, 100vw" maxWidth={1000} alt="" loading="lazy" />
            </div>
            <TemplateText section={section} editable={editable} field="sub_title" as="h3" className="oliva-space-card__sub-title" lang="it" maxLength={30} />
            <TemplateText section={section} editable={editable} field="sub_description" as="p" className="oliva-space-card__sub-desc" multiline maxLength={150} />
            {linkUrl && (
              <a href={linkUrl} className="oliva-link-arrow">
                <TemplateText section={section} editable={editable} field="link_label" as="span" maxLength={20} />
              </a>
            )}
          </article>
        </div>
      </div>
    </section>
  )
}
