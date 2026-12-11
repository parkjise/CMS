import { getString } from '@/lib/sectionSettings'
import type { CodeSectionProps } from '../../../shared/contracts'
import { TemplateText } from '../../../shared/TemplateText'
import { TemplateImage } from '../../../shared/TemplateImage'
import { ArrowIcon } from '../ArrowIcon'

/**
 * 계절 코스 — 목업 sections/seasonal-table.html (T-303, CONTENT_BLOCK seasonal-table)
 * 설정 키: eyebrow · title · description · price · price_note · button_label · button_url · image_url
 */
export function SeasonalTable({ section, editable }: CodeSectionProps) {
  const buttonUrl = getString(section.settings, 'button_url')
  const titleId = `oliva-seasonal-title-${section.id}`
  return (
    <section data-section-root={section.id} className="oliva-seasonal" aria-labelledby={titleId}>
      <div className="oliva-seasonal__inner">
        <div className="oliva-seasonal__content">
          <TemplateText section={section} editable={editable} field="eyebrow" as="p" className="oliva-eyebrow" lang="it" maxLength={40} />
          <TemplateText section={section} editable={editable} field="title" as="h2" id={titleId} className="oliva-seasonal__title" maxLength={60} />
          <TemplateText section={section} editable={editable} field="description" as="p" className="oliva-seasonal__desc" multiline maxLength={200} />
          <div className="oliva-seasonal__details">
            <TemplateText section={section} editable={editable} field="price" as="span" className="oliva-seasonal__price" maxLength={30} />
            <TemplateText section={section} editable={editable} field="price_note" as="span" className="oliva-seasonal__price-sub" maxLength={30} />
          </div>
          {buttonUrl && (
            <a href={buttonUrl} className="oliva-btn oliva-btn--outline">
              <TemplateText section={section} editable={editable} field="button_label" as="span" maxLength={20} />
              <ArrowIcon />
            </a>
          )}
        </div>
        <div className="oliva-seasonal__visual">
          <TemplateImage section={section} editable={editable} field="image_url" className="oliva-seasonal__img" sizes="(min-width: 821px) 50vw, 100vw" maxWidth={1200} alt="" loading="lazy" />
        </div>
      </div>
    </section>
  )
}
