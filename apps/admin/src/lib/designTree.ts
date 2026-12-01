import type { DraftSection } from '@/hooks/usePageDraft'
import { fieldLabel } from '@/lib/fieldLabels'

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
  label: string
}

export interface SectionNode {
  kind: 'section'
  section: DraftSection
  children: (SectionNode | WidgetNode)[]
}

// 화면 요소가 아닌 칸 — 휴대폰 설정(T-037-D)은 기기별 디자인(V3-08)으로, 게시판 샘플 글 · 종류는 고치지 않는다
const HIDDEN_FIELDS = new Set(['mobile_hidden', 'sample_posts', 'board', 'post_count', 'items'])
const isWidgetField = (key: string) => !HIDDEN_FIELDS.has(key) && !key.startsWith('mobile_')

const widgetsOf = (section: DraftSection): WidgetNode[] =>
  section.settings
    .filter((s) => isWidgetField(s.field_key))
    .map((s) => ({
      kind: 'widget',
      sectionId: section.id,
      field: s.field_key,
      label: fieldLabel(s.field_key),
    }))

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
