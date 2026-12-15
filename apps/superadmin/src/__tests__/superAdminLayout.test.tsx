import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { SuperAdminLayout } from '@/components/layout/SuperAdminLayout'

const setup = () => {
  const router = createMemoryRouter(
    [
      {
        element: <SuperAdminLayout />,
        children: [
          { path: '/tenants', element: <p>테넌트 화면</p> },
          { path: '/announcements', element: <p>공지 화면</p> },
        ],
      },
    ],
    { initialEntries: ['/tenants'] },
  )
  render(<RouterProvider router={router} />)
}

const menu = () => document.getElementById('super-admin-menu') as HTMLElement

describe('슈퍼 어드민 좁은 화면 메뉴 (T-320)', () => {
  it('처음엔 접혀 있고 [메뉴 열기] 로 연다', async () => {
    setup()
    const open = screen.getByRole('button', { name: '메뉴 열기' })
    expect(open).toHaveAttribute('aria-expanded', 'false')
    expect(menu()).toHaveClass('-translate-x-full')
    await userEvent.click(open)
    expect(open).toHaveAttribute('aria-expanded', 'true')
    expect(menu()).toHaveClass('translate-x-0')
  })

  it('메뉴에서 화면을 고르면 이동하고 접힌다', async () => {
    setup()
    await userEvent.click(screen.getByRole('button', { name: '메뉴 열기' }))
    await userEvent.click(screen.getByRole('link', { name: /공지 관리/ }))
    expect(screen.getByText('공지 화면')).toBeInTheDocument()
    expect(menu()).toHaveClass('-translate-x-full')
  })

  it('Esc · [메뉴 닫기] 로 닫는다', async () => {
    setup()
    await userEvent.click(screen.getByRole('button', { name: '메뉴 열기' }))
    await userEvent.keyboard('{Escape}')
    expect(menu()).toHaveClass('-translate-x-full')
    await userEvent.click(screen.getByRole('button', { name: '메뉴 열기' }))
    await userEvent.click(screen.getByRole('button', { name: '메뉴 닫기' }))
    expect(menu()).toHaveClass('-translate-x-full')
  })
})
