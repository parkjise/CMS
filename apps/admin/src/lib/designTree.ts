import type { DraftSection } from '@/hooks/usePageDraft'
import { BASIC_SHAPE_KEYS } from '@/lib/basicBlock'
import { fieldLabel } from '@/lib/fieldLabels'
import { isImageKey } from '@/components/content/forms/listValue'

/**
 * 디자인 편집기 계층 트리 (T-269, 페이지 기획서 PM-03) — 페이지 → 섹션 → 위젯.
 * 위젯 = 섹션 안 요소(제목 · 설명 · 버튼 · 사진 · 목록 …) = 섹션 설정 칸 하나.
 * 하위 섹션(`parent_section_id`, T-266)은 상위 섹션 아래에 위젯과 함께 온다.
 */
export interface DesignSelection {
  /** null = 페이지 자체 */
  sectionId: string | null
  /** null = 섹션 전체 */
  field: string | null
}

export const PAGE_SELECTION: DesignSelection = { sectionId: null, field: null }

export interface WidgetNode {
  kind: 'widget'
  sectionId: string
  field: string
  /** 칸 이름 (제목 · 배경 사진) */
  label: string
  /** 레이어에 보일 실제 내용 — 글 앞부분 · 사진 파일 이름 · 목록 개수 (목업처럼) */
  preview: string
  type: 'text' | 'image' | 'list' | 'link'
}

export interface SectionNode {
  kind: 'section'
  section: DraftSection
  children: (SectionNode | WidgetNode)[]
}

// 화면 요소가 아닌 칸 — 휴대폰 설정(T-037-D)은 기기별 디자인(V3-08)으로, 게시판 샘플 글 · 종류는 고치지 않는다
const HIDDEN_FIELDS = new Set(['mobile_hidden', 'sample_posts', 'board', 'post_count', 'items'])
// 기본 블록 모양 칸(T-378c)은 [모양] 단추로 — 화면 요소가 아니다
const isWidgetField = (key: string) =>
  !HIDDEN_FIELDS.has(key) && !BASIC_SHAPE_KEYS.has(key) && !key.startsWith('mobile_')

const widgetsOf = (section: DraftSection): WidgetNode[] =>
  section.settings
    .filter((s) => isWidgetField(s.field_key))
    .map((s) => ({
      kind: 'widget',
      sectionId: section.id,
      field: s.field_key,
      label: fieldLabel(s.field_key),
      ...widgetPreview(s.field_key, s.field_value),
    }))

const PREVIEW_MAX = 28
const LINK_KEY = /(^|_)(url|link|href)$/

/** 레이어 한 줄에 보일 내용 (T-375 목업) — 글은 앞부분, 사진은 파일 이름, 목록은 개수 */
export function widgetPreview(
  key: string,
  value: string | null,
): { preview: string; type: WidgetNode['type'] } {
  const raw = (value ?? '').trim()
  if (raw.startsWith('[')) {
    try {
      const list = JSON.parse(raw) as unknown
      if (Array.isArray(list)) return { preview: `${list.length}개`, type: 'list' }
    } catch {
      // 목록이 아니면 글로
    }
  }
  if (isImageKey(key)) {
    const name = raw.split('?')[0].split('/').pop() ?? ''
    return { preview: name, type: 'image' }
  }
  if (LINK_KEY.test(key)) return { preview: raw, type: 'link' }
  // 노드 JSON(글 편집기) · 태그는 글자만
  let text = raw
  if (raw.startsWith('{')) {
    const words: string[] = []
    try {
      const walk = (n: unknown) => {
        if (!n || typeof n !== 'object') return
        const node = n as { text?: unknown; content?: unknown }
        if (typeof node.text === 'string') words.push(node.text)
        if (Array.isArray(node.content)) node.content.forEach(walk)
      }
      walk(JSON.parse(raw))
      text = words.join(' ')
    } catch {
      text = raw
    }
  }
  // 줄바꿈 · 문단은 띄어 쓰고, 글 안 링크 · 굵게 같은 글자 사이 태그는 붙인다 (T-417c)
  text = text.replace(/<(br|\/p|\/div|\/li)[^>]*>/gi, ' ').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim()
  return {
    preview: text.length > PREVIEW_MAX ? `${text.slice(0, PREVIEW_MAX)}…` : text,
    type: 'text',
  }
}

/** 섹션 목록 → 트리. 상위가 이 페이지에 없으면(지운 섹션 등) 맨 위로, 순서는 받은 순서(화면 순서) */
export function buildDesignTree(sections: DraftSection[]): SectionNode[] {
  const ids = new Set(sections.map((s) => s.id))
  const byParent = new Map<string | null, DraftSection[]>()
  for (const s of sections) {
    const parent = s.parent_section_id && ids.has(s.parent_section_id) ? s.parent_section_id : null
    byParent.set(parent, [...(byParent.get(parent) ?? []), s])
  }
  const seen = new Set<string>()
  const build = (parent: string | null): SectionNode[] =>
    (byParent.get(parent) ?? [])
      .filter((s) => !seen.has(s.id) && seen.add(s.id))
      .map((section) => ({
        kind: 'section',
        section,
        children: [...widgetsOf(section), ...build(section.id)],
      }))
  const roots = build(null)
  // 서로를 상위로 가리키는 잘못된 계층도 트리에서 사라지지 않게 맨 위로
  for (const s of sections) {
    if (!seen.has(s.id)) {
      seen.add(s.id)
      roots.push({ kind: 'section', section: s, children: [...widgetsOf(s), ...build(s.id)] })
    }
  }
  return roots
}

/** 트리 노드의 선택 값 */
export const nodeSelection = (node: SectionNode | WidgetNode): DesignSelection =>
  node.kind === 'section'
    ? { sectionId: node.section.id, field: null }
    : { sectionId: node.sectionId, field: node.field }

export const isSelected = (a: DesignSelection, b: DesignSelection): boolean =>
  a.sectionId === b.sectionId && a.field === b.field

/** 캔버스가 알려 준 선택이 이 페이지에 있는지 — 없으면(다른 페이지 섹션 · 머리글) 페이지 선택 */
export function knownSelection(sections: DraftSection[], sel: DesignSelection): DesignSelection {
  const section = sections.find((s) => s.id === sel.sectionId)
  if (!section) return PAGE_SELECTION
  // 목록 안 칸(slides.0.title)은 그 목록 위젯(slides)으로
  const key = sel.field?.split('.')[0] ?? null
  const field = key && section.settings.some((s) => s.field_key === key) ? key : null
  return { sectionId: section.id, field }
}

// ── 순서 · 계층 바꾸기 (T-270) ─────────────────────────────────────────────
// 결과는 서버에 그대로 보내는 목록 — 트리를 위에서 아래로 읽은 순서(상위 바로 뒤에 하위) = 화면 순서

export interface StructureItem {
  id: string
  parent_section_id: string | null
}

type Children = Map<string | null, string[]>

const childrenOf = (sections: DraftSection[]): Children => {
  const map: Children = new Map()
  const walk = (nodes: SectionNode[], parent: string | null) => {
    map.set(parent, nodes.map((n) => n.section.id))
    for (const n of nodes) walk(n.children.filter((c): c is SectionNode => c.kind === 'section'), n.section.id)
  }
  walk(buildDesignTree(sections), null)
  return map
}

const flatten = (map: Children): StructureItem[] => {
  const out: StructureItem[] = []
  const walk = (parent: string | null) => {
    for (const id of map.get(parent) ?? []) {
      out.push({ id, parent_section_id: parent })
      walk(id)
    }
  }
  walk(null)
  return out
}

const parentOf = (map: Children, id: string): string | null | undefined => {
  for (const [parent, ids] of map) if (ids.includes(id)) return parent
  return undefined
}

/** 지금 트리 그대로 */
export const structureOf = (sections: DraftSection[]): StructureItem[] => flatten(childrenOf(sections))

/** 같은 상위 안에서 id 를 over 자리로 (끌어 놓기) — 상위가 다르면 null */
export function moveToSibling(sections: DraftSection[], id: string, overId: string): StructureItem[] | null {
  const map = childrenOf(sections)
  const parent = parentOf(map, id)
  if (parent === undefined || id === overId || parentOf(map, overId) !== parent) return null
  const ids = [...(map.get(parent) ?? [])]
  const from = ids.indexOf(id)
  const to = ids.indexOf(overId)
  ids.splice(to, 0, ...ids.splice(from, 1))
  map.set(parent, ids)
  return flatten(map)
}

/** 같은 상위 안에서 위 · 아래로 한 칸 — 끝이면 null */
export function moveBy(sections: DraftSection[], id: string, delta: -1 | 1): StructureItem[] | null {
  const map = childrenOf(sections)
  const ids = map.get(parentOf(map, id) ?? null) ?? []
  const over = ids[ids.indexOf(id) + delta]
  return over ? moveToSibling(sections, id, over) : null
}

/** 안으로 들이기 — 바로 위 형제의 맨 끝 하위로. 위 형제가 없으면 null */
export function indent(sections: DraftSection[], id: string): StructureItem[] | null {
  const map = childrenOf(sections)
  const parent = parentOf(map, id)
  if (parent === undefined) return null
  const ids = map.get(parent) ?? []
  const index = ids.indexOf(id)
  if (index < 1) return null
  const newParent = ids[index - 1]
  map.set(parent, ids.filter((s) => s !== id))
  map.set(newParent, [...(map.get(newParent) ?? []), id])
  return flatten(map)
}

/** 밖으로 내기 — 상위의 바로 다음 형제로. 맨 위 단계면 null */
export function outdent(sections: DraftSection[], id: string): StructureItem[] | null {
  const map = childrenOf(sections)
  const parent = parentOf(map, id)
  if (parent === undefined || parent === null) return null
  const grand = parentOf(map, parent) ?? null
  map.set(parent, (map.get(parent) ?? []).filter((s) => s !== id))
  const siblings = [...(map.get(grand) ?? [])]
  siblings.splice(siblings.indexOf(parent) + 1, 0, id)
  map.set(grand, siblings)
  return flatten(map)
}

/** 맨 위 단계 조상 — 하위 섹션이면 그 섹션을 품은 맨 바깥 섹션 */
export function topAncestor(sections: DraftSection[], id: string): string | null {
  const byId = new Map(sections.map((s) => [s.id, s]))
  let current = byId.get(id)
  const seen = new Set<string>()
  while (current?.parent_section_id && !seen.has(current.id)) {
    seen.add(current.id)
    const parent = byId.get(current.parent_section_id)
    if (!parent) break
    current = parent
  }
  return current?.id ?? null
}

/**
 * 맨 위 단계의 id 를 after 바로 아래로 (T-378a, 블록 사이 ＋) — after 가 null 이면 맨 위.
 * after 가 하위 섹션이면 그 맨 바깥 섹션 아래. 바뀌는 게 없거나 모르는 id 면 null
 */
export function placeAfter(sections: DraftSection[], id: string, after: string | null): StructureItem[] | null {
  const map = childrenOf(sections)
  const top = [...(map.get(null) ?? [])]
  if (!top.includes(id)) return null
  const anchor = after === null ? null : topAncestor(sections, after)
  if (anchor === id || (anchor !== null && !top.includes(anchor))) return null
  const rest = top.filter((s) => s !== id)
  const index = anchor === null ? 0 : rest.indexOf(anchor) + 1
  rest.splice(index, 0, id)
  if (rest.every((s, i) => s === top[i])) return null
  map.set(null, rest)
  return flatten(map)
}
