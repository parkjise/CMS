import type { CodeSectionProps } from '../../../shared/contracts'
import { blockParts } from './parts'

/**
 * 공간 페이지 블록 — 목업 components/sub/space-content.html (T-304, CONTENT_BLOCK)
 */

interface Material {
  name_it?: string
  name: string
  description?: string
}

/**
 * 01 공간의 온도 (layout: space-materials)
 * 설정 키: image_url · caption_it · caption · eyebrow · title · description · materials [{ name_it, name, description }]
 */
export function SpaceMaterials(props: CodeSectionProps) {
  const { s, list, text, item, image, id } = blockParts(props, 'oliva-space-materials')
  const materials = list<Material>('materials')
  return (
    <section data-section-root={props.section.id} className="oliva-space-materials" aria-labelledby={id}>
      <div className="oliva-space-materials__inner">
        <div className="oliva-space-materials__visual">
          <div className="oliva-space-materials__img-wrap">
            {image('image_url', 'oliva-space-materials__img', '(min-width: 821px) 50vw, 100vw', s('image_alt') || s('caption'))}
          </div>
          <div className="oliva-space-materials__caption">
            {text('caption_it', 'span', 'oliva-space-materials__caption-it', { lang: 'it', maxLength: 60 })}
            {text('caption', 'span', 'oliva-space-materials__caption-kr', { maxLength: 60 })}
          </div>
        </div>
        <div className="oliva-space-materials__narrative">
          {text('eyebrow', 'p', 'oliva-eyebrow', { maxLength: 60 })}
          {text('title', 'h2', 'oliva-space-materials__title', { multiline: true, id, maxLength: 80 })}
          {text('description', 'p', 'oliva-space-materials__desc', { multiline: true, maxLength: 400 })}
          {materials.length > 0 && (
            <div className="oliva-material-list">
              {materials.map((m, i) => (
                <div className="oliva-material-item" key={`${m.name}-${i}`}>
                  {item('materials', i, 'name_it', 'span', 'oliva-material-item__it', `${i + 1}번 재료 원어`, { lang: 'it', maxLength: 20 })}
                  <div className="oliva-material-item__info">
                    {item('materials', i, 'name', 'h3', 'oliva-material-item__kr', `${i + 1}번 재료`, { maxLength: 20 })}
                    {item('materials', i, 'description', 'p', 'oliva-material-item__desc', `${i + 1}번 재료 설명`, { maxLength: 80 })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  )
}

interface Seat {
  image_url?: string
  title: string
  title_it?: string
  description?: string
}

/**
 * 02 당신의 자리 (layout: seat-cards) — 둘째 카드는 아래로 내려 엇갈리게
 * 설정 키: eyebrow · title · description · seats [{ image_url, title, title_it, description }] · capacity · note
 */
export function SeatCards(props: CodeSectionProps) {
  const { list, text, item, itemImage, id } = blockParts(props, 'oliva-space-perspectives')
  const seats = list<Seat>('seats')
  return (
    <section data-section-root={props.section.id} className="oliva-space-perspectives" aria-labelledby={id}>
      <div className="oliva-space-perspectives__inner">
        <div className="oliva-space-perspectives__intro">
          <div className="oliva-space-perspectives__heading">
            {text('eyebrow', 'p', 'oliva-eyebrow', { maxLength: 60 })}
            {text('title', 'h2', 'oliva-space-perspectives__title', { id, maxLength: 60 })}
          </div>
          {text('description', 'p', 'oliva-space-perspectives__desc', { multiline: true, maxLength: 300 })}
        </div>
        <div className="oliva-space-perspectives__grid">
          {seats.map((seat, i) => {
            const title = item('seats', i, 'title', 'h3', 'oliva-seat-card__title', `${i + 1}번 자리 제목`, { maxLength: 40 })
            return (
              <article className={`oliva-seat-card${i % 2 === 1 ? ' oliva-seat-card--offset' : ''}`} key={`${seat.title}-${i}`}>
                <div className="oliva-seat-card__visual">
                  {itemImage('seats', i, 'oliva-seat-card__img', '(min-width: 821px) 50vw, 100vw', seat.title, `${i + 1}번 자리 사진`)}
                </div>
                {seat.title_it ? (
                  <div className="oliva-seat-card__header">
                    {title}
                    {item('seats', i, 'title_it', 'span', 'oliva-seat-card__it-title', `${i + 1}번 자리 원어 제목`, { lang: 'it', maxLength: 40 })}
                  </div>
                ) : (
                  title
                )}
                {item('seats', i, 'description', 'p', 'oliva-seat-card__desc', `${i + 1}번 자리 설명`, { maxLength: 200 })}
              </article>
            )
          })}
        </div>
        <div className="oliva-space-perspectives__footer">
          {text('capacity', 'p', 'oliva-space-perspectives__capacity', { maxLength: 60 })}
          {text('note', 'p', 'oliva-space-perspectives__inquiry-note', { maxLength: 120 })}
        </div>
      </div>
    </section>
  )
}

interface Scene {
  image_url?: string
  name_it?: string
  name: string
  description?: string
}

/**
 * 03 빛과 시간 (layout: light-time) — 어두운 배경, 둘째 장면은 저녁
 * 설정 키: eyebrow · title · subtitle_it · scenes [{ image_url, name_it, name, description }]
 */
export function LightTime(props: CodeSectionProps) {
  const { list, text, item, itemImage, id } = blockParts(props, 'oliva-space-time')
  const scenes = list<Scene>('scenes')
  return (
    <section data-section-root={props.section.id} className="oliva-space-time" aria-labelledby={id}>
      <div className="oliva-space-time__inner">
        <div className="oliva-space-time__header">
          <div className="oliva-space-time__lead">
            {text('eyebrow', 'p', 'oliva-eyebrow oliva-eyebrow--light', { maxLength: 60 })}
            {text('title', 'h2', 'oliva-space-time__title', { id, maxLength: 60 })}
          </div>
          {text('subtitle_it', 'p', 'oliva-space-time__it-sub', { lang: 'it', maxLength: 60 })}
        </div>
        <div className="oliva-space-time__grid">
          {scenes.map((scene, i) => (
            <div className={`oliva-time-card${i % 2 === 1 ? ' oliva-time-card--evening' : ''}`} key={`${scene.name}-${i}`}>
              <div className="oliva-time-card__visual">
                {itemImage('scenes', i, 'oliva-time-card__img', '(min-width: 821px) 50vw, 100vw', scene.name, `${i + 1}번 장면 사진`)}
              </div>
              <div className="oliva-time-card__header">
                {item('scenes', i, 'name_it', 'span', 'oliva-time-card__it', `${i + 1}번 장면 원어`, { lang: 'it', maxLength: 30 })}
                {item('scenes', i, 'name', 'h3', 'oliva-time-card__kr', `${i + 1}번 장면 제목`, { maxLength: 40 })}
              </div>
              {item('scenes', i, 'description', 'p', 'oliva-time-card__desc', `${i + 1}번 장면 설명`, { maxLength: 200 })}
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

interface Photo {
  image_url?: string
  title: string
  description?: string
}

/**
 * 04 공간의 조각들 (layout: photo-collection) — 첫 사진은 넓게
 * 설정 키: eyebrow · title · description · space_photos [{ image_url, title, description }] · closing_it · closing
 */
export function PhotoCollection(props: CodeSectionProps) {
  const { s, list, text, item, itemImage, id } = blockParts(props, 'oliva-space-gallery')
  const photos = list<Photo>('space_photos')
  return (
    <section data-section-root={props.section.id} className="oliva-space-gallery" aria-labelledby={id}>
      <div className="oliva-space-gallery__inner">
        <div className="oliva-space-gallery__intro">
          <div className="oliva-space-gallery__heading">
            {text('eyebrow', 'p', 'oliva-eyebrow', { maxLength: 60 })}
            {text('title', 'h2', 'oliva-space-gallery__title', { id, maxLength: 60 })}
          </div>
          {text('description', 'p', 'oliva-space-gallery__desc', { multiline: true, maxLength: 300 })}
        </div>
        <div className="oliva-space-gallery__collection">
          {photos.map((photo, i) => (
            <article className={`oliva-gallery-card${i === 0 ? ' oliva-gallery-card--wide' : ''}`} key={`${photo.title}-${i}`}>
              <div className="oliva-gallery-card__visual">
                {itemImage('space_photos', i, 'oliva-gallery-card__img', i === 0 ? '100vw' : '(min-width: 821px) 50vw, 100vw', photo.title, `${i + 1}번 사진`)}
              </div>
              {item('space_photos', i, 'title', 'h3', 'oliva-gallery-card__title', `${i + 1}번 사진 제목`, { maxLength: 40 })}
              {item('space_photos', i, 'description', 'p', 'oliva-gallery-card__desc', `${i + 1}번 사진 설명`, { maxLength: 120 })}
            </article>
          ))}
        </div>
        {(s('closing_it') || s('closing')) && (
          <div className="oliva-space-gallery__closing">
            {text('closing_it', 'span', 'oliva-space-gallery__closing-it', { lang: 'it', maxLength: 60 })}
            {text('closing', 'span', 'oliva-space-gallery__closing-kr', { maxLength: 80 })}
          </div>
        )}
      </div>
    </section>
  )
}
