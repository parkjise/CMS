import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { redoPanel, resetPanels, undoPanel } from '@/lib/panelHistory'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { SavedStylesPanel } from '@/components/design/SavedStylesPanel'
import { SAVED_STYLES_DELAY, type SavedStylesView } from '@/hooks/useSavedStyles'
import { SAVED_STYLES_CHANGED_NOTE, usePublishFlow } from '@/hooks/usePublishFlow'
import type { Page } from '@/hooks/usePages'
import {
  type BoardLooks,
  EditHistory,
  type LookSample,
  type SavedStyles,
  detachPreset,
  extractSavedStyles,
  fontOf,
  linkPreset,
  parseBoardLooks,
  presetOf,
  resolveColor,
  savable,
  setSavedText,
} from '@/lib/savedStyles'
import { useDesignStore } from '@/stores/designStore'
import { useDesignSessionStore } from '@/stores/designSessionStore'

// 저장한 스타일 (T-414b, 스튜디오 기획 16.7-13)

const { get, put, post, canEdit } = vi.hoisted(() => ({
  get: vi.fn(),
  put: vi.fn(),
  post: vi.fn(),
  canEdit: { on: true },
}))
vi.mock('@/lib/api', () => ({ api: { get, put, post, delete: vi.fn() } }))
vi.mock('@/hooks/useCanEdit', () => ({ useCanEdit: () => canEdit.on }))
vi.mock('@/hooks/usePermissions', () => ({ usePermissions: () => ({ isAdmin: true }) }))

const STYLES: SavedStyles = {
  colors: [
    { id: 'c1', name: '주 색', value: '#e11d48' },
    { id: 'c2', name: '제목 색', value: '#0f172a' },
    { id: 'c3', name: '본문 색', value: '#333333' },
    { id: 'c4', name: '바탕 색', value: '#ffffff' },
  ],
  texts: [
    {
      id: 'title',
      name: '큰 제목',
      font: 'serif',
      size: 56,
      mobileSize: 32,
      weight: 800,
      lineHeight: 64,
      letterSpacing: -1,
      color: '@c2',
    },
    {
      id: 'heading',
      name: '중간 제목',
      font: 'sans',
      size: 36,
      mobileSize: 24,
      weight: 700,
      lineHeight: 46,
      letterSpacing: 0,
      color: '@c2',
    },
    {
      id: 'body',
      name: '본문',
      font: 'sans',
      size: 16,
      mobileSize: 15,
      weight: 400,
      lineHeight: 26,
      letterSpacing: 0,
      color: '#333333',
    },
    {
      id: 'small',
      name: '작은 글',
      font: 'sans',
      size: 13,
      mobileSize: 12,
      weight: 400,
      lineHeight: 20,
      letterSpacing: 0,
      color: '#666666',
    },
  ],
}

const sample = (p: Partial<LookSample>): LookSample => ({
  kind: 'text',
  tag: 'p',
  size: 16,
  weight: 400,
  lh: 0,
  ls: 0,
  color: '#333333',
  bg: null,
  font: 'Pretendard, sans-serif',
  len: 10,
  ...p,
})

describe('처음 뽑기', () => {
  const looks: BoardLooks = {
    width: 1440,
    palette: ['#0064ff', '#111111'],
    page: '#fafafa',
    texts: [
      sample({
        tag: 'h1',
        size: 60,
        weight: 800,
        lh: 72,
        ls: -1.5,
        color: '#0f172a',
        font: '"Noto Serif KR", serif',
        len: 12,
      }),
      sample({ tag: 'h2', size: 36, weight: 700, lh: 46, color: '#0f172a', len: 14 }),
      sample({ tag: 'h2', size: 36, weight: 700, lh: 46, color: '#0f172a', len: 20 }),
      sample({ tag: 'h3', size: 24, weight: 600, len: 8 }),
      sample({ size: 16, lh: 26, len: 120 }),
      sample({ size: 16, lh: 26, len: 80 }),
      sample({ size: 17, lh: 28, len: 30 }),
      sample({ size: 13, lh: 20, color: '#666666', len: 20 }),
      sample({ kind: 'button', size: 15, bg: '#0064ff', len: 4 }),
    ],
  }

  it('큰 제목 = 가장 큰 글 · 본문 = 긴 글에 많이 쓴 크기 · 중간 제목 · 작은 글', () => {
    const s = extractSavedStyles(looks)
    const by = Object.fromEntries(s.texts.map((t) => [t.id, t]))
    expect(by.title).toMatchObject({
      size: 60,
      weight: 800,
      lineHeight: 72,
      letterSpacing: -1.5,
      font: 'serif',
    })
    expect(by.heading).toMatchObject({ size: 36, weight: 700, lineHeight: 46, font: 'sans' })
    expect(by.body).toMatchObject({ size: 16, lineHeight: 26 })
    expect(by.small).toMatchObject({ size: 13, lineHeight: 20 })
    // 휴대폰 크기는 PC 크기를 줄여서, 더 크지 않게
    expect(by.title.mobileSize).toBeLessThan(60)
    expect(s.texts.every((t) => t.mobileSize <= t.size)).toBe(true)
    // 색 — 주 색 = 템플릿 첫 색, 제목 · 본문 색 = 잰 색, 바탕 = 페이지 바탕
    expect(s.colors.map((c) => c.value)).toEqual(['#0064ff', '#0f172a', '#333333', '#fafafa'])
    // 잰 색이 저장한 색과 같으면 연결
    expect(by.title.color).toBe('@c2')
    expect(by.body.color).toBe('@c3')
    expect(by.small.color).toBe('#666666')
    expect(savable(s)).toBe(true)
  })

  it('휴대폰 판에서 재면 그 크기가 휴대폰 크기', () => {
    const s = extractSavedStyles({
      ...looks,
      width: 390,
      texts: [sample({ size: 30, len: 10 }), sample({ size: 15, len: 100 })],
    })
    const title = s.texts.find((t) => t.id === 'title')
    expect(title?.mobileSize).toBe(30)
    expect(title?.size).toBeGreaterThan(30)
  })

  it('제목 · 본문 색이 바탕과 같으면(사진 위 흰 글) 템플릿 색 · 기본 색으로', () => {
    const s = extractSavedStyles({
      width: 1440,
      palette: ['#0064ff', '#1e293b'],
      page: '#ffffff',
      texts: [
        sample({ size: 60, color: '#ffffff' }),
        sample({ size: 16, color: '#ffffff', len: 100 }),
      ],
    })
    expect(s.colors.map((c) => c.value)).toEqual(['#0064ff', '#1e293b', '#1e293b', '#ffffff'])
  })

  it('잰 모양이 없으면 무난한 기본값', () => {
    const s = extractSavedStyles(null)
    expect(s.colors).toHaveLength(4)
    expect(s.texts.map((t) => t.size)).toEqual([48, 32, 16, 13])
    expect(savable(s)).toBe(true)
  })

  it('글꼴 이름 → 고를 수 있는 글꼴', () => {
    expect(fontOf('"Noto Serif KR", serif')).toBe('serif')
    expect(fontOf('Playfair Display, Georgia, serif')).toBe('serif-en')
    expect(fontOf('Menlo, monospace')).toBe('mono')
    expect(fontOf('Archivo, Pretendard, sans-serif')).toBe('sans')
  })

  it('판 메시지 — 틀린 값은 버린다', () => {
    expect(parseBoardLooks('{bad')).toBeNull()
    expect(parseBoardLooks(JSON.stringify({ texts: [] }))).toBeNull()
    const l = parseBoardLooks(
      JSON.stringify({
        width: 1440,
        palette: ['#ABCDEF', 'red'],
        page: 'x',
        texts: [{ size: 'big' }, { size: 20, color: 'url(x)' }],
      })
    )
    expect(l).toEqual({
      width: 1440,
      palette: ['#abcdef'],
      page: null,
      texts: [expect.objectContaining({ size: 20, color: null })],
    })
  })
})

describe('연결 · 풀기', () => {
  it('연결하면 그 글에 따로 준 글자 값은 지운다 — 정렬 · 여백은 그대로', () => {
    const style = {
      text: {
        title: {
          pc: { size: 40, font: 'serif' as const, color: '#ff0000', align: 'center' as const },
          mobile: { size: 20, margin: { t: 4 } },
        },
      },
    }
    const next = linkPreset(style, 'title', 'heading')
    expect(next).toEqual({
      text: { title: { pc: { align: 'center', preset: 'heading' }, mobile: { margin: { t: 4 } } } },
    })
    expect(presetOf(next, 'title')).toBe('heading')
  })

  it('풀면 지금 모양을 옮겨 적는다 — 따로 준 값은 그대로', () => {
    const linked = { text: { title: { pc: { preset: 'heading' as const, letterSpacing: 2 } } } }
    expect(detachPreset(linked, 'title', STYLES)).toEqual({
      text: {
        title: {
          pc: {
            letterSpacing: 2,
            font: 'sans',
            size: 36,
            weight: 700,
            lineHeight: 46,
            color: '@c2',
          },
          mobile: { size: 24 },
        },
      },
    })
    // 연결 안 한 글은 그대로
    const plain = { text: { title: { pc: { size: 20 } } } }
    expect(detachPreset(plain, 'title', STYLES)).toBe(plain)
  })

  it('저장한 색 → 보일 색', () => {
    expect(resolveColor('@c1', STYLES)).toBe('#e11d48')
    expect(resolveColor('#123456', STYLES)).toBe('#123456')
    expect(resolveColor('@c1', null)).toBeUndefined()
  })

  it('PC 크기를 줄이면 휴대폰 크기도 넘지 않게', () => {
    const s = setSavedText(STYLES, 'title', { size: 20 })
    expect(s.texts[0]).toMatchObject({ size: 20, mobileSize: 20 })
  })

  it('되돌리기 기록 — 같은 칸을 잇달아 고치면 한 번', () => {
    const h = new EditHistory<number>()
    h.push(1, 'a', 0)
    h.push(2, 'a', 500)
    h.push(3, 'b', 700)
    expect(h.undo(4)).toBe(3)
    expect(h.undo(3)).toBe(1)
    expect(h.undo(1)).toBeNull()
    expect(h.redo(1)).toBe(3)
  })
})

describe('저장한 스타일 칸', () => {
  let client: QueryClient
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  )
  const view = (
    styles: SavedStyles | null,
    usage: Record<string, number> = {}
  ): SavedStylesView => ({
    styles,
    published: null,
    has_draft: false,
    usage,
  })
  const lastSaved = (): SavedStyles => put.mock.calls.at(-1)?.[1].styles

  beforeEach(() => {
    vi.clearAllMocks()
    resetPanels()
    canEdit.on = true
    client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    useDesignStore.getState().reset()
    // 서버처럼 저장 뒤에도 쓰는 곳 수를 돌려준다
    put.mockImplementation((_u: string, body: { styles: SavedStyles }) =>
      Promise.resolve({
        data: { data: { ...view(body.styles, { c1: 4, heading: 2 }), has_draft: true } },
      })
    )
  })
  afterEach(() => {
    cleanup()
    vi.useRealTimers()
  })

  it('없으면 지금 디자인에서 만들기 — 판이 잰 모양으로, 잠깐 뒤 초안에 저장', async () => {
    get.mockResolvedValue({ data: { data: view(null) } })
    useDesignStore.getState().setBoardLooks('pc', {
      width: 1440,
      palette: ['#0064ff'],
      page: '#ffffff',
      texts: [sample({ size: 52, color: '#111111', len: 9 }), sample({ size: 16, len: 90 })],
    })
    render(<SavedStylesPanel />, { wrapper })
    fireEvent.click(await screen.findByRole('button', { name: '지금 디자인에서 만들기' }))
    expect(await screen.findByRole('button', { name: '큰 제목 고치기' })).toHaveTextContent('52px')
    await waitFor(() => expect(put).toHaveBeenCalledTimes(1), {
      timeout: SAVED_STYLES_DELAY + 1000,
    })
    expect(put.mock.calls[0][0]).toBe('/v1/site-settings/saved-styles')
    expect(lastSaved().colors[0].value).toBe('#0064ff')
  })

  it('색 · 글자 스타일 고치기, 쓰는 곳 수, ⌘Z 로 되돌리기', async () => {
    get.mockResolvedValue({ data: { data: view(STYLES, { c1: 4, heading: 2 }) } })
    render(<SavedStylesPanel />, { wrapper })
    await waitFor(() => expect(document.querySelector('[data-saved-color="c1"]')).not.toBeNull())
    const colorRow = document.querySelector('[data-saved-color="c1"]') as HTMLElement
    expect(colorRow).toHaveTextContent('4곳')
    fireEvent.change(within(colorRow).getByLabelText('주 색 색 값'), {
      target: { value: '00AA00' },
    })
    await waitFor(() => expect(put).toHaveBeenCalled(), { timeout: SAVED_STYLES_DELAY + 1000 })
    expect(lastSaved().colors[0].value).toBe('#00aa00')

    // 글자 스타일 — 열어서 크기
    fireEvent.click(screen.getByRole('button', { name: '중간 제목 고치기' }))
    expect(screen.getByRole('button', { name: '중간 제목 고치기' })).toHaveTextContent('36px · 2곳')
    const size = screen.getByLabelText('중간 제목 크기 (PC)')
    fireEvent.change(size, { target: { value: '40' } })
    await waitFor(() => expect(lastSaved().texts[1].size).toBe(40), {
      timeout: SAVED_STYLES_DELAY + 1000,
    })

    // ⌘Z — 이 칸 기록부터 (크기 → 색)
    const history = { undo: undoPanel, redo: redoPanel }
    act(() => {
      expect(history?.undo()).toBe(true)
    })
    await waitFor(() => expect(lastSaved().texts[1].size).toBe(36), {
      timeout: SAVED_STYLES_DELAY + 1000,
    })
    act(() => {
      expect(history?.undo()).toBe(true)
    })
    await waitFor(() => expect(lastSaved().colors[0].value).toBe('#e11d48'), {
      timeout: SAVED_STYLES_DELAY + 1000,
    })
    // 더 없으면 false — 블록 되돌리기로 넘어간다
    expect(history?.undo()).toBe(false)
  })

  it('이 칸을 고친 뒤 블록을 또 고쳤으면 ⌘Z 는 블록부터', async () => {
    get.mockResolvedValue({ data: { data: view(STYLES) } })
    render(<SavedStylesPanel />, { wrapper })
    await waitFor(() => expect(document.querySelector('[data-saved-color="c1"]')).not.toBeNull())
    const colorRow = document.querySelector('[data-saved-color="c1"]') as HTMLElement
    fireEvent.change(within(colorRow).getByLabelText('주 색 색 값'), {
      target: { value: '00AA00' },
    })
    // 그 뒤 블록 변경 한 번
    act(() => {
      useDesignSessionStore.setState({ past: [{ op: {} } as never] })
    })
    const history = { undo: undoPanel, redo: redoPanel }
    expect(history?.undo()).toBe(false)
    // 블록을 되돌리고 나면 이 칸 차례
    act(() => {
      useDesignSessionStore.setState({ past: [] })
    })
    act(() => {
      expect(history?.undo()).toBe(true)
    })
  })

  it('보기만 하는 계정은 고치지 못한다', async () => {
    canEdit.on = false
    get.mockResolvedValue({ data: { data: view(null) } })
    render(<SavedStylesPanel />, { wrapper })
    expect(await screen.findByRole('button', { name: '지금 디자인에서 만들기' })).toBeDisabled()
  })
})

describe('발행 (T-414b)', () => {
  let client: QueryClient
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  )
  const Publisher = () => {
    const flow = usePublishFlow({ id: 'p1', page_key: 'home', title: '홈' } as Page, undefined, {
      withFloating: true,
    })
    return (
      <>
        <button type="button" onClick={() => void flow.run()}>
          발행하기
        </button>
        {flow.dialog}
      </>
    )
  }

  beforeEach(() => {
    vi.clearAllMocks()
    resetPanels()
    client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  })
  afterEach(() => cleanup())

  it('저장한 스타일 초안만 있어도 — 함께 공개된다고 알리고 떠 있는 요소 발행에 태운다', async () => {
    const layout = { grouped: true, items: {} }
    get.mockImplementation((url: string) =>
      Promise.resolve({
        data: {
          data:
            url === '/v1/site-settings/saved-styles'
              ? { styles: STYLES, published: null, has_draft: true, usage: {} }
              : { layout, published: layout, has_draft: true, popups: [] },
        },
      })
    )
    post.mockImplementation((url: string) =>
      Promise.resolve({
        data: {
          data: url.endsWith('/publish-check')
            ? { errors: [], warnings: [] }
            : url === '/v1/pages/publish'
              ? { published: [] }
              : { changed: true },
        },
      })
    )
    render(<Publisher />, { wrapper })
    await waitFor(() => expect(get).toHaveBeenCalledWith('/v1/site-settings/saved-styles'))
    await waitFor(() => expect(client.getQueryData(['saved-styles'])).toBeTruthy())
    fireEvent.click(screen.getByRole('button', { name: '발행하기' }))
    const list = await screen.findByRole('list', { name: '함께 공개' })
    expect(list).toHaveTextContent(SAVED_STYLES_CHANGED_NOTE)
    // 떠 있는 요소 위치는 그대로 — 그 안내는 없다
    expect(list).not.toHaveTextContent('떠 있는 요소 위치 변경됨')
    fireEvent.click(screen.getByRole('button', { name: '발행' }))
    await waitFor(() => expect(post).toHaveBeenCalledWith('/v1/site-settings/floating/publish'))
  })
})
