import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { renderWithQuery } from './renderWithQuery'
import { outputText, type Generation } from '@/hooks/useAiCenter'
import { AiCenterPage } from '@/pages/AiCenterPage'
import { useAuthStore } from '@/stores/authStore'
import { useFeatureStore } from '@/stores/featureStore'

// AI 콘텐츠 센터 (T-289, CM-06)

const { get, post, put, toastSuccess, toastError, toastInfo } = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  put: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
  toastInfo: vi.fn(),
}))
vi.mock('@/lib/api', () => ({ api: { get, post, put } }))
vi.mock('@cms/ui', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@cms/ui')>()
  return { ...actual, toast: { success: toastSuccess, error: toastError, info: toastInfo } }
})

const options = {
  tasks: {
    draft: '초안 작성',
    summary: '요약',
    polish: '문장 개선',
    translate: '번역',
    faq: 'FAQ',
    seo: 'SEO 메타',
    alt: '대체 텍스트',
    quality: '품질 검사',
  },
  tones: {
    trust: '신뢰감 있게',
    friendly: '친근하게',
    expert: '전문적으로',
    casual: '가볍고 편하게',
  },
  locales: { en: '영어', ja: '일본어', zh: '중국어(간체)' },
  lengths: { short: '짧게', medium: '보통', long: '길게' },
  checklist: {
    fact: '사실 확인',
    source: '출처 확인',
    copyright: '저작권 확인',
    privacy: '개인정보 확인',
  },
  voice: { tone: 'friendly', description: '동네 치과', prefer: ['편안한'], avoid: [] },
}

const draftRow: Generation = {
  id: 'g1',
  task: 'draft',
  task_label: '초안 작성',
  tone: 'friendly',
  status: 'ok',
  input: { topic: '스케일링' },
  output: {
    title: '가을 스케일링',
    summary: '요약 글',
    body: [
      { type: 'p', text: '첫 문단' },
      { type: 'ul', items: ['준비물'] },
    ],
  },
  masked: ['전화번호'],
  error: null,
  tokens: 1200,
  cost_usd: 0.0005,
  created_by: 'owner@example.com',
  used_at: null,
  created_at: '2026-12-03T01:00:00Z',
  model: 'gpt-4o-mini',
  prompt_version: 'center-v1',
}

const history = (items: Generation[] = [draftRow]) => ({
  items,
  month: {
    count: items.length,
    tokens: 1200,
    cost_usd: 0.0005,
    by_task: [{ task: 'draft', task_label: '초안 작성', count: 1, tokens: 1200, cost_usd: 0.0005 }],
    quota_used: 3,
    quota_limit: 20,
  },
  scope: 'all',
})

const renderPage = () =>
  renderWithQuery(
    <MemoryRouter initialEntries={['/admin/contents/ai']}>
      <Routes>
        <Route path="/admin/contents/ai" element={<AiCenterPage />} />
        <Route path="/admin/contents/:id" element={<p>편집기 열림</p>} />
      </Routes>
    </MemoryRouter>
  )

beforeEach(() => {
  for (const fn of [get, post, put, toastSuccess, toastError, toastInfo]) fn.mockReset()
  useAuthStore.setState({ user: { id: 'u1', role: 'TENANT_ADMIN' } } as never)
  useFeatureStore.setState({ loaded: true, flags: { CONTENT_MANAGE: true } } as never)
  get.mockImplementation((url: string) => {
    if (url === '/v1/ai/center/options') return Promise.resolve({ data: { data: options } })
    if (url === '/v1/ai/center/history') return Promise.resolve({ data: { data: history() } })
    if (url === '/v1/contents/items')
      return Promise.resolve({
        data: { data: { items: [{ id: 'i1', title: '가을 공지' }], total: 1 } },
      })
    if (url === '/v1/contents/types')
      return Promise.resolve({
        data: { data: { enabled: true, types: [{ id: 't1', name: '소식' }], trash: [] } },
      })
    return Promise.resolve({
      data: { data: { enabled: false, can_publish: true, role: 'TENANT_ADMIN' } },
    })
  })
})

describe('AI 콘텐츠 센터 — 만들기', () => {
  it('초안: 주제 · 키워드 · 브랜드 톤 → 결과 · 가린 정보 알림 · 편집기로 가져오기(확인 네 가지)', async () => {
    post.mockImplementation((url: string) => {
      if (url === '/v1/ai/center/draft')
        return Promise.resolve({
          data: { data: { ...draftRow, usage: { used: 4, limit: 20, remaining: 16 } } },
        })
      return Promise.resolve({ data: { data: { id: 'new-item', title: '가을 스케일링' } } })
    })
    const user = userEvent.setup()
    renderPage()
    expect(await screen.findByLabelText('이번 달 사용')).toHaveTextContent('3/20회')
    expect(await screen.findByRole('option', { name: '브랜드 톤 (친근하게)' })).toBeInTheDocument()
    await user.type(screen.getByLabelText('주제'), '스케일링 안내')
    await user.type(screen.getByLabelText('키워드 (쉼표로)'), '치과, 가을')
    await user.click(screen.getByRole('button', { name: '생성' }))
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith('/v1/ai/center/draft', {
        topic: '스케일링 안내',
        keywords: ['치과', '가을'],
        length: 'medium',
      })
    )
    const result = await screen.findByRole('region', { name: '결과' })
    expect(within(result).getByText('초안')).toBeInTheDocument()
    expect(within(result).getByRole('heading', { name: '가을 스케일링' })).toBeInTheDocument()
    expect(toastInfo).toHaveBeenCalledWith('전화번호는 가려서 보냈어요.')

    await user.click(within(result).getByRole('button', { name: '편집기로 가져오기' }))
    const dialog = await screen.findByRole('dialog')
    const go = within(dialog).getByRole('button', { name: '가져오기' })
    await user.selectOptions(within(dialog).getByLabelText('콘텐츠 유형'), 't1')
    expect(go).toBeDisabled()
    for (const label of ['사실 확인', '출처 확인', '저작권 확인', '개인정보 확인'])
      await user.click(within(dialog).getByLabelText(label))
    expect(go).toBeEnabled()
    await user.click(go)
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith('/v1/ai/center/generations/g1/import', {
        type_id: 't1',
        checked: ['fact', 'source', 'copyright', 'privacy'],
      })
    )
    expect(await screen.findByText('편집기 열림')).toBeInTheDocument()
  })

  it('번역: 콘텐츠에서 고르기 · 언어 · 말투 / AI 장애면 직접 작성 안내', async () => {
    post.mockRejectedValueOnce({
      isAxiosError: true,
      response: {
        status: 502,
        data: { error: { code: 'AI_UNAVAILABLE', message: 'AI 가 지금 답하지 못해요.' } },
      },
    })
    const user = userEvent.setup()
    renderPage()
    await user.click(await screen.findByRole('tab', { name: '번역' }))
    await user.click(screen.getByLabelText('콘텐츠에서 고르기'))
    await user.selectOptions(await screen.findByLabelText('콘텐츠'), 'i1')
    await user.selectOptions(screen.getByLabelText('언어'), 'ja')
    await user.selectOptions(screen.getByLabelText('말투'), 'expert')
    await user.click(screen.getByRole('button', { name: '생성' }))
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith('/v1/ai/center/translate', {
        tone: 'expert',
        content_item_id: 'i1',
        locale: 'ja',
      })
    )
    expect(await screen.findByRole('alert')).toHaveTextContent('AI')
  })

  it('대체 텍스트 · 품질 검사 결과 모양', async () => {
    post.mockResolvedValueOnce({
      data: {
        data: {
          ...draftRow,
          id: 'g2',
          task: 'quality',
          task_label: '품질 검사',
          masked: [],
          output: {
            score: 72,
            summary: '괜찮아요',
            issues: [{ kind: 'fact', label: '사실 · 출처', message: '수치 출처' }],
          },
          usage: { used: 1, limit: null, remaining: null },
        },
      },
    })
    const user = userEvent.setup()
    renderPage()
    await user.click(await screen.findByRole('tab', { name: '품질 검사' }))
    await user.type(screen.getByLabelText('글'), '최고의 치과')
    await user.click(screen.getByRole('button', { name: '생성' }))
    const result = await screen.findByRole('region', { name: '결과' })
    expect(result).toHaveTextContent('72')
    expect(within(result).getByRole('list', { name: '고칠 점' })).toHaveTextContent('수치 출처')
    expect(
      within(result).queryByRole('button', { name: '편집기로 가져오기' })
    ).not.toBeInTheDocument()
  })
})

describe('AI 콘텐츠 센터 — 이력 · 브랜드 톤', () => {
  it('이력: 작업별 비용 · 모델 · 펼치기', async () => {
    const user = userEvent.setup()
    renderPage()
    await user.click(await screen.findByRole('tab', { name: '이력 · 비용' }))
    expect(await screen.findByRole('table', { name: '이번 달 작업별 비용' })).toHaveTextContent(
      '1,200'
    )
    const list = screen.getByRole('list', { name: '생성 이력' })
    expect(list).toHaveTextContent('gpt-4o-mini (center-v1)')
    await user.click(within(list).getByRole('button', { name: /초안 작성/ }))
    expect(await within(list).findByRole('heading', { name: '가을 스케일링' })).toBeInTheDocument()
  })

  it('브랜드 톤 저장 — 관리자만', async () => {
    put.mockResolvedValue({ data: { data: options.voice } })
    const user = userEvent.setup()
    const view = renderPage()
    await user.click(await screen.findByRole('tab', { name: '브랜드 톤' }))
    const avoid = await screen.findByLabelText('쓰지 않을 말 (쉼표로)')
    await user.type(avoid, '최고, 1등')
    await user.click(screen.getByRole('button', { name: '저장' }))
    await waitFor(() =>
      expect(put).toHaveBeenCalledWith('/v1/ai/center/brand-voice', {
        tone: 'friendly',
        description: '동네 치과',
        prefer: ['편안한'],
        avoid: ['최고', '1등'],
      })
    )
    view.unmount()

    useAuthStore.setState({ user: { id: 'u2', role: 'TENANT_EDITOR' } } as never)
    renderPage()
    await user.click(await screen.findByRole('tab', { name: '브랜드 톤' }))
    expect(await screen.findByText(/관리자만 바꿀 수 있어요/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '저장' })).not.toBeInTheDocument()
  })

  it('복사할 글자', () => {
    expect(outputText('draft', draftRow.output)).toBe(
      '가을 스케일링\n\n요약 글\n\n첫 문단\n\n- 준비물'
    )
    expect(outputText('faq', { faqs: [{ question: '주차?', answer: '돼요' }] })).toBe(
      'Q. 주차?\nA. 돼요'
    )
    expect(
      outputText('seo', { meta_title: '제목', meta_description: '설명', keywords: ['a', 'b'] })
    ).toBe('제목\n설명\na, b')
  })
})

describe('AI 콘텐츠 센터 — 콘텐츠 관리가 꺼진 사업체 (T-328, QA TESTER-ERR-001)', () => {
  it('콘텐츠 목록을 부르지 않고 [콘텐츠에서 고르기]도 숨긴다', async () => {
    useFeatureStore.setState({ loaded: true, flags: { CONTENT_MANAGE: false } } as never)
    const user = userEvent.setup()
    renderPage()
    await user.click(await screen.findByRole('tab', { name: '번역' }))
    expect(screen.getByLabelText('직접 붙여 넣기')).toBeInTheDocument()
    expect(screen.queryByLabelText('콘텐츠에서 고르기')).not.toBeInTheDocument()
    expect(get).not.toHaveBeenCalledWith('/v1/contents/items', expect.anything())
  })
})
