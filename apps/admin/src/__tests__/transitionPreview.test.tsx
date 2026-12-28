import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { MemoryRouter, Route, Routes } from 'react-router'
import { TransitionPreviewPage } from '@/pages/TransitionPreviewPage'
import { SwitchDetailPanel } from '@/components/templates/SwitchDetailPanel'
import type { TemplateSwitchDetail } from '@/hooks/useTemplates'
import type { TransitionPlan } from '@/hooks/useTransitionPlans'
import { useAuthStore } from '@/stores/authStore'
import { renderWithQuery } from './renderWithQuery'
import { server } from './server'

// 템플릿 전환안 미리보기 화면 (T-361) — 페이지별 결과 · PC/모바일/비교 · 다시 계산 안내

const BASE = 'http://localhost:8000/api'

const detail: TemplateSwitchDetail = {
  summary: {
    kept: 1,
    new_block: 0,
    sample: 0,
    common_planned: 1,
    review: 0,
    pages_kept: 1,
    pages_common: 1,
    pages_new: 1,
    menu_kept: 2,
    menu_dropped: 0,
    menu_new: 1,
    blocking: 0,
  },
  menu_saved: true,
  menu_carried: true,
  pages: [
    { page_key: 'home', title: '홈', result: 'kept', reason: '그대로예요.', sections: [] },
    {
      page_key: 'about',
      title: '회사 소개',
      result: 'common_planned',
      reason: '공통 페이지로 남겨요.',
      sections: [],
    },
  ],
  new_pages: [{ page_key: 'doctors', title: '의료진' }],
  menu: [],
  flags: [{ page_key: 'about', title: '회사 소개', kind: 'draft', note: 'changed', kept: true }],
}

const plan = (over: Partial<TransitionPlan> = {}): TransitionPlan => ({
  id: 'plan-1',
  template_id: 'tpl-luma',
  from_template_id: 'tpl-dyna',
  status: 'DRAFT',
  version: 2,
  expires_at: '2026-12-23T00:00:00Z',
  detail,
  validation: { blocking: 0 },
  changed: { sections: ['s1', 's2'], pages: [], menu: false, template: false, design: false },
  manual_choices: {},
  ...over,
})

const handlers = (got: TransitionPlan) => {
  const created = vi.fn()
  const previewed = vi.fn()
  server.use(
    http.post(`${BASE}/v1/templates/tpl-luma/transition-plans`, () => {
      created()
      return HttpResponse.json({ success: true, data: plan({ version: 1 }) }, { status: 201 })
    }),
    http.get(`${BASE}/v1/transition-plans/plan-1`, () =>
      HttpResponse.json({ success: true, data: got })
    ),
    http.post(`${BASE}/v1/transition-plans/plan-1/preview`, () => {
      previewed()
      return HttpResponse.json({
        success: true,
        data: { token: 'tok', preview_url: '', expires_in: 600, version: got.version },
      })
    })
  )
  return { created, previewed }
}

const open = () =>
  renderWithQuery(
    <MemoryRouter initialEntries={['/admin/templates/tpl-luma/transition']}>
      <Routes>
        <Route path="/admin/templates/:templateId/transition" element={<TransitionPreviewPage />} />
      </Routes>
    </MemoryRouter>
  )

const planFrame = () => screen.findByTitle('바꾼 뒤 미리보기')

beforeEach(() => useAuthStore.setState({ tenantSlug: 'demo' }))

describe('전환안 미리보기 화면 (T-361)', () => {
  it('열면 전환안을 한 번 만들고, 전환안대로 바꾼 내 홈페이지를 보여 준다', async () => {
    const { created } = handlers(plan())
    open()
    const frame = await planFrame()
    expect(created).toHaveBeenCalledTimes(1)
    expect(frame.getAttribute('src')).toMatch(/\/demo\/preview\?plan=tok&v=2$/)
    expect(screen.getByText(/아직 홈페이지는 바뀌지 않았어요/)).toBeInTheDocument()
    // 다른 관리자가 고쳐 다시 계산한 것
    expect(screen.getByText(/다시 계산했어요 — 블록 2개/)).toBeInTheDocument()
    // 발행 안 한 수정 · 추가 가능한 메뉴
    expect(screen.getByText(/적용하면 함께 공개돼요/)).toBeInTheDocument()
    const added = screen.getByRole('region', { name: '추가 가능한 메뉴' })
    expect(added).toHaveTextContent('의료진')
  })

  it('페이지를 누르면 그 페이지로, 모바일 · 기존과 비교로 바꿔 본다', async () => {
    handlers(plan())
    const user = userEvent.setup()
    open()
    await planFrame()
    await user.click(screen.getByRole('button', { name: /회사 소개/ }))
    expect((await planFrame()).getAttribute('src')).toMatch(/&page=about$/)

    await user.click(screen.getByRole('radio', { name: '모바일' }))
    expect((await planFrame()).closest('figure')).toHaveClass('w-[375px]')

    await user.click(screen.getByRole('radio', { name: '기존과 비교' }))
    const now = screen.getByTitle('지금 홈페이지')
    expect(now.getAttribute('src')).toMatch(/\/demo\/about$/)
    expect(await planFrame()).toBeInTheDocument()
  })

  it('시간이 지난 전환안은 미리보기 주소를 받지 않고 다시 계산하라고 안내', async () => {
    const { previewed } = handlers(
      plan({
        status: 'EXPIRED',
        changed: { sections: [], pages: [], menu: false, template: false, design: false },
      })
    )
    open()
    expect(await screen.findByText(/시간이 지났어요/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /다시 계산하기/ })).toBeInTheDocument()
    expect(screen.queryByTitle('바꾼 뒤 미리보기')).toBeNull()
    // 지난 미리보기 주소는 다시 받지 않는다 (만들 때 한 번뿐)
    expect(previewed.mock.calls.length).toBeLessThanOrEqual(1)
  })
})

describe('바뀌는 내용에서 미리보기로 (T-361)', () => {
  it('관리자 화면 안에서는 [내 홈페이지로 미리보기] 링크', async () => {
    server.use(
      http.get(`${BASE}/v1/templates/tpl-luma/switch-detail`, () =>
        HttpResponse.json({ success: true, data: detail })
      )
    )
    const user = userEvent.setup()
    renderWithQuery(
      <MemoryRouter>
        <SwitchDetailPanel templateId="tpl-luma" />
      </MemoryRouter>
    )
    await user.click(screen.getByRole('button', { name: '바뀌는 내용 자세히 보기' }))
    const link = await screen.findByRole('link', { name: '내 홈페이지로 미리보기' })
    expect(link).toHaveAttribute('href', '/admin/templates/tpl-luma/transition')
  })

  it('라우터 밖(확인 창 단독)에서는 링크를 그리지 않는다', async () => {
    server.use(
      http.get(`${BASE}/v1/templates/tpl-luma/switch-detail`, () =>
        HttpResponse.json({ success: true, data: detail })
      )
    )
    const user = userEvent.setup()
    renderWithQuery(<SwitchDetailPanel templateId="tpl-luma" />)
    await user.click(screen.getByRole('button', { name: '바뀌는 내용 자세히 보기' }))
    await waitFor(() =>
      expect(screen.getByRole('region', { name: '바뀌는 내용' })).toBeInTheDocument()
    )
    expect(screen.queryByRole('link', { name: '내 홈페이지로 미리보기' })).toBeNull()
  })
})
