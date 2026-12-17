import { describe, expect, it, vi } from 'vitest'
import { render } from '@testing-library/react'
import { LoginForm } from '@/components/auth/LoginForm'

vi.mock('@/lib/authStore', () => ({
  useClientAuthStore: (pick: (s: { login: () => Promise<void> }) => unknown) =>
    pick({ login: vi.fn() }),
}))

// 관리자 로그인 폼 준비 표시 (T-315) — E2E 가 화면이 작동한 뒤에 입력하도록
describe('LoginForm 준비 표시', () => {
  it('그려진 뒤 form 에 data-ready 가 붙는다', () => {
    const { container } = render(<LoginForm tenantSlug="clinic" />)
    expect(container.querySelector('form')).toHaveAttribute('data-ready', 'true')
  })
})
