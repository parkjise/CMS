import type { CodeSectionProps } from '../../../shared/contracts'
import { blockParts } from '../../../shared/blockParts'
import { EditSwitch } from '../EditSwitch'

interface Point {
  title?: string
  text?: string
}

interface Option {
  label?: string
  title?: string
  page?: string
}

interface GuideProps extends CodeSectionProps {
  reservationHref: string
}

/**
 * 진료 안내 — 목업 .dental-treatment (사진 + 글, 개념도 + 확인할 점) (T-318c, CONTENT_BLOCK treatment-guide)
 * 설정 키: image_url · image_alt · caption · eyebrow · title · title_em · text · link_label ·
 *          diagram_url · diagram_alt · diagram_caption · explain_eyebrow · explain_title · points [{ title, text }]
 */
export function TreatmentGuide({ reservationHref, ...props }: GuideProps) {
  const { section, editable } = props
  const { s, list, text, item, image, id } = blockParts(props, 'luma-treatment')
  return (
    <section data-section-root={section.id} className="luma-container luma-treatment" aria-labelledby={id}>
      <div className="luma-treatment__feature">
        {(s('image_url') || editable) && (
          <figure>
            {image('image_url', '', '(min-width: 1025px) 50vw, 100vw', s('image_alt'))}
            {(s('caption') || editable) && <figcaption>{text('caption', 'span', undefined, { maxLength: 60 })}</figcaption>}
          </figure>
        )}
        <div>
          {text('eyebrow', 'p', 'luma-eyebrow', { maxLength: 40 })}
          <h2 id={id}>
            {text('title', 'span', 'u-pre-line', { multiline: true, maxLength: 60 })}
            {(s('title_em') || editable) && (
              <>
                <br />
                <em>{text('title_em', 'span', undefined, { maxLength: 60 })}</em>
              </>
            )}
          </h2>
          {text('text', 'p', undefined, { multiline: true, maxLength: 400 })}
          {s('link_label') && (
            <a href={reservationHref} className="luma-sub-text-link">
              {text('link_label', 'span', undefined, { maxLength: 30 })} <span aria-hidden="true">↗</span>
            </a>
          )}
        </div>
      </div>
      <div className="luma-treatment__explain">
        {(s('diagram_url') || editable) && (
          <div className="luma-treatment__diagram">
            {image('diagram_url', '', '(min-width: 1025px) 40vw, 90vw', s('diagram_alt'))}
            {text('diagram_caption', 'span', undefined, { maxLength: 40 })}
          </div>
        )}
        <div>
          {text('explain_eyebrow', 'p', 'luma-eyebrow', { maxLength: 40 })}
          {text('explain_title', 'h2', undefined, { maxLength: 60 })}
          {list<Point>('points').map((_, i) => (
            <article key={i}>
              <span>{String(i + 1).padStart(2, '0')}</span>
              <div>
                {item('points', i, 'title', 'h3', undefined, `${i + 1}번 제목`, { maxLength: 40 })}
                {item('points', i, 'text', 'p', undefined, `${i + 1}번 설명`, { multiline: true, maxLength: 300 })}
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}

interface OptionsProps extends CodeSectionProps {
  /** 페이지 키 → 주소. 없는(숨긴) 페이지면 undefined — 그 카드는 그리지 않는다 */
  pageHref: (key: string) => string | undefined
}

/**
 * 하위 진료 바로가기 카드 — 목업 .dental-treatment__options (T-318c, CONTENT_BLOCK treatment-options)
 * 설정 키: eyebrow · title · options [{ label, title, page(페이지 키) }]
 */
export function TreatmentOptions({ pageHref, ...props }: OptionsProps) {
  const { section, editable } = props
  const { list, text, item, id } = blockParts(props, 'luma-treatment-options')
  const options = list<Option>('options')
  return (
    <section data-section-root={section.id} className="luma-treatment__options" aria-labelledby={id}>
      <div className="luma-container">
        {text('eyebrow', 'p', 'luma-eyebrow', { maxLength: 40 })}
        {text('title', 'h2', 'luma-title', { maxLength: 60, id })}
        <div className="luma-treatment__option-grid">
          {options.map((option, i) => {
            const href = option.page ? pageHref(option.page) : undefined
            if (!href && !editable) return null
            return (
              <a key={i} href={href ?? '#'}>
                {item('options', i, 'label', 'span', undefined, `${i + 1}번 작은 글`, { maxLength: 40 })}
                {item('options', i, 'title', 'h3', undefined, `${i + 1}번 진료 이름`, { maxLength: 40 })}
                <i aria-hidden="true">↗</i>
              </a>
            )
          })}
        </div>
      </div>
    </section>
  )
}

/**
 * 진료 과정 · 주의 사항 — 목업 .dental-treatment__process (T-318c, CONTENT_BLOCK treatment-process)
 * 설정 키: eyebrow · title · description · step_prefix(기본 STEP) · treatment_steps [{ title, text }] ·
 *          care_title · care_items(줄마다 한 항목) · notice
 */
export function TreatmentProcess(props: CodeSectionProps) {
  const { section, editable } = props
  const { s, list, text, item, id } = blockParts(props, 'luma-treatment-process')
  const prefix = s('step_prefix') || 'STEP'
  const care = s('care_items')
    .split('\n')
    .map((c) => c.trim())
    .filter(Boolean)
  return (
    <section data-section-root={section.id} className="luma-container luma-treatment__process" aria-labelledby={id}>
      <div>
        {text('eyebrow', 'p', 'luma-eyebrow', { maxLength: 40 })}
        {text('title', 'h2', 'luma-title', { maxLength: 60, id })}
        {text('description', 'p', undefined, { maxLength: 200 })}
      </div>
      <ol>
        {list<Point>('treatment_steps').map((_, i) => (
          <li key={i}>
            <span>
              {prefix} {String(i + 1).padStart(2, '0')}
            </span>
            {item('treatment_steps', i, 'title', 'h3', undefined, `${i + 1}단계 이름`, { maxLength: 30 })}
            {item('treatment_steps', i, 'text', 'p', undefined, `${i + 1}단계 설명`, { maxLength: 160 })}
          </li>
        ))}
      </ol>
      {(care.length > 0 || editable) && (
        <div className="luma-treatment__care">
          {text('care_title', 'h3', undefined, { maxLength: 60 })}
          <EditSwitch
            editable={editable}
            editing={text('care_items', 'p', undefined, { multiline: true, maxLength: 800 })}
            view={
              <ul>
                {care.map((c, i) => (
                  <li key={i}>{c}</li>
                ))}
              </ul>
            }
          />
        </div>
      )}
      {text('notice', 'p', 'luma-sub-notice', { multiline: true, maxLength: 400 })}
    </section>
  )
}
