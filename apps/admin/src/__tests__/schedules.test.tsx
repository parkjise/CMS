import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { renderWithQuery } from './renderWithQuery'
import { ScheduleButton } from '@/components/contents/ScheduleButton'
import type { ScheduleRow } from '@/hooks/useSchedules'
import { ReviewsPage } from '@/pages/ReviewsPage'
import { useAuthStore } from '@/stores/authStore'

// 예약 발행 · 시간대 (T-288, CM-07 ③)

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

const scheduled: ScheduleRow = {
  id: 's1',
  target_kind: 'content_item',
  target_key: 'i1',
  target_label: '가을 행사',
  run_at: '2026-12-05T00:00:00Z',
  run_at_local: '2026-12-05 09:00',
  timezone: 'Asia/Seoul',
  timezone_label: '한국 (KST)',
  status: 'scheduled',
  status_label: '예약',
  result: null,
  created_by: 'owner@example.com',
  executed_at: null,
  created_at: '2026-12-03T00:00:00Z',
}
const timezones = {
  'Asia/Seoul': '한국 (KST)',
  'Asia/Tokyo': '일본 (JST)',
  UTC: '협정 세계시 (UTC)',
}

let items: ScheduleRow[]

beforeEach(() => {
  for (const fn of [get, post, toastSuccess, toastError]) fn.mockReset()
  items = []
  useAuthStore.setState({ user: { id: 'u1', role: 'TENANT_ADMIN' } } as never)
  get.mockImplementation((url: string) => {
    if (url === '/v1/schedules')
      return Promise.resolve({
        data: { data: { items, counts: { scheduled: items.length }, timezones } },
      })
    if (url === '/v1/reviews') return Promise.resolve({ data: { data: { items: [], counts: {} } } })
    return Promise.resolve({
      data: { data: { enabled: false, can_publish: true, role: 'TENANT_ADMIN' } },
    })
  })
})

describe('예약 발행 버튼', () => {
  it('날짜 · 시각 · 시간대를 골라 예약한다', async () => {
    post.mockResolvedValue({
      data: {
        data: { ...scheduled, run_at_local: '2026-12-24 10:00', timezone_label: '일본 (JST)' },
      },
    })
    const user = userEvent.setup()
    renderWithQuery(<ScheduleButton kind="page" targetKey="about" />)
    await user.click(await screen.findByRole('button', { name: '예약 발행' }))
    const dialog = await screen.findByRole('dialog')
    const when = within(dialog).getByLabelText('발행 시각')
    await user.clear(when)
    await user.type(when, '2026-12-24T10:00')
    await user.selectOptions(within(dialog).getByLabelText('시간대'), 'Asia/Tokyo')
    await user.click(within(dialog).getByRole('button', { name: '예약' }))
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith('/v1/schedules', {
        target_kind: 'page',
        target_key: 'about',
        run_at: '2026-12-24T10:00',
        timezone: 'Asia/Tokyo',
      })
    )
    expect(toastSuccess).toHaveBeenCalledWith(
      '2026-12-24 10:00 (일본 (JST))에 발행하도록 예약했어요.'
    )
  })

  it('예약이 있으면 그 시각과 [예약 취소]', async () => {
    items = [scheduled]
    post.mockResolvedValue({ data: { data: { ...scheduled, status: 'cancelled' } } })
    const user = userEvent.setup()
    renderWithQuery(<ScheduleButton kind="content_item" targetKey="i1" />)
    expect(await screen.findByText(/예약 2026-12-05 09:00 \(한국 \(KST\)\)/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: '예약 취소' }))
    await waitFor(() => expect(post).toHaveBeenCalledWith('/v1/schedules/s1/cancel'))
  })
})

describe('발행 · 승인 — 예약 탭', () => {
  it('예약 목록 · 실패 까닭 · 취소', async () => {
    items = [
      scheduled,
      {
        ...scheduled,
        id: 's2',
        target_label: '소개 페이지',
        target_kind: 'page',
        status: 'failed',
        status_label: '실패',
        result: '꼭 필요한 칸이 비었어요',
      },
    ]
    post.mockResolvedValue({ data: { data: { ...scheduled, status: 'cancelled' } } })
    const user = userEvent.setup()
    renderWithQuery(
      <MemoryRouter>
        <ReviewsPage />
      </MemoryRouter>
    )
    await user.click(await screen.findByRole('tab', { name: /예약/ }))
    const list = await screen.findByRole('list', { name: '예약 발행' })
    expect(within(list).getByText('가을 행사')).toBeInTheDocument()
    expect(list).toHaveTextContent('꼭 필요한 칸이 비었어요')
    await user.click(within(list).getByRole('button', { name: '예약 취소' }))
    await waitFor(() => expect(post).toHaveBeenCalledWith('/v1/schedules/s1/cancel'))
  })
})
