import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { MemoryRouter, Route, Routes } from 'react-router'
import { TransitionPreviewPage } from '@/pages/TransitionPreviewPage'
import { ApplyConfirmDialog } from '@/components/templates/ApplyConfirmDialog'
import type { TemplateItem, TemplateSwitchDetail } from '@/hooks/useTemplates'
import type { TransitionPlan } from '@/hooks/useTransitionPlans'
import { useAuthStore } from '@/stores/authStore'
import { renderWithQuery } from './renderWithQuery'
import { server } from './server'

// 검토한 전환안 적용 (T-363) — 확인 · 중복 방지 키 · 발행 안 한 수정 · 막힌 블록 · 미리보기 먼저

const BASE = 'http://localhost:8000/api'

const detail: TemplateSwitchDetail = {
  summary: {
    kept: 1,
    new_block: 0,
    sample: 0,
    common_planned: 0,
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
  pages: [{ page_key: 'home', title: '홈', result: 'kept', reason: '', sections: [] }],
  new_pages: [],
  menu: [],
  flags: [],
}

const plan = (over: Partial<TransitionPlan> = {}): TransitionPlan => ({
  id: 'plan-1',
  template_id: 'tpl-luma',
  from_template_id: 'tpl-dyna',
  status: 'DRAFT',
  version: 3,
  expires_at: '2026-12-23T00:00:00Z',
  detail,
  validation: { blocking: 0 },
  changed: { sections: [], pages: [], menu: false, template: false, design: false },
  manual_choices: {},
  ...over,
})

const handlers = (got: TransitionPlan, applyReply: () => Response) => {
  const applied = vi.fn()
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
    http.post(`${BASE}/v1/transition-plans/plan-1/apply`, async ({ request }) => {
      applied(await request.json())
      return applyReply()
    })
  )
  return applied
}

const open = () =>
  renderWithQuery(
    <MemoryRouter initialEntries={['/admin/templates/tpl-luma/transition']}>
      <Routes>
        <Route path="/admin/templates/:templateId/transition" element={<TransitionPreviewPage />} />
        <Route path="/admin/templates" element={<p>템플릿 목록 화면</p>} />
      </Routes>
    </MemoryRouter>
  )

const applyButton = () => screen.findByRole('button', { name: '이 디자인으로 적용' })

beforeEach(() => useAuthStore.setState({ tenantSlug: 'demo' }))

describe('전환안 적용 (T-363)', () => {
  it('확인하면 검토한 버전 · 키로 적용하고 템플릿 화면으로', async () => {
    const applied = handlers(plan(), () =>
      HttpResponse.json({ success: true, data: plan({ status: 'APPLIED' }) })
    )
    const user = userEvent.setup()
    open()
    await waitFor(async () => expect(await applyButton()).toBeEnabled())
    await user.click(await applyButton())
    const dialog = await screen.findByRole('dialog')
    expect(dialog).toHaveTextContent('전환안 버전 3')
    await user.click(within(dialog).getByRole('button', { name: '바꾸기' }))
    expect(await screen.findByText('템플릿 목록 화면')).toBeInTheDocument()
    expect(applied).toHaveBeenCalledTimes(1)
    const body = applied.mock.calls[0][0] as { version: number; idempotency_key: string }
    expect(body.version).toBe(3)
    expect(body.idempotency_key.length).toBeGreaterThanOrEqual(8)
  })

  it('실패해서 다시 누르면 같은 키 — 두 번 적용되지 않는다', async () => {
    let first = true
    const applied = handlers(plan(), () => {
      if (first) {
        first = false
        return HttpResponse.json(
          { success: false, error: { code: 'INTERNAL_ERROR', message: '잠시 뒤' } },
          { status: 500 }
        )
      }
      return HttpResponse.json({ success: true, data: plan({ status: 'APPLIED' }) })
    })
    const user = userEvent.setup()
    open()
    await waitFor(async () => expect(await applyButton()).toBeEnabled())
    await user.click(await applyButton())
    await user.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: '바꾸기' })
    )
    expect(await screen.findByText(/잠시 뒤|적용하지 못했어요/)).toBeInTheDocument()
    await user.click(await applyButton())
    await user.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: '바꾸기' })
    )
    expect(await screen.findByText('템플릿 목록 화면')).toBeInTheDocument()
    const keys = applied.mock.calls.map(
      (c) => (c[0] as { idempotency_key: string }).idempotency_key
    )
    expect(keys).toHaveLength(2)
    expect(keys[0]).toBe(keys[1])
  })

  it('발행 안 한 수정이 있으면(409) 어느 페이지인지 알려 준다', async () => {
    handlers(plan(), () =>
      HttpResponse.json(
        {
          success: false,
          error: {
            code: 'CONFLICT',
            message: '발행 안 한 수정이 있는 페이지가 있어요: 회사 소개.',
            details: [{ page_key: 'about', title: '회사 소개', reason: 'draft' }],
          },
        },
        { status: 409 }
      )
    )
    const user = userEvent.setup()
    open()
    await waitFor(async () => expect(await applyButton()).toBeEnabled())
    await user.click(await applyButton())
    await user.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: '바꾸기' })
    )
    const alert = await screen.findByText(/발행 안 한 수정이 있는 페이지/)
    expect(alert).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '회사 소개' })).toHaveAttribute('href', '/admin/pages')
  })

  it('막는 블록이 있거나 검토 중이 아니면 적용 버튼을 막는다', async () => {
    handlers(plan({ validation: { blocking: 2 } }), () => HttpResponse.json({}))
    open()
    expect(await screen.findByText(/보여 줄 수 없는 블록 2개/)).toBeInTheDocument()
    expect(await applyButton()).toBeDisabled()
  })
})

const code: TemplateItem = {
  id: 'tpl-luma',
  template_type: 'GENERAL',
  name: '루마',
  description: '',
  thumbnail_url: '',
  css_variables: {},
  section_layouts: [],
  is_active: true,
  min_plan: 'FREE',
  locked: false,
  renderer: 'code',
  code: 'TPL_LUMA',
  has_sample_content: true,
}

describe('적용 확인 창 — 미리보기에서 확인하고 적용 (T-363)', () => {
  it('내 콘텐츠를 지키는 코드형 전환은 미리보기 링크가 먼저, [적용하기]도 남는다', () => {
    renderWithQuery(
      <MemoryRouter>
        <ApplyConfirmDialog
          template={code}
          isApplying={false}
          onConfirm={vi.fn()}
          onClose={vi.fn()}
        />
      </MemoryRouter>
    )
    expect(screen.getByRole('link', { name: '미리보기에서 확인하고 적용' })).toHaveAttribute(
      'href',
      '/admin/templates/tpl-luma/transition'
    )
    expect(screen.getByRole('button', { name: '적용하기' })).toBeEnabled()
  })

  it('새 사업체는 미리보기 링크 없이 바로 적용', () => {
    renderWithQuery(
      <MemoryRouter>
        <ApplyConfirmDialog
          template={code}
          fresh
          isApplying={false}
          onConfirm={vi.fn()}
          onClose={vi.fn()}
        />
      </MemoryRouter>
    )
    expect(screen.queryByRole('link', { name: '미리보기에서 확인하고 적용' })).toBeNull()
  })
})
