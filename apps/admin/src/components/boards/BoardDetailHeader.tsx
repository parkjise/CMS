import { useEffect, type ReactNode } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router'
import { BoardPageTitle } from './BoardPageTitle'
import { BOARD_CONTEXT_KEY, BOARD_SECTION_HELP, BOARD_SECTION_TITLES } from '@/lib/boardWorkspace'
import { useBoards } from '@/hooks/useBoards'

interface BoardDetailHeaderProps {
  boardId: string
  /** 제목 오른쪽 버튼 */
  actions?: ReactNode
}

/** 게시판 상세 위쪽 — 이름과 탭. 기능이 있는 탭만 연다 (게시판 모듈 기획서 4장) */
export function BoardDetailHeader({ boardId, actions }: BoardDetailHeaderProps) {
  const boards = useBoards().data ?? []
  const board = boards.find((b) => b.id === boardId)
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const section = pathname.split('/').at(-1) ?? 'settings'
  const restricted = ['fields', 'categories', 'permissions', 'operation'].includes(section)
  const choices = boards.filter((item) => !restricted || !item.system_key)
  useEffect(() => {
    if (board) {
      try {
        sessionStorage.setItem(BOARD_CONTEXT_KEY, board.id)
      } catch {
        /* Optional preference. */
      }
    }
  }, [board])
  const tabs = [
    { to: 'posts', label: '글 관리' },
    { to: 'settings', label: '기본 정보' },
    // 기본 게시판에는 칸 · 카테고리를 만들 수 없다
    ...(board?.system_key
      ? []
      : [
          { to: 'fields', label: '필드 관리' },
          { to: 'categories', label: '카테고리' },
        ]),
    { to: 'design', label: '게시판 디자인' },
    ...(board?.system_key
      ? []
      : [
          { to: 'permissions', label: '권한' },
          { to: 'operation', label: '운영 설정' },
        ]),
    { to: 'connection', label: '홈페이지 연결' },
  ]

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <BoardPageTitle
          title={BOARD_SECTION_TITLES[section] ?? board?.name ?? '게시판'}
          description={BOARD_SECTION_HELP[section] ?? '게시판의 정보와 운영 설정을 관리하세요.'}
        />
        {actions}
      </div>
      <div className="board-context">
        <label htmlFor="board-context-select">작업 중인 게시판</label>
        <select
          id="board-context-select"
          value={boardId}
          onChange={(event) => navigate(`/admin/boards/${event.target.value}/${section}`)}
        >
          {!board && <option value={boardId}>게시판 선택</option>}
          {choices.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </select>
        {board && <span className="board-code">{board.slug}</span>}
        {board && (
          <span className={`board-status ${board.status === 'ACTIVE' ? 'is-active' : ''}`}>
            {board.status === 'ACTIVE' ? '운영 중' : '비활성'}
          </span>
        )}
      </div>
      <nav
        aria-label="게시판 상세"
        className="flex gap-1 overflow-x-auto border-b border-slate-200"
      >
        {tabs.map(({ to, label }) => (
          <NavLink
            key={to}
            to={`/admin/boards/${boardId}/${to}`}
            className={({ isActive }) =>
              [
                '-mb-px whitespace-nowrap border-b-2 px-3 py-2 text-sm font-medium',
                isActive
                  ? 'border-blue-600 text-blue-700'
                  : 'border-transparent text-slate-500 hover:text-slate-800',
              ].join(' ')
            }
          >
            {label}
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
