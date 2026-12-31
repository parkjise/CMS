'use client'
import { Notice } from './Notice'
import { resolveNotice, type NoticeResolveContext } from './resolve'

export type TenantNoticeProps = NoticeResolveContext

/**
 * CMS 게시판 계약과 공용 공지사항 3종 세트(리스트·뷰·쓰기)를 연결한다.
 */
export function TenantNotice(props: TenantNoticeProps) {
  const resolved = resolveNotice(props)
  return (
    <div data-tenant-notice={resolved.variant} data-notice-screen={resolved.screen}>
      <Notice {...resolved} />
    </div>
  )
}
