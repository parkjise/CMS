import { getJson } from '@/lib/sectionSettings'
import type { CodeSectionProps } from '../../../shared/contracts'
import { TemplateText } from '../../../shared/TemplateText'
import { TemplateListText } from '../../../shared/TemplateListText'
import { TemplateImage } from '../../../shared/TemplateImage'

interface Principle {
  label: string
  description?: string
}

/**
 * 손으로 만드는 이야기 — 목업 sections/handmade-story.html (T-303, CONTENT_BLOCK handmade-story)
 * 설정 키: image_url · caption · caption_time · eyebrow · title · description · principles [{ label, description }]
 */
export function HandmadeStory({ section, editable }: CodeSectionProps) {
  const principles = getJson<Principle[]>(section.settings, 'principles', [])
  const titleId = `oliva-story-title-${section.id}`
  return (
    <section data-section-root={section.id} className="oliva-story" aria-labelledby={titleId}>
      <div className="oliva-story__inner">
        <div className="oliva-story__visual">
          <div className="oliva-story__image-wrap">
            <TemplateImage section={section} editable={editable} field="image_url" className="oliva-story__image" sizes="(min-width: 821px) 50vw, 100vw" maxWidth={1200} alt="" loading="lazy" />
          </div>
          <div className="oliva-story__caption">
            <TemplateText section={section} editable={editable} field="caption" as="span" className="oliva-story__caption-text" maxLength={40} />
            <TemplateText section={section} editable={editable} field="caption_time" as="span" className="oliva-story__caption-time" maxLength={12} />
          </div>
        </div>
        <div className="oliva-story__content">
          <TemplateText section={section} editable={editable} field="eyebrow" as="p" className="oliva-eyebrow oliva-eyebrow--light" lang="it" maxLength={40} />
          <TemplateText section={section} editable={editable} field="title" as="h2" id={titleId} className="oliva-story__title" multiline maxLength={60} />
          <TemplateText section={section} editable={editable} field="description" as="p" className="oliva-story__desc" multiline maxLength={300} />
          {principles.length > 0 && (
            <>
              <div className="oliva-story__divider" />
              <div data-style-grid className="oliva-story__principles">
                {principles.map((p, i) => (
                  <div className="oliva-principle" key={`${p.label}-${i}`}>
                    <TemplateListText section={section} editable={editable} field="principles" index={i} itemKey="label" as="p" className="oliva-principle__label" maxLength={10} label={`${i + 1}번 원칙`} />
                    <TemplateListText section={section} editable={editable} field="principles" index={i} itemKey="description" as="p" className="oliva-principle__desc" maxLength={30} label={`${i + 1}번 원칙 설명`} />
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  )
}
