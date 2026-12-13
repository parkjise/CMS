import type { CodeSectionProps } from '../../../shared/contracts'
import { blockParts } from '../../../shared/blockParts'
import { TemplateImage } from '../../../shared/TemplateImage'

/**
 * 메인 비주얼 — 목업 sections/hero.html (T-318a, HERO_SLIDER · 사진 한 장)
 * 설정 키: eyebrow · title · description · button_label · button_url · link_label · link_url ·
 *          image_url · image_alt · scroll_label
 * GSAP 등장 · 패럴랙스는 옮기지 않는다.
 */
export function Hero(props: CodeSectionProps) {
  const { section, editable } = props
  const { s, text, id } = blockParts(props, 'luma-hero')
  return (
    <section data-section-root={section.id} className="luma-hero" id="top" aria-labelledby={id}>
      <div className="luma-hero__bg">
        <TemplateImage
          section={section}
          editable={editable}
          field="image_url"
          className="luma-hero__img"
          sizes="100vw"
          maxWidth={1920}
          alt={s('image_alt')}
          fetchPriority="high"
        />
      </div>
      <div className="luma-hero__overlay" aria-hidden="true" />

      <div className="luma-container luma-hero__inner">
        {text('eyebrow', 'p', 'luma-eyebrow luma-eyebrow--light', { maxLength: 40 })}
        {text('title', 'h1', 'luma-hero__title', { multiline: true, maxLength: 60, id })}
        {text('description', 'p', 'luma-hero__desc', { multiline: true, maxLength: 160 })}
        <div className="luma-hero__cta">
          {s('button_url') && (
            <a href={s('button_url')} className="luma-btn luma-btn--light">
              {text('button_label', 'span', undefined, { maxLength: 20 })}
              <i className="luma-btn__arrow" aria-hidden="true">
                ↗
              </i>
            </a>
          )}
          {s('link_url') && (
            <a href={s('link_url')} className="luma-btn luma-btn--ghost">
              {text('link_label', 'span', undefined, { maxLength: 20 })}
            </a>
          )}
        </div>
      </div>

      {s('scroll_label') && (
        <div className="luma-hero__scroll" aria-hidden="true">
          <span>{s('scroll_label')}</span>
          <i />
        </div>
      )}
    </section>
  )
}
