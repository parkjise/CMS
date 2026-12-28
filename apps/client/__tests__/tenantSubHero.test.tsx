import { describe, it, expect } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { subHeroIds } from '@/templates/shared/sub-hero/registry'
import { resolveSubHero } from '@/templates/shared/sub-hero/resolve'
import { TenantSubHero } from '@/templates/shared/sub-hero/TenantSubHero'
import type { PublicSection } from '@/lib/publicSite.types'

function makeSubHeroSection(settings: Array<{ key: string; value: string }>): PublicSection {
  return {
    id: 'sec-subhero-1',
    section_type: 'SUB_HERO',
    label: '서브 히어로',
    display_order: 0,
    is_active: true,
    settings: settings.map((s) => ({
      field_key: s.key,
      field_value: s.value,
      value_type: 'STRING',
    })),
  }
}

describe('공용 Sub Hero 컴포넌트 5종', () => {
  it.each([...subHeroIds])('%s 기본 렌더링 및 데이터 계약 확인', (variant) => {
    const section = makeSubHeroSection([
      { key: 'eyebrow', value: 'ABOUT US' },
      { key: 'display_title', value: 'The Brand Story' },
      { key: 'title', value: '브랜드 소개' },
      { key: 'subtitle', value: '신뢰할 수 있는 파트너십을 구축합니다.' },
      { key: 'image_url', value: 'https://example.com/banner.jpg' },
      { key: 'image_caption', value: '서울 본사 전경' },
      {
        key: 'breadcrumbs',
        value: JSON.stringify([
          { label: '홈', page_key: 'home' },
          { label: '브랜드 소개' },
        ]),
      },
      {
        key: 'tabs',
        value: JSON.stringify([
          { label: '개요', page_key: 'about', active: true },
          { label: '연혁', page_key: 'history' },
        ]),
      },
      { key: 'cta_label', value: '문의하기' },
      { key: 'cta_page_key', value: 'contact' },
    ])

    const { container } = render(
      <TenantSubHero variant={variant} section={section} tenantSlug="myshop" editable={false} />
    )

    expect(container.querySelector(`[data-tenant-sub-hero="${variant}"]`)).toBeTruthy()
    expect(screen.getByRole('heading', { name: '브랜드 소개' })).toBeTruthy()
    expect(screen.getByRole('link', { name: '홈' })).toHaveAttribute('href', '/myshop')
  })

  it('SUBHERO002 서브 탭 전환 및 SUBHERO005 previewQuery/onCustomDomain 링크를 처리한다', () => {
    const section = makeSubHeroSection([
      { key: 'title', value: '지속가능경영' },
      {
        key: 'tabs',
        value: JSON.stringify([
          { label: '보고서', page_key: 'esg', active: true },
          { label: '기후', page_key: 'climate' },
        ]),
      },
      { key: 'cta_label', value: '채용 보기' },
      { key: 'cta_page_key', value: 'careers' },
    ])

    const { rerender } = render(
      <TenantSubHero variant="SUBHERO002" section={section} tenantSlug="myshop" editable={false} />
    )
    const climateTab = screen.getByRole('link', { name: '기후' })
    fireEvent.click(climateTab)
    expect(climateTab).toHaveAttribute('aria-current', 'page')

    rerender(
      <TenantSubHero
        variant="SUBHERO005"
        section={section}
        tenantSlug="myshop"
        editable={false}
        previewQuery="?preview=1"
      />
    )
    expect(screen.getByRole('link', { name: /채용 보기/ })).toHaveAttribute(
      'href',
      '/myshop/preview?preview=1&page=careers'
    )

    const customDomain = resolveSubHero({
      section,
      tenantSlug: 'myshop',
      editable: false,
      onCustomDomain: true,
    })
    expect(customDomain.ctaHref).toBe('/careers')
  })
})
