import { useState } from 'react'
import { Link } from 'react-router'
import { ChevronRight, History, Paintbrush, Search } from 'lucide-react'
import { PageTitle } from '@/components/layout/PageTitle'
import { usePages } from '@/hooks/usePages'
import { adminPagePath, lastPageKey, pagePath, treeOrder } from '@/lib/pageKey'
import { PUBLISH_LABEL } from '@/lib/publishStatus'

interface PagePickerProps {
  kind: 'design' | 'versions'
}

/** 하위 페이지 들여쓰기 */
const INDENT = ['pl-4', 'pl-9', 'pl-14'] as const

const COPY = {
  design: {
    title: '디자인 편집',
    description: '디자인을 고칠 페이지를 고르세요. 편집기 안에서도 위쪽 페이지 선택 칸으로 옮길 수 있어요.',
    suffix: '/design',
    icon: Paintbrush,
  },
  versions: {
    title: '버전 관리',
    description: '버전을 비교하거나 되돌릴 페이지를 고르세요.',
    suffix: '/versions',
    icon: History,
  },
} as const

/**
 * 하위 메뉴 [디자인 편집] · [버전 관리] (T-338 → T-339, 2026-12-17 사용자 요청 — 홈으로만 가서
 * 다른 페이지로 갈 수 없었다). 페이지를 골라 연다. 마지막으로 연 페이지는 '최근' 표시.
 */
function PagePicker({ kind }: PagePickerProps) {
  const { data, isLoading, isError } = usePages()
  const [query, setQuery] = useState('')
  const copy = COPY[kind]
  const Icon = copy.icon
  const recent = lastPageKey()
  const q = query.trim().toLowerCase()
  const pages = treeOrder(data?.pages ?? []).filter(
    (p) => !q || p.title.toLowerCase().includes(q) || pagePath(p.page_key).includes(q)
  )

  return (
    <div className="space-y-6 p-6 md:p-8">
      <PageTitle title={copy.title} description={copy.description} />
      <div className="max-w-3xl space-y-3">
        <label className="relative block">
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
            className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white"
          >
            {pages.map((p) => {
              const depth = p.depth ?? 0
              return (
                <li key={p.id}>
                  <Link
                    to={adminPagePath(p.page_key, copy.suffix)}
                    className={`flex items-center gap-3 py-3 pr-4 text-sm hover:bg-slate-50 ${INDENT[Math.min(depth, 2)]}`}
                  >
                    <Icon className="h-4 w-4 shrink-0 text-slate-400" aria-hidden />
                    <span className="min-w-0 flex-1">
                      <span className="font-medium text-slate-900">{p.title}</span>
                      <span className="ml-2 text-xs text-slate-500">{pagePath(p.page_key)}</span>
                    </span>
                    {p.page_key === recent && (
                      <span className="rounded bg-blue-50 px-1.5 py-0.5 text-xs text-blue-700">
                        최근
                      </span>
                    )}
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 text-xs text-slate-600">
                      {PUBLISH_LABEL[p.publish_status]}
                    </span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" aria-hidden />
                  </Link>
                </li>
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
