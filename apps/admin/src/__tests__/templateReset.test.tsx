import { afterEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { http, HttpResponse } from 'msw'
import { toast } from 'sonner'
import type { User } from '@cms/types'
import { TemplatesPage } from '@/pages/TemplatesPage'
import { useAuthStore } from '@/stores/authStore'
import { useFeatureStore } from '@/stores/featureStore'
import { server } from './server'

// 초기화면으로 되돌리기 (T-329) — 확인 창에서 무엇이 돌아가고 남는지 보여 주고, 7일 안 롤백

const BASE = 'http://localhost:8000/api'
const oliva = {
  id: 't-oliva',
  template_type: 'GENERAL',
  name: '올리바',
  description: null,
  thumbnail_url: null,
  css_variables: {},
  section_layouts: [],
  is_active: true,
  min_plan: 'BASIC',
  locked: false,
  renderer: 'code',
  code: 'TPL_OLIVA',
}

const renderPage = (current: string | null = 't-oliva') => {
  server.use(
    http.get(`${BASE}/v1/templates`, () =>
      HttpResponse.json({
        success: true,
        data: { current_template_id: current, templates: [oliva] },
      })
    )
  )
  useAuthStore.setState({ user: { role: 'TENANT_ADMIN' } as User, tenantSlug: 'my-shop' })
  useFeatureStore.setState({ settled: true })
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <MemoryRouter>
        <TemplatesPage />
      </MemoryRouter>
    </QueryClientProvider>
  )
}

afterEach(() => {
  vi.restoreAllMocks()
  useAuthStore.setState({ user: null, tenantSlug: null })
})

describe('초기화면으로 되돌리기 (T-329)', () => {
  it('확인 창에서 처음으로 돌아가는 것 · 남는 것 · 7일 안내 후 되돌린다', async () => {
    const reset = vi.fn()
    server.use(
      http.post(`${BASE}/v1/templates/reset`, () => {
        reset()
        return HttpResponse.json({
          success: true,
          data: {
            id: 'o',
            tenant_id: 't',
            template_id: 't-oliva',
            css_overrides: {},
            applied_at: '2026-12-16T00:00:00Z',
          },
        })
      })
    )
    const success = vi.spyOn(toast, 'success')
    renderPage()
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: /초기화면으로 되돌리기/ }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText('올리바')).toBeInTheDocument()
    expect(within(dialog).getByText('직접 만든 페이지')).toBeInTheDocument()
    expect(within(dialog).getByText(/7일 안에는/)).toBeInTheDocument()
    expect(reset).not.toHaveBeenCalled()

    await user.click(within(dialog).getByRole('button', { name: '초기화면으로 되돌리기' }))
    await vi.waitFor(() => expect(reset).toHaveBeenCalledTimes(1))
    await vi.waitFor(() =>
      expect(success).toHaveBeenCalledWith(expect.stringContaining('초기화면으로 되돌렸어요'))
    )
  })

  it('[취소]면 되돌리지 않는다', async () => {
    const reset = vi.fn()
    server.use(
      http.post(`${BASE}/v1/templates/reset`, () => {
        reset()
        return HttpResponse.json({ success: true, data: null })
      })
    )
    renderPage()
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: /초기화면으로 되돌리기/ }))
    await user.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: '취소' })
    )
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(reset).not.toHaveBeenCalled()
  })

  it('템플릿을 고르기 전이면 누를 수 없다', async () => {
    renderPage(null)
    expect(await screen.findByRole('button', { name: /초기화면으로 되돌리기/ })).toBeDisabled()
  })

  it('7일이 지나 롤백이 막히면 서버 안내를 그대로 보여 준다', async () => {
    server.use(
      http.post(`${BASE}/v1/templates/rollback`, () =>
        HttpResponse.json(
          {
            success: false,
            error: {
              code: 'VALIDATION_ERROR',
              message: '초기화한 지 7일이 지나 되돌릴 수 없어요.',
            },
          },
          { status: 400 }
        )
      )
    )
    const error = vi.spyOn(toast, 'error')
    renderPage()
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: /이전 템플릿으로 롤백/ }))
    // 사유 확인 창 (T-365b) — 고르지 않고 롤백
    await user.click(await screen.findByRole('button', { name: '롤백' }))
    await vi.waitFor(() =>
      expect(error).toHaveBeenCalledWith('초기화한 지 7일이 지나 되돌릴 수 없어요.')
    )
  })
})
