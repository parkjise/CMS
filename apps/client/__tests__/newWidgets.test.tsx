import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { SectionRenderer } from '@/components/sections/SectionRenderer'
import type { PublicSection } from '@/lib/publicSite.types'
import { isThemeRenderable } from '@/lib/themeSections'

// 새 위젯 텍스트 · 카드 그리드 · CTA · FAQ (T-273, PM-04)

const section = (section_type: string, settings: Record<string, string>, style = {}): PublicSection => ({
  id: `11111111-0000-0000-0000-00000000000${section_type.length % 10}`,
  section_type,
  label: section_type,
  display_order: 0,
  is_active: true,
  settings: Object.entries(settings).map(([field_key, field_value]) => ({
    field_key,
    field_value,
    value_type: field_value.startsWith('[') ? 'JSON' : 'STRING',
  })) as PublicSection['settings'],
  style,
})

const draw = (s: PublicSection) => render(<SectionRenderer section={s} tenantSlug="demo" />)

describe('새 위젯 (T-273)', () => {
  it('테마형에서 그릴 수 있다', () => {
    for (const t of ['TEXT', 'CARD_GRID', 'CTA', 'FAQ']) expect(isThemeRenderable(section(t, {}))).toBe(true)
  })

  it('텍스트 — 제목 · 본문', () => {
    draw(section('TEXT', { section_title: '안내', body: '첫 줄\n둘째 줄' }))
    expect(screen.getByRole('heading', { level: 2, name: '안내' })).toBeInTheDocument()
    expect(screen.getByText(/첫 줄/)).toHaveAttribute('data-field', 'body')
  })

  it('카드 그리드 — 사진 · 링크(안전한 주소만) · 캔버스 칸 표시 · 디자인 표시', () => {
    const cards = JSON.stringify([
      { title: '하나', description: '설명1', image_url: '/a.png', image_alt: '진료실 사진', link_url: '/one' },
      { title: '둘', description: '설명2', image_url: '', link_url: 'javascript:alert(1)' },
    ])
    const { container } = draw(section('CARD_GRID', { section_title: '카드', cards }))
    expect(container.querySelector('[data-style-grid]')?.children).toHaveLength(2)
    expect(screen.getByRole('link', { name: /하나/ })).toHaveAttribute('href', '/one')
    expect(screen.queryByRole('link', { name: /둘/ })).toBeNull()
    expect(screen.getByText('둘')).toHaveAttribute('data-field', 'cards.1.title')
    expect(container.querySelector('img')).toHaveAttribute('data-field', 'cards.0.image_url')
    // 사진 설명 = 대체 텍스트 (T-276)
    expect(container.querySelector('img')).toHaveAttribute('alt', '진료실 사진')
  })

  it('CTA — 문구 · 설명 · 버튼(주소 칸 표시)', () => {
    draw(section('CTA', { main_title: '지금 문의', sub_copy: '빠른 답변', cta_text: '문의하기', cta_url: '/contact' }))
    expect(screen.getByRole('heading', { name: '지금 문의' })).toBeInTheDocument()
    const button = screen.getByRole('link', { name: '문의하기' })
    expect(button).toHaveAttribute('href', '/contact')
    expect(button).toHaveAttribute('data-url-field', 'cta_url')
  })

  it('FAQ — 아코디언, 하나만 열기 · 첫 항목 열기는 디자인 값', () => {
    const faq = JSON.stringify([
      { question: '영업시간?', answer: '9시~6시' },
      { question: '주차?', answer: '가능' },
      { question: '', answer: '' },
    ])
    const { container, unmount } = draw(section('FAQ', { section_title: 'FAQ', faq_items: faq }))
    let details = container.querySelectorAll('details')
    expect(details).toHaveLength(2)
    expect(details[0]).not.toHaveAttribute('open')
    expect(details[0].getAttribute('name')).toBeNull()
    expect(within(details[0]).getByText('영업시간?')).toHaveAttribute('data-field', 'faq_items.0.question')
    unmount()

    const opened = draw(section('FAQ', { faq_items: faq }, { pc: { faqSingle: true, faqFirstOpen: true } }))
    details = opened.container.querySelectorAll('details')
    expect(details[0]).toHaveAttribute('open')
    expect(details[1]).not.toHaveAttribute('open')
    expect(details[0].getAttribute('name')).toBe(details[1].getAttribute('name'))
    expect(details[0].getAttribute('name')).toMatch(/^faq-/)
  })
})
