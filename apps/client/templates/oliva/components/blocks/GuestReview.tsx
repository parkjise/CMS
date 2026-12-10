import type { CodeSectionProps } from '../../../shared/contracts'
import { TemplateText } from '../../../shared/TemplateText'

/** 손님 이야기 — 목업 sections/guest-review.html (T-303, CONTENT_BLOCK guest-review). 설정 키: eyebrow · quote · author */
export function GuestReview({ section, editable }: CodeSectionProps) {
  return (
    <section data-section-root={section.id} className="oliva-review" aria-label="손님 이야기">
      <div className="oliva-review__inner">
        <TemplateText section={section} editable={editable} field="eyebrow" as="p" className="oliva-eyebrow" lang="it" maxLength={40} />
        <blockquote className="oliva-review__quote">
          <TemplateText section={section} editable={editable} field="quote" as="span" multiline maxLength={200} />
        </blockquote>
        <TemplateText section={section} editable={editable} field="author" as="p" className="oliva-review__author" maxLength={60} />
        <div className="oliva-review__rule" aria-hidden="true" />
      </div>
    </section>
  )
}
