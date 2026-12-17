import {
  DndContext,
  type DragEndEvent,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { useEffect, useMemo, useState } from 'react'
import dayjs from 'dayjs'
import { Link, useLocation, useNavigate } from 'react-router'
import { FileText, GripVertical, Lock, Paintbrush, Plus, RotateCcw } from 'lucide-react'
import { Button, Modal, toast } from '@cms/ui'
import { AddPageModal } from '@/components/pages/AddPageModal'
import { PageRowMenu } from '@/components/pages/PageRowMenu'
import { SiteLanguagesButton } from '@/components/pages/SiteLanguages'
import { useCanEdit } from '@/hooks/useCanEdit'
import {
  type Page,
  type PageLimits,
  useDeletePage,
  usePageUsage,
  usePages,
  useReorderPages,
  useRestorePage,
} from '@/hooks/usePages'
import {
  DEFAULT_LOCALE,
  LOCALE_LABELS,
  localeOf,
  useCreateTranslation,
  useSiteLocales,
} from '@/hooks/useSiteLocales'
import { pickErrorMessage } from '@/lib/errorMessages'
import {
  PAGES_NEW_PATH,
  adminPagePath,
  designPagePath,
  pagePath,
  treeOrder,
} from '@/lib/pageKey'
import { ACCESS_BADGE } from '@/lib/pageAccess'
import { PageTitle } from '@/components/layout/PageTitle'

type Tab = 'pages' | 'trash'
type OriginFilter = 'all' | 'TEMPLATE' | 'CUSTOM'
type StatusFilter = 'all' | 'public' | 'hidden' | 'changed'

const SELECT =
  'h-10 min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-700 sm:flex-none'

/** 트리 깊이 들여쓰기 — 인라인 스타일 대신 단계별 클래스 (T-267) */
const INDENT = ['', 'ml-6', 'ml-12', 'ml-16', 'ml-20', 'ml-24']
const indentOf = (depth: number) => INDENT[Math.min(depth, INDENT.length - 1)]

const PUBLISH_BADGE: Record<Page['publish_status'], [string, string] | null> = {
  published: ['발행됨', 'bg-emerald-50 text-emerald-700'],
  changed: ['발행 뒤 바뀜', 'bg-violet-50 text-violet-700'],
  unpublished: ['발행 취소', 'bg-slate-100 text-slate-600'],
  none: null,
}

/** 페이지 관리 (T-238 · T-267, 원본 PM-01) — 페이지 트리 · 검색 · 필터, 휴지통 */
export function PagesPage() {
  const navigate = useNavigate()
  // 하위 메뉴 [페이지 추가](/admin/pages/_new)로 들어오면 추가 창을 바로 연다 (T-338)
  const startAdding = useLocation().pathname === PAGES_NEW_PATH
  const canEdit = useCanEdit()
  const { data, isLoading, isError } = usePages()
  const [tab, setTab] = useState<Tab>('pages')
  const [query, setQuery] = useState('')
  const [origin, setOrigin] = useState<OriginFilter>('all')
  const [status, setStatus] = useState<StatusFilter>('all')
  const [adding, setAdding] = useState(false)
  const [copyFrom, setCopyFrom] = useState<Page | null>(null)
  const [deleting, setDeleting] = useState<Page | null>(null)
  const siteLocales = useSiteLocales().data
  const [locale, setLocale] = useState(DEFAULT_LOCALE)

  // 트리 순서 — 상위 바로 아래에 하위 (T-267)
  const pages = useMemo(() => treeOrder(data?.pages ?? []), [data])
  // 언어 탭 (T-284) — 켠 언어 · 언어 페이지가 남은 언어
  const localeTabs = useMemo(() => {
    const on = (siteLocales?.locales ?? []).filter((l) => l.is_on).map((l) => l.code)
    const present = pages.map(localeOf)
    const codes = Object.keys(LOCALE_LABELS).filter(
      (c) => c === DEFAULT_LOCALE || on.includes(c) || present.includes(c)
    )
    return codes.length > 1 ? codes : []
  }, [siteLocales, pages])
  const onLocales = (siteLocales?.enabled ? siteLocales.locales : [])
    .filter((l) => l.is_on && !l.is_default)
    .map((l) => l.code)
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return pages.filter(
      (p) =>
        (localeTabs.length === 0 || localeOf(p) === locale) &&
        (!q || p.title.toLowerCase().includes(q) || pagePath(p.page_key).includes(q)) &&
        (origin === 'all' || p.origin === origin) &&
        (status === 'all' ||
          (status === 'changed'
            ? p.publish_status === 'changed'
            : (status === 'public') === p.is_public))
    )
  }, [pages, query, origin, status, locale, localeTabs])
  const inLocale = pages.filter((p) => localeTabs.length === 0 || localeOf(p) === locale)
  const filtering = filtered.length !== inLocale.length
  const enabled = data?.enabled ?? false
  const editable = enabled && canEdit
  const customCount = pages.filter((p) => p.origin === 'CUSTOM').length

  const openAdd = (from: Page | null) => {
    setCopyFrom(from)
    setAdding(true)
  }

  // [페이지 추가] 메뉴 — 만들 수 있으면 창을 열고, 닫으면 목록 주소로 (T-338)
  const canAdd = Boolean(editable && data?.limits.can_create)
  useEffect(() => {
    if (startAdding && canAdd) setAdding(true)
  }, [startAdding, canAdd])
  const closeAdd = () => {
    setAdding(false)
    if (startAdding) navigate('/admin/pages', { replace: true })
  }

  return (
    <div className="space-y-6 p-6 md:p-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <PageTitle
          title="페이지 관리"
          description={`홈페이지의 페이지와 각 페이지의 섹션을 관리합니다.${enabled ? ' 필요한 페이지를 직접 추가할 수 있어요.' : ''}`}
        />
        <div className="flex flex-col items-start gap-2 sm:items-end">
          {editable && data && <AddBar limits={data.limits} onAdd={() => openAdd(null)} />}
          {siteLocales?.enabled && <SiteLanguagesButton locales={siteLocales} canEdit={canEdit} />}
        </div>
      </div>

      {enabled && (
        <div
          role="tablist"
          aria-label="페이지 보기"
          className="flex gap-1 border-b border-slate-200"
        >
          {(
            [
              ['pages', `페이지 ${pages.length}`],
              ['trash', `휴지통 ${data?.trash.length ?? 0}`],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={tab === value}
              onClick={() => setTab(value)}
              className={`-mb-px border-b-2 px-4 py-2 text-sm font-medium ${
                tab === value
                  ? 'border-blue-600 text-blue-700'
                  : 'border-transparent text-slate-500 hover:text-slate-700'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      {isLoading ? (
        <ul className="space-y-2">
          {[0, 1, 2].map((i) => (
            <li
              key={i}
              className="h-16 animate-pulse rounded-lg border border-slate-200 bg-white"
            />
          ))}
        </ul>
      ) : isError || !data ? (
        <div className="rounded-md border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          페이지 목록을 불러오지 못했습니다. 잠시 후 다시 시도해주세요.
        </div>
      ) : tab === 'trash' ? (
        <TrashList pages={data.trash} canRestore={editable} />
      ) : (
        <>
          {localeTabs.length > 0 && (
            <div role="tablist" aria-label="언어" className="flex flex-wrap gap-1">
              {localeTabs.map((code) => (
                <button
                  key={code}
                  type="button"
                  role="tab"
                  aria-selected={locale === code}
                  onClick={() => setLocale(code)}
                  className={`rounded-full px-3 py-1 text-sm ${
                    locale === code
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {LOCALE_LABELS[code]} {pages.filter((p) => localeOf(p) === code).length}
                </button>
              ))}
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            <input
              type="search"
              aria-label="페이지 검색"
              placeholder="페이지 이름 · 주소 검색"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm sm:w-auto sm:min-w-0 sm:max-w-xs sm:flex-1"
            />
            <select
              aria-label="구분"
              value={origin}
              onChange={(e) => setOrigin(e.target.value as OriginFilter)}
              className={SELECT}
            >
              <option value="all">전체 구분</option>
              <option value="TEMPLATE">기본 페이지</option>
              <option value="CUSTOM">직접 만든 페이지</option>
            </select>
            <select
              aria-label="공개 상태"
              value={status}
              onChange={(e) => setStatus(e.target.value as StatusFilter)}
              className={SELECT}
            >
              <option value="all">전체 상태</option>
              <option value="public">공개</option>
              <option value="hidden">숨김</option>
              <option value="changed">발행 뒤 바뀜</option>
            </select>
          </div>

          <PageList
            pages={filtered}
            allPages={pages}
            translatable={editable ? onLocales : []}
            sortable={editable && !filtering}
            canRename={enabled}
            onOpen={(page) => navigate(adminPagePath(page.page_key))}
            onCopy={editable && data.limits.can_create ? (page) => openAdd(page) : undefined}
            onDelete={editable ? setDeleting : undefined}
          />
          {filtering && filtered.length === 0 && (
            <p className="text-sm text-slate-500">조건에 맞는 페이지가 없어요.</p>
          )}
          {editable && customCount === 0 && !filtering && (
            <EmptyCustom canCreate={data.limits.can_create} onAdd={() => openAdd(null)} />
          )}
          {editable && filtering && (
            <p className="text-xs text-slate-400">
              검색 · 필터를 지우면 끌어서 순서를 바꿀 수 있어요.
            </p>
          )}
        </>
      )}

      {data && (
        <AddPageModal
          open={adding}
          pages={pages}
          copyFrom={copyFrom}
          onClose={closeAdd}
          onCreated={(page) => {
            setAdding(false)
            navigate(adminPagePath(page.page_key))
          }}
        />
      )}
      <DeletePageDialog
        page={deleting}
        childCount={
          deleting ? pages.filter((p) => p.page_key.startsWith(`${deleting.page_key}/`)).length : 0
        }
        onClose={() => setDeleting(null)}
      />
    </div>
  )
}

function AddBar({ limits, onAdd }: { limits: PageLimits; onAdd: () => void }) {
  const usage = limits.limit === null ? `${limits.used}개` : `${limits.used} / ${limits.limit}`
  return (
    <div className="flex flex-col items-start gap-1 sm:items-end">
      <div className="flex items-center gap-3">
        <span className="text-sm text-slate-500">직접 만든 페이지 {usage}</span>
        <Button type="button" onClick={onAdd} disabled={!limits.can_create}>
          <Plus className="mr-1 h-4 w-4" aria-hidden="true" />
          페이지 추가
        </Button>
      </div>
      {limits.reason && (
        <p className="flex items-center gap-1.5 text-xs text-slate-500" role="note">
          <Lock className="h-3.5 w-3.5" aria-hidden="true" />
          {limits.reason}
        </p>
      )}
    </div>
  )
}

function EmptyCustom({ canCreate, onAdd }: { canCreate: boolean; onAdd: () => void }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-slate-300 p-8 text-center">
      <FileText className="h-8 w-8 text-slate-300" aria-hidden="true" />
      <div>
        <p className="font-medium text-slate-900">아직 직접 만든 페이지가 없어요</p>
        <p className="mt-1 text-sm text-slate-500">
          이벤트 · 의료진 소개처럼 필요한 페이지를 추가해 보세요.
        </p>
      </div>
      {canCreate && (
        <Button type="button" variant="secondary" onClick={onAdd}>
          첫 페이지 만들기
        </Button>
      )}
    </div>
  )
}

interface PageListProps {
  pages: Page[]
  /** 순서 저장은 모든 페이지(다른 언어 포함)를 함께 보낸다 (T-284) */
  allPages: Page[]
  /** 언어 버전을 만들 수 있는 언어 (T-284) */
  translatable: string[]
  sortable: boolean
  /** 이름 · 주소 바꾸기(설정) 메뉴 — 페이지 직접 추가가 켜진 사업체만 */
  canRename: boolean
  onOpen: (page: Page) => void
  onCopy?: (page: Page) => void
  onDelete?: (page: Page) => void
}

function PageList({
  pages,
  allPages,
  translatable,
  sortable,
  canRename,
  onOpen,
  onCopy,
  onDelete,
}: PageListProps) {
  const reorder = useReorderPages()
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  )

  // 같은 상위 안에서만 — 다른 상위로 옮기기는 설정의 '상위 페이지' (T-267)
  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return
    const moving = pages.find((p) => p.id === active.id)
    const target = pages.find((p) => p.id === over.id)
    if (!moving || !target) return
    if ((moving.parent_key ?? '') !== (target.parent_key ?? '')) {
      toast.error(
        '같은 상위 페이지 안에서만 순서를 바꿀 수 있어요. 다른 상위로는 설정에서 옮겨 주세요.'
      )
      return
    }
    const siblings = pages.filter((p) => (p.parent_key ?? '') === (moving.parent_key ?? ''))
    const moved = arrayMove(
      siblings,
      siblings.findIndex((p) => p.id === moving.id),
      siblings.findIndex((p) => p.id === target.id)
    )
    // 형제 자리에 새 순서를 넣고 트리 순서 전체를 보낸다
    const order = new Map(moved.map((p, i) => [p.id, i]))
    const next = treeOrder(
      allPages.map((p) => (order.has(p.id) ? { ...p, display_order: order.get(p.id) ?? 0 } : p))
    )
    reorder.mutate(
      next.map((p) => p.id),
      { onError: () => toast.error('순서를 바꾸지 못했어요. 다시 시도해 주세요.') }
    )
  }

  // 표 (T-293, 원본 PM-01) — 페이지 · 주소 · 구분 · 상태 · 수정일 · 관리. 좁은 화면은 가로 스크롤
  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <table className="w-full min-w-[760px] text-sm" aria-label="페이지 목록">
          <thead className="bg-slate-50 text-left text-xs font-semibold text-slate-500">
            <tr>
              <th scope="col" className="px-3 py-2.5">
                페이지
              </th>
              <th scope="col" className="px-3 py-2.5">
                주소
              </th>
              <th scope="col" className="px-3 py-2.5">
                구분
              </th>
              <th scope="col" className="px-3 py-2.5">
                상태
              </th>
              <th scope="col" className="px-3 py-2.5">
                수정일
              </th>
              <th scope="col" className="px-3 py-2.5 text-right">
                관리
              </th>
            </tr>
          </thead>
          <SortableContext items={pages.map((p) => p.id)} strategy={verticalListSortingStrategy}>
            <tbody className="divide-y divide-slate-100">
              {pages.map((page) => (
                <PageRow
                  key={page.id}
                  page={page}
                  versions={localeOf(page) === DEFAULT_LOCALE ? versionsOf(page, allPages) : {}}
                  translatable={localeOf(page) === DEFAULT_LOCALE ? translatable : []}
                  sortable={sortable && page.page_key !== 'home'}
                  canRename={canRename}
                  onOpen={onOpen}
                  onCopy={onCopy}
                  onDelete={page.origin === 'CUSTOM' ? onDelete : undefined}
                />
              ))}
            </tbody>
          </SortableContext>
        </table>
      </div>
    </DndContext>
  )
}

/** 원문 페이지의 언어 버전 — 홈은 언어 홈(/en) */
const versionsOf = (page: Page, all: Page[]): Record<string, Page> =>
  Object.fromEntries(
    all
      .filter((p) =>
        page.page_key === 'home'
          ? localeOf(p) !== DEFAULT_LOCALE && p.page_key === p.locale
          : p.source_page_id === page.id
      )
      .map((p) => [localeOf(p), p])
  )

interface PageRowProps {
  page: Page
  versions: Record<string, Page>
  translatable: string[]
  sortable: boolean
  /** 이름 · 주소 바꾸기(설정) 메뉴 — 페이지 직접 추가가 켜진 사업체만 */
  canRename: boolean
  onOpen: (page: Page) => void
  onCopy?: (page: Page) => void
  onDelete?: (page: Page) => void
}

const BADGE = 'inline-block rounded px-1.5 py-0.5 text-[11px]'

function PageRow({
  page,
  versions,
  translatable,
  sortable,
  canRename,
  onOpen,
  onCopy,
  onDelete,
}: PageRowProps) {
  const canEditRow = useCanEdit()
  const translate = useCreateTranslation()
  const codes = [...new Set([...Object.keys(versions), ...translatable])].filter(
    (c) => c !== DEFAULT_LOCALE
  )
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: page.id,
    disabled: !sortable,
  })
  const style = { transform: CSS.Transform.toString(transform), transition }
  const publish = PUBLISH_BADGE[page.publish_status]
  return (
    <tr
      ref={setNodeRef}
      style={style}
      className={`align-top ${isDragging ? 'relative z-10 bg-white shadow-lg' : ''}`}
    >
      <td className="px-3 py-3">
        <div className={`flex items-start gap-2 ${indentOf(page.depth)}`} data-testid="page-cell">
          {sortable ? (
            <button
              type="button"
              className="mt-0.5 cursor-grab text-slate-400 hover:text-slate-600"
              aria-label={`${page.title} 순서 바꾸기`}
              {...attributes}
              {...listeners}
            >
              <GripVertical className="h-4 w-4" />
            </button>
          ) : (
            <span className="w-4 shrink-0" aria-hidden="true" />
          )}
          <div className="min-w-0">
            <Link
              to={adminPagePath(page.page_key)}
              className="font-medium text-slate-900 hover:text-blue-700"
            >
              {page.depth > 0 && <span className="mr-1 text-slate-400">└</span>}
              {page.title}
            </Link>
            <p className="mt-0.5 text-xs text-slate-500">
              섹션 {page.section_count}개
              {page.origin === 'CUSTOM' && (page.show_in_menu ? ' · 메뉴 표시' : ' · 메뉴에 없음')}
            </p>
            {codes.length > 0 && (
              <ul className="mt-1.5 flex flex-wrap gap-1.5" aria-label={`${page.title} 언어 버전`}>
                {codes.map((code) => {
                  const version = versions[code]
                  return (
                    <li key={code}>
                      {version ? (
                        <Link
                          to={adminPagePath(version.page_key)}
                          className={`rounded px-1.5 py-0.5 text-[11px] ${
                            version.is_public
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {LOCALE_LABELS[code]}
                          {version.is_public ? '' : ' (숨김)'}
                        </Link>
                      ) : page.page_key === 'home' ? null : (
                        <button
                          type="button"
                          disabled={translate.isPending}
                          onClick={() =>
                            translate.mutate(
                              { pageId: page.id, locale: code },
                              {
                                onSuccess: (created) =>
                                  toast.success(
                                    `${LOCALE_LABELS[code]} 버전을 숨김으로 만들었어요: ${pagePath(created.page_key)}`
                                  ),
                                onError: (err) =>
                                  toast.error(
                                    pickErrorMessage(err, '언어 버전을 만들지 못했어요.')
                                  ),
                              }
                            )
                          }
                          className="rounded border border-dashed border-slate-300 px-1.5 py-0.5 text-[11px] text-slate-500 hover:border-blue-400 hover:text-blue-700"
                        >
                          + {LOCALE_LABELS[code]}
                        </button>
                      )}
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        </div>
      </td>
      <td className="whitespace-nowrap px-3 py-3 font-mono text-xs text-slate-600">
        {pagePath(page.page_key)}
      </td>
      <td className="px-3 py-3">
        <span
          className={`${BADGE} ${
            page.origin === 'CUSTOM' ? 'bg-blue-50 text-blue-700' : 'bg-slate-100 text-slate-600'
          }`}
        >
          {page.origin === 'CUSTOM' ? '직접' : '기본'}
        </span>
      </td>
      <td className="px-3 py-3">
        <div className="flex flex-wrap gap-1">
          <span
            className={`${BADGE} ${
              page.is_public ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
            }`}
          >
            {page.is_public ? '공개' : '숨김'}
          </span>
          {page.access_level && page.access_level !== 'PUBLIC' && (
            <span className={`${BADGE} bg-violet-50 text-violet-700`}>
              {ACCESS_BADGE[page.access_level]}
            </span>
          )}
          {publish && <span className={`${BADGE} ${publish[1]}`}>{publish[0]}</span>}
        </div>
      </td>
      <td className="whitespace-nowrap px-3 py-3 text-xs text-slate-500">
        {dayjs(page.updated_at).format('YYYY.MM.DD')}
        {page.updated_by_email && (
          <span className="block text-[11px] text-slate-400">{page.updated_by_email}</span>
        )}
      </td>
      <td className="px-3 py-3">
        <div className="flex items-center justify-end gap-1">
          <Button type="button" size="sm" variant="secondary" onClick={() => onOpen(page)}>
            편집
          </Button>
          {/* 디자인 편집을 한 번에 (T-338) — [⋯] 메뉴 안에도 그대로 */}
          {canEditRow && (
            <Link
              to={designPagePath(page.page_key)}
              aria-label={`${page.title} 디자인 편집`}
              title="디자인 편집"
              className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 max-sm:px-2"
            >
              <Paintbrush className="h-3.5 w-3.5" aria-hidden />
              <span className="max-sm:sr-only">디자인</span>
            </Link>
          )}
          <PageRowMenu page={page} canRename={canRename} onCopy={onCopy} onDelete={onDelete} />
        </div>
      </td>
    </tr>
  )
}

function TrashList({ pages, canRestore }: { pages: Page[]; canRestore: boolean }) {
  const restore = useRestorePage()
  if (pages.length === 0) {
    return (
      <div className="flex h-32 items-center justify-center rounded-lg border border-dashed border-slate-200 text-sm text-slate-400">
        휴지통이 비어 있어요.
      </div>
    )
  }
  return (
    <ul className="space-y-2" aria-label="휴지통">
      {pages.map((page) => (
        <li
          key={page.id}
          className="flex flex-wrap items-center gap-3 rounded-lg border border-slate-200 bg-white p-3"
        >
          <div className="min-w-0 flex-1">
            <p className="font-medium text-slate-700">{page.title}</p>
            <p className="text-xs text-slate-500">
              {pagePath(page.page_key)} · 섹션 {page.section_count}개 함께 보관 중
            </p>
          </div>
          {canRestore && (
            <Button
              type="button"
              size="sm"
              variant="secondary"
              loading={restore.isPending && restore.variables === page.id}
              onClick={() =>
                restore.mutate(page.id, {
                  onSuccess: () => toast.success(`'${page.title}' 페이지를 되살렸어요.`),
                  onError: (err) =>
                    toast.error(pickErrorMessage(err, '페이지를 되살리지 못했어요.')),
                })
              }
            >
              <RotateCcw className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
              복구
            </Button>
          )}
        </li>
      ))}
    </ul>
  )
}

function DeletePageDialog({
  page,
  childCount,
  onClose,
}: {
  page: Page | null
  childCount: number
  onClose: () => void
}) {
  const remove = useDeletePage()
  const usage = usePageUsage(page?.id ?? null).data
  return (
    <Modal open={page !== null} onClose={onClose} title="페이지를 휴지통으로 옮길까요?" size="sm">
      {page && (
        <div className="space-y-4">
          <p className="text-sm text-slate-600">
            <strong className="text-slate-900">{page.title}</strong> 페이지와 섹션{' '}
            {page.section_count}개가 휴지통으로 옮겨지고, 홈페이지 메뉴와 주소(
            {pagePath(page.page_key)})에서 바로 사라져요. 30일 동안 휴지통에서 되살릴 수 있어요.
          </p>
          {childCount > 0 && (
            <p className="rounded-md bg-amber-50 p-3 text-sm text-amber-800" role="alert">
              하위 페이지 {childCount}개도 함께 휴지통으로 옮겨져요. 되살릴 때도 함께 돌아와요.
            </p>
          )}
          {usage && (usage.menu.length > 0 || usage.sections.length > 0) && (
            <div className="rounded-md bg-amber-50 p-3 text-sm text-amber-800" role="note">
              <p className="font-medium">이 페이지로 연결된 곳이 있어요</p>
              <ul className="mt-1 list-disc space-y-0.5 pl-5">
                {usage.menu.map((label) => (
                  <li key={`m-${label}`}>메뉴 '{label}' — 홈페이지 메뉴에서 빠져요</li>
                ))}
                {usage.sections.map((s) => (
                  <li key={s.id}>
                    {s.page_key === 'home' ? '홈' : s.page_key} 페이지의 '{s.label}' 섹션 링크 —
                    눌러도 열리지 않아요
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={onClose}>
              취소
            </Button>
            <Button
              type="button"
              variant="danger"
              loading={remove.isPending}
              onClick={() =>
                remove.mutate(page.id, {
                  onSuccess: () => {
                    toast.success(`'${page.title}' 페이지를 휴지통으로 옮겼어요.`)
                    onClose()
                  },
                  onError: (err) => toast.error(pickErrorMessage(err, '페이지를 옮기지 못했어요.')),
                })
              }
            >
              휴지통으로
            </Button>
          </div>
        </div>
      )}
    </Modal>
  )
}
