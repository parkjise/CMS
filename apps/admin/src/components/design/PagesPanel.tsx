import { useEffect, useRef, useState } from 'react'
import { ChromeAreaList } from './ChromeAreaList'
import { Link, useNavigate } from 'react-router'
import {
  DndContext,
  type DragEndEvent,
  type DragMoveEvent,
  PointerSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import type { MenuNode, SiteMenu } from '@cms/types'
import {
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Folder,
  Home,
  LayoutList,
  MoreHorizontal,
  Plus,
  ArrowUpRight,
  List,
  ListTree,
  Settings,
} from 'lucide-react'
import { toast } from '@cms/ui'
import { useCanEdit } from '@/hooks/useCanEdit'
import { HOME_PAGE, type Page, useCreatePage, usePages } from '@/hooks/usePages'
import { useStudioMenu } from '@/hooks/useStudioMenu'
import { pickErrorMessage } from '@/lib/errorMessages'
import {
  type DropPlace,
  MENU_LABEL_MAX,
  addPageNode,
  dropPlace,
  freePageKey,
  flatten,
  indentNode,
  outdentNode,
  pageTargets,
  placeNode,
  removeNode,
  shiftNode,
  updateNode,
} from '@/lib/menuTree'
import { designPagePath, pagePath } from '@/lib/pageKey'
import { useDesignStore } from '@/stores/designStore'

const ROW =
  'group flex h-8 min-w-0 items-center gap-1.5 rounded-md pr-1 text-[13px] text-slate-700 hover:bg-[#f2f3f7]'
const ICON_BUTTON =
  'inline-flex h-6 w-6 shrink-0 items-center justify-center rounded text-slate-400 hover:bg-slate-200 hover:text-slate-700 disabled:opacity-40'
// 깊이마다 들여쓰기 — Tailwind 가 읽을 수 있게 클래스 이름을 그대로 적는다
const INDENT = ['pl-2', 'pl-6', 'pl-10']
const indentClass = (depth: number) => INDENT[Math.min(depth - 1, INDENT.length - 1)]

type RowAction = 'rename' | 'up' | 'down' | 'indent' | 'outdent' | 'toggle' | 'remove'

/**
 * 스튜디오 왼쪽 [페이지] 패널 (T-377, 목업 `studio.html` 페이지 탭 · 기획 3장) — 홈페이지 상단 메뉴 그대로.
 * 누르면 그 페이지를 열고, 끌어서 순서를 바꾸고, 다른 메뉴 가운데에 놓으면 그 하위 메뉴가 된다.
 * 이름은 두 번 눌러 바꾸고, 눈 아이콘은 메뉴에서 숨기기. 바꾸면 바로 저장된다 ([메뉴 관리]와 같은 트리).
 * 메뉴에 없는 페이지는 아래에 흐리게 — 눈을 누르면 메뉴에 넣는다.
 */
export function PagesPanel({ currentKey }: { currentKey: string }) {
  const navigate = useNavigate()
  const canEdit = useCanEdit()
  const pages = usePages()
  const create = useCreatePage()
  const { menu, isLoading, isError, commit, saving } = useStudioMenu()
  const [renaming, setRenaming] = useState<string | null>(null)
  const [menuFor, setMenuFor] = useState<{ id: string; x: number; y: number } | null>(null)
  const [drop, setDrop] = useState<{ id: string; place: DropPlace } | null>(null)
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }))

  if (isLoading || pages.isLoading) {
    return (
      <div className="m-3 h-40 animate-pulse rounded-lg bg-slate-100" aria-label="불러오는 중" />
    )
  }
  if (isError || !menu || !pages.data) {
    return <p className="m-3 text-sm text-rose-600">메뉴를 불러오지 못했어요.</p>
  }

  const list = pages.data.pages.filter((p) => !p.source_page_id)
  const byKey = new Map(list.map((p) => [p.page_key, p]))
  const home = byKey.get(HOME_PAGE)
  const nodes = menu.nodes
  const rows = flatten(nodes)
  const inMenu = pageTargets(nodes)
  const outside = list.filter((p) => p.page_key !== HOME_PAGE && !inMenu.has(p.page_key))
  const editable = canEdit && !saving
  const canAdd = canEdit && pages.data.enabled && pages.data.limits.can_create
  const count = list.length

  const open = (key: string) => {
    if (key !== currentKey) navigate(designPagePath(key))
  }

  const addPage = () => {
    if (!canAdd || create.isPending) return
    const key = freePageKey(list)
    create.mutate(
      { title: '새 페이지', page_key: key, show_in_menu: true },
      {
        onSuccess: (page) => {
          // 트리를 저장해 둔 사업체는 새 페이지를 직접 넣어야 메뉴에 보인다
          if (menu.saved) commit(addPageNode(nodes, page.page_key, page.title, null))
          toast.success('새 페이지를 만들었어요 · 이름을 두 번 눌러 바꾸세요')
          navigate(designPagePath(page.page_key))
        },
        onError: (err) => toast.error(pickErrorMessage(err, '페이지를 만들지 못했어요.')),
      }
    )
  }

  const toggle = (node: MenuNode) =>
    commit(
      updateNode(nodes, node.id, { visible: !node.visible }),
      node.visible ? '메뉴에서 숨겼어요' : '메뉴에 보여요'
    )

  const run = (action: RowAction, node: MenuNode) => {
    setMenuFor(null)
    const max = menu.max_depth
    if (action === 'rename') setRenaming(node.id)
    if (action === 'toggle') toggle(node)
    if (action === 'up') commit(shiftNode(nodes, node.id, -1))
    if (action === 'down') commit(shiftNode(nodes, node.id, 1))
    if (action === 'indent')
      commit(indentNode(nodes, node.id, max), `'${node.label}' 메뉴를 하위 메뉴로 넣었어요`)
    if (action === 'outdent')
      commit(outdentNode(nodes, node.id, max), `'${node.label}' 메뉴를 위 단계로 꺼냈어요`)
    if (action === 'remove')
      commit(
        removeNode(nodes, node.id, true),
        `'${node.label}' 메뉴를 뺐어요 · 페이지는 그대로예요`
      )
  }

  const rename = (node: MenuNode, label: string) => {
    setRenaming(null)
    const next = label.trim().slice(0, MENU_LABEL_MAX)
    if (next && next !== node.label)
      commit(updateNode(nodes, node.id, { label: next }), '메뉴 이름을 바꿨어요')
  }

  const placeOf = (
    event: DragMoveEvent | DragEndEvent
  ): { id: string; place: DropPlace } | null => {
    const { active, over } = event
    const moving = active.rect.current.translated
    if (!over || !moving || over.id === active.id) return null
    return {
      id: String(over.id),
      place: dropPlace(moving.top + moving.height / 2, over.rect.top, over.rect.height),
    }
  }

  const handleDragEnd = (event: DragEndEvent) => {
    setDrop(null)
    const target = placeOf(event)
    if (!target) return
    const next = placeNode(nodes, String(event.active.id), target.id, target.place, menu.max_depth)
    if (!next) {
      if (target.place === 'inside') toast.error(`메뉴는 ${menu.max_depth}단계까지 만들 수 있어요.`)
      return
    }
    const parent = flatten(nodes).find((f) => f.node.id === target.id)?.node
    commit(
      next,
      target.place === 'inside' && parent ? `'${parent.label}' 하위 메뉴로 넣었어요` : undefined
    )
  }

  return (
    <div className="flex min-h-full flex-col px-1.5 pb-3">
      <ChromeAreaList />
      <div className="flex h-8 items-center px-2.5 text-xs font-semibold text-slate-500">
        <span className="flex-1">{count}개 페이지</span>
        {canAdd && (
          <button
            type="button"
            onClick={addPage}
            disabled={create.isPending}
            className={ICON_BUTTON}
            aria-label="페이지 추가"
            title="페이지 추가"
          >
            <Plus className="h-4 w-4" aria-hidden />
          </button>
        )}
      </div>
      <ul role="tree" aria-label="페이지와 메뉴" className="space-y-px">
        {home && (
          <li
            role="treeitem"
            aria-selected={currentKey === HOME_PAGE}
            className={`${ROW} pl-2 ${currentKey === HOME_PAGE ? 'bg-[#e5f4ff] font-medium text-[#005fb0]' : ''}`}
          >
            <button
              type="button"
              onClick={() => open(HOME_PAGE)}
              className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
            >
              <Home className="h-4 w-4 shrink-0" aria-hidden />
              <span className="flex-1 truncate text-left">{home.title}</span>
              <span className="shrink-0 text-[11px] text-slate-400">/</span>
            </button>
            <SettingsButton page={home} current={currentKey === HOME_PAGE} />
          </li>
        )}
        <DndContext
          sensors={sensors}
          onDragMove={(e) => setDrop(placeOf(e))}
          onDragCancel={() => setDrop(null)}
          onDragEnd={handleDragEnd}
        >
          {rows.map(({ node, depth }) => (
            <MenuRow
              key={node.id}
              node={node}
              depth={depth}
              page={node.type === 'page' && node.target ? byKey.get(node.target) : undefined}
              menu={menu}
              current={node.type === 'page' && node.target === currentKey}
              editable={editable}
              renaming={renaming === node.id}
              drop={drop?.id === node.id ? drop.place : null}
              onOpen={open}
              onToggle={() => toggle(node)}
              onRenameStart={() => editable && setRenaming(node.id)}
              onRename={(label) => rename(node, label)}
              onRenameCancel={() => setRenaming(null)}
              onMenu={(x, y) => setMenuFor({ id: node.id, x, y })}
            />
          ))}
        </DndContext>
      </ul>
      {outside.length > 0 && (
        <>
          <p className="mt-3 px-2.5 pb-1 text-xs font-semibold text-slate-500">
            메뉴에 없는 페이지
          </p>
          <ul aria-label="메뉴에 없는 페이지" className="space-y-px">
            {outside.map((page) => (
              <li key={page.id} className={`${ROW} pl-2 text-slate-400`}>
                <button
                  type="button"
                  onClick={() => open(page.page_key)}
                  className={`flex min-w-0 flex-1 items-center gap-1.5 text-left ${
                    page.page_key === currentKey ? 'font-medium text-[#005fb0]' : ''
                  }`}
                >
                  <FileText className="h-4 w-4 shrink-0" aria-hidden />
                  <span className="flex-1 truncate">{page.title}</span>
                  <span className="max-w-[40%] shrink-0 truncate text-[11px]">
                    {pagePath(page.page_key)}
                  </span>
                </button>
                {editable && (
                  <button
                    type="button"
                    className={`${ICON_BUTTON} text-slate-500`}
                    aria-label={`${page.title} 메뉴에 보이기`}
                    title="메뉴에 보이기"
                    onClick={() =>
                      commit(
                        addPageNode(nodes, page.page_key, page.title, page.parent_key),
                        '메뉴에 보여요'
                      )
                    }
                  >
                    <EyeOff className="h-3.5 w-3.5" aria-hidden />
                  </button>
                )}
                <SettingsButton page={page} current={page.page_key === currentKey} />
              </li>
            ))}
          </ul>
        </>
      )}
      <p className="mx-1 mt-3 rounded-lg bg-[#f5f6f8] p-2.5 text-xs leading-relaxed text-slate-600">
        {canEdit
          ? '이름을 두 번 눌러 바꾸고, 끌어서 메뉴 순서를 바꿔요. 다른 메뉴 가운데에 놓으면 그 아래 하위 메뉴가 돼요. 눈 아이콘은 메뉴에서 숨기기예요. 바꾸면 바로 홈페이지 메뉴에 반영돼요.'
          : '보기 전용 계정은 메뉴를 바꿀 수 없어요. 페이지를 누르면 열려요.'}
      </p>
      {menuFor && (
        <RowMenu
          menu={menu}
          node={flatten(nodes).find((f) => f.node.id === menuFor.id)?.node ?? null}
          x={menuFor.x}
          y={menuFor.y}
          onAction={run}
          onClose={() => setMenuFor(null)}
        />
      )}
      {/* 왼쪽 메뉴에서 빠진 화면 (T-383) — 휴지통 · 언어 버전 · 외부 링크 · 묶음 메뉴는 아직 여기에만 */}
      <div className="mt-auto space-y-1 px-1 pt-4">
        <Link
          to="/admin/pages"
          target="_blank"
          className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs text-slate-600 hover:bg-[#f5f6f8]"
        >
          <List className="h-4 w-4 shrink-0" aria-hidden />
          <span className="flex-1">전체 페이지 목록 · 휴지통 · 언어 버전</span>
          <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden />
        </Link>
        <Link
          to="/admin/site/menu"
          target="_blank"
          className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs text-slate-600 hover:bg-[#f5f6f8]"
        >
          <ListTree className="h-4 w-4 shrink-0" aria-hidden />
          <span className="flex-1">메뉴 자세히 (외부 링크 · 묶음)</span>
          <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden />
        </Link>
      </div>
    </div>
  )
}

interface MenuRowProps {
  node: MenuNode
  depth: number
  page: Page | undefined
  menu: SiteMenu
  current: boolean
  editable: boolean
  renaming: boolean
  drop: DropPlace | null
  onOpen: (key: string) => void
  onToggle: () => void
  onRenameStart: () => void
  onRename: (label: string) => void
  onRenameCancel: () => void
  onMenu: (x: number, y: number) => void
}

/**
 * ⚙ 페이지 설정 (T-405c — 오른쪽 [페이지] 탭에서 옮김) — 줄에 마우스를 올리거나 고른 줄에서 보인다.
 * 누르면 왼쪽 패널 옆에 그 페이지 설정 창이 뜬다.
 */
function SettingsButton({ page, current }: { page: Page; current: boolean }) {
  const openFor = useDesignStore((s) => s.setPageSettingsFor)
  const on = useDesignStore((s) => s.pageSettingsFor === page.page_key)
  return (
    <button
      type="button"
      className={`${ICON_BUTTON} ${on || current ? '' : 'opacity-0 group-hover:opacity-100 focus:opacity-100'} ${
        on ? 'bg-white text-[#0d99ff]' : 'text-slate-500'
      }`}
      aria-label={`${page.title} 페이지 설정`}
      aria-pressed={on}
      title="페이지 설정"
      onClick={(e) => {
        e.stopPropagation()
        openFor(on ? null : page.page_key)
      }}
    >
      <Settings className="h-3.5 w-3.5" aria-hidden />
    </button>
  )
}

const TYPE_META: Record<string, string> = { board: '게시판', url: '외부 링크', group: '묶음' }

function MenuRow({
  node,
  depth,
  page,
  menu,
  current,
  editable,
  renaming,
  drop,
  onOpen,
  onToggle,
  onRenameStart,
  onRename,
  onRenameCancel,
  onMenu,
}: MenuRowProps) {
  const drag = useDraggable({ id: node.id, disabled: !editable || renaming })
  const dropZone = useDroppable({ id: node.id, disabled: !editable })
  const Icon =
    node.type === 'page'
      ? FileText
      : node.type === 'group'
        ? Folder
        : node.type === 'url'
          ? ExternalLink
          : LayoutList
  const meta =
    node.type === 'page'
      ? page
        ? pagePath(page.page_key)
        : (menu.pages.find((p) => p.key === node.target)?.label ?? '')
      : TYPE_META[node.type]
  const dropClass =
    drop === 'inside'
      ? 'ring-2 ring-inset ring-[#0d99ff] bg-[#e5f4ff]'
      : drop === 'before'
        ? 'shadow-[inset_0_2px_0_#0d99ff]'
        : drop === 'after'
          ? 'shadow-[inset_0_-2px_0_#0d99ff]'
          : ''
  return (
    <li
      {...drag.attributes}
      {...drag.listeners}
      role="treeitem"
      aria-selected={current}
      aria-level={depth}
      aria-roledescription={undefined}
      ref={(el) => {
        drag.setNodeRef(el)
        dropZone.setNodeRef(el)
      }}
      className={`${ROW} ${indentClass(depth)} ${current ? 'bg-[#e5f4ff] font-medium text-[#005fb0]' : ''} ${
        node.visible ? '' : 'text-slate-400'
      } ${drag.isDragging ? 'opacity-40' : ''} ${dropClass}`}
      onContextMenu={(e) => {
        if (!editable) return
        e.preventDefault()
        onMenu(e.clientX, e.clientY)
      }}
      // 끌기 손잡이는 줄 전체 — 키보드 사용자는 [⋯] 메뉴로 옮긴다
      tabIndex={-1}
    >
      {renaming ? (
        <RenameInput label={node.label} onDone={onRename} onCancel={onRenameCancel} />
      ) : (
        <button
          type="button"
          className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
          onClick={() => page && onOpen(page.page_key)}
          onDoubleClick={onRenameStart}
          title={editable ? '두 번 눌러 이름 바꾸기' : undefined}
        >
          <Icon className="h-4 w-4 shrink-0" aria-hidden />
          <span className="flex-1 truncate">{node.label}</span>
          <span className="max-w-[40%] shrink-0 truncate text-[11px] font-normal text-slate-400">
            {meta}
          </span>
        </button>
      )}
      {editable && !renaming && (
        <>
          <button
            type="button"
            className={`${ICON_BUTTON} ${node.visible ? 'opacity-0 group-hover:opacity-100 focus:opacity-100' : ''}`}
            aria-label={`${node.label} ${node.visible ? '메뉴에서 숨기기' : '메뉴에 보이기'}`}
            title={node.visible ? '메뉴에서 숨기기' : '메뉴에 보이기'}
            onClick={onToggle}
          >
            {node.visible ? (
              <Eye className="h-3.5 w-3.5" aria-hidden />
            ) : (
              <EyeOff className="h-3.5 w-3.5" aria-hidden />
            )}
          </button>
          <button
            type="button"
            className={`${ICON_BUTTON} opacity-0 group-hover:opacity-100 focus:opacity-100`}
            aria-label={`${node.label} 메뉴`}
            onClick={(e) => {
              const rect = e.currentTarget.getBoundingClientRect()
              onMenu(rect.left, rect.bottom + 4)
            }}
          >
            <MoreHorizontal className="h-3.5 w-3.5" aria-hidden />
          </button>
        </>
      )}
      {/* ⚙ 는 맨 오른쪽 (목업) */}
      {page && !renaming && <SettingsButton page={page} current={current} />}
    </li>
  )
}

function RenameInput({
  label,
  onDone,
  onCancel,
}: {
  label: string
  onDone: (label: string) => void
  onCancel: () => void
}) {
  const [value, setValue] = useState(label)
  const cancelled = useRef(false)
  return (
    <input
      autoFocus
      aria-label="메뉴 이름"
      value={value}
      maxLength={MENU_LABEL_MAX}
      onChange={(e) => setValue(e.target.value)}
      onFocus={(e) => e.currentTarget.select()}
      onPointerDown={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        e.stopPropagation()
        if (e.key === 'Enter') e.currentTarget.blur()
        if (e.key === 'Escape') {
          cancelled.current = true
          onCancel()
        }
      }}
      onBlur={() => {
        if (!cancelled.current) onDone(value)
      }}
      className="h-6 min-w-0 flex-1 rounded border border-[#0d99ff] bg-white px-1.5 text-[13px] text-slate-900 outline-none"
    />
  )
}

interface RowMenuProps {
  menu: SiteMenu
  node: MenuNode | null
  x: number
  y: number
  onAction: (action: RowAction, node: MenuNode) => void
  onClose: () => void
}

function RowMenu({ menu, node, x, y, onAction, onClose }: RowMenuProps) {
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
  if (!node) return null
  const nodes = menu.nodes
  const items: { action: RowAction; label: string; enabled: boolean; danger?: boolean }[] = [
    { action: 'rename', label: '이름 바꾸기', enabled: true },
    { action: 'up', label: '위로', enabled: shiftNode(nodes, node.id, -1) !== null },
    { action: 'down', label: '아래로', enabled: shiftNode(nodes, node.id, 1) !== null },
    {
      action: 'indent',
      label: '위 메뉴의 하위 메뉴로 넣기',
      enabled: indentNode(nodes, node.id, menu.max_depth) !== null,
    },
    {
      action: 'outdent',
      label: '하위 메뉴에서 꺼내기',
      enabled: outdentNode(nodes, node.id, menu.max_depth) !== null,
    },
    { action: 'toggle', label: node.visible ? '메뉴에서 숨기기' : '메뉴에 보이기', enabled: true },
    { action: 'remove', label: '메뉴에서 빼기 (페이지는 그대로)', enabled: true, danger: true },
  ]
  return (
    <div
      ref={ref}
      role="menu"
      aria-label={`${node.label} 메뉴`}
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
          onClick={() => onAction(action, node)}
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
