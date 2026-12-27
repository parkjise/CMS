import type { CodeSectionProps } from '../../../shared/contracts'
import { TemplateText } from '../../../shared/TemplateText'
import { TemplateImage } from '../../../shared/TemplateImage'
import { blockLook, lookClass } from '../../../shared/looks'
import { olivaLooks } from '../../looks'

const IMG = '/templates/oliva/1.0.0'
const LOOKS = olivaLooks.blocks.INTRO

/**
 * 우리의 철학 — 목업 sections/philosophy.html (T-303, INTRO). 설정 키: eyebrow · title · description · image_url
 * 모양 (T-387a): center 가운데 글(기본, 사진 없음) · split 글 왼쪽 · 사진 오른쪽 · cover 넓은 사진 위 글.
 * 사진은 두 모양만 쓰고, 비면 '이미지 없음' (고를 때 서버가 예시 사진을 넣어 둔다)
 */
export function Philosophy({ section, editable }: CodeSectionProps) {
  const titleId = `oliva-philosophy-title-${section.id}`
  const look = blockLook(olivaLooks, section)
  const withPhoto = look !== LOOKS.default
  const texts = (
    <>
      <TemplateText section={section} editable={editable} field="eyebrow" as="p" className="oliva-eyebrow" lang="it" maxLength={40} />
      <TemplateText section={section} editable={editable} field="title" as="h2" id={titleId} className="oliva-philosophy__title" multiline maxLength={80} />
      <TemplateText section={section} editable={editable} field="description" as="p" className="oliva-philosophy__desc" multiline maxLength={300} />
    </>
  )
  return (
    <section
      data-section-root={section.id}
      className={`oliva-philosophy${lookClass('oliva-philosophy', look, LOOKS)}`}
      aria-labelledby={titleId}
    >
      {withPhoto && (
        <div className="oliva-philosophy__media" data-style-media>
          <TemplateImage
            section={section}
            editable={editable}
            field="image_url"
            className="oliva-philosophy__img"
            sizes={look === 'cover' ? '100vw' : '(min-width: 821px) 50vw, 100vw'}
            maxWidth={1600}
            alt=""
            loading="lazy"
            placeholder
          />
        </div>
      )}
      <div className="oliva-philosophy__inner">
        <div className="oliva-philosophy__motif" aria-hidden="true">
          <span className="oliva-rule" />
          {/* eslint-disable-next-line @next/next/no-img-element -- 작은 장식 아이콘(SVG) */}
          <img src={`${IMG}/icon-leaf.svg`} alt="" className="oliva-leaf-icon" width={28} height={28} />
          <span className="oliva-rule" />
        </div>
        {texts}
      </div>
    </section>
  )
}
