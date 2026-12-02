import { EditableText } from '@/components/edit/EditableText'
import { isConnected } from '@/lib/dataSource'
import { getString, getValueType } from '@/lib/sectionSettings'
import type { SectionProps } from './types'

/** 텍스트 위젯 (T-273, PM-04) — 제목 + 본문(서식 글). 글자 크기 · 굵기 · 줄 간격 · 여백은 디자인 탭 */
export function TextWidget({ section }: SectionProps) {
  const title = getString(section.settings, 'section_title')
  const body = getString(section.settings, 'body')
  if (isConnected(section)) return <ConnectedText id={section.id} title={title} body={body} />
  return (
    <section
      data-section-id={section.id}
      data-section-type="TEXT"
      className="bg-[var(--color-background)] px-6 py-12 md:py-16"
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
        {body && (
          <EditableText
            as="p"
            sectionId={section.id}
            field="body"
            valueType={getValueType(section.settings, 'body')}
            formatting
            multiline
            initialValue={body}
            maxLength={5000}
            className="mt-4 whitespace-pre-line text-base leading-relaxed text-[color:var(--color-text-secondary)]"
          />
        )}
      </div>
    </section>
  )
}

/** 데이터 연결한 텍스트 (T-282) — 첫 콘텐츠의 글자, 인라인 편집 없이 */
function ConnectedText({ id, title, body }: { id: string; title: string; body: string }) {
  return (
    <section
      data-section-id={id}
      data-section-type="TEXT"
      className="bg-[var(--color-background)] px-6 py-12 md:py-16"
    >
      <div className="mx-auto max-w-3xl">
        {title && (
          <h2 className="text-2xl font-bold text-[color:var(--color-text-primary)] md:text-3xl">
            {title}
          </h2>
        )}
        {body && (
          <p className="mt-4 whitespace-pre-line text-base leading-relaxed text-[color:var(--color-text-secondary)]">
            {body}
          </p>
        )}
      </div>
    </section>
  )
}
