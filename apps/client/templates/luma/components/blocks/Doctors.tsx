import { Fragment } from 'react'
import type { CodeSectionProps } from '../../../shared/contracts'
import { blockParts } from '../../../shared/blockParts'
import { DoctorSlider } from './DoctorSlider'
import { sectionSlide } from '@/lib/cardSlide'
import { EditSwitch } from '../EditSwitch'
import { blockLook, lookClass } from '../../../shared/looks'
import { lumaLooks } from '../../looks'

const LOOKS = lumaLooks.blocks['CONTENT_BLOCK:doctors']

interface Doctor {
  name?: string
  role?: string
  field?: string
  career?: string
  days?: string
  image_url?: string
}

interface Props extends CodeSectionProps {
  reservationHref: string
}

/**
 * 의료진 — 목업 sections/doctors.html (T-318a, CONTENT_BLOCK doctors)
 * 설정 키: eyebrow · title · title_strong · button_label · note ·
 *          doctors [{ name, role, field, career(줄마다 한 항목), days, image_url }]
 */
export function Doctors({ reservationHref, ...props }: Props) {
  const { section, editable } = props
  const { s, list, text, item, itemImage, id } = blockParts(props, 'luma-doctors')
  const doctors = list<Doctor>('doctors')
  const look = blockLook(lumaLooks, section)
  const head = (
    <>
      {text('eyebrow', 'p', 'luma-eyebrow', { maxLength: 40 })}
      <h2 className="luma-title" id={id}>
        {text('title', 'span', undefined, { multiline: true, maxLength: 60 })}{' '}
        {s('title_strong') && <b>{text('title_strong', 'span', undefined, { maxLength: 30 })}</b>}
      </h2>
    </>
  )
  const slides = doctors.map((doc, i) => (
    <Fragment key={i}>
      <div className="luma-doc__photo">
        {itemImage('doctors', i, '', '(min-width: 1025px) 30vw, 80vw', `${doc.name ?? ''} ${doc.role ?? ''}`.trim(), `${i + 1}번 의료진 사진`)}
      </div>
      <div className="luma-doc__body">
        {item('doctors', i, 'field', 'p', 'luma-doc__field', `${i + 1}번 전문 분야`)}
        <h3 className="luma-doc__name">
          <b>{item('doctors', i, 'name', 'span', undefined, `${i + 1}번 이름`, { maxLength: 20 })}</b>
          {item('doctors', i, 'role', 'span', undefined, `${i + 1}번 직함`, { maxLength: 20 })}
        </h3>
        <EditSwitch
          editable={editable}
          editing={item('doctors', i, 'career', 'p', 'luma-doc__career', `${i + 1}번 약력 (줄마다 한 항목)`, { multiline: true, maxLength: 600 })}
          view={
            <ul className="luma-doc__career">
              {(doc.career ?? '')
                .split('\n')
                .map((line) => line.trim())
                .filter(Boolean)
                .map((line, j) => (
                  <li key={j}>{line}</li>
                ))}
            </ul>
          }
        />
        {item('doctors', i, 'days', 'p', 'luma-doc__day', `${i + 1}번 진료일정`)}
        {s('button_label') && (
          <a href={reservationHref} className="luma-pill">
            {text('button_label', 'span', undefined, { maxLength: 20 })} <i aria-hidden="true">›</i>
          </a>
        )}
      </div>
    </Fragment>
  ))
  return (
    <section data-section-root={section.id} className={`luma-doctors${lookClass('luma-doctors', look, LOOKS)}`} id="doctors" aria-labelledby={id}>
      <div className="luma-container">
        {look === LOOKS.default ? (
          <DoctorSlider
            head={head}
            names={doctors.map((d) => d.name ?? '')}
            slides={slides}
            note={text('note', 'p', 'luma-note', { maxLength: 120 })}
            slide={sectionSlide(section.style)}
          />
        ) : (
          // 카드 3칸 · 좌우 번갈아 줄 (T-387c) — 넘기지 않고 모두 펼친다
          <>
            <div className="luma-section-head luma-section-head--dark">
              <div>{head}</div>
            </div>
            <div data-style-grid className="luma-docs luma-docs--all">
              {slides.map((slide, i) => (
                <article className="luma-doc is-active" key={i}>
                  {slide}
                </article>
              ))}
            </div>
            {text('note', 'p', 'luma-note', { maxLength: 120 })}
          </>
        )}
      </div>
    </section>
  )
}
