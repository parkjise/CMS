import type { HeaderNotice as Notice } from '@cms/types'

interface HeaderNoticeProps {
  notice: Notice
  /** 사이트 주소로 바꾼 링크 — 없으면 글만 */
  href: string | null
}

/** 헤더 위 안내 띠 (T-413a) — 세 템플릿 공용, 색은 headerCss 가 */
const HeaderNotice = ({ notice, href }: HeaderNoticeProps) => {
  const external = href ? /^https?:\/\//i.test(href) : false
  return (
    <div className="cms-header-notice" data-header-notice="">
      {href ? (
        <a href={href} {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
          {notice.text}
        </a>
      ) : (
        <span>{notice.text}</span>
      )}
    </div>
  )
}

export default HeaderNotice
