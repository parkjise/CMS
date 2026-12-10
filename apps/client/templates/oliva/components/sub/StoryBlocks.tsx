import type { CodeSectionProps } from '../../../shared/contracts'
import { IMG, blockParts } from './parts'

/**
 * 이야기 페이지 블록 — 목업 components/sub/story-content.html (T-304, CONTENT_BLOCK)
 */

/**
 * 01 우리의 집 (layout: story-intro)
 * 설정 키: eyebrow · title · signature · highlight · body(빈 줄로 문단) · tagline
 */
export function StoryIntro(props: CodeSectionProps) {
  const { text, paras, id } = blockParts(props, 'oliva-story-phil')
  return (
    <section data-section-root={props.section.id} className="oliva-story-phil" aria-labelledby={id}>
      <div className="oliva-story-phil__inner">
        <div className="oliva-story-phil__lead">
          {text('eyebrow', 'p', 'oliva-eyebrow', { maxLength: 60 })}
          {text('title', 'h2', 'oliva-story-phil__title', { multiline: true, id, maxLength: 80 })}
          <div className="oliva-story-phil__motif">
            {/* eslint-disable-next-line @next/next/no-img-element -- 장식 아이콘(SVG) */}
            <img src={`${IMG}/icon-leaf-large.svg`} alt="" className="oliva-story-phil__leaf" aria-hidden="true" />
            {text('signature', 'span', 'oliva-story-phil__sig', { lang: 'it', maxLength: 60 })}
          </div>
        </div>
        <div className="oliva-story-phil__narrative">
          {text('highlight', 'p', 'oliva-story-phil__highlight', { maxLength: 100 })}
          {paras('body', 'oliva-story-phil__body', 'blank')}
          <div className="oliva-rule" aria-hidden="true" />
          {text('tagline', 'p', 'oliva-story-phil__tagline', { lang: 'en', maxLength: 80 })}
        </div>
      </div>
    </section>
  )
}

interface KitchenPromise {
  name_it?: string
  title: string
  description?: string
}

/**
 * 02 주방 이야기 (layout: kitchen-story) — 어두운 배경
 * 설정 키: image_url · caption · caption_it · eyebrow · title · description · quote ·
 *          promises [{ name_it, title, description }]
 */
export function KitchenStory(props: CodeSectionProps) {
  const { s, list, text, item, image, id } = blockParts(props, 'oliva-story-kitchen')
  const promises = list<KitchenPromise>('promises')
  return (
    <section data-section-root={props.section.id} className="oliva-story-kitchen" aria-labelledby={id}>
      <div className="oliva-story-kitchen__inner">
        <div className="oliva-story-kitchen__primary">
          <div className="oliva-story-kitchen__visual">
            <div className="oliva-story-kitchen__img-wrap">
              {image('image_url', 'oliva-story-kitchen__img', '(min-width: 821px) 50vw, 100vw', s('caption'))}
            </div>
            <div className="oliva-story-kitchen__caption">
              {text('caption', 'span', 'oliva-story-kitchen__caption-kr', { maxLength: 60 })}
              {text('caption_it', 'span', 'oliva-story-kitchen__caption-it', { lang: 'it', maxLength: 60 })}
            </div>
          </div>
          <div className="oliva-story-kitchen__narrative">
            {text('eyebrow', 'p', 'oliva-eyebrow oliva-eyebrow--light', { maxLength: 60 })}
            {text('title', 'h2', 'oliva-story-kitchen__title', { multiline: true, id, maxLength: 80 })}
            {text('description', 'p', 'oliva-story-kitchen__desc', { multiline: true, maxLength: 400 })}
            {text('quote', 'p', 'oliva-story-kitchen__it-quote', { lang: 'it', maxLength: 60 })}
          </div>
        </div>
        {promises.length > 0 && (
          <div className="oliva-story-principles">
            {promises.map((p, i) => (
              <div className="oliva-principle-card" key={`${p.title}-${i}`}>
                {item('promises', i, 'name_it', 'span', 'oliva-principle-card__it', `${i + 1}번 약속 원어`, { lang: 'it', maxLength: 30 })}
                {item('promises', i, 'title', 'h3', 'oliva-principle-card__kr', `${i + 1}번 약속`, { maxLength: 30 })}
                {item('promises', i, 'description', 'p', 'oliva-principle-card__desc', `${i + 1}번 약속 설명`, { maxLength: 120 })}
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}

/**
 * 02-B 계절 재료 (layout: season-story)
 * 설정 키: eyebrow · title · description · note · image_url · caption
 */
export function SeasonStory(props: CodeSectionProps) {
  const { s, text, image, id } = blockParts(props, 'oliva-story-season')
  return (
    <section data-section-root={props.section.id} className="oliva-story-season" aria-labelledby={id}>
      <div className="oliva-story-season__inner">
        <div className="oliva-story-season__narrative">
          {text('eyebrow', 'p', 'oliva-eyebrow', { maxLength: 60 })}
          {text('title', 'h2', 'oliva-story-season__title', { multiline: true, id, maxLength: 80 })}
          {text('description', 'p', 'oliva-story-season__desc', { multiline: true, maxLength: 400 })}
          {text('note', 'p', 'oliva-story-season__note', { maxLength: 120 })}
        </div>
        <div className="oliva-story-season__visual">
          <div className="oliva-story-season__img-wrap">
            {image('image_url', 'oliva-story-season__img', '(min-width: 821px) 50vw, 100vw', s('image_alt') || s('caption'))}
          </div>
          {text('caption', 'p', 'oliva-story-season__caption', { lang: 'it', maxLength: 60 })}
        </div>
      </div>
    </section>
  )
}

interface Moment {
  image_url?: string
  title_it: string
  meta?: string
  description?: string
}

/**
 * 03 공간과 환대 (layout: story-moments) — 첫 장면은 크게, 둘째는 작게
 * 설정 키: eyebrow · title · description · moments [{ image_url, title_it, meta, description }]
 */
export function StoryMoments(props: CodeSectionProps) {
  const { list, text, item, itemImage, id } = blockParts(props, 'oliva-story-space')
  const moments = list<Moment>('moments')
  return (
    <section data-section-root={props.section.id} className="oliva-story-space" aria-labelledby={id}>
      <div className="oliva-story-space__inner">
        <div className="oliva-story-space__intro">
          <div className="oliva-story-space__headings">
            {text('eyebrow', 'p', 'oliva-eyebrow', { maxLength: 60 })}
            {text('title', 'h2', 'oliva-story-space__title', { multiline: true, id, maxLength: 80 })}
          </div>
          <div className="oliva-story-space__note">{text('description', 'p', undefined, { multiline: true, maxLength: 400 })}</div>
        </div>
        <div className="oliva-story-moments">
          {moments.map((m, i) => {
            const large = i % 2 === 0
            const title = item('moments', i, 'title_it', 'h3', 'oliva-story-moment__it-title', `${i + 1}번 장면 제목`, { lang: 'it', maxLength: 60 })
            const meta = item('moments', i, 'meta', 'span', 'oliva-story-moment__meta', `${i + 1}번 장면 안내`, { maxLength: 60 })
            return (
              <article className={`oliva-story-moment oliva-story-moment--${large ? 'large' : 'compact'}`} key={`${m.title_it}-${i}`}>
                <div className="oliva-story-moment__visual">
                  {itemImage('moments', i, 'oliva-story-moment__img', '(min-width: 821px) 50vw, 100vw', m.title_it, `${i + 1}번 장면 사진`)}
                </div>
                {large ? (
                  <div className="oliva-story-moment__header">
                    {title}
                    {meta}
                  </div>
                ) : (
                  title
                )}
                {item('moments', i, 'description', 'p', 'oliva-story-moment__desc', `${i + 1}번 장면 설명`, { maxLength: 200 })}
              </article>
            )
          })}
        </div>
      </div>
    </section>
  )
}
