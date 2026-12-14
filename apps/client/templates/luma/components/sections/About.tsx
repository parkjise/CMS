import type { CodeSectionProps } from '../../../shared/contracts'
import { blockParts } from '../../../shared/blockParts'

interface Stat {
  label?: string
  value?: string
  unit?: string
}

/**
 * 병원 소개 — 목업 sections/about.html (T-318a, INTRO)
 * 설정 키: eyebrow · title · description · image_url · sub_image_url ·
 *          points [{ text }] · figures [{ label, value, unit }]
 * 숫자 세기(카운트업) 애니메이션은 옮기지 않는다.
 */
export function About(props: CodeSectionProps) {
  const { section } = props
  const { list, text, item, image, id } = blockParts(props, 'luma-about')
  const points = list<{ text?: string }>('points')
  const stats = list<Stat>('figures')
  return (
    <section data-section-root={section.id} className="luma-about" id="about" aria-labelledby={id}>
      <div className="luma-container luma-about__inner">
        <div className="luma-about__media">
          <div className="luma-about__img-wrap">{image('image_url', '', '(min-width: 1025px) 45vw, 100vw', '')}</div>
          <div className="luma-about__img-sub">{image('sub_image_url', '', '(min-width: 1025px) 20vw, 40vw', '')}</div>
        </div>

        <div className="luma-about__body">
          {text('eyebrow', 'p', 'luma-eyebrow', { maxLength: 40 })}
          {text('title', 'h2', 'luma-title', { multiline: true, maxLength: 60, id })}
          {text('description', 'p', 'luma-about__text', { multiline: true, maxLength: 300 })}
          {points.length > 0 && (
            <ul className="luma-about__points">
              {points.map((_, i) => (
                <li key={i}>
                  <span className="luma-about__no">{String(i + 1).padStart(2, '0')}</span>
                  {item('points', i, 'text', 'span', undefined, `${i + 1}번 약속`)}
                </li>
              ))}
            </ul>
          )}
          {stats.length > 0 && (
            <dl className="luma-about__stats">
              {stats.map((_, i) => (
                <div key={i}>
                  <dt>{item('figures', i, 'label', 'span', undefined, `${i + 1}번 숫자 이름`)}</dt>
                  <dd>
                    {item('figures', i, 'value', 'span', 'luma-about__stat-value', `${i + 1}번 숫자`, { maxLength: 10 })}
                    {item('figures', i, 'unit', 'span', 'luma-about__stat-unit', `${i + 1}번 단위`, { maxLength: 10 })}
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </div>
      </div>
    </section>
  )
}
