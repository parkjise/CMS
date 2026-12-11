'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'

interface Props {
  /** 탭 이름 = 카드 꼬리표 (data-category) */
  categories: string[]
  children: ReactNode
}

/**
 * 카드 거르기 탭 — 목업 corp-products 의 '전체보기 · 분야' 탭 (T-314c).
 * 카드는 서버에서 모두 그리고, 고른 꼬리표가 아닌 카드만 숨긴다 (검색엔진 · 자바스크립트 없는 화면은 모두 보임)
 */
export function CorpFilter({ categories, children }: Props) {
  const [active, setActive] = useState<string | null>(null)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    ref.current?.querySelectorAll<HTMLElement>('[data-category]').forEach((card) => {
      card.hidden = active !== null && card.dataset.category !== active
    })
  }, [active])

  const tab = (value: string | null, label: string) => (
    <button
      key={label}
      type="button"
      className={`corp-tabs__btn${active === value ? ' is-active' : ''}`}
      aria-pressed={active === value}
      onClick={() => setActive(value)}
    >
      {label}
    </button>
  )

  return (
    <div ref={ref}>
      <div className="corp-tabs" role="group" aria-label="분야로 거르기">
        {tab(null, '전체보기')}
        {categories.map((category) => tab(category, category))}
      </div>
      {children}
    </div>
  )
}
