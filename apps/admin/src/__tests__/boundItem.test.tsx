import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithQuery } from './renderWithQuery'
import { BoundItemPanel } from '@/components/design/BoundItemPanel'
import { BoardPostsNotice } from '@/components/design/BoardPostsNotice'
import { type BoundItem, boundTarget, contentPatch, postEditPath } from '@/lib/boundItem'
import { useAuthStore } from '@/stores/authStore'
import { useDesignStore } from '@/stores/designStore'

// T-378d — 연결된 메뉴 칸 바로 고치기 · 게시판 글 안내

const { get, patch, toastSuccess, toastError } = vi.hoisted(() => ({
  get: vi.fn(),
  patch: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}))
vi.mock('@/lib/api', () => ({ api: { get, patch } }))
vi.mock('@cms/ui', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@cms/ui')>()
  return { ...actual, toast: { success: toastSuccess, error: toastError } }
})

const item = (over: Partial<BoundItem> = {}): BoundItem => ({
  source_kind: 'content_type',
  source_id: 't1',
  source_name: '메뉴',
  item_id: 'i2',
  title: '라구 파스타',
  status: 'PUBLISHED',
  published_at: '2026-12-20',
  editable: true,
  fields: [
    {
      slot: 'image_url',
      label: '사진',
      field: 'thumbnail',
      kind: 'image',
      value: 'https://x/a.webp',
      editable: false,
    },
    {
      slot: 'name',
      label: '이름',
      field: 'title',
      kind: 'text',
      value: '라구 파스타',
      editable: true,
    },
    {
      slot: 'price',
      label: '가격',
      field: 'field:price',
      kind: 'text',
      value: '29,000',
      editable: true,
    },
  ],
  ...over,
})

const select = (exactField: string | null) => useDesignStore.setState({ exactField })

beforeEach(() => {
  for (const fn of [get, patch, toastSuccess, toastError]) fn.mockReset()
  useAuthStore.setState({ user: { role: 'TENANT_ADMIN' } } as never)
  get.mockResolvedValue({ data: { data: item() } })
  patch.mockResolvedValue({ data: { data: {} } })
})

describe('boundTarget · contentPatch', () => {
  it('목록 칸은 몇 번째 항목의 어느 자리, 한 항목 블록은 자리 이름만', () => {
    const list = { bound_keys: ['dishes'] }
    expect(boundTarget(list, 'dishes.1.price')).toEqual({ index: 1, slot: 'price' })
    expect(boundTarget(list, 'title')).toBeNull()
    expect(boundTarget(list, 'dishes.x.price')).toBeNull()
    expect(boundTarget({ bound_keys: ['title', 'body'] }, 'title')).toEqual({
      index: 0,
      slot: 'title',
    })
    expect(boundTarget({}, 'dishes.0.name')).toBeNull()
  })

  it('글자 칸만 수정 요청으로', () => {
    expect(contentPatch('title', ' 새 이름 ')).toEqual({ title: '새 이름' })
    expect(contentPatch('summary', '설명')).toEqual({ summary: '설명' })
    expect(contentPatch('field:price', '31,000')).toEqual({ data: { price: '31,000' } })
    expect(contentPatch('thumbnail', 'x')).toBeNull()
    expect(postEditPath('b1', 'p1')).toBe('/admin/boards/b1/posts/p1/edit')
  })
})

describe('BoundItemPanel', () => {
  it('연결 칸이 아니면 아무것도 그리지 않는다', () => {
    select('title')
    const { container } = renderWithQuery(
      <BoundItemPanel section={{ id: 's1', bound_keys: ['dishes'] }} />
    )
    expect(container).toBeEmptyDOMElement()
    expect(get).not.toHaveBeenCalled()
  })

  it('누른 메뉴의 콘텐츠를 보여 주고 고치면 콘텐츠에 저장 · 캔버스 다시 그림', async () => {
    select('dishes.1.price')
    const reload = vi.spyOn(useDesignStore.getState(), 'reloadCanvas')
    useDesignStore.setState({ reloadCanvas: reload })
    renderWithQuery(<BoundItemPanel section={{ id: 's1', bound_keys: ['dishes'] }} />)
    expect(await screen.findByText('콘텐츠 › 메뉴')).toBeInTheDocument()
    expect(get).toHaveBeenCalledWith('/v1/sections/s1/data-source/items/1')
    expect(screen.getByText(/다른 페이지의 같은 항목도 함께 바뀌어요/)).toBeInTheDocument()
    // 사진은 읽기만
    expect(screen.getByText(/https:\/\/x\/a.webp · 콘텐츠에서 고쳐요/)).toBeInTheDocument()
    const price = screen.getByLabelText('가격')
    expect(price).toHaveFocus()
    await userEvent.clear(price)
    await userEvent.type(price, '31,000{Enter}')
    await waitFor(() =>
      expect(patch).toHaveBeenCalledWith('/v1/contents/items/i2', { data: { price: '31,000' } })
    )
    expect(toastSuccess).toHaveBeenCalled()
    expect(reload).toHaveBeenCalled()
    expect(screen.getByRole('link', { name: /콘텐츠에서 열기/ })).toHaveAttribute(
      'href',
      '/admin/contents/i2'
    )
  })

  it('제목은 비우면 저장하지 않는다', async () => {
    select('dishes.1.name')
    renderWithQuery(<BoundItemPanel section={{ id: 's1', bound_keys: ['dishes'] }} />)
    const name = await screen.findByLabelText('이름')
    await userEvent.clear(name)
    await userEvent.tab()
    expect(patch).not.toHaveBeenCalled()
    expect(toastError).toHaveBeenCalledWith('제목은 비울 수 없어요.')
    expect(name).toHaveValue('라구 파스타')
  })

  it('게시판 글은 읽기만 · [이 글 고치기] 새 탭', async () => {
    get.mockResolvedValue({
      data: {
        data: item({
          source_kind: 'board',
          source_id: 'b1',
          source_name: '공지사항',
          item_id: 'p9',
          editable: false,
        }),
      },
    })
    select('posts.0.title')
    renderWithQuery(<BoundItemPanel section={{ id: 's1', bound_keys: ['posts'] }} />)
    expect(await screen.findByText('게시판 › 공지사항')).toBeInTheDocument()
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
    const link = screen.getByRole('link', { name: /이 글 고치기/ })
    expect(link).toHaveAttribute('href', '/admin/boards/b1/posts/p9/edit')
    expect(link).toHaveAttribute('target', '_blank')
  })

  it('항목을 못 찾으면 서버 안내', async () => {
    get.mockRejectedValue({
      response: {
        status: 400,
        data: {
          error: {
            code: 'VALIDATION_ERROR',
            message: '이 블록은 항목을 묶어서 보여 줘서 하나씩 고칠 수 없어요.',
          },
        },
      },
    })
    select('events.0.title')
    renderWithQuery(<BoundItemPanel section={{ id: 's1', bound_keys: ['events'] }} />)
    expect(await screen.findByRole('status')).toHaveTextContent(
      /하나씩 고칠 수 없어요|찾지 못했어요/
    )
  })
})

describe('BoardPostsNotice', () => {
  const latest = (board = '') => ({
    section_type: 'BOARD_LATEST',
    settings: [{ field_key: 'latest_board', field_value: board }],
  })

  beforeEach(() => {
    get.mockImplementation((url: string) =>
      Promise.resolve({
        data: {
          data:
            url === '/v1/boards'
              ? [
                  { id: 'n1', name: '공지사항', system_key: 'notice' },
                  { id: 'b2', name: '새 소식', system_key: null },
                ]
              : {
                  total: 1,
                  page: 1,
                  size: 5,
                  items: [
                    {
                      id: 'p1',
                      title: '연말 휴무 안내',
                      status: 'PUBLISHED',
                      published_at: '2026-12-24T00:00:00Z',
                      created_at: '2026-12-23T00:00:00Z',
                    },
                  ],
                },
        },
      })
    )
  })

  it('고른 게시판 글을 읽기만 · 글마다 고치기 링크', async () => {
    renderWithQuery(<BoardPostsNotice section={latest('b2')} />)
    expect(await screen.findByText('게시판 › 새 소식')).toBeInTheDocument()
    expect(await screen.findByText('연말 휴무 안내')).toBeInTheDocument()
    expect(screen.getByText('2026-12-24')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '연말 휴무 안내 고치기 (새 탭)' })).toHaveAttribute(
      'href',
      '/admin/boards/b2/posts/p1/edit'
    )
    expect(get).toHaveBeenCalledWith('/v1/boards/b2/posts', { params: { size: 5, page: 1 } })
  })

  it('안 골랐으면 공지 게시판, 최신 글 블록이 아니면 없음', async () => {
    const { unmount } = renderWithQuery(<BoardPostsNotice section={latest()} />)
    expect(await screen.findByText('게시판 › 공지사항')).toBeInTheDocument()
    unmount()
    const { container } = renderWithQuery(
      <BoardPostsNotice section={{ section_type: 'HERO', settings: [] }} />
    )
    expect(container).toBeEmptyDOMElement()
  })
})
