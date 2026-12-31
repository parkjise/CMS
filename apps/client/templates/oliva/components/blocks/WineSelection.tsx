import { getJson } from '@/lib/sectionSettings'
import type { CodeSectionProps } from '../../../shared/contracts'
import { TemplateText } from '../../../shared/TemplateText'
import { TemplateListText } from '../../../shared/TemplateListText'
import { TemplateImage } from '../../../shared/TemplateImage'

interface Wine {
  name_it: string
  description?: string
  price?: string
}

/**
 * 와인 — 목업 sections/wine-selection.html (T-303, CONTENT_BLOCK wine-selection)
 * 설정 키: image_url · caption · eyebrow · title · description · wines [{ name_it, description, price }]
 */
export function WineSelection({ section, editable }: CodeSectionProps) {
  const wines = getJson<Wine[]>(section.settings, 'wines', [])
  const titleId = `oliva-wine-title-${section.id}`
  return (
    <section data-section-root={section.id} className="oliva-wine" aria-labelledby={titleId}>
      <div className="oliva-wine__inner">
        <div className="oliva-wine__visual">
          <div className="oliva-wine__image-wrap">
            <TemplateImage section={section} editable={editable} field="image_url" className="oliva-wine__image" sizes="(min-width: 821px) 45vw, 100vw" maxWidth={1200} alt="" loading="lazy" />
          </div>
          <TemplateText section={section} editable={editable} field="caption" as="p" className="oliva-wine__caption" lang="it" maxLength={60} />
        </div>
        <div className="oliva-wine__content">
          <TemplateText section={section} editable={editable} field="eyebrow" as="p" className="oliva-eyebrow" lang="it" maxLength={40} />
          <TemplateText section={section} editable={editable} field="title" as="h2" id={titleId} className="oliva-wine__title" multiline maxLength={60} />
          <TemplateText section={section} editable={editable} field="description" as="p" className="oliva-wine__desc" multiline maxLength={300} />
          {wines.length > 0 && (
            <div data-style-grid className="oliva-wine__list">
              {wines.map((w, i) => (
                <div className="oliva-wine-item" key={`${w.name_it}-${i}`}>
                  <TemplateListText section={section} editable={editable} field="wines" index={i} itemKey="name_it" as="span" className="oliva-wine-item__name-it" lang="it" maxLength={20} label={`${i + 1}번 와인 종류`} />
                  <TemplateListText section={section} editable={editable} field="wines" index={i} itemKey="description" as="span" className="oliva-wine-item__desc" maxLength={30} label={`${i + 1}번 와인 설명`} />
                  <TemplateListText section={section} editable={editable} field="wines" index={i} itemKey="price" as="span" className="oliva-wine-item__price" maxLength={12} label={`${i + 1}번 와인 가격`} />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
