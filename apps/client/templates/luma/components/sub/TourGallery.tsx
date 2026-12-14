import { Fragment } from 'react'
import type { CodeSectionProps } from '../../../shared/contracts'
import { blockParts } from '../../../shared/blockParts'
import { TourRail } from './TourRail'

interface Space {
  image_url?: string
  tag?: string
  name?: string
  text?: string
}

/**
 * 치과 둘러보기 — 목업 sub/dental-tour.html (T-318b, CONTENT_BLOCK tour-gallery)
 * 설정 키: eyebrow · title · note · spaces [{ image_url, tag, name, text }]
 * 가운데 한 장 + 양옆이 보이고 끝없이 이어진다 (목업 initSubSpaceGallery).
 */
export function TourGallery(props: CodeSectionProps) {
  const { section } = props
  const { s, list, text, item, itemImage, id } = blockParts(props, 'luma-tour-gallery')
  const spaces = list<Space>('spaces')
  const slides = spaces.map((space, i) => (
    <Fragment key={i}>
      {itemImage('spaces', i, '', '(min-width: 1025px) 33vw, 80vw', space.name ?? '', `${i + 1}번 공간 사진`)}
      <figcaption>
        <div>
          {item('spaces', i, 'tag', 'span', undefined, `${i + 1}번 영문 이름`, { maxLength: 30 })}
          {item('spaces', i, 'name', 'h3', undefined, `${i + 1}번 공간 이름`, { maxLength: 40 })}
        </div>
        {item('spaces', i, 'text', 'p', undefined, `${i + 1}번 설명`, { maxLength: 200 })}
      </figcaption>
    </Fragment>
  ))
  return (
    <section data-section-root={section.id} className="luma-space" aria-labelledby={id}>
      <TourRail
        head={
          <div>
            {text('eyebrow', 'p', 'luma-eyebrow', { maxLength: 40 })}
            {text('title', 'h2', undefined, { maxLength: 60, id })}
          </div>
        }
        slides={slides}
        thumbs={spaces.map((sp) => ({ image: sp.image_url ?? '', name: sp.name ?? '' }))}
        note={s('note') || props.editable ? text('note', 'p', 'luma-sub-notice', { maxLength: 160 }) : null}
        editable={props.editable}
      />
    </section>
  )
}
