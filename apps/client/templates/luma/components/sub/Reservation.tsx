import type { CodeSectionProps } from '../../../shared/contracts'
import { blockParts } from '../../../shared/blockParts'
import { ReservationForm } from './ReservationForm'

interface ReservationProps extends CodeSectionProps {
  phone?: string
  privacyHref?: string
}

/**
 * 온라인 예약 · 상담 — 목업 sub/dental-reservation.html (T-318d, CONTENT_BLOCK reservation-form)
 * 설정 키: eyebrow · title · text · notice · topics (줄마다 한 항목) · consent_label · submit_label
 * 대표전화는 사업장 정보.
 */
export function Reservation(props: ReservationProps) {
  const { section, editable, tenantSlug, phone, privacyHref } = props
  const { s, text, id } = blockParts(props, 'luma-reservation')
  const topics = s('topics')
    .split('\n')
    .map((t) => t.trim())
    .filter(Boolean)
  return (
    <section
      data-section-root={section.id}
      className="luma-container luma-sub-section luma-sub-reservation"
      aria-labelledby={id}
    >
      <div>
        {text('eyebrow', 'p', 'luma-eyebrow', { maxLength: 40 })}
        {text('title', 'h2', undefined, { maxLength: 60, multiline: true, id })}
        {text('text', 'p', undefined, { maxLength: 200, multiline: true })}
        {phone && (
          <a className="luma-sub-phone" href={`tel:${phone.replace(/[^0-9+]/g, '')}`}>
            {phone} ↗
          </a>
        )}
        {(s('notice') || editable) && text('notice', 'p', 'luma-sub-notice', { maxLength: 160 })}
      </div>
      <ReservationForm
        editable={editable}
        tenantSlug={tenantSlug}
        topics={topics}
        consent={text('consent_label', 'span', undefined, { maxLength: 60 })}
        privacyHref={privacyHref}
        submitLabel={text('submit_label', 'span', undefined, { maxLength: 30 })}
      />
    </section>
  )
}
