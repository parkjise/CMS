import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithQuery } from './renderWithQuery'
import { SearchConsoleCard } from '@/components/seo/SearchConsoleCard'
import { browser, callbackMessage, type SearchConsoleStatus } from '@/hooks/useSearchConsole'
import { useAuthStore } from '@/stores/authStore'

// 구글 서치 콘솔 연결 카드 (T-316)

const { get, post, put, del, toastSuccess, toastError } = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  put: vi.fn(),
  del: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}))
vi.mock('@/lib/api', () => ({ api: { get, post, put, delete: del } }))
vi.mock('@cms/ui', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@cms/ui')>()
  return { ...actual, toast: { success: toastSuccess, error: toastError } }
})

const status = (over: Partial<SearchConsoleStatus> = {}): SearchConsoleStatus => ({
  configured: true,
  test_mode: false,
  connected: false,
  status: null,
  google_email: null,
  site_url: null,
  last_synced_at: null,
  last_error: null,
  ...over,
})

const connected = (over: Partial<SearchConsoleStatus> = {}) =>
  status({
    connected: true,
    status: 'CONNECTED',
    google_email: 'owner@gmail.test',
    site_url: 'https://site.test/cafe/',
    last_synced_at: '2026-12-12T05:20:00Z',
    ...over,
  })

const sites = {
  homepage_url: 'https://site.test/cafe/',
  sites: [
    { site_url: 'https://site.test/cafe/', permission: 'siteOwner', recommended: true },
    { site_url: 'sc-domain:other.test', permission: 'siteFullUser', recommended: false },
  ],
}

/** GET 주소마다 응답 */
const serve = (current: SearchConsoleStatus) =>
  get.mockImplementation(async (url: string) => {
    if (url === '/v1/search-console/sites') return { data: { data: sites } }
    return { data: { data: current } }
  })

beforeEach(() => {
  for (const fn of [get, post, put, del, toastSuccess, toastError]) fn.mockReset()
  useAuthStore.setState({ user: { id: 'u1', role: 'TENANT_ADMIN' } } as never)
})

describe('구글 서치 콘솔 연결 카드', () => {
  it('연결 전 — [구글로 연결] 은 구글 동의 화면으로 이동', async () => {
    serve(status())
    post.mockResolvedValue({ data: { data: { auth_url: 'https://accounts.google.test/auth' } } })
    const goTo = vi.spyOn(browser, 'goTo').mockImplementation(() => {})
    const user = userEvent.setup()
    renderWithQuery(<SearchConsoleCard />)

    await user.click(await screen.findByRole('button', { name: '구글로 연결' }))
    expect(post).toHaveBeenCalledWith('/v1/search-console/connect')
    await waitFor(() => expect(goTo).toHaveBeenCalledWith('https://accounts.google.test/auth'))
    goTo.mockRestore()
  })

  it('연결 시작 실패면 안내', async () => {
    serve(status())
    post.mockRejectedValue(new Error('x'))
    const user = userEvent.setup()
    renderWithQuery(<SearchConsoleCard />)
    await user.click(await screen.findByRole('button', { name: '구글로 연결' }))
    await waitFor(() => expect(toastError).toHaveBeenCalled())
  })

  it('운영사 키가 없으면 버튼 없이 안내', async () => {
    serve(status({ configured: false }))
    renderWithQuery(<SearchConsoleCard />)
    expect(await screen.findByText(/아직 준비되지 않았어요/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '구글로 연결' })).not.toBeInTheDocument()
  })

  it('연결됨 — 계정 · 사이트 · 받은 때, [지금 받기]', async () => {
    serve(connected())
    post.mockResolvedValue({ data: { data: { saved: 12 } } })
    const user = userEvent.setup()
    renderWithQuery(<SearchConsoleCard />)

    expect(await screen.findByText('owner@gmail.test')).toBeInTheDocument()
    expect(screen.getByText('https://site.test/cafe/')).toBeInTheDocument()
    expect(screen.getByText('연결됨')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: '지금 받기' }))
    expect(post).toHaveBeenCalledWith('/v1/search-console/sync')
    await waitFor(() => expect(toastSuccess).toHaveBeenCalledWith('검색 데이터를 받았어요.'))
  })

  it('사이트를 아직 안 골랐으면 목록에서 고른다', async () => {
    serve(connected({ status: 'SITE_REQUIRED', site_url: null }))
    put.mockResolvedValue({ data: { data: connected() } })
    const user = userEvent.setup()
    renderWithQuery(<SearchConsoleCard />)

    expect(await screen.findByText('데이터를 가져올 사이트를 고르세요')).toBeInTheDocument()
    expect(await screen.findByText('내 홈페이지 포함')).toBeInTheDocument()
    const row = screen.getByText('sc-domain:other.test').closest('li') as HTMLElement
    await user.click(within(row).getByRole('button', { name: '이 사이트' }))
    expect(put).toHaveBeenCalledWith('/v1/search-console/site', {
      site_url: 'sc-domain:other.test',
    })
    await waitFor(() => expect(toastSuccess).toHaveBeenCalled())
  })

  it('권한이 끊겼으면 [다시 연결] · 오류 문구', async () => {
    serve(
      connected({
        status: 'REAUTH_REQUIRED',
        last_error: '구글에서 권한이 끊겼어요. 다시 연결해 주세요.',
      }),
    )
    renderWithQuery(<SearchConsoleCard />)
    expect(await screen.findByText('다시 연결 필요')).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent('권한이 끊겼어요')
    expect(screen.getByRole('button', { name: '다시 연결' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '지금 받기' })).not.toBeInTheDocument()
  })

  it('[연결 끊기] 는 확인 창을 거친다', async () => {
    serve(connected())
    del.mockResolvedValue({ data: { data: status() } })
    const user = userEvent.setup()
    renderWithQuery(<SearchConsoleCard />)

    await user.click(await screen.findByRole('button', { name: '연결 끊기' }))
    expect(del).not.toHaveBeenCalled()
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText(/받은 검색 숫자도 지워요/)).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: '연결 끊기' }))
    expect(del).toHaveBeenCalledWith('/v1/search-console')
    await waitFor(() =>
      expect(toastSuccess).toHaveBeenCalledWith('구글 서치 콘솔 연결을 끊었어요.'),
    )
  })

  it('보기 전용은 버튼이 잠긴다', async () => {
    useAuthStore.setState({ user: { id: 'u2', role: 'TENANT_VIEWER' } } as never)
    serve(connected())
    renderWithQuery(<SearchConsoleCard />)
    expect(await screen.findByRole('button', { name: '지금 받기' })).toBeDisabled()
    expect(screen.getByRole('button', { name: '연결 끊기' })).toBeDisabled()
  })
})

describe('구글에서 돌아온 결과 안내', () => {
  it('연결 · 취소 · 만료 · 구글 실패', () => {
    expect(callbackMessage('connected', null)).toEqual({
      ok: true,
      message: '구글 서치 콘솔을 연결했어요.',
    })
    expect(callbackMessage('error', 'denied')?.message).toBe('구글 연결을 취소했어요.')
    expect(callbackMessage('error', 'state')?.message).toMatch(/만료/)
    expect(callbackMessage('error', 'weird')?.message).toMatch(/구글에서 연결을 마치지 못했어요/)
    expect(callbackMessage(null, null)).toBeNull()
  })
})
