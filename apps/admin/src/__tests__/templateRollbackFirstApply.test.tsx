import { afterEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { http, HttpResponse } from 'msw'
import { toast } from 'sonner'
import type { User } from '@cms/types'
import { TemplatesPage } from '@/pages/TemplatesPage'
import { useAuthStore } from '@/stores/authStore'
import { useFeatureStore } from '@/stores/featureStore'
import { server } from './server'

// 첫 적용까지 되돌리면 서버가 data: null — 적용 전으로 돌아갔다고 알린다 (T-326)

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

const renderWithRollback = async (data: unknown) => {
  server.use(
    http.get('http://localhost:8000/api/v1/templates', () =>
      HttpResponse.json({ success: true, data: { current_template_id: 't-oliva', templates: [oliva] } }),
    ),
    http.post('http://localhost:8000/api/v1/templates/rollback', () => HttpResponse.json({ success: true, data })),
  )
  useAuthStore.setState({ user: { role: 'TENANT_ADMIN' } as User, tenantSlug: 'my-shop' })
  useFeatureStore.setState({ settled: true })
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        <TemplatesPage />
      </MemoryRouter>
    </QueryClientProvider>,
  )
  const user = userEvent.setup()
  await user.click(await screen.findByRole('button', { name: /이전 템플릿으로 롤백/ }))
  // 사유 확인 창 (T-365b) — 고르지 않고 롤백
  await user.click(await screen.findByRole('button', { name: '롤백' }))
}

afterEach(() => {
  vi.restoreAllMocks()
  useAuthStore.setState({ user: null, tenantSlug: null })
})

describe('템플릿 롤백 안내 (T-326)', () => {
  it('첫 적용을 되돌리면 적용 전으로 돌아갔다고 알린다', async () => {
    const success = vi.spyOn(toast, 'success')
    await renderWithRollback(null)
    await vi.waitFor(() =>
      expect(success).toHaveBeenCalledWith('템플릿을 적용하기 전으로 되돌렸어요. 다시 템플릿을 골라 주세요.'),
    )
  })

  it('이전 템플릿이 있으면 기존 안내 그대로', async () => {
    const success = vi.spyOn(toast, 'success')
    await renderWithRollback({ id: 'o', tenant_id: 't', template_id: 't-oliva', css_overrides: {}, applied_at: '2026-12-16T00:00:00Z' })
    await vi.waitFor(() => expect(success).toHaveBeenCalledWith('이전 템플릿 상태로 롤백했습니다.'))
  })
})
