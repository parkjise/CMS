import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithQuery } from './renderWithQuery'
import { AiCopyHelper, copyFields } from '@/components/design/AiCopyHelper'
import { useFeatureStore } from '@/stores/featureStore'

// 디자인 편집기 AI 문구 도우미 (T-292, 원본 PM-03) — 넣으면 초안에만

const { post, toastError } = vi.hoisted(() => ({ post: vi.fn(), toastError: vi.fn() }))
vi.mock('@/lib/api', () => ({ api: { post } }))
vi.mock('@cms/ui', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@cms/ui')>()
  return { ...actual, toast: { success: vi.fn(), error: toastError } }
})

const settings = [
  { field_key: 'main_title', field_value: '옛 제목', value_type: 'STRING' },
  { field_key: 'sub_copy_text', field_value: '부제', value_type: 'STRING' },
  { field_key: 'cta_url', field_value: '/', value_type: 'URL' },
  { field_key: 'title_style', field_value: 'bold', value_type: 'STRING' },
  { field_key: 'cards', field_value: '[]', value_type: 'JSON' },
]

const enable = (on: boolean) =>
  useFeatureStore.setState({ isEnabled: (key: string) => on && key === 'AI_COPY_SUGGEST' } as never)

beforeEach(() => {
  post.mockReset()
  toastError.mockReset()
  enable(true)
})

describe('AiCopyHelper', () => {
  it('문구 칸만 고른다', () => {
    expect(copyFields(settings).map((f) => f.field_key)).toEqual(['main_title', 'sub_copy_text'])
  })

  it('추천받아 고른 칸에 넣는다 (초안)', async () => {
    post.mockResolvedValue({ data: { data: { suggestions: ['새 제목 하나', '새 제목 둘'] } } })
    const onApply = vi.fn().mockResolvedValue(undefined)
    const user = userEvent.setup()
    renderWithQuery(
      <AiCopyHelper
        sectionType="HERO_BANNER"
        settings={settings}
        selectedField="main_title"
        onApply={onApply}
      />
    )
    const panel = screen.getByRole('region', { name: 'AI 문구 도우미' })
    expect(within(panel).getByText(/초안이에요/)).toBeInTheDocument()
    await user.selectOptions(within(panel).getByLabelText('말투'), 'warm')
    await user.click(within(panel).getByRole('button', { name: '문구 추천받기' }))
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith('/v1/ai/suggest-copy', {
        section_type: 'HERO_BANNER',
        field: 'main_title',
        current_value: '옛 제목',
        tone: 'warm',
        count: 3,
      })
    )
    const list = await within(panel).findByRole('list', { name: '추천 문구' })
    await user.click(within(list).getAllByRole('button', { name: '넣기' })[1])
    expect(onApply).toHaveBeenCalledWith('main_title', '새 제목 둘')
  })

  it('실패하면 직접 쓰라고 안내', async () => {
    post.mockRejectedValue(new Error('down'))
    const user = userEvent.setup()
    renderWithQuery(
      <AiCopyHelper sectionType="TEXT" settings={settings} selectedField={null} onApply={vi.fn()} />
    )
    await user.click(screen.getByRole('button', { name: '문구 추천받기' }))
    await waitFor(() => expect(toastError).toHaveBeenCalled())
  })

  it('기능이 꺼졌거나 문구 칸이 없으면 숨긴다', () => {
    enable(false)
    const view = renderWithQuery(
      <AiCopyHelper sectionType="TEXT" settings={settings} selectedField={null} onApply={vi.fn()} />
    )
    expect(screen.queryByRole('region', { name: 'AI 문구 도우미' })).not.toBeInTheDocument()
    view.unmount()
    enable(true)
    renderWithQuery(
      <AiCopyHelper sectionType="MAP" settings={[]} selectedField={null} onApply={vi.fn()} />
    )
    expect(screen.queryByRole('region', { name: 'AI 문구 도우미' })).not.toBeInTheDocument()
  })
})
