'use client'

import { useEffect, useId, useRef, useState, type ReactNode } from 'react'

interface Props {
  total: number
  children: ReactNode
}

/**
 * 자료실 거르기 — 목업 corp-downloads 의 총 건수 · 자료명 검색 (T-314d).
 * 목록은 서버에서 모두 그리고, 입력한 글자가 자료명(data-search)에 없으면 숨긴다
 */
export function CorpSearch({ total, children }: Props) {
  const [query, setQuery] = useState('')
  const [shown, setShown] = useState(total)
  const ref = useRef<HTMLDivElement>(null)
  const inputId = useId()

  useEffect(() => {
    const words = query.trim().toLowerCase()
    let count = 0
    ref.current?.querySelectorAll<HTMLElement>('[data-search]').forEach((row) => {
      const match = !words || (row.dataset.search ?? '').toLowerCase().includes(words)
      row.hidden = !match
      if (match) count += 1
    })
    setShown(count)
  }, [query])

  return (
    <div ref={ref}>
      <div className="corp-downloads__layout">
        <p className="corp-downloads__group" aria-live="polite">
          총 <strong className="corp-downloads__group--2">{shown}</strong>건의 자료가 {query.trim() ? '검색되었습니다' : '등록되어 있습니다'}.
        </p>
        <div className="board-toolbar__search corp-downloads__search corp-search" role="search">
          <label className="sr-only" htmlFor={inputId}>
            자료명 검색
          </label>
          <input
            id={inputId}
            className="board-toolbar__search-input"
            type="search"
            placeholder="자료명을 입력해 주세요."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <i className="ri-search-line board-toolbar__search-button" aria-hidden="true" />
        </div>
      </div>
      {children}
    </div>
  )
}
