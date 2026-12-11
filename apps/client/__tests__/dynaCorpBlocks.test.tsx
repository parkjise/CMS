import { describe, expect, it } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import { dynaManifest } from '@/templates/dyna/manifest'
import { dynaSample } from '@/templates/dyna/sample-content'
import { resolvePageSections } from '@/templates/shared/resolveSections'
import type { PublicSection } from '@/lib/publicSite.types'
import {
  CorpCta,
  CorpGreeting,
  CorpLocation,
  CorpOrg,
  CorpProfile,
  CorpStats,
  CorpValues,
} from '@/templates/dyna/components/corp/CorpBlocks'

/** 다이나 기업형 회사 페이지 블록 (T-314b) — 샘플 설정으로 그린다 */
const block = (pageKey: string, layout: string): PublicSection => {
  const found = resolvePageSections(dynaManifest, dynaSample, [], pageKey).find(
    ({ section }) => section.settings.find((s) => s.field_key === 'layout')?.field_value === layout,
  )
  if (!found) throw new Error(`${pageKey} 에 ${layout} 없음`)
  return found.section
}

describe('다이나 회사 블록 (T-314b)', () => {
  it('숫자 카드: 아이콘 · 숫자 · 단위 · 이름 — 4개면 4칸 격자', () => {
    const { container } = render(<CorpStats section={block('about', 'corp-stats')} editable={false} tenantSlug="demo" />)
    expect(container.querySelector('.corp-grid-4')).not.toBeNull()
    expect(container.querySelectorAll('.corp-stat-card')).toHaveLength(4)
    expect(container.querySelector('.corp-stat-card__num small')).toHaveTextContent('년')
    expect(container.querySelector('i.ri-building-line')).toHaveAttribute('aria-hidden', 'true')
  })

  it('기업 개요: 휴대폰용 표(짧은 항목은 두 개씩, 긴 항목은 한 줄) + 넓은 화면용 카드', () => {
    const { container } = render(<CorpProfile section={block('about', 'corp-profile')} editable={false} tenantSlug="demo" />)
    const rows = container.querySelectorAll('.corp-table tbody tr')
    expect(rows[0].querySelectorAll('th')).toHaveLength(2)
    expect(rows[2].querySelector('td')).toHaveAttribute('colspan', '3')
    expect(container.querySelectorAll('.corp-info-card')).toHaveLength(9)
    expect(container.querySelector('.corp-info-card--wide')).not.toBeNull()
    // 회색 바탕 · 왼쪽 작은 머리
    expect(container.querySelector('section')).toHaveClass('corp-section--alt')
    expect(container.querySelector('.section-head')).toHaveClass('section-head--sub')
  })

  it('기업 개요: 편집 모드에서는 고칠 수 있는 표만 (읽기용 카드 없음)', () => {
    const { container } = render(<CorpProfile section={block('about', 'corp-profile')} editable tenantSlug="demo" />)
    expect(container.querySelector('.corp-info-cards')).toBeNull()
  })

  it('안내 배너: 주소가 있는 버튼만', () => {
    render(<CorpCta section={block('about', 'corp-cta')} editable={false} tenantSlug="demo" />)
    expect(screen.getAllByRole('link')).toHaveLength(2)
    expect(screen.getByRole('link', { name: /B2B 프로젝트 문의하기/ })).toHaveClass('corp-cta__btn--primary')
  })

  it('CEO 인사말: 빈 줄마다 문단, 서명', () => {
    const { container } = render(<CorpGreeting section={block('about-greeting', 'corp-greeting')} editable={false} tenantSlug="demo" />)
    expect(container.querySelectorAll('.corp-greeting__group--2 p')).toHaveLength(4)
    expect(screen.getByText('Jin-Woo Park')).toHaveClass('corp-greeting__signature')
    expect(container.querySelector('img.corp-greeting__image')).not.toBeNull()
  })

  it('아이콘 카드: 아이콘 이름이 아니면 그리지 않는다', () => {
    const section = block('about-vision', 'corp-values')
    const values = JSON.parse(section.settings.find((s) => s.field_key === 'values')?.field_value ?? '[]') as object[]
    const broken = {
      ...section,
      settings: section.settings.map((s) =>
        s.field_key === 'values'
          ? { ...s, field_value: JSON.stringify([{ ...values[0], icon_class: 'x" onerror="y' }]) }
          : s,
      ),
    }
    const { container } = render(<CorpValues section={broken} editable={false} tenantSlug="demo" />)
    expect(container.querySelector('i')).toBeNull()
  })

  it('조직도: 맨 위 칸 + 부서 4개, 강조 칸', () => {
    const { container } = render(<CorpOrg section={block('about-organization', 'corp-org')} editable={false} tenantSlug="demo" />)
    expect(within(container.querySelector('.corp-org__root') as HTMLElement).getByText('대표이사 / CEO')).toBeInTheDocument()
    expect(container.querySelectorAll('.corp-org__node')).toHaveLength(4)
    expect(container.querySelectorAll('.corp-organization__group')).toHaveLength(1)
  })

  it('오시는 길: 첫 거점의 주소 · 대표전화 · 주차는 사이트 공통 설정 값 (둘째 거점은 그대로)', () => {
    const { container } = render(
      <CorpLocation
        section={block('about-location', 'corp-location')}
        editable={false}
        tenantSlug="demo"
        business={{ address: '서울 E2E구 7', phone: '02-111-2222', fax: '02-111-3333', parking: '주차 가능' }}
      />,
    )
    const [first, second] = container.querySelectorAll('.corp-card')
    expect(first).toHaveTextContent('서울 E2E구 7')
    expect(first).toHaveTextContent('02-111-2222 | 팩스 02-111-3333')
    expect(first).toHaveTextContent('주차 가능')
    expect(first).toHaveTextContent('선릉역') // 공통 설정에 없는 줄은 섹션 값
    expect(second).toHaveTextContent('송도바이오대로')
  })

  it('오시는 길: 주소를 숨긴 사업체는 지도를 그리지 않는다', () => {
    const section = block('about-location', 'corp-location')
    const shown = render(<CorpLocation section={section} editable={false} tenantSlug="demo" />)
    expect(shown.container.querySelector('iframe')).not.toBeNull()
    shown.unmount()
    const hidden = render(
      <CorpLocation section={section} editable={false} tenantSlug="demo" business={{ hidden_fields: 'address' }} />,
    )
    expect(hidden.container.querySelector('iframe')).toBeNull()
  })
})
