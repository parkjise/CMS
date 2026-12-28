import { beforeEach, describe, expect, it } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import type { User } from '@cms/types'
import { TemplatesPage } from '@/pages/TemplatesPage'
import { TransitionPreviewPage } from '@/pages/TransitionPreviewPage'
import { SampleBlocksDialog } from '@/components/templates/SampleBlocksDialog'
import type { SampleBlock, TemplateSwitchDetail } from '@/hooks/useTemplates'
import type { TransitionPlan } from '@/hooks/useTransitionPlans'
import { useAuthStore } from '@/stores/authStore'
import { useFeatureStore } from '@/stores/featureStore'
import { renderWithQuery } from './renderWithQuery'
import { server } from './server'

// 템플릿을 적용한 뒤 아직 예시 내용이 남은 블록 안내 (T-372, QA P1-03)

const BASE = 'http://localhost:8000/api'

const blocks: SampleBlock[] = [
  { section_id: 's-hero', page_key: 'home', page_title: '홈', label: '메인 비주얼', sample_count: 4 },
  { section_id: 's-map', page_key: 'home', page_title: '홈', label: '오시는 길', sample_count: 3 },
  { section_id: 's-board', page_key: 'reservation', page_title: '예약', label: '예약 · 문의', sample_count: 2 },
]

const Where = () => {
  const location = useLocation()
  return <p data-testid="where">{location.pathname}</p>
}

describe('예시 내용이 남은 블록 창 (T-372)', () => {
  it('페이지별로 묶고 블록 편집 화면으로 보낸다', async () => {
    const user = userEvent.setup()
    let closed = false
    renderWithQuery(
      <MemoryRouter initialEntries={['/admin/templates']}>
        <SampleBlocksDialog blocks={blocks} onClose={() => (closed = true)} />
        <Where />
      </MemoryRouter>
    )
    const dialog = screen.getByRole('dialog')
    expect(dialog).toHaveTextContent('2개 페이지 블록 3곳')
    expect(dialog).toHaveTextContent('예시 상호는 내 사업체 이름으로 바꿨어요')
    const links = within(dialog).getAllByRole('link', { name: '편집' })
    expect(links.map((a) => a.getAttribute('href'))).toEqual([
      '/admin/pages/home/sections/s-hero',
      '/admin/pages/home/sections/s-map',
      '/admin/pages/reservation/sections/s-board',
    ])
    await user.click(links[2])
    expect(screen.getByTestId('where')).toHaveTextContent('/admin/pages/reservation/sections/s-board')
    expect(closed).toBe(true)
  })

  it('남은 블록이 없으면 창을 띄우지 않는다', () => {
    renderWithQuery(
      <MemoryRouter>
        <SampleBlocksDialog blocks={[]} onClose={() => undefined} />
      </MemoryRouter>
    )
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})

describe('전환안 적용 뒤 템플릿 화면에서 안내 (T-372)', () => {
  const detail = {
    summary: {
      kept: 1, new_block: 0, sample: 0, common_planned: 0, review: 0, pages_kept: 1,
      pages_common: 0, pages_new: 0, menu_kept: 1, menu_dropped: 0, menu_new: 0, blocking: 0,
    },
    menu_saved: true,
    menu_carried: true,
    pages: [{ page_key: 'home', title: '홈', result: 'kept', reason: '', sections: [] }],
    new_pages: [],
    menu: [],
    flags: [],
  } as TemplateSwitchDetail
  const plan = (over: Partial<TransitionPlan> = {}): TransitionPlan => ({
    id: 'plan-1',
    template_id: 'tpl-oliva',
    from_template_id: 'tpl-dyna',
    status: 'DRAFT',
    version: 1,
    expires_at: '2026-12-30T00:00:00Z',
    detail,
    validation: { blocking: 0 },
    changed: { sections: [], pages: [], menu: false, template: false, design: false },
    manual_choices: {},
    ...over,
  }) as TransitionPlan

  beforeEach(() => {
    useAuthStore.setState({ user: { role: 'TENANT_ADMIN' } as User, tenantSlug: 'demo' })
    useFeatureStore.setState({ settled: true })
    server.use(
      http.post(`${BASE}/v1/templates/tpl-oliva/transition-plans`, () =>
        HttpResponse.json({ success: true, data: plan() }, { status: 201 })
      ),
      http.get(`${BASE}/v1/transition-plans/plan-1`, () => HttpResponse.json({ success: true, data: plan() })),
      http.post(`${BASE}/v1/transition-plans/plan-1/preview`, () =>
        HttpResponse.json({ success: true, data: { token: 't', preview_url: '', expires_in: 600, version: 1 } })
      ),
      http.post(`${BASE}/v1/transition-plans/plan-1/apply`, () =>
        HttpResponse.json({ success: true, data: plan({ status: 'APPLIED', sample_blocks: blocks }) })
      ),
      http.get(`${BASE}/v1/templates`, () =>
        HttpResponse.json({ success: true, data: { current_template_id: 'tpl-oliva', templates: [] } })
      )
    )
  })

  it('적용하면 템플릿 화면에 남은 블록 창이 뜨고, 닫으면 다시 뜨지 않는다', async () => {
    const user = userEvent.setup()
    renderWithQuery(
      <MemoryRouter initialEntries={['/admin/templates/tpl-oliva/transition']}>
        <Routes>
          <Route path="/admin/templates/:templateId/transition" element={<TransitionPreviewPage />} />
          <Route path="/admin/templates" element={<TemplatesPage />} />
        </Routes>
      </MemoryRouter>
    )
    const apply = await screen.findByRole('button', { name: '이 디자인으로 적용' })
    await waitFor(() => expect(apply).toBeEnabled())
    await user.click(apply)
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: '바꾸기' }))

    const dialog = await screen.findByRole('dialog', { name: '예시 내용이 남은 블록' })
    expect(within(dialog).getAllByRole('link', { name: '편집' })).toHaveLength(3)
    await user.click(within(dialog).getByRole('button', { name: '나중에 할게요' }))
    await waitFor(() => expect(screen.queryByRole('dialog', { name: '예시 내용이 남은 블록' })).toBeNull())
  })
})
