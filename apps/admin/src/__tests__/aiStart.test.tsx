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

const { get, post, toastInfo } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), toastInfo: vi.fn() }))
vi.mock('@/lib/api', () => ({ api: { get, post } }))
vi.mock('@cms/ui', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@cms/ui')>()
  return { ...actual, toast: { ...actual.toast, info: toastInfo, success: vi.fn(), error: vi.fn() } }
})

const job = (home: string, location: string) => ({
  request_id: 'r1',
  template_code: 'TPL_OLIVA',
  template_name: '올리바',
  switched: true,
  pages: [
    { key: 'home', title: '홈', status: home, message: home === 'failed' ? '이 페이지 글을 만들지 못했어요.' : null },
    { key: 'location', title: '오시는 길', status: location, message: null },
  ],
  usage: { used: 2, limit: 5, remaining: 3, industry: 'RESTAURANT' },
})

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
  toastInfo.mockReset()
  useAuthStore.setState({ user: { id: 'u1', role: 'TENANT_ADMIN' } } as never)
  useFeatureStore.setState({ loaded: true, flags: { AI_COPY_SUGGEST: true } } as never)
  get.mockImplementation((url: string) =>
    Promise.resolve({ data: { data: url === '/v1/ai/start/build/current' ? null : usage } }),
  )
})

const renderPage = () =>
  renderWithQuery(
    <MemoryRouter initialEntries={['/admin/ai-start']}>
      <Routes>
        <Route path="/admin/ai-start" element={<AiStartPage />} />
        <Route path="/admin/pages/:key/design" element={<p>스튜디오 열림</p>} />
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

    // [초안 만들기] — 다른 템플릿이면 바로 바뀐다는 확인 뒤 다시 (T-395b)
    let builds = 0
    let homeTries = 0
    let home = 'pending'
    let location = 'pending'
    post.mockImplementation((url: string, body: Record<string, unknown>) => {
      if (url === '/v1/ai/start/build') {
        builds += 1
        if (!body.confirm_switch)
          return Promise.reject({
            response: {
              status: 409,
              data: { error: { code: 'CONFLICT', message: '템플릿이 바뀌면 홈페이지 모양이 바로 바뀌어요. 확인한 뒤 다시 눌러 주세요.' } },
            },
          })
        return Promise.resolve({ data: { data: job('pending', 'pending') } })
      }
      if (url.endsWith('/pages/home')) {
        homeTries += 1
        home = homeTries === 1 ? 'failed' : 'done'
      } else location = 'done'
      return Promise.resolve({ data: { data: job(home, location) } })
    })
    await user.click(screen.getByRole('button', { name: '초안 만들기' }))
    const dialog = await screen.findByRole('alertdialog', { name: '템플릿 바꾸기 확인' })
    expect(dialog).toHaveTextContent('홈페이지 모양이 바로 바뀌어요')
    await user.click(within(dialog).getByRole('button', { name: '바꾸고 만들기' }))

    // ④ 만드는 중 — 실패한 페이지만 다시
    expect(await screen.findByRole('button', { name: '실패한 페이지 다시 만들기' })).toBeInTheDocument()
    // 실패한 페이지가 있어도 다음 페이지는 만든다
    const rows = within(screen.getByRole('list', { name: '만드는 페이지' })).getAllByRole('listitem')
    expect(rows[0]).toHaveTextContent('실패')
    expect(rows[1]).toHaveTextContent('다 만들었어요')
    const first = post.mock.calls.find(([u]) => u === '/v1/ai/start/build')
    expect(first?.[1]).toMatchObject({
      template_id: 't1',
      pages: [
        { key: 'home', refs: ['home:1', 'home:0', 'home:3'], review: [] },
        // 구성안의 확인 필요 표시도 함께 보낸다 (T-397)
        { key: 'location', refs: ['location:0'], review: ['location:0'] },
      ],
      photos: [],
    })
    const ids = post.mock.calls.filter(([u]) => u === '/v1/ai/start/build').map(([, b]) => b.request_id)
    expect(new Set(ids).size).toBe(1)
    await user.click(screen.getByRole('button', { name: '실패한 페이지 다시 만들기' }))
    // 다 만들면 홈 스튜디오로 + 첫 안내
    expect(await screen.findByText('스튜디오 열림')).toBeInTheDocument()
    expect(toastInfo).toHaveBeenCalledWith('초안을 만들었어요. 첫 화면 제목을 직접 고쳐 보세요.')
    expect(builds).toBe(2)
  }, 20000)

  it('가게 사진 올리기 · 빼기 — 올리면 사진이 있다고 알린다', async () => {
    post.mockImplementation((url: string) =>
      url === '/v1/upload/image'
        ? Promise.resolve({ data: { data: { id: 'f1', url: 'https://cdn.example.com/a.webp' } } })
        : Promise.reject(new Error('멈춤')),
    )
    const user = userEvent.setup({ applyAccept: false })
    renderPage()
    await user.upload(
      await screen.findByLabelText('가게 사진 올리기'),
      new File(['x'], 'shop.jpg', { type: 'image/jpeg' }),
    )
    expect(await screen.findByRole('img', { name: '올린 사진 1' })).toHaveAttribute(
      'src',
      'https://cdn.example.com/a.webp',
    )
    await user.type(screen.getByLabelText('한 줄 소개'), '동네 빵집')
    await user.click(screen.getByRole('button', { name: '다음' }))
    expect(post).toHaveBeenLastCalledWith('/v1/ai/start/questions', expect.objectContaining({ has_photos: true }))
    await user.click(screen.getByRole('button', { name: '올린 사진 1 빼기' }))
    expect(screen.queryByRole('img', { name: '올린 사진 1' })).not.toBeInTheDocument()
    // 사진이 아닌 파일은 올리지 않는다
    await user.upload(
      screen.getByLabelText('가게 사진 올리기'),
      new File(['x'], 'memo.txt', { type: 'text/plain' }),
    )
    expect(await screen.findByText('사진 파일(20MB 이하)만 올릴 수 있어요.')).toBeInTheDocument()
  }, 15000)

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

describe('검수에서 고친 것 (T-397)', () => {
  it('만드는 중 새로 고침 — 같은 작업을 찾아 남은 페이지만 이어서, [초안 만들기]는 다시 부르지 않는다', async () => {
    get.mockImplementation((url: string) =>
      Promise.resolve({
        data: { data: url === '/v1/ai/start/build/current' ? job('done', 'pending') : usage },
      }),
    )
    post.mockResolvedValue({ data: { data: job('done', 'done') } })
    renderPage()
    expect(await screen.findByText(/만들던 초안을 이어서 만들어요/)).toBeInTheDocument()
    expect(await screen.findByText('스튜디오 열림')).toBeInTheDocument()
    expect(post.mock.calls.map(([u]) => u)).toEqual(['/v1/ai/start/build/r1/pages/location'])
  })

  it('[처음부터 새로 만들기]를 누르면 소개 단계로', async () => {
    get.mockImplementation((url: string) =>
      Promise.resolve({
        data: { data: url === '/v1/ai/start/build/current' ? job('done', 'pending') : usage },
      }),
    )
    post.mockImplementation(() => new Promise(() => {}))
    const user = userEvent.setup()
    renderPage()
    await user.click(await screen.findByRole('button', { name: /처음부터 새로 만들기/ }))
    expect(await screen.findByLabelText('한 줄 소개')).toBeInTheDocument()
  })

  it('처음 만들기 횟수를 다 썼으면 소개 단계에서 알리고 [다음]을 막는다', async () => {
    get.mockImplementation((url: string) =>
      Promise.resolve({
        data: {
          data: url === '/v1/ai/start/build/current' ? null : { ...usage, used: 5, remaining: 0 },
        },
      }),
    )
    const user = userEvent.setup()
    renderPage()
    expect(await screen.findByRole('alert')).toHaveTextContent('이번 달 처음 만들기 횟수를 다 썼어요')
    await user.type(screen.getByLabelText('한 줄 소개'), '동네 빵집')
    expect(screen.getByRole('button', { name: '다음' })).toBeDisabled()
    expect(post).not.toHaveBeenCalled()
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
