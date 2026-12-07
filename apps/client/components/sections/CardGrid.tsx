/* eslint-disable @next/next/no-img-element -- 고객이 올린 사진 */
import { EditableText } from '@/components/edit/EditableText'
import { cardDisplayOf, connectedEmptyText, isConnected } from '@/lib/dataSource'
import { isSafeHref } from '@/lib/richText'
import { getJson, getString, getValueType } from '@/lib/sectionSettings'
import type { CardDisplay } from '@/lib/dataSource'
import type { SectionProps } from './types'

interface Card {
  title?: string
  description?: string
  image_url?: string
  /** 사진 설명 = 대체 텍스트 (T-276) */
  image_alt?: string
  link_url?: string
}

/**
 * 카드 그리드 위젯 (T-273, PM-04) — 반복 카드(제목 · 설명 · 사진 · 링크).
 * 열 수 · 간격 · 카드 테두리 · 그림자 · 모서리는 디자인 탭(`data-style-grid` · `data-style-card`).
 * 카드 칸에는 `cards.0.title` 처럼 표시를 달아 디자인 편집기 캔버스에서 바로 고친다.
 * 데이터 연결의 출력 방식(T-296, PM-05): 카드형(기본) · 목록형(작은 사진 옆 글, 한 줄씩) ·
 * 갤러리형(사진을 크게, 제목은 사진 위).
 */

const GRID: Record<CardDisplay, string> = {
  CARD: 'grid gap-6 sm:grid-cols-2 lg:grid-cols-3',
  LIST: 'grid gap-4',
  GALLERY: 'grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4',
}
export function CardGrid({ section }: SectionProps) {
  const title = getString(section.settings, 'section_title')
  const cards = getJson<Card[]>(section.settings, 'cards', []).filter(
    (c) => c && typeof c === 'object'
  )
  // 데이터 연결한 카드는 캔버스에서 고치지 않는다 — 원본(콘텐츠 · 게시판)에서 (T-282)
  const connected = isConnected(section)
  const emptyText = connectedEmptyText(section)
  const display = cardDisplayOf(section)
  const mark = (i: number, key: string) =>
    connected ? {} : { 'data-field': `cards.${i}.${key}`, 'data-section-id': section.id }

  return (
    <section
      data-section-id={section.id}
      data-section-type="CARD_GRID"
      className="bg-[var(--color-surface)] px-6 py-16 md:py-24"
    >
      <div className="mx-auto max-w-6xl">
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
        {cards.length === 0 && emptyText && (
          <p className="mt-10 text-center text-[color:var(--color-text-muted)]">{emptyText}</p>
        )}
        {cards.length > 0 && (
          <ul data-style-grid data-display={display} className={`mt-10 ${GRID[display]}`}>
            {cards.map((card, i) => {
              const href = card.link_url && isSafeHref(card.link_url) ? card.link_url : null
              const image = card.image_url ? (
                <img
                  src={card.image_url}
                  alt={card.image_alt ?? ''}
                  loading="lazy"
                  {...mark(i, 'image_url')}
                  className={
                    display === 'LIST'
                      ? 'aspect-[4/3] w-28 shrink-0 object-cover sm:w-40'
                      : display === 'GALLERY'
                        ? 'aspect-square w-full object-cover transition duration-300 group-hover:scale-105'
                        : 'aspect-[4/3] w-full object-cover'
                  }
                />
              ) : null
              const titleEl = card.title && (
                <h3
                  {...mark(i, 'title')}
                  className={
                    display === 'GALLERY'
                      ? 'text-sm font-semibold text-white md:text-base'
                      : 'text-lg font-semibold text-[color:var(--color-text-primary)]'
                  }
                >
                  {card.title}
                </h3>
              )
              const descriptionEl = card.description && (
                <p
                  {...mark(i, 'description')}
                  className={`mt-2 whitespace-pre-line text-sm leading-relaxed text-[color:var(--color-text-muted)] ${
                    display === 'LIST' ? 'line-clamp-3' : ''
                  }`}
                >
                  {card.description}
                </p>
              )
              const inner =
                display === 'GALLERY' ? (
                  // 갤러리형 — 사진이 없으면 색 칸, 제목은 사진 아래쪽 어두운 띠 위
                  <div className="relative">
                    {image ?? <div className="aspect-square w-full bg-[var(--color-surface)]" />}
                    {titleEl && (
                      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent px-3 pb-3 pt-8">
                        {titleEl}
                      </div>
                    )}
                  </div>
                ) : display === 'LIST' ? (
                  <div className="flex items-start gap-4 p-4">
                    {image}
                    <div className="min-w-0">
                      {titleEl}
                      {descriptionEl}
                    </div>
                  </div>
                ) : (
                  <>
                    {image}
                    <div className="p-5">
                      {titleEl}
                      {descriptionEl}
                    </div>
                  </>
                )
              const box = `group block h-full overflow-hidden rounded-[var(--border-radius-card)] bg-[var(--color-background)] ${
                display === 'GALLERY' ? '' : 'border border-[color:var(--color-border)]'
              }`
              return (
                <li key={i}>
                  {href ? (
                    <a
                      href={href}
                      className={`${box} transition hover:shadow-[var(--shadow-card)]`}
                    >
                      {inner}
                    </a>
                  ) : (
                    <div className={box}>{inner}</div>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </section>
  )
}
