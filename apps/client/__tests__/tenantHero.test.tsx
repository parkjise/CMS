import { describe, it, expect } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { heroIds } from '@/templates/shared/hero/registry'
import { resolveHero } from '@/templates/shared/hero/resolve'
import { TenantHero } from '@/templates/shared/hero/TenantHero'
import type { PublicSection } from '@/lib/publicSite.types'

function makeHeroSection(settings: Array<{ key: string; value: string }>): PublicSection {
  return {
    id: 'sec-hero-1',
    section_type: 'HERO_SLIDER',
    label: '메인 비주얼',
    display_order: 0,
    is_active: true,
    settings: settings.map((s) => ({
      field_key: s.key,
      field_value: s.value,
      value_type: 'STRING',
    })),
  }
}

describe('공통 메인 히어로 컴포넌트', () => {
  it.each([...heroIds])('%s 기본 렌더링, 링크 및 빈 이미지 처리', (variant) => {
    const section = makeHeroSection([
      { key: 'kicker', value: 'MAIN HERO' },
      { key: 'title', value: '미래를 여는 기술' },
      { key: 'subtitle', value: '신뢰할 수 있는 파트너십을 제공합니다.' },
      { key: 'cta_label', value: '소개 보기' },
      { key: 'cta_page_key', value: 'about' },
      { key: 'secondary_label', value: '문의하기' },
      { key: 'secondary_page_key', value: 'contact' },
      { key: 'announcement_label', value: '신규 기능 출시' },
      { key: 'announcement_page_key', value: 'notice' },
      { key: 'stats', value: JSON.stringify([{ label: '고객사', value: '500+' }]) },
    ])

    const { container } = render(
      <TenantHero variant={variant} section={section} tenantSlug="myshop" editable={false} />
    )

    expect(container.querySelector(`[data-tenant-hero="${variant}"]`)).toBeTruthy()
    expect(screen.getByText('미래를 여는 기술')).toBeTruthy()
    expect(screen.getByText('소개 보기').closest('a')).toHaveAttribute('href', '/myshop/about')
  })

  it('슬라이드 배열 전환, 미리보기 쿼리, 커스텀 도메인을 처리한다', () => {
    const section = makeHeroSection([
      {
        key: 'slides',
        value: JSON.stringify([
          { title: '첫 번째 슬라이드', copy_primary: 'SLIDE 1', cta_label: '이동', cta_href: '#s1' },
          { title: '두 번째 슬라이드', copy_primary: 'SLIDE 2', cta_label: '이동2', cta_href: '#s2' },
        ]),
      },
      { key: 'cta_label', value: '안내' },
      { key: 'cta_page_key', value: 'about' },
    ])

    const previewData = resolveHero({
      section,
      tenantSlug: 'myshop',
      editable: false,
      previewQuery: 'tpl=TPL_DYNA&content=mine',
    })
    expect(previewData.ctaHref).toBe('/myshop/preview?tpl=TPL_DYNA&content=mine&page=about')
    expect(previewData.slides).toHaveLength(2)

    const customDomain = resolveHero({
      section,
      tenantSlug: 'myshop',
      editable: false,
      onCustomDomain: true,
    })
    expect(customDomain.ctaHref).toBe('/about')

    render(<TenantHero variant="HERO002" section={section} tenantSlug="myshop" editable={false} />)
    expect(screen.getByRole('heading', { name: '첫 번째 슬라이드' })).toBeTruthy()
    fireEvent.click(screen.getByLabelText('다음 슬라이드'))
    expect(screen.getByRole('heading', { name: '두 번째 슬라이드' })).toBeTruthy()
  })

  it('인라인 편집 모드(editable)를 지원한다', () => {
    const section = makeHeroSection([
      { key: 'title', value: '편집 가능한 히어로 제목' },
      { key: 'subtitle', value: '편집 가능한 부제목' },
      { key: 'image_url', value: 'https://example.com/hero.jpg' },
    ])

    const { container } = render(
      <TenantHero variant="HERO001" section={section} tenantSlug="myshop" editable={true} />
    )
    expect(screen.getByText('편집 가능한 히어로 제목')).toBeTruthy()
    expect(screen.getByText('편집 가능한 부제목')).toBeTruthy()
    expect(container.querySelector('img')).toBeTruthy()
  })
})
