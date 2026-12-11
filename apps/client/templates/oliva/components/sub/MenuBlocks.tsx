import type { ReactNode } from 'react'
import type { CodeSectionProps } from '../../../shared/contracts'
import { anchorOf, blockParts, markedName } from './parts'

/**
 * 메뉴 페이지 블록 — 목업 components/sub/menu-content.html (T-304, CONTENT_BLOCK)
 * 메뉴 이름 끝의 '†' 는 목업처럼 제안 메뉴 표시로 작게 그린다.
 */

interface Dish {
  image_url?: string
  name_it?: string
  name: string
  price?: string
  description?: string
}

/**
 * 01 대표 요리 (layout: menu-signature) — 가운데 카드를 크게 (3개일 때)
 * 설정 키: eyebrow · title · description · dishes [{ image_url, name_it, name, price, description }]
 */
export function MenuSignature(props: CodeSectionProps) {
  const { list, text, item, itemImage, id } = blockParts(props, 'oliva-menu-signature')
  const dishes = list<Dish>('dishes')
  return (
    <section data-section-root={props.section.id} className="oliva-menu-signature" aria-labelledby={id}>
      <div className="oliva-menu-signature__inner">
        <div className="oliva-menu-signature__intro">
          <div className="oliva-menu-signature__heading">
            {text('eyebrow', 'p', 'oliva-eyebrow', { maxLength: 60 })}
            {text('title', 'h2', 'oliva-menu-signature__title', { id, maxLength: 60 })}
          </div>
          {text('description', 'p', 'oliva-menu-signature__desc', { multiline: true, maxLength: 300 })}
        </div>
        <div className="oliva-menu-signature__grid">
          {dishes.map((dish, i) => (
            <article
              className={`oliva-dish-card${dishes.length === 3 && i === 1 ? ' oliva-dish-card--prominent' : ''}`}
              key={`${dish.name}-${i}`}
            >
              <div className="oliva-dish-card__visual">
                {itemImage('dishes', i, 'oliva-dish-card__img', '(min-width: 821px) 33vw, 100vw', dish.name, `${i + 1}번 요리 사진`)}
              </div>
              {item('dishes', i, 'name_it', 'p', 'oliva-dish-card__it-name', `${i + 1}번 요리 원어 이름`, { lang: 'it', maxLength: 40 })}
              <div className="oliva-dish-card__header">
                {item('dishes', i, 'name', 'h3', 'oliva-dish-card__name', `${i + 1}번 요리 이름`, { maxLength: 30 })}
                {item('dishes', i, 'price', 'span', 'oliva-dish-card__price', `${i + 1}번 요리 가격`, { maxLength: 12 })}
              </div>
              {item('dishes', i, 'description', 'p', 'oliva-dish-card__desc', `${i + 1}번 요리 설명`, { maxLength: 60 })}
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}

interface CarteItem {
  group_it?: string
  group?: string
  group_desc?: string
  name: string
  price?: string
  description?: string
}

/** 메뉴 한 줄 — 이름 · 가격 · 설명 (편집 모드면 그 자리에서 고친다) */
const menuItem = (
  parts: ReturnType<typeof blockParts>,
  editable: boolean,
  field: string,
  entry: { name: string },
  index: number,
): ReactNode => (
  <li className="oliva-menu-item" key={`${entry.name}-${index}`}>
    <div className="oliva-menu-item__top">
      {editable ? (
        parts.item(field, index, 'name', 'span', 'oliva-menu-item__name', `${index + 1}번 메뉴 이름`, {
          maxLength: 40,
          markClass: 'oliva-mark',
        })
      ) : (
        <span className="oliva-menu-item__name">{markedName(entry.name)}</span>
      )}
      {parts.item(field, index, 'price', 'span', 'oliva-menu-item__price', `${index + 1}번 메뉴 가격`, { maxLength: 20 })}
    </div>
    {parts.item(field, index, 'description', 'p', 'oliva-menu-item__desc', `${index + 1}번 메뉴 설명`, { maxLength: 80 })}
  </li>
)

/** 이어진 같은 묶음(group_it + group)끼리 모은다 — 관리자에서는 한 줄 목록으로 고친다 (메인 menu-showcase 와 같은 방식) */
const groupItems = (items: CarteItem[]) => {
  const groups: { key: string; it: string; kr: string; desc: string; items: { entry: CarteItem; index: number }[] }[] = []
  items.forEach((entry, index) => {
    const key = `${entry.group_it ?? ''}|${entry.group ?? ''}`
    const last = groups[groups.length - 1]
    if (last && last.key === key) last.items.push({ entry, index })
    else
      groups.push({
        key,
        it: entry.group_it ?? '',
        kr: entry.group ?? '',
        desc: entry.group_desc ?? '',
        items: [{ entry, index }],
      })
  })
  return groups
}

/**
 * 02 한 접시씩 (layout: menu-carte) — 묶음 두 개씩 한 줄, 묶음 id 는 원어 이름(카테고리 바로가기)
 * 설정 키: eyebrow · title · currency · carte_items [{ group_it, group, group_desc, name, price, description }] · notes(빈 줄로 문단)
 */
export function MenuCarte(props: CodeSectionProps) {
  const parts = blockParts(props, 'oliva-alacarte')
  const { list, text, paras, id } = parts
  const groups = groupItems(list<CarteItem>('carte_items'))
  const rows: (typeof groups)[] = []
  for (let i = 0; i < groups.length; i += 2) rows.push(groups.slice(i, i + 2))
  return (
    <section data-section-root={props.section.id} className="oliva-alacarte" aria-labelledby={id}>
      <div className="oliva-alacarte__inner">
        <div className="oliva-alacarte__intro">
          <div className="oliva-alacarte__heading">
            {text('eyebrow', 'p', 'oliva-eyebrow', { maxLength: 60 })}
            {text('title', 'h2', 'oliva-alacarte__title', { id, maxLength: 60 })}
          </div>
          {text('currency', 'p', 'oliva-alacarte__currency', { maxLength: 40 })}
        </div>
        {rows.map((row, r) => (
          // 묶음이 하나뿐인 줄은 넓게 — 오른쪽이 비지 않게 메뉴를 두 칸으로 (T-311)
          <div className={`oliva-alacarte__row${row.length === 1 ? ' oliva-alacarte__row--single' : ''}`} key={r}>
            {row.map((group) => (
              <div className="oliva-menu-group" id={anchorOf(group.it || group.kr) || undefined} key={group.key}>
                <div className="oliva-menu-group__header">
                  <div className="oliva-menu-group__title-row">
                    {group.it && (
                      <span className="oliva-menu-group__it-title" lang="it">
                        {group.it}
                      </span>
                    )}
                    {group.kr && <h3 className="oliva-menu-group__kr-title">{group.kr}</h3>}
                  </div>
                  {group.desc && <p className="oliva-menu-group__desc">{group.desc}</p>}
                </div>
                <ul className="oliva-menu-item-list">
                  {group.items.map(({ entry, index }) => menuItem(parts, props.editable, 'carte_items', entry, index))}
                </ul>
              </div>
            ))}
          </div>
        ))}
        <div className="oliva-alacarte__notes">
          <div className="oliva-sub-divider" />
          {paras('notes', 'oliva-alacarte__note-item', 'blank', 400)}
        </div>
      </div>
    </section>
  )
}

interface Drink {
  name: string
  price?: string
  description?: string
}

/**
 * 03 와인 & 음료 (layout: drink-list)
 * 설정 키: anchor · image_url · caption_it · caption · eyebrow · title · drinks [{ name, price, description }] · disclaimer
 */
export function DrinkList(props: CodeSectionProps) {
  const parts = blockParts(props, 'oliva-menu-wine')
  const { s, list, text, image, id } = parts
  const drinks = list<Drink>('drinks')
  return (
    <section data-section-root={props.section.id} className="oliva-menu-wine" id={s('anchor') || undefined} aria-labelledby={id}>
      <div className="oliva-menu-wine__inner">
        <div className="oliva-menu-wine__visual">
          <div className="oliva-menu-wine__img-wrap">
            {image('image_url', 'oliva-menu-wine__img', '(min-width: 821px) 40vw, 100vw', s('image_alt') || s('caption_it'))}
          </div>
          {text('caption_it', 'p', 'oliva-menu-wine__it-caption', { lang: 'it', maxLength: 60 })}
          {text('caption', 'p', 'oliva-menu-wine__caption-desc', { multiline: true, maxLength: 200 })}
        </div>
        <div className="oliva-menu-wine__content">
          {text('eyebrow', 'p', 'oliva-eyebrow', { maxLength: 60 })}
          {text('title', 'h2', 'oliva-menu-wine__title', { id, maxLength: 60 })}
          <ul className="oliva-menu-item-list">
            {drinks.map((d, i) => menuItem(parts, props.editable, 'drinks', d, i))}
          </ul>
          {text('disclaimer', 'p', 'oliva-menu-wine__disclaimer', { maxLength: 120 })}
        </div>
      </div>
    </section>
  )
}

/**
 * 04 계절 코스 (layout: course-feature) — 어두운 배경
 * 설정 키: anchor · eyebrow · title · description · price · price_note · flow · flow_note · image_url · caption
 */
export function CourseFeature(props: CodeSectionProps) {
  const { s, text, image, id } = blockParts(props, 'oliva-menu-course')
  return (
    <section data-section-root={props.section.id} className="oliva-menu-course" id={s('anchor') || undefined} aria-labelledby={id}>
      <div className="oliva-menu-course__inner">
        <div className="oliva-menu-course__content">
          {text('eyebrow', 'p', 'oliva-eyebrow oliva-eyebrow--light', { maxLength: 60 })}
          {text('title', 'h2', 'oliva-menu-course__title', { id, maxLength: 60 })}
          {text('description', 'p', 'oliva-menu-course__desc', { multiline: true, maxLength: 300 })}
          {(s('price') || s('price_note')) && (
            <div className="oliva-menu-course__price-box">
              {text('price', 'span', 'oliva-menu-course__cost', { maxLength: 40 })}
              {text('price_note', 'span', 'oliva-menu-course__cost-note', { maxLength: 40 })}
            </div>
          )}
          {(s('flow') || s('flow_note')) && (
            <div className="oliva-menu-course__composition">
              {text('flow', 'p', 'oliva-menu-course__flow', { maxLength: 120 })}
              {text('flow_note', 'p', 'oliva-menu-course__flow-note', { maxLength: 120 })}
            </div>
          )}
        </div>
        <div className="oliva-menu-course__visual">
          <div className="oliva-menu-course__img-wrap">
            {image('image_url', 'oliva-menu-course__img', '(min-width: 821px) 50vw, 100vw', s('image_alt') || s('title'))}
          </div>
          {text('caption', 'p', 'oliva-menu-course__caption', { lang: 'it', maxLength: 60 })}
        </div>
      </div>
    </section>
  )
}

interface Guide {
  title: string
  description?: string
}

/**
 * 05 식사 안내 (layout: dining-guide)
 * 설정 키: eyebrow · guides [{ title, description }]
 */
export function DiningGuide(props: CodeSectionProps) {
  const { list, text, item, s, id } = blockParts(props, 'oliva-dining-guide')
  const guides = list<Guide>('guides')
  return (
    <section data-section-root={props.section.id} className="oliva-dining-guide" aria-label={s('eyebrow') || '식사 안내'}>
      <div className="oliva-dining-guide__inner">
        {text('eyebrow', 'p', 'oliva-eyebrow', { maxLength: 60, id })}
        <div className="oliva-dining-guide__grid">
          {guides.map((g, i) => (
            <div className="oliva-dining-guide__item" key={`${g.title}-${i}`}>
              {item('guides', i, 'title', 'h3', 'oliva-dining-guide__item-title', `${i + 1}번 안내 제목`, { maxLength: 40 })}
              {item('guides', i, 'description', 'p', 'oliva-dining-guide__item-desc', `${i + 1}번 안내 설명`, { maxLength: 200 })}
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
