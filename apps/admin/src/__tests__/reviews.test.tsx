import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { renderWithQuery } from './renderWithQuery'
import { ContentReviewBar } from '@/components/contents/ReviewBar'
import type { ReviewDetail, ReviewRow } from '@/hooks/useReviews'
import { ReviewsPage } from '@/pages/ReviewsPage'
import { useAuthStore } from '@/stores/authStore'

// 발행 · 승인 — 검토 요청 · 승인 · 반려 · 의견 · 이력, 공개본 · 새 초안 (T-287, CM-07 ②)

const { get, post, toastSuccess, toastError } = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}))
vi.mock('@/lib/api', () => ({ api: { get, post } }))
vi.mock('@cms/ui', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@cms/ui')>()
  return { ...actual, toast: { success: toastSuccess, error: toastError } }
})

const row: ReviewRow = {
  id: 'r1',
  target_kind: 'content_item',
  target_key: 'i1',
  target_label: '임플란트 안내',
  status: 'pending',
  status_label: '검토 대기',
  memo: '가격 문구를 고쳤어요',
  requested_by: 'writer@example.com',
  decided_by: null,
  decided_at: null,
  created_at: '2026-12-02T01:00:00Z',
  updated_at: '2026-12-02T01:00:00Z',
}

const detail = (over: Partial<ReviewDetail> = {}): ReviewDetail => ({
  ...row,
  events: [
    {
      action: 'request',
      body: '가격 문구를 고쳤어요',
      author: 'writer@example.com',
      created_at: row.created_at,
    },
  ],
  diff: { fields: [{ key: 'title', label: '제목', before: '임플란트', after: '임플란트 안내' }] },
  can_approve: true,
  can_reject: true,
  can_publish: false,
  can_cancel: false,
  ...over,
})

let approval = {
  enabled: true,
  role: 'TENANT_REVIEWER',
  can_publish: false,
  can_review: true,
  is_admin: false,
}

beforeEach(() => {
  for (const fn of [get, post, toastSuccess, toastError]) fn.mockReset()
  approval = {
    enabled: true,
    role: 'TENANT_REVIEWER',
    can_publish: false,
    can_review: true,
    is_admin: false,
  }
  useAuthStore.setState({ user: { id: 'u-rev', role: 'TENANT_REVIEWER' } } as never)
  get.mockImplementation((url: string) => {
    if (url === '/v1/team/approval') return Promise.resolve({ data: { data: approval } })
    if (url === '/v1/reviews')
      return Promise.resolve({
        data: { data: { items: [row], counts: { pending: 1, approved: 0 } } },
      })
    return Promise.resolve({ data: { data: detail() } })
  })
  post.mockResolvedValue({
    data: { data: detail({ status: 'approved', status_label: '승인 · 발행 대기' }) },
  })
})

const renderPage = () =>
  renderWithQuery(
    <MemoryRouter>
      <ReviewsPage />
    </MemoryRouter>
  )

describe('발행 · 승인 화면', () => {
  it('검토 대기 목록 → 변경 비교 · 이력, 검토자는 승인만(발행 권한 없음)', async () => {
    const user = userEvent.setup()
    renderPage()
    expect(await screen.findByRole('tab', { name: '검토 대기 1' })).toHaveAttribute(
      'aria-selected',
      'true'
    )
    await user.click(
      within(screen.getByRole('list', { name: '검토 요청' })).getByRole('button', {
        name: /임플란트 안내/,
      })
    )
    const panel = await screen.findByRole('region', { name: '검토 내용' })
    const diff = within(panel).getByLabelText('변경 비교')
    expect(diff).toHaveTextContent('임플란트')
    expect(diff).toHaveTextContent('임플란트 안내')
    expect(within(panel).getByRole('list', { name: '이력' })).toHaveTextContent('검토 요청')
    expect(within(panel).queryByRole('button', { name: '승인하고 발행' })).not.toBeInTheDocument()

    await user.click(within(panel).getByRole('button', { name: '승인' }))
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith('/v1/reviews/r1/approve', { comment: '' })
    )
    expect(toastSuccess).toHaveBeenCalledWith('승인했어요. 발행자가 발행하면 공개돼요.')
  })

  it('반려는 사유가 있어야 보낸다', async () => {
    const user = userEvent.setup()
    renderPage()
    await user.click(await screen.findByRole('button', { name: /임플란트 안내/ }))
    const panel = await screen.findByRole('region', { name: '검토 내용' })
    expect(within(panel).getByRole('button', { name: '반려' })).toBeDisabled()
    await user.type(within(panel).getByLabelText('의견 · 반려 사유'), '사진이 없어요')
    await user.click(within(panel).getByRole('button', { name: '반려' }))
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith('/v1/reviews/r1/reject', { comment: '사진이 없어요' })
    )
  })

  it('발행 권한이 있으면 승인하고 발행', async () => {
    get.mockImplementation((url: string) => {
      if (url === '/v1/reviews')
        return Promise.resolve({ data: { data: { items: [row], counts: { pending: 1 } } } })
      return Promise.resolve({ data: { data: detail({ can_publish: true }) } })
    })
    const user = userEvent.setup()
    renderPage()
    await user.click(await screen.findByRole('button', { name: /임플란트 안내/ }))
    const panel = await screen.findByRole('region', { name: '검토 내용' })
    await user.click(within(panel).getByRole('button', { name: '승인하고 발행' }))
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith('/v1/reviews/r1/approve', { comment: '', publish: true })
    )
  })
})

describe('콘텐츠 편집 — 공개본 · 새 초안', () => {
  it('새 초안이 있으면 알리고, 승인 흐름이면 검토 요청', async () => {
    useAuthStore.setState({ user: { id: 'u-ed', role: 'TENANT_EDITOR' } } as never)
    approval = {
      enabled: true,
      role: 'TENANT_EDITOR',
      can_publish: false,
      can_review: false,
      is_admin: false,
    }
    get.mockImplementation((url: string) => {
      if (url === '/v1/team/approval') return Promise.resolve({ data: { data: approval } })
      return Promise.resolve({ data: { data: { items: [], counts: {} } } })
    })
    post.mockResolvedValue({ data: { data: detail() } })
    const user = userEvent.setup()
    renderWithQuery(
      <MemoryRouter>
        <ContentReviewBar itemId="i1" hasDraft isDraft={false} />
      </MemoryRouter>
    )
    expect(await screen.findByRole('note')).toHaveTextContent('공개본과 다른 새 초안이 있어요')
    expect(screen.queryByRole('button', { name: '새 초안 발행' })).not.toBeInTheDocument()
    await user.click(await screen.findByRole('button', { name: '검토 요청' }))
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith('/v1/reviews', {
        target_kind: 'content_item',
        target_key: 'i1',
      })
    )
    expect(toastSuccess).toHaveBeenCalledWith('검토를 요청했어요. 승인되면 발행돼요.')
  })

  it('발행자는 새 초안을 바로 발행', async () => {
    useAuthStore.setState({ user: { id: 'u-pub', role: 'TENANT_PUBLISHER' } } as never)
    approval = {
      enabled: true,
      role: 'TENANT_PUBLISHER',
      can_publish: true,
      can_review: true,
      is_admin: false,
    }
    get.mockImplementation((url: string) => {
      if (url === '/v1/team/approval') return Promise.resolve({ data: { data: approval } })
      return Promise.resolve({ data: { data: { items: [], counts: {} } } })
    })
    post.mockResolvedValue({ data: { data: {} } })
    const user = userEvent.setup()
    renderWithQuery(
      <MemoryRouter>
        <ContentReviewBar itemId="i1" hasDraft isDraft={false} />
      </MemoryRouter>
    )
    await user.click(await screen.findByRole('button', { name: '새 초안 발행' }))
    await waitFor(() => expect(post).toHaveBeenCalledWith('/v1/contents/items/i1/publish'))
  })
})
