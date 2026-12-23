import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { MemoryRouter, Route, Routes } from 'react-router'
import { TransitionPreviewPage } from '@/pages/TransitionPreviewPage'
import type { SwitchDesign, TemplateSwitchDetail } from '@/hooks/useTemplates'
import type { TransitionPlan, TransitionRecommendResult } from '@/hooks/useTransitionPlans'
import { useAuthStore } from '@/stores/authStore'
import { renderWithQuery } from './renderWithQuery'
import { server } from './server'

// AI 배치 추천 (T-364) — 예상 사용량 · 추천 표시와 이유 · 실패 · 한도 · 낡은 버전

const BASE = 'http://localhost:8000/api'
const REASON = '항목이 짧아 한눈에 보이는 카드가 잘 맞아요.'

const detail = (design: SwitchDesign): TemplateSwitchDetail => ({
  summary: {
    kept: 0,
    new_block: 0,
    sample: 0,
    common_planned: 1,
    review: 0,
    pages_kept: 1,
    pages_common: 0,
    pages_new: 0,
    menu_kept: 1,
    menu_dropped: 0,
    menu_new: 0,
    blocking: 0,
  },
  menu_saved: true,
  menu_carried: true,
  pages: [
    {
      page_key: 'home',
      title: '홈',
      result: 'kept',
      reason: '',
      sections: [
        {
          id: 'sec-1',
          label: '제품 목록',
          section_type: 'CONTENT_BLOCK',
          edited_count: 8,
          bound: false,
          result: 'common_planned',
          reason: '',
          design,
        },
      ],
    },
  ],
  new_pages: [],
  menu: [],
  flags: [],
})

const DEFAULT: SwitchDesign = {
  candidates: ['common-list', 'common-cards'],
  default: 'common-list',
  layout: 'common-list',
  locked: false,
  ai: null,
}

const plan = (over: Partial<TransitionPlan> = {}, design = DEFAULT): TransitionPlan => ({
  id: 'plan-1',
  template_id: 'tpl-luma',
  from_template_id: 'tpl-dyna',
  status: 'DRAFT',
  version: 3,
  expires_at: '2026-12-23T00:00:00Z',
  detail: detail(design),
  validation: { blocking: 0 },
  changed: { sections: [], pages: [], menu: false, template: false, design: false },
  manual_choices: {},
  ai: { available: true, eligible: 1, usage: { used: 2, limit: 100, remaining: 98 } },
  ...over,
})

const picked = plan(
  { version: 4 },
  {
    ...DEFAULT,
    layout: 'common-cards',
    ai: { layout: 'common-cards', reason: 'short_items', message: REASON },
  }
)

const handlers = (got: TransitionPlan, reply: () => Response) => {
  const asked = vi.fn()
  server.use(
    http.post(`${BASE}/v1/templates/tpl-luma/transition-plans`, () =>
      HttpResponse.json({ success: true, data: got }, { status: 201 })
    ),
    http.get(`${BASE}/v1/transition-plans/plan-1`, () =>
      HttpResponse.json({ success: true, data: got })
    ),
    http.post(`${BASE}/v1/transition-plans/plan-1/preview`, () =>
      HttpResponse.json({
        success: true,
        data: { token: 'tok', preview_url: '', expires_in: 600, version: got.version },
      })
    ),
    http.post(`${BASE}/v1/transition-plans/plan-1/recommendations`, async ({ request }) => {
      asked(await request.json())
      return reply()
    })
  )
  return asked
}

const result = (over: Partial<TransitionRecommendResult>): TransitionRecommendResult => ({
  outcome: 'recommended',
  message: 'AI 추천 배치를 미리보기에 반영했어요. 적용 전 블록마다 바꿀 수 있어요.',
  analyzed: 1,
  picked: 1,
  usage: { used: 3, limit: 100, remaining: 97 },
  plan: picked,
  ...over,
})

const open = () =>
  renderWithQuery(
    <MemoryRouter initialEntries={['/admin/templates/tpl-luma/transition']}>
      <Routes>
        <Route path="/admin/templates/:templateId/transition" element={<TransitionPreviewPage />} />
      </Routes>
    </MemoryRouter>
  )

const aiButton = () => screen.findByRole('button', { name: /AI 배치 추천 받기/ })

beforeEach(() => useAuthStore.setState({ tenantSlug: 'demo' }))

describe('AI 배치 추천 (T-364)', () => {
  it('부르기 전에 분석할 블록 수 · 남은 횟수를 보여 주고, 결과를 블록에 표시한다', async () => {
    const asked = handlers(plan(), () => HttpResponse.json({ success: true, data: result({}) }))
    const user = userEvent.setup()
    open()
    const box = await screen.findByRole('region', { name: 'AI 배치 추천' })
    expect(box).toHaveTextContent('블록 1개')
    expect(box).toHaveTextContent('이번 달 남은 횟수 98회')
    await user.click(await aiButton())
    expect(asked).toHaveBeenCalledWith({ version: 3 })
    expect(await within(box).findByRole('status')).toHaveTextContent('미리보기에 반영')

    const block = await screen.findByRole('listitem', { name: '제품 목록' })
    expect(within(block).getByText('AI 추천')).toBeInTheDocument()
    expect(within(block).getByRole('combobox')).toHaveValue('common-cards')
    expect(within(block).queryByText(REASON)).not.toBeInTheDocument()
    await user.click(within(block).getByRole('button', { name: '이유 보기' }))
    expect(within(block).getByText(REASON)).toBeInTheDocument()
    expect(within(block).getByRole('button', { name: /기본 배치로 복원/ })).toBeInTheDocument()
  })

  it('실패하면 기본 배치 안내 — 적용 버튼은 그대로 쓸 수 있다', async () => {
    handlers(plan(), () =>
      HttpResponse.json({
        success: true,
        data: result({
          outcome: 'failed',
          message: '기본 배치로 준비했어요. 그대로 적용할 수 있어요.',
          picked: 0,
          plan: plan(),
        }),
      })
    )
    const user = userEvent.setup()
    open()
    await user.click(await aiButton())
    expect(
      await screen.findByText('기본 배치로 준비했어요. 그대로 적용할 수 있어요.')
    ).toBeInTheDocument()
    await waitFor(async () =>
      expect(await screen.findByRole('button', { name: '이 디자인으로 적용' })).toBeEnabled()
    )
    const block = await screen.findByRole('listitem', { name: '제품 목록' })
    expect(within(block).queryByText('AI 추천')).not.toBeInTheDocument()
  })

  it('한도를 다 쓰면 버튼을 막고 안내한다', async () => {
    const asked = handlers(
      plan({ ai: { available: true, eligible: 1, usage: { used: 5, limit: 5, remaining: 0 } } }),
      () => HttpResponse.json({ success: true, data: result({}) })
    )
    open()
    expect(await aiButton()).toBeDisabled()
    expect(screen.getByText(/이번 달 AI 사용 한도를 다 썼어요/)).toBeInTheDocument()
    expect(asked).not.toHaveBeenCalled()
  })

  it('AI 보조가 꺼져 있거나 고를 블록이 없으면 보이지 않는다', async () => {
    handlers(
      plan({ ai: { available: false, eligible: 1, usage: { used: 0, limit: 5, remaining: 5 } } }),
      () => HttpResponse.json({ success: true, data: result({}) })
    )
    open()
    await screen.findByRole('listitem', { name: '제품 목록' })
    expect(screen.queryByRole('region', { name: 'AI 배치 추천' })).not.toBeInTheDocument()
  })

  it('그 사이 전환안이 바뀌면(409) 다시 불러오라고 알린다', async () => {
    handlers(plan(), () =>
      HttpResponse.json(
        { success: false, error: { code: 'CONFLICT', message: '다시 계산했어요' } },
        { status: 409 }
      )
    )
    const user = userEvent.setup()
    open()
    await user.click(await aiButton())
    expect(await screen.findByRole('alert')).toHaveTextContent('최신 내용을 다시 불러왔어요')
  })
})
