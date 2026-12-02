import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { SectionRenderer } from '@/components/sections/SectionRenderer'
import { hasPostLinks, postLinkHref, withPostLinks } from '@/lib/dataSource'
import type { PublicSection } from '@/lib/publicSite.types'

// 데이터 연결 (T-282, PM-05) — 서버가 칸 값을 연결 결과로 바꿔 보낸 위젯

const POST = '0b0e1f2a-3c4d-4e5f-8a9b-0c1d2e3f4a5b'

const section = (
  section_type: string,
  settings: Record<string, string>,
  data_source: PublicSection['data_source'] = { mode: 'content' }
): PublicSection => ({
  id: '22222222-0000-0000-0000-000000000001',
  section_type,
  label: section_type,
  display_order: 0,
  is_active: true,
  settings: Object.entries(settings).map(([field_key, field_value]) => ({
    field_key,
    field_value,
    value_type: field_value.startsWith('[') ? 'JSON' : 'STRING',
  })) as PublicSection['settings'],
  data_source,
})

describe('게시판 글 주소', () => {
  it('post:{게시판}:{글} 을 사이트 주소로 — 자기 도메인이면 슬러그 없이', () => {
    expect(postLinkHref(`post:news:${POST}`, 'demo', false)).toBe(`/demo/b/news/${POST}`)
    expect(postLinkHref(`post:news:${POST}`, 'demo', true)).toBe(`/b/news/${POST}`)
    expect(postLinkHref('https://x.com', 'demo', false)).toBeNull()
  })

  it('카드 JSON 안의 글 주소만 바꾼다', () => {
    const cards = JSON.stringify([
      { title: '행사', link_url: `post:news:${POST}` },
      { title: '바깥', link_url: 'https://x.com' },
    ])
    const s = section('CARD_GRID', { cards })
    expect(hasPostLinks(s, 'cards')).toBe(true)
    const out = JSON.parse(
      withPostLinks(s, 'cards', 'link_url', 'demo', false).settings[0].field_value ?? '[]'
    )
    expect(out[0].link_url).toBe(postLinkHref(`post:news:${POST}`, 'demo', false))
    expect(out[1].link_url).toBe('https://x.com')
    expect(hasPostLinks(section('CARD_GRID', { cards: '[]' }), 'cards')).toBe(false)
  })
})

describe('연결한 위젯 그리기', () => {
  const draw = (s: PublicSection) => render(<SectionRenderer section={s} tenantSlug="demo" />)

  it('카드 — 캔버스 칸 표시를 달지 않고, 비면 빈 결과 문구', () => {
    const cards = JSON.stringify([
      { title: '연결된 카드', description: '', image_url: '', link_url: '' },
    ])
    const { unmount } = draw(section('CARD_GRID', { cards }))
    expect(screen.getByText('연결된 카드')).not.toHaveAttribute('data-field')
    unmount()
    draw(section('CARD_GRID', { cards: '[]' }, { mode: 'content', empty_text: '준비 중이에요.' }))
    expect(screen.getByText('준비 중이에요.')).toBeInTheDocument()
  })

  it('직접 입력이면 예전처럼 캔버스 칸 표시', () => {
    draw(section('CARD_GRID', { cards: JSON.stringify([{ title: '직접' }]) }, { mode: 'manual' }))
    expect(screen.getByText('직접')).toHaveAttribute('data-field', 'cards.0.title')
  })

  it('FAQ · 텍스트 — 연결 값은 인라인 편집 없이', () => {
    const { unmount } = draw(
      section('FAQ', {
        faq_items: JSON.stringify([{ question: '주차 되나요?', answer: '2시간 무료' }]),
      })
    )
    expect(screen.getByText('주차 되나요?')).not.toHaveAttribute('data-field')
    unmount()
    draw(section('FAQ', { faq_items: '[]' }, { mode: 'content', empty_text: '질문이 없어요.' }))
    expect(screen.getByText('질문이 없어요.')).toBeInTheDocument()
    draw(section('TEXT', { section_title: '소개', body: '본문 글' }))
    expect(screen.getByRole('heading', { name: '소개' })).toBeInTheDocument()
    expect(screen.getByText('본문 글')).not.toHaveAttribute('data-field')
  })
})
