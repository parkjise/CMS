import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ReactNode } from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { LookPicker } from '@/components/design/LookPicker'
import { ChromeLookPicker } from '@/components/design/ChromeLookPicker'
import { StyleControls } from '@/components/design/StyleControls'
import type { DraftSection } from '@/hooks/usePageDraft'
import { TEMPLATE_LOOKS_KEY } from '@/hooks/useTemplateLooks'
import { FLOATING_KEY } from '@/hooks/useFloatingLayout'
import { EMPTY_WRITES, LOOK_KEY, addWrites } from '@/lib/designOps'
import {
  currentLook,
  listItemCount,
  lookKindOf,
  styleWithLook,
  tagText,
  type TemplateLooks,
  withLookParam,
} from '@/lib/looks'
import { useAuthStore } from '@/stores/authStore'
import { useDesignStore } from '@/stores/designStore'

// T-388 스튜디오 [디자인 교체] — 블록 모양 · 헤더 · 푸터 확인 창 · 칸 수 · 보일 개수

const { apply, undo, change, toastAction } = vi.hoisted(() => ({
  apply: vi.fn(),
  undo: vi.fn(),
  change: vi.fn(),
  toastAction: vi.fn(),
}))
vi.mock('@/hooks/useDesignSession', () => ({ useDesignSession: () => ({ apply, undo }) }))
vi.mock('@/hooks/useFloatingLayout', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/hooks/useFloatingLayout')>()
  return {
    ...actual,
    useFloatingEditor: () => ({ layout: { grouped: true, items: {}, chrome: null }, change }),
  }
})
vi.mock('@cms/ui', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@cms/ui')>()
  return { ...actual, toast: { ...actual.toast, action: toastAction } }
})

const LOOKS: TemplateLooks = {
  code: 'TPL_OLIVA',
  blocks: {
    'CONTENT_BLOCK:menu-showcase': {
      default: 'cards',
      looks: [
        {
          key: 'cards',
          label: '3칸 카드',
          tags: { mood: 'warm', photo: 'medium', industries: ['restaurant'] },
        },
        {
          key: 'photo',
          label: '2칸 큰 사진',
          tags: { mood: 'luxe', photo: 'many', industries: ['restaurant'] },
        },
        {
          key: 'list',
          label: '메뉴판 목록',
          tags: { mood: 'clean', photo: 'few', industries: ['cafe'] },
        },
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

const menu = (style: Record<string, unknown> = {}): DraftSection =>
  ({
    id: 's1',
    label: '대표 메뉴',
    section_type: 'CONTENT_BLOCK',
    display_order: 0,
    parent_section_id: null,
    is_active: true,
    settings: [{ field_key: 'layout', field_value: 'menu-showcase', value_type: 'STRING' }],
    style,
  }) as unknown as DraftSection

let client: QueryClient
const wrap = (ui: ReactNode) =>
  render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>)

beforeEach(() => {
  for (const fn of [apply, undo, change, toastAction]) fn.mockReset()
  client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } })
  client.setQueryData(TEMPLATE_LOOKS_KEY, LOOKS)
  client.setQueryData(FLOATING_KEY, {
    layout: { grouped: true, items: {} },
    published: null,
    has_draft: false,
    popups: [],
  })
  useAuthStore.setState({ user: { role: 'TENANT_ADMIN' }, tenantSlug: 'hana' } as never)
  useDesignStore.getState().reset()
})

describe('모양 도우미', () => {
  it('캔버스 주소에 미리 볼 모양', () => {
    expect(
      withLookParam('http://x/a/preview?draft=t&design=1', { target: 's1', look: 'list' })
    ).toBe('http://x/a/preview?draft=t&design=1&look=s1%3Alist')
  })

  it('종류 · 지금 모양 · 모양을 바꾼 디자인(옮긴 거리 지움) · 설명표', () => {
    const group = LOOKS.blocks['CONTENT_BLOCK:menu-showcase']
    expect(lookKindOf(menu())).toBe('CONTENT_BLOCK:menu-showcase')
    expect(lookKindOf({ section_type: 'INTRO', settings: [] })).toBe('INTRO')
    expect(currentLook(group, { look: 'zigzag' })).toBe('cards')
    const moved = { move: { title: { pc: { x: 1, y: 2 } } }, pc: { gap: 8 } } as never
    expect(styleWithLook(moved, group, 'list')).toEqual({ pc: { gap: 8 }, look: 'list' })
    expect(styleWithLook({ look: 'list', pc: { gap: 8 } }, group, 'cards')).toEqual({
      pc: { gap: 8 },
    })
    expect(tagText(group.looks[1].tags)).toBe('고급 / 사진 많이 / 식당')
  })

  it('모양 변경은 모양 먼저 저장 — 되돌리면 예전 모양(기본이면 null)', () => {
    const op = {
      kind: 'style' as const,
      sectionId: 's1',
      key: LOOK_KEY,
      label: 'x',
      before: { move: { title: { pc: { x: 1, y: 0 } } } } as never,
      after: { look: 'list' },
    }
    const forward = addWrites(EMPTY_WRITES, op, 'forward')
    expect(forward.looks).toEqual({ s1: 'list' })
    expect(forward.styles.s1).toEqual({ look: 'list' })
    const back = addWrites(EMPTY_WRITES, op, 'backward')
    expect(back.looks).toEqual({ s1: null })
    // 옮긴 거리는 디자인 저장으로 돌아온다
    expect(back.styles.s1).toEqual(op.before)
    // 다른 디자인 칸 변경은 모양을 건드리지 않는다
    expect(addWrites(EMPTY_WRITES, { ...op, key: 'pc.gap' }, 'forward').looks).toEqual({})
  })
})

describe('블록 [디자인 교체]', () => {
  it('지금 모양 표시 · 고르면 모양 변경 기록(다시 그림) · 되돌리기 알림', () => {
    wrap(<LookPicker pageId="p1" section={menu({ move: { title: { pc: { x: 4, y: 0 } } } })} />)
    expect(screen.getByRole('button', { name: /3칸 카드/ })).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(screen.getByRole('button', { name: /메뉴판 목록/ }))
    expect(apply).toHaveBeenCalledWith(
      expect.objectContaining({
        kind: 'style',
        key: LOOK_KEY,
        sectionId: 's1',
        after: { look: 'list' },
      }),
      { reload: true }
    )
    expect(toastAction).toHaveBeenCalledWith(
      '‘대표 메뉴’을(를) ‘메뉴판 목록’ 모양으로 바꿨어요.',
      expect.objectContaining({ label: '되돌리기' }),
      expect.anything()
    )
    toastAction.mock.calls[0][1].onClick()
    expect(undo).toHaveBeenCalled()
  })

  it('분위기로 거르기', () => {
    wrap(<LookPicker pageId="p1" section={menu()} />)
    fireEvent.click(screen.getByRole('button', { name: '고급' }))
    expect(screen.queryByRole('button', { name: /메뉴판 목록/ })).toBeNull()
    expect(screen.getByRole('button', { name: /2칸 큰 사진/ })).toBeInTheDocument()
  })

  it('다른 모양이 없는 블록 · 보기 전용은 바꾸지 못하고 이유를 보여 준다', () => {
    const { unmount } = wrap(
      <LookPicker
        pageId="p1"
        section={{ ...menu(), settings: [{ field_key: 'layout', field_value: 'faq' }] } as never}
      />
    )
    expect(screen.getByText(/아직 다른 모양이 없어요/)).toBeInTheDocument()
    unmount()
    useAuthStore.setState({ user: { role: 'TENANT_VIEWER' }, tenantSlug: 'hana' } as never)
    wrap(<LookPicker pageId="p1" section={menu()} />)
    const list = screen.getByRole('button', { name: /메뉴판 목록/ })
    expect(list).toHaveAttribute('aria-disabled', 'true')
    fireEvent.click(list)
    expect(apply).not.toHaveBeenCalled()
    // 미리 보기는 된다
    fireEvent.mouseEnter(list)
    expect(useDesignStore.getState().lookPreview).toEqual({
      target: 's1',
      look: 'list',
      label: '메뉴판 목록',
    })
    fireEvent.mouseLeave(list)
    expect(useDesignStore.getState().lookPreview).toBeNull()
    expect(screen.getByText(/보기 전용 계정/)).toBeInTheDocument()
  })
})

describe('헤더 · 푸터 디자인', () => {
  it('확인 창 뒤에 초안에 저장 · [취소]면 그대로', () => {
    wrap(<ChromeLookPicker />)
    // 푸터는 고를 모양이 없는 템플릿
    expect(screen.queryByRole('radiogroup', { name: '푸터 모양' })).toBeNull()
    fireEvent.click(screen.getByRole('radio', { name: /위 안내 띠/ }))
    expect(screen.getByText(/모든 페이지의 헤더가 바뀌어요/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: '취소' }))
    expect(change).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('radio', { name: /위 안내 띠/ }))
    fireEvent.click(screen.getByRole('button', { name: '바꾸기' }))
    expect(change).toHaveBeenCalledWith(expect.objectContaining({ chrome: { header: 'bar' } }))
    // 되돌리기 — 기본 모양은 null
    toastAction.mock.calls[0][1].onClick()
    expect(change).toHaveBeenLastCalledWith(expect.objectContaining({ chrome: { header: null } }))
  })
})

describe('칸 수 · 보일 개수 쉬운 버튼', () => {
  const services = (items: number) =>
    ({
      ...menu(),
      section_type: 'SERVICES',
      settings: [
        {
          field_key: 'items',
          field_value: JSON.stringify(Array.from({ length: items }, (_, i) => ({ title: `${i}` }))),
        },
      ],
    }) as never

  it('항목 수 — 설정 순서로 첫 목록, 목록이 없으면 null', () => {
    expect(listItemCount(services(5))).toBe(5)
    expect(
      listItemCount({
        settings: [
          { field_key: 'dishes', field_value: '[1,2,3]' },
          { field_key: 'extras', field_value: '[1,2,3,4]' },
        ],
      } as never)
    ).toBe(3)
    expect(listItemCount(menu())).toBeNull()
  })

  it('[2칸] 누르면 그 기기 칸 수, 보일 개수는 모두 → 항목 수 − 1', () => {
    wrap(<StyleControls pageId="p1" section={services(3)} />)
    fireEvent.click(screen.getByRole('button', { name: '2칸' }))
    expect(apply).toHaveBeenLastCalledWith(
      expect.objectContaining({ key: 'pc.columns', after: { pc: { columns: 2 } } }),
      { reload: false }
    )
    expect(screen.getByText('모두')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '보일 개수 늘리기' })).toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name: '보일 개수 줄이기' }))
    expect(apply).toHaveBeenLastCalledWith(
      expect.objectContaining({ key: 'pc.limit', after: { pc: { limit: 2 } } }),
      { reload: false }
    )
  })

  it('항목 수에 닿는 ＋ 는 다시 모두(값 지움)', () => {
    wrap(
      <StyleControls
        pageId="p1"
        section={{ ...(services(3) as object), style: { pc: { limit: 2 } } } as never}
      />
    )
    expect(screen.getByText('2개')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: '보일 개수 늘리기' }))
    expect(apply).toHaveBeenLastCalledWith(
      expect.objectContaining({ key: 'pc.limit', after: {} }),
      {
        reload: false,
      }
    )
  })
})
