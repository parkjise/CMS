import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { renderWithQuery } from './renderWithQuery'
import { AiStartCard } from '@/components/dashboard/AiStartCard'
import { breadcrumbsFor } from '@/components/layout/navigation'
import type { PlanBlock, PlanPage, PlanResponse, StartUsage } from '@/hooks/useAiStart'
import {
  addBlock,
  addPage,
  addableBlocks,
  addablePages,
  moveBlock,
  removeBlock,
  removePage,
  reviewCount,
} from '@/lib/aiStartPlan'
import { AiStartPage } from '@/pages/AiStartPage'
import { useAuthStore } from '@/stores/authStore'
import { useFeatureStore } from '@/stores/featureStore'

// AI 로 처음 만들기 — 한 줄 소개 · 짧은 질문 · 구성안 (T-394b)

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }))
vi.mock('@/lib/api', () => ({ api: { get, post } }))

const block = (ref: string, label: string, extra: Partial<PlanBlock> = {}): PlanBlock => ({
  ref,
  section_type: 'CONTENT_BLOCK',
  label,
  look: null,
  review: false,
  ...extra,
})

const HOME: PlanPage = {
  key: 'home',
  title: '홈',
  blocks: [
    block('home:0', '메인 비주얼', { look: '큰 사진' }),
    block('home:1', '대표 메뉴'),
    block('home:2', '손님 이야기', { review: true }),
    block('home:3', '와인'),
  ],
}
const MENU: PlanPage = { key: 'menu', title: '메뉴', blocks: [block('menu:0', '상단'), block('menu:1', '대표 요리')] }
const MAP: PlanPage = {
  key: 'location',
  title: '오시는 길',
  blocks: [block('location:0', '오시는 길', { section_type: 'MAP', review: true })],
}
const CATALOG = [HOME, MENU, MAP]

const usage: StartUsage = { used: 1, limit: 5, remaining: 4, industry: 'RESTAURANT' }

const planResponse: PlanResponse = {
  plans: [
    {
      template_id: 't1',
      code: 'TPL_OLIVA',
      name: '올리바',
      reason: '따뜻한 식당 · 큰 사진',
      pages: [{ ...HOME, blocks: HOME.blocks.slice(0, 3) }, MENU],
    },
    {
      template_id: 't2',
      code: 'TPL_DYNA',
      name: '다이나',
      reason: '깔끔한 범용',
      pages: [{ key: 'home', title: '홈', blocks: [block('home:0', '다이나 첫 화면')] }],
    },
  ],
  catalogs: {
    TPL_OLIVA: CATALOG,
    TPL_DYNA: [{ key: 'home', title: '홈', blocks: [block('home:0', '다이나 첫 화면')] }],
  },
  usage,
  source: 'ai',
}

beforeEach(() => {
  get.mockReset()
  post.mockReset()
  useAuthStore.setState({ user: { id: 'u1', role: 'TENANT_ADMIN' } } as never)
  useFeatureStore.setState({ loaded: true, flags: { AI_COPY_SUGGEST: true } } as never)
  get.mockResolvedValue({ data: { data: usage } })
})

const renderPage = () =>
  renderWithQuery(
    <MemoryRouter initialEntries={['/admin/ai-start']}>
      <Routes>
        <Route path="/admin/ai-start" element={<AiStartPage />} />
      </Routes>
    </MemoryRouter>,
  )

describe('구성안 고치기 함수', () => {
  const pages = [HOME, MENU]

  it('홈은 뺄 수 없고, 더하는 페이지는 메뉴 순서 자리에', () => {
    expect(removePage(pages, 'home')).toBe(pages)
    expect(removePage(pages, 'menu').map((p) => p.key)).toEqual(['home'])
    expect(addablePages(pages, CATALOG).map((p) => p.key)).toEqual(['location'])
    const added = addPage([HOME, MAP], CATALOG, 'menu')
    expect(added.map((p) => p.key)).toEqual(['home', 'menu', 'location'])
    expect(addPage(pages, CATALOG, 'nope')).toBe(pages)
  })

  it('블록 빼기 · 더하기 · 순서 — 하나는 남기고, 템플릿에 있는 블록만', () => {
    const one = [{ ...MENU, blocks: [MENU.blocks[0]] }]
    expect(removeBlock(one, 'menu', 'menu:0')[0].blocks).toHaveLength(1)
    expect(addableBlocks(one, CATALOG, 'menu').map((b) => b.ref)).toEqual(['menu:1'])
    const more = addBlock(one, CATALOG, 'menu', 'menu:1')
    expect(more[0].blocks.map((b) => b.ref)).toEqual(['menu:0', 'menu:1'])
    expect(addBlock(more, CATALOG, 'menu', 'menu:9')).toBe(more)
    const moved = moveBlock(more, 'menu', 'menu:1', -1)
    expect(moved[0].blocks.map((b) => b.ref)).toEqual(['menu:1', 'menu:0'])
    expect(moveBlock(moved, 'menu', 'menu:1', -1)[0].blocks).toEqual(moved[0].blocks)
    expect(reviewCount([HOME, MAP])).toBe(2)
  })
})

describe('AI 로 처음 만들기 화면', () => {
  it('업종 미리 채움 → 질문(고르기 · 직접 쓰기 · 건너뛰기) → 구성안 고치기', async () => {
    post.mockImplementation((url: string) => {
      if (url === '/v1/ai/start/questions')
        return Promise.resolve({
          data: {
            data: {
              questions: [
                { id: 'q1', text: '가장 알리고 싶은 것은?', kind: 'choice', choices: ['대표 메뉴', '예약'], placeholder: null },
                { id: 'q2', text: '영업시간', kind: 'text', choices: [], placeholder: '예: 11:30–21:30' },
              ],
              usage,
              source: 'ai',
            },
          },
        })
      return Promise.resolve({ data: { data: planResponse } })
    })
    const user = userEvent.setup()
    renderPage()

    // ① 가입 업종이 미리 골라져 있고, 소개가 비면 [다음]을 누를 수 없다
    expect(await screen.findByRole('button', { name: '식당 · 카페', pressed: true })).toBeInTheDocument()
    const next = screen.getByRole('button', { name: '다음' })
    expect(next).toBeDisabled()
    await user.type(screen.getByLabelText('한 줄 소개'), '성수동 이탈리안 식당')
    await user.click(screen.getByRole('button', { name: '좋아하는 색' }))
    await user.click(next)
    expect(post).toHaveBeenCalledWith('/v1/ai/start/questions', {
      industry: 'RESTAURANT',
      description: '성수동 이탈리안 식당',
      has_logo: false,
      has_photos: false,
      color: '#2563eb',
    })

    // ② 고르기 · 직접 쓰기 · 건너뛰기
    expect(await screen.findByText('몇 가지만 더 여쭤볼게요')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: '대표 메뉴' }))
    await user.type(screen.getByRole('textbox', { name: '영업시간' }), '저녁만')
    await user.click(screen.getByRole('button', { name: '영업시간 건너뛰기' }))
    expect(screen.getByRole('textbox', { name: '영업시간' })).toHaveValue('')
    await user.click(screen.getByRole('button', { name: '구성안 보기' }))
    expect(post).toHaveBeenLastCalledWith('/v1/ai/start/plan', {
      brief: expect.objectContaining({ industry: 'RESTAURANT' }),
      answers: [
        { id: 'q1', question: '가장 알리고 싶은 것은?', answer: '대표 메뉴' },
        { id: 'q2', question: '영업시간', answer: '' },
      ],
    })

    // ③ 구성안 — 1순위 템플릿, 홈 블록 · 확인 필요 · 모양
    expect(await screen.findByRole('radio', { name: /올리바/, checked: true })).toBeInTheDocument()
    const homeBlocks = () => within(screen.getByRole('list', { name: '홈 블록' }))
    expect(homeBlocks().getAllByRole('listitem').map((li) => li.textContent)).toEqual([
      '메인 비주얼큰 사진',
      '대표 메뉴',
      '손님 이야기확인 필요',
    ])
    expect(screen.getByText(/이번 달 5번 중 1번 썼어요/)).toBeInTheDocument()
    expect(screen.getByText(/확인 필요 블록 1개/)).toBeInTheDocument()

    // 블록 순서 · 빼기 · 더하기
    await user.click(screen.getByRole('button', { name: '대표 메뉴 위로' }))
    await user.click(screen.getByRole('button', { name: '손님 이야기 빼기' }))
    await user.selectOptions(screen.getByRole('combobox', { name: '블록 더하기' }), 'home:3')
    expect(homeBlocks().getAllByRole('listitem').map((li) => li.textContent)).toEqual([
      '대표 메뉴',
      '메인 비주얼큰 사진',
      '와인',
    ])

    // 페이지 빼기 · 더하기 — 홈은 뺄 수 없다
    const pageList = () => within(screen.getByRole('list', { name: '만들 페이지' }))
    expect(screen.queryByRole('button', { name: '홈 페이지 빼기' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: '메뉴 페이지 빼기' }))
    await user.selectOptions(screen.getByRole('combobox', { name: '페이지 더하기' }), 'location')
    expect(pageList().getAllByRole('listitem').map((li) => li.textContent)).toEqual(['홈', '오시는 길'])
    expect(screen.getByRole('list', { name: '오시는 길 블록' })).toBeInTheDocument()

    // 다른 템플릿으로 갔다 돌아와도 고친 구성안이 남는다
    await user.click(screen.getByRole('radio', { name: /다이나/ }))
    expect(screen.getByRole('list', { name: '홈 블록' })).toHaveTextContent('다이나 첫 화면')
    await user.click(screen.getByRole('radio', { name: /올리바/ }))
    expect(pageList().getAllByRole('listitem')).toHaveLength(2)

    // [초안 만들기]는 다음 작업(T-395)
    expect(screen.getByRole('button', { name: '초안 만들기' })).toBeDisabled()
    expect(screen.getByText('다음 업데이트에서 만들 수 있어요.')).toBeInTheDocument()
  })

  it('질문을 못 가져오면 알림, 보기 전용 계정은 막힘', async () => {
    post.mockRejectedValue(new Error('네트워크'))
    const user = userEvent.setup()
    const view = renderPage()
    await user.type(await screen.findByLabelText('한 줄 소개'), '동네 치과')
    await user.click(screen.getByRole('button', { name: '다음' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('질문을 가져오지 못했어요')
    view.unmount()

    useAuthStore.setState({ user: { id: 'u2', role: 'TENANT_VIEWER' } } as never)
    renderPage()
    expect(screen.getByText('보기 전용 계정은 홈페이지를 만들 수 없어요.')).toBeInTheDocument()
  })
})

describe('대시보드 카드', () => {
  const renderCard = () =>
    renderWithQuery(
      <MemoryRouter>
        <AiStartCard />
      </MemoryRouter>,
    )

  it('AI 기능이 켜진 편집 계정에만 [시작하기]', () => {
    const view = renderCard()
    expect(screen.getByRole('link', { name: '시작하기' })).toHaveAttribute('href', '/admin/ai-start')
    view.unmount()
    useFeatureStore.setState({ loaded: true, flags: {} } as never)
    renderCard()
    expect(screen.queryByText('AI 로 홈페이지 만들기')).not.toBeInTheDocument()
  })
})

it('위쪽 경로 — 대시보드 / AI 로 홈페이지 만들기', () => {
  expect(breadcrumbsFor('/admin/ai-start')).toEqual([
    { label: '대시보드', to: '/admin/dashboard' },
    { label: 'AI 로 홈페이지 만들기' },
  ])
})
