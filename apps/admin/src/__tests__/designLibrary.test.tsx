import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithQuery } from './renderWithQuery'
import {
  DesignLibraryModal,
  DesignLibraryPanel,
  LibraryPreviewBar,
} from '@/components/design/DesignLibrary'
import type { Page } from '@/hooks/usePages'
import type { DraftSection } from '@/hooks/usePageDraft'
import {
  groupOf,
  loadFavorites,
  matchesQuery,
  saveFavorites,
  toggleFavorite,
} from '@/lib/designLibrary'
import { useAuthStore } from '@/stores/authStore'
import { useDesignStore } from '@/stores/designStore'

// T-378e 디자인 라이브러리 틀 — 종류 셀렉트 · 검색 · 즐겨찾기 · 바로 넣기 + 되돌리기 · 크게 보기 · 미리 보기 띠

const { get, insert, undo, toastAction, toastSuccess } = vi.hoisted(() => ({
  get: vi.fn(),
  insert: vi.fn(),
  undo: vi.fn(),
  toastAction: vi.fn(),
  toastSuccess: vi.fn(),
}))
vi.mock('@/lib/api', () => ({ api: { get } }))
vi.mock('@/hooks/useLibraryInsert', () => ({
  useLibraryInsert: () => ({ insert, undo, busy: false }),
}))
vi.mock('@cms/ui', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@cms/ui')>()
  return {
    ...actual,
    toast: { ...actual.toast, action: toastAction, success: toastSuccess, error: vi.fn() },
  }
})

const page = { id: 'p1', page_key: 'about', title: '회사소개' } as Page
const section = (id: string, label: string, layout: string | null, order: number): DraftSection =>
  ({
    id,
    label,
    section_type: layout ? 'CONTENT_BLOCK' : 'SUB_HERO',
    display_order: order,
    parent_section_id: null,
    settings: layout ? [{ field_key: 'layout', field_value: layout }] : [],
  }) as unknown as DraftSection
const sections = [
  section('s1', '상단 비주얼', null, 0),
  section('s2', '브랜드 소개', 'corp-greeting', 1),
]

const ADDABLE = [
  { section_type: 'CONTENT_BLOCK', variant: 'corp-stats', label: '숫자 카드' },
  { section_type: 'CONTENT_BLOCK', variant: 'corp-greeting', label: '대표 인사말' },
  { section_type: 'CONTENT_BLOCK', variant: 'common-map', label: '지도' },
  { section_type: 'CONTENT_BLOCK', variant: 'corp-location', label: '거점 안내 · 지도' },
  { section_type: 'CONTENT_BLOCK', variant: 'common-button', label: '버튼' },
]

beforeEach(() => {
  for (const fn of [get, insert, undo, toastAction, toastSuccess]) fn.mockReset()
  window.localStorage.clear()
  useAuthStore.setState({ user: { role: 'TENANT_ADMIN' }, tenantSlug: 'qa' } as never)
  useDesignStore.getState().reset()
  useDesignStore.setState({ selection: { sectionId: null, field: null } as never })
  get.mockResolvedValue({ data: { data: { can_add: true, reason: null, addable_types: ADDABLE } } })
  insert.mockResolvedValue({ id: 'new1', label: '지도' })
  undo.mockResolvedValue(true)
})

describe('groupOf — 홈페이지 순서 종류', () => {
  it.each([
    ['SUB_HERO', null, '상단 비주얼', 'sub-hero'],
    ['HERO_BANNER', null, '메인 배너', 'hero'],
    ['CONTENT_BLOCK', 'corp-greeting', '대표 인사말', 'greeting'],
    ['HISTORY_TIMELINE', null, '연혁', 'history'],
    ['CONTENT_BLOCK', 'menu-carte', '메뉴판', 'menu-board'],
    ['CONTENT_BLOCK', 'menu-signature', '대표 메뉴', 'menu-cards'],
    ['CONTENT_BLOCK', 'photo-collection', '사진 모음', 'photos'],
    ['CONTENT_BLOCK', 'common-gallery', '갤러리', 'photos'],
    ['BOARD_LATEST', null, '게시판 연결', 'news'],
    ['MAP', null, '오시는 길', 'map'],
    ['CONTENT_BLOCK', 'corp-inquiry', '기업 문의 폼', 'form'],
    ['CONTENT_BLOCK', 'reservation-form', '온라인 예약 신청', 'form'],
    ['CONTENT_BLOCK', 'sub-cta', '예약 안내 띠', 'cta'],
    ['CONTENT_BLOCK', 'common-divider', '구분선', 'button'],
    ['CONTENT_BLOCK', 'common-image', '이미지', 'image'],
    ['CONTENT_BLOCK', 'common-heading', '제목', 'text'],
    ['CONTENT_BLOCK', 'story-intro', '소개 글', 'intro'],
    ['CONTENT_BLOCK', 'corp-faq', '자주 묻는 질문', 'faq'],
    ['CONTENT_BLOCK', 'common-team', '직원 소개', 'cards'],
    ['CONTENT_BLOCK', 'corp-stats', '숫자 카드', 'cards'],
  ])('%s %s %s → %s', (section_type, variant, label, group) => {
    expect(groupOf({ section_type, variant, label })).toBe(group)
  })

  it('검색은 이름 · 설명 · 종류 이름에서, 공백 무시', () => {
    const map = { section_type: 'MAP', variant: null, label: '오시는 길' }
    expect(matchesQuery(map, '오시는 길 지도', '지 도')).toBe(true)
    expect(matchesQuery(map, '', '버튼')).toBe(false)
  })

  it('즐겨찾기는 사업체마다 이 브라우저에', () => {
    saveFavorites('qa', toggleFavorite([], 'MAP'))
    expect(loadFavorites('qa')).toEqual(['MAP'])
    expect(loadFavorites('other')).toEqual([])
    expect(toggleFavorite(['MAP'], 'MAP')).toEqual([])
  })
})

describe('DesignLibraryPanel', () => {
  it('처음은 헤더 — 모든 페이지에 같이 보여서 보기만', async () => {
    renderWithQuery(<DesignLibraryPanel page={page} sections={sections} />)
    const select = await screen.findByRole('combobox', { name: '컴포넌트' })
    await screen.findByRole('option', { name: '지도 (2)' })
    expect(select).toHaveValue('header')
    expect(screen.getByRole('note')).toHaveTextContent('모든 페이지에 같이 보여요')
    // 홈페이지 순서 · 개수 · 이 페이지에서 쓰는 종류 초록 점
    const options = within(select)
      .getAllByRole('option')
      .map((o) => o.textContent)
    expect(options).toEqual([
      '헤더 (1)',
      '● 인사말 (1)',
      '카드 · 목록 (1)',
      '버튼 · 구분선 (1)',
      '지도 (2)',
      '푸터 (1)',
    ])
  })

  it('고른 블록의 종류로 열고, 카드를 누르면 고른 블록 아래에 바로 넣고 [되돌리기]', async () => {
    useDesignStore.setState({ selection: { sectionId: 's2', field: null } as never })
    insert.mockResolvedValue({ id: 'new1', label: '대표 인사말' })
    renderWithQuery(<DesignLibraryPanel page={page} sections={sections} />)
    await screen.findByRole('option', { name: '지도 (2)' })
    expect(screen.getByRole('combobox', { name: '컴포넌트' })).toHaveValue('greeting')
    const card = await screen.findByRole('button', {
      name: /대표 인사말/,
      description: '눌러서 ‘브랜드 소개’ 아래에 넣어요',
    })
    await userEvent.click(card)
    expect(insert).toHaveBeenCalledWith(ADDABLE[1], 's2')
    await waitFor(() => expect(toastAction).toHaveBeenCalled())
    const [message, action, options] = toastAction.mock.calls[0]
    expect(message).toBe('‘대표 인사말’을(를) 넣었어요.')
    expect(options).toEqual({ duration: 5000 })
    action.onClick()
    expect(undo).toHaveBeenCalledWith('new1')
  })

  it('검색 · 즐겨찾기는 모든 종류에서', async () => {
    renderWithQuery(<DesignLibraryPanel page={page} sections={sections} />)
    await userEvent.type(await screen.findByRole('searchbox', { name: '디자인 검색' }), '지도')
    const list = screen.getByRole('list', { name: '디자인 목록' })
    expect(within(list).getAllByRole('listitem')).toHaveLength(2)
    expect(screen.getByRole('combobox', { name: '컴포넌트' })).toBeDisabled()
    await userEvent.click(screen.getByRole('button', { name: '거점 안내 · 지도 즐겨찾기' }))
    await userEvent.clear(screen.getByRole('searchbox'))
    await userEvent.click(screen.getByRole('button', { name: '즐겨찾기' }))
    expect(
      within(screen.getByRole('list', { name: '디자인 목록' })).getAllByRole('listitem')
    ).toHaveLength(1)
    expect(loadFavorites('qa')).toEqual(['CONTENT_BLOCK:corp-location'])
  })

  it('한도가 차면 이유를 보이고 넣지 않는다', async () => {
    get.mockResolvedValue({
      data: { data: { can_add: false, reason: '블록은 20개까지예요.', addable_types: ADDABLE } },
    })
    renderWithQuery(<DesignLibraryPanel page={page} sections={sections} />)
    expect(await screen.findByRole('status')).toHaveTextContent('블록은 20개까지예요.')
    await screen.findByRole('option', { name: '지도 (2)' })
    await userEvent.selectOptions(screen.getByRole('combobox', { name: '컴포넌트' }), 'map')
    const cards = within(screen.getByRole('list', { name: '디자인 목록' }))
      .getAllByRole('button')
      .filter((b) => !b.getAttribute('aria-label')?.endsWith('즐겨찾기'))
    expect(cards).toHaveLength(2)
    for (const card of cards) expect(card).toBeDisabled()
  })
})

describe('크게 보기 · 미리 보기 띠', () => {
  it('넣을 자리를 고르고 [미리 보기] → 창을 닫고 캔버스 띠', async () => {
    useDesignStore.setState({ libraryOpen: true })
    renderWithQuery(
      <>
        <DesignLibraryModal page={page} sections={sections} />
        <LibraryPreviewBar page={page} />
      </>
    )
    const dialog = await screen.findByRole('dialog')
    await within(dialog).findByRole('option', { name: '지도 (2)' })
    await userEvent.selectOptions(within(dialog).getByRole('combobox', { name: '컴포넌트' }), 'map')
    await userEvent.click(within(dialog).getByRole('button', { name: /^지도(?! 즐겨찾기)/ }))
    await userEvent.selectOptions(
      within(dialog).getByRole('combobox', { name: '넣을 자리' }),
      '__top'
    )
    await userEvent.click(within(dialog).getByRole('button', { name: '미리 보기' }))
    expect(insert).toHaveBeenCalledWith(ADDABLE[2], null)
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    const bar = screen.getByRole('region', { name: '디자인 미리 보기' })
    expect(bar).toHaveTextContent('‘지도’ 이걸로 할까요?')

    // [다른 것 보기] — 빼고 창을 다시
    await userEvent.click(within(bar).getByRole('button', { name: '다른 것 보기' }))
    expect(undo).toHaveBeenCalledWith('new1')
    expect(await screen.findByRole('dialog')).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: '디자인 미리 보기' })).not.toBeInTheDocument()
  })

  it('[넣기]는 그대로 두고 띠만 닫는다, [취소]는 뺀다', async () => {
    act(() => useDesignStore.setState({ libraryPreview: { sectionId: 'x1', label: '지도' } }))
    const { unmount } = renderWithQuery(<LibraryPreviewBar page={page} />)
    await userEvent.click(screen.getByRole('button', { name: '넣기' }))
    expect(undo).not.toHaveBeenCalled()
    expect(toastSuccess).toHaveBeenCalledWith('‘지도’을(를) 넣었어요.')
    unmount()
    act(() => useDesignStore.setState({ libraryPreview: { sectionId: 'x1', label: '지도' } }))
    renderWithQuery(<LibraryPreviewBar page={page} />)
    await userEvent.click(screen.getByRole('button', { name: '취소' }))
    expect(undo).toHaveBeenCalledWith('x1')
    await waitFor(() => expect(useDesignStore.getState().libraryPreview).toBeNull())
  })

  it('두 번 누르면 바로 넣는다', async () => {
    useDesignStore.setState({ libraryOpen: true })
    renderWithQuery(<DesignLibraryModal page={page} sections={sections} />)
    const dialog = await screen.findByRole('dialog')
    await within(dialog).findByRole('option', { name: '카드 · 목록 (1)' })
    await userEvent.selectOptions(within(dialog).getByRole('combobox', { name: '컴포넌트' }), 'cards')
    await userEvent.dblClick(within(dialog).getByRole('button', { name: /^숫자 카드(?! 즐겨찾기)/ }))
    await waitFor(() => expect(insert).toHaveBeenCalledWith(ADDABLE[0], undefined))
    await waitFor(() => expect(useDesignStore.getState().libraryOpen).toBe(false))
  })
})
