import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { DndContext } from '@dnd-kit/core'
import { SortableContext } from '@dnd-kit/sortable'
import { ApplyConfirmDialog } from '@/components/templates/ApplyConfirmDialog'
import { SectionListItem } from '@/components/content/SectionListItem'
import { SampleReminder } from '@/components/dashboard/SampleReminder'
import { countSampleSettings, sampleKeys } from '@/lib/sampleContent'
import type { Section } from '@/hooks/useSections'
import type { TemplateItem } from '@/hooks/useTemplates'
import { renderWithQuery } from './renderWithQuery'

const codeTemplate: TemplateItem = {
  id: 'tpl-code',
  template_type: 'HOSPITAL',
  name: '다이나',
  description: null,
  thumbnail_url: null,
  css_variables: {},
  section_layouts: [],
  is_active: true,
  min_plan: 'BASIC',
  locked: false,
  code: 'TPL_DYNA',
  renderer: 'code',
  styling: 'scss',
  has_sample_content: true,
}

function makeSection(id: string, samples: boolean[], active = true): Section {
  return {
    id,
    tenant_id: 't-1',
    section_type: 'INTRO',
    label: `섹션 ${id}`,
    display_order: 0,
    is_active: active,
    page_key: 'home',
    settings: samples.map((isSample, i) => ({
      id: `${id}-${i}`,
      field_key: `key_${i}`,
      field_value: '값',
      value_type: 'STRING',
      is_sample: isSample,
    })),
    created_at: '',
    updated_at: '',
  }
}

describe('샘플 콘텐츠 헬퍼 (T-120)', () => {
  it('샘플 키만 고르고, 숨긴 섹션은 세지 않는다', () => {
    const a = makeSection('a', [true, false, true])
    const hidden = makeSection('b', [true], false)
    expect(sampleKeys(a)).toEqual(['key_0', 'key_2'])
    expect(countSampleSettings([a, hidden])).toBe(2)
  })
})

describe('ApplyConfirmDialog — 콘텐츠 모드 (T-120)', () => {
  it('샘플이 있는 템플릿은 기본 "유지"로 적용한다', async () => {
    const user = userEvent.setup()
    const onConfirm = vi.fn()
    renderWithQuery(
      <ApplyConfirmDialog
        template={codeTemplate}
        isApplying={false}
        onConfirm={onConfirm}
        onClose={vi.fn()}
      />,
    )
    expect(screen.getByRole('radio', { name: /내 콘텐츠 유지/ })).toBeChecked()
    expect(screen.getByText(/새 템플릿에만 있는 섹션은 샘플 내용으로/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: '적용하기' }))
    expect(onConfirm).toHaveBeenCalledWith('keep', false)
  })

  it('"샘플로 교체"를 고르면 경고와 함께 replace_with_sample 로 적용한다', async () => {
    const user = userEvent.setup()
    const onConfirm = vi.fn()
    renderWithQuery(
      <ApplyConfirmDialog
        template={codeTemplate}
        isApplying={false}
        onConfirm={onConfirm}
        onClose={vi.fn()}
      />,
    )
    await user.click(screen.getByRole('radio', { name: /템플릿 샘플로 교체/ }))
    expect(screen.getByRole('alert')).toHaveTextContent('템플릿 샘플로 바뀝니다')
    await user.click(screen.getByRole('button', { name: '샘플로 교체하기' }))
    expect(onConfirm).toHaveBeenCalledWith('replace_with_sample', false)
  })

  it('템플릿을 처음 고르는 새 사업체는 "샘플로 교체"를 추천 · 기본 선택 (T-324)', async () => {
    const user = userEvent.setup()
    const onConfirm = vi.fn()
    renderWithQuery(
      <ApplyConfirmDialog
        template={codeTemplate}
        fresh
        isApplying={false}
        onConfirm={onConfirm}
        onClose={vi.fn()}
      />,
    )
    expect(screen.getByRole('radio', { name: /템플릿 샘플로 교체 \(추천\)/ })).toBeChecked()
    expect(screen.getByRole('radio', { name: /내 콘텐츠 유지/ })).not.toHaveAccessibleName(/추천/)
    // 지킬 내용이 없으니 경고 대신 안내
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: '샘플로 교체하기' }))
    expect(onConfirm).toHaveBeenCalledWith('replace_with_sample', false)
  })

  it('롤백 안내는 7일 — 변경 이력은 7일 뒤 지워진다 (T-324)', () => {
    renderWithQuery(
      <ApplyConfirmDialog
        template={codeTemplate}
        isApplying={false}
        onConfirm={vi.fn()}
        onClose={vi.fn()}
      />,
    )
    expect(screen.getByText(/7일 안에는 이전 상태로 롤백/)).toBeInTheDocument()
    expect(screen.queryByText(/언제든/)).not.toBeInTheDocument()
  })

  it('샘플이 없는 템플릿은 선택지를 보여주지 않는다', () => {
    renderWithQuery(
      <ApplyConfirmDialog
        template={{ ...codeTemplate, has_sample_content: false, renderer: 'theme' }}
        isApplying={false}
        onConfirm={vi.fn()}
        onClose={vi.fn()}
      />,
    )
    expect(screen.queryByRole('radio')).not.toBeInTheDocument()
    expect(screen.queryByText(/샘플 내용으로 추가/)).not.toBeInTheDocument()
  })
})

describe('섹션 목록 샘플 배지 (T-120)', () => {
  const renderItem = (section: Section) =>
    render(
      <MemoryRouter>
        <DndContext>
          <SortableContext items={[section.id]}>
            <ul>
              <SectionListItem section={section} onToggle={vi.fn()} isToggling={false} />
            </ul>
          </SortableContext>
        </DndContext>
      </MemoryRouter>,
    )

  it('샘플 값이 남은 섹션에 개수를 표시한다', () => {
    renderItem(makeSection('a', [true, true, false]))
    expect(screen.getByText('샘플 2')).toBeInTheDocument()
  })

  it('휴대폰에서 숨긴 섹션에 표시를 붙인다 (T-037-D)', () => {
    const section = makeSection('m', [false])
    section.settings.push({
      ...section.settings[0],
      id: 'm-mobile',
      field_key: 'mobile_hidden',
      field_value: 'true',
      value_type: 'BOOLEAN',
    })
    renderItem(section)
    expect(screen.getByText('📱 휴대폰 숨김')).toBeInTheDocument()
  })

  it('섹션 종류는 한국어 이름 — 코드형 섹션도 내부 코드(HERO_SLIDER)가 보이지 않는다 (T-319a)', () => {
    renderItem({ ...makeSection('a', [false]), section_type: 'HERO_SLIDER' })
    expect(screen.getByText('메인 비주얼')).toBeInTheDocument()
    expect(screen.queryByText('HERO_SLIDER')).not.toBeInTheDocument()
  })

  it('샘플이 없으면 배지를 표시하지 않는다', () => {
    renderItem(makeSection('a', [false]))
    expect(screen.queryByText(/샘플 \d/)).not.toBeInTheDocument()
  })
})

describe('대시보드 샘플 안내 (T-120)', () => {
  // 개수는 대시보드 통계 sample_count 로 받는다 (T-043-A)
  const renderReminder = (count: number) =>
    render(
      <MemoryRouter>
        <SampleReminder count={count} />
      </MemoryRouter>,
    )

  it('샘플이 남아 있으면 개수와 콘텐츠 링크를 보여준다', () => {
    renderReminder(3)
    expect(screen.getByText('샘플 3개 남음')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '콘텐츠 바꾸러 가기' })).toHaveAttribute(
      'href',
      '/admin/pages',
    )
  })

  it('샘플이 없으면 아무것도 그리지 않는다', () => {
    const { container } = renderReminder(0)
    expect(container).toBeEmptyDOMElement()
  })
})
