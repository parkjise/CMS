import { EditableText } from '@/components/edit/EditableText'
import { getJson, getString, getValueType } from '@/lib/sectionSettings'
import type { SectionProps, ServicesItem } from './types'

export function Services({ section }: SectionProps) {
  const title = getString(section.settings, 'section_title')
  const items = getJson<ServicesItem[]>(section.settings, 'services_list', [])

  return (
    <section
      data-section-id={section.id}
      data-section-type="SERVICES"
      className="bg-[var(--color-surface)] px-6 py-16 md:py-24"
    >
      <div className="mx-auto max-w-6xl">
        {title && (
          <EditableText
            as="h2"
            sectionId={section.id}
            field="section_title"
            valueType={getValueType(section.settings, 'section_title')}
            formatting
            initialValue={title}
            maxLength={40}
            className="text-2xl font-bold text-[color:var(--color-text-primary)] md:text-3xl"
          />
        )}

        {items.length === 0 ? (
          <p className="mt-6 text-sm text-[color:var(--color-text-muted)]">
            서비스 정보가 준비 중입니다.
          </p>
        ) : (
          <div data-style-grid className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {items.map((item, idx) => (
              <div
                key={`${item.name}-${idx}`}
                data-style-card
                className="rounded-[var(--border-radius-card)] border border-[color:var(--color-border)] bg-[var(--color-background)] p-6 transition hover:shadow-[var(--shadow-card)]"
              >
                <h3 className="text-lg font-semibold text-[color:var(--color-text-primary)]">
                  {item.name || '서비스명'}
                </h3>
                <p className="mt-2 whitespace-pre-line text-sm text-[color:var(--color-text-muted)]">
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}
