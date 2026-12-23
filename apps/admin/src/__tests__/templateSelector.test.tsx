import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { TemplateCard } from '@/components/templates/TemplateCard'
import { IndustryFilterTabs } from '@/components/templates/IndustryFilterTabs'
import { ApplyConfirmDialog } from '@/components/templates/ApplyConfirmDialog'
import { sellableTemplates, type TemplateItem } from '@/hooks/useTemplates'
import { renderWithQuery } from './renderWithQuery'

const baseTemplate: TemplateItem = {
  id: 'tpl-1',
  template_type: 'HOSPITAL',
  name: '웜 트러스트',
  description: '신뢰감 있는 템플릿',
  thumbnail_url: '/templates/warm-trust.svg',
  css_variables: { primary: '#d97706' },
  section_layouts: ['HERO_BANNER'],
  is_active: true,
  min_plan: 'BASIC',
  locked: false,
}

describe('TemplateCard', () => {
  it('이름·추천 업종 태그를 표시하고 적용/미리보기 버튼이 동작한다', async () => {
    const user = userEvent.setup()
    const onApply = vi.fn()
    const onPreview = vi.fn()
    render(
      <TemplateCard
        template={baseTemplate}
        isCurrent={false}
        onApply={onApply}
        onPreview={onPreview}
      />,
    )
    expect(screen.getByText('웜 트러스트')).toBeInTheDocument()
    expect(screen.getByText('병원·의원')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /미리보기/ }))
    expect(onPreview).toHaveBeenCalledWith(baseTemplate)

    await user.click(screen.getByRole('button', { name: '적용하기' }))
    expect(onApply).toHaveBeenCalledWith(baseTemplate)
  })

  it('잠긴 템플릿은 잠금 표시와 함께 적용 버튼이 비활성화된다', () => {
    render(
      <TemplateCard
        template={{ ...baseTemplate, locked: true, min_plan: 'PREMIUM' }}
        isCurrent={false}
        onApply={vi.fn()}
        onPreview={vi.fn()}
      />,
    )
    expect(screen.getByText('PREMIUM 플랜 전용')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '적용하기' })).toBeDisabled()
  })

  it('현재 적용 중이면 "적용 중" 뱃지와 비활성 버튼을 표시한다', () => {
    render(
      <TemplateCard
        template={baseTemplate}
        isCurrent
        onApply={vi.fn()}
        onPreview={vi.fn()}
      />,
    )
    // 뱃지 + 버튼 두 곳에 "적용 중" 표기
    expect(screen.getAllByText('적용 중').length).toBeGreaterThanOrEqual(1)
    expect(screen.getByRole('button', { name: '적용 중' })).toBeDisabled()
  })

  it('적용 중이고 홈페이지 보기가 있으면 [내 홈페이지 보기]로 (T-369)', async () => {
    const onViewSite = vi.fn()
    render(
      <TemplateCard
        template={baseTemplate}
        isCurrent
        onApply={vi.fn()}
        onPreview={vi.fn()}
        onViewSite={onViewSite}
      />,
    )
    await userEvent.setup().click(screen.getByRole('button', { name: /내 홈페이지 보기/ }))
    expect(onViewSite).toHaveBeenCalled()
    expect(screen.getByText('적용 중')).toBeInTheDocument()
  })
})

describe('IndustryFilterTabs', () => {
  it('전체/업종 탭 클릭 시 onChange가 호출된다', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<IndustryFilterTabs value={null} onChange={onChange} />)

    await user.click(screen.getByRole('tab', { name: '펜션·숙박' }))
    expect(onChange).toHaveBeenCalledWith('PENSION')

    await user.click(screen.getByRole('tab', { name: '전체' }))
    expect(onChange).toHaveBeenCalledWith(null)
  })

  it('음식점 업종 탭 (T-301)', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<IndustryFilterTabs value={null} onChange={onChange} />)
    await user.click(screen.getByRole('tab', { name: '음식점·카페' }))
    expect(onChange).toHaveBeenCalledWith('RESTAURANT')
  })
})

describe('ApplyConfirmDialog', () => {
  it('콘텐츠 유지 안내를 보여주고 확인 시 onConfirm을 호출한다', async () => {
    const user = userEvent.setup()
    const onConfirm = vi.fn()
    renderWithQuery(
      <ApplyConfirmDialog
        template={baseTemplate}
        isApplying={false}
        onConfirm={onConfirm}
        onClose={vi.fn()}
      />,
    )
    expect(
      screen.getByText(/콘텐츠는 그대로 유지됩니다/),
    ).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: '적용하기' }))
    expect(onConfirm).toHaveBeenCalled()
  })

  it('template이 null이면 다이얼로그를 렌더링하지 않는다', () => {
    renderWithQuery(
      <ApplyConfirmDialog
        template={null}
        isApplying={false}
        onConfirm={vi.fn()}
        onClose={vi.fn()}
      />,
    )
    expect(screen.queryByText('이 템플릿을 적용할까요?')).not.toBeInTheDocument()
  })
})

describe('코드형 템플릿 표시 · 미리보기 (T-125)', () => {
  it('코드형 템플릿 카드는 전용 디자인 · 샘플 포함 배지를 보여준다', () => {
    render(
      <TemplateCard
        template={{ ...baseTemplate, renderer: 'code', code: 'TPL_DYNA', has_sample_content: true }}
        isCurrent={false}
        onApply={vi.fn()}
        onPreview={vi.fn()}
      />,
    )
    expect(screen.getByText('전용 디자인 · 서브 페이지 포함')).toBeInTheDocument()
    expect(screen.getByText('샘플 문구·이미지 포함')).toBeInTheDocument()
  })

  it('테마형 카드에는 배지가 없다', () => {
    render(<TemplateCard template={baseTemplate} isCurrent={false} onApply={vi.fn()} onPreview={vi.fn()} />)
    expect(screen.queryByText('전용 디자인 · 서브 페이지 포함')).not.toBeInTheDocument()
  })

  it('미리보기 식별자: 코드형은 코드, 테마형은 ID', async () => {
    const { previewTemplateRef, buildTemplatePreviewUrl } = await import('@/lib/previewUrl')
    expect(previewTemplateRef({ id: 'uuid-1', code: 'TPL_DYNA' })).toBe('TPL_DYNA')
    expect(previewTemplateRef({ id: 'uuid-1', code: null })).toBe('uuid-1')
    expect(buildTemplatePreviewUrl('demo', 'TPL_DYNA')).toBe('http://localhost:3000/demo/preview?tpl=TPL_DYNA')
  })
})

describe('적용 확인 — 템플릿별 구성 보관 안내 (T-308, 기획서 11.12)', () => {
  const code: TemplateItem = { ...baseTemplate, renderer: 'code', has_sample_content: true }

  it('보관 · 되살림 · 처음 구성 페이지 수를 알린다', () => {
    renderWithQuery(
      <ApplyConfirmDialog
        template={code}
        impact={{ archived_count: 12, restored_count: 30, fresh_page_count: 2 }}
        isApplying={false}
        onConfirm={vi.fn()}
        onClose={vi.fn()}
      />,
    )
    expect(screen.getByText(/쓰던 블록 12개는 보관돼요/)).toBeInTheDocument()
    expect(screen.getByText(/블록 30개\)이 그대로/)).toBeInTheDocument()
    expect(screen.getByText(/2개 페이지는 이 템플릿 처음 구성/)).toBeInTheDocument()
    expect(screen.getByText(/콘텐츠 · 게시판 글 · 사업체 정보는 그대로/)).toBeInTheDocument()
    expect(screen.queryByText(/콘텐츠는 그대로 유지됩니다/)).not.toBeInTheDocument()
    expect(screen.getByText(/지금 구성은 보관하고/)).toBeInTheDocument()
  })

  it('고친 글이 옮겨지는 블록 수를 알린다 (T-327)', () => {
    renderWithQuery(
      <ApplyConfirmDialog
        template={code}
        impact={{ archived_count: 12, restored_count: 0, fresh_page_count: 22, carried_count: 3 }}
        isApplying={false}
        onConfirm={vi.fn()}
        onClose={vi.fn()}
      />,
    )
    expect(screen.getByText(/직접 고친 블록 3개의 글·이미지는/)).toBeInTheDocument()
  })

  it('보관할 블록이 없으면 예전 안내 그대로', () => {
    renderWithQuery(
      <ApplyConfirmDialog
        template={code}
        impact={{ archived_count: 0, restored_count: 0, fresh_page_count: 0 }}
        isApplying={false}
        onConfirm={vi.fn()}
        onClose={vi.fn()}
      />,
    )
    expect(screen.getByText(/콘텐츠는 그대로 유지됩니다/)).toBeInTheDocument()
    expect(screen.queryByText(/보관돼요/)).not.toBeInTheDocument()
  })
})

describe('sellableTemplates (T-312)', () => {
  const theme: TemplateItem = { ...baseTemplate, id: 'theme-1', renderer: 'theme' }
  const legacy: TemplateItem = { ...baseTemplate, id: 'theme-2' }
  const code: TemplateItem = { ...baseTemplate, id: 'code-1', renderer: 'code', code: 'TPL_DYNA' }

  it('판매 중인 코드형만 보여 준다', () => {
    expect(sellableTemplates([theme, legacy, code], null).map((t) => t.id)).toEqual(['code-1'])
  })

  it('지금 쓰는 테마형은 남긴다', () => {
    expect(sellableTemplates([theme, legacy, code], 'theme-2').map((t) => t.id)).toEqual([
      'theme-2',
      'code-1',
    ])
  })
})
