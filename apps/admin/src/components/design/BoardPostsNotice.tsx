import { ExternalLink } from 'lucide-react'
import { useBoards, usePosts } from '@/hooks/useBoards'
import { postEditPath } from '@/lib/boundItem'
import { STATUS_LABELS } from '@/lib/postStatus'
import { LATEST_BOARD_KEY } from '@/components/content/forms/latestBoard'

interface BoardPostsNoticeProps {
  section: { section_type: string; settings: { field_key: string; field_value: string | null }[] }
}

/** 최신 글 몇 줄 — 스튜디오에서는 읽기만 (T-378d) */
export const NOTICE_POST_COUNT = 5

/**
 * 소식 목록(최신 글) 블록 (T-378d, 스튜디오 기획 4장) — 게시판 · 개수만 스튜디오에서 정하고,
 * 글은 제목 · 작성일 · 공개 상태를 읽기만 한다. [이 글 고치기 ↗]는 게시판의 그 글 편집 화면을 새 탭으로.
 */
export function BoardPostsNotice({ section }: BoardPostsNoticeProps) {
  if (section.section_type !== 'BOARD_LATEST') return null
  return <LatestPosts section={section} />
}

function LatestPosts({ section }: BoardPostsNoticeProps) {
  const { data: boards = [] } = useBoards()
  const chosen = section.settings.find((s) => s.field_key === LATEST_BOARD_KEY)?.field_value ?? ''
  // 고르지 않았으면 공지 게시판 (코드형 기본)
  const board = chosen
    ? boards.find((b) => b.id === chosen)
    : boards.find((b) => b.system_key === 'notice')
  const posts = usePosts(board?.id ?? '', { page: 1, size: NOTICE_POST_COUNT })
  if (!board) return null
  const rows = posts.data?.items ?? []
  return (
    <section
      aria-label="게시판 글 안내"
      className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3"
    >
      <p className="text-sm font-semibold text-slate-900">게시판 › {board.name}</p>
      <p className="text-xs text-slate-600">
        글 본문 · 첨부 · 공개 설정은 게시판에서만 고쳐요. 여기서는 보여 줄 게시판과 개수만 정해요.
      </p>
      {posts.isPending ? (
        <div className="h-16 animate-pulse rounded bg-slate-100" aria-label="글 불러오는 중" />
      ) : rows.length === 0 ? (
        <p className="text-xs text-slate-500">아직 글이 없어요.</p>
      ) : (
        <ul className="divide-y divide-slate-200 text-xs">
          {rows.map((post) => (
            <li key={post.id} className="flex items-center gap-2 py-1.5">
              <span className="min-w-0 flex-1 truncate text-slate-900">{post.title}</span>
              <span className="shrink-0 text-slate-500">
                {(post.published_at ?? post.created_at).slice(0, 10)}
              </span>
              <span className="shrink-0 text-slate-500">{STATUS_LABELS[post.status]}</span>
              <a
                className="inline-flex shrink-0 items-center gap-0.5 font-medium text-blue-700 hover:underline"
                href={postEditPath(board.id, post.id)}
                target="_blank"
                rel="noreferrer"
                aria-label={`${post.title} 고치기 (새 탭)`}
              >
                이 글 고치기
                <ExternalLink className="h-3 w-3" aria-hidden />
              </a>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
