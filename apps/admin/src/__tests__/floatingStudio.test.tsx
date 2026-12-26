import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { EMPTY_FLOATING_LAYOUT, type FloatingLayout } from '@cms/types'
import { FloatingElements } from '@/components/design/FloatingElements'
import { FloatingInspector } from '@/components/design/FloatingInspector'
import { PublishCheckDialog } from '@/components/pages/PublishCheckDialog'
import { FLOATING_KEY, FLOATING_SAVE_DELAY, type FloatingView, useFloatingEditor } from '@/hooks/useFloatingLayout'
import { FLOATING_CHANGED_NOTE } from '@/hooks/usePublishFlow'
import {
  STARTER_QUICK,
  buttonDefaultOn,
  buttonTargets,
  cellOf,
  droppedBox,
  duplicatedInQuickMenu,
  moveQuickButton,
  placementAt,
  placementFromBox,
  savable,
  setOffset,
  setPlacement,
  setVisibleOn,
  toggleQuickButton,
} from '@/lib/floatingStudio'
import { useDesignStore } from '@/stores/designStore'

// 스튜디오 떠 있는 요소 끌기 · 설정 (T-380c, 스튜디오 기획 5.1 · 5.2 · 5.4)

const { get, put, post, tpl } = vi.hoisted(() => ({
  get: vi.fn(),
  put: vi.fn(),
  post: vi.fn(),
  tpl: { isCode: true, quickMenu: true },
}))
vi.mock('@/lib/api', () => ({ api: { get, put, post, delete: vi.fn() } }))
vi.mock('@/hooks/useFloatingTemplate', () => ({ useFloatingTemplate: () => tpl }))

const ok = (data: unknown) => Promise.resolve({ data: { data } })
const view = (layout: FloatingLayout = EMPTY_FLOATING_LAYOUT, extra: Partial<FloatingView> = {}): FloatingView => ({
  layout,
  published: null,
  has_draft: false,
  popups: [],
  ...extra,
})

let client: QueryClient
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={client}>{children}</QueryClientProvider>
)

beforeEach(() => {
  vi.clearAllMocks()
  tpl.isCode = true
  tpl.quickMenu = true
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  useDesignStore.getState().reset()
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

const CODE = { isCode: true, quickMenu: true }

describe('자리 계산', () => {
  it('9칸 — 가장자리에서 24px, 가운데는 0', () => {
    expect(placementAt('right', 'bottom')).toEqual({ x_edge: 'right', x: 24, x_unit: 'px', y_edge: 'bottom', y: 24, y_unit: 'px' })
    expect(placementAt('center', 'middle')).toMatchObject({ x: 0, y: 0 })
    // 같은 가장자리면 거리를 그대로
    expect(placementAt('right', 'top', { ...placementAt('right', 'bottom'), x: 60 }).x).toBe(60)
  })

  it('놓은 상자 → 가까운 가장자리, 8px 안이면 붙는다', () => {
    const vp = { width: 1200, height: 800 }
    expect(placementFromBox({ left: 1200 - 48 - 30, top: 800 - 48 - 5, width: 48, height: 48 }, vp)).toEqual({
      x_edge: 'right',
      x: 30,
      x_unit: 'px',
      y_edge: 'bottom',
      y: 0,
      y_unit: 'px',
    })
    expect(placementFromBox({ left: 40, top: 100, width: 60, height: 60 }, vp)).toMatchObject({ x_edge: 'left', x: 40, y_edge: 'top', y: 100 })
    // 세로 가운데는 위에서 % — 화면 높이가 달라도 비슷한 자리
    expect(placementFromBox({ left: 1100, top: 320, width: 80, height: 200 }, vp)).toMatchObject({
      x_edge: 'right',
      y_edge: 'top',
      y: 40,
      y_unit: '%',
    })
    expect(placementFromBox({ left: 570, top: 700, width: 60, height: 60 }, vp)).toMatchObject({ x_edge: 'center', x: 0 })
  })

  it('거리 칸은 0~2000, 가운데 줄은 0', () => {
    const p = placementAt('left', 'top')
    expect(setOffset(p, 'x', 5000).x).toBe(2000)
    expect(setOffset(p, 'y', -3).y).toBe(0)
    expect(setOffset(placementAt('center', 'top'), 'x', 50).x).toBe(0)
  })

  it('지금 칸 — % 자리도 위 · 가운데 · 아래로', () => {
    expect(cellOf(null)).toBeNull()
    expect(cellOf({ x_edge: 'right', x: 24, x_unit: 'px', y_edge: 'top', y: 50, y_unit: '%' })).toEqual({ x: 'right', y: 'middle' })
  })

  it('놓은 상자 모양 확인', () => {
    expect(droppedBox('{"left":1,"top":2,"width":3,"height":4,"vw":100,"vh":100}')).toMatchObject({ vw: 100 })
    expect(droppedBox('{"left":"x"}')).toBeNull()
    expect(droppedBox('nope')).toBeNull()
    expect(droppedBox(null)).toBeNull()
  })
})

describe('켜기 · 묶음 · 겹침', () => {
  it('기본 켜짐 — 맨 위로는 코드형에서 꺼짐, 카카오는 켜짐, 전화 · 상담은 꺼짐', () => {
    expect(buttonDefaultOn('top', CODE)).toBe(false)
    expect(buttonDefaultOn('top', { isCode: false, quickMenu: false })).toBe(true)
    expect(buttonDefaultOn('kakao', CODE)).toBe(true)
    expect(buttonDefaultOn('call', CODE)).toBe(false)
  })

  it('묶음이면 하나, 풀면 켠 버튼마다', () => {
    expect(buttonTargets(EMPTY_FLOATING_LAYOUT, CODE)).toEqual(['buttons'])
    const apart = { ...EMPTY_FLOATING_LAYOUT, grouped: false, items: { call: { pc: null, mobile: null, hidden_pages: [], enabled: true } } }
    expect(buttonTargets(apart, CODE)).toEqual(['kakao', 'call'])
  })

  it('이 페이지에서만 숨기기', () => {
    const hidden = setVisibleOn(EMPTY_FLOATING_LAYOUT, 'buttons', 'about', false)
    expect(hidden.items.buttons?.hidden_pages).toEqual(['about'])
    expect(setVisibleOn(hidden, 'buttons', 'about', true).items.buttons?.hidden_pages).toEqual([])
  })

  it('퀵메뉴에 이미 있는 버튼 — 퀵메뉴 없는 템플릿은 없음', () => {
    const on = {
      ...EMPTY_FLOATING_LAYOUT,
      items: { top: { pc: null, mobile: null, hidden_pages: [], enabled: true }, consult: { pc: null, mobile: null, hidden_pages: [], enabled: true } },
    }
    expect(duplicatedInQuickMenu(on, CODE)).toEqual(['top', 'consult'])
    expect(duplicatedInQuickMenu({ ...on, quick_menu: { direction: 'vertical', buttons: [{ key: 'top' }] } }, CODE)).toEqual(['top'])
    expect(duplicatedInQuickMenu(on, { isCode: true, quickMenu: false })).toEqual([])
  })
})

describe('퀵메뉴 버튼', () => {
  it('켜면 맨 위로 앞에, 끄면 빠진다, 순서 바꾸기', () => {
    const added = toggleQuickButton(STARTER_QUICK, 'call', true)
    expect(added.buttons.map((b) => b.key)).toEqual(['consult', 'location', 'call', 'top'])
    expect(toggleQuickButton(added, 'location', false).buttons.map((b) => b.key)).toEqual(['consult', 'call', 'top'])
    expect(moveQuickButton(added, 0, 1).buttons.map((b) => b.key)).toEqual(['location', 'consult', 'call', 'top'])
    expect(moveQuickButton(added, 0, -1)).toBe(added)
  })

  it('열 곳 · 이름이 빠진 버튼이 있으면 저장하지 않는다', () => {
    expect(savable(EMPTY_FLOATING_LAYOUT)).toBe(true)
    expect(savable({ ...EMPTY_FLOATING_LAYOUT, quick_menu: { direction: 'vertical', buttons: [{ key: 'reserve' }] } })).toBe(false)
    expect(
      savable({ ...EMPTY_FLOATING_LAYOUT, quick_menu: { direction: 'vertical', buttons: [{ key: 'link', href: 'https://a.kr', label: '블로그' }] } })
    ).toBe(true)
  })
})

describe('useFloatingEditor', () => {
  it('화면은 바로, 서버는 잠깐 뒤 한 번 — 저장되면 onSaved', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    get.mockReturnValue(ok(view()))
    put.mockImplementation((_url, body) => ok(view(body.layout, { has_draft: true })))
    const onSaved = vi.fn()
    const { result } = renderHook(() => useFloatingEditor({ onSaved }), { wrapper })
    await waitFor(() => expect(result.current.layout).not.toBeNull())
    const p1 = setPlacement(EMPTY_FLOATING_LAYOUT, 'buttons', 'pc', placementAt('left', 'bottom'))
    const p2 = setPlacement(p1, 'buttons', 'pc', setOffset(placementAt('left', 'bottom'), 'x', 80))
    act(() => result.current.change(p1))
    act(() => result.current.change(p2))
    expect(client.getQueryData<FloatingView>(FLOATING_KEY)?.layout.items.buttons?.pc?.x).toBe(80)
    expect(put).not.toHaveBeenCalled()
    await act(async () => {
      vi.advanceTimersByTime(FLOATING_SAVE_DELAY + 10)
    })
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1))
    expect(put).toHaveBeenCalledTimes(1)
    expect(put.mock.calls[0][1].layout.items.buttons.pc.x).toBe(80)
  })

  it('저장 실패 — onError', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    get.mockReturnValue(ok(view()))
    put.mockRejectedValue(new Error('400'))
    const onError = vi.fn()
    const { result } = renderHook(() => useFloatingEditor({ onError }), { wrapper })
    await waitFor(() => expect(result.current.layout).not.toBeNull())
    act(() => result.current.change(setPlacement(EMPTY_FLOATING_LAYOUT, 'buttons', 'pc', placementAt('left', 'top'))))
    await act(async () => {
      vi.advanceTimersByTime(FLOATING_SAVE_DELAY + 10)
    })
    await waitFor(() => expect(onError).toHaveBeenCalled())
  })
})

describe('스튜디오 화면', () => {
  it('[요소] 목록 — 누르면 고른다, 퀵메뉴 없는 디자인 · 편집 모드 버튼 안내', async () => {
    get.mockReturnValue(ok(view()))
    tpl.quickMenu = false
    render(<FloatingElements />, { wrapper })
    expect(screen.getByText('이 디자인에는 없어요')).toBeInTheDocument()
    expect(screen.getByText('옮길 수 없어요')).toBeInTheDocument()
    fireEvent.click(await screen.findByRole('button', { name: '떠 있는 버튼' }))
    expect(useDesignStore.getState().floatingTarget).toBe('buttons')
  })

  it('9칸을 누르면 그 기기 자리를 초안에 저장', async () => {
    get.mockReturnValue(ok(view()))
    put.mockImplementation((_url, body) => ok(view(body.layout, { has_draft: true })))
    render(<FloatingInspector floatingKey="buttons" pageKey="home" pageTitle="홈" />, { wrapper })
    fireEvent.click(await screen.findByRole('radio', { name: '모바일' }))
    fireEvent.click(screen.getByRole('radio', { name: '왼쪽 아래' }))
    await waitFor(() => expect(put).toHaveBeenCalled(), { timeout: 2000 })
    const saved = put.mock.calls[0][1].layout
    expect(saved.items.buttons.mobile).toMatchObject({ x_edge: 'left', y_edge: 'bottom', x: 24 })
    expect(saved.items.buttons.pc).toBeNull()
    expect(screen.getByRole('radio', { name: '왼쪽 아래' })).toHaveAttribute('aria-checked', 'true')
  })

  it('퀵메뉴와 같은 버튼을 켜면 "퀵메뉴에 이미 있어요"', async () => {
    get.mockReturnValue(ok(view({ ...EMPTY_FLOATING_LAYOUT, items: { top: { pc: null, mobile: null, hidden_pages: [], enabled: true } } })))
    render(<FloatingInspector floatingKey="buttons" pageKey="home" pageTitle="홈" />, { wrapper })
    expect(await screen.findByRole('status')).toHaveTextContent('맨 위로 — 퀵메뉴에 이미 있어요')
  })

  it('퀵메뉴 — 직접 고르기 · 방향', async () => {
    get.mockReturnValue(ok(view()))
    put.mockImplementation((_url, body) => ok(view(body.layout, { has_draft: true })))
    render(<FloatingInspector floatingKey="quick_menu" pageKey="home" pageTitle="홈" />, { wrapper })
    fireEvent.click(await screen.findByRole('button', { name: '버튼 직접 고르기' }))
    fireEvent.click(await screen.findByRole('radio', { name: '가로 (PC)' }))
    await waitFor(() => expect(put).toHaveBeenCalled(), { timeout: 2000 })
    expect(put.mock.calls.at(-1)?.[1].layout.quick_menu).toEqual({ ...STARTER_QUICK, direction: 'horizontal' })
  })

  it('발행 창 — 떠 있는 요소 위치 변경됨', () => {
    const onPublish = vi.fn()
    render(
      <PublishCheckDialog
        title="홈 발행 전 검사"
        check={{ errors: [], warnings: [] } as never}
        onPublish={onPublish}
        onClose={() => {}}
        notes={[FLOATING_CHANGED_NOTE]}
      />
    )
    expect(screen.getByText('이대로 발행할까요?')).toBeInTheDocument()
    expect(screen.getByRole('list', { name: '함께 공개' })).toHaveTextContent('떠 있는 요소 위치 변경됨')
    fireEvent.click(screen.getByRole('button', { name: '발행' }))
    expect(onPublish).toHaveBeenCalled()
  })
})
