import { describe, expect, it } from 'vitest'
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { useBackState } from '@/hooks/useBackState'

const List = () => {
  const [q, setQ] = useBackState('test:q', '')
  return <input aria-label="검색" value={q} onChange={(e) => setQ(e.target.value)} />
}

const setup = () => {
  const router = createMemoryRouter(
    [
      { path: '/list', element: <List /> },
      { path: '/detail', element: <p>상세</p> },
    ],
    { initialEntries: ['/list'] },
  )
  render(<RouterProvider router={router} />)
  return router
}

describe('useBackState — 목록 이어 보기 (T-319a)', () => {
  it('글을 열었다가 뒤로 오면 검색어가 그대로', async () => {
    const user = userEvent.setup()
    const router = setup()
    await user.type(screen.getByRole('textbox', { name: '검색' }), '주차장')
    await act(() => router.navigate('/detail'))
    expect(screen.getByText('상세')).toBeInTheDocument()
    await act(() => router.navigate(-1))
    expect(screen.getByRole('textbox', { name: '검색' })).toHaveValue('주차장')
  })

  it('메뉴로 새로 들어오면 처음 상태', async () => {
    const user = userEvent.setup()
    const router = setup()
    await user.type(screen.getByRole('textbox', { name: '검색' }), '주차장')
    await act(() => router.navigate('/detail'))
    await act(() => router.navigate('/list'))
    expect(screen.getByRole('textbox', { name: '검색' })).toHaveValue('')
  })
})
