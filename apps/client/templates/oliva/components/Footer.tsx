import Link from 'next/link'
import type { PublicSnsSettings } from '@/lib/publicSite.types'

const IMG = '/templates/oliva/1.0.0'

interface FooterProps {
  /** 관리자 SNS — 푸터 노출을 끄면 null (T-331) */
  sns?: PublicSnsSettings | null
  brandName: string
  tagline?: string
  ceo?: string
  businessNumber?: string
  termsUrl?: string
  privacyUrl?: string
  /** 푸터 모양 (T-387a) — basic 기본(어두운 바탕 · 큰 상호) · simple 한 줄 간단 */
  look?: string
  /** 푸터 디자인 표시 (T-413b, shared/footerStyle) */
  styleAttrs?: Record<string, string>
}

/** 푸터 — 목업 components/footer.html (T-303). 사업체 정보 · 약관 링크는 공통 설정 */
export function Footer({ sns, brandName, tagline, ceo, businessNumber, termsUrl, privacyUrl, look = 'basic', styleAttrs }: FooterProps) {
  const year = new Date().getFullYear()
  const owner = [brandName, ceo && `대표 ${ceo}`, businessNumber && `사업자등록번호 ${businessNumber}`]
    .filter(Boolean)
    .join(' · ')
  // 올리바 아이콘이 있는 채널만 (오시는 길 섹션과 같다)
  const links = [
    { key: 'kakao', url: sns?.kakao_url, label: '카카오톡 채널', icon: 'icon-kakaotalk.svg' },
    { key: 'instagram', url: sns?.instagram_url, label: '인스타그램', icon: 'icon-instagram.svg' },
    { key: 'facebook', url: sns?.facebook_url, label: '페이스북', icon: 'icon-facebook.svg' },
    { key: 'youtube', url: sns?.youtube_url, label: '유튜브', icon: 'icon-youtube.svg' },
  ].filter((l) => l.url)
  return (
    <footer className={`oliva-footer${look !== 'basic' ? ` oliva-footer--look-${look}` : ''}`} {...styleAttrs}>
      <div className="oliva-footer__inner">
        <div className="oliva-footer__signature">
          <p className="oliva-footer__brand-large">{brandName}</p>
          {tagline && <p className="oliva-footer__tagline">{tagline}</p>}
          {links.length > 0 && (
            <div className="oliva-sns oliva-footer__sns" role="group" aria-label="소셜 미디어 채널" data-footer-part="sns">
              {links.map((l) => (
                <a key={l.key} href={l.url ?? '#'} target="_blank" rel="noopener noreferrer" className="oliva-sns__link" aria-label={`${l.label} (새 창)`}>
                  {/* eslint-disable-next-line @next/next/no-img-element -- SNS 아이콘(SVG) */}
                  <img src={`${IMG}/${l.icon}`} alt="" className="oliva-sns__icon" />
                </a>
              ))}
            </div>
          )}
        </div>
        <div className="oliva-footer__legal">
          <p className="oliva-footer__copyright" data-footer-part="copyright">
            © {year} {brandName}. ALL RIGHTS RESERVED.
          </p>
          <div className="oliva-footer__legal-links">
            {termsUrl && (
              <Link href={termsUrl} className="oliva-footer__privacy" data-footer-part="terms">
                이용약관
              </Link>
            )}
            {privacyUrl && (
              <Link href={privacyUrl} className="oliva-footer__privacy" data-footer-part="terms">
                개인정보처리방침
              </Link>
            )}
            <span className="oliva-footer__owner" data-footer-part="company">{owner}</span>
          </div>
        </div>
      </div>
    </footer>
  )
}
