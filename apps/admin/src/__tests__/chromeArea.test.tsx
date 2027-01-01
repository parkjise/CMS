import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { EMPTY_FLOATING_LAYOUT, type FloatingLayout } from '@cms/types'
import { BoardOverlay } from '@/components/design/BoardOverlay'
import { ChromeArea } from '@/components/design/ChromeArea'
import { ChromeAreaList } from '@/components/design/ChromeAreaList'
import { FLOATING_KEY, FLOATING_SAVE_DELAY, type FloatingView } from '@/hooks/useFloatingLayout'
import type { BoardLayout } from '@/lib/boardLayout'
import { parseBoardLayout } from '@/lib/boardLayout'
import {
  ChromeHistory,
  dockSide,
  resetPart,
  setDock,
  setDockSide,
  setFooterShow,
  setHeader,
  supported,
  toggleHiddenPage,
} from '@/lib/chromeDesign'
import { designKeyOf } from '@/hooks/useDesignKeyboard'
import { useDesignStore } from '@/stores/designStore'

// 스튜디오 공통 영역 판 (T-413c, 스튜디오 기획 16.6)

const { get, put, canEdit } = vi.hoisted(() => ({
  get: vi.fn(),
  put: vi.fn(),
  canEdit: { on: true },
}))
vi.mock('@/lib/api', () => ({ api: { get, put, post: vi.fn(), delete: vi.fn() } }))
vi.mock('@/hooks/useCanEdit', () => ({ useCanEdit: () => canEdit.on }))
// 헤더 · 푸터 모양 고르기는 따로 시험한다 (lookPicker.test)
vi.mock('@/components/design/ChromeLookPicker', () => ({ ChromeLookPicker: () => null }))

const ok = (data: unknown) => Promise.resolve({ data: { data } })
const view = (layout: FloatingLayout): FloatingView => ({
  layout,
  published: null,
  has_draft: false,
  popups: [],
})
const PAGES = {
  enabled: true,
  pages: [
    { id: 'p1', page_key: 'home', title: '홈' },
    { id: 'p2', page_key: 'about', title: '회사 소개' },
  ],
  trash: [],
  limits: {},
}

let client: QueryClient
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={client}>{children}</QueryClientProvider>
)

const board = (
  supports?: BoardLayout['supports'],
  floating: BoardLayout['floating'] = []
): BoardLayout => ({
  width: 1440,
  height: 2000,
  viewport: 900,
  sections: [],
  fields: [],
  header: { top: 0, left: 0, width: 1440, height: 80 },
  footer: { top: 1700, left: 0, width: 1440, height: 300 },
  floating,
  supports,
})

function serve(layout: FloatingLayout = EMPTY_FLOATING_LAYOUT) {
  get.mockImplementation((url: string) => (url === '/v1/pages' ? ok(PAGES) : ok(view(layout))))
  put.mockImplementation((_url: string, body: { layout: FloatingLayout }) => ok(view(body.layout)))
}

const lastSaved = (): FloatingLayout => put.mock.calls.at(-1)?.[1].layout

beforeEach(() => {
  vi.clearAllMocks()
  canEdit.on = true
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  useDesignStore.getState().reset()
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

describe('값 고치기', () => {
  const base = EMPTY_FLOATING_LAYOUT

  it('처음 값으로 돌리면 칸을 지우고, 다 비면 null', () => {
    const a = setHeader(base, { height: 90, bg: '#ffffff' })
    expect(a.header).toEqual({ height: 90, bg: '#ffffff' })
    expect(setHeader(a, { height: null }).header).toEqual({ bg: '#ffffff' })
    expect(setHeader(setHeader(a, { height: null }), { bg: null }).header).toBeNull()
  })

  it('안내 띠 글을 지우면 띠 칸도 사라진다', () => {
    const a = setHeader(base, { notice: { text: '휴무', bg: '#000000' } })
    expect(a.header?.notice).toEqual({ text: '휴무', bg: '#000000' })
    expect(setHeader(a, { notice: { text: '', bg: null } }).header).toBeNull()
  })

  it('헤더 숨길 페이지 켜고 끄기', () => {
    const a = toggleHiddenPage(base, 'about')
    expect(a.header?.hiddenPages).toEqual(['about'])
    expect(toggleHiddenPage(a, 'about').header).toBeNull()
  })

  it('푸터 보일 것 — 끄면 false, 다시 켜면 칸을 지운다', () => {
    const off = setFooterShow(base, 'copyright', false)
    expect(off.footer).toEqual({ show: { copyright: false } })
    expect(setFooterShow(off, 'copyright', true).footer).toBeNull()
  })

  it('떠 있는 버튼 간격 · 휴대폰 막대', () => {
    expect(setDock(base, { gap: 12, mobileBar: false }).dock).toEqual({ gap: 12, mobileBar: false })
    expect(resetPart(setDock(base, { gap: 12 }), 'dock').dock).toBeNull()
  })

  it('쪽 바꾸기 — 판에 있는 퀵메뉴 · 버튼 묶음만, 거리는 그대로', () => {
    const moved = setDockSide(base, ['buttons'], 'left')
    expect(moved.items.buttons?.pc).toMatchObject({
      x_edge: 'left',
      x: 24,
      y_edge: 'bottom',
      y: 24,
    })
    expect(moved.items.quick_menu).toBeUndefined()
    expect(dockSide(moved, ['buttons'])).toBe('left')
    const far = {
      ...base,
      items: {
        quick_menu: {
          pc: {
            x_edge: 'right' as const,
            x: 60,
            x_unit: 'px' as const,
            y_edge: 'top' as const,
            y: 30,
            y_unit: '%' as const,
          },
          mobile: null,
          hidden_pages: ['about'],
        },
      },
    }
    const left = setDockSide(far, ['quick_menu'], 'left')
    expect(left.items.quick_menu?.pc).toEqual({
      x_edge: 'left',
      x: 60,
      x_unit: 'px',
      y_edge: 'top',
      y: 30,
      y_unit: '%',
    })
    expect(left.items.quick_menu?.hidden_pages).toEqual(['about'])
    expect(dockSide(base, ['buttons'])).toBeNull()
  })

  it('되돌리기 기록 — 되돌리고 다시 하기, 새로 바꾸면 다시 하기는 지운다', () => {
    const h = new ChromeHistory()
    const a = setHeader(base, { height: 90 })
    const b = setHeader(a, { height: 100 })
    h.push(base)
    h.push(a)
    expect(h.undo(b)).toBe(a)
    expect(h.undo(a)).toBe(base)
    expect(h.undo(base)).toBeNull()
    expect(h.redo(base)).toBe(a)
    h.push(a)
    expect(h.redo(b)).toBeNull()
  })

  it('지원 칸 — 모르면 모두 된다', () => {
    expect(supported(null, 'logoHeight')).toBe(true)
    expect(supported(['bg'], 'logoHeight')).toBe(false)
  })
})

describe('판 크기 받기', () => {
  it('지원 칸을 읽고 이상한 글은 버린다', () => {
    const raw = {
      width: 1440,
      height: 2000,
      viewport: 900,
      sections: [],
      fields: [],
      floating: [],
      supports: { header: ['bg', 'height', '<x>', 3], footer: null },
    }
    expect(parseBoardLayout(JSON.stringify(raw))?.supports).toEqual({
      header: ['bg', 'height'],
      footer: null,
    })
  })
})

describe('왼쪽 공통 영역 · 판 자물쇠', () => {
  it('왼쪽 목록을 누르면 공통 영역 판이 열리고, 섹션을 고르면 닫힌다', () => {
    render(<ChromeAreaList />)
    fireEvent.click(screen.getByRole('button', { name: '푸터' }))
    expect(useDesignStore.getState().chromePart).toBe('footer')
    expect(screen.getByRole('button', { name: '푸터' })).toHaveAttribute('aria-pressed', 'true')
    act(() => useDesignStore.getState().select({ sectionId: 's1', field: null }))
    expect(useDesignStore.getState().chromePart).toBeNull()
  })

  it('떠 있는 요소를 고르면 공통 영역 판은 닫힌다', () => {
    useDesignStore.getState().openChrome('header')
    useDesignStore.getState().setFloatingTarget('buttons')
    expect(useDesignStore.getState().chromePart).toBeNull()
  })

  it('판의 헤더 · 푸터에 자물쇠 — 누르면 그 공통 영역', () => {
    const onChrome = vi.fn()
    render(
      <BoardOverlay
        layout={board()}
        sections={[]}
        selectedId={null}
        zoom={1}
        labels
        onSelect={vi.fn()}
        onSlide={vi.fn()}
        onChrome={onChrome}
        chromePart="header"
      />
    )
    expect(screen.getByTestId('board-chrome-header').className).toContain('outline-[#0d99ff]')
    fireEvent.click(screen.getByRole('button', { name: /푸터 · 공통/ }))
    expect(onChrome).toHaveBeenCalledWith('footer')
  })
})

describe('공통 영역 칸', () => {
  const open = async (part: 'header' | 'footer' | 'dock', b: BoardLayout = board()) => {
    useDesignStore.getState().openChrome(part)
    useDesignStore.getState().setBoardLayout('pc', b)
    render(<ChromeArea />, { wrapper })
    await screen.findByTestId('chrome-area')
  }

  it('헤더 높이를 바꾸면 초안에 저장된다', async () => {
    serve()
    vi.useFakeTimers({ shouldAdvanceTime: true })
    await open('header')
    fireEvent.change(screen.getByLabelText('높이 PC'), { target: { value: '96' } })
    await act(async () => {
      vi.advanceTimersByTime(FLOATING_SAVE_DELAY + 10)
    })
    await waitFor(() => expect(put).toHaveBeenCalled())
    expect(lastSaved().header).toEqual({ height: 96 })
  })

  it('템플릿이 못 하는 칸은 흐리게, 이유와 함께', async () => {
    serve()
    await open('header', board({ header: ['bg', 'color', 'height'], footer: null }))
    const logo = screen.getByLabelText('로고 높이').closest('[aria-disabled="true"]')
    expect(logo).not.toBeNull()
    expect(logo?.textContent).toContain('이 템플릿 헤더 · 푸터에는 없는 칸이에요')
    expect(screen.getByLabelText('높이 PC').closest('[aria-disabled="true"]')).toBeNull()
  })

  it('많이 투명한 배경이면 글자 안내', async () => {
    serve({ ...EMPTY_FLOATING_LAYOUT, header: { bg: '#ffffff20' } })
    await open('header')
    expect(await screen.findByText(/글자가 잘 안 보일 수 있어요/)).toBeInTheDocument()
  })

  it('페이지마다 헤더 끄기', async () => {
    serve()
    vi.useFakeTimers({ shouldAdvanceTime: true })
    await open('header')
    fireEvent.click(await screen.findByRole('button', { name: '회사 소개 헤더' }))
    await act(async () => {
      vi.advanceTimersByTime(FLOATING_SAVE_DELAY + 10)
    })
    await waitFor(() => expect(put).toHaveBeenCalled())
    expect(lastSaved().header?.hiddenPages).toEqual(['about'])
  })

  it('푸터 저작권 끄기 · 못 하는 칸은 흐리게', async () => {
    serve()
    vi.useFakeTimers({ shouldAdvanceTime: true })
    await open('footer', board({ header: null, footer: ['bg', 'color', 'terms', 'copyright'] }))
    expect(
      screen.getByRole('button', { name: 'SNS' }).closest('[aria-disabled="true"]')
    ).not.toBeNull()
    fireEvent.click(screen.getByRole('button', { name: '저작권' }))
    await act(async () => {
      vi.advanceTimersByTime(FLOATING_SAVE_DELAY + 10)
    })
    await waitFor(() => expect(put).toHaveBeenCalled())
    expect(lastSaved().footer).toEqual({ show: { copyright: false } })
  })

  it('떠 있는 버튼 — 판에 버튼이 있으면 쪽 · 휴대폰 막대', async () => {
    serve()
    vi.useFakeTimers({ shouldAdvanceTime: true })
    await open(
      'dock',
      board(undefined, [{ key: 'buttons', box: { top: 800, left: 1380, width: 48, height: 100 } }])
    )
    fireEvent.click(screen.getByRole('button', { name: '왼쪽' }))
    fireEvent.click(screen.getByRole('button', { name: '떠 있게' }))
    await act(async () => {
      vi.advanceTimersByTime(FLOATING_SAVE_DELAY + 10)
    })
    await waitFor(() => expect(put).toHaveBeenCalled())
    expect(lastSaved().items.buttons?.pc?.x_edge).toBe('left')
    expect(lastSaved().dock).toEqual({ mobileBar: false })
  })

  it('판에 떠 있는 버튼이 없으면 쪽 대신 안내', async () => {
    serve()
    await open('dock')
    expect(screen.getByText('이 페이지에 떠 있는 버튼이 없어요.')).toBeInTheDocument()
  })

  it('⌘Z 는 공통 영역 값부터 되돌린다', async () => {
    serve()
    await open('header')
    fireEvent.click(screen.getByRole('button', { name: '아래 선' }))
    expect(client.getQueryData<FloatingView>(FLOATING_KEY)?.layout.header).toEqual({ line: true })
    const history = useDesignStore.getState().chromeHistory
    expect(history).not.toBeNull()
    act(() => {
      expect(history?.undo()).toBe(true)
    })
    expect(client.getQueryData<FloatingView>(FLOATING_KEY)?.layout.header ?? null).toBeNull()
    act(() => {
      expect(history?.redo()).toBe(true)
    })
    expect(client.getQueryData<FloatingView>(FLOATING_KEY)?.layout.header).toEqual({ line: true })
    act(() => {
      history?.undo()
    })
    // 더 되돌릴 게 없으면 false — 블록 되돌리기로 넘어간다
    expect(history?.undo()).toBe(false)
    const key = new KeyboardEvent('keydown', { key: 'z', metaKey: true })
    expect(designKeyOf(key)).toBe('undo')
  })

  it('보기만 하는 계정은 바꾸지 못한다', async () => {
    canEdit.on = false
    serve()
    await open('header')
    expect(screen.getByLabelText('높이 PC')).toBeDisabled()
  })

  it('탭으로 헤더 · 푸터 · 떠 있는 버튼 바꾸기 · 닫기', async () => {
    serve()
    await open('header')
    fireEvent.click(screen.getByRole('tab', { name: '푸터' }))
    expect(useDesignStore.getState().chromePart).toBe('footer')
    fireEvent.click(screen.getByRole('button', { name: '공통 영역 닫기' }))
    expect(useDesignStore.getState().chromePart).toBeNull()
  })
})
