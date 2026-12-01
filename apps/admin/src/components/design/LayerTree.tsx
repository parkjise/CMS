import { EyeOff, FileText, LayoutTemplate, Type } from 'lucide-react'
import type { Page } from '@/hooks/usePages'
import type { DraftSection } from '@/hooks/usePageDraft'
import {
  type DesignSelection,
  PAGE_SELECTION,
  type SectionNode,
  type WidgetNode,
  buildDesignTree,
  isSelected,
  nodeSelection,
} from '@/lib/designTree'
import { useDesignStore } from '@/stores/designStore'

interface LayerTreeProps {
  page: Page
  sections: DraftSection[]
}

const ROW = 'flex w-full items-center gap-1.5 rounded-md py-1.5 pr-2 text-left text-sm'
const rowClass = (selected: boolean) =>
  `${ROW} ${selected ? 'bg-blue-50 font-medium text-blue-700' : 'text-slate-700 hover:bg-slate-100'}`

// 깊이마다 들여쓰기 — Tailwind 가 읽을 수 있게 클래스 이름을 그대로 적는다
const INDENT = ['pl-2', 'pl-6', 'pl-10', 'pl-14', 'pl-[4.5rem]', 'pl-[5.5rem]']
const indent = (depth: number) => INDENT[Math.min(depth, INDENT.length - 1)]

/**
 * 디자인 편집기 좌측 계층 트리 (T-269, PM-03) — 페이지 → 섹션 → 위젯.
 * 누르면 선택해 캔버스 · 속성 패널과 맞춘다. 숨긴 섹션은 눈 아이콘으로 표시한다.
 * (끌어서 순서 · 계층 이동 · 우클릭 메뉴는 V3-06)
 */
export function LayerTree({ page, sections }: LayerTreeProps) {
  const selection = useDesignStore((s) => s.selection)
  const select = useDesignStore((s) => s.select)
  const tree = buildDesignTree(sections)

  return (
    <nav aria-label="페이지 구조" className="h-full overflow-y-auto p-2">
      <ul role="tree" aria-label="페이지 구조" className="space-y-0.5">
        <li role="treeitem" aria-selected={isSelected(selection, PAGE_SELECTION)} aria-expanded>
          <button
            type="button"
            onClick={() => select(PAGE_SELECTION)}
            className={`${rowClass(isSelected(selection, PAGE_SELECTION))} ${indent(0)}`}
          >
            <FileText className="h-4 w-4 shrink-0" aria-hidden />
            <span className="truncate">{page.title}</span>
          </button>
          {tree.length === 0 ? (
            <p className="py-2 pl-6 text-xs text-slate-500">아직 섹션이 없어요.</p>
          ) : (
            <ul role="group" className="space-y-0.5">
              {tree.map((node) => (
                <TreeNode key={node.section.id} node={node} depth={1} selection={selection} onSelect={select} />
              ))}
            </ul>
          )}
        </li>
      </ul>
    </nav>
  )
}

interface TreeNodeProps {
  node: SectionNode | WidgetNode
  depth: number
  selection: DesignSelection
  onSelect: (selection: DesignSelection) => void
}

function TreeNode({ node, depth, selection, onSelect }: TreeNodeProps) {
  const own = nodeSelection(node)
  const selected = isSelected(selection, own)

  if (node.kind === 'widget') {
    return (
      <li role="treeitem" aria-selected={selected}>
        <button type="button" onClick={() => onSelect(own)} className={`${rowClass(selected)} ${indent(depth)}`}>
          <Type className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden />
          <span className="truncate">{node.label}</span>
        </button>
      </li>
    )
  }

  const { section } = node
  const hidden = !section.is_active
  // 고른 섹션이나 그 안의 위젯을 고르면 펼친다
  const open = selection.sectionId === section.id || containsSelection(node, selection)
  return (
    <li role="treeitem" aria-selected={selected} aria-expanded={node.children.length > 0 ? open : undefined}>
      <button type="button" onClick={() => onSelect(own)} className={`${rowClass(selected)} ${indent(depth)}`}>
        <LayoutTemplate className="h-4 w-4 shrink-0" aria-hidden />
        <span className={`truncate ${hidden ? 'text-slate-400 line-through' : ''}`}>{section.label}</span>
        {hidden && (
          <span className="ml-auto inline-flex items-center gap-0.5 text-xs text-slate-400">
            <EyeOff className="h-3.5 w-3.5" aria-hidden />
            숨김
          </span>
        )}
      </button>
      {open && node.children.length > 0 && (
        <ul role="group" className="space-y-0.5">
          {node.children.map((child) => (
            <TreeNode
              key={child.kind === 'widget' ? `${child.sectionId}:${child.field}` : child.section.id}
              node={child}
              depth={depth + 1}
              selection={selection}
              onSelect={onSelect}
            />
          ))}
        </ul>
      )}
    </li>
  )
}

const containsSelection = (node: SectionNode, selection: DesignSelection): boolean =>
  node.children.some((child) =>
    child.kind === 'widget'
      ? child.sectionId === selection.sectionId
      : child.section.id === selection.sectionId || containsSelection(child, selection),
  )
