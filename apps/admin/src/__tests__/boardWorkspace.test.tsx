import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useParams } from 'react-router'
import { BoardWorkspacePage } from '@/components/boards/BoardWorkspacePage'
import { BOARD_CONTEXT_KEY, type BoardSection } from '@/lib/boardWorkspace'

const { query } = vi.hoisted(() => ({ query: vi.fn() }))
vi.mock('@/hooks/useBoards', () => ({ useBoards: query }))
const boards = [
  { id: 'notice', system_key: 'notice' },
  { id: 'first', system_key: null },
  { id: 'second', system_key: null },
]
function Target() {
  return <div>{useParams().boardId}</div>
}
function show(section: BoardSection) {
  return render(
    <MemoryRouter initialEntries={[`/admin/boards/${section}`]}>
      <Routes>
        <Route
          path={`/admin/boards/${section}`}
          element={<BoardWorkspacePage section={section} />}
        />
        <Route path="/admin/boards/:boardId/:section" element={<Target />} />
      </Routes>
    </MemoryRouter>
  )
}
beforeEach(() => {
  sessionStorage.clear()
  query.mockReturnValue({ data: boards, isSuccess: true })
})

describe('게시판 하위 메뉴 연결', () => {
  it('선택한 게시판 컨텍스트를 유지한다', () => {
    sessionStorage.setItem(BOARD_CONTEXT_KEY, 'second')
    show('design')
    expect(screen.getByText('second')).toBeInTheDocument()
  })
  it('기본 게시판이 지원하지 않는 필드 화면은 다른 게시판으로 연결한다', () => {
    sessionStorage.setItem(BOARD_CONTEXT_KEY, 'notice')
    show('fields')
    expect(screen.getByText('first')).toBeInTheDocument()
  })
  it('삭제되었거나 다른 사이트의 게시판 ID는 현재 사이트의 게시판으로 대체한다', () => {
    sessionStorage.setItem(BOARD_CONTEXT_KEY, 'removed-board')
    show('design')
    expect(screen.getByText('notice')).toBeInTheDocument()
  })
  it('대상 게시판이 없으면 빈 상태와 목록 이동을 제공한다', () => {
    query.mockReturnValue({ data: [], isSuccess: true })
    show('permissions')
    expect(screen.getByText('설정할 게시판이 없습니다.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '게시판 목록' })).toHaveAttribute(
      'href',
      '/admin/boards'
    )
  })
})
