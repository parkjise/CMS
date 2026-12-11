import { describe, expect, it } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import { dynaManifest } from '@/templates/dyna/manifest'
import { dynaSample } from '@/templates/dyna/sample-content'
import { resolvePageSections } from '@/templates/shared/resolveSections'
import type { PublicSection } from '@/lib/publicSite.types'
import { fireEvent } from '@testing-library/react'
import {
  CorpBadges,
  CorpCards,
  CorpCta,
  CorpDownloads,
  CorpGreeting,
  CorpLocation,
  CorpMix,
  CorpOrg,
  CorpPartners,
  CorpProfile,
  CorpStats,
  CorpTable,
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

  it('제품 카드: 꼬리표 탭으로 거르고 [전체보기]로 되돌린다, 사양 상자 · 링크 두 개 (T-314c)', () => {
    const { container } = render(<CorpCards section={block('business-products', 'corp-cards')} editable={false} tenantSlug="demo" />)
    const visible = () => [...container.querySelectorAll<HTMLElement>('.corp-card')].filter((c) => !c.hidden).length
    expect(visible()).toBe(6)
    fireEvent.click(screen.getByRole('button', { name: '첨단 반도체 부품' }))
    expect(visible()).toBe(2)
    expect(screen.getByRole('button', { name: '첨단 반도체 부품' })).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(screen.getByRole('button', { name: '전체보기' }))
    expect(visible()).toBe(6)
    expect(container.querySelectorAll('.corp-products__panel')).toHaveLength(6)
    expect(container.querySelector('.corp-products__link--2 i.ri-file-pdf-line')).not.toBeNull()
  })

  it('제품 카드: 편집 중에는 탭 없이 모든 카드', () => {
    render(<CorpCards section={block('business-products', 'corp-cards')} editable tenantSlug="demo" />)
    expect(screen.queryByRole('button', { name: '전체보기' })).toBeNull()
  })

  it('핵심 기술: 2칸 큰 카드 + 점 목록 (card_style=wide)', () => {
    const { container } = render(<CorpCards section={block('business-tech', 'corp-cards')} editable={false} tenantSlug="demo" />)
    expect(container.querySelector('.corp-grid-2.corp-tech__group')).not.toBeNull()
    expect(container.querySelectorAll('.corp-tech__layout')).toHaveLength(4)
    expect(container.querySelectorAll('.corp-tech__list li')).toHaveLength(8)
  })

  it('단계 카드: 작은 글(STEP) · 사업 카드 모양 (card_style=steps)', () => {
    const { container } = render(<CorpValues section={block('business', 'corp-values')} editable={false} tenantSlug="demo" />)
    expect(container.querySelectorAll('.corp-business__group')).toHaveLength(4)
    expect(container.querySelector('.corp-business__label')).toHaveTextContent('STEP 01')
  })

  it('사양 표: 칸 이름 머리줄 + 넓은 화면 번호 카드', () => {
    const { container } = render(<CorpTable section={block('business-tech', 'corp-table')} editable={false} tenantSlug="demo" />)
    expect([...container.querySelectorAll('thead th')].map((th) => th.textContent)).toEqual([
      '장비명', '제조사 / 모델', '주요 성능 및 정밀도', '운용 수량',
    ])
    expect(container.querySelectorAll('tbody tr')).toHaveLength(4)
    expect(container.querySelector('.corp-info-card__index')).toHaveTextContent('01')
  })

  it('인증 카드: 아이콘 · 꼬리표 · 이름 · 설명 · 발급처 8장', () => {
    const { container } = render(<CorpBadges section={block('business-cert', 'corp-badges')} editable={false} tenantSlug="demo" />)
    expect(container.querySelectorAll('.corp-cert__group--2')).toHaveLength(8)
    expect(screen.getByText('IATF 16949:2016')).toHaveClass('corp-cert__title')
  })

  it('사업 비중: 도넛 · 막대 모두 비중만큼 (SVG), 레퍼런스 목록 (T-314d)', () => {
    const { container } = render(<CorpMix section={block('portfolio', 'corp-mix')} editable={false} tenantSlug="demo" />)
    const segments = container.querySelectorAll('.corp-achievements__donut-segment')
    expect([...segments].map((c) => c.getAttribute('stroke-dasharray'))).toEqual(['48 52', '32 68', '20 80'])
    expect([...container.querySelectorAll('.corp-mix__bar-fill')].map((r) => r.getAttribute('width'))).toEqual(['48', '32', '20'])
    expect(container.querySelectorAll('.corp-achievements__reference-card')).toHaveLength(5)
  })

  it('파트너: 묶음마다 이름 카드 — 샘플은 가상의 회사 이름 (실제 기업 로고 없음)', () => {
    const { container } = render(<CorpPartners section={block('portfolio-partners', 'corp-partners')} editable={false} tenantSlug="demo" />)
    expect(container.querySelectorAll('.corp-partners__group')).toHaveLength(3)
    expect(container.querySelectorAll('.corp-partners__label')).toHaveLength(12)
    expect(container.querySelector('img')).toBeNull()
  })

  it('자료실: 총 건수 · 자료명 거르기 · 내려받기 링크', () => {
    const { container } = render(<CorpDownloads section={block('downloads', 'corp-downloads')} editable={false} tenantSlug="demo" />)
    expect(container.querySelector('.corp-downloads__group--2')).toHaveTextContent('5')
    fireEvent.change(screen.getByRole('searchbox', { name: '자료명 검색' }), { target: { value: '카탈로그' } })
    expect([...container.querySelectorAll<HTMLElement>('[data-search]')].filter((r) => !r.hidden)).toHaveLength(2)
    expect(container.querySelector('.corp-downloads__group--2')).toHaveTextContent('2')
    expect(screen.getAllByRole('link', { name: /다운로드/ })[0]).toHaveAttribute('download')
  })
})
