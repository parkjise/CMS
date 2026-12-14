'use client'

import { useState, type FormEvent, type ReactNode } from 'react'
import { useLumaEditing } from '../EditSwitch'

export interface BoardEntry {
  category: string
  /** 검색 대상 글 (제목 · 분류 · 태그) */
  search: string
  node: ReactNode
}

interface BoardFilterProps {
  /** 실제 섹션 — 편집 모드면 모든 카드 */
  editable: boolean
  /** 목록 클래스 앞부분 — luma-reviews | luma-media-room */
  block: string
  entries: BoardEntry[]
  /** 분류 버튼 (전체 제외) — 비면 버튼 줄이 없다 */
  categories: string[]
  filterLabel: string
  searchLabel: string
  pageSize: number
  /** 분류 버튼과 도구 줄 사이 (치료사례 · 후기 안내 글) */
  notice?: ReactNode
  /** 목록 아래 (미디어룸 안내 글) */
  note?: ReactNode
}

const ALL = '전체'

/**
 * 카드 목록의 분류 · 검색 · 쪽 나누기 — 목업 assets/js/community.js (T-318d)
 * 편집 모드면 모든 카드를 한 번에 보여 준다 (숨은 카드도 고칠 수 있게).
 */
export function BoardFilter({
  editable,
  block,
  entries,
  categories,
  filterLabel,
  searchLabel,
  pageSize,
  notice,
  note,
}: BoardFilterProps) {
  const editing = useLumaEditing(editable)
  const [category, setCategory] = useState(ALL)
  const [term, setTerm] = useState('')
  const [page, setPage] = useState(1)
  const needle = term.trim().toLocaleLowerCase()
  const matched = editing
    ? entries
    : entries.filter(
        (e) => (category === ALL || e.category === category) && e.search.toLocaleLowerCase().includes(needle),
      )
  const size = editing ? Math.max(matched.length, 1) : Math.max(pageSize, 1)
  const pages = Math.ceil(matched.length / size)
  const current = Math.max(1, Math.min(page, pages || 1))
  const shown = matched.slice((current - 1) * size, current * size)

  const go = (target: number) => {
    setPage(target)
  }
  const onSearch = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setPage(1)
  }
  const pageButton = (label: string, target: number, name: string, isCurrent = false) => (
    <button
      key={name}
      type="button"
      className="luma-pagination__page"
      aria-label={name}
      aria-current={isCurrent ? 'page' : undefined}
      disabled={target < 1 || target > pages}
      onClick={() => go(target)}
    >
      {label}
    </button>
  )

  return (
    <>
      {categories.length > 0 && (
        <div className={`${block}__filters`} role="group" aria-label={filterLabel}>
          {[ALL, ...categories].map((c) => (
            <button
              key={c}
              type="button"
              aria-pressed={category === c}
              onClick={() => {
                setCategory(c)
                setPage(1)
              }}
            >
              {c}
            </button>
          ))}
        </div>
      )}
      {notice}
      <div className="luma-board-toolbar">
        <p>
          총 <strong>{matched.length}</strong>건
        </p>
        <form className="luma-board-toolbar__search" role="search" onSubmit={onSearch}>
          <label className="sr-only" htmlFor={`${block}-search`}>
            {searchLabel}
          </label>
          <input
            id={`${block}-search`}
            type="search"
            name="q"
            placeholder="검색어를 입력해 주세요."
            value={term}
            onChange={(e) => {
              setTerm(e.target.value)
              setPage(1)
            }}
          />
          <button type="submit" aria-label="검색">
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
              <circle cx="10.5" cy="10.5" r="6.5" />
              <path d="m16 16 5 5" />
            </svg>
          </button>
        </form>
      </div>
      <ul className={`${block}__grid`}>
        {shown.map((e, i) => (
          <li key={`${current}-${i}-${e.search}`} className={`${block}__item`}>
            {e.node}
          </li>
        ))}
      </ul>
      {matched.length === 0 && (
        <p className="luma-board-list__empty">검색 결과가 없습니다. 다른 검색어나 분류를 선택해 주세요.</p>
      )}
      {pages > 1 && (
        <nav className="luma-pagination" aria-label="페이지 이동">
          {pageButton('«', 1, '첫 페이지')}
          {pageButton('‹', current - 1, '이전 페이지')}
          {Array.from({ length: pages }, (_, i) => pageButton(String(i + 1), i + 1, `${i + 1}페이지`, i + 1 === current))}
          {pageButton('›', current + 1, '다음 페이지')}
          {pageButton('»', pages, '마지막 페이지')}
        </nav>
      )}
      {note}
    </>
  )
}
