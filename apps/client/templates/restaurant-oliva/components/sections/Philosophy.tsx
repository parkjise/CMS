import type { CodeSectionProps } from '../../../shared/contracts'
import { TemplateText } from '../../../shared/TemplateText'

const IMG = '/templates/restaurant-oliva/1.0.0'

/** 우리의 철학 — 목업 sections/philosophy.html (T-303, INTRO). 설정 키: eyebrow · title · description */
export function Philosophy({ section, editable }: CodeSectionProps) {
  const titleId = `oliva-philosophy-title-${section.id}`
  return (
    <section data-section-root={section.id} className="oliva-philosophy" aria-labelledby={titleId}>
      <div className="oliva-philosophy__inner">
        <div className="oliva-philosophy__motif" aria-hidden="true">
          <span className="oliva-rule" />
          {/* eslint-disable-next-line @next/next/no-img-element -- 작은 장식 아이콘(SVG) */}
          <img src={`${IMG}/icon-leaf.svg`} alt="" className="oliva-leaf-icon" width={28} height={28} />
          <span className="oliva-rule" />
        </div>
        <TemplateText section={section} editable={editable} field="eyebrow" as="p" className="oliva-eyebrow" lang="it" maxLength={40} />
        <TemplateText section={section} editable={editable} field="title" as="h2" id={titleId} className="oliva-philosophy__title" multiline maxLength={80} />
        <TemplateText section={section} editable={editable} field="description" as="p" className="oliva-philosophy__desc" multiline maxLength={300} />
      </div>
    </section>
  )
}
