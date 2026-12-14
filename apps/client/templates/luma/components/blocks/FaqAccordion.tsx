'use client'

import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { useLumaEditing } from '../EditSwitch'

export interface FaqEntry {
  category: string
  question: ReactNode
  answer: ReactNode
}

const useIsoLayoutEffect = typeof window === 'undefined' ? () => undefined : useLayoutEffect

/** 한 문답 — 높이를 재서 펼친다 (목업은 GSAP, 여기는 CSS 높이 전환) */
function Item({
  entry,
  open,
  hidden,
  onToggle,
  id,
  editing,
}: {
  entry: FaqEntry
  open: boolean
  hidden: boolean
  onToggle: () => void
  id: string
  /** 편집 모드 — 질문을 버튼 밖에서 고치도록 버튼 대신 상자로 */
  editing: boolean
}) {
  const panelRef = useRef<HTMLDivElement>(null)
  const [height, setHeight] = useState<string>(open ? 'auto' : '0px')
  useIsoLayoutEffect(() => {
    const panel = panelRef.current
    if (!panel) return
    setHeight(open ? `${panel.scrollHeight}px` : '0px')
  }, [open])
  const question = (
    <>
      <span className="luma-faq-item__badge">Q</span>
      <span className="luma-faq-item__text">{entry.question}</span>
      <span className="luma-faq-item__icon" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M6 9l6 6 6-6" />
        </svg>
      </span>
    </>
  )
  return (
    <article className={`luma-faq-item${hidden ? ' is-hidden' : ''}`} hidden={hidden}>
      {editing ? (
        <div className="luma-faq-item__q">{question}</div>
      ) : (
        <button type="button" className="luma-faq-item__q" aria-expanded={open} aria-controls={id} onClick={onToggle}>
          {question}
        </button>
      )}
      <div
        className="luma-faq-item__a"
        id={id}
        ref={panelRef}
        style={{ height }}
        onTransitionEnd={() => open && setHeight('auto')}
      >
        <div className="luma-faq-item__answer">{entry.answer}</div>
      </div>
    </article>
  )
}

interface Props {
  head: ReactNode
  allLabel: string
  /** 탭 순서 — 비어 있으면 문답에 처음 나온 순서 */
  order?: string[]
  entries: FaqEntry[]
  baseId: string
  /** 실제 섹션 — 편집 모드면 모두 펼쳐서 바로 고친다 */
  editable?: boolean
}

/** 분류 탭 + 하나씩 펼치는 문답 — 목업 main.js initFaq (T-318a) */
export function FaqAccordion({ head, allLabel, order = [], entries, baseId, editable = false }: Props) {
  const expandAll = useLumaEditing(editable)
  const used = new Set(entries.map((e) => e.category).filter(Boolean))
  const categories = [...new Set([...order.filter((c) => used.has(c)), ...used])]
  const [category, setCategory] = useState('')
  const [open, setOpen] = useState<number | null>(null)
  return (
    <>
      <div className="luma-faq-sect__head">
        {head}
        {categories.length > 1 && (
          <div className="luma-faq-sect__tabs" role="group" aria-label="FAQ 분류">
            {['', ...categories].map((c) => (
              <button
                type="button"
                key={c || 'all'}
                className={`luma-faq-sect__tab${c === category ? ' is-active' : ''}`}
                aria-pressed={c === category}
                onClick={() => {
                  setCategory(c)
                  setOpen(null)
                }}
              >
                {c || allLabel}
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="luma-faq-sect__list">
        {entries.map((entry, i) => (
          <Item
            key={i}
            id={`${baseId}-a-${i}`}
            entry={entry}
            open={expandAll || open === i}
            hidden={!expandAll && Boolean(category) && entry.category !== category}
            onToggle={() => setOpen((v) => (v === i ? null : i))}
            editing={expandAll}
          />
        ))}
      </div>
    </>
  )
}
