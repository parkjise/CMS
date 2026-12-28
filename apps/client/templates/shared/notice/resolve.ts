import type { BodyNode, PublicBoard, PublicPost, PublicPostList } from '@cms/types'
import { boardDesign, listDisplay } from '@/lib/boardRoute'
import { postDate } from '@/lib/publicPosts'
import { getPlainString } from '@/lib/sectionSettings'
import type { CodeSectionProps } from '../contracts'
import type { NoticePostItem, NoticeProps, NoticeScreen } from './Notice'
import { isNoticeId, type NoticeId } from './registry'

export interface NoticeResolveContext extends CodeSectionProps {
  variant?: NoticeId
  screen?: NoticeScreen
  detailId?: string
  q?: string
  page: number
  hrefFor: (extra?: { id?: string; q?: string; p?: number; write?: boolean }) => string
  posts?: PublicPostList | null
  postDetail?: PublicPost | null
  noticeBoard?: PublicBoard | null
  canWrite?: boolean
  canEdit?: boolean
}

function bodyNodesToParagraphs(nodes: BodyNode[]): string[] {
  const out: string[] = []
  for (const node of nodes) {
    if (node.type === 'paragraph' && node.text?.trim()) {
      out.push(node.text.trim())
    }
  }
  return out
}

/**
 * CMS 공지사항 섹션·게시판 데이터를 공용 3종 화면(리스트·뷰·쓰기) props 로 변환한다.
 */
export function resolveNotice(ctx: NoticeResolveContext): NoticeProps & { variant: NoticeId } {
  const title = getPlainString(ctx.section.settings, 'title') || '공지사항'
  const rawVariant = ctx.variant ?? getPlainString(ctx.section.settings, 'notice_variant')
  const variant: NoticeId = isNoticeId(rawVariant) ? rawVariant : 'NOTICE001'

  const design = ctx.noticeBoard ? boardDesign(ctx.noticeBoard) : null
  const display = design ? listDisplay(design) : undefined

  const items: NoticePostItem[] = (ctx.posts?.items ?? []).map((p) => ({
    id: p.id,
    title: p.title,
    date: postDate(p.published_at),
    pinned: p.is_pinned,
    attachment: p.has_attachments,
    body: [],
  }))

  const total = ctx.posts?.total ?? items.length
  const size = ctx.posts?.size ?? 10
  const totalPages = Math.max(1, Math.ceil(total / size))

  const post: NoticePostItem | null = ctx.postDetail
    ? {
        id: ctx.postDetail.id,
        title: ctx.postDetail.title,
        date: postDate(ctx.postDetail.published_at),
        body: bodyNodesToParagraphs(ctx.postDetail.body),
        attachments: (ctx.postDetail.attachments ?? []).map((a) => ({
          name: a.name,
          href: a.url,
        })),
      }
    : null

  const screen: NoticeScreen = ctx.screen ?? (ctx.detailId === 'write' ? 'write' : ctx.detailId ? 'view' : 'list')

  return {
    variant,
    screen,
    heading: title,
    items,
    total,
    page: Math.min(ctx.page, totalPages),
    totalPages,
    keyword: (ctx.q ?? '').trim(),
    showDate: design ? design.show_date : true,
    showPinBadge: design ? design.show_pin_badge !== false : true,
    showSearch: display?.search !== false,
    showPagination: display?.pagination !== false,
    post,
    prevPost: ctx.postDetail?.prev_id ? { id: ctx.postDetail.prev_id, title: '이전 글' } : null,
    nextPost: ctx.postDetail?.next_id ? { id: ctx.postDetail.next_id, title: '다음 글' } : null,
    itemHref: (id) => ctx.hrefFor({ id }),
    listHref: ctx.hrefFor(),
    writeHref: ctx.hrefFor({ write: true }),
    prevHref: ctx.postDetail?.prev_id ? ctx.hrefFor({ id: ctx.postDetail.prev_id }) : null,
    nextHref: ctx.postDetail?.next_id ? ctx.hrefFor({ id: ctx.postDetail.next_id }) : null,
    pageHref: (p) => ctx.hrefFor({ q: ctx.q || undefined, p }),
    canWrite: ctx.canWrite,
    canEdit: ctx.canEdit,
  }
}
