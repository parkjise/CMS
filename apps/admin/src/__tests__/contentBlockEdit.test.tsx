import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { renderWithQuery } from './renderWithQuery'
import type { ContentBlock, ContentBlockVersion } from '@/hooks/useContentBlocks'
import { ContentBlockEditPage } from '@/pages/ContentBlockEditPage'
import { ContentBlocksPage } from '@/pages/ContentBlocksPage'
import { useAuthStore } from '@/stores/authStore'

// 공통 블록 직접 등록 · 종류 탭 · 복제 · 미리보기 · 버전 (T-280, 원본 CM-04)

const { get, post, put, toastSuccess, toastError } = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  put: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}))
vi.mock('@/lib/api', () => ({ api: { get, post, put, delete: vi.fn() } }))
vi.mock('@cms/ui', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@cms/ui')>()
  return { ...actual, toast: { success: toastSuccess, error: toastError } }
})

const block = (id: string, over: Partial<ContentBlock> = {}): ContentBlock => ({
  id,
  name: `블록 ${id}`,
  section_type: 'TEXT',
  type_label: '텍스트',
  usage: [],
  settings: [{ field_key: 'text', field_value: '처음 글', value_type: 'STRING' }],
  version: 2,
  updated_at: '2026-12-02T00:00:00Z',
  ...over,
})

const versions: ContentBlockVersion[] = [
  {
    version: 2,
    name: '안내 문구',
    source: 'edit',
    memo: null,
    author_email: 'owner@example.com',
    created_at: '2026-12-02T01:00:00Z',
    is_current: true,
    changed: ['text'],
    settings: [],
  },
  {
    version: 1,
    name: '안내 문구',
    source: 'create',
    memo: null,
    author_email: null,
    created_at: '2026-12-01T01:00:00Z',
    is_current: false,
    changed: [],
    settings: [],
  },
]

let blocks: ContentBlock[]

beforeEach(() => {
  for (const fn of [get, post, put, toastSuccess, toastError]) fn.mockReset()
  blocks = [
    block('b1', {
      name: '안내 문구',
      usage: [
        { section_id: 's1', label: '안내', page_key: 'home', is_active: true },
        { section_id: 's2', label: '안내', page_key: 'about', is_active: true },
      ],
    }),
    block('b2', { name: '질문 모음', section_type: 'FAQ', type_label: '자주 묻는 질문' }),
    block('b3', { name: '상담 버튼', section_type: 'CTA', type_label: '행동 유도 (CTA)' }),
  ]
  get.mockImplementation((url: string) => {
    if (url === '/v1/contents/blocks') return Promise.resolve({ data: { data: blocks } })
    if (url === '/v1/contents/blocks/kinds')
      return Promise.resolve({
        data: {
          data: [
            { section_type: 'CTA', variant: null, label: '행동 유도 (CTA)' },
            { section_type: 'FAQ', variant: null, label: '자주 묻는 질문' },
          ],
        },
      })
    if (url.endsWith('/versions')) return Promise.resolve({ data: { data: versions } })
    const id = url.split('/').at(-1)
    return Promise.resolve({ data: { data: blocks.find((b) => b.id === id) } })
  })
  post.mockImplementation((url: string) => {
    if (url.endsWith('/preview')) return Promise.resolve({ data: { data: { token: 'tok9' } } })
    if (url.endsWith('/duplicate'))
      return Promise.resolve({ data: { data: block('b4', { name: '안내 문구 (복사본)' }) } })
    if (url === '/v1/contents/blocks') return Promise.resolve({ data: { data: block('new') } })
    return Promise.resolve({ data: { data: blocks[0] } })
  })
  put.mockResolvedValue({ data: { data: blocks[0] } })
  useAuthStore.setState({ user: { role: 'TENANT_ADMIN' }, tenantSlug: 'clinic' } as never)
})

const renderAt = (url: string) =>
  renderWithQuery(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route path="/admin/contents/blocks" element={<ContentBlocksPage />} />
        <Route path="/admin/contents/blocks/:blockId" element={<ContentBlockEditPage />} />
      </Routes>
    </MemoryRouter>
  )

describe('ContentBlocksPage (T-280)', () => {
  it('종류 탭으로 나누고 카드에 사용 수를 보여 준다', async () => {
    const user = userEvent.setup()
    renderAt('/admin/contents/blocks')
    const list = await screen.findByRole('list', { name: '공통 블록 목록' })
    expect(within(list).getByText('사용 2곳')).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: '전체 3' })).toBeInTheDocument()
    // 기타(텍스트)가 있으면 기타 탭도
    expect(screen.getByRole('tab', { name: '기타 1' })).toBeInTheDocument()
    await user.click(screen.getByRole('tab', { name: 'FAQ 1' }))
    expect(within(list).getByText('질문 모음')).toBeInTheDocument()
    expect(within(list).queryByText('안내 문구')).not.toBeInTheDocument()
    await user.click(screen.getByRole('tab', { name: '배너 0' }))
    expect(screen.getByText('이 종류의 블록이 없어요.')).toBeInTheDocument()
  })

  it('블록 등록 — 종류를 고르면 이름을 채우고 만든다', async () => {
    const user = userEvent.setup()
    renderAt('/admin/contents/blocks')
    await user.click(await screen.findByRole('button', { name: '블록 등록' }))
    const dialog = await screen.findByRole('dialog')
    await waitFor(() => expect(within(dialog).getByRole('option', { name: '자주 묻는 질문' })).toBeInTheDocument())
    await user.selectOptions(within(dialog).getByLabelText('블록 종류'), 'FAQ:')
    expect(within(dialog).getByLabelText('이름')).toHaveValue('자주 묻는 질문')
    await user.click(within(dialog).getByRole('button', { name: '만들기' }))
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith('/v1/contents/blocks', {
        section_type: 'FAQ',
        variant: null,
        name: '자주 묻는 질문',
      })
    )
  })

  it('복제 · 버전 이력에서 되돌리기', { timeout: 15000 }, async () => {
    const user = userEvent.setup()
    renderAt('/admin/contents/blocks')
    await user.click(await screen.findByRole('button', { name: '안내 문구 복제' }))
    await waitFor(() => expect(post).toHaveBeenCalledWith('/v1/contents/blocks/b1/duplicate'))
    expect(toastSuccess).toHaveBeenCalledWith("'안내 문구 (복사본)'(으)로 복제했어요.")

    await user.click(screen.getByRole('button', { name: '안내 문구 버전 이력' }))
    const dialog = await screen.findByRole('dialog')
    expect(await within(dialog).findByText('바뀐 곳: 내용')).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: '이 버전으로' }))
    expect(within(dialog).getByRole('alert')).toHaveTextContent('이 블록을 쓰는 2곳도 함께 바뀌어요')
    await user.click(within(dialog).getByRole('button', { name: '되돌리기 확인' }))
    await waitFor(() => expect(post).toHaveBeenCalledWith('/v1/contents/blocks/b1/versions/1/rollback'))
  })
})

describe('ContentBlockEditPage (T-280)', () => {
  it('섹션과 같은 폼으로 고치고, 쓰는 곳도 함께 바뀐다고 알린다', { timeout: 15000 }, async () => {
    const user = userEvent.setup()
    renderAt('/admin/contents/blocks/b1')
    expect(await screen.findByRole('heading', { name: '안내 문구' })).toBeInTheDocument()
    expect(screen.getByRole('note')).toHaveTextContent('2곳이 함께 바뀌어요')
    const text = screen.getByLabelText('내용')
    await user.clear(text)
    await user.type(text, '새 안내')
    await user.click(screen.getByRole('button', { name: '변경사항 저장' }))
    await waitFor(() =>
      expect(put).toHaveBeenCalledWith('/v1/contents/blocks/b1/settings', {
        settings: [{ field_key: 'text', field_value: '새 안내', value_type: 'STRING' }],
      })
    )
    expect(toastSuccess).toHaveBeenCalledWith('저장했어요. 이 블록을 쓰는 2곳도 바뀌었어요.')
  })

  it('미리보기는 저장하지 않은 값으로 이 블록만 새 탭에 연다', { timeout: 15000 }, async () => {
    const win = { location: { href: '' }, close: vi.fn(), opener: {} }
    const open = vi.spyOn(window, 'open').mockReturnValue(win as never)
    const user = userEvent.setup()
    renderAt('/admin/contents/blocks/b1')
    const text = await screen.findByLabelText('내용')
    await user.clear(text)
    await user.type(text, '미리 볼 글')
    await user.click(screen.getByRole('button', { name: '미리보기' }))
    await waitFor(() => expect(win.location.href).toContain('/clinic/preview?draft=tok9'))
    expect(post).toHaveBeenCalledWith('/v1/contents/blocks/b1/preview', {
      settings: [{ field_key: 'text', field_value: '미리 볼 글', value_type: 'STRING' }],
    })
    expect(put).not.toHaveBeenCalled()
    open.mockRestore()
  })

  it('없는 블록은 안내한다', async () => {
    renderAt('/admin/contents/blocks/none')
    expect(await screen.findByText(/공통 블록을 찾을 수 없습니다/)).toBeInTheDocument()
  })
})
