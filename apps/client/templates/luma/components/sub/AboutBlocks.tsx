import type { CodeSectionProps } from '../../../shared/contracts'
import { blockParts } from '../../../shared/blockParts'

interface Value {
  label?: string
  title?: string
  text?: string
}

interface Step {
  title?: string
  text?: string
}

/**
 * 진료철학 — 목업 sub/dental-about.html 첫 묶음 (T-318b, CONTENT_BLOCK sub-story)
 * 설정 키: eyebrow · title · title_em · lead · image_url · image_alt ·
 *          editorial_eyebrow · editorial_title · paragraphs(빈 줄로 문단) · signature · signature_strong
 */
export function SubStory(props: CodeSectionProps) {
  const { section, editable } = props
  const { s, text, paras, image, id } = blockParts(props, 'luma-sub-story')
  return (
    <section data-section-root={section.id} className="luma-sub-story luma-container" aria-labelledby={id}>
      {text('eyebrow', 'p', 'luma-eyebrow', { maxLength: 40 })}
      <h2 id={id} className="luma-sub-statement">
        {text('title', 'span', 'u-pre-line', { multiline: true, maxLength: 60 })}
        {(s('title_em') || editable) && (
          <>
            {' '}
            <em>{text('title_em', 'span', undefined, { maxLength: 60 })}</em>
          </>
        )}
      </h2>
      {text('lead', 'p', 'luma-sub-lead u-pre-line', { multiline: true, maxLength: 300 })}
      {(s('image_url') || editable) && <figure className="luma-sub-story__image">{image('image_url', '', '(min-width: 1320px) 1320px, 100vw', s('image_alt'))}</figure>}
      <div className="luma-sub-editorial" id="philosophy">
        <div>
          {text('editorial_eyebrow', 'p', 'luma-eyebrow', { maxLength: 40 })}
          {text('editorial_title', 'h2', 'u-pre-line', { multiline: true, maxLength: 80 })}
        </div>
        <div>
          {paras('paragraphs', undefined, 'blank', 1200)}
          {(s('signature') || editable) && (
            <p className="luma-sub-signature">
              {text('signature', 'span', undefined, { maxLength: 60 })}{' '}
              <strong>{text('signature_strong', 'span', undefined, { maxLength: 40 })}</strong>
            </p>
          )}
        </div>
      </div>
    </section>
  )
}

/**
 * 진료 기준 카드 3개 — 목업 .dental-sub-values (T-318b, CONTENT_BLOCK sub-values)
 * 설정 키: eyebrow · title · values [{ label, title, text }]
 */
export function SubValues(props: CodeSectionProps) {
  const { section } = props
  const { list, text, item, id } = blockParts(props, 'luma-sub-values')
  return (
    <section data-section-root={section.id} className="luma-sub-values" id="values" aria-labelledby={id}>
      <div className="luma-container">
        {text('eyebrow', 'p', 'luma-eyebrow', { maxLength: 40 })}
        {text('title', 'h2', 'luma-title', { maxLength: 60, id })}
        <div className="luma-sub-value-grid">
          {list<Value>('values').map((_, i) => (
            <article key={i}>
              {item('values', i, 'label', 'span', undefined, `${i + 1}번 작은 글`, { maxLength: 30 })}
              {item('values', i, 'title', 'h3', undefined, `${i + 1}번 제목`, { maxLength: 40 })}
              {item('values', i, 'text', 'p', 'u-pre-line', `${i + 1}번 설명`, { multiline: true, maxLength: 200 })}
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}

interface ProcessProps extends CodeSectionProps {
  /** 글자 링크 주소 — link_page(페이지 키)를 Template 이 주소로 바꿔 준다 */
  linkHref?: string
}

/**
 * 첫 방문 단계 — 목업 #journey (T-318b, CONTENT_BLOCK sub-process)
 * 설정 키: eyebrow · title · link_label · link_page(페이지 키) · process_steps [{ title, text }]
 */
export function SubProcess({ linkHref, ...props }: ProcessProps) {
  const { section } = props
  const { s, list, text, item, id } = blockParts(props, 'luma-sub-process')
  return (
    <section data-section-root={section.id} className="luma-container luma-sub-section" id="journey" aria-labelledby={id}>
      <div className="luma-sub-editorial">
        <div>
          {text('eyebrow', 'p', 'luma-eyebrow', { maxLength: 40 })}
          {text('title', 'h2', 'u-pre-line', { multiline: true, maxLength: 80, id })}
          {linkHref && s('link_label') && (
            <a className="luma-sub-text-link" href={linkHref}>
              {text('link_label', 'span', undefined, { maxLength: 30 })} <span aria-hidden="true">↗</span>
            </a>
          )}
        </div>
        <ol className="luma-sub-process">
          {list<Step>('process_steps').map((_, i) => (
            <li key={i}>
              <span>{String(i + 1).padStart(2, '0')}</span>
              <div>
                {item('process_steps', i, 'title', 'h3', undefined, `${i + 1}번 단계 이름`, { maxLength: 40 })}
                {item('process_steps', i, 'text', 'p', undefined, `${i + 1}번 단계 설명`, { maxLength: 200 })}
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}

interface Detail {
  title?: string
  text?: string
}

/**
 * 번호 붙은 안내 목록 — 목업 .dental-sub-detail-list (T-318b 언론 보도, CONTENT_BLOCK detail-list)
 * 설정 키: details [{ title, text }]
 */
export function DetailList(props: CodeSectionProps) {
  const { section } = props
  const { list, item } = blockParts(props, 'luma-detail-list')
  return (
    <section data-section-root={section.id} className="luma-container luma-sub-section luma-sub-detail">
      <div className="luma-sub-detail-list">
        {list<Detail>('details').map((_, i) => (
          <article key={i} id={`section-${i + 1}`}>
            <span className="luma-sub-detail-list__num">{String(i + 1).padStart(2, '0')}</span>
            {item('details', i, 'title', 'h2', undefined, `${i + 1}번 제목`, { maxLength: 60 })}
            {item('details', i, 'text', 'p', 'u-pre-line', `${i + 1}번 설명`, { multiline: true, maxLength: 400 })}
          </article>
        ))}
      </div>
    </section>
  )
}
