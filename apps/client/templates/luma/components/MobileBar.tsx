import { ConsultOpenLink } from './ConsultOpenLink'

interface Props {
  phone?: string
  reservationHref: string
  locationHref: string
}

/** 휴대폰 하단 고정 바 — 목업 components/mobile-bar.html (T-318a). 상담은 간편예약 창을 연다 */
export function MobileBar({ phone, reservationHref, locationHref }: Props) {
  return (
    <nav className="luma-mbar" aria-label="빠른 연결">
      {phone && (
        <a href={`tel:${phone.replace(/[^0-9+]/g, '')}`} className="luma-mbar__item">
          <span aria-hidden="true">☎</span>전화
        </a>
      )}
      <a href={reservationHref} className="luma-mbar__item luma-mbar__item--primary">
        <span aria-hidden="true">▣</span>예약
      </a>
      <ConsultOpenLink href={reservationHref} className="luma-mbar__item" label="간편 상담 신청">
        <span aria-hidden="true">☏</span>상담
      </ConsultOpenLink>
      <a href={locationHref} className="luma-mbar__item">
        <span aria-hidden="true">⌖</span>길찾기
      </a>
    </nav>
  )
}
