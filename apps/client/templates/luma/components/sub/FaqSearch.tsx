import type { CodeSectionProps } from '../../../shared/contracts'
import { blockParts } from '../../../shared/blockParts'
import { FaqFilter, type FaqSearchEntry } from './FaqFilter'

interface FaqRow {
  category?: string
  question?: string
  answer?: string
}

/**
 * 자주 묻는 질문 — 목업 sub/dental-faq.html (T-318d, CONTENT_BLOCK faq-search)
 * 설정 키: search_label · search_placeholder · filter_label · empty · faqs [{ category, question, answer }]
 * 분류 버튼은 질문의 분류에서 순서대로 뽑는다.
 */
export function FaqSearch(props: CodeSectionProps) {
  const { section } = props
  const { s, list, text, item } = blockParts(props, 'luma-faq-search')
  const faqs = list<FaqRow>('faqs')
  const entries: FaqSearchEntry[] = faqs.map((f, i) => ({
    category: f.category?.trim() ?? '',
    search: `${f.question ?? ''} ${f.answer ?? ''}`,
    question: item('faqs', i, 'question', 'span', undefined, `${i + 1}번 질문`, { maxLength: 120 }),
    answer: item('faqs', i, 'answer', 'p', undefined, `${i + 1}번 답변`, { maxLength: 600, multiline: true }),
  }))
  return (
    <section data-section-root={section.id} className="luma-container luma-sub-section">
      <FaqFilter
        editable={props.editable}
        entries={entries}
        categories={[...new Set(entries.map((e) => e.category).filter(Boolean))]}
        searchLabel={text('search_label', 'span', undefined, { maxLength: 40 })}
        placeholder={s('search_placeholder') || '검색어를 입력해 주세요.'}
        filterLabel={s('filter_label') || '질문 분류'}
        empty={s('empty') || '검색 결과가 없습니다.'}
      />
    </section>
  )
}
