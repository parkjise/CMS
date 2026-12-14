import type { CodeSectionProps } from '../../../shared/contracts'
import { blockParts } from '../../../shared/blockParts'
import { CtaReveal } from './CtaReveal'

interface Props extends CodeSectionProps {
  reservationHref: string
}

/**
 * 서브 페이지 아래 예약 안내 — 목업 sub/dental-cta.html (T-318b, CONTENT_BLOCK sub-cta)
 * 설정 키: title · text · button_label · image_url (배경 사진)
 */
export function SubCta({ reservationHref, ...props }: Props) {
  const { section } = props
  const { s, text, image, id } = blockParts(props, 'luma-sub-cta')
  return (
    <CtaReveal sectionId={section.id} labelledBy={id}>
      <div className="luma-sub-bottom-cta__bg" aria-hidden="true">
        {image('image_url', '', '100vw', '')}
      </div>
      <div className="luma-container luma-sub-bottom-cta__content">
        {text('title', 'h2', 'luma-sub-bottom-cta__title u-pre-line', { multiline: true, maxLength: 80, id })}
        {text('text', 'p', 'luma-sub-bottom-cta__text', { maxLength: 160 })}
        {s('button_label') && (
          <a href={reservationHref} className="luma-sub-bottom-cta__button">
            {text('button_label', 'span', undefined, { maxLength: 20 })}
            <svg viewBox="0 0 21 21" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M3 10.5h15M12 4l6.5 6.5L12 17" />
            </svg>
          </a>
        )}
      </div>
    </CtaReveal>
  )
}
