import { getJson, getString } from '@/lib/sectionSettings'
import type { CodeSectionProps } from '../../../shared/contracts'
import { StoryText } from './StoryText'
import { titleId } from '../../../shared/ids'
import { TemplateImage } from '../../../shared/TemplateImage'
import { TemplateListText } from '../../../shared/TemplateListText'

interface Milestone {
  year: string
  text: string
}

/**
 * 제목·사진 | 사진·주요 연도 — 목업 sub/milestone-split.html (layout=milestone-split)
 * 설정 키: en_title · sub_title · paragraphs · left_image_url/alt · right_image_url/alt · milestones [{ year, text }]
 */
export function MilestoneSplit(props: CodeSectionProps) {
  const { section, editable } = props
  const id = titleId('milestone-split', section.id)
  const milestones = getJson<Milestone[]>(section.settings, 'milestones', [])
  const s = (key: string) => getString(section.settings, key)
  return (
    <section data-section-root={props.section.id} className="milestone-split" aria-labelledby={id}>
      <div className="page-container milestone-split__inner">
        <div className="milestone-split__col milestone-split__col--left">
          <StoryText {...props} id={id} />
          <figure data-style-media className="milestone-split__media">
            <TemplateImage section={section} editable={editable} field="left_image_url" className="milestone-split__image" sizes="(min-width: 1024px) 40vw, 100vw" maxWidth={1200} alt={s('left_image_alt')} loading="lazy" />
          </figure>
        </div>
        <div className="milestone-split__col milestone-split__col--right">
          <figure data-style-media className="milestone-split__media">
            <TemplateImage section={section} editable={editable} field="right_image_url" className="milestone-split__image" sizes="(min-width: 1024px) 40vw, 100vw" maxWidth={1200} alt={s('right_image_alt')} loading="lazy" />
          </figure>
          <ol data-style-grid className="milestone-split__list">
            {milestones.map((m, i) => (
              <li data-style-card className="milestone-split__item" key={`${m.year}-${i}`}>
                <p className="milestone-split__year">
                  <time dateTime={m.year}>
                    <TemplateListText section={section} editable={editable} field="milestones" index={i} itemKey="year" maxLength={10} label={`${i + 1}번 연혁 연도`} />
                  </time>
                  ,
                </p>
                <p className="milestone-split__text">
                  <TemplateListText
                    section={section}
                    editable={editable}
                    field="milestones"
                    index={i}
                    itemKey="text"
                    multiline
                    maxLength={200}
                    label={`${i + 1}번 연혁 내용`}
                    boldMarks
                  />
                </p>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  )
}
