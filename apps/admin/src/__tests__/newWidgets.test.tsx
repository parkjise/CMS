import { describe, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { GenericForm } from '@/components/content/forms/GenericForm'
import { getFormForType } from '@/components/content/forms'
import type { Section } from '@/hooks/useSections'
import { fieldsFor } from '@/lib/styleSchema'

// 새 위젯 텍스트 · 카드 그리드 · CTA · FAQ — 관리자 (T-273, PM-04)

const section = (section_type: string, settings: Record<string, [string, string]>): Section =>
  ({
    id: 's1',
    tenant_id: 't',
    section_type,
    label: section_type,
    display_order: 0,
    is_active: true,
    settings: Object.entries(settings).map(([field_key, [field_value, value_type]]) => ({
      id: field_key,
      field_key,
      field_value,
      value_type,
    })),
    created_at: '',
    updated_at: '',
  }) as Section

const draw = (s: Section, onSubmit = vi.fn()) => {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <GenericForm section={s} isSaving={false} onSubmit={onSubmit} />
    </QueryClientProvider>,
  )
  return onSubmit
}

describe('새 위젯 폼 (T-273)', () => {
  it('새 위젯은 범용 폼으로 고친다', () => {
    for (const t of ['TEXT', 'CARD_GRID', 'CTA', 'FAQ']) expect(getFormForType(t)).toBe(GenericForm)
  })

  it('텍스트 본문은 여러 줄 입력', async () => {
    const user = userEvent.setup()
    const submit = draw(section('TEXT', { section_title: ['안내', 'STRING'], body: ['첫 줄', 'STRING'] }))
    const body = screen.getByLabelText('본문')
    expect(body.tagName).toBe('TEXTAREA')
    await user.type(body, '{Enter}둘째 줄')
    await user.click(screen.getByRole('button', { name: /저장/ }))
    expect(submit.mock.calls[0][0]).toContainEqual(expect.objectContaining({ field_key: 'body', field_value: '첫 줄\n둘째 줄' }))
  })

  it('줄바꿈이 든 제목은 여러 줄 칸 — 저장해도 줄이 남는다 (T-324)', async () => {
    const user = userEvent.setup()
    const submit = draw(
      section('HERO_SLIDER', { title: ['건강한 치아를 위한\n세심한 진료', 'STRING'], eyebrow: ['SMILE', 'STRING'] }),
    )
    const title = screen.getByLabelText('제목')
    expect(title.tagName).toBe('TEXTAREA')
    // 줄바꿈 없는 칸은 그대로 한 줄
    expect(screen.getByLabelText(/^(eyebrow|작은 제목|상단 문구)/i).tagName).toBe('INPUT')
    await user.click(screen.getByRole('button', { name: /저장/ }))
    expect(submit.mock.calls[0][0]).toContainEqual(
      expect.objectContaining({ field_key: 'title', field_value: '건강한 치아를 위한\n세심한 진료' }),
    )
  })

  it('비어 있는 카드 · FAQ 목록도 새 항목이 같은 칸으로', async () => {
    const user = userEvent.setup()
    draw(section('CARD_GRID', { section_title: ['카드', 'STRING'], cards: ['[]', 'JSON'] }))
    await user.click(screen.getByRole('button', { name: /카드 추가/ }))
    const item = screen.getByRole('listitem', { name: '카드 1' })
    expect(within(item).getByText('제목')).toBeInTheDocument()
    expect(within(item).getByText('설명')).toBeInTheDocument()
    expect(within(item).getByText('링크 주소')).toBeInTheDocument()
  })

  it('FAQ 질문 · 답변 칸 이름', async () => {
    const user = userEvent.setup()
    draw(section('FAQ', { faq_items: ['[]', 'JSON'] }))
    await user.click(screen.getByRole('button', { name: /질문 · 답변 추가/ }))
    const item = screen.getByRole('listitem', { name: '질문 · 답변 1' })
    expect(within(item).getByText('질문')).toBeInTheDocument()
    expect(within(item).getByText('답변')).toBeInTheDocument()
  })

  it('디자인 칸 — 카드 그리드는 목록 · 카드, CTA 는 버튼 색, FAQ 아코디언은 PC 에서만', () => {
    const keys = (t: string, d: 'pc' | 'mobile' = 'pc') => fieldsFor(t, d).map((f) => f.key)
    expect(keys('CARD_GRID')).toEqual(expect.arrayContaining(['columns', 'gap', 'cardShadow', 'cardRadius']))
    expect(keys('CTA')).toContain('accent')
    expect(keys('TEXT')).toEqual(expect.arrayContaining(['titleSize', 'lineHeight']))
    expect(keys('TEXT')).not.toContain('columns')
    expect(keys('FAQ')).toEqual(expect.arrayContaining(['faqSingle', 'faqFirstOpen']))
    expect(keys('FAQ', 'mobile')).not.toContain('faqSingle')
    expect(keys('HERO_BANNER')).not.toContain('faqSingle')
  })
})
