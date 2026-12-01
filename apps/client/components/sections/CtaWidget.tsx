import { EditableButton } from '@/components/edit/EditableButton'
import { EditableText } from '@/components/edit/EditableText'
import { getString, getValueType } from '@/lib/sectionSettings'
import type { SectionProps } from './types'

/** CTA 위젯 (T-273, PM-04) — 문구 · 설명 · 버튼. 버튼 색 · 정렬 · 배경은 디자인 탭 */
export function CtaWidget({ section }: SectionProps) {
  const title = getString(section.settings, 'main_title')
  const copy = getString(section.settings, 'sub_copy')
  return (
    <section
      data-section-id={section.id}
      data-section-type="CTA"
      className="bg-[var(--color-primary)] px-6 py-16 text-center md:py-20"
    >
      <div className="mx-auto max-w-3xl">
        {title && (
          <EditableText
            as="h2"
            sectionId={section.id}
            field="main_title"
            valueType={getValueType(section.settings, 'main_title')}
            formatting
            initialValue={title}
            maxLength={40}
            className="text-2xl font-bold text-[color:var(--color-on-primary)] md:text-4xl"
          />
        )}
        {copy && (
          <EditableText
            as="p"
            sectionId={section.id}
            field="sub_copy"
            valueType={getValueType(section.settings, 'sub_copy')}
            formatting
            initialValue={copy}
            maxLength={100}
            className="mt-3 text-base text-[color:var(--color-on-primary)]/90"
          />
        )}
        <EditableButton
          sectionId={section.id}
          textField="cta_text"
          urlField="cta_url"
          initialText={getString(section.settings, 'cta_text')}
          initialUrl={getString(section.settings, 'cta_url')}
          maxLength={20}
          className="mt-8 inline-flex items-center rounded-[var(--border-radius-base)] border-2 border-transparent bg-[var(--color-background)] px-6 py-3 text-sm font-medium text-[color:var(--color-text-primary)] transition hover:opacity-90"
        />
      </div>
    </section>
  )
}
