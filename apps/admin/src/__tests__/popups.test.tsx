import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { RouterProvider, createMemoryRouter } from 'react-router'
import { renderWithQuery } from './renderWithQuery'
import { PopupsPage } from '@/pages/PopupsPage'
import { popupStatus } from '@/hooks/usePopups'
import { toSeoulInput } from '@/lib/seoulTime'
import { ADMIN_NAVIGATION } from '@/components/layout/navigation'
import { useAuthStore } from '@/stores/authStore'

// 사이트 관리 → 팝업 관리 (T-299)

const { get, put, post, del, toast } = vi.hoisted(() => ({
  get: vi.fn(),
  put: vi.fn(),
  post: vi.fn(),
  del: vi.fn(),
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}))

vi.mock('@/lib/api', () => ({ api: { get, put, post, delete: del } }))
vi.mock('@cms/ui', async (original) => ({
  ...(await original<typeof import('@cms/ui')>()),
  toast,
}))

const HOUR = 60 * 60 * 1000
const iso = (offset: number) => new Date(Date.now() + offset).toISOString()

const popup = (id: string, extra = {}) => ({
  id,
  title: `팝업 ${id}`,
  image_url: `/p${id}.webp`,
  link_url: null,
  new_window: false,
  starts_at: null,
  ends_at: null,
  display_order: Number(id),
  is_active: true,
  created_at: '2026-12-01T00:00:00Z',
  updated_at: '2026-12-01T00:00:00Z',
  ...extra,
})

const ok = (data: unknown) => Promise.resolve({ data: { data } })

const renderPage = () =>
  renderWithQuery(
    <RouterProvider
      router={createMemoryRouter([{ path: '/admin/site/popups', element: <PopupsPage /> }], {
        initialEntries: ['/admin/site/popups'],
      })}
    />
  )

let list: ReturnType<typeof popup>[] = []

beforeEach(() => {
  vi.clearAllMocks()
  useAuthStore.setState({ user: { role: 'TENANT_ADMIN' }, tenantSlug: 'demo' } as never)
  list = [
    popup('1', { link_url: 'https://example.com', new_window: true }),
    popup('2', { starts_at: iso(24 * HOUR) }),
    popup('3', { is_active: false }),
  ]
  get.mockImplementation(() => ok(list))
})

describe('팝업 상태 · 시간 도우미', () => {
  it('꺼짐 · 기간 끝 · 예약 · 노출 중', () => {
    const base = { is_active: true, starts_at: null, ends_at: null }
    expect(popupStatus(base)).toBe('live')
    expect(popupStatus({ ...base, is_active: false })).toBe('off')
    expect(popupStatus({ ...base, ends_at: iso(-HOUR) })).toBe('ended')
    expect(popupStatus({ ...base, starts_at: iso(HOUR) })).toBe('scheduled')
  })

  it('서버 시각을 한국 시각 입력칸 값으로', () => {
    expect(toSeoulInput('2026-11-30T15:00:00Z')).toBe('2026-12-01T00:00')
    expect(toSeoulInput(null)).toBe('')
  })

  it('사이트 관리 메뉴에 팝업 관리가 있다', () => {
    const site = ADMIN_NAVIGATION.find((item) => item.to === '/admin/site')
    expect(site?.children?.map((c) => c.to)).toContain('/admin/site/popups')
  })
})

describe('팝업 관리 화면', () => {
  it('목록 — 사진 · 상태 · 기간 · 링크', async () => {
    renderPage()
    const first = await screen.findByRole('listitem', { name: '팝업 1' })
    expect(within(first).getByText('노출 중')).toBeInTheDocument()
    expect(within(first).getByText('기간 제한 없음')).toBeInTheDocument()
    expect(within(first).getByText(/https:\/\/example.com/)).toHaveTextContent('(새 창)')
    expect(within(screen.getByRole('listitem', { name: '팝업 2' })).getByText('예약')).toBeInTheDocument()
    expect(within(screen.getByRole('listitem', { name: '팝업 3' })).getByText('꺼짐')).toBeInTheDocument()
    expect(screen.getByText('팝업 3개 · 지금 보이는 팝업 1개')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '팝업 1 위로' })).toBeDisabled()
    expect(screen.getByRole('button', { name: '팝업 3 아래로' })).toBeDisabled()
  })

  it('팝업 추가 — 이름 · 사진이 없으면 막고, 한국 시각으로 보낸다', async () => {
    const user = userEvent.setup()
    post.mockImplementation((_url: string, body: unknown) => ok({ ...popup('9'), ...(body as object) }))
    renderPage()
    await user.click(await screen.findByRole('button', { name: /팝업 추가/ }))
    const dialog = await screen.findByRole('dialog')
    await user.click(within(dialog).getByRole('button', { name: '저장' }))
    expect(toast.error).toHaveBeenCalledWith('팝업 이름을 입력해 주세요.')
    expect(post).not.toHaveBeenCalled()

    await user.type(within(dialog).getByLabelText('팝업 이름'), '연말 휴진 안내')
    await user.click(within(dialog).getByRole('button', { name: '저장' }))
    expect(toast.error).toHaveBeenLastCalledWith('팝업 사진을 올려 주세요.')

    // 사진 주소 직접 넣기 (업로드 칸의 주소 입력)
    await user.click(within(dialog).getByRole('button', { name: /주소/ }))
    await user.type(within(dialog).getByPlaceholderText(/https/), 'https://cdn.example.com/p.webp')
    await user.type(within(dialog).getByLabelText('누르면 갈 주소'), '/notice')
    await user.type(within(dialog).getByLabelText('보이기 시작'), '2026-12-20T09:00')
    await user.type(within(dialog).getByLabelText('보이기 끝'), '2026-12-19T09:00')
    await user.click(within(dialog).getByRole('button', { name: '저장' }))
    expect(toast.error).toHaveBeenLastCalledWith('끝나는 시각은 시작 시각보다 뒤여야 해요.')

    await user.clear(within(dialog).getByLabelText('보이기 끝'))
    await user.type(within(dialog).getByLabelText('보이기 끝'), '2026-12-31T18:00')
    await user.click(within(dialog).getByRole('button', { name: '저장' }))
    await waitFor(() => expect(post).toHaveBeenCalled())
    expect(post.mock.calls[0][0]).toBe('/v1/site-settings/popups')
    expect(post.mock.calls[0][1]).toEqual({
      title: '연말 휴진 안내',
      image_url: 'https://cdn.example.com/p.webp',
      link_url: '/notice',
      new_window: false,
      starts_at: '2026-12-20T09:00:00+09:00',
      ends_at: '2026-12-31T18:00:00+09:00',
      is_active: true,
    })
    expect(toast.success).toHaveBeenCalledWith('팝업을 추가했어요.')
  })

  it('고치기 — 기존 값을 채우고 PUT', async () => {
    const user = userEvent.setup()
    put.mockImplementation(() => ok(popup('1')))
    renderPage()
    await user.click(await screen.findByRole('button', { name: '팝업 1 고치기' }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByLabelText('팝업 이름')).toHaveValue('팝업 1')
    expect(within(dialog).getByLabelText('누르면 갈 주소')).toHaveValue('https://example.com')
    await user.clear(within(dialog).getByLabelText('팝업 이름'))
    await user.type(within(dialog).getByLabelText('팝업 이름'), '바꾼 이름')
    await user.click(within(dialog).getByRole('button', { name: '저장' }))
    await waitFor(() => expect(put).toHaveBeenCalled())
    expect(put.mock.calls[0][0]).toBe('/v1/site-settings/popups/1')
    expect(put.mock.calls[0][1]).toMatchObject({ title: '바꾼 이름', new_window: true })
  })

  it('순서 바꾸기 · 켜고 끄기 · 지우기', async () => {
    const user = userEvent.setup()
    put.mockImplementation((url: string) =>
      url.endsWith('/order') ? ok([list[1], list[0], list[2]]) : ok(popup('3', { is_active: true }))
    )
    del.mockResolvedValue({})
    renderPage()
    await user.click(await screen.findByRole('button', { name: '팝업 2 위로' }))
    await waitFor(() =>
      expect(put).toHaveBeenCalledWith('/v1/site-settings/popups/order', { ids: ['2', '1', '3'] })
    )

    await user.click(screen.getByRole('checkbox', { name: '팝업 3 보이기' }))
    await waitFor(() =>
      expect(put).toHaveBeenCalledWith('/v1/site-settings/popups/3', expect.objectContaining({ is_active: true }))
    )

    await user.click(screen.getByRole('button', { name: '팝업 1 지우기' }))
    const dialog = await screen.findByRole('dialog')
    expect(dialog).toHaveTextContent('‘팝업 1’ 팝업을 지울까요?')
    await user.click(within(dialog).getByRole('button', { name: '지우기' }))
    await waitFor(() => expect(del).toHaveBeenCalledWith('/v1/site-settings/popups/1'))
  })

  it('저장 실패는 서버 메시지로 알린다', async () => {
    const user = userEvent.setup()
    put.mockRejectedValue({ response: { status: 404, data: { error: { code: 'NOT_FOUND', message: '팝업을 찾을 수 없습니다.' } } } })
    renderPage()
    await user.click(await screen.findByRole('button', { name: '팝업 1 고치기' }))
    const dialog = await screen.findByRole('dialog')
    await user.click(within(dialog).getByRole('button', { name: '저장' }))
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('팝업을 찾을 수 없습니다.'))
  })

  it('보기 전용 계정은 목록만', async () => {
    useAuthStore.setState({ user: { role: 'TENANT_VIEWER' }, tenantSlug: 'demo' } as never)
    renderPage()
    await screen.findByRole('listitem', { name: '팝업 1' })
    expect(screen.queryByRole('button', { name: /팝업 추가/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '팝업 1 지우기' })).not.toBeInTheDocument()
  })
})
