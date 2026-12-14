import type { CodeSectionProps } from '../../../shared/contracts'
import { blockParts } from '../../../shared/blockParts'

interface Card {
  name?: string
  en?: string
  desc?: string
  image_url?: string
  url?: string
}

/**
 * 주요 진료과목 — 목업 sections/treatments.html (T-318a, CONTENT_BLOCK treatments)
 * 설정 키: eyebrow · title · description · treatments [{ name, en, desc, image_url, url }]
 */
export function Treatments(props: CodeSectionProps) {
  const { section } = props
  const { list, text, item, itemImage, id } = blockParts(props, 'luma-treat')
  const cards = list<Card>('treatments')
  return (
    <section data-section-root={section.id} className="luma-treat" id="treatments" aria-labelledby={id}>
      <div className="luma-container">
        <div className="luma-section-head">
          <div>
            {text('eyebrow', 'p', 'luma-eyebrow luma-eyebrow--light', { maxLength: 40 })}
            {text('title', 'h2', 'luma-title luma-title--light', { multiline: true, maxLength: 60, id })}
          </div>
          {text('description', 'p', 'luma-section-head__desc', { multiline: true, maxLength: 200 })}
        </div>

        <ul className="luma-treat__grid">
          {cards.map((card, i) => (
            <li className="luma-treat__item" key={i}>
              <a href={card.url || '#'} className="luma-treat__card">
                {itemImage('treatments', i, 'luma-treat__img', '(min-width: 1025px) 25vw, 50vw', card.name ?? '', `${i + 1}번 진료과목 사진`)}
                <span className="luma-treat__no">{String(i + 1).padStart(2, '0')}</span>
                <div className="luma-treat__info">
                  {item('treatments', i, 'name', 'strong', 'luma-treat__name', `${i + 1}번 진료과목 이름`)}
                  {item('treatments', i, 'en', 'span', 'luma-treat__en', `${i + 1}번 영문 이름`)}
                  {item('treatments', i, 'desc', 'p', 'luma-treat__desc', `${i + 1}번 설명`)}
                </div>
                <i className="luma-treat__go" aria-hidden="true">
                  ↗
                </i>
              </a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
