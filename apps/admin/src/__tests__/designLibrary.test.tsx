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

const { get, insert, undo, toastAction, toastSuccess, apply, flush } = vi.hoisted(() => ({
  apply: vi.fn(),
  flush: vi.fn(),
  get: vi.fn(),
  insert: vi.fn(),
  undo: vi.fn(),
  toastAction: vi.fn(),
  toastSuccess: vi.fn(),
}))
vi.mock('@/lib/api', () => ({ api: { get } }))
vi.mock('@/hooks/useDesignSession', () => ({
  useDesignSession: () => ({ apply, flush, undo: vi.fn() }),
}))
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

// 모양 목록 (T-388b) — 대표 인사말은 모양 둘, 헤더도 둘
const LOOKS = {
  code: 'TPL_X',
  blocks: {
    'CONTENT_BLOCK:corp-greeting': {
      default: 'basic',
      looks: [
        { key: 'basic', label: '사진 왼쪽', tags: { mood: 'clean' } },
        { key: 'wide', label: '넓은 사진 위 글', tags: { mood: 'luxe', photo: 'many' } },
      ],
    },
  },
  header: {
    default: 'basic',
    looks: [
      { key: 'basic', label: '기본', tags: {} },
      { key: 'bar', label: '위 안내 띠', tags: {} },
    ],
  },
  footer: null,
}
let looksData: unknown = { code: null, blocks: {}, header: null, footer: null }
let renderer = 'code'
let canAdd = true
const limitReason = '블록은 20개까지예요.'

beforeEach(() => {
  for (const fn of [get, insert, undo, toastAction, toastSuccess, apply, flush]) fn.mockReset()
  looksData = { code: null, blocks: {}, header: null, footer: null }
  renderer = 'code'
  canAdd = true
  flush.mockResolvedValue(true)
  window.localStorage.clear()
  useAuthStore.setState({ user: { role: 'TENANT_ADMIN' }, tenantSlug: 'qa' } as never)
  useDesignStore.getState().reset()
  useDesignStore.setState({ selection: { sectionId: null, field: null } as never })
  get.mockImplementation(async (url: string) => {
    if (url.includes('/sections/looks')) return { data: { data: looksData } }
    if (url.includes('/site-settings/floating'))
      return {
        data: {
          data: {
            layout: { grouped: true, items: {} },
            published: null,
            has_draft: false,
            popups: [],
          },
        },
      }
    if (url.includes('/templates'))
      return {
        data: {
          data: { templates: [{ id: 't1', renderer: renderer }], current_template_id: 't1' },
        },
      }
    return {
      data: {
        data: { can_add: canAdd, reason: canAdd ? null : limitReason, addable_types: ADDABLE },
      },
    }
  })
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
    canAdd = false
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

describe('라이브러리 [교체] · 헤더 디자인 (T-388b)', () => {
  it('고른 블록의 다른 모양 — 지금 것은 쓰는 중, [교체] 는 모양 변경, 마우스를 올리면 미리 보기', async () => {
    looksData = LOOKS
    useDesignStore.setState({ selection: { sectionId: 's2', field: null } as never })
    renderWithQuery(<DesignLibraryPanel page={page} sections={sections} />)
    const swap = await screen.findByRole('region', { name: '‘브랜드 소개’ 다른 디자인' })
    expect(within(swap).getByText('쓰는 중')).toBeInTheDocument()
    const card = within(swap).getByText('넓은 사진 위 글').closest('li') as HTMLElement
    await userEvent.hover(card)
    expect(useDesignStore.getState().lookPreview).toEqual({
      target: 's2',
      look: 'wide',
      label: '넓은 사진 위 글',
    })
    await userEvent.unhover(card)
    expect(useDesignStore.getState().lookPreview).toBeNull()
    await userEvent.click(within(swap).getByRole('button', { name: '넓은 사진 위 글(으)로 교체' }))
    expect(apply).toHaveBeenCalledWith(
      expect.objectContaining({
        kind: 'style',
        key: 'look',
        sectionId: 's2',
        after: { look: 'wide' },
      }),
      { reload: true }
    )
  })

  it('[대신 새로 넣기] — 지금 블록 아래에 하나 더 넣고 그 모양으로, [되돌리기]는 넣은 블록 빼기', async () => {
    looksData = LOOKS
    useDesignStore.setState({ selection: { sectionId: 's2', field: null } as never })
    insert.mockResolvedValue({ id: 'new2', label: '브랜드 소개', style: {} })
    renderWithQuery(<DesignLibraryPanel page={page} sections={sections} />)
    const swap = await screen.findByRole('region', { name: '‘브랜드 소개’ 다른 디자인' })
    await userEvent.click(
      within(swap).getByRole('button', { name: '넓은 사진 위 글 모양으로 대신 새로 넣기' })
    )
    expect(insert).toHaveBeenCalledWith(
      { section_type: 'CONTENT_BLOCK', variant: 'corp-greeting', label: '브랜드 소개' },
      's2'
    )
    await waitFor(() =>
      expect(apply).toHaveBeenCalledWith(
        expect.objectContaining({ sectionId: 'new2', key: 'look', after: { look: 'wide' } }),
        { reload: true }
      )
    )
    await waitFor(() => expect(toastAction).toHaveBeenCalled())
    toastAction.mock.calls[0][1].onClick()
    expect(undo).toHaveBeenCalledWith('new2')
  })

  it('넣을 수 없으면 [대신 새로 넣기] 흐리게 · 테마형 · 모양 없는 블록은 보이지 않는다', async () => {
    looksData = LOOKS
    canAdd = false
    useDesignStore.setState({ selection: { sectionId: 's2', field: null } as never })
    const { unmount } = renderWithQuery(<DesignLibraryPanel page={page} sections={sections} />)
    const swap = await screen.findByRole('region', { name: '‘브랜드 소개’ 다른 디자인' })
    for (const b of within(swap).getAllByRole('button', { name: /대신 새로 넣기/ }))
      expect(b).toBeDisabled()
    unmount()
    renderer = 'theme'
    renderWithQuery(<DesignLibraryPanel page={page} sections={sections} />)
    await screen.findByRole('option', { name: '지도 (2)' })
    expect(screen.queryByRole('region', { name: /다른 디자인/ })).toBeNull()
  })

  it('헤더 묶음 — 고를 모양이 있으면 헤더 디자인 (확인 창)', async () => {
    looksData = LOOKS
    renderWithQuery(<DesignLibraryPanel page={page} sections={sections} />)
    const radio = await screen.findByRole('radio', { name: /위 안내 띠/ })
    await userEvent.click(radio)
    expect(screen.getByRole('dialog')).toHaveTextContent('헤더를 ‘위 안내 띠’로 바꿀까요?')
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
    await userEvent.selectOptions(
      within(dialog).getByRole('combobox', { name: '컴포넌트' }),
      'cards'
    )
    await userEvent.dblClick(
      within(dialog).getByRole('button', { name: /^숫자 카드(?! 즐겨찾기)/ })
    )
    await waitFor(() => expect(insert).toHaveBeenCalledWith(ADDABLE[0], undefined))
    await waitFor(() => expect(useDesignStore.getState().libraryOpen).toBe(false))
  })
})
