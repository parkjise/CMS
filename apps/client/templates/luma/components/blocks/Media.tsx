import type { CodeSectionProps } from '../../../shared/contracts'
import { blockParts } from '../../../shared/blockParts'
import { MediaTabs, type MediaPanel } from './MediaTabs'

interface Card {
  title?: string
  date?: string
  url?: string
  image_url?: string
}

/**
 * 미디어룸 — 목업 sections/media.html (T-318a, CONTENT_BLOCK media)
 * 설정 키: eyebrow · title · description ·
 *          youtube [{ title, date, url, image_url }] · instagram [{ title, date(계정 이름), url, image_url }]
 * 카드는 바깥 링크(새 창) — 영상은 유튜브에서 본다. 카드가 없는 탭은 숨긴다.
 */
export function Media(props: CodeSectionProps) {
  const { section } = props
  const { list, text, item, itemImage, id } = blockParts(props, 'luma-media')
  const cardsOf = (field: 'youtube' | 'instagram', play: boolean) =>
    list<Card>(field).map((card, i) => (
      <a href={card.url || '#'} target="_blank" rel="noopener noreferrer" className="luma-media__link" key={i}>
        <div className="luma-media__thumb">
          {itemImage(field, i, '', '(min-width: 1181px) 25vw, (min-width: 641px) 50vw, 80vw', card.title ?? '', `${i + 1}번 카드 사진`)}
          {play && (
            <span className="luma-media__play" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor">
                <path d="M8 5v14l11-7z" />
              </svg>
            </span>
          )}
        </div>
        <div className="luma-media__info">
          {item(field, i, 'date', 'span', 'luma-media__date', `${i + 1}번 날짜`, { maxLength: 40 })}
          {item(field, i, 'title', 'h3', 'luma-media__card-title', `${i + 1}번 제목`)}
        </div>
      </a>
    ))
  const panels: MediaPanel[] = (
    [
      { key: 'youtube', label: 'Youtube', cards: cardsOf('youtube', true) },
      { key: 'instagram', label: 'Instagram', cards: cardsOf('instagram', false) },
    ] satisfies MediaPanel[]
  ).filter((p) => p.cards.length > 0)
  const head = (
    <>
      {text('eyebrow', 'p', 'luma-eyebrow', { maxLength: 40 })}
      {text('title', 'h2', 'luma-title', { maxLength: 60, id })}
      {text('description', 'p', 'luma-desc', { multiline: true, maxLength: 200 })}
    </>
  )
  return (
    <section data-section-root={section.id} className="luma-media" id="media" aria-labelledby={id}>
      <div className="luma-container">
        <MediaTabs head={head} panels={panels} baseId={id} />
      </div>
    </section>
  )
}
