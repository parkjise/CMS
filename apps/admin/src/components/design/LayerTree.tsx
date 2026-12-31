import { useEffect, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import {
  DndContext,
  type DragEndEvent,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import {
  Eye,
  EyeOff,
  FileText,
  GripVertical,
  LayoutTemplate,
  MoreHorizontal,
  Plus,
  Type,
  Blocks,
  Lock,
  Image as ImageIcon,
  List,
  Link2,
} from 'lucide-react'
import { toast } from '@cms/ui'
import { useCanEdit } from '@/hooks/useCanEdit'
import { useDuplicateSection } from '@/hooks/useDesignEdit'
import { useDesignSession } from '@/hooks/useDesignSession'
import type { Page } from '@/hooks/usePages'
import { type DraftSection, pageDraftKey } from '@/hooks/usePageDraft'
import { useSectionLimits } from '@/hooks/useSections'
import {
  type DesignSelection,
  PAGE_SELECTION,
  type SectionNode,
  type StructureItem,
  type WidgetNode,
  buildDesignTree,
  indent,
  isSelected,
  moveBy,
  moveToSibling,
  nodeSelection,
  outdent,
  structureOf,
} from '@/lib/designTree'
import { pickErrorMessage } from '@/lib/errorMessages'
import { reviewMarks } from '@/lib/reviewMarks'
import { useDesignSessionStore } from '@/stores/designSessionStore'
import { useDesignStore } from '@/stores/designStore'
import { useFeatureStore } from '@/stores/featureStore'

interface LayerTreeProps {
  page: Page
  sections: DraftSection[]
}

const ROW = 'flex min-w-0 flex-1 items-center gap-1.5 rounded-md py-1.5 pr-1 text-left text-sm'
const rowClass = (selected: boolean) =>
  `${ROW} ${selected ? 'bg-blue-50 font-medium text-blue-700' : 'text-slate-700 hover:bg-slate-100'}`
const ICON_BUTTON =
  'inline-flex h-6 w-6 shrink-0 items-center justify-center rounded text-slate-400 hover:bg-slate-200 hover:text-slate-700'

// 깊이마다 들여쓰기 — Tailwind 가 읽을 수 있게 클래스 이름을 그대로 적는다
const INDENT = ['pl-2', 'pl-6', 'pl-10', 'pl-14', 'pl-[4.5rem]', 'pl-[5.5rem]']
const indentClass = (depth: number) => INDENT[Math.min(depth, INDENT.length - 1)]

interface TreeActions {
  canEdit: boolean
  canMove: boolean
  onSelect: (selection: DesignSelection) => void
  onToggle: (section: DraftSection) => void
  onMenu: (section: DraftSection, anchor: { x: number; y: number }) => void
  /** 지울 수 없는 이 페이지의 기능 블록 (코드형 상단 제목 띠 · 게시판 · 예약) — 🔒 (T-378a) */
  isFixed: (section: DraftSection) => boolean
}

/**
 * 디자인 편집기 좌측 계층 트리 (T-269 · T-270, PM-03) — 페이지 → 섹션 → 위젯.
 * 누르면 선택해 캔버스 · 속성 패널과 맞춘다. 섹션마다 숨김 눈 아이콘 · 메뉴(…, 우클릭):
 * 위 · 아래로, 안으로 들이기 · 밖으로 내기(계층), 복제, 삭제. 같은 상위 안에서 끌어 순서를 바꾼다.
 */
export function LayerTree({ page, sections }: LayerTreeProps) {
  const queryClient = useQueryClient()
  const selection = useDesignStore((s) => s.selection)
  const select = useDesignStore((s) => s.select)
  const reloadCanvas = useDesignStore((s) => s.reloadCanvas)
  const canEdit = useCanEdit()
  const canMove = useFeatureStore((s) => s.isEnabled('DRAG_SECTION_ORDER')) && canEdit
  const limits = useSectionLimits(page.page_key)
  const duplicate = useDuplicateSection(page.id)
  const { apply, flush } = useDesignSession(page.id)
  const [menu, setMenu] = useState<{ section: DraftSection; x: number; y: number } | null>(null)
  const requestDelete = useDesignStore((s) => s.requestDelete)
  const requestAdd = useDesignStore((s) => s.requestAdd)
  const tree = buildDesignTree(sections)
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }))

  /**
   * 섹션 추가 · 복제 · 삭제는 서버가 섹션을 만들고 지운다 — 기다리던 변경을 먼저 저장하고,
   * 끝나면 변경 기록을 비운다(되돌리면 없는 섹션을 가리키게 되어서) (T-271)
   */
  const beforeServerChange = async (): Promise<boolean> => {
    const saved = await flush()
    if (!saved) toast.error('저장하지 못한 변경이 있어요. 상태 줄에서 다시 시도한 뒤 해 주세요.')
    return saved
  }
  const afterServerChange = async () => {
    await queryClient.invalidateQueries({ queryKey: pageDraftKey(page.id) })
    reloadCanvas()
  }
  const applyStructure = (items: StructureItem[] | null, label: string) => {
    if (!items) return
    apply({ kind: 'structure', label, before: structureOf(sections), after: items })
  }

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return
    const moved = sections.find((s) => s.id === active.id)
    applyStructure(moveToSibling(sections, String(active.id), String(over.id)), `${moved?.label ?? '섹션'} 순서 바꿈`)
  }

  const actions: TreeActions = {
    canEdit,
    canMove,
    onSelect: select,
    onToggle: (section) =>
      apply({
        kind: 'visibility',
        sectionId: section.id,
        label: `${section.label} ${section.is_active ? '숨김' : '보이기'}`,
        before: section.is_active,
        after: !section.is_active,
      }),
    onMenu: (section, { x, y }) => setMenu({ section, x, y }),
    isFixed: (section) =>
      !!limits.data?.deletable_types && !limits.data.deletable_types.includes(section.section_type),
  }

  const runMenu = async (action: MenuAction, section: DraftSection) => {
    setMenu(null)
    if (action === 'up') applyStructure(moveBy(sections, section.id, -1), `${section.label} 위로`)
    if (action === 'down') applyStructure(moveBy(sections, section.id, 1), `${section.label} 아래로`)
    if (action === 'indent') applyStructure(indent(sections, section.id), `${section.label} 안으로`)
    if (action === 'outdent') applyStructure(outdent(sections, section.id), `${section.label} 밖으로`)
    if (action === 'delete' && (await beforeServerChange())) requestDelete(section.id)
    if (action === 'duplicate' && (await beforeServerChange())) {
      duplicate.mutate(section.id, {
        onSuccess: async (copy) => {
          toast.success(`'${section.label}' 섹션을 복제했습니다.`)
          useDesignSessionStore.getState().clearHistory()
          select({ sectionId: copy.id, field: null })
          await afterServerChange()
        },
        onError: (error) => toast.error(pickErrorMessage(error, '섹션을 복제하지 못했습니다.')),
      })
    }
  }

  return (
    <nav aria-label="페이지 구조" className="flex h-full flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto p-2">
        <ul role="tree" aria-label="페이지 구조" className="space-y-0.5">
          <li role="treeitem" aria-selected={isSelected(selection, PAGE_SELECTION)} aria-expanded>
            <button
              type="button"
              onClick={() => select(PAGE_SELECTION)}
              className={`${rowClass(isSelected(selection, PAGE_SELECTION))} w-full ${indentClass(0)}`}
            >
              <FileText className="h-4 w-4 shrink-0" aria-hidden />
              <span className="truncate">{page.title}</span>
            </button>
            {tree.length === 0 ? (
              <p className="py-2 pl-6 text-xs text-slate-500">아직 섹션이 없어요.</p>
            ) : (
              <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
                <SectionGroup nodes={tree} depth={1} selection={selection} actions={actions} />
              </DndContext>
            )}
          </li>
        </ul>
      </div>
      {canEdit && limits.data?.can_add && (
        <div className="shrink-0 border-t border-slate-200 p-2">
          <button
            type="button"
            onClick={() => requestAdd()}
            className="flex w-full items-center justify-center gap-1.5 rounded-md border border-dashed border-slate-300 py-2 text-sm text-slate-600 hover:border-blue-400 hover:text-blue-600"
          >
            <Plus className="h-4 w-4" aria-hidden />
            섹션 추가
          </button>
        </div>
      )}
      {menu && (
        <SectionMenu
          sections={sections}
          section={menu.section}
          x={menu.x}
          y={menu.y}
          canMove={canMove}
          canDelete={Boolean(
            limits.data?.can_delete &&
              (!limits.data.deletable_types ||
                limits.data.deletable_types.includes(menu.section.section_type)),
          )}
          canDuplicate={Boolean(
            limits.data?.can_add &&
              limits.data.addable_types?.some((t) => t.section_type === menu.section.section_type),
          )}
          onAction={(action) => void runMenu(action, menu.section)}
          onClose={() => setMenu(null)}
        />
      )}
    </nav>
  )
}

interface GroupProps {
  nodes: SectionNode[]
  depth: number
  selection: DesignSelection
  actions: TreeActions
}

/** 같은 상위의 섹션들 — 이 안에서만 끌어 순서를 바꾼다 */
function SectionGroup({ nodes, depth, selection, actions }: GroupProps) {
  return (
    <SortableContext items={nodes.map((n) => n.section.id)} strategy={verticalListSortingStrategy}>
      <ul role="group" className="space-y-0.5">
        {nodes.map((node) => (
          <SectionItem key={node.section.id} node={node} depth={depth} selection={selection} actions={actions} />
        ))}
      </ul>
    </SortableContext>
  )
}

interface ItemProps {
  node: SectionNode
  depth: number
  selection: DesignSelection
  actions: TreeActions
}

function SectionItem({ node, depth, selection, actions }: ItemProps) {
  const { section } = node
  const own = nodeSelection(node)
  const selected = isSelected(selection, own)
  const hidden = !section.is_active
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: section.id,
    disabled: !actions.canMove,
  })
  // 고른 섹션이나 그 안의 위젯 · 하위 섹션을 고르면 위젯을 펼친다 (하위 섹션은 늘 보인다)
  const open = selection.sectionId === section.id || containsSelection(node, selection)
  const widgets = node.children.filter((c): c is WidgetNode => c.kind === 'widget')
  const subSections = node.children.filter((c): c is SectionNode => c.kind === 'section')

  return (
    <li
      ref={setNodeRef}
      role="treeitem"
      aria-selected={selected}
      aria-expanded={node.children.length > 0 ? open || subSections.length > 0 : undefined}
      // 끄는 동안 위치 — dnd-kit 이 계산한 값 그대로
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={isDragging ? 'relative z-10 opacity-70' : undefined}
    >
      <div
        className={`group flex items-center gap-0.5 ${indentClass(depth)}`}
        onContextMenu={(e) => {
          if (!actions.canEdit) return
          e.preventDefault()
          actions.onMenu(section, { x: e.clientX, y: e.clientY })
        }}
      >
        {actions.canMove && (
          <button
            type="button"
            className={`${ICON_BUTTON} cursor-grab touch-none active:cursor-grabbing`}
            aria-label={`${section.label} 끌어서 순서 바꾸기`}
            {...attributes}
            {...listeners}
          >
            <GripVertical className="h-3.5 w-3.5" aria-hidden />
          </button>
        )}
        <button type="button" onClick={() => actions.onSelect(own)} className={rowClass(selected)}>
          <LayoutTemplate className="h-4 w-4 shrink-0" aria-hidden />
          <span className={`truncate ${hidden ? 'text-slate-400 line-through' : ''}`}>{section.label}</span>
          {hidden && <span className="sr-only">숨김</span>}
          {/* 확인 필요 (T-396b) — AI 가 예시로 둔 가격 · 영업시간 · 후기 등 */}
          {reviewMarks(section).length > 0 && (
            <span title="확인 필요 — AI 가 예시로 넣은 정보가 있어요" className="h-2 w-2 shrink-0 rounded-full bg-amber-400">
              <span className="sr-only">확인 필요</span>
            </span>
          )}
          {section.block_id && (
            <span title="공통 블록 — 고치면 이 블록을 쓰는 모든 페이지가 바뀌어요" className="ml-auto shrink-0 text-violet-500">
              <Blocks className="h-3.5 w-3.5" aria-hidden />
              <span className="sr-only">공통 블록</span>
            </span>
          )}
          {actions.isFixed(section) && (
            <span
              title="이 페이지의 기능이라 지울 수 없어요 · 숨기기는 돼요"
              className={`${section.block_id ? '' : 'ml-auto '}shrink-0 text-slate-400`}
            >
              <Lock className="h-3.5 w-3.5" aria-hidden />
              <span className="sr-only">잠김 · 지울 수 없음</span>
            </span>
          )}
        </button>
        {actions.canEdit ? (
          <>
            <button
              type="button"
              onClick={() => actions.onToggle(section)}
              className={ICON_BUTTON}
              aria-label={hidden ? `${section.label} 보이기` : `${section.label} 숨기기`}
              title={hidden ? '숨김 — 누르면 보이기' : '보임 — 누르면 숨기기'}
            >
              {hidden ? <EyeOff className="h-3.5 w-3.5" aria-hidden /> : <Eye className="h-3.5 w-3.5" aria-hidden />}
            </button>
            <button
              type="button"
              onClick={(e) => {
                const box = e.currentTarget.getBoundingClientRect()
                actions.onMenu(section, { x: box.left, y: box.bottom })
              }}
              className={ICON_BUTTON}
              aria-label={`${section.label} 메뉴`}
              aria-haspopup="menu"
            >
              <MoreHorizontal className="h-3.5 w-3.5" aria-hidden />
            </button>
          </>
        ) : (
          hidden && <EyeOff className="mr-1 h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden />
        )}
      </div>
      {open && widgets.length > 0 && (
        <ul role="group" className="space-y-0.5">
          {widgets.map((w) => (
            <WidgetItem
              key={`${w.sectionId}:${w.field}`}
              node={w}
              depth={depth + 1}
              selection={selection}
              onSelect={actions.onSelect}
            />
          ))}
        </ul>
      )}
      {subSections.length > 0 && (
        <SectionGroup nodes={subSections} depth={depth + 1} selection={selection} actions={actions} />
      )}
    </li>
  )
}

interface WidgetItemProps {
  node: WidgetNode
  depth: number
  selection: DesignSelection
  onSelect: (selection: DesignSelection) => void
}

function WidgetItem({ node, depth, selection, onSelect }: WidgetItemProps) {
  const own = nodeSelection(node)
  // Shift 로 여러 개 고른 칸도 고른 줄로 (T-408a)
  const inMulti = useDesignStore(
    (s) => s.multi.length > 1 && s.selection.sectionId === own.sectionId && own.field !== null && s.multi.includes(own.field)
  )
  const selected = inMulti || isSelected(selection, own)
  return (
    <li role="treeitem" aria-selected={selected} className={`flex ${indentClass(depth)}`}>
      <button
        type="button"
        onClick={(e) => {
          const field = own.field
          // Shift — 여러 개 고르기에 더하거나 빼기 (T-408a, 판과 같다). 목록 안 칸은 목록으로 고른다
          if (e.shiftKey && own.sectionId && field) {
            const sectionId = own.sectionId
            useDesignStore
              .getState()
              .toggleMulti(sectionId, field, (f) => ({ sectionId, field: f ? f.split('.')[0] : null }), 'tree')
          } else onSelect(own)
        }}
        className={rowClass(selected)}
        aria-label={node.label}
      >
        <WidgetIcon type={node.type} />
        {/* 목업처럼 실제 내용을 앞에, 칸 이름은 오른쪽에 작게 — 내용이 비면 칸 이름만 */}
        {/* 목록은 이름 · 개수, 나머지는 실제 내용 · 칸 이름 */}
        {(() => {
          const main = node.type === 'list' || !node.preview ? node.label : node.preview
          const side = node.type === 'list' ? node.preview : node.preview ? node.label : ''
          return (
            <>
              <span className="min-w-0 flex-1 truncate text-left" title={main}>
                {main}
              </span>
              {side && <span className="ml-2 shrink-0 text-[11px] text-slate-400">{side}</span>}
            </>
          )
        })()}
      </button>
    </li>
  )
}

const WidgetIcon = ({ type }: { type: WidgetNode['type'] }) => {
  const Icon = { text: Type, image: ImageIcon, list: List, link: Link2 }[type]
  return <Icon className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden />
}

type MenuAction = 'up' | 'down' | 'indent' | 'outdent' | 'duplicate' | 'delete'

interface SectionMenuProps {
  sections: DraftSection[]
  section: DraftSection
  x: number
  y: number
  canMove: boolean
  canDelete: boolean
  canDuplicate: boolean
  onAction: (action: MenuAction) => void
  onClose: () => void
}

/** 섹션 메뉴 (… 버튼 · 우클릭) — 할 수 없는 동작은 잠근다 */
function SectionMenu({
  sections,
  section,
  x,
  y,
  canMove,
  canDelete,
  canDuplicate,
  onAction,
  onClose,
}: SectionMenuProps) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    ref.current?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus()
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) onClose()
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [onClose])

  const items: { action: MenuAction; label: string; enabled: boolean; danger?: boolean }[] = [
    { action: 'up', label: '위로 이동', enabled: canMove && moveBy(sections, section.id, -1) !== null },
    { action: 'down', label: '아래로 이동', enabled: canMove && moveBy(sections, section.id, 1) !== null },
    {
      action: 'indent',
      label: '안으로 들이기 (위 섹션의 하위로)',
      enabled: canMove && indent(sections, section.id) !== null,
    },
    {
      action: 'outdent',
      label: '밖으로 내기 (상위 밖으로)',
      enabled: canMove && outdent(sections, section.id) !== null,
    },
    { action: 'duplicate', label: '복제', enabled: canDuplicate },
    { action: 'delete', label: '삭제', enabled: canDelete, danger: true },
  ]

  return (
    <div
      ref={ref}
      role="menu"
      aria-label={`${section.label} 메뉴`}
      className="fixed z-50 w-56 rounded-lg border border-slate-200 bg-white py-1 shadow-lg"
      // 누른 위치에 띄운다 — 계산한 값 그대로
      style={{ top: y, left: x }}
    >
      {items.map(({ action, label, enabled, danger }) => (
        <button
          key={action}
          type="button"
          role="menuitem"
          disabled={!enabled}
          onClick={() => onAction(action)}
          className={`block w-full px-3 py-1.5 text-left text-sm disabled:cursor-not-allowed disabled:text-slate-300 ${
            danger ? 'text-rose-600 hover:bg-rose-50' : 'text-slate-700 hover:bg-slate-100'
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  )
}

const containsSelection = (node: SectionNode, selection: DesignSelection): boolean =>
  node.children.some((child) =>
    child.kind === 'widget'
      ? child.sectionId === selection.sectionId
      : child.section.id === selection.sectionId || containsSelection(child, selection),
  )
