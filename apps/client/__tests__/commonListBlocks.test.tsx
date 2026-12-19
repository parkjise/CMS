import { readFileSync } from 'fs'
import { resolve } from 'path'
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { PublicSection } from '@/lib/publicSite.types'
import { CommonBlock } from '@/templates/shared/common/CommonBlock'
import { COMMON_LAYOUTS } from '@/templates/shared/common/layouts'

afterEach(cleanup)

const section = (settings: Record<string, unknown>): PublicSection =>
  ({
    id: 's-list',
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

const draw = (settings: Record<string, unknown>) =>
  render(<CommonBlock section={section(settings)} editable={false} tenantSlug="demo" />)

const many = (n: number, make: (i: number) => Record<string, unknown>) => Array.from({ length: n }, (_, i) => make(i))

describe('공통 반복 블록 (T-357)', () => {
  it('배치 5종이 더해졌다', () => {
    expect(COMMON_LAYOUTS).toEqual(
      expect.arrayContaining(['common-cards', 'common-list', 'common-gallery', 'common-timeline', 'common-faq']),
    )
  })

  it('카드 — 13장도 자르지 않고 순서대로, 링크 · 새 창 · 대체 텍스트', () => {
    const items = many(13, (i) => ({
      id: `c${i}`,
      title: `카드 ${i + 1}`,
      description: `설명 ${i + 1}`,
      image_url: `/uploads/${i}.webp`,
      image_alt: `사진 ${i + 1}`,
      link_url: i === 0 ? 'https://example.com' : i === 1 ? 'javascript:alert(1)' : '',
      link_label: '보기',
      new_window: i === 0,
    }))
    draw({ layout: 'common-cards', title: '사업 분야', items })
    const cards = screen.getAllByRole('listitem')
    expect(cards).toHaveLength(13)
    expect(cards.map((c) => within(c).getByRole('heading', { level: 3 }).textContent)).toEqual(
      items.map((c) => c.title),
    )
    expect(screen.getByAltText('사진 13')).toBeInTheDocument()
    const links = screen.getAllByRole('link')
    expect(links).toHaveLength(1)
    expect(links[0]).toHaveAttribute('target', '_blank')
    expect(links[0]).toHaveAttribute('rel', 'noopener noreferrer')
    expect(links[0].textContent).toContain('(새 창)')
  })

  it('목록 — 번호 목록이면 ol', () => {
    const { container } = draw({
      layout: 'common-list',
      numbered: 'true',
      items: [{ title: '첫째', description: '하나' }, { title: '둘째' }],
    })
    expect(container.querySelector('ol.cb-list--numbered')).not.toBeNull()
    expect(screen.getAllByRole('listitem').map((li) => li.querySelector('strong')?.textContent)).toEqual([
      '첫째',
      '둘째',
    ])
  })

  it('갤러리 — 8장이면 8장, 사진마다 대체 텍스트 · 설명', () => {
    const photos = many(8, (i) => ({ image_url: `/uploads/g${i}.webp`, alt: `갤러리 ${i + 1}`, caption: i === 0 ? '정문' : '' }))
    draw({ layout: 'common-gallery', photos })
    expect(screen.getAllByRole('img')).toHaveLength(8)
    expect(screen.getAllByRole('img').map((img) => img.getAttribute('alt'))).toEqual(photos.map((p) => p.alt))
    expect(screen.getByText('정문').closest('figcaption')).not.toBeNull()
  })

  it('타임라인 — 연도 · 월 · 내용 순서, 강조 항목', () => {
    const { container } = draw({
      layout: 'common-timeline',
      events: [
        { year: '2024', month: '03', event: '본사 이전', highlight: true },
        { year: '1998', event: '회사 설립' },
      ],
    })
    const rows = [...container.querySelectorAll('.cb-timeline__item')]
    expect(rows.map((r) => r.querySelector('.cb-timeline__year')?.textContent)).toEqual(['2024', '1998'])
    expect(rows[0]).toHaveClass('is-highlight')
    expect(rows[1].querySelector('.cb-timeline__month')).toBeNull()
    expect(rows[1].textContent).toContain('회사 설립')
  })

  it('문답 — 브라우저 기본 펼치기(details · summary)라 키보드로 열고 닫는다, 답의 줄바꿈 유지', async () => {
    const user = userEvent.setup()
    const { container } = draw({
      layout: 'common-faq',
      faqs: many(22, (i) => ({ question: `질문 ${i + 1}`, answer: `첫 줄\n둘째 줄 ${i + 1}` })),
    })
    const items = container.querySelectorAll('details.cb-faq__item')
    expect(items).toHaveLength(22)
    const first = items[0] as HTMLDetailsElement
    expect(first.open).toBe(false)
    const summary = first.querySelector('summary') as HTMLElement
    expect(summary.textContent).toBe('질문 1')
    await user.click(summary)
    expect(first.open).toBe(true)
    expect(first.querySelector('.cb-faq__answer')).toHaveClass('cb-pre-line')
  })

  it('편집 모드 — 문답은 모두 펼쳐 고친다, 카드도 그대로 그린다', () => {
    const { container } = render(
      <>
        <CommonBlock
          section={section({ layout: 'common-faq', faqs: [{ question: '질문 A', answer: '답 A' }] })}
          editable
          tenantSlug="demo"
        />
        <CommonBlock
          section={{ ...section({ layout: 'common-cards', items: [{ title: '카드 A', image_url: '/a.webp' }] }), id: 's-2' }}
          editable
          tenantSlug="demo"
        />
      </>,
    )
    expect(container.querySelector('details')).toBeNull()
    expect(container.querySelector('.cb-faq__item.is-open')?.textContent).toContain('질문 A')
    expect(screen.getByText('카드 A')).toBeInTheDocument()
  })

  it('항목이 없으면 머리말만', () => {
    const { container } = draw({ layout: 'common-faq', title: '자주 묻는 질문' })
    expect(screen.getByRole('heading', { level: 2 })).toBeInTheDocument()
    expect(container.querySelectorAll('.cb-faq__item')).toHaveLength(0)
  })

  it('반복 블록 스타일도 --cb 변수만 쓰고 열 수는 템플릿 선언을 따른다', () => {
    const scss = readFileSync(resolve(__dirname, '../templates/shared/common/common.scss'), 'utf8')
    const used = [...scss.matchAll(/var\((--[\w-]+)/g)].map((m) => m[1])
    expect(used.every((name) => name.startsWith('--cb-'))).toBe(true)
    expect(scss).toContain('repeat(var(--cb-columns), minmax(0, 1fr))')
    expect(scss).toContain('repeat(var(--cb-columns-mobile), minmax(0, 1fr))')
  })
})
