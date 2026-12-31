import { describe, it, expect } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { sectionIds } from '@/templates/shared/sections/registry'
import { resolveSharedSection } from '@/templates/shared/sections/resolve'
import { TenantSection } from '@/templates/shared/sections/TenantSection'
import type { PublicSection } from '@/lib/publicSite.types'

function makeSection(settings: Array<{ key: string; value: string }>): PublicSection {
  return {
    id: 'sec-shared-1',
    section_type: 'FEATURE_SECTION',
    label: '공용 섹션',
    display_order: 1,
    is_active: true,
    settings: settings.map((s) => ({
      field_key: s.key,
      field_value: s.value,
      value_type: 'STRING',
    })),
  }
}

const SAMPLE_ITEMS = [
  {
    id: 'item-1',
    category: '의료',
    kicker: 'FIRST',
    title: '첫 번째 핵심 항목',
    description: '첫 번째 상세 설명입니다.',
    value: '99.9%',
    image_url: 'https://example.com/1.jpg',
    cta_label: '자세히 보기',
    cta_page_key: 'about',
  },
  {
    id: 'item-2',
    category: '기술',
    kicker: 'SECOND',
    title: '두 번째 핵심 항목',
    description: '두 번째 상세 설명입니다.',
    value: '135+',
    image_url: 'https://example.com/2.jpg',
    cta_label: '문의하기',
    cta_page_key: 'contact',
  },
]

describe('공용 비히어로 메인 섹션 컴포넌트', () => {
  it.each([...sectionIds])('%s 기본 렌더링 및 속성 확인', (variant) => {
    const section = makeSection([
      { key: 'kicker', value: 'CORE SECTION' },
      { key: 'title', value: '핵심 가치와 기술력' },
      { key: 'subtitle', value: '실제 서비스 구조를 반영한 섹션입니다.' },
      { key: 'items', value: JSON.stringify(SAMPLE_ITEMS) },
    ])

    const { container } = render(
      <TenantSection variant={variant} section={section} tenantSlug="myshop" editable={false} />
    )

    expect(container.querySelector(`[data-tenant-section="${variant}"]`)).toBeTruthy()
    expect(screen.getByRole('region', { name: '핵심 가치와 기술력' })).toBeTruthy()
    expect(screen.getAllByText('첫 번째 핵심 항목').length).toBeGreaterThan(0)
  })

  it('SECTION001: 카드 선택 시 활성 상태와 비주얼 이미지가 전환된다', () => {
    const section = makeSection([
      { key: 'title', value: '진료 기준' },
      { key: 'items', value: JSON.stringify(SAMPLE_ITEMS) },
    ])
    render(
      <TenantSection variant="SECTION001" section={section} tenantSlug="myshop" editable={false} />
    )

    const btn2 = screen.getByRole('button', { name: /두 번째 핵심 항목/ })
    fireEvent.click(btn2)
    expect(btn2).toHaveAttribute('aria-pressed', 'true')
  })

  it('SECTION002: 아코디언 패널 클릭 시 해당 패널이 확장되고 설명이 표시된다', () => {
    const section = makeSection([
      { key: 'title', value: '주요 서비스' },
      { key: 'items', value: JSON.stringify(SAMPLE_ITEMS) },
    ])
    render(
      <TenantSection variant="SECTION002" section={section} tenantSlug="myshop" editable={false} />
    )

    expect(screen.queryByText('두 번째 상세 설명입니다.')).toBeNull()
    const panel2 = screen.getByRole('button', { name: /두 번째 핵심 항목/ })
    fireEvent.click(panel2)
    expect(panel2).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByText('두 번째 상세 설명입니다.')).toBeTruthy()
  })

  it('SECTION003: 카테고리 필터링 및 상세 모달 열기/닫기가 동작한다', () => {
    const section = makeSection([
      { key: 'title', value: '프로젝트' },
      { key: 'items', value: JSON.stringify(SAMPLE_ITEMS) },
    ])
    render(
      <TenantSection variant="SECTION003" section={section} tenantSlug="myshop" editable={false} />
    )

    fireEvent.click(screen.getByRole('button', { name: '기술' }))
    expect(screen.queryByText('첫 번째 핵심 항목')).toBeNull()
    const card2 = screen.getByRole('button', { name: /두 번째 핵심 항목/ })
    fireEvent.click(card2)
    expect(screen.getByRole('dialog')).toBeTruthy()
    expect(screen.getByText('두 번째 상세 설명입니다.')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: '닫기' }))
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('SECTION004 & SECTION005: 워크플로우 단계 선택, 통계 셀 선택 및 링크/미리보기 쿼리 처리', () => {
    const section = makeSection([
      { key: 'title', value: '워크플로우 및 지표' },
      { key: 'items', value: JSON.stringify(SAMPLE_ITEMS) },
    ])

    const { rerender } = render(
      <TenantSection variant="SECTION004" section={section} tenantSlug="myshop" editable={false} />
    )
    const step2 = screen.getByRole('button', { name: /STEP 02/ })
    fireEvent.click(step2)
    expect(step2).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByText('두 번째 상세 설명입니다.')).toBeTruthy()

    rerender(
      <TenantSection
        variant="SECTION005"
        section={section}
        tenantSlug="myshop"
        editable={false}
        previewQuery="?preview=1"
      />
    )
    const stat2 = screen.getByRole('button', { name: /135\+/ })
    fireEvent.click(stat2)
    expect(stat2).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('link', { name: /문의하기/ })).toHaveAttribute(
      'href',
      '/myshop/preview?preview=1&page=contact'
    )

    const customDomain = resolveSharedSection({
      section,
      tenantSlug: 'myshop',
      editable: false,
      onCustomDomain: true,
    })
    expect(customDomain.items[0]?.ctaHref).toBe('/about')
  })
})

describe('거인소프트 메인 콘텐츠', () => {
  const props = { tenantSlug: 'office', editable: false }
  const data = (variant: string, items: unknown[] = SAMPLE_ITEMS) =>
    makeSection([
      { key: 'section_variant', value: variant },
      { key: 'title', value: '사업 영역' },
      { key: 'items', value: JSON.stringify(items) },
    ])
  it('제품 이동과 사용자 도메인 링크', () => {
    render(<TenantSection {...props} section={data('SECTION011')} onCustomDomain />)
    expect(screen.getByRole('link')).toHaveAttribute('href', '/about')
    fireEvent.click(screen.getByLabelText('다음 항목'))
    expect(screen.getByText('두 번째 핵심 항목')).toBeVisible()
    expect(screen.getByRole('link')).toHaveAttribute('href', '/contact')
  })
  it('미디어룸 항목에서 분류를 추출한다', () => {
    render(<TenantSection {...props} section={data('SECTION015')} />)
    fireEvent.click(screen.getByRole('button', { name: '기술' }))
    expect(screen.queryByText('첫 번째 핵심 항목')).toBeNull()
    expect(screen.getByText('두 번째 핵심 항목')).toBeVisible()
  })
  it.each(['SECTION016', 'SECTION018', 'SECTION019'])('%s 선택에 맞춰 설명을 바꾼다', (variant) => {
    render(<TenantSection {...props} section={data(variant)} />)
    fireEvent.click(screen.getByRole('button', { name: '두 번째 핵심 항목' }))
    expect(screen.getByText('두 번째 상세 설명입니다.')).toBeVisible()
  })
  it.each(sectionIds.slice(10))('%s 빈 항목에서 가상 링크를 만들지 않는다', (variant) => {
    render(<TenantSection {...props} section={data(variant, [])} />)
    expect(screen.getByRole('region')).toBeVisible()
    expect(screen.queryByRole('link')).toBeNull()
  })
})

describe('거인소프트 메인 콘텐츠 상호작용', () => {
  const renderSeries = (variant: string) =>
    render(
      <TenantSection
        tenantSlug="lab"
        editable={false}
        section={makeSection([
          { key: 'section_variant', value: variant },
          { key: 'title', value: '기술 소개' },
          { key: 'items', value: JSON.stringify(SAMPLE_ITEMS) },
        ])}
      />
    )
  it.each(['SECTION032', 'SECTION034'])(
    '%s 선택한 항목의 설명과 이동 주소가 함께 바뀐다',
    (variant) => {
      renderSeries(variant)
      const second = screen.getByRole('button', { name: /두 번째 핵심 항목/ })
      fireEvent.click(second)
      expect(second).toHaveAttribute('aria-pressed', 'true')
      expect(screen.getByText('두 번째 상세 설명입니다.')).toBeVisible()
      expect(screen.getByRole('link', { name: '문의하기' })).toHaveAttribute('href', '/lab/contact')
    }
  )
  it('SECTION024 목록 선택 시 사진, 설명, 링크를 함께 교체한다', () => {
    const { container } = renderSeries('SECTION024')
    const select = screen.getByRole('button', { name: '두 번째 핵심 항목' })
    fireEvent.click(select)
    expect(select).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByText('두 번째 상세 설명입니다.')).toBeVisible()
    expect(container.querySelector('.mc-channel-photo img')).toHaveAttribute(
      'src',
      SAMPLE_ITEMS[1].image_url
    )
    expect(screen.getByRole('link', { name: '문의하기' })).toHaveAttribute('href', '/lab/contact')
  })
  it.each(['SECTION021', 'SECTION024', 'SECTION026', 'SECTION028', 'SECTION030', 'SECTION033'])(
    '%s 다음 항목 및 처음으로 순환',
    (variant) => {
      const { container } = renderSeries(variant)
      const pager = screen.getByLabelText('다음 항목')
      fireEvent.click(pager)
      expect(container.querySelector('.co-pager')).toHaveTextContent('02 / 02')
      fireEvent.click(pager)
      expect(container.querySelector('.co-pager')).toHaveTextContent('01 / 02')
    }
  )
  it.each([
    'SECTION022',
    'SECTION023',
    'SECTION025',
    'SECTION027',
    'SECTION029',
    'SECTION031',
    'SECTION035',
    'SECTION036',
    'SECTION037',
    'SECTION038',
    'SECTION039',
    'SECTION040',
  ])('%s 사이트 페이지 버튼을 유지한다', (variant) => {
    renderSeries(variant)
    expect(screen.getByRole('link', { name: '자세히 보기' })).toHaveAttribute('href', '/lab/about')
  })
})

describe('테넌트 서브 콘텐츠', () => {
  function show(variant: string, items: unknown[] = SAMPLE_ITEMS) {
    return render(
      <TenantSection
        tenantSlug="site"
        editable={false}
        section={makeSection([
          { key: 'section_variant', value: variant },
          { key: 'title', value: '콘텐츠' },
          { key: 'items', value: JSON.stringify(items) },
        ])}
      />
    )
  }
  it('사업장의 테넌트 페이지 주소를 연결한다', () => {
    show('SUBCONTENT001')
    expect(screen.getByRole('link', { name: '자세히 보기' })).toHaveAttribute('href', '/site/about')
  })
  it('연도 아래 월과 내용을 구분하고 일반 문장도 유지한다', () => {
    show('SUBCONTENT002', [{ title: '2026', description: '11월|투자 유치\n연구소 설립' }])
    expect(screen.getByText('11월')).toBeVisible()
    expect(screen.getByText('투자 유치')).toBeVisible()
    expect(screen.getByText('연구소 설립')).toBeVisible()
  })
  it('FAQ 분류를 전환하면 기존 질문을 닫는다', () => {
    show('SUBCONTENT003')
    const first = screen.getByRole('button', { name: /첫 번째 핵심/ })
    fireEvent.click(first)
    expect(first).toHaveAttribute('aria-expanded', 'true')
    fireEvent.click(screen.getByRole('button', { name: '기술' }))
    expect(first).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /두 번째 핵심/ })).toHaveAttribute(
      'aria-expanded',
      'false'
    )
  })
  it('채용 단계가 설정한 순서로 나온다', () => {
    show('SUBCONTENT004')
    expect(screen.getAllByRole('listitem')[1]).toHaveTextContent('두 번째 핵심 항목')
  })
  it('실적 표와 그래프에서 0과 음수를 보존한다', () => {
    show('SUBCONTENT005', [
      { title: '2024', value: 0 },
      { title: '2025', value: '-36' },
    ])
    expect(screen.getByText('0')).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: '표' }))
    expect(screen.getByRole('cell', { name: '-36' })).toBeVisible()
    expect(screen.getByRole('cell', { name: '0' })).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: '그래프' }))
    expect(screen.queryByRole('table')).toBeNull()
  })
})
