import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { MemoryRouter, Route, Routes } from 'react-router'
import type { User } from '@cms/types'
import { ApplyConfirmDialog } from '@/components/templates/ApplyConfirmDialog'
import { SampleBlocksDialog } from '@/components/templates/SampleBlocksDialog'
import { SwitchNotices } from '@/components/templates/SwitchNotices'
import type {
  SampleBlock,
  SwitchDesignReset,
  SwitchMenuDetail,
  TemplateItem,
  TemplateSwitchDetail,
} from '@/hooks/useTemplates'
import type { TransitionPlan } from '@/hooks/useTransitionPlans'
import { TemplatesPage } from '@/pages/TemplatesPage'
import { TransitionPreviewPage } from '@/pages/TransitionPreviewPage'
import { useAuthStore } from '@/stores/authStore'
import { useFeatureStore } from '@/stores/featureStore'
import { renderWithQuery } from './renderWithQuery'
import { server } from './server'

// 전환 영향 안내와 실제 결과 맞추기 (T-374, QA P2-01)

const BASE = 'http://localhost:8000/api'

const resetOff: SwitchDesignReset[] = [
  {
    section_id: 's-top',
    page_key: 'products',
    page_title: '제품',
    label: '상단',
    total: 3,
    lost: 3,
    reason: 'not_kept',
    message: '새 템플릿 디자인으로 바뀌어요',
  },
  {
    section_id: 's-notice',
    page_key: 'notice',
    page_title: '공지',
    label: '상단',
    total: 2,
    lost: 2,
    reason: 'not_kept',
    message: '새 템플릿 디자인으로 바뀌어요',
  },
]
const resetOn: SwitchDesignReset[] = [
  {
    section_id: 's-top',
    page_key: 'products',
    page_title: '제품',
    label: '상단',
    total: 3,
    lost: 1,
    reason: 'dropped',
    message: '옮기지 못하는 칸은 새 템플릿 디자인으로 바뀌어요',
  },
]
const samples: SampleBlock[] = [
  { section_id: 'x1', page_key: 'home', page_title: '홈', label: '오시는 길', sample_count: 3 },
  { section_id: 'x2', page_key: 'home', page_title: '홈', label: '예약 안내', sample_count: 1 },
  { section_id: 'x3', page_key: 'reservation', page_title: '예약', label: '예약 폼', sample_count: 2 },
]
const menu: SwitchMenuDetail[] = [
  { label: '가게 소식', type: 'page', target: 'notice', depth: 0, visible: true, result: 'kept', reason: '' },
  {
    label: '회사 소개',
    type: 'page',
    target: 'about',
    depth: 1,
    visible: true,
    result: 'changed',
    reason: "이름이 '소개'에서 '회사 소개'(으)로 바뀌어요",
  },
  {
    label: '이야기',
    type: 'page',
    target: 'story',
    depth: 0,
    visible: true,
    result: 'dropped',
    reason: '새 템플릿에 없고 예시 그대로인 페이지라 메뉴에서 빠져요.',
  },
]

const detail = (over: Partial<TemplateSwitchDetail> = {}): TemplateSwitchDetail => ({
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
    menu_dropped: 1,
    menu_new: 0,
    menu_changed: 1,
    blocking: 0,
  },
  menu_saved: true,
  menu_carried: true,
  pages: [{ page_key: 'home', title: '홈', result: 'kept', reason: '', sections: [] }],
  new_pages: [],
  menu,
  flags: [],
  styles: [],
  design_reset: resetOff,
  samples_left: samples,
  ...over,
})

const code: TemplateItem = {
  id: 'tpl-oliva',
  template_type: 'GENERAL',
  name: '올리바',
  description: '',
  thumbnail_url: '',
  css_variables: {},
  section_layouts: [],
  is_active: true,
  min_plan: 'FREE',
  locked: false,
  renderer: 'code',
  code: 'TPL_OLIVA',
  has_sample_content: true,
}

describe('바꾸기 전에 확인할 것 (T-374)', () => {
  it('디자인 · 예시 · 메뉴를 나눠 세고, 롤백 안내를 붙인다', () => {
    render(<SwitchNotices detail={detail()} />)
    const box = screen.getByRole('region', { name: '바꾸기 전에 확인할 것' })
    // 디자인 2 + 예시 3 + 메뉴(바뀜 1 · 빠짐 1) 2
    expect(box).toHaveTextContent('바꾸기 전에 확인할 것 7개')
    expect(box).toHaveTextContent('디자인이 바뀌는 블록 2개')
    expect(box).toHaveTextContent('제품 1곳 · 공지 1곳')
    expect(box).toHaveTextContent('정한 칸 3개 중 3개 — 새 템플릿 디자인으로 바뀌어요')
    expect(box).toHaveTextContent('예시 내용이 남는 블록 3개')
    expect(box).toHaveTextContent('홈 2곳 · 예약 1곳')
    expect(box).toHaveTextContent('바뀌는 메뉴 2개')
    expect(box).toHaveTextContent("이름이 '소개'에서 '회사 소개'(으)로 바뀌어요")
    expect(box).not.toHaveTextContent('가게 소식')
    expect(box).toHaveTextContent('[이전 템플릿으로 롤백]')
  })

  it('바뀌는 것이 없으면 0개로 알려 준다', () => {
    render(
      <SwitchNotices detail={detail({ design_reset: [], samples_left: [], menu: [menu[0]] })} />
    )
    expect(screen.getByText('바꾸기 전에 확인할 것 0개')).toBeInTheDocument()
    expect(screen.getByText('디자인 · 예시 · 메뉴가 그대로예요.')).toBeInTheDocument()
  })

  it('예전 응답(칸 없음)도 그린다', () => {
    const old = detail()
    delete old.design_reset
    delete old.samples_left
    render(<SwitchNotices detail={{ ...old, menu: [] }} />)
    expect(screen.getByText('바꾸기 전에 확인할 것 0개')).toBeInTheDocument()
  })
})

describe('적용 확인 창 — 디자인 유지를 고르면 안내가 따른다 (T-374)', () => {
  it('끄면 정한 디자인 전부, 켜면 못 옮기는 칸만 — keep_style 로 다시 계산', async () => {
    const asked: (string | null)[] = []
    server.use(
      http.get(`${BASE}/v1/templates/tpl-oliva/switch-detail`, ({ request }) => {
        const keep = new URL(request.url).searchParams.get('keep_style')
        asked.push(keep)
        return HttpResponse.json({
          success: true,
          data: detail({ design_reset: keep === 'true' ? resetOn : resetOff }),
        })
      })
    )
    const user = userEvent.setup()
    renderWithQuery(
      <ApplyConfirmDialog template={code} isApplying={false} onConfirm={vi.fn()} onClose={vi.fn()} />
    )
    await user.click(screen.getByRole('button', { name: '바뀌는 내용 자세히 보기' }))
    const box = await screen.findByRole('region', { name: '바꾸기 전에 확인할 것' })
    expect(box).toHaveTextContent('디자인이 바뀌는 블록 2개')
    expect(screen.getByText(/메뉴 1개 유지 · 1개 바뀜 · 1개 빠짐/)).toBeInTheDocument()
    expect(screen.getAllByText('바뀜').length).toBeGreaterThan(0)

    await user.click(screen.getByRole('checkbox', { name: /내가 정한 디자인 유지/ }))
    await waitFor(() =>
      expect(screen.getByRole('region', { name: '바꾸기 전에 확인할 것' })).toHaveTextContent(
        '디자인이 바뀌는 블록 1개'
      )
    )
    expect(screen.getByText(/정한 칸 3개 중 1개/)).toBeInTheDocument()
    expect(asked).toContain(null)
    expect(asked).toContain('true')
  })
})

describe('바꾼 뒤 확인할 것 (T-374)', () => {
  it('디자인이 바뀐 블록만 있어도 창을 띄우고 롤백을 안내한다', () => {
    renderWithQuery(
      <MemoryRouter>
        <SampleBlocksDialog blocks={[]} designReset={resetOff} onClose={() => undefined} />
      </MemoryRouter>
    )
    const dialog = screen.getByRole('dialog', { name: '바꾼 뒤 확인할 것' })
    expect(dialog).toHaveTextContent('디자인이 바뀐 블록 2개')
    expect(dialog).toHaveTextContent('제품 · 상단')
    expect(dialog).toHaveTextContent('[이전 템플릿으로 롤백]')
    expect(dialog).not.toHaveTextContent('예시 문장')
  })

  describe('전환안 화면 → 적용 → 템플릿 화면', () => {
    const plan = (over: Partial<TransitionPlan> = {}): TransitionPlan =>
      ({
        id: 'plan-1',
        template_id: 'tpl-oliva',
        from_template_id: 'tpl-dyna',
        status: 'DRAFT',
        version: 1,
        expires_at: '2026-12-30T00:00:00Z',
        detail: detail(),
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
        http.get(`${BASE}/v1/transition-plans/plan-1`, () =>
          HttpResponse.json({ success: true, data: plan() })
        ),
        http.post(`${BASE}/v1/transition-plans/plan-1/preview`, () =>
          HttpResponse.json({
            success: true,
            data: { token: 't', preview_url: '', expires_in: 600, version: 1 },
          })
        ),
        http.post(`${BASE}/v1/transition-plans/plan-1/apply`, () =>
          HttpResponse.json({
            success: true,
            data: plan({ status: 'APPLIED', sample_blocks: samples, design_reset: resetOff }),
          })
        ),
        http.get(`${BASE}/v1/templates`, () =>
          HttpResponse.json({ success: true, data: { current_template_id: 'tpl-oliva', templates: [] } })
        )
      )
    })

    it('전환안 화면에 바꾸기 전 안내, 적용 뒤에는 바뀐 디자인 · 남은 예시', async () => {
      const user = userEvent.setup()
      renderWithQuery(
        <MemoryRouter initialEntries={['/admin/templates/tpl-oliva/transition']}>
          <Routes>
            <Route path="/admin/templates/:templateId/transition" element={<TransitionPreviewPage />} />
            <Route path="/admin/templates" element={<TemplatesPage />} />
          </Routes>
        </MemoryRouter>
      )
      const box = await screen.findByRole('region', { name: '바꾸기 전에 확인할 것' })
      expect(box).toHaveTextContent('바꾸기 전에 확인할 것 7개')

      const apply = await screen.findByRole('button', { name: '이 디자인으로 적용' })
      await waitFor(() => expect(apply).toBeEnabled())
      await user.click(apply)
      await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: '바꾸기' }))

      const dialog = await screen.findByRole('dialog', { name: '바꾼 뒤 확인할 것' })
      expect(dialog).toHaveTextContent('디자인이 바뀐 블록 2개')
      expect(within(dialog).getAllByRole('link', { name: '편집' })).toHaveLength(3)
    })
  })
})
