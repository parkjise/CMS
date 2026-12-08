import { Navigate, Link } from 'react-router'
import { useBoards } from '@/hooks/useBoards'
import { BoardPageTitle } from './BoardPageTitle'

import {
  BOARD_CONTEXT_KEY,
  BOARD_SECTION_HELP,
  BOARD_SECTION_TITLES,
  type BoardSection,
} from '@/lib/boardWorkspace'

/** Global sidebar entries resolve to an existing board-specific screen. */
export function BoardWorkspacePage({ section }: { section: BoardSection }) {
  const query = useBoards()
  const boards =
    query.data?.filter((board) =>
      ['fields', 'categories', 'permissions', 'operation'].includes(section)
        ? !board.system_key
        : true
    ) ?? []
  let previous: string | null = null
  try {
    previous = sessionStorage.getItem(BOARD_CONTEXT_KEY)
  } catch {
    /* Storage may be unavailable. */
  }
  const board = boards.find((item) => item.id === previous) ?? boards[0]
  if (board) return <Navigate to={`/admin/boards/${board.id}/${section}`} replace />
  return (
    <div className="board-page space-y-6 p-6 md:p-8">
      <BoardPageTitle
        title={BOARD_SECTION_TITLES[section]}
        description={BOARD_SECTION_HELP[section]}
      />
      {query.isLoading && <div className="h-40 animate-pulse rounded-xl bg-slate-100" />}
      {query.isError && <p className="text-sm text-red-600">게시판을 불러오지 못했습니다.</p>}
      {query.isSuccess && (
        <div className="board-empty">
          <h2>설정할 게시판이 없습니다.</h2>
          <p>게시판 목록에서 사용할 게시판을 확인해 주세요.</p>
          <Link to="/admin/boards" className="board-button">
            게시판 목록
          </Link>
        </div>
      )}
    </div>
  )
}
