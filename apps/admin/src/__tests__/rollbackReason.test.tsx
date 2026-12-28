import { afterEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { http, HttpResponse } from 'msw'
import type { User } from '@cms/types'
import { TemplatesPage } from '@/pages/TemplatesPage'
import { useAuthStore } from '@/stores/authStore'
import { useFeatureStore } from '@/stores/featureStore'
import { server } from './server'

// 롤백 확인 창 · 되돌리기 사유 (T-365b) — 고르지 않아도 되고, '기타'만 메모

const BASE = 'http://localhost:8000/api/v1'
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

const setup = async () => {
  const bodies: unknown[] = []
  server.use(
    http.get(`${BASE}/templates`, () =>
      HttpResponse.json({
        success: true,
        data: { current_template_id: 't-oliva', templates: [oliva] },
      }),
    ),
    http.post(`${BASE}/templates/rollback`, async ({ request }) => {
      bodies.push(await request.json())
      return HttpResponse.json({ success: true, data: null })
    }),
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
  return { user, bodies }
}

afterEach(() => {
  vi.restoreAllMocks()
  useAuthStore.setState({ user: null, tenantSlug: null })
})

describe('롤백 사유 (T-365b)', () => {
  it('확인 창을 먼저 보여 주고, 취소하면 롤백하지 않는다', async () => {
    const { user, bodies } = await setup()
    expect(await screen.findByText('이전 템플릿으로 롤백할까요?')).toBeInTheDocument()
    expect(screen.queryByLabelText('기타 사유')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: '취소' }))
    expect(screen.queryByText('이전 템플릿으로 롤백할까요?')).not.toBeInTheDocument()
    expect(bodies).toEqual([])
  })

  it('사유를 고르면 함께 보낸다 — 메모는 기타일 때만', async () => {
    const { user, bodies } = await setup()
    await user.click(screen.getByLabelText('배치가 이상해요'))
    await user.click(screen.getByRole('button', { name: '롤백' }))
    await vi.waitFor(() => expect(bodies).toEqual([{ reason: 'layout', note: null }]))
  })

  it('기타는 짧은 메모를 적을 수 있다', async () => {
    const { user, bodies } = await setup()
    await user.click(screen.getByLabelText('기타'))
    await user.type(screen.getByLabelText('기타 사유'), '  메뉴가 사라졌어요  ')
    await user.click(screen.getByRole('button', { name: '롤백' }))
    await vi.waitFor(() =>
      expect(bodies).toEqual([{ reason: 'other', note: '메뉴가 사라졌어요' }]),
    )
  })

  it('고르지 않아도 롤백된다', async () => {
    const { user, bodies } = await setup()
    await user.click(screen.getByRole('button', { name: '롤백' }))
    await vi.waitFor(() => expect(bodies).toEqual([{ reason: null, note: null }]))
  })
})
