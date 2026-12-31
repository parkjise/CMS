import type { CodeSectionProps } from '../contracts'
import { blockParts } from '../blockParts'
import { Heading, SAFE_LINK } from './CommonParts'

/**
 * 공통 반복 블록 (T-357, 전환 기획서 4.3) — 카드 · 목록 · 갤러리 · 타임라인 · 문답.
 *
 * 항목은 저장된 순서 그대로 전부 그린다 — 템플릿 블록처럼 개수 상한으로 자르지 않는다.
 * 항목 id 가 있으면 화면 key 로도 쓴다. 칸 이름은 콘텐츠 연결 위젯과 같다
 * (백엔드 data_binding.COMMON_WIDGETS) — 연결한 목록도 같은 모양으로 그린다.
 */

export interface Item {
  id?: string
  [key: string]: unknown
}

export const str = (item: Item, key: string): string => {
  const value = item[key]
  return typeof value === 'string' ? value : typeof value === 'number' ? String(value) : ''
}

export const isTrue = (item: Item, key: string): boolean => item[key] === true || item[key] === 'true'

export const keyOf = (item: Item, index: number): string => (item.id ? `id-${item.id}` : `i-${index}`)

/** 항목 링크 — 안전한 주소만, 새 창이면 안내 · noopener */
const ItemLink = ({ item, fallback }: { item: Item; fallback: string }) => {
  const url = str(item, 'link_url')
  if (!SAFE_LINK.test(url)) return null
  const newWindow = isTrue(item, 'new_window')
  return (
    <a
      className="cb-item-link"
      href={url}
      {...(newWindow ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
    >
      {str(item, 'link_label') || fallback}
      {newWindow && <span className="cb-sr-only"> (새 창)</span>}
    </a>
  )
}

export const CommonCards = (props: CodeSectionProps) => {
  const { list, item, itemImage } = blockParts(props, 'common-cards')
  const cards = list<Item>('items')
  return (
    <>
      <Heading {...props} />
      <ul data-style-grid className="cb-grid" role="list">
        {cards.map((card, i) => (
          <li className="cb-card" key={keyOf(card, i)}>
            {(str(card, 'image_url') || props.editable) && (
              <div className="cb-card__media">
                {itemImage('items', i, 'cb-card__image', '(max-width: 768px) 100vw, 33vw', str(card, 'image_alt'), `${i + 1}번 카드 사진`)}
              </div>
            )}
            <div className="cb-card__text">
              {item('items', i, 'tag', 'span', 'cb-card__tag', `${i + 1}번 카드 꼬리표`, { maxLength: 30 })}
              {item('items', i, 'title', 'h3', 'cb-card__title', `${i + 1}번 카드 제목`, { maxLength: 80 })}
              {item('items', i, 'description', 'p', 'cb-card__desc', `${i + 1}번 카드 설명`, {
                maxLength: 400,
                multiline: true,
              })}
              <ItemLink item={card} fallback="자세히 보기" />
            </div>
          </li>
        ))}
      </ul>
    </>
  )
}

export const CommonList = (props: CodeSectionProps) => {
  const { list, item, s } = blockParts(props, 'common-list')
  const rows = list<Item>('items')
  const Tag = s('numbered') === 'true' ? 'ol' : 'ul'
  return (
    <>
      <Heading {...props} />
      <Tag className={`cb-list${Tag === 'ol' ? ' cb-list--numbered' : ''}`}>
        {rows.map((row, i) => (
          <li className="cb-list__item" key={keyOf(row, i)}>
            {item('items', i, 'title', 'strong', 'cb-list__title', `${i + 1}번 항목 제목`, { maxLength: 80 })}
            {item('items', i, 'description', 'p', 'cb-list__desc', `${i + 1}번 항목 설명`, {
              maxLength: 400,
              multiline: true,
            })}
            <ItemLink item={row} fallback="바로 가기" />
          </li>
        ))}
      </Tag>
    </>
  )
}

export const CommonGallery = (props: CodeSectionProps) => {
  const { list, item, itemImage } = blockParts(props, 'common-gallery')
  const photos = list<Item>('photos')
  return (
    <>
      <Heading {...props} />
      <ul data-style-grid className="cb-grid cb-gallery" role="list">
        {photos.map((photo, i) => (
          <li key={keyOf(photo, i)}>
            <figure className="cb-gallery__item">
              {itemImage('photos', i, 'cb-gallery__image', '(max-width: 768px) 100vw, 33vw', str(photo, 'alt'), `${i + 1}번 사진`)}
              {(str(photo, 'caption') || props.editable) && (
                <figcaption className="cb-gallery__caption">
                  {item('photos', i, 'caption', 'span', undefined, `${i + 1}번 사진 설명`, { maxLength: 120 })}
                </figcaption>
              )}
            </figure>
          </li>
        ))}
      </ul>
    </>
  )
}

export const CommonTimeline = (props: CodeSectionProps) => {
  const { list, item } = blockParts(props, 'common-timeline')
  const events = list<Item>('events')
  return (
    <>
      <Heading {...props} />
      <ol className="cb-timeline">
        {events.map((event, i) => (
          <li className={`cb-timeline__item${isTrue(event, 'highlight') ? ' is-highlight' : ''}`} key={keyOf(event, i)}>
            <p className="cb-timeline__date">
              {item('events', i, 'year', 'span', 'cb-timeline__year', `${i + 1}번 연도`, { maxLength: 12 })}
              {str(event, 'month') &&
                item('events', i, 'month', 'span', 'cb-timeline__month', `${i + 1}번 월`, { maxLength: 12 })}
            </p>
            {item('events', i, 'event', 'p', 'cb-timeline__event', `${i + 1}번 내용`, { maxLength: 300, multiline: true })}
          </li>
        ))}
      </ol>
    </>
  )
}

export const CommonFaq = (props: CodeSectionProps) => {
  const { list, item } = blockParts(props, 'common-faq')
  const faqs = list<Item>('faqs')
  return (
    <>
      <Heading {...props} />
      <div className="cb-faq">
        {faqs.map((faq, i) =>
          props.editable ? (
            // 편집 모드 — 질문 · 답을 모두 펼쳐 고친다
            <div className="cb-faq__item is-open" key={keyOf(faq, i)}>
              {item('faqs', i, 'question', 'p', 'cb-faq__question', `${i + 1}번 질문`, { maxLength: 120 })}
              {item('faqs', i, 'answer', 'p', 'cb-faq__answer', `${i + 1}번 답`, { maxLength: 800, multiline: true })}
            </div>
          ) : (
            <details className="cb-faq__item" key={keyOf(faq, i)}>
              <summary className="cb-faq__question">{str(faq, 'question')}</summary>
              <p className="cb-faq__answer cb-pre-line">{str(faq, 'answer')}</p>
            </details>
          ),
        )}
      </div>
    </>
  )
}
