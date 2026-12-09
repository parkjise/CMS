import { getJson, getString } from '@/lib/sectionSettings'
import type { CodeSectionProps } from '../../../shared/contracts'
import { StoryText } from './StoryText'
import { titleId } from '../../../shared/ids'
import { TemplateImage } from '../../../shared/TemplateImage'
import { TemplateListText } from '../../../shared/TemplateListText'

interface Props extends CodeSectionProps {
  /** more_page 페이지 키 → 주소 */
  hrefFor: (pageKey: string) => string
}

/**
 * 배경 사진 + 가운데 제목·설명 + 원형 가치 3개 + 더보기 — 목업 sub/value-circles.html (layout=value-circles)
 * 설정 키: en_title · sub_title · paragraphs · bg_image_url · values [문자열] · more_label ·
 *          more_page(페이지 키) + more_hash(섹션 앵커) 또는 more_url
 */
export function ValueCircles({ hrefFor, ...props }: Props) {
  const { section, editable } = props
  const id = titleId('value-circles', section.id)
  const values = getJson<string[]>(section.settings, 'values', [])
  const moreLabel = getString(section.settings, 'more_label')
  const morePage = getString(section.settings, 'more_page')
  const moreHash = getString(section.settings, 'more_hash')
  const moreHref =
    getString(section.settings, 'more_url') ||
    (morePage ? `${hrefFor(morePage)}${moreHash ? `#${moreHash}` : ''}` : '')
  return (
    <section data-section-root={props.section.id} className="value-circles" aria-labelledby={id}>
      {/* 장식용 배경 사진 — 휴대폰용 사진이 있으면 휴대폰에서 그 사진 (T-037-D) */}
      <TemplateImage
        section={section}
        editable={editable}
        field="bg_image_url"
        mobileKey="mobile_image_url"
        context="hero"
        className="value-circles__bg"
        sizes="100vw"
        alt=""
        loading="lazy"
      />
      <div className="page-container">
        <StoryText {...props} id={id} className="story-text--center story-text--light" />
        <ul data-style-grid className="value-circles__list">
          {values.map((v, i) => (
            <li data-style-card className="value-circles__item" key={`${v}-${i}`}>
              {/* **굵게** 표기 — 평소엔 굵게, 고칠 때는 표기 그대로 */}
              <TemplateListText
                section={section}
                editable={editable}
                field="values"
                index={i}
                multiline
                maxLength={60}
                label={`${i + 1}번 가치`}
                boldMarks
              />
            </li>
          ))}
        </ul>
        {moreLabel && moreHref && (
          <p className="value-circles__more">
            <a className="value-circles__link" href={moreHref}>
              <TemplateListText section={section} editable={editable} field="more_label" maxLength={30} label="더 보기 글자" />
              <span className="value-circles__arrow" aria-hidden="true" />
            </a>
          </p>
        )}
      </div>
    </section>
  )
}
