import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Link, MemoryRouter, Route, Routes } from 'react-router'
import { BoardPageTitle } from '@/components/boards/BoardPageTitle'

function TestPages() {
  return (
    <MemoryRouter initialEntries={['/boards']}>
      <Link to="/design">디자인으로</Link>
      <Link to="/boards">목록으로</Link>
      <Routes>
        <Route
          path="/boards"
          element={<BoardPageTitle title="게시판 목록" description="게시판 목록 설명" />}
        />
        <Route
          path="/design"
          element={<BoardPageTitle title="디자인" description="디자인 설명" />}
        />
      </Routes>
    </MemoryRouter>
  )
}

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

describe('게시판 제목 도움말', () => {
  it('진입 후 정확히 10초 동안 표시하고 다시 들어오면 새로 표시한다', () => {
    render(<TestPages />)
    expect(screen.getByRole('tooltip')).toHaveTextContent('게시판 목록 설명')
    act(() => vi.advanceTimersByTime(9999))
    expect(screen.getByRole('tooltip')).toBeInTheDocument()
    act(() => vi.advanceTimersByTime(1))
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('link', { name: '디자인으로' }))
    expect(screen.getByRole('tooltip')).toHaveTextContent('디자인 설명')
    act(() => vi.advanceTimersByTime(10_000))
    fireEvent.click(screen.getByRole('link', { name: '목록으로' }))
    expect(screen.getByRole('tooltip')).toHaveTextContent('게시판 목록 설명')
  })

  it('10초 이후에도 호버·포커스로 다시 열고 Escape로 닫을 수 있다', () => {
    render(<TestPages />)
    act(() => vi.advanceTimersByTime(10_000))
    const trigger = screen.getByRole('button', { name: '게시판 목록 도움말' })
    fireEvent.mouseEnter(trigger.parentElement!)
    expect(trigger).toHaveAttribute('aria-describedby', screen.getByRole('tooltip').id)
    fireEvent.mouseLeave(trigger.parentElement!)
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()
    fireEvent.focus(trigger)
    expect(screen.getByRole('tooltip')).toBeInTheDocument()
    fireEvent.keyDown(trigger, { key: 'Escape' })
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()
    fireEvent.blur(trigger)
    fireEvent.focus(trigger)
    expect(screen.getByRole('tooltip')).toBeInTheDocument()
  })

  it('마우스를 올린 동안은 10초 후에도 설명을 읽을 수 있다', () => {
    render(<TestPages />)
    fireEvent.mouseEnter(screen.getByRole('button', { name: '게시판 목록 도움말' }).parentElement!)
    act(() => vi.advanceTimersByTime(10_000))
    expect(screen.getByRole('tooltip')).toBeInTheDocument()
  })
})
