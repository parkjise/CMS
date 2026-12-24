import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { MemoryRouter, Route, Routes } from 'react-router'
import { TransitionPreviewPage } from '@/pages/TransitionPreviewPage'
import type { SwitchSectionDetail, TemplateSwitchDetail } from '@/hooks/useTemplates'
import type { TransitionPlan } from '@/hooks/useTransitionPlans'
import { orderedSections } from '@/lib/transitionChoices'
import { useAuthStore } from '@/stores/authStore'
import { renderWithQuery } from './renderWithQuery'
import { server } from './server'

// 블록별 다른 디자인 · 위치 · 새 메뉴 고르기 (T-362)

const BASE = 'http://localhost:8000/api'

const block = (over: Partial<SwitchSectionDetail>): SwitchSectionDetail => ({
  id: 'x',
  label: '블록',
  section_type: 'CONTENT_BLOCK',
  edited_count: 1,
  bound: false,
  result: 'common_planned',
  reason: '',
  design: null,
  ...over,
})

const sections: SwitchSectionDetail[] = [
  block({ id: 'hero', label: '상단 비주얼', result: 'sample' }),
  block({
    id: 'cards',
    label: '제품 목록',
    design: {
      candidates: ['common-list', 'common-cards'],
      default: 'common-list',
      layout: 'common-list',
      locked: false,
    },
  }),
  block({ id: 'steps', label: '진행 단계' }),
]

const detail: TemplateSwitchDetail = {
  summary: {
    kept: 0,
    new_block: 0,
    sample: 1,
    common_planned: 2,
    review: 0,
    pages_kept: 1,
    pages_common: 0,
    pages_new: 1,
    menu_kept: 1,
    menu_dropped: 0,
    menu_new: 1,
    blocking: 0,
  },
  menu_saved: true,
  menu_carried: true,
  pages: [{ page_key: 'home', title: '홈', result: 'kept', reason: '', sections }],
  new_pages: [{ page_key: 'doctors', title: '의료진' }],
  menu: [],
  flags: [],
}

const plan = (over: Partial<TransitionPlan> = {}): TransitionPlan => ({
  id: 'plan-1',
  template_id: 'tpl-luma',
  from_template_id: 'tpl-dyna',
  status: 'DRAFT',
  version: 1,
  expires_at: '2026-12-23T00:00:00Z',
  detail,
  validation: { blocking: 0 },
  changed: { sections: [], pages: [], menu: false, template: false, design: false },
  manual_choices: {},
  ...over,
})

const handlers = (patchStatus = 200) => {
  const patched = vi.fn()
  server.use(
    http.post(`${BASE}/v1/templates/tpl-luma/transition-plans`, () =>
      HttpResponse.json({ success: true, data: plan() }, { status: 201 })
    ),
    http.get(`${BASE}/v1/transition-plans/plan-1`, () =>
      HttpResponse.json({ success: true, data: plan() })
    ),
    http.post(`${BASE}/v1/transition-plans/plan-1/preview`, () =>
      HttpResponse.json({
        success: true,
        data: { token: 'tok', preview_url: '', expires_in: 600, version: 1 },
      })
    ),
    http.patch(`${BASE}/v1/transition-plans/plan-1`, async ({ request }) => {
      const body = await request.json()
      patched(body)
      if (patchStatus !== 200) {
        return HttpResponse.json(
          { success: false, error: { code: 'CONFLICT', message: '낡은 버전' } },
          { status: patchStatus }
        )
      }
      return HttpResponse.json({ success: true, data: plan({ version: 2 }) })
    })
  )
  return patched
}

const open = () =>
  renderWithQuery(
    <MemoryRouter initialEntries={['/admin/templates/tpl-luma/transition']}>
      <Routes>
        <Route path="/admin/templates/:templateId/transition" element={<TransitionPreviewPage />} />
      </Routes>
    </MemoryRouter>
  )

const blocks = () => screen.findByRole('region', { name: '홈 블록' })

beforeEach(() => useAuthStore.setState({ tenantSlug: 'demo' }))

describe('블록 고르기 (T-362)', () => {
  it('다른 디자인 — 항목을 잃지 않는 후보만 보이고, 고르면 버전과 함께 저장', async () => {
    const patched = handlers()
    const user = userEvent.setup()
    open()
    const region = await blocks()
    const item = within(region).getByRole('listitem', { name: '제품 목록' })
    const select = within(item).getByRole('combobox')
    expect(
      within(select)
        .getAllByRole('option')
        .map((o) => o.textContent)
    ).toEqual(['목록 (기본)', '카드'])
    // 예시 블록은 디자인 · 위치를 고를 수 없다
    const hero = within(region).getByRole('listitem', { name: '상단 비주얼' })
    expect(within(hero).queryByRole('combobox')).toBeNull()
    expect(within(hero).queryByRole('button')).toBeNull()

    await user.selectOptions(select, 'common-cards')
    await waitFor(() =>
      expect(patched).toHaveBeenCalledWith({ version: 1, layouts: { cards: 'common-cards' } })
    )
  })

  it('위치 — 내 블록끼리 순서를 바꿔 보낸다', async () => {
    const patched = handlers()
    const user = userEvent.setup()
    open()
    await blocks()
    expect(screen.getByRole('button', { name: '제품 목록 위로' })).toBeDisabled()
    await user.click(screen.getByRole('button', { name: '제품 목록 아래로' }))
    await waitFor(() =>
      expect(patched).toHaveBeenCalledWith({ version: 1, orders: { home: ['steps', 'cards'] } })
    )
  })

  it('직접 고른 블록은 잠금 표시, [기본 배치로 복원]은 null 로 보낸다', async () => {
    const patched = handlers()
    const locked = sections.map((s) =>
      s.design ? { ...s, design: { ...s.design, layout: 'common-cards', locked: true } } : s
    )
    server.use(
      http.get(`${BASE}/v1/transition-plans/plan-1`, () =>
        HttpResponse.json({
          success: true,
          data: plan({
            detail: { ...detail, pages: [{ ...detail.pages[0], sections: locked }] },
            manual_choices: { layouts: { cards: 'common-cards' } },
          }),
        })
      )
    )
    const user = userEvent.setup()
    open()
    const item = await screen.findByRole('listitem', { name: '제품 목록' })
    await waitFor(() => expect(within(item).getByText('직접 고름')).toBeInTheDocument())
    await user.click(within(item).getByRole('button', { name: /기본 배치로 복원/ }))
    await waitFor(() =>
      expect(patched).toHaveBeenCalledWith({ version: 1, layouts: { cards: null } })
    )
  })

  it('추가 가능한 메뉴 — 체크한 예시 페이지만 보낸다', async () => {
    const patched = handlers()
    const user = userEvent.setup()
    open()
    await blocks()
    await user.click(screen.getByRole('checkbox', { name: '의료진' }))
    await waitFor(() =>
      expect(patched).toHaveBeenCalledWith({ version: 1, add_pages: ['doctors'] })
    )
  })

  it('내가 정한 디자인 유지 — 전환안에 저장해 미리보기 · 적용이 따른다 (T-373)', async () => {
    const patched = handlers()
    const user = userEvent.setup()
    open()
    await blocks()
    const box = screen.getByRole('checkbox', { name: /내가 정한 디자인 유지/ })
    expect(box).not.toBeChecked()
    await user.click(box)
    await waitFor(() =>
      expect(patched).toHaveBeenCalledWith({ version: 1, keep_style: true })
    )
  })

  it('그 사이 다른 관리자가 바꿨으면(409) 다시 골라 달라고 안내', async () => {
    handlers(409)
    const user = userEvent.setup()
    open()
    await blocks()
    await user.click(screen.getByRole('checkbox', { name: '의료진' }))
    expect(await screen.findByText(/최신 전환안을 다시 불러왔어요/)).toBeInTheDocument()
  })

  it('고른 순서대로 보이되 예시 블록 자리는 그대로', () => {
    const page = detail.pages[0]
    expect(orderedSections(page, ['steps', 'cards']).map((s) => s.id)).toEqual([
      'hero',
      'steps',
      'cards',
    ])
    expect(orderedSections(page, undefined).map((s) => s.id)).toEqual(['hero', 'cards', 'steps'])
  })
})
