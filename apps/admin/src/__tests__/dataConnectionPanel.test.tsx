import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithQuery } from './renderWithQuery'
import { DataConnectionPanel } from '@/components/design/DataConnectionPanel'
import type { DataSourceView } from '@/hooks/useDataSource'
import type { DraftSection } from '@/hooks/usePageDraft'
import { useAuthStore } from '@/stores/authStore'
import { useDesignStore } from '@/stores/designStore'
import { useFeatureStore } from '@/stores/featureStore'

// 데이터 연결 탭 (T-282, PM-05) — 직접/연결 전환 · 필드 매핑 · 데이터 미리보기 · 적용

const { get, put, post, toastSuccess, toastError } = vi.hoisted(() => ({
  get: vi.fn(),
  put: vi.fn(),
  post: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}))
vi.mock('@/lib/api', () => ({ api: { get, put, post } }))
vi.mock('@cms/ui', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@cms/ui')>()
  return { ...actual, toast: { success: toastSuccess, error: toastError } }
})

const section = (section_type = 'CARD_GRID'): DraftSection =>
  ({ id: 's1', section_type, label: '카드', is_active: true }) as unknown as DraftSection

const slots = [
  { key: 'title', label: '카드 제목', kind: 'text', required: true },
  { key: 'image_url', label: '사진', kind: 'image', required: false },
  { key: 'link_url', label: '링크', kind: 'link', required: false },
] as const

const view = (over: Partial<DataSourceView> = {}): DataSourceView => ({
  section_id: 's1',
  section_type: 'CARD_GRID',
  supported: true,
  widget: { label: '카드 그리드', repeat: true, slots: [...slots] },
  data_source: null,
  block_name: null,
  sources: [
    {
      kind: 'content_type',
      id: 't1',
      name: '서비스',
      is_active: true,
      fields: [
        { key: 'title', label: '제목', kind: 'text', reason: null },
        { key: 'thumbnail', label: '대표 사진', kind: 'image', reason: null },
        {
          key: 'field:pick',
          label: '선택',
          kind: null,
          reason: '여러 값을 고르는 칸이라 한 자리에 넣을 수 없어요.',
        },
      ],
      categories: [{ id: 'c1', name: '진료' }],
      sorts: ['order', 'latest', 'title'],
      suggested_mapping: { title: 'title', image_url: 'thumbnail' },
    },
    {
      kind: 'board',
      id: 'b1',
      name: '소식',
      is_active: true,
      fields: [
        { key: 'title', label: '제목', kind: 'text', reason: null },
        { key: 'url', label: '글 주소', kind: 'link', reason: null },
      ],
      categories: [],
      sorts: ['latest', 'oldest', 'board'],
      suggested_mapping: { title: 'title', link_url: 'url' },
    },
  ],
  ...over,
})

beforeEach(() => {
  for (const fn of [get, put, post, toastSuccess, toastError]) fn.mockReset()
  useAuthStore.setState({ user: { role: 'TENANT_ADMIN' } } as never)
  get.mockImplementation((url: string) =>
    Promise.resolve({ data: { data: url.endsWith('/data-source') ? view() : [] } })
  )
  put.mockImplementation((_url: string, body: { data_source: unknown }) =>
    Promise.resolve({
      data: { data: view({ data_source: body.data_source as DataSourceView['data_source'] }) },
    })
  )
})

describe('DataConnectionPanel', () => {
  it('지원하지 않는 위젯 · [콘텐츠] 탭에서 고르는 섹션은 안내만', async () => {
    get.mockResolvedValue({ data: { data: view({ supported: false, widget: null, sources: [] }) } })
    const { unmount } = renderWithQuery(
      <DataConnectionPanel pageId="p1" section={section('HERO_BANNER')} />
    )
    expect(await screen.findByText(/데이터 연결을 쓸 수 없어요/)).toBeInTheDocument()
    unmount()
    renderWithQuery(<DataConnectionPanel pageId="p1" section={section('CONTENT_LIST')} />)
    expect(await screen.findByText(/\[콘텐츠\] 탭에서/)).toBeInTheDocument()
  })

  it(
    '연결을 고르면 추천 매핑을 채우고, 안 맞는 칸은 까닭과 함께 막는다',
    { timeout: 15000 },
    async () => {
      const user = userEvent.setup()
      renderWithQuery(<DataConnectionPanel pageId="p1" section={section()} />)
      await user.click(await screen.findByRole('radio', { name: '콘텐츠 연결' }))
      const mapping = screen.getByRole('list', { name: '필드 매핑' })
      expect(within(mapping).getByLabelText(/카드 제목/)).toHaveValue('title')
      expect(within(mapping).getByLabelText('사진')).toHaveValue('thumbnail')
      const photo = within(within(mapping).getByLabelText(/카드 제목/)).getByRole('option', {
        name: /대표 사진/,
      })
      expect(photo).toBeDisabled()
      expect(photo).toHaveTextContent('글자 자리에는 사진 칸을 넣을 수 없어요.')
      expect(
        within(mapping).getAllByRole('option', { name: /여러 값을 고르는 칸/ })[0]
      ).toBeDisabled()

      // 게시판으로 바꾸면 그 데이터의 추천으로 · 정렬도 그 데이터 것
      await user.selectOptions(screen.getByLabelText('데이터 소스'), 'board:b1')
      expect(within(mapping).getByLabelText('링크')).toHaveValue('url')
      expect(screen.getByLabelText('정렬')).toHaveValue('latest')

      // 필수 자리를 비우면 적용 · 미리보기를 막는다
      await user.selectOptions(within(mapping).getByLabelText(/카드 제목/), '')
      expect(screen.getByRole('alert')).toHaveTextContent(
        "'카드 제목' 자리에 넣을 칸을 골라 주세요."
      )
      expect(screen.getByRole('button', { name: '적용' })).toBeDisabled()
    }
  )

  it(
    '데이터 미리보기는 저장하지 않고 실제 결과를, 적용은 초안에 저장한다',
    { timeout: 15000 },
    async () => {
      const reloadCanvas = vi.fn()
      useDesignStore.setState({ reloadCanvas } as never)
      post.mockResolvedValue({
        data: {
          data: {
            available: true,
            items: [
              { title: '임플란트', image_url: '', link_url: '' },
              {
                title: '미백',
                image_url: '',
                link_url: 'post:news:0b0e1f2a-3c4d-4e5f-8a9b-0c1d2e3f4a5b',
              },
            ],
            empty_text: null,
          },
        },
      })
      const user = userEvent.setup()
      renderWithQuery(<DataConnectionPanel pageId="p1" section={section()} />)
      await user.click(await screen.findByRole('radio', { name: '콘텐츠 연결' }))
      await user.selectOptions(screen.getByLabelText('카테고리'), 'c1')
      await user.click(screen.getByRole('button', { name: '데이터 미리보기' }))
      const list = await screen.findByRole('region', { name: '데이터 미리보기' })
      expect(within(list).getByText('임플란트')).toBeInTheDocument()
      expect(within(list).getByText('게시글 주소')).toBeInTheDocument()
      const sent = {
        mode: 'content',
        source: { kind: 'content_type', id: 't1' },
        sort: 'order',
        limit: 6,
        mapping: { title: 'title', image_url: 'thumbnail' },
        category_id: 'c1',
      }
      expect(post).toHaveBeenCalledWith('/v1/sections/s1/data-source/preview', {
        data_source: sent,
      })
      expect(put).not.toHaveBeenCalled()

      await user.click(screen.getByRole('button', { name: '적용' }))
      await waitFor(() =>
        expect(put).toHaveBeenCalledWith('/v1/sections/s1/data-source', { data_source: sent })
      )
      expect(toastSuccess).toHaveBeenCalledWith(
        '연결을 초안에 저장했어요. 발행하면 홈페이지에 보여요.'
      )
      await waitFor(() => expect(reloadCanvas).toHaveBeenCalled())
    }
  )

  it('출력 방식 — 카드형이 기본, 고르면 함께 저장 (T-296, PM-05)', { timeout: 15000 }, async () => {
    const withDisplays = view({
      widget: {
        label: '카드 그리드',
        repeat: true,
        displays: ['CARD', 'LIST', 'GALLERY'],
        slots: [...slots],
      },
    })
    get.mockImplementation((url: string) =>
      Promise.resolve({ data: { data: url.endsWith('/data-source') ? withDisplays : [] } })
    )
    const user = userEvent.setup()
    renderWithQuery(<DataConnectionPanel pageId="p1" section={section()} />)
    await user.click(await screen.findByRole('radio', { name: '콘텐츠 연결' }))
    const display = screen.getByLabelText('출력 방식')
    expect(display).toHaveValue('CARD')
    expect(
      within(display)
        .getAllByRole('option')
        .map((o) => o.textContent)
    ).toEqual(['카드형', '목록형', '갤러리형'])
    await user.selectOptions(display, 'GALLERY')
    expect(screen.getByText('사진을 크게, 제목은 사진 위에')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: '적용' }))
    await waitFor(() =>
      expect(put).toHaveBeenCalledWith('/v1/sections/s1/data-source', {
        data_source: expect.objectContaining({ mode: 'content', display: 'GALLERY' }),
      })
    )
  })

  it('출력 방식이 없는 위젯은 고르는 칸이 없다', async () => {
    const user = userEvent.setup()
    renderWithQuery(<DataConnectionPanel pageId="p1" section={section()} />)
    await user.click(await screen.findByRole('radio', { name: '콘텐츠 연결' }))
    expect(screen.queryByLabelText('출력 방식')).not.toBeInTheDocument()
  })

  it('직접 입력으로 돌려도 예전 연결은 남아 있다고 알린다', async () => {
    const saved = {
      mode: 'manual' as const,
      source: { kind: 'content_type' as const, id: 't1' },
      mapping: { title: 'title' },
    }
    get.mockResolvedValue({ data: { data: view({ data_source: saved }) } })
    const user = userEvent.setup()
    renderWithQuery(<DataConnectionPanel pageId="p1" section={section()} />)
    expect(await screen.findByRole('radio', { name: '직접 입력' })).toBeChecked()
    expect(screen.getByText(/예전 연결 설정은 남아 있어서/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: '적용' }))
    await waitFor(() =>
      expect(put).toHaveBeenCalledWith('/v1/sections/s1/data-source', { data_source: saved })
    )
    expect(toastSuccess).toHaveBeenCalledWith('직접 입력으로 돌렸어요.')
  })
})

describe('코드형 템플릿 블록 (T-310)', () => {
  it('개수 상한은 블록 것 · 출력 방식은 없다', async () => {
    const code = view({
      section_type: 'CONTENT_BLOCK',
      widget: { label: '대표 메뉴', repeat: true, displays: [], max_limit: 4, slots: [...slots] },
    })
    get.mockImplementation((url: string) =>
      Promise.resolve({ data: { data: url.endsWith('/data-source') ? code : [] } })
    )
    const user = userEvent.setup()
    renderWithQuery(<DataConnectionPanel pageId="p1" section={section('CONTENT_BLOCK')} />)
    await user.click(await screen.findByRole('radio', { name: '콘텐츠 연결' }))
    const count = screen.getByLabelText(/표시 개수 \(최대 4개\)/)
    expect(count).toHaveAttribute('max', '4')
    expect(count).toHaveValue(4)
    expect(screen.queryByText('출력 방식')).toBeNull()
  })

  it(
    '연혁 강조 자리는 예 · 아니오 칸만 · 미리보기는 예/아니오로 (T-347)',
    { timeout: 15000 },
    async () => {
      const history = view({
        section_type: 'HISTORY_TIMELINE',
        widget: {
          label: '연혁',
          repeat: true,
          displays: [],
          max_limit: 60,
          slots: [
            { key: 'year', label: '연도', kind: 'text', required: true },
            { key: 'event', label: '내용', kind: 'text', required: true },
            { key: 'highlight', label: '강조', kind: 'flag', required: false },
          ],
        },
        sources: [
          {
            kind: 'content_type',
            id: 't1',
            name: '연혁',
            is_active: true,
            fields: [
              { key: 'title', label: '제목', kind: 'text', reason: null },
              { key: 'field:year', label: '연도', kind: 'text', reason: null },
              { key: 'field:highlight', label: '강조', kind: 'flag', reason: null },
            ],
            categories: [],
            sorts: ['order', 'latest', 'title'],
            suggested_mapping: { year: 'field:year', event: 'title', highlight: 'field:highlight' },
          },
        ],
      })
      get.mockImplementation((url: string) =>
        Promise.resolve({ data: { data: url.endsWith('/data-source') ? history : [] } })
      )
      post.mockResolvedValue({
        data: {
          data: {
            available: true,
            items: [
              { year: '2026', event: '새 홈페이지', highlight: 'true' },
              { year: '2020', event: '2호점', highlight: '' },
            ],
            empty_text: null,
          },
        },
      })
      const user = userEvent.setup()
      renderWithQuery(<DataConnectionPanel pageId="p1" section={section('HISTORY_TIMELINE')} />)
      await user.click(await screen.findByRole('radio', { name: '콘텐츠 연결' }))
      expect(screen.getByLabelText(/표시 개수 \(최대 60개\)/)).toHaveAttribute('max', '60')
      const mapping = screen.getByRole('list', { name: '필드 매핑' })
      expect(within(mapping).getByLabelText('강조')).toHaveValue('field:highlight')
      const flagInText = within(within(mapping).getByLabelText(/내용/)).getByRole('option', {
        name: /강조/,
      })
      expect(flagInText).toBeDisabled()
      expect(flagInText).toHaveTextContent('글자 자리에는 예 · 아니오 칸을 넣을 수 없어요.')
      const textInFlag = within(within(mapping).getByLabelText('강조')).getByRole('option', {
        name: /^← 제목/,
      })
      expect(textInFlag).toBeDisabled()

      await user.click(screen.getByRole('button', { name: '데이터 미리보기' }))
      const list = await screen.findByRole('region', { name: '데이터 미리보기' })
      expect(within(list).getByText('예')).toBeInTheDocument()
      expect(within(list).getByText('아니오')).toBeInTheDocument()
    }
  )

  it('연결할 수 없는 블록 안내에 코드형 목록 블록도 적는다', async () => {
    get.mockResolvedValue({ data: { data: view({ supported: false, widget: null, sources: [] }) } })
    renderWithQuery(<DataConnectionPanel pageId="p1" section={section('SUB_HERO')} />)
    expect(await screen.findByText(/코드형 템플릿의 메뉴 · 카드 · 사진 · 문답/)).toBeInTheDocument()
  })
})

describe('대표 인사말 — 지금 내용으로 콘텐츠 만들고 연결 (T-367)', () => {
  const greeting = (over: Partial<DataSourceView> = {}) =>
    view({
      section_type: 'CONTENT_BLOCK',
      widget: {
        label: '대표 인사말',
        repeat: false,
        starter: true,
        slots: [{ key: 'title', label: '제목', kind: 'text', required: true }],
      },
      ...over,
    })

  const serve = (data: DataSourceView) =>
    get.mockImplementation((url: string) =>
      Promise.resolve({ data: { data: url.endsWith('/data-source') ? data : [] } })
    )

  it('누르면 콘텐츠를 만들고 연결 상태로 바뀐다', async () => {
    useFeatureStore.setState({ loaded: true, flags: { CONTENT_MANAGE: true } } as never)
    serve(greeting())
    post.mockResolvedValue({
      data: {
        data: greeting({
          data_source: {
            mode: 'content',
            source: { kind: 'content_type', id: 't1' },
            mapping: { title: 'title' },
          },
        }),
      },
    })
    const user = userEvent.setup()
    renderWithQuery(<DataConnectionPanel pageId="p1" section={section('CONTENT_BLOCK')} />)
    await user.click(await screen.findByRole('button', { name: '지금 내용으로 콘텐츠 만들고 연결' }))
    await waitFor(() => expect(post).toHaveBeenCalledWith('/v1/sections/s1/data-source/from-section'))
    expect(toastSuccess).toHaveBeenCalledWith(
      '지금 내용으로 콘텐츠를 만들고 연결했어요. 이제 콘텐츠 관리에서 고치면 돼요.'
    )
    expect(await screen.findByRole('radio', { name: '콘텐츠 연결' })).toBeChecked()
    expect(screen.queryByRole('button', { name: '지금 내용으로 콘텐츠 만들고 연결' })).toBeNull()
  })

  it('콘텐츠 관리가 꺼져 있거나 이미 연결된 블록 · 목록 블록에는 없다', async () => {
    useFeatureStore.setState({ loaded: true, flags: { CONTENT_MANAGE: false } } as never)
    serve(greeting())
    const { unmount } = renderWithQuery(
      <DataConnectionPanel pageId="p1" section={section('CONTENT_BLOCK')} />
    )
    expect(await screen.findByRole('radio', { name: '직접 입력' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '지금 내용으로 콘텐츠 만들고 연결' })).toBeNull()
    unmount()

    useFeatureStore.setState({ loaded: true, flags: { CONTENT_MANAGE: true } } as never)
    serve(view())
    renderWithQuery(<DataConnectionPanel pageId="p1" section={section()} />)
    expect(await screen.findByRole('radio', { name: '직접 입력' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '지금 내용으로 콘텐츠 만들고 연결' })).toBeNull()
  })
})
