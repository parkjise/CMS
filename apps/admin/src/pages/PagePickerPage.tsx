import { useState } from 'react'
import { Link } from 'react-router'
import {
  ChevronRight,
  FileText,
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
import { adminPagePath, lastPageKey, pagePath, treeOrder } from '@/lib/pageKey'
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
  /** 하위 페이지의 상위 이름 — 카드형에서 위치를 보여 준다 */
  parentTitle?: string
  action: string
}

const Badges = ({ page, recent }: { page: Page; recent: boolean }) => (
  <>
    {recent && (
      <span className="rounded bg-blue-50 px-1.5 py-0.5 text-xs text-blue-700">최근</span>
    )}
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
      <Icon className="h-4 w-4 shrink-0 text-slate-400" aria-hidden />
      <span className="min-w-0 flex-1">
        <span className="font-medium text-slate-900">{page.title}</span>
        <span className="ml-2 text-xs text-slate-500">{pagePath(page.page_key)}</span>
      </span>
      <Badges page={page} recent={recent} />
      <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" aria-hidden />
    </Link>
  </li>
)

const CardItem = ({ page, to, icon: Icon, recent, parentTitle, action }: ItemProps) => (
  <li>
    <Link
      to={to}
      className={`group flex h-full flex-col overflow-hidden rounded-xl border bg-white transition hover:border-blue-300 hover:shadow-md ${
        recent ? 'border-blue-200 ring-1 ring-blue-100' : 'border-slate-200'
      }`}
    >
      {/* 미리보기 자리 — 공유 이미지가 있으면 그 그림, 없으면 페이지 모양 */}
      <div className="relative flex aspect-[5/2] items-center justify-center overflow-hidden bg-gradient-to-br from-slate-50 to-slate-100">
        {page.og_image_url ? (
          <img
            src={page.og_image_url}
            alt=""
            loading="lazy"
            className="h-full w-full object-cover transition group-hover:scale-[1.02]"
          />
        ) : (
          <FileText className="h-8 w-8 text-slate-300" aria-hidden />
        )}
        <span className="absolute left-2.5 top-2.5 flex gap-1">
          <Badges page={page} recent={recent} />
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-1 p-4">
        {parentTitle && <p className="truncate text-xs text-slate-400">{parentTitle} ›</p>}
        <p className="truncate font-semibold text-slate-900">{page.title}</p>
        <p className="truncate text-xs text-slate-500">{pagePath(page.page_key)}</p>
        <p className="mt-auto flex items-center justify-between pt-3 text-xs text-slate-500">
          <span>
            섹션 {page.section_count}개 · {dayjs(page.updated_at).format('YYYY.MM.DD')}
          </span>
          <span className="inline-flex items-center gap-1 font-medium text-blue-600 group-hover:underline">
            <Icon className="h-3.5 w-3.5" aria-hidden />
            {action}
          </span>
        </p>
      </div>
    </Link>
  </li>
)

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
  const titleOf = new Map(all.map((p) => [p.page_key, p.title]))
  const q = query.trim().toLowerCase()
  const pages = all.filter(
    (p) => !q || p.title.toLowerCase().includes(q) || pagePath(p.page_key).includes(q)
  )
  const choose = (next: PickerView) => {
    setView(next)
    saveView(next)
  }

  return (
    <div className="space-y-6 p-6 md:p-8">
      <PageTitle title={copy.title} description={copy.description} />
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <label className="relative block min-w-0 flex-1">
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
        ) : pages.length === 0 ? (
          <p className="rounded-md border border-slate-200 bg-white p-6 text-sm text-slate-500">
            찾는 페이지가 없어요.
          </p>
        ) : (
          <ul
            aria-label={`${copy.title}할 페이지`}
            data-view={view}
            className={
              view === 'card'
                ? 'grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4'
                : 'divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white'
            }
          >
            {pages.map((p) => {
              const props: ItemProps = {
                page: p,
                to: adminPagePath(p.page_key, copy.suffix),
                icon: copy.icon,
                recent: p.page_key === recent,
                parentTitle: p.parent_key ? titleOf.get(p.parent_key) : undefined,
                action: copy.action,
              }
              return view === 'card' ? (
                <CardItem key={p.id} {...props} />
              ) : (
                <ListItem key={p.id} {...props} />
              )
            })}
          </ul>
        )}
      </div>
    </div>
  )
}

/** 라우터용 — 지연 로딩 페이지는 props 를 넘기지 않아 둘로 나눈다 */
export const DesignPickerPage = () => <PagePicker kind="design" />
export const VersionsPickerPage = () => <PagePicker kind="versions" />
