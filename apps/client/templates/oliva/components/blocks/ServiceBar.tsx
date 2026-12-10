import type { CodeSectionProps } from '../../../shared/contracts'
import { TemplateText } from '../../../shared/TemplateText'

/** 영업 안내 띠 — 목업 sections/daily-service.html (T-303, CONTENT_BLOCK service-bar). 설정 키: tagline · hours */
export function ServiceBar({ section, editable }: CodeSectionProps) {
  return (
    <div data-section-root={section.id} className="oliva-service-bar">
      <div className="oliva-service-bar__inner">
        <TemplateText section={section} editable={editable} field="tagline" as="p" className="oliva-service-bar__tagline" lang="it" maxLength={40} />
        <TemplateText section={section} editable={editable} field="hours" as="p" className="oliva-service-bar__hours" maxLength={100} />
      </div>
    </div>
  )
}
