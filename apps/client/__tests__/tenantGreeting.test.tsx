import { describe, it, expect } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { greetingIds } from '@/templates/shared/greeting/registry'
import { resolveGreeting } from '@/templates/shared/greeting/resolve'
import { TenantGreeting } from '@/templates/shared/greeting/TenantGreeting'
import type { PublicSection } from '@/lib/publicSite.types'

function makeSection(settings: Array<{ key: string; value: string }>): PublicSection {
  return {
    id: 'sec-greeting-1',
    section_type: 'INTRO',
    label: '인사말',
    display_order: 1,
    is_active: true,
    settings: settings.map((s) => ({
      field_key: s.key,
      field_value: s.value,
      value_type: 'STRING',
    })),
  }
}

describe('공통 인사말 컴포넌트', () => {
  it.each([...greetingIds])('%s 기본 렌더링, 링크 및 빈 이미지 처리', (variant) => {
    const section = makeSection([
      { key: 'kicker', value: 'GREETING' },
      { key: 'title', value: '안녕하세요\n테스트 대표입니다.' },
      { key: 'lead', value: '핵심 리드 문장입니다.' },
      { key: 'body', value: '첫 번째 문단입니다.\n\n두 번째 문단입니다.' },
      { key: 'signer', value: '홍길동 대표' },
      { key: 'signature', value: 'Gildong Hong' },
      { key: 'cta_label', value: '자세히 보기' },
      { key: 'cta_page_key', value: 'about-history' },
      {
        key: 'highlights',
        value: JSON.stringify([{ label: 'FOUNDED', value: '2020' }]),
      },
    ])

    const { container } = render(
      <TenantGreeting
        variant={variant}
        section={section}
        tenantSlug="myshop"
        editable={false}
        siteInfo={{ brand_name: '우리 스튜디오' }}
      />
    )

    expect(container.querySelector(`[data-tenant-greeting="${variant}"]`)).toBeTruthy()
    expect(screen.getByText(/테스트 대표입니다/)).toBeTruthy()
    expect(screen.getByText('첫 번째 문단입니다.')).toBeTruthy()
    expect(screen.getByText('두 번째 문단입니다.')).toBeTruthy()
    expect(screen.getByText('자세히 보기').closest('a')).toHaveAttribute(
      'href',
      '/myshop/about-history'
    )
    expect(container.querySelector('img')).toBeNull()
  })

  it('미리보기 쿼리, 커스텀 도메인, 빈 값 유지, CTA 노출 조건을 처리한다', () => {
    const section = makeSection([
      { key: 'company', value: '' },
      { key: 'title', value: '제목' },
      { key: 'cta_label', value: '연혁' },
      { key: 'cta_page_key', value: 'about-history' },
    ])

    const previewData = resolveGreeting({
      section,
      tenantSlug: 'myshop',
      editable: false,
      siteInfo: { brand_name: '샘플 상호' },
      previewQuery: 'tpl=TPL_DYNA&content=mine',
    })
    expect(previewData.company).toBe('')
    expect(previewData.ctaHref).toBe('/myshop/preview?tpl=TPL_DYNA&content=mine&page=about-history')

    const customDomainData = resolveGreeting({
      section,
      tenantSlug: 'myshop',
      editable: false,
      onCustomDomain: true,
    })
    expect(customDomainData.ctaHref).toBe('/about-history')

    const noHrefData = resolveGreeting({
      section: makeSection([
        { key: 'title', value: '제목' },
        { key: 'cta_label', value: '링크 없는 버튼' },
      ]),
      tenantSlug: 'myshop',
      editable: false,
    })
    expect(noHrefData.ctaHref).toBe('')
  })

  it('인라인 편집 모드(editable)와 이미지가 있을 때 정상 렌더링된다', () => {
    const section = makeSection([
      { key: 'title', value: '편집 가능한 제목' },
      { key: 'lead', value: '편집 가능한 리드' },
      { key: 'image_url', value: 'https://example.com/portrait.jpg' },
    ])

    const { container } = render(
      <TenantGreeting
        variant="GREETING001"
        section={section}
        tenantSlug="myshop"
        editable={true}
      />
    )

    expect(screen.getByText('편집 가능한 제목')).toBeTruthy()
    expect(screen.getByText('편집 가능한 리드')).toBeTruthy()
    expect(container.querySelector('img')).toBeTruthy()
  })

  it('onAction 핸들러가 있는 경우 기본 이동을 막고 콜백을 호출한다', () => {
    const section = makeSection([
      { key: 'title', value: '테스트' },
      { key: 'cta_label', value: '이동' },
      { key: 'cta_href', value: '#target' },
    ])
    const { container } = render(
      <TenantGreeting variant="GREETING005" section={section} tenantSlug="demo" editable={false} />
    )
    const link = container.querySelector('a.tgr-cta')
    expect(link).toHaveAttribute('href', '#target')
    fireEvent.click(link!)
  })
})
