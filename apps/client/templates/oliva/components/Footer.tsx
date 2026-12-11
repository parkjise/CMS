import Link from 'next/link'

interface FooterProps {
  brandName: string
  tagline?: string
  ceo?: string
  businessNumber?: string
  termsUrl?: string
  privacyUrl?: string
}

/** 푸터 — 목업 components/footer.html (T-303). 사업체 정보 · 약관 링크는 공통 설정 */
export function Footer({ brandName, tagline, ceo, businessNumber, termsUrl, privacyUrl }: FooterProps) {
  const year = new Date().getFullYear()
  const owner = [brandName, ceo && `대표 ${ceo}`, businessNumber && `사업자등록번호 ${businessNumber}`]
    .filter(Boolean)
    .join(' · ')
  return (
    <footer className="oliva-footer">
      <div className="oliva-footer__inner">
        <div className="oliva-footer__signature">
          <p className="oliva-footer__brand-large">{brandName}</p>
          {tagline && <p className="oliva-footer__tagline">{tagline}</p>}
        </div>
        <div className="oliva-footer__legal">
          <p className="oliva-footer__copyright">
            © {year} {brandName}. ALL RIGHTS RESERVED.
          </p>
          <div className="oliva-footer__legal-links">
            {termsUrl && (
              <Link href={termsUrl} className="oliva-footer__privacy">
                이용약관
              </Link>
            )}
            {privacyUrl && (
              <Link href={privacyUrl} className="oliva-footer__privacy">
                개인정보처리방침
              </Link>
            )}
            <span className="oliva-footer__owner">{owner}</span>
          </div>
        </div>
      </div>
    </footer>
  )
}
