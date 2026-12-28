import { getJson, getString } from '@/lib/sectionSettings'
import type { CodeSectionProps } from '../../../shared/contracts'
import { TemplateText } from '../../../shared/TemplateText'
import { TemplateListText } from '../../../shared/TemplateListText'
import { TemplateImage } from '../../../shared/TemplateImage'
import { blockLook, lookClass } from '../../../shared/looks'
import { olivaLooks } from '../../looks'

const LOOKS = olivaLooks.blocks['CONTENT_BLOCK:space-gallery']

interface Photo {
  image_url?: string
  caption?: string
}

/**
 * 공간 — 목업 sections/space-gallery.html (T-303, CONTENT_BLOCK space-gallery)
 * 설정 키: eyebrow · title · description · main_image_url · main_label_it · main_label ·
 *          sub_image_url · sub_title · sub_description · link_label · link_url · photos [{ image_url, caption }]
 * 모양 (T-387a): feature 큰 사진 + 작은 사진(기본) · grid 같은 크기 격자 · strip 가로로 넘기기.
 * 격자 · 넘기기는 큰 사진 · 작은 사진 뒤에 사진 목록(photos)을 잇는다 — `data-style-grid` 라 칸 수 · 개수가 닿는다
 */
export function SpaceGallery({ section, editable }: CodeSectionProps) {
  const linkUrl = getString(section.settings, 'link_url')
  const titleId = `oliva-space-title-${section.id}`
  const look = blockLook(olivaLooks, section)
  const photos = getJson<Photo[]>(section.settings, 'photos', [])
  const link = linkUrl && (
    <a href={linkUrl} className="oliva-link-arrow">
      <TemplateText section={section} editable={editable} field="link_label" as="span" maxLength={20} />
    </a>
  )
  return (
    <section
      data-section-root={section.id}
      className={`oliva-space${lookClass('oliva-space', look, LOOKS)}`}
      aria-labelledby={titleId}
    >
      <div className="oliva-space__inner">
        <div className="oliva-space__header">
          <div className="oliva-space__title-group">
            <TemplateText section={section} editable={editable} field="eyebrow" as="p" className="oliva-eyebrow" maxLength={40} />
            <TemplateText section={section} editable={editable} field="title" as="h2" id={titleId} className="oliva-space__title" maxLength={60} />
          </div>
          <TemplateText section={section} editable={editable} field="description" as="p" className="oliva-space__desc" multiline maxLength={200} />
        </div>
        {look === LOOKS.default ? (
        <div className="oliva-space__gallery">
          <article className="oliva-space-card oliva-space-card--main">
            <div className="oliva-space-card__media">
              <TemplateImage section={section} editable={editable} field="main_image_url" className="oliva-space-card__img" sizes="(min-width: 821px) 60vw, 100vw" maxWidth={1600} alt="" loading="lazy" />
            </div>
            <div className="oliva-space-card__caption">
              <TemplateText section={section} editable={editable} field="main_label_it" as="span" className="oliva-space-card__label-it" lang="it" maxLength={30} />
              <TemplateText section={section} editable={editable} field="main_label" as="span" className="oliva-space-card__label-kr" maxLength={40} />
            </div>
          </article>
          <article className="oliva-space-card oliva-space-card--sub">
            <div className="oliva-space-card__media">
              <TemplateImage section={section} editable={editable} field="sub_image_url" className="oliva-space-card__img" sizes="(min-width: 821px) 35vw, 100vw" maxWidth={1000} alt="" loading="lazy" />
            </div>
            <TemplateText section={section} editable={editable} field="sub_title" as="h3" className="oliva-space-card__sub-title" lang="it" maxLength={30} />
            <TemplateText section={section} editable={editable} field="sub_description" as="p" className="oliva-space-card__sub-desc" multiline maxLength={150} />
            {link}
          </article>
        </div>
        ) : (
          <>
            <ul className="oliva-space__photos" data-style-grid>
              <li className="oliva-space-photo">
                <div className="oliva-space-photo__media">
                  <TemplateImage section={section} editable={editable} field="main_image_url" className="oliva-space-photo__img" sizes="(min-width: 821px) 33vw, 80vw" maxWidth={1000} alt="" loading="lazy" placeholder />
                </div>
                <TemplateText section={section} editable={editable} field="main_label" as="p" className="oliva-space-photo__caption" maxLength={40} />
              </li>
              <li className="oliva-space-photo">
                <div className="oliva-space-photo__media">
                  <TemplateImage section={section} editable={editable} field="sub_image_url" className="oliva-space-photo__img" sizes="(min-width: 821px) 33vw, 80vw" maxWidth={1000} alt="" loading="lazy" placeholder />
                </div>
                <TemplateText section={section} editable={editable} field="sub_title" as="p" className="oliva-space-photo__caption" lang="it" maxLength={30} />
              </li>
              {photos.map((photo, i) => (
                <li className="oliva-space-photo" key={`${photo.image_url ?? ''}-${i}`}>
                  <div className="oliva-space-photo__media">
                    <TemplateImage section={section} editable={editable} item={{ field: 'photos', index: i, key: 'image_url' }} className="oliva-space-photo__img" sizes="(min-width: 821px) 33vw, 80vw" maxWidth={1000} alt="" loading="lazy" placeholder />
                  </div>
                  <TemplateListText section={section} editable={editable} field="photos" index={i} itemKey="caption" as="p" className="oliva-space-photo__caption" maxLength={40} label={`${i + 3}번 사진 설명`} />
                </li>
              ))}
            </ul>
            <TemplateText section={section} editable={editable} field="sub_description" as="p" className="oliva-space__sub-desc" multiline maxLength={150} />
            {link}
          </>
        )}
      </div>
    </section>
  )
}
