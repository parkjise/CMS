import { describe, expect, it } from 'vitest'
import type { MenuNode } from '@cms/types'
import type { Page } from '@/hooks/usePages'
import type { DraftSection } from '@/hooks/usePageDraft'
import {
  addPageNode,
  dropPlace,
  freePageKey,
  indentNode,
  nodeForPage,
  outdentNode,
  pageTargets,
  placeNode,
  shiftNode,
} from '@/lib/menuTree'
import { isImageField, pageImages } from '@/lib/mediaImages'

// 스튜디오 페이지 · 미디어 패널 계산 (T-377)

const n = (id: string, children: MenuNode[] = [], over: Partial<MenuNode> = {}): MenuNode => ({
  id,
  label: id,
  type: 'page',
  target: id,
  new_window: false,
  visible: true,
  children,
  ...over,
})
const ids = (nodes: MenuNode[]): unknown[] =>
  nodes.map((x) => (x.children.length ? [x.id, ids(x.children)] : x.id))

const TREE = [n('a'), n('b', [n('b1'), n('b2')]), n('c')]

describe('placeNode — 끌어 놓기', () => {
  it('앞 · 뒤 · 하위로', () => {
    expect(ids(placeNode(TREE, 'c', 'a', 'before', 3)!)).toEqual(['c', 'a', ['b', ['b1', 'b2']]])
    expect(ids(placeNode(TREE, 'a', 'b', 'after', 3)!)).toEqual([['b', ['b1', 'b2']], 'a', 'c'])
    expect(ids(placeNode(TREE, 'c', 'b', 'inside', 3)!)).toEqual(['a', ['b', ['b1', 'b2', 'c']]])
    // 하위 메뉴를 맨 위로 꺼내기
    expect(ids(placeNode(TREE, 'b1', 'c', 'after', 3)!)).toEqual(['a', ['b', ['b2']], 'c', 'b1'])
  })

  it('자기 아래 · 단계 초과 · 제자리면 null', () => {
    expect(placeNode(TREE, 'b', 'b1', 'inside', 3)).toBeNull()
    expect(placeNode(TREE, 'b', 'a', 'inside', 1)).toBeNull()
    // b(2단계)를 b1 아래 넣으면 4단계
    const deep = [n('x', [n('y')]), n('b', [n('b1', [n('b11')])])]
    expect(placeNode(deep, 'x', 'b1', 'inside', 3)).toBeNull()
    expect(placeNode(TREE, 'a', 'b', 'before', 3)).toBeNull()
    expect(placeNode(TREE, 'a', 'a', 'inside', 3)).toBeNull()
  })
})

describe('[⋯] 메뉴 — 위 · 아래 · 하위로 넣기 · 꺼내기', () => {
  it('위 메뉴의 하위 끝으로 넣고 상위 바로 뒤로 꺼낸다', () => {
    const indented = indentNode(TREE, 'c', 3)!
    expect(ids(indented)).toEqual(['a', ['b', ['b1', 'b2', 'c']]])
    expect(ids(outdentNode(indented, 'c', 3)!)).toEqual(['a', ['b', ['b1', 'b2']], 'c'])
    expect(indentNode(TREE, 'a', 3)).toBeNull()
    expect(outdentNode(TREE, 'a', 3)).toBeNull()
  })

  it('같은 단계 안에서만 움직이고 끝이면 null', () => {
    expect(ids(shiftNode(TREE, 'b2', -1)!)).toEqual(['a', ['b', ['b2', 'b1']], 'c'])
    expect(shiftNode(TREE, 'a', -1)).toBeNull()
    expect(shiftNode(TREE, 'b2', 1)).toBeNull()
  })
})

describe('페이지와 메뉴', () => {
  it('연결된 페이지 · 이 페이지 메뉴 · 상위 페이지 아래에 새 메뉴', () => {
    const tree = [...TREE, n('board', [], { type: 'board', target: 'b-1' })]
    expect([...pageTargets(tree)]).toEqual(['a', 'b', 'b1', 'b2', 'c'])
    expect(nodeForPage(tree, 'b2')?.id).toBe('b2')
    const added = addPageNode(TREE, 'b/new', '새 페이지 이름이 아주 길어서 스무 자를 넘어요', 'b')
    const child = added[1].children[2]
    expect(child).toMatchObject({ type: 'page', target: 'b/new', visible: true })
    expect(child.label).toHaveLength(20)
    expect(addPageNode(TREE, 'z', 'Z', 'missing').at(-1)?.target).toBe('z')
  })

  it('새 페이지 주소는 비어 있는 new-page, new-page-2 …', () => {
    const page = (key: string) => ({ page_key: key }) as Page
    expect(freePageKey([page('home')])).toBe('new-page')
    expect(freePageKey([page('new-page'), page('new-page-2')])).toBe('new-page-3')
  })

  it('놓는 자리 — 위 30% 앞, 아래 30% 뒤, 가운데 하위', () => {
    expect(dropPlace(102, 100, 32)).toBe('before')
    expect(dropPlace(116, 100, 32)).toBe('inside')
    expect(dropPlace(130, 100, 32)).toBe('after')
  })
})

describe('미디어 — 이 페이지 사진', () => {
  const section = (settings: { field_key: string; field_value: string }[]) =>
    ({ settings: settings.map((s) => ({ ...s, id: s.field_key, value_type: 'STRING' })) }) as DraftSection

  it('사진 칸 · 목록 안 사진을 겹치지 않게 모은다', () => {
    const sections = [
      section([
        { field_key: 'hero_image_url', field_value: 'https://x/a.webp' },
        { field_key: 'main_title', field_value: 'https://x/not-image' },
        {
          field_key: 'cards',
          field_value: JSON.stringify([{ image_url: 'https://x/b.webp' }, { image_url: 'https://x/a.webp' }]),
        },
      ]),
      section([
        { field_key: 'thumb_url', field_value: '/templates/dyna/a.webp' },
        { field_key: 'icon_url', field_value: '/not-image' },
      ]),
    ]
    expect(pageImages(sections)).toEqual(['https://x/a.webp', 'https://x/b.webp', '/templates/dyna/a.webp'])
  })

  it('사진 칸인지 — 목록 안 칸은 마지막 이름으로', () => {
    expect(isImageField('hero_image_url')).toBe(true)
    expect(isImageField('cards.0.image_url')).toBe(true)
    expect(isImageField('main_title')).toBe(false)
    expect(isImageField(null)).toBe(false)
  })
})
