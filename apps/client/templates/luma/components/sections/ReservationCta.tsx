import type { CodeSectionProps } from '../../../shared/contracts'
import { blockParts } from '../../../shared/blockParts'
import { ConsultOpenLink } from '../ConsultOpenLink'

interface Props extends CodeSectionProps {
  /** 간편예약 창이 없을 때 갈 주소 */
  reservationHref: string
  phone?: string
  kakaoUrl?: string
}

/**
 * 예약 안내 — 목업 sections/reservation-cta.html (T-318a, RESERVATION)
 * 설정 키: eyebrow · title · online_label · online_title · online_desc · call_label · call_title ·
 *          chat_label · chat_title · chat_desc · note
 * 전화 · 카카오톡 칸은 사업체 대표전화 · SNS 설정(카카오톡)이 있을 때만 보인다.
 */
export function ReservationCta({ reservationHref, phone, kakaoUrl, ...props }: Props) {
  const { section } = props
  const { text, id } = blockParts(props, 'luma-cta')
  const tel = phone ? `tel:${phone.replace(/[^0-9+]/g, '')}` : ''
  return (
    <section data-section-root={section.id} className="luma-cta" id="reservation" aria-labelledby={id}>
      <div className="luma-cta__bg" aria-hidden="true" />
      <div className="luma-container luma-cta__inner">
        {text('eyebrow', 'p', 'luma-eyebrow luma-eyebrow--light', { maxLength: 40 })}
        {text('title', 'h2', 'luma-title luma-title--light luma-cta__title', { multiline: true, maxLength: 60, id })}
        <ul className="luma-cta__list">
          <li>
            <ConsultOpenLink href={reservationHref} className="luma-cta__card" label="온라인 간편예약 신청">
              {text('online_label', 'span', 'luma-cta__label', { maxLength: 20 })}
              <strong>{text('online_title', 'span', undefined, { maxLength: 20 })}</strong>
              {text('online_desc', 'p', undefined, { maxLength: 60 })}
              <i aria-hidden="true">↗</i>
            </ConsultOpenLink>
          </li>
          {tel && (
            <li>
              <a href={tel} className="luma-cta__card" aria-label="대표전화 상담 전화걸기">
                {text('call_label', 'span', 'luma-cta__label', { maxLength: 20 })}
                <strong>{text('call_title', 'span', undefined, { maxLength: 20 })}</strong>
                <p>{phone}</p>
                <i aria-hidden="true">↗</i>
              </a>
            </li>
          )}
          {kakaoUrl && (
            <li>
              <a href={kakaoUrl} target="_blank" rel="noopener noreferrer" className="luma-cta__card" aria-label="카카오톡 상담 (새창)">
                {text('chat_label', 'span', 'luma-cta__label', { maxLength: 20 })}
                <strong>{text('chat_title', 'span', undefined, { maxLength: 20 })}</strong>
                {text('chat_desc', 'p', undefined, { maxLength: 60 })}
                <i aria-hidden="true">↗</i>
              </a>
            </li>
          )}
        </ul>
        {text('note', 'p', 'luma-note luma-note--light', { maxLength: 120 })}
      </div>
    </section>
  )
}
