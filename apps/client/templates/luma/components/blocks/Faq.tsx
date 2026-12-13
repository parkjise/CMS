import type { CodeSectionProps } from '../../../shared/contracts'
import { blockParts } from '../../../shared/blockParts'
import { TemplateListText } from '../../../shared/TemplateListText'
import { FaqAccordion, type FaqEntry } from './FaqAccordion'

interface Qa {
  category?: string
  question?: string
  answer?: string
}

/**
 * 자주 묻는 질문 — 목업 sections/faq.html (T-318a, CONTENT_BLOCK faq)
 * 설정 키: eyebrow · title · description · all_label('전체' 탭 이름) ·
 *          category_order(탭 순서, 쉼표로) · faqs [{ category, question, answer(**굵게** 표기) }] — 분류 탭은 category 값으로 만든다
 */
export function Faq(props: CodeSectionProps) {
  const { section, editable } = props
  const { s, list, text, item, id } = blockParts(props, 'luma-faq')
  const faqs = list<Qa>('faqs')
  const entries: FaqEntry[] = faqs.map((qa, i) => ({
    category: qa.category ?? '',
    question: item('faqs', i, 'question', 'span', undefined, `${i + 1}번 질문`, { maxLength: 200 }),
    answer: (
      <TemplateListText
        section={section}
        editable={editable}
        field="faqs"
        index={i}
        itemKey="answer"
        as="p"
        multiline
        boldMarks
        maxLength={1000}
        label={`${i + 1}번 답변`}
      />
    ),
  }))
  const head = (
    <>
      {text('eyebrow', 'p', 'luma-eyebrow', { maxLength: 40 })}
      {text('title', 'h2', 'luma-title', { maxLength: 60, id })}
      {text('description', 'p', 'luma-desc', { multiline: true, maxLength: 200 })}
    </>
  )
  return (
    <section data-section-root={section.id} className="luma-faq-sect" id="faq" aria-labelledby={id}>
      <div className="luma-container">
        <FaqAccordion head={head} allLabel={s('all_label') || '전체'}
          order={s('category_order').split(',').map((c) => c.trim()).filter(Boolean)} entries={entries} baseId={id} editable={editable} />
      </div>
    </section>
  )
}
