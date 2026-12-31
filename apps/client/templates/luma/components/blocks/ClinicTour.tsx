import { Fragment } from 'react'
import type { CodeSectionProps } from '../../../shared/contracts'
import { blockParts } from '../../../shared/blockParts'
import { TourSlider } from './TourSlider'
import { sectionSlide } from '@/lib/cardSlide'
import { blockLook, lookClass } from '../../../shared/looks'
import { lumaLooks } from '../../looks'

const LOOKS = lumaLooks.blocks['CONTENT_BLOCK:clinic-tour']

interface Space {
  tag?: string
  name?: string
  text?: string
  image_url?: string
}

/**
 * 공간 둘러보기 — 목업 sections/clinic-tour.html (T-318a, CONTENT_BLOCK clinic-tour)
 * 설정 키: eyebrow · title · title_strong · description · spaces [{ tag, name, text, image_url }]
 */
export function ClinicTour(props: CodeSectionProps) {
  const { section } = props
  const { s, list, text, item, itemImage, id } = blockParts(props, 'luma-tour')
  const spaces = list<Space>('spaces')
  const look = blockLook(lumaLooks, section)
  const head = (
    <>
      {text('eyebrow', 'p', 'luma-eyebrow', { maxLength: 40 })}
      <h2 className="luma-title" id={id}>
        {text('title', 'span', undefined, { maxLength: 60 })}
        {s('title_strong') && (
          <>
            <br />
            <b>{text('title_strong', 'span', undefined, { maxLength: 40 })}</b>
          </>
        )}
      </h2>
      {text('description', 'p', 'luma-desc', { multiline: true, maxLength: 200 })}
    </>
  )
  const cards = spaces.map((space, i) => (
    <Fragment key={i}>
      <div className="luma-tour__thumb">
        {itemImage('spaces', i, '', '(min-width: 1025px) 30vw, 80vw', space.name ?? '', `${i + 1}번 공간 사진`)}
        {item('spaces', i, 'tag', 'span', 'luma-tour__tag', `${i + 1}번 꼬리표`, { maxLength: 20 })}
      </div>
      <div className="luma-tour__meta">
        {item('spaces', i, 'name', 'h3', 'luma-tour__name', `${i + 1}번 공간 이름`)}
        {item('spaces', i, 'text', 'p', 'luma-tour__text', `${i + 1}번 설명`, { maxLength: 200 })}
      </div>
    </Fragment>
  ))
  return (
    <section data-section-root={section.id} className={`luma-tour${lookClass('luma-tour', look, LOOKS)}`} id="tour" aria-labelledby={id}>
      {look === LOOKS.default ? (
        <TourSlider head={head} cards={cards} label={`${s('title_strong') || s('title')} 슬라이더`} slide={sectionSlide(section.style)} />
      ) : (
        // 같은 크기 격자 · 큰 사진 + 작은 사진 (T-387c) — 넘기지 않고 펼친다
        <div className="luma-container">
          <div className="luma-tour__top">
            <div className="luma-tour__head">{head}</div>
          </div>
          <div data-style-grid className="luma-tour__grid">
            {cards.map((card, i) => (
              <article className="luma-tour__card" key={i}>
                {card}
              </article>
            ))}
          </div>
        </div>
      )}
    </section>
  )
}
