'use client'

import { useState, type ReactNode } from 'react'
import { useLumaEditing } from '../EditSwitch'

export interface FaqSearchEntry {
  category: string
  search: string
  question: ReactNode
  answer: ReactNode
}

interface FaqFilterProps {
  editable: boolean
  entries: FaqSearchEntry[]
  categories: string[]
  searchLabel: ReactNode
  placeholder: string
  filterLabel: string
  empty: string
}

const ALL = '전체'

/** FAQ 검색 · 분류 — 목업 assets/js/sub.js initFaq (T-318d). 편집 모드면 모두 펼쳐 보여 준다 */
export function FaqFilter({ editable, entries, categories, searchLabel, placeholder, filterLabel, empty }: FaqFilterProps) {
  const editing = useLumaEditing(editable)
  const [category, setCategory] = useState(ALL)
  const [term, setTerm] = useState('')
  const needle = term.trim().toLocaleLowerCase()
  const visible = (e: FaqSearchEntry) =>
    editing || ((category === ALL || e.category === category) && e.search.toLocaleLowerCase().includes(needle))
  const count = entries.filter(visible).length
  return (
    <>
      <div className="luma-sub-search">
        <label htmlFor="luma-faq-search">{searchLabel}</label>
        <div>
          <input
            id="luma-faq-search"
            type="search"
            placeholder={placeholder}
            aria-controls="luma-faq-results"
            value={term}
            onChange={(e) => setTerm(e.target.value)}
          />
          <span aria-hidden="true">⌕</span>
        </div>
      </div>
      {categories.length > 0 && (
        <div className="luma-sub-filter" role="group" aria-label={filterLabel}>
          {[ALL, ...categories].map((c) => (
            <button key={c} type="button" aria-pressed={category === c} onClick={() => setCategory(c)}>
              {c}
            </button>
          ))}
        </div>
      )}
      <div id="luma-faq-results" className="luma-sub-faq-results">
        {entries.map((e, i) =>
          editing ? (
            <div key={i} className="luma-sub-faq-results__edit">
              <p>
                <span>Q.</span>
                {e.question}
              </p>
              {e.answer}
            </div>
          ) : (
            <details key={i} hidden={!visible(e)}>
              <summary>
                <span>Q.</span>
                {e.question}
              </summary>
              {e.answer}
            </details>
          ),
        )}
        {count === 0 && <p className="luma-sub-empty">{empty}</p>}
      </div>
    </>
  )
}
