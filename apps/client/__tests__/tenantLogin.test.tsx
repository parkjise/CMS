import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { loginIds, isLoginId } from '@/templates/shared/login/registry'
import { DemoLogin } from '@/templates/shared/login/DemoLogin'
import { TenantLogin } from '@/templates/shared/login/TenantLogin'
import { CodeTemplateRenderer } from '@/templates/CodeTemplateRenderer'
import { findCodeTemplate } from '@/templates/registry'
import type { PublicSite } from '@/lib/publicSite.types'

vi.mock('next/navigation', () => ({ useRouter: () => ({ replace: vi.fn() }) }))
vi.mock('@/components/member/SocialButtons', () => ({ default: () => null }))

const site: PublicSite = {
  tenant: {
    id: '1',
    name: '우리 상점',
    slug: 'shop',
    template_type: 'COMPANY',
    plan_type: 'BASIC',
    custom_domain: null,
  },
  sections: [],
  seo_settings: null,
  sns_settings: null,
  template: null,
  member: { enabled: true, reservations: false, social_login: false },
}
describe('테넌트 로그인 화면', () => {
  it.each(loginIds)('%s 인증 폼과 계정 링크를 연결한다', (variant) => {
    const { container } = render(
      <QueryClientProvider client={new QueryClient()}>
        <TenantLogin variant={variant} tenantSlug="shop" brand="우리 상점" next="/shop/news" />
      </QueryClientProvider>
    )
    expect(container.querySelector('[data-login]')).toHaveAttribute('data-login', variant)
    expect(screen.getByText('우리 상점')).toBeVisible()
    const password = screen.getByLabelText('비밀번호')
    expect(password).toHaveAttribute('type', 'password')
    fireEvent.click(screen.getByRole('button', { name: '비밀번호 보기' }))
    expect(password).toHaveAttribute('type', 'text')
    expect(screen.getByText('회원가입')).toHaveAttribute(
      'href',
      '/shop/member/join?next=%2Fshop%2Fnews'
    )
    expect(screen.getByText('비밀번호 찾기')).toHaveAttribute('href', '/shop/member/find-password')
  })
  it('고객 도메인에서는 슬러그를 제외한다', () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <TenantLogin
          variant="LOGIN001"
          tenantSlug="shop"
          brand="우리 상점"
          logoUrl="/shop.png"
          onCustomDomain
        />
      </QueryClientProvider>
    )
    expect(screen.getByAltText('우리 상점')).toHaveAttribute(
      'src',
      expect.stringContaining('url=%2Fshop.png')
    )
    expect(screen.getByText('이메일 찾기')).toHaveAttribute('href', '/member/find-email')
  })
  it('비교실에서 인증 없이 입력을 검증한다', async () => {
    expect(isLoginId('LOGIN006')).toBe(false)
    render(<DemoLogin variant="LOGIN002" brand="샘플" />)
    fireEvent.click(screen.getByRole('button', { name: '로그인' }))
    expect(await screen.findAllByRole('alert')).toHaveLength(2)
    expect(screen.queryByRole('link')).toBeNull()
  })
  it.each(['sample', 'tenant'] as const)('미리보기 %s 콘텐츠를 사용한다', async (contentSource) => {
    const entry = findCodeTemplate('luma')!
    const { container } = render(
      await CodeTemplateRenderer({
        site,
        entry,
        contentSource,
        preview: true,
        tenantSlug: 'shop',
        pageKey: 'home',
        loginVariant: 'LOGIN003',
      })
    )
    expect(container.querySelector('[data-login]')).toHaveAttribute('data-login', 'LOGIN003')
    expect(screen.getByRole('note')).toHaveTextContent('미리보기')
    if (contentSource === 'tenant')
      expect(container.querySelector('.ls-brand')).toHaveTextContent('우리 상점')
  })
})
