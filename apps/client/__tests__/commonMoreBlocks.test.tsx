import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import type { PublicSection } from '@/lib/publicSite.types'

vi.mock('@/lib/api', () => ({ publicApi: { post: vi.fn().mockResolvedValue({}) } }))
vi.mock('@/lib/recaptcha', () => ({ executeRecaptcha: vi.fn().mockResolvedValue('token') }))

import { publicApi } from '@/lib/api'
import { CommonBlock } from '@/templates/shared/common/CommonBlock'
import { MAP_EMBED } from '@/templates/shared/common/CommonMore'
import { COMMON_LAYOUTS } from '@/templates/shared/common/layouts'
import {
  INQUIRY_DRY_RUN,
  INQUIRY_OK,
  InquiryDryRunContext,
} from '@/templates/shared/inquiry/submitInquiry'

// 공통 블록 3차 (T-358) — 표 · 지도 · 문의 폼 · 조직도 · 직원 소개

afterEach(() => {
  cleanup()
  vi.mocked(publicApi.post).mockClear()
})

const section = (settings: Record<string, unknown>): PublicSection =>
  ({
    id: 's-more',
    section_type: 'CONTENT_BLOCK',
    label: '공통',
    display_order: 0,
    is_active: true,
    page_key: 'about',
    settings: Object.entries(settings).map(([field_key, value]) => ({
      field_key,
      field_value: typeof value === 'string' ? value : JSON.stringify(value),
      value_type: 'STRING',
    })),
  }) as unknown as PublicSection

const draw = (settings: Record<string, unknown>, editable = false) =>
  render(<CommonBlock section={section(settings)} editable={editable} tenantSlug="demo" />)

const fill = (label: RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } })

const fillForm = () => {
  fill(/문의 유형/, '견적')
  fill(/^이름/, '홍길동')
  fill(/회사명/, '(주)테스트')
  fill(/이메일/, 'a@b.com')
  fill(/휴대폰/, '010-1234-5678')
  fill(/문의 제목/, '견적 문의')
  fill(/문의 내용/, '부품 1만 개 견적 부탁드립니다.')
  fireEvent.click(screen.getByRole('checkbox'))
}

describe('공통 블록 3차 (T-358)', () => {
  it('배치 5종이 더해졌다', () => {
    expect(COMMON_LAYOUTS).toEqual(
      expect.arrayContaining([
        'common-table',
        'common-map',
        'common-form',
        'common-org',
        'common-team',
      ])
    )
  })

  it('표 — 머리글 열 · 줄 머리 · 행 순서 그대로, 6열까지, 강조 행', () => {
    const columns = ['요금제', '월 요금', '페이지', '저장 공간', '도메인', '지원', '넘치는 열'].map(
      (label, i) => ({
        id: `col${i}`,
        label,
      })
    )
    const rows = Array.from({ length: 4 }, (_, r) => ({
      id: `r${r}`,
      highlight: r === 2,
      ...Object.fromEntries(
        Array.from({ length: 7 }, (_, c) => [`c${c + 1}`, `${r + 1}-${c + 1}`])
      ),
    }))
    const { container } = draw({
      layout: 'common-table',
      title: '요금 비교',
      caption: 'VAT 별도',
      columns,
      rows,
    })
    const table = screen.getByRole('table')
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((th) => th.textContent)
    ).toEqual(columns.slice(0, 6).map((c) => c.label))
    expect(
      within(table)
        .getAllByRole('rowheader')
        .map((th) => th.textContent)
    ).toEqual(['1-1', '2-1', '3-1', '4-1'])
    const bodyRows = container.querySelectorAll('tbody tr')
    expect(bodyRows).toHaveLength(4)
    expect(bodyRows[1].querySelectorAll('td')).toHaveLength(5)
    expect(bodyRows[2]).toHaveClass('is-highlight')
    expect(container.querySelector('caption')?.textContent).toBe('VAT 별도')
    // 가로로 밀어 보는 칸은 키보드로 갈 수 있다
    const region = screen.getByRole('region', { name: /요금 비교/ })
    expect(region).toHaveAttribute('tabindex', '0')
  })

  it('지도 — 허용한 지도 주소만 그리고, 길찾기 링크는 새 창 안내', () => {
    const { container } = draw({
      layout: 'common-map',
      title: '오시는 길',
      address: '서울시 강남구 테헤란로 1',
      phone: '02-123-4567',
      map_embed_url: 'https://www.google.com/maps/embed?pb=abc',
      kakao_url: 'https://map.kakao.com/link/to/1',
      naver_url: 'javascript:alert(1)',
    })
    expect(container.querySelector('iframe')).toHaveAttribute('title', '오시는 길 지도')
    expect(container.querySelector('address')?.textContent).toBe('서울시 강남구 테헤란로 1')
    expect(screen.getByRole('link', { name: '02-123-4567' })).toHaveAttribute(
      'href',
      'tel:021234567'
    )
    const kakao = screen.getByRole('link', { name: /카카오맵에서 보기/ })
    expect(kakao).toHaveAttribute('rel', 'noopener noreferrer')
    expect(kakao.textContent).toContain('(새 창)')
    expect(screen.queryByRole('link', { name: /네이버/ })).toBeNull()
    cleanup()
    const other = draw({
      layout: 'common-map',
      title: '위치',
      map_embed_url: 'https://evil.example.com/maps',
    })
    expect(other.container.querySelector('iframe')).toBeNull()
  })

  it('지도 주소 규칙 — 카카오 · 네이버 · 구글만', () => {
    expect(MAP_EMBED.test('https://map.naver.com/p/entry/place/1')).toBe(true)
    expect(MAP_EMBED.test('https://m.map.naver.com/x')).toBe(true)
    expect(MAP_EMBED.test('https://maps.google.com/?q=1')).toBe(true)
    expect(MAP_EMBED.test('http://map.kakao.com/')).toBe(false)
    expect(MAP_EMBED.test('https://map.kakao.com.evil.com/')).toBe(false)
  })

  it('문의 폼 — 다이나와 같은 경로 · 같은 내용으로 보낸다', async () => {
    draw({
      layout: 'common-form',
      title: '문의',
      types: ['견적', '기타'],
      privacy_text: '수집 항목: 이름',
      submit_label: '보내기',
    })
    fireEvent.click(screen.getByRole('button', { name: '보내기' }))
    expect(await screen.findByText('필수 항목을 입력해 주세요.')).toBeInTheDocument()
    fillForm()
    fireEvent.click(screen.getByRole('button', { name: '보내기' }))
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(INQUIRY_OK))
    expect(publicApi.post).toHaveBeenCalledWith(
      '/inquiries',
      {
        inquiry_type: 'GENERAL',
        name: '홍길동',
        phone: '010-1234-5678',
        email: 'a@b.com',
        subject: '견적 문의',
        message: '[견적] 회사명: (주)테스트\n\n부품 1만 개 견적 부탁드립니다.',
        privacy_agree: true,
        recaptcha_token: 'token',
      },
      { params: { tenant_slug: 'demo' } }
    )
  })

  it('문의 폼 — 검수 화면에서는 보내지 않는다 · 편집 모드는 안내만', async () => {
    render(
      <InquiryDryRunContext.Provider value>
        <CommonBlock
          section={section({ layout: 'common-form', types: ['견적'] })}
          editable={false}
          tenantSlug="demo"
        />
      </InquiryDryRunContext.Provider>
    )
    fillForm()
    fireEvent.click(screen.getByRole('button', { name: '문의 보내기' }))
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(INQUIRY_DRY_RUN))
    expect(publicApi.post).not.toHaveBeenCalled()
    cleanup()
    draw({ layout: 'common-form' }, true)
    expect(screen.queryByRole('button', { name: '문의 보내기' })).toBeNull()
    expect(screen.getByText(/문의 폼은 방문자 화면에서 보입니다/)).toBeInTheDocument()
  })

  it('조직도 — 맨 위 칸 아래 부서 목록, 계층 그대로 · 순서 그대로', () => {
    const branches = Array.from({ length: 7 }, (_, i) => ({
      id: `b${i}`,
      title: `부서 ${i + 1}`,
      text: i ? '' : '설명',
    }))
    const { container } = draw({
      layout: 'common-org',
      title: '조직도',
      root_title: '대표이사',
      root_label: 'CEO',
      branches,
    })
    const root = container.querySelector('.cb-org > li.cb-org__root')
    expect(root?.querySelector('.cb-org__node--root')?.textContent).toContain('대표이사')
    const nested = root?.querySelectorAll(':scope > ul.cb-org__branches > li')
    expect([...(nested ?? [])].map((li) => li.querySelector('h4')?.textContent)).toEqual(
      branches.map((b) => b.title)
    )
  })

  it('직원 소개 — 사진 대체 텍스트(없으면 이름) · 직책 · 이름 · 순서 그대로', () => {
    const members = Array.from({ length: 9 }, (_, i) => ({
      id: `m${i}`,
      name: `직원 ${i + 1}`,
      role: '팀장',
      image_url: `/uploads/m${i}.webp`,
      image_alt: i === 0 ? '웃는 직원 사진' : '',
    }))
    draw({ layout: 'common-team', title: '팀 소개', members })
    expect(screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual(
      members.map((m) => m.name)
    )
    expect(screen.getByAltText('웃는 직원 사진')).toBeInTheDocument()
    expect(screen.getByAltText('직원 2')).toBeInTheDocument()
  })
})

describe('공통 블록 검수 화면 (T-358)', () => {
  it('개발 서버는 늘, 운영 빌드는 TEMPLATE_REVIEW=1 일 때만 연다', async () => {
    const { isReviewOpen } = await import('@/app/template-review/common/reviewAccess')
    expect(isReviewOpen({ NODE_ENV: 'development' })).toBe(true)
    expect(isReviewOpen({ NODE_ENV: 'production' })).toBe(false)
    expect(isReviewOpen({ NODE_ENV: 'production', TEMPLATE_REVIEW: '0' })).toBe(false)
    expect(isReviewOpen({ NODE_ENV: 'production', TEMPLATE_REVIEW: '1' })).toBe(true)
  })

  it('예시가 모든 공통 배치를 덮는다 — 새 배치를 더하면 검수 예시도', async () => {
    const { REVIEW_SAMPLES, reviewSection } =
      await import('@/templates/shared/common/reviewSamples')
    expect(Object.keys(REVIEW_SAMPLES).sort()).toEqual([...COMMON_LAYOUTS].sort())
    for (const layout of COMMON_LAYOUTS) {
      const { container } = render(
        <CommonBlock section={reviewSection(layout)} tenantSlug="review" editable={false} />
      )
      expect(container.querySelector(`[data-common-block="${layout}"]`)).not.toBeNull()
      cleanup()
    }
  })
})
