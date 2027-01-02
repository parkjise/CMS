import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { PageMotionSec } from '@/components/design/PageMotionSec'
import { SceneSec } from '@/components/design/SceneSec'
import { PAGE_MOTION_DELAY } from '@/hooks/usePageMotion'
import type { DraftSection } from '@/hooks/usePageDraft'
import { registerPanelHistory } from '@/lib/panelHistory'
import {
  pickScene,
  readMotion,
  readScene,
  sceneScrollMessage,
  setScene,
  storedMotion,
  storedScene,
} from '@/lib/scrollScene'
import type { SectionStyle } from '@/lib/styleSchema'
import { useDesignStore } from '@/stores/designStore'
import { useDesignSessionStore } from '@/stores/designSessionStore'

// 스크롤 장면 · 페이지 전체 움직임 (T-415b, 스튜디오 기획 16.5)
const { get, put, canEdit } = vi.hoisted(() => ({
  get: vi.fn(),
  put: vi.fn(),
  canEdit: { on: true },
}))
vi.mock('@/lib/api', () => ({ api: { get, put, post: vi.fn(), delete: vi.fn() } }))
vi.mock('@/hooks/useCanEdit', () => ({ useCanEdit: () => canEdit.on }))

const SECTION = { id: 's1', label: '회사 소개', section_type: 'INTRO' } as unknown as DraftSection

describe('장면 값', () => {
  it('서버와 같이 안 쓰는 값은 빼고, 고를 때 고르던 값은 남긴다', () => {
    expect(storedScene(readScene({ kind: 'pin' })!)).toEqual({ kind: 'pin', len: 2 })
    expect(storedScene(readScene({ kind: 'reveal', len: 4, to: '#000' })!)).toEqual({
      kind: 'reveal',
    })
    expect(storedScene(readScene({ kind: 'bgchange' })!)).toEqual({
      kind: 'bgchange',
      to: '#0f172a',
    })
    const pin = readScene({ kind: 'pin', len: 4, mobile: true })
    expect(pickScene(pin, 'horizontal')).toEqual({
      kind: 'horizontal',
      len: 4,
      to: '#0f172a',
      mobile: true,
    })
    expect(pickScene(pin, 'none')).toBeNull()
    const style: SectionStyle = { pc: { paddingTop: 10 } as never, scene: { kind: 'pin', len: 2 } }
    expect(setScene(style, null)).toEqual({ pc: { paddingTop: 10 } })
    expect(setScene({}, readScene({ kind: 'count' }))).toEqual({ scene: { kind: 'count' } })
  })

  it('페이지 전체 움직임 — 꺼진 값은 빼고, 미리 보기 위치는 0~1', () => {
    expect(storedMotion(readMotion({ smooth: true, progress: false, pcolor: '#000' }))).toEqual({
      smooth: true,
      smoothAmt: 50,
    })
    expect(storedMotion(readMotion({ trans: 'none' }))).toEqual({})
    expect(sceneScrollMessage(1.4)).toEqual({ type: 'cms-scene-scroll', p: 1 })
  })
})

describe('⌘Z 나눠 쓰기', () => {
  it('가장 최근에 고친 칸부터, 블록을 또 고쳤으면 블록부터', () => {
    const set = vi.fn()
    const a = {
      undo: vi.fn(() => true),
      redo: vi.fn(() => false),
      lastAt: () => 10,
      blockNewer: () => false,
    }
    const b = {
      undo: vi.fn(() => true),
      redo: vi.fn(() => false),
      lastAt: () => 20,
      blockNewer: () => false,
    }
    const offA = registerPanelHistory(a, set)
    const offB = registerPanelHistory(b, set)
    const slot = set.mock.calls.at(-1)?.[0]
    expect(slot.undo()).toBe(true)
    expect(b.undo).toHaveBeenCalledTimes(1)
    expect(a.undo).not.toHaveBeenCalled()
    // 최근 칸이 더 없으면 그다음 칸
    b.undo.mockReturnValue(false)
    expect(slot.undo()).toBe(true)
    expect(a.undo).toHaveBeenCalledTimes(1)
    // 최근 칸 뒤에 블록을 고쳤으면 멈춘다 — 블록 되돌리기로
    const c = {
      undo: vi.fn(() => false),
      redo: vi.fn(() => false),
      lastAt: () => 30,
      blockNewer: () => true,
    }
    const offC = registerPanelHistory(c, set)
    expect(slot.undo()).toBe(false)
    offC()
    offB()
    expect(set).not.toHaveBeenLastCalledWith(null)
    offA()
    expect(set).toHaveBeenLastCalledWith(null)
  })
})

describe('섹션 스크롤 장면 칸', () => {
  afterEach(cleanup)
  beforeEach(() => useDesignStore.getState().reset())

  it('장면 고르기 · 머무는 길이 · 휴대폰 · 편집기 열기', () => {
    const onChange = vi.fn()
    const { rerender } = render(<SceneSec section={SECTION} style={{}} onChange={onChange} />)
    expect(screen.getByText('스크롤해도 그냥 지나가요.')).toBeInTheDocument()
    fireEvent.change(screen.getByRole('combobox', { name: '스크롤 장면' }), {
      target: { value: 'pin' },
    })
    expect(onChange).toHaveBeenLastCalledWith(
      { scene: { kind: 'pin', len: 2 } },
      'scene.kind',
      '회사 소개 · 스크롤 장면 화면에 고정하고 안의 것 차례로'
    )
    rerender(
      <SceneSec section={SECTION} style={{ scene: { kind: 'pin', len: 2 } }} onChange={onChange} />
    )
    fireEvent.change(screen.getByLabelText('머무는 길이 막대'), { target: { value: '4' } })
    expect(onChange.mock.calls.at(-1)?.[0]).toEqual({ scene: { kind: 'pin', len: 4 } })
    expect(
      screen.getByText('휴대폰은 화면이 좁아 서서히 나타나기로 바꿔 보여 줘요.')
    ).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: '휴대폰에서도 그대로' }))
    expect(onChange.mock.calls.at(-1)?.[0]).toEqual({
      scene: { kind: 'pin', len: 2, mobile: true },
    })
    fireEvent.click(screen.getByRole('button', { name: '페이지 전체 장면 보기' }))
    expect(useDesignStore.getState().sceneOpen).toBe(true)
    // 배경색 바뀌기는 색 칸, 머무는 길이는 없다
    rerender(
      <SceneSec
        section={SECTION}
        style={{ scene: { kind: 'bgchange', to: '#112233' } }}
        onChange={onChange}
      />
    )
    expect(screen.queryByLabelText('머무는 길이 막대')).toBeNull()
    expect(screen.getByText('바뀔 색')).toBeInTheDocument()
  })
})

describe('페이지 전체 움직임 칸', () => {
  let client: QueryClient
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  )
  const lastSaved = () => put.mock.calls.at(-1)?.[1].motion
  beforeEach(() => {
    vi.clearAllMocks()
    canEdit.on = true
    client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    useDesignStore.getState().reset()
    useDesignSessionStore.setState({ past: [] })
    get.mockResolvedValue({ data: { data: { motion: {}, published: {}, has_draft: false } } })
    put.mockImplementation((_u: string, body: { motion: Record<string, unknown> }) =>
      Promise.resolve({ data: { data: { motion: body.motion, published: {}, has_draft: true } } })
    )
  })
  afterEach(cleanup)

  it('켜면 잠깐 뒤 그 페이지 초안에 저장, ⌘Z 로 되돌리기', async () => {
    render(<PageMotionSec pageId="p1" />, { wrapper })
    fireEvent.click(await screen.findByRole('button', { name: '부드러운 스크롤' }))
    fireEvent.click(screen.getByRole('button', { name: '겹쳐 올라오기' }))
    await waitFor(() => expect(put).toHaveBeenCalled(), { timeout: PAGE_MOTION_DELAY + 1000 })
    expect(put.mock.calls.at(-1)?.[0]).toBe('/v1/pages/p1/motion')
    expect(lastSaved()).toEqual({ smooth: true, smoothAmt: 50, trans: 'stack' })
    expect(
      await screen.findByText(/이 페이지를 \[발행\]하면 홈페이지에 나와요/)
    ).toBeInTheDocument()
    const history = useDesignStore.getState().chromeHistory
    act(() => {
      expect(history?.undo()).toBe(true)
    })
    await waitFor(() => expect(lastSaved()).toEqual({ smooth: true, smoothAmt: 50 }), {
      timeout: PAGE_MOTION_DELAY + 1000,
    })
    fireEvent.click(screen.getByRole('button', { name: '스크롤 장면 편집기 열기' }))
    expect(useDesignStore.getState().sceneOpen).toBe(true)
  })

  it('보기만 하는 계정은 고치지 못한다', async () => {
    canEdit.on = false
    render(<PageMotionSec pageId="p1" />, { wrapper })
    expect(await screen.findByRole('button', { name: '부드러운 스크롤' })).toBeDisabled()
  })
})
