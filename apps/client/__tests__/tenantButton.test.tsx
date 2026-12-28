import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { buttonIds } from '@/templates/shared/button/registry'
import { SharedButton, TenantButton } from '@/templates/shared/button/Button'

describe('공용 버튼 컴포넌트 10종', () => {
  it.each([...buttonIds])('%s 기본 렌더링, 크기, 선택, 로딩 및 비활성 상태를 처리한다', (variant) => {
    const onClick = vi.fn()
    const { rerender, container } = render(
      <SharedButton variant={variant} label="확인하기" size="lg" selected onClick={onClick} />
    )

    const btn = container.querySelector(`[data-tenant-button="${variant}"]`) as HTMLButtonElement
    expect(btn).toBeTruthy()
    expect(btn).toHaveAttribute('data-size', 'lg')
    expect(btn).toHaveAttribute('aria-pressed', 'true')

    fireEvent.click(btn)
    expect(onClick).toHaveBeenCalledTimes(1)

    rerender(<SharedButton variant={variant} label="확인하기" loading />)
    expect(screen.getByRole('button', { name: /확인하기/ })).toBeDisabled()
    expect(screen.getByRole('button', { name: /확인하기/ })).toHaveAttribute('aria-busy', 'true')
  })

  it('TenantButton은 pageHref로 링크를 생성한다', () => {
    render(
      <TenantButton
        variant="BUTTON001"
        label="문의하기"
        tenantSlug="myshop"
        pageKey="contact"
        previewQuery="?preview=1"
      />
    )
    expect(screen.getByRole('link', { name: /문의하기/ })).toHaveAttribute(
      'href',
      '/myshop/preview?preview=1&page=contact'
    )
  })
})
