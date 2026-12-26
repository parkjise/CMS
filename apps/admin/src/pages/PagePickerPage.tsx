import { useState } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router'
import {
  ChevronRight,
  History,
  LayoutGrid,
  List,
  Paintbrush,
  Search,
  type LucideIcon,
} from 'lucide-react'
import dayjs from 'dayjs'
import { PageTitle } from '@/components/layout/PageTitle'
import { type Page, usePages } from '@/hooks/usePages'
import { adminPagePath, designPagePath, lastPageKey, pagePath, treeOrder } from '@/lib/pageKey'
import { PUBLISH_LABEL } from '@/lib/publishStatus'

interface PagePickerProps {
  kind: 'design' | 'versions'
}

type PickerView = 'list' | 'card'

/** 하위 페이지 들여쓰기 */
const INDENT = ['pl-4', 'pl-9', 'pl-14'] as const

/** 고른 보기 — 이 브라우저에 기억 (T-341) */
const VIEW_KEY = 'cms-admin-page-picker-view'

const readView = (): PickerView => {
  try {
    return localStorage.getItem(VIEW_KEY) === 'card' ? 'card' : 'list'
  } catch {
    return 'list'
  }
}

const saveView = (view: PickerView) => {
  try {
    localStorage.setItem(VIEW_KEY, view)
  } catch {
    // 저장소를 못 쓰면 이번만
  }
}

const VIEWS: { key: PickerView; label: string; icon: LucideIcon }[] = [
  { key: 'list', label: '목록형', icon: List },
  { key: 'card', label: '카드형', icon: LayoutGrid },
]

const COPY = {
  design: {
    title: '디자인 편집',
    description:
      '디자인을 고칠 페이지를 고르세요. 편집기 안에서도 위쪽 페이지 선택 칸으로 옮길 수 있어요.',
    suffix: '/design',
    action: '디자인 편집',
    icon: Paintbrush,
  },
  versions: {
    title: '버전 관리',
    description: '버전을 비교하거나 되돌릴 페이지를 고르세요.',
    suffix: '/versions',
    action: '버전 보기',
    icon: History,
  },
} as const

interface ItemProps {
  page: Page
  to: string
  icon: LucideIcon
  recent: boolean
}

const Badges = ({ page, recent }: { page: Page; recent: boolean }) => (
  <>
    {recent && <span className="rounded bg-blue-50 px-1.5 py-0.5 text-xs text-blue-700">최근</span>}
    <span className="rounded bg-slate-100 px-1.5 py-0.5 text-xs text-slate-600">
      {PUBLISH_LABEL[page.publish_status]}
    </span>
  </>
)

const ListItem = ({ page, to, icon: Icon, recent }: ItemProps) => (
  <li>
    <Link
      to={to}
      className={`flex items-center gap-3 py-3 pr-4 text-sm hover:bg-slate-50 ${INDENT[Math.min(page.depth ?? 0, 2)]}`}
    >
      {/* 아이콘은 맨 위 페이지에만 — 하위는 └ 로 (T-344, 2026-12-17 사용자 요청) */}
      {(page.depth ?? 0) > 0 ? (
        <span className="w-4 shrink-0 text-center text-slate-300" aria-hidden>
          └
        </span>
      ) : (
        <Icon className="h-4 w-4 shrink-0 text-slate-400" aria-hidden />
      )}
      <span className="min-w-0 flex-1">
        <span className={(page.depth ?? 0) > 0 ? 'text-slate-800' : 'font-medium text-slate-900'}>
          {page.title}
        </span>
        <span className="ml-2 text-xs text-slate-500">{pagePath(page.page_key)}</span>
      </span>
      <Badges page={page} recent={recent} />
      <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" aria-hidden />
    </Link>
  </li>
)

/** 카드 하나 = 맨 위 페이지 하나, 그 아래 하위 페이지를 카드 안에 (T-344) */
interface PageGroup {
  root: Page
  children: Page[]
}

/** 트리 순서 목록을 맨 위 페이지별로 묶는다 — 하위의 하위도 같은 카드 안 */
const groupByRoot = (ordered: Page[]): PageGroup[] => {
  const keys = new Set(ordered.map((p) => p.page_key))
  const groups: PageGroup[] = []
  for (const page of ordered) {
    const isRoot = !page.parent_key || !keys.has(page.parent_key)
    if (isRoot || groups.length === 0) groups.push({ root: page, children: [] })
    else groups[groups.length - 1].children.push(page)
  }
  return groups
}

/** 카드 안 하위 들여쓰기 — 하위의 하위는 한 칸 더 */
const CHILD_INDENT = ['pl-3', 'pl-3', 'pl-7', 'pl-11'] as const

interface GroupCardProps {
  group: PageGroup
  toOf: (page: Page) => string
  icon: LucideIcon
  recentKey: string | null
  action: string
}

const GroupCard = ({ group, toOf, icon: Icon, recentKey, action }: GroupCardProps) => {
  const { root, children } = group
  const recent = root.page_key === recentKey || children.some((c) => c.page_key === recentKey)
  return (
    <li
      className={`flex h-64 flex-col overflow-hidden rounded-xl border bg-white transition hover:shadow-sm ${
        recent ? 'border-blue-200 ring-1 ring-blue-100' : 'border-slate-200'
      }`}
    >
      {/* 카드 높이는 모두 같게, 하위가 많으면 카드 안에서 스크롤. 맨 위 페이지 — 아이콘은 오른쪽 위에 작게 (T-344, 2026-12-17 사용자 요청) */}
      <Link
        to={toOf(root)}
        aria-label={`${root.title} ${action}`}
        className="group flex shrink-0 items-start gap-3 p-4 hover:bg-slate-50"
      >
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-1.5">
            <span className="truncate font-semibold text-slate-900">{root.title}</span>
            <Badges page={root} recent={root.page_key === recentKey} />
          </span>
          <span className="mt-0.5 block truncate text-xs text-slate-500">
            {pagePath(root.page_key)} · 섹션 {root.section_count}개 ·{' '}
            {dayjs(root.updated_at).format('YYYY.MM.DD')}
          </span>
        </span>
        <span
          className="grid h-7 w-7 shrink-0 place-items-center rounded-md bg-blue-50 text-blue-600 group-hover:bg-blue-100"
          aria-hidden
        >
          <Icon className="h-3.5 w-3.5" />
        </span>
      </Link>
      {children.length > 0 && (
        <ul
          aria-label={`${root.title} 하위 페이지`}
          className="min-h-0 flex-1 divide-y divide-slate-100 overflow-y-auto border-t border-slate-100"
        >
          {children.map((child) => (
            <li key={child.id}>
              <Link
                to={toOf(child)}
                aria-label={`${child.title} ${action}`}
                className={`flex items-center gap-2 py-2 pr-3 text-sm hover:bg-slate-50 ${
                  CHILD_INDENT[Math.min(child.depth ?? 1, 3)]
                }`}
              >
                <span className="text-slate-300" aria-hidden>
                  └
                </span>
                <span className="min-w-0 flex-1 truncate">
                  <span className="text-slate-800">{child.title}</span>
                  <span className="ml-1.5 text-xs text-slate-400">{pagePath(child.page_key)}</span>
                </span>
                <Badges page={child} recent={child.page_key === recentKey} />
                <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-300" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </li>
  )
}

/**
 * 하위 메뉴 [디자인 편집] · [버전 관리] (T-338 → T-339, 2026-12-17 사용자 요청 — 홈으로만 가서
 * 다른 페이지로 갈 수 없었다). 페이지를 골라 연다. 마지막으로 연 페이지는 '최근' 표시.
 * T-341: 목록형 · 카드형 보기 — 위쪽 아이콘으로 고르고 이 브라우저에 기억.
 */
function PagePicker({ kind }: PagePickerProps) {
  const { data, isLoading, isError } = usePages()
  const [query, setQuery] = useState('')
  const [view, setView] = useState<PickerView>(readView)
  const copy = COPY[kind]
  const recent = lastPageKey()
  const all = treeOrder(data?.pages ?? [])
  const q = query.trim().toLowerCase()
  const matches = (p: Page) =>
    !q || p.title.toLowerCase().includes(q) || pagePath(p.page_key).includes(q)
  const pages = all.filter(matches)
  // 카드형 — 맨 위가 맞으면 하위 모두, 아니면 맞는 하위만 (T-344)
  const groups = groupByRoot(all)
    .map((g) => (matches(g.root) ? g : { root: g.root, children: g.children.filter(matches) }))
    .filter((g) => matches(g.root) || g.children.length > 0)
  const choose = (next: PickerView) => {
    setView(next)
    saveView(next)
  }

  return (
    <div className="space-y-6 p-6 md:p-8">
      <PageTitle title={copy.title} description={copy.description} />
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          {/* 검색칸은 절반 폭 (T-344, 2026-12-17 사용자 요청) */}
          <label className="relative block min-w-0 flex-1 sm:max-w-[50%] sm:flex-none sm:basis-1/2">
            <span className="sr-only">페이지 찾기</span>
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="페이지 이름 · 주소 검색"
              className="h-10 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm"
            />
          </label>
          <div
            role="radiogroup"
            aria-label="보기 방식"
            className="flex shrink-0 items-center gap-0.5 rounded-lg border border-slate-200 bg-white p-0.5"
          >
            {VIEWS.map(({ key, label, icon: ViewIcon }) => (
              <button
                key={key}
                type="button"
                role="radio"
                aria-checked={view === key}
                aria-label={label}
                title={label}
                onClick={() => choose(key)}
                className={`inline-flex h-8 w-9 items-center justify-center rounded-md transition ${
                  view === key
                    ? 'bg-blue-50 text-blue-700'
                    : 'text-slate-400 hover:bg-slate-50 hover:text-slate-700'
                }`}
              >
                <ViewIcon className="h-4 w-4" aria-hidden />
              </button>
            ))}
          </div>
        </div>
        {isLoading ? (
          <div className="h-64 animate-pulse rounded-xl bg-slate-100" />
        ) : isError || !data ? (
          <p className="rounded-md border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
            페이지 목록을 불러오지 못했어요.
          </p>
        ) : (view === 'card' ? groups.length === 0 : pages.length === 0) ? (
          <p className="rounded-md border border-slate-200 bg-white p-6 text-sm text-slate-500">
            찾는 페이지가 없어요.
          </p>
        ) : view === 'card' ? (
          <ul
            aria-label={`${copy.title}할 페이지`}
            data-view="card"
            className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4"
          >
            {groups.map((g) => (
              <GroupCard
                key={g.root.id}
                group={g}
                toOf={(p) => adminPagePath(p.page_key, copy.suffix)}
                icon={copy.icon}
                recentKey={recent}
                action={copy.action}
              />
            ))}
          </ul>
        ) : (
          <ul
            aria-label={`${copy.title}할 페이지`}
            data-view="list"
            className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white"
          >
            {pages.map((p) => (
              <ListItem
                key={p.id}
                page={p}
                to={adminPagePath(p.page_key, copy.suffix)}
                icon={copy.icon}
                recent={p.page_key === recent}
              />
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}

/** 라우터용 — 지연 로딩 페이지는 props 를 넘기지 않아 둘로 나눈다 */
export const DesignPickerPage = () => <PagePicker kind="design" />

/**
 * 왼쪽 메뉴 [디자인 편집] (T-383, 스튜디오 기획 6장) — 고르는 화면 없이 마지막으로 연 페이지의
 * 스튜디오를 연다. 그 페이지가 없어졌으면 홈. 페이지 바꾸기는 스튜디오 왼쪽 페이지 탭에서.
 * 홈페이지 편집 모드의 [스튜디오에서 열기]는 ?page=주소 로 그 페이지를 연다 (페이지가 아니면 홈).
 * 페이지 목록을 못 불러오면 예전처럼 고르는 화면을 보인다.
 */
export const OpenStudioPage = () => {
  const { data, isError } = usePages()
  const [params] = useSearchParams()
  if (isError) return <PagePicker kind="design" />
  if (!data)
    return (
      <div className="p-8 text-sm text-slate-500" role="status">
        스튜디오를 여는 중…
      </div>
    )
  const exists = (key: string | null): key is string =>
    !!key && data.pages.some((p) => p.page_key === key)
  const asked = params.get('page')
  const last = lastPageKey()
  const key = asked !== null ? (exists(asked) ? asked : 'home') : exists(last) ? last : 'home'
  return <Navigate to={designPagePath(key)} replace />
}
export const VersionsPickerPage = () => <PagePicker kind="versions" />
