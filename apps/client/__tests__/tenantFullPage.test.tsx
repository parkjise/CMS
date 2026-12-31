import { describe, it, expect } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { TenantFullPage } from '@/templates/shared/fullpage/TenantFullPage'
import type { PublicSite } from '@/lib/publicSite.types'

const MOCK_SITE: PublicSite = {
  id: 'site-1',
  slug: 'novabio',
  name: 'NovaBio',
  template_code: 'TPL_LUMA',
  theme: {},
  site_info: {},
  pages: [],
} as unknown as PublicSite

describe('FULLPAGE001 전체페이지 컴포넌트', () => {
  it('전체 섹션 렌더링, 히어로 슬라이드·진단기술·언어·패밀리사이트 인터랙션 및 CMS 링크를 처리한다', () => {
    const { container } = render(
      <TenantFullPage
        site={MOCK_SITE}
        tenantSlug="novabio"
        pageKey="home"
        sections={[]}
        siteInfo={{ company_name: '노바바이오', address: '서울 마곡 R&D', phone: '02-1234-5678' }}
        preview={false}
      />
    )

    expect(container.querySelector('[data-template-fullpage="FULLPAGE001"]')).toBeTruthy()
    expect(screen.getByRole('link', { name: '회사소개' })).toHaveAttribute('href', '/novabio/about')
    expect(screen.getByRole('link', { name: /고객문의/ })).toHaveAttribute('href', '/novabio/contact')

    const slide2Btn = screen.getByRole('button', { name: /02 CONNECTING DIAGNOSTICS/ })
    fireEvent.click(slide2Btn)
    expect(slide2Btn).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByText('Precision Biosensor & Molecular Platform')).toBeTruthy()

    const tech2Btn = screen.getByRole('button', { name: /분자진단/ })
    fireEvent.click(tech2Btn)
    expect(tech2Btn).toHaveAttribute('aria-pressed', 'true')

    const enBtn = screen.getByRole('button', { name: 'EN' })
    fireEvent.click(enBtn)
    expect(enBtn).toHaveAttribute('aria-pressed', 'true')

    fireEvent.click(screen.getByRole('button', { name: /패밀리사이트 바로가기/ }))
    expect(screen.getByRole('link', { name: '글로벌 파트너 포털' })).toHaveAttribute(
      'href',
      '/novabio/contact'
    )
  })
})
