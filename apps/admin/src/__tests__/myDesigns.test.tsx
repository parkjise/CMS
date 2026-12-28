import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithQuery } from './renderWithQuery'
import { DesignLibraryPanel } from '@/components/design/DesignLibrary'
import { SaveDesignButton } from '@/components/design/SaveDesignButton'
import type { Page } from '@/hooks/usePages'
import type { DraftSection } from '@/hooks/usePageDraft'
import { useAuthStore } from '@/stores/authStore'
import { useDesignStore } from '@/stores/designStore'

// T-389 내 디자인 — 오른쪽 패널 [내 디자인 저장] · 라이브러리 [내 디자인] 넣기 · 이름 바꾸기 · 지우기

const { get, post, patch, del, insert, undo, flush, toastAction, toastError } = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  patch: vi.fn(),
  del: vi.fn(),
  insert: vi.fn(),
  undo: vi.fn(),
  flush: vi.fn(),
  toastAction: vi.fn(),
  toastError: vi.fn(),
}))
vi.mock('@/lib/api', () => ({ api: { get, post, patch, delete: del } }))
vi.mock('@/hooks/useLibraryInsert', () => ({
  useLibraryInsert: () => ({ insert, undo, busy: false }),
}))
vi.mock('@/hooks/useDesignSession', () => ({
  useDesignSession: () => ({ flush, apply: vi.fn(), undo: vi.fn() }),
}))
vi.mock('@cms/ui', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@cms/ui')>()
  return {
    ...actual,
    toast: { ...actual.toast, action: toastAction, error: toastError, success: vi.fn() },
  }
})

const page = { id: 'p1', page_key: 'about', title: '회사소개' } as Page
const block = (over: Partial<DraftSection> = {}): DraftSection =>
  ({
    id: 's2',
    label: '브랜드 소개',
    section_type: 'CONTENT_BLOCK',
    display_order: 1,
    parent_section_id: null,
    settings: [{ field_key: 'layout', field_value: 'corp-greeting' }],
    style: {},
    ...over,
  }) as unknown as DraftSection

const ADDABLE = [
  { section_type: 'CONTENT_BLOCK', variant: 'corp-greeting', label: '대표 인사말' },
  { section_type: 'CONTENT_BLOCK', variant: 'common-map', label: '지도' },
]
const DESIGNS = [
  {
    id: 'd1',
    name: '따뜻한 인사말',
    section_type: 'CONTENT_BLOCK',
    variant: 'corp-greeting',
    created_at: '2026-12-27T03:00:00Z',
  },
  {
    id: 'd2',
    name: '예전 메뉴',
    section_type: 'CONTENT_BLOCK',
    variant: 'menu-showcase',
    created_at: '2026-12-26T03:00:00Z',
  },
]
let designs = DESIGNS
let limit = 30

beforeEach(() => {
  for (const fn of [get, post, patch, del, insert, undo, flush, toastAction, toastError])
    fn.mockReset()
  designs = DESIGNS
  limit = 30
  window.localStorage.clear()
  useAuthStore.setState({ user: { role: 'TENANT_ADMIN' }, tenantSlug: 'qa' } as never)
  useDesignStore.getState().reset()
  useDesignStore.setState({ selection: { sectionId: 's2', field: null } as never })
  get.mockImplementation(async (url: string) => {
    if (url.includes('/saved-designs')) return { data: { data: { designs, limit } } }
    if (url.includes('/sections/looks'))
      return { data: { data: { code: null, blocks: {}, header: null, footer: null } } }
    if (url.includes('/templates'))
      return { data: { data: { templates: [], current_template_id: null } } }
    return { data: { data: { can_add: true, reason: null, addable_types: ADDABLE } } }
  })
  post.mockResolvedValue({ data: { data: { id: 'd9', name: '새 디자인' } } })
  patch.mockResolvedValue({})
  del.mockResolvedValue({})
  flush.mockResolvedValue(true)
  insert.mockResolvedValue({ id: 'new1', label: '따뜻한 인사말' })
  undo.mockResolvedValue(true)
})

const openMine = async () => {
  renderWithQuery(<DesignLibraryPanel page={page} sections={[block()]} />)
  await userEvent.click(await screen.findByRole('button', { name: '내 디자인' }))
  return screen.findByRole('list', { name: '내 디자인 목록' })
}

describe('라이브러리 [내 디자인]', () => {
  it('저장한 것 · 개수, 누르면 고른 블록 아래에 넣고 [되돌리기]', async () => {
    const list = await openMine()
    expect(screen.getByText(/2 \/ 30개/)).toBeInTheDocument()
    const card = within(list).getByRole('button', { name: /^따뜻한 인사말.*저장/ })
    expect(card).toHaveAttribute('title', '눌러서 ‘브랜드 소개’ 아래에 넣어요')
    await userEvent.click(card)
    expect(insert).toHaveBeenCalledWith(
      { ...ADDABLE[0], label: '따뜻한 인사말' },
      's2',
      expect.any(Function)
    )
    // 만드는 방법은 내 디자인 넣기
    await insert.mock.calls[0][2]()
    expect(post).toHaveBeenCalledWith('/v1/saved-designs/d1/insert', { page_key: 'about' })
    await waitFor(() => expect(toastAction).toHaveBeenCalled())
    toastAction.mock.calls[0][1].onClick()
    expect(undo).toHaveBeenCalledWith('new1')
  })

  it('이 페이지에 못 넣는 종류는 흐리게 이유', async () => {
    const list = await openMine()
    const old = within(list).getByRole('button', { name: /^예전 메뉴.*저장/ })
    expect(old).toBeDisabled()
    expect(
      within(list).getByText('이 페이지에는 이 종류 블록을 넣을 수 없어요.')
    ).toBeInTheDocument()
  })

  it('검색은 이름에서', async () => {
    await openMine()
    await userEvent.type(screen.getByRole('searchbox', { name: '디자인 검색' }), '인사')
    expect(
      within(screen.getByRole('list', { name: '내 디자인 목록' })).getAllByRole('listitem')
    ).toHaveLength(1)
  })

  it('이름 바꾸기 · 지우기 (확인 창)', async () => {
    const list = await openMine()
    await userEvent.click(within(list).getByRole('button', { name: '따뜻한 인사말 이름 바꾸기' }))
    const name = within(screen.getByRole('dialog')).getByLabelText('이름')
    await userEvent.clear(name)
    await userEvent.type(name, '봄 인사말')
    await userEvent.click(screen.getByRole('button', { name: '바꾸기' }))
    await waitFor(() =>
      expect(patch).toHaveBeenCalledWith('/v1/saved-designs/d1', { name: '봄 인사말' })
    )

    await userEvent.click(within(list).getByRole('button', { name: '예전 메뉴 지우기' }))
    expect(screen.getByRole('dialog')).toHaveTextContent('이미 페이지에 넣은 블록은 그대로 남아요')
    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: '지우기' })
    )
    await waitFor(() => expect(del).toHaveBeenCalledWith('/v1/saved-designs/d2'))
  })

  it('저장한 게 없으면 안내 · 보기 전용은 이름 바꾸기 · 지우기 없음', async () => {
    designs = []
    const { unmount } = renderWithQuery(<DesignLibraryPanel page={page} sections={[block()]} />)
    await userEvent.click(await screen.findByRole('button', { name: '내 디자인' }))
    expect(await screen.findByText(/아직 저장한 디자인이 없어요/)).toBeInTheDocument()
    unmount()
    designs = DESIGNS
    useAuthStore.setState({ user: { role: 'TENANT_VIEWER' }, tenantSlug: 'qa' } as never)
    const list = await openMine()
    expect(within(list).queryByRole('button', { name: /이름 바꾸기/ })).toBeNull()
    expect(within(list).queryByRole('button', { name: /지우기/ })).toBeNull()
  })
})

describe('[내 디자인 저장]', () => {
  it('이름(처음은 블록 이름) → 고친 것 먼저 저장 → 서버에 저장 · 알림', async () => {
    renderWithQuery(<SaveDesignButton pageId="p1" section={block()} />)
    await userEvent.click(await screen.findByRole('button', { name: '내 디자인 저장' }))
    const name = within(screen.getByRole('dialog')).getByLabelText('이름')
    expect(name).toHaveValue('브랜드 소개')
    await userEvent.clear(name)
    expect(screen.getByRole('button', { name: '저장' })).toBeDisabled()
    await userEvent.type(name, '따뜻한 인사말')
    await userEvent.click(screen.getByRole('button', { name: '저장' }))
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith('/v1/saved-designs', {
        section_id: 's2',
        name: '따뜻한 인사말',
      })
    )
    expect(flush).toHaveBeenCalled()
    await waitFor(() => expect(toastAction).toHaveBeenCalled())
    expect(toastAction.mock.calls[0][0]).toBe('‘따뜻한 인사말’을(를) 내 디자인에 저장했어요.')
    toastAction.mock.calls[0][1].onClick()
    expect(useDesignStore.getState().leftPanel).toBe('design')
  })

  it('저장 못 한 변경이 있으면 저장하지 않는다', async () => {
    flush.mockResolvedValue(false)
    renderWithQuery(<SaveDesignButton pageId="p1" section={block()} />)
    await userEvent.click(await screen.findByRole('button', { name: '내 디자인 저장' }))
    await userEvent.click(screen.getByRole('button', { name: '저장' }))
    await waitFor(() => expect(toastError).toHaveBeenCalled())
    expect(post).not.toHaveBeenCalled()
  })

  it('얹은 요소 · 30개가 찼을 때 · 보기 전용은 흐리게 이유', async () => {
    const { unmount } = renderWithQuery(
      <SaveDesignButton pageId="p1" section={block({ parent_section_id: 's1' })} />
    )
    expect(await screen.findByRole('button', { name: '내 디자인 저장' })).toBeDisabled()
    expect(screen.getByText(/얹은 요소는 저장할 수 없어요/)).toBeInTheDocument()
    unmount()
    limit = 2
    const second = renderWithQuery(<SaveDesignButton pageId="p1" section={block()} />)
    expect(await screen.findByText(/2개까지예요/)).toBeInTheDocument()
    second.unmount()
    limit = 30
    useAuthStore.setState({ user: { role: 'TENANT_VIEWER' }, tenantSlug: 'qa' } as never)
    renderWithQuery(<SaveDesignButton pageId="p1" section={block()} />)
    expect(await screen.findByText(/보기 전용 계정/)).toBeInTheDocument()
  })
})
