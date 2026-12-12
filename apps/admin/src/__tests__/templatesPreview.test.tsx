import { afterEach, describe, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { http, HttpResponse } from 'msw'
import type { User } from '@cms/types'
import { TemplatesPage } from '@/pages/TemplatesPage'
import { useAuthStore } from '@/stores/authStore'
import { useFeatureStore } from '@/stores/featureStore'
import { server } from './server'

// 템플릿 미리보기 — 지금 쓰는 템플릿은 내 내용, 다른 템플릿은 예시 내용 (T-317)

const template = (id: string, name: string, code: string) => ({
  id,
  template_type: 'GENERAL',
  name,
  description: null,
  thumbnail_url: null,
  css_variables: {},
  section_layouts: [],
  is_active: true,
  min_plan: 'BASIC',
  locked: false,
  renderer: 'code',
  code,
})

const renderPage = async () => {
  server.use(
    http.get('http://localhost:8000/api/v1/templates', () =>
      HttpResponse.json({
        success: true,
        data: {
          current_template_id: 't-dyna',
          templates: [template('t-dyna', '다이나', 'TPL_DYNA'), template('t-oliva', '올리바', 'TPL_OLIVA')],
        },
      }),
    ),
  )
  useAuthStore.setState({ user: { role: 'TENANT_ADMIN' } as User, tenantSlug: 'my-shop' })
  useFeatureStore.setState({ settled: true })
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <TemplatesPage />
    </QueryClientProvider>,
  )
  await screen.findAllByRole('button', { name: /미리보기/ })
}

const cardOf = (name: string) =>
  screen
    .getAllByRole('heading', { name })
    .map((h) => h.closest('div.flex.flex-col') ?? h.parentElement?.parentElement)[0] as HTMLElement

afterEach(() => {
  vi.restoreAllMocks()
  useAuthStore.setState({ user: null, tenantSlug: null })
})

describe('템플릿 미리보기 내용 (T-317)', () => {
  it('지금 쓰는 템플릿은 내 내용으로 연다', async () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null)
    const user = userEvent.setup()
    await renderPage()
    await user.click(within(cardOf('다이나')).getByRole('button', { name: /미리보기/ }))
    expect(open).toHaveBeenCalledWith(
      'http://localhost:3000/my-shop/preview?tpl=TPL_DYNA&content=mine',
      '_blank',
      'noopener,noreferrer',
    )
  })

  it('다른 템플릿은 예시 내용으로 연다', async () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null)
    const user = userEvent.setup()
    await renderPage()
    await user.click(within(cardOf('올리바')).getByRole('button', { name: /미리보기/ }))
    expect(open).toHaveBeenCalledWith(
      'http://localhost:3000/my-shop/preview?tpl=TPL_OLIVA',
      '_blank',
      'noopener,noreferrer',
    )
  })
})
