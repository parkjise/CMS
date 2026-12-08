import { useEffect, useState } from 'react'
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  FileText,
  HelpCircle,
  Image,
  List,
  Plus,
  Search,
  Settings,
  Trash2,
} from 'lucide-react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import type { Board, BoardType } from '@cms/types'
import { toast } from '@cms/ui'
import { BoardPageTitle } from '@/components/boards/BoardPageTitle'
import { useCanEdit } from '@/hooks/useCanEdit'
import { useBoardLimits, useBoards, useDeleteBoard, useDuplicateBoard } from '@/hooks/useBoards'
import { useSiteMenu } from '@/hooks/useSiteSettings'
import { BOARD_TYPES, boardTypeLabel } from '@/lib/boardLabels'
import { pickErrorMessage } from '@/lib/errorMessages'

const PAGE_SIZE = 10

export function BoardsPage() {
  const boardsQuery = useBoards()
  const limits = useBoardLimits().data
  const isTheme = useSiteMenu().data?.mode === 'theme'
  const canEdit = useCanEdit()
  const duplicate = useDuplicateBoard()
  const remove = useDeleteBoard()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [keyword, setKeyword] = useState('')
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('')
  const [type, setType] = useState('')
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const boards = boardsQuery.data ?? []
  const writeKey = searchParams.get('write')
  const postKey = searchParams.get('post')

  useEffect(() => {
    const target = boardsQuery.data?.find((board) => board.slug === writeKey)
    if (!target) return
    const screen = postKey ? `${encodeURIComponent(postKey)}/edit` : 'new'
    navigate(`/admin/boards/${target.id}/posts/${screen}`, { replace: true })
  }, [boardsQuery.data, writeKey, postKey, navigate])

  const filtered = boards.filter(
    (board) =>
      (!query ||
        [board.name, board.slug].some((value) =>
          value.toLowerCase().includes(query.toLowerCase())
        )) &&
      (!status || board.status === status) &&
      (!type || board.board_type === type)
  )
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const currentPage = Math.min(page, totalPages)
  const visible = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)
  const selectable = visible.filter((board) => !board.system_key)
  const selectedBoards = boards.filter((board) => selected.includes(board.id) && !board.system_key)
  const allChecked =
    selectable.length > 0 && selectable.every((board) => selected.includes(board.id))
  const activeCount = boards.filter((board) => board.status === 'ACTIVE').length
  const resetSelection = () => {
    setSelected([])
    setPage(1)
  }

  const cloneBoard = async (board: Board) => {
    try {
      const copy = await duplicate.mutateAsync(board.id)
      toast.success('게시판 설정을 복제했습니다. 글은 복제되지 않습니다.')
      navigate(`/admin/boards/${copy.id}/settings`)
    } catch (error) {
      toast.error(pickErrorMessage(error, '복제하지 못했습니다.'))
    }
  }
  const trashBoards = async (targets: Board[]) => {
    if (!targets.length) return
    const count = targets.reduce((sum, board) => sum + board.post_count, 0)
    if (
      !window.confirm(
        `${targets.length === 1 ? `‘${targets[0].name}’ 게시판을` : `선택한 게시판 ${targets.length}개를`} 휴지통으로 옮길까요? 글 ${count}개도 함께 보이지 않게 되고 홈페이지 메뉴와 주소에서 빠집니다.`
      )
    )
      return
    setBusy(true)
    const results = await Promise.allSettled(targets.map((board) => remove.mutateAsync(board.id)))
    const failed = targets.filter((_, index) => results[index].status === 'rejected')
    setSelected(failed.map((board) => board.id))
    setBusy(false)
    if (failed.length)
      toast.error(`${failed.length}개 게시판을 옮기지 못했습니다. 다시 시도해 주세요.`)
    else toast.success('휴지통으로 옮겼습니다.')
  }

  return (
    <div className="board-page space-y-6 p-6 md:p-8">
      <header className="board-page-heading">
        <BoardPageTitle
          title="게시판 목록"
          description="사이트의 게시판을 한곳에서 관리하세요. 게시판 이름을 누르면 글 관리로, 설정 아이콘을 누르면 상세 설정으로 이동합니다."
        />
        {canEdit && limits?.can_create && (
          <Link to="/admin/boards/new" className="board-button is-primary">
            <Plus size={16} aria-hidden />
            게시판 만들기
          </Link>
        )}
      </header>
      {canEdit && limits && !limits.can_create && (
        <p className="board-info">
          {limits.reason}{' '}
          <Link to="/admin/billing" className="font-medium underline">
            요금제 보기
          </Link>
        </p>
      )}
      <div className="board-stats">
        {[
          { title: '전체 게시판', value: boards.length, icon: List, tone: 'indigo' },
          { title: '운영 중', value: activeCount, icon: Check, tone: 'green' },
          {
            title: '전체 게시글',
            value: boards.reduce((sum, board) => sum + board.post_count, 0),
            icon: FileText,
            tone: 'indigo',
          },
          {
            title: '비활성 게시판',
            value: boards.length - activeCount,
            icon: Settings,
            tone: 'amber',
          },
        ].map(({ title, value, icon: Icon, tone }) => (
          <div className="board-stat" key={title}>
            <span>{title}</span>
            <div className={`board-stat-icon ${tone}`}>
              <Icon size={18} aria-hidden />
            </div>
            <strong>
              {boardsQuery.isLoading ? '—' : value.toLocaleString()}
              <small>개</small>
            </strong>
          </div>
        ))}
      </div>
      <section className="board-list-card" aria-label="게시판 목록">
        <div className="board-list-tabs" role="group" aria-label="운영 상태 필터">
          {[
            ['', '전체 게시판', boards.length],
            ['ACTIVE', '운영 중', activeCount],
            ['INACTIVE', '비활성', boards.length - activeCount],
          ].map(([value, label, count]) => (
            <button
              type="button"
              key={value}
              className={status === value ? 'is-active' : ''}
              aria-pressed={status === value}
              onClick={() => {
                setStatus(String(value))
                resetSelection()
              }}
            >
              {label}
              <span>{count}</span>
            </button>
          ))}
        </div>
        <div className="board-list-toolbar">
          <form
            role="search"
            className="board-search-form"
            onSubmit={(event) => {
              event.preventDefault()
              setQuery(keyword.trim())
              resetSelection()
            }}
          >
            <label className="board-search">
              <Search size={16} aria-hidden />
              <span className="sr-only">게시판 이름 또는 코드 검색</span>
              <input
                value={keyword}
                onChange={(event) => setKeyword(event.target.value)}
                placeholder="게시판 이름 또는 코드 검색"
              />
            </label>
            <button type="submit" className="board-button">
              검색
            </button>
          </form>
          <label className="sr-only" htmlFor="board-type-filter">
            게시판 유형
          </label>
          <select
            id="board-type-filter"
            className="board-filter"
            value={type}
            onChange={(event) => {
              setType(event.target.value)
              resetSelection()
            }}
          >
            <option value="">모든 유형</option>
            {BOARD_TYPES.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
          {canEdit && (
            <button
              type="button"
              className="board-button is-danger ml-auto"
              disabled={busy || !selectedBoards.length}
              onClick={() => void trashBoards(selectedBoards)}
            >
              <Trash2 size={15} aria-hidden />
              휴지통 이동{selectedBoards.length ? ` (${selectedBoards.length})` : ''}
            </button>
          )}
        </div>
        {boardsQuery.isLoading && (
          <div className="h-48 animate-pulse bg-slate-50" aria-label="게시판 불러오는 중" />
        )}
        {boardsQuery.isError && (
          <p className="p-8 text-sm text-red-600">게시판을 불러오지 못했습니다.</p>
        )}
        {boardsQuery.isSuccess && (
          <>
            <div className="board-table-scroll">
              <table className="board-table">
                <thead>
                  <tr>
                    {canEdit && (
                      <th>
                        <input
                          type="checkbox"
                          aria-label="현재 페이지 게시판 모두 선택"
                          disabled={!selectable.length || busy}
                          checked={allChecked}
                          onChange={(event) =>
                            setSelected(
                              event.target.checked
                                ? [
                                    ...new Set([
                                      ...selected,
                                      ...selectable.map((board) => board.id),
                                    ]),
                                  ]
                                : selected.filter(
                                    (id) => !selectable.some((board) => board.id === id)
                                  )
                            )
                          }
                        />
                      </th>
                    )}
                    <th>게시판 이름 / 코드</th>
                    <th>유형</th>
                    <th>게시글 수</th>
                    <th>운영 상태</th>
                    <th>관리</th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((board) => {
                    const Icon =
                      board.board_type === 'GALLERY'
                        ? Image
                        : board.board_type === 'FAQ'
                          ? HelpCircle
                          : FileText
                    return (
                      <tr key={board.id}>
                        {canEdit && (
                          <td>
                            <input
                              type="checkbox"
                              aria-label={`${board.name} 선택`}
                              title={
                                board.system_key ? '기본 게시판은 삭제할 수 없습니다.' : undefined
                              }
                              disabled={!!board.system_key || busy}
                              checked={selected.includes(board.id)}
                              onChange={(event) =>
                                setSelected(
                                  event.target.checked
                                    ? [...selected, board.id]
                                    : selected.filter((id) => id !== board.id)
                                )
                              }
                            />
                          </td>
                        )}
                        <td>
                          <div className="board-name-cell">
                            <span
                              className={`board-type-icon type-${board.board_type.toLowerCase()}`}
                            >
                              <Icon size={18} aria-hidden />
                            </span>
                            <div>
                              <Link
                                to={`/admin/boards/${board.id}/posts`}
                                className="board-name"
                                aria-label={`${board.name} 글 ${board.post_count.toLocaleString()}개`}
                              >
                                {board.name}
                                <span className="sr-only">
                                  {' '}
                                  글 {board.post_count.toLocaleString()}개
                                </span>
                              </Link>
                              <span className="board-code">{board.slug}</span>
                              {isTheme && board.system_key !== null && (
                                <span className="mt-1 block text-xs text-amber-700">
                                  지금 템플릿에는 표시되지 않습니다
                                </span>
                              )}
                            </div>
                          </div>
                        </td>
                        <td>
                          <span className="board-type-tag">
                            {boardTypeLabel(board.board_type as BoardType)}
                          </span>
                        </td>
                        <td>
                          <Link to={`/admin/boards/${board.id}/posts`} className="board-post-count">
                            글 {board.post_count.toLocaleString()}개
                          </Link>
                        </td>
                        <td>
                          <span
                            className={`board-status ${board.status === 'ACTIVE' ? 'is-active' : ''}`}
                          >
                            {board.status === 'ACTIVE' ? '운영 중' : '비활성'}
                          </span>
                        </td>
                        <td>
                          <div className="board-row-actions">
                            <Link
                              to={`/admin/boards/${board.id}/settings`}
                              aria-label={`${board.name} 설정`}
                              title="상세 설정"
                            >
                              <Settings size={16} aria-hidden />
                            </Link>
                            {canEdit && (
                              <>
                                <button
                                  type="button"
                                  disabled={duplicate.isPending}
                                  onClick={() => void cloneBoard(board)}
                                  aria-label={`${board.name} 복제`}
                                  title="복제"
                                >
                                  <Copy size={16} aria-hidden />
                                </button>
                                {!board.system_key && (
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => void trashBoards([board])}
                                    aria-label={`${board.name} 휴지통 이동`}
                                    title="휴지통 이동"
                                  >
                                    <Trash2 size={16} aria-hidden />
                                  </button>
                                )}
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            {!filtered.length && (
              <div className="board-empty">
                <Search size={26} aria-hidden />
                <h2>{boards.length ? '검색 결과가 없습니다.' : '아직 게시판이 없습니다.'}</h2>
                <p>
                  {boards.length
                    ? '검색어나 필터를 바꿔 다시 확인해 주세요.'
                    : '첫 번째 게시판을 만들어 사이트의 소식을 전해 보세요.'}
                </p>
                {boards.length > 0 && (
                  <button
                    type="button"
                    className="board-button"
                    onClick={() => {
                      setQuery('')
                      setKeyword('')
                      setType('')
                      setStatus('')
                      resetSelection()
                    }}
                  >
                    필터 초기화
                  </button>
                )}
              </div>
            )}
            <footer className="board-table-footer">
              <span>
                총 <strong>{filtered.length}</strong>개 게시판
              </span>
              <nav aria-label="게시판 페이지 이동">
                <button
                  type="button"
                  disabled={currentPage <= 1}
                  aria-label="이전 페이지"
                  onClick={() => {
                    setPage(currentPage - 1)
                    setSelected([])
                  }}
                >
                  <ChevronLeft size={14} aria-hidden />
                </button>
                <span aria-current="page">{currentPage}</span>
                <button
                  type="button"
                  disabled={currentPage >= totalPages}
                  aria-label="다음 페이지"
                  onClick={() => {
                    setPage(currentPage + 1)
                    setSelected([])
                  }}
                >
                  <ChevronRight size={14} aria-hidden />
                </button>
              </nav>
            </footer>
          </>
        )}
      </section>
      <div className="board-help-strip">
        <HelpCircle size={17} aria-hidden />
        <p>
          <strong>게시판과 게시글은 다르게 관리해요.</strong> 게시판 설정은 관리 아이콘을, 글 작성과
          수정은 게시판 이름을 눌러 주세요.
        </p>
        <Link to="/admin/posts">전체 게시글 →</Link>
      </div>
      <div className="board-help-strip">
        <Trash2 size={17} aria-hidden />
        <p>삭제한 게시판과 게시글은 휴지통에서 복원할 수 있어요.</p>
        <Link to="/admin/boards/trash">휴지통 보기 →</Link>
      </div>
    </div>
  )
}
