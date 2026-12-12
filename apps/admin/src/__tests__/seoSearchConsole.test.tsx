import { StrictMode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import { RouterProvider, createMemoryRouter } from 'react-router'
import { renderWithQuery } from './renderWithQuery'
import { SeoPage } from '@/pages/SeoPage'
import { useAuthStore } from '@/stores/authStore'

// SEO 화면 — 구글 서치 콘솔 연결 카드 · 구글에서 돌아온 안내 (T-316)
const { get, put, toast } = vi.hoisted(() => ({
  get: vi.fn(),
  put: vi.fn(),
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}))

vi.mock('@/lib/api', () => ({ api: { get, put } }))
vi.mock('@cms/ui', async (original) => ({
  ...(await original<typeof import('@cms/ui')>()),
  toast,
}))

const ok = (data: unknown) => Promise.resolve({ data: { success: true, data } })

const SC_STATUS = {
  configured: true,
  test_mode: true,
  connected: false,
  status: null,
  google_email: null,
  site_url: null,
  last_synced_at: null,
  last_error: null,
}

let router: ReturnType<typeof createMemoryRouter>
// 개발 모드처럼 StrictMode 로 — effect 가 두 번 돌아도 안내는 한 번
const renderPage = (entry: string) => {
  router = createMemoryRouter([{ path: '/admin/site/seo', element: <SeoPage /> }], {
    initialEntries: [entry],
  })
  return renderWithQuery(
    <StrictMode>
      <RouterProvider router={router} />
    </StrictMode>,
  )
}

const setRole = (role: string) =>
  useAuthStore.setState({ user: { role }, tenantSlug: 'demo' } as unknown as Parameters<
    typeof useAuthStore.setState
  >[0])

beforeEach(() => {
  vi.clearAllMocks()
  setRole('TENANT_ADMIN')
  get.mockImplementation((url: string) => {
    if (url === '/v1/search-console') return ok(SC_STATUS)
    if (url === '/v1/seo-settings/limits') {
      return ok({ keywords_allowed: true, keywords_max: 5, keyword_max_length: 30 })
    }
    if (url === '/v1/domain/status') return ok(null)
    if (url === '/v1/seo-settings/geo') return ok({ settings: { crawlers: {} }, crawlers: [] })
    return ok(null)
  })
})

describe('SEO 화면 · 구글 서치 콘솔', () => {
  it('?tab=analytics 면 검색엔진 탭에 연결 카드', async () => {
    renderPage('/admin/site/seo?tab=analytics')
    expect(await screen.findByRole('region', { name: '구글 서치 콘솔 연결' })).toBeInTheDocument()
    expect(await screen.findByRole('button', { name: '구글로 연결' })).toBeInTheDocument()
  })

  it('구글에서 연결하고 돌아오면 안내 뒤 주소에서 결과를 지운다', async () => {
    renderPage('/admin/site/seo?search_console=connected')
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('구글 서치 콘솔을 연결했어요.'))
    expect(await screen.findByRole('region', { name: '구글 서치 콘솔 연결' })).toBeInTheDocument()
    await waitFor(() => expect(router.state.location.search).toBe(''))
    expect(toast.success).toHaveBeenCalledTimes(1)
  })

  it('구글에서 취소하고 돌아오면 오류 안내', async () => {
    renderPage('/admin/site/seo?search_console=error&reason=denied')
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('구글 연결을 취소했어요.'))
  })

  it('작성자는 카드를 보지 않는다 (서버도 막음)', async () => {
    setRole('TENANT_EDITOR')
    renderPage('/admin/site/seo?tab=analytics')
    expect(await screen.findByText('검색엔진 연동 · 사이트 인증')).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: '구글 서치 콘솔 연결' })).not.toBeInTheDocument()
    expect(get).not.toHaveBeenCalledWith('/v1/search-console')
  })
})
