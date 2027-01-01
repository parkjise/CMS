import type { PublicSnsSettings } from '@/lib/publicSite.types'
import { siteHidden, siteHoursRows } from '../../shared/siteHoursRows'

interface FooterLink {
  href: string
  title: string
}

interface FooterProps {
  /** 사이트 공통 정보 (resolveSiteInfo) */
  info: Record<string, string>
  sns?: PublicSnsSettings | null
  /** 바로 가기 메뉴 (상단 메뉴 앞쪽 몇 개) */
  menu: FooterLink[]
  reservationHref: string
  termsUrl?: string
  privacyUrl?: string
  /** 모양 (T-387c) — simple: 한 줄 간단 (아래 줄만) */
  look?: string
  /** 푸터 디자인 표시 (T-413b, shared/footerStyle) */
  styleAttrs?: Record<string, string>
}

const SNS = [
  {
    key: 'blog_url',
    label: '블로그',
    icon: (
      <path d="M5 4h8.2c3 0 4.8 1.5 4.8 3.9 0 1.6-.9 2.8-2.3 3.3 1.8.4 2.9 1.8 2.9 3.7 0 2.7-2 4.1-5.2 4.1H5V4zm3.4 2.7v3h3.6c1.2 0 1.9-.5 1.9-1.5s-.7-1.5-1.9-1.5H8.4zm0 5.5v3.4h4.1c1.3 0 2.1-.6 2.1-1.7s-.8-1.7-2.1-1.7H8.4z" />
    ),
  },
  {
    key: 'youtube_url',
    label: '유튜브',
    icon: (
      <path d="M21.6 7.2a2.5 2.5 0 0 0-1.8-1.8C18.2 5 12 5 12 5s-6.2 0-7.8.4A2.5 2.5 0 0 0 2.4 7.2C2 8.8 2 12 2 12s0 3.2.4 4.8a2.5 2.5 0 0 0 1.8 1.8C5.8 19 12 19 12 19s6.2 0 7.8-.4a2.5 2.5 0 0 0 1.8-1.8c.4-1.6.4-4.8.4-4.8s0-3.2-.4-4.8zM10 15V9l5.2 3-5.2 3z" />
    ),
  },
  {
    key: 'instagram_url',
    label: '인스타그램',
    icon: (
      <>
        <rect x="3.5" y="3.5" width="17" height="17" rx="5" fill="none" stroke="currentColor" strokeWidth="1.8" />
        <circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" strokeWidth="1.8" />
        <circle cx="17.2" cy="6.8" r="1" />
      </>
    ),
  },
  {
    key: 'kakao_url',
    label: '카카오톡 채널',
    icon: (
      <path d="M12 3C6.5 3 2 6.5 2 10.8c0 2.8 1.9 5.3 4.7 6.7l-1 3.6c-.1.3.2.5.5.4l4.3-2.8c.5.1 1 .1 1.5.1 5.5 0 10-3.5 10-7.9S17.5 3 12 3z" />
    ),
  },
] as const

/**
 * 푸터 — 목업 components/footer.html (T-318a)
 * 연락처 · 운영 시간 · 사업자 정보는 관리자 공통 설정(사업체 정보), SNS 는 SNS 설정에서 — 값이 있는 것만.
 */
export function Footer({ info, sns, menu, reservationHref, termsUrl, privacyUrl, look = 'basic', styleAttrs }: FooterProps) {
  const phone = info.phone
  const address = siteHidden(info, 'address') ? '' : info.address
  const hours = siteHoursRows(info)
  const year = new Date().getFullYear()
  const legal = [
    info.brand_name,
    info.ceo && `대표자 ${info.ceo}`,
    info.business_number && `사업자등록번호 ${info.business_number}`,
  ].filter(Boolean)
  const snsLinks = SNS.map((s) => ({ ...s, url: sns?.[s.key] ?? '' })).filter((s) => s.url)
  const information = [
    privacyUrl && { href: privacyUrl, title: '개인정보처리방침' },
    termsUrl && { href: termsUrl, title: '이용약관' },
  ].filter(Boolean) as FooterLink[]

  return (
    <footer className={`luma-footer${look === 'simple' ? ' luma-footer--look-simple' : ''}`} {...styleAttrs}>
      <div className="luma-container">
        <div className="luma-footer__top">
          {info.tagline && <p className="luma-footer__lead u-pre-line">{info.tagline}</p>}
          <a href={reservationHref} className="luma-btn luma-btn--light">
            온라인 예약{' '}
            <i className="luma-btn__arrow" aria-hidden="true">
              ↗
            </i>
          </a>
        </div>
        <div className="luma-footer__grid">
          {(phone || address) && (
            <div className="luma-footer__col" data-footer-part="contact">
              <h3>CONTACT</h3>
              {phone && (
                <a href={`tel:${phone.replace(/[^0-9+]/g, '')}`} className="luma-footer__tel">
                  {phone}
                </a>
              )}
              {address && <p>{address}</p>}
            </div>
          )}
          {(hours.length > 0 || info.hours_note) && (
            <div className="luma-footer__col">
              <h3>HOURS</h3>
              {hours.map((row, i) => (
                <p key={i}>
                  <span>{row.days}</span>
                  {row.time}
                </p>
              ))}
              {info.hours_note && <p>{info.hours_note}</p>}
            </div>
          )}
          {menu.length > 0 && (
            <div className="luma-footer__col">
              <h3>MENU</h3>
              <ul>
                {menu.map((link) => (
                  <li key={link.href}>
                    <a href={link.href}>{link.title}</a>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {information.length > 0 && (
            <div className="luma-footer__col" data-footer-part="terms">
              <h3>INFORMATION</h3>
              <ul>
                {information.map((link) => (
                  <li key={link.href}>
                    <a href={link.href}>{link.title}</a>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
        <div className="luma-footer__bottom">
          <div className="luma-footer__legal">
            {legal.length > 0 && <p data-footer-part="company">{legal.join(' · ')}</p>}
            <p data-footer-part="copyright">
              © {year} {info.brand_name}. All rights reserved.
            </p>
          </div>
          {snsLinks.length > 0 && (
            <div className="luma-footer__sns" data-footer-part="sns">
              <ul className="luma-sns" aria-label="공식 SNS">
                {snsLinks.map((s) => (
                  <li key={s.key}>
                    <a href={s.url} className="luma-sns__item" aria-label={`${s.label} (새창)`} target="_blank" rel="noopener noreferrer">
                      <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true">
                        {s.icon}
                      </svg>
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </footer>
  )
}
