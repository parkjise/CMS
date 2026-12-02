import { EditableText } from '@/components/edit/EditableText'
import { connectedEmptyText, isConnected } from '@/lib/dataSource'
import { getJson, getString, getValueType } from '@/lib/sectionSettings'
import type { DeviceStyle } from '@/lib/widgetStyle'
import type { SectionProps } from './types'

interface FaqItem {
  question?: string
  answer?: string
}

/**
 * FAQ 위젯 — 직접 입력 (T-273, PM-04). 아코디언은 `<details>` 라 스크립트 없이 열고 닫힌다.
 * 디자인 탭: 하나만 열기(`faqSingle` — 같은 name 의 details 는 하나만 열린다) · 첫 항목 열어 두기(`faqFirstOpen`).
 */
export function FaqWidget({ section }: SectionProps) {
  const title = getString(section.settings, 'section_title')
  const items = getJson<FaqItem[]>(section.settings, 'faq_items', []).filter(
    (q) => q && typeof q === 'object' && (q.question || q.answer)
  )
  const pc = ((section.style ?? {}).pc ?? {}) as DeviceStyle
  const group = pc.faqSingle ? `faq-${section.id}` : undefined
  // 데이터 연결한 질문은 캔버스에서 고치지 않는다 (T-282)
  const connected = isConnected(section)
  const emptyText = connectedEmptyText(section)
  const mark = (i: number, key: string) =>
    connected ? {} : { 'data-field': `faq_items.${i}.${key}`, 'data-section-id': section.id }

  return (
    <section
      data-section-id={section.id}
      data-section-type="FAQ"
      className="bg-[var(--color-background)] px-6 py-16 md:py-24"
    >
      <div className="mx-auto max-w-3xl">
        {title && (
          <EditableText
            as="h2"
            sectionId={section.id}
            field="section_title"
            valueType={getValueType(section.settings, 'section_title')}
            formatting
            initialValue={title}
            maxLength={60}
            className="text-2xl font-bold text-[color:var(--color-text-primary)] md:text-3xl"
          />
        )}
        {items.length === 0 && emptyText && (
          <p className="mt-8 text-center text-[color:var(--color-text-muted)]">{emptyText}</p>
        )}
        <div className="mt-8 divide-y divide-[color:var(--color-border)] border-y border-[color:var(--color-border)]">
          {items.map((item, i) => (
            <details
              key={i}
              name={group}
              open={pc.faqFirstOpen === true && i === 0}
              className="group py-4"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-left font-medium text-[color:var(--color-text-primary)]">
                <span {...mark(i, 'question')}>{item.question}</span>
                <span aria-hidden className="text-xl leading-none transition group-open:rotate-45">
                  +
                </span>
              </summary>
              {item.answer && (
                <p
                  {...mark(i, 'answer')}
                  className="mt-3 whitespace-pre-line text-sm leading-relaxed text-[color:var(--color-text-secondary)]"
                >
                  {item.answer}
                </p>
              )}
            </details>
          ))}
        </div>
      </div>
    </section>
  )
}
