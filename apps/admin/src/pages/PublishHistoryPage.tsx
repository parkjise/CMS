import { useState } from 'react'
import { Link } from 'react-router'
import { History } from 'lucide-react'
import { PageTitle } from '@/components/layout/PageTitle'
import { PageSwitcher } from '@/components/pages/PageSwitcher'
import { PublishControls } from '@/components/pages/PublishControls'
import { HOME_PAGE, usePages } from '@/hooks/usePages'
import { usePublications } from '@/hooks/usePublish'
import { adminPagePath, lastPageKey, pagePath, rememberLastPage } from '@/lib/pageKey'
import { PUBLISH_LABEL } from '@/lib/publishStatus'

const when = (iso: string) =>
  new Date(iso).toLocaleString('ko-KR', {
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })

/**
 * 발행 이력 (T-338, 2026-12-17 사용자 요청 — 페이지 관리 하위 메뉴) — 페이지를 골라 언제 · 누가 ·
 * 어떤 버전을 발행했는지 본다. 되돌리기 · 발행 취소는 [버전 관리] 화면과 [발행] 버튼에서.
 */
export function PublishHistoryPage() {
  const pages = usePages()
  const [picked, setPicked] = useState<string>(lastPageKey)
  const page =
    pages.data?.pages.find((p) => p.page_key === picked) ??
    pages.data?.pages.find((p) => p.page_key === HOME_PAGE)
  const history = usePublications(page?.id)

  const choose = (key: string) => {
    setPicked(key)
    rememberLastPage(key)
  }

  return (
    <div className="space-y-6 p-6 md:p-8">
      <PageTitle
        title="발행 이력"
        description="페이지마다 언제 누가 어떤 버전을 홈페이지에 발행했는지 보여 줍니다. 되돌리기는 버전 관리에서 할 수 있어요."
      />
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex min-w-0 flex-wrap items-center gap-3">
          {page && <PageSwitcher pageKey={page.page_key} onChange={choose} />}
          {page && (
            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-xs text-slate-600">
              {PUBLISH_LABEL[page.publish_status]}
            </span>
          )}
        </div>
        {page && (
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to={adminPagePath(page.page_key, '/versions')}
              className="inline-flex h-9 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-700 hover:bg-slate-50"
            >
              <History className="h-4 w-4" aria-hidden />
              버전 관리
            </Link>
            <PublishControls page={page} showVersions={false} />
          </div>
        )}
      </div>

      <section
        aria-label={page ? `${page.title} 발행 이력` : '발행 이력'}
        className="rounded-xl border border-slate-200 bg-white"
      >
        {pages.isLoading || history.isLoading ? (
          <div className="m-4 h-24 animate-pulse rounded bg-slate-100" />
        ) : !page ? (
          <p className="p-6 text-sm text-slate-500">페이지를 불러오지 못했어요.</p>
        ) : !history.data?.length ? (
          <p className="p-6 text-sm text-slate-500">
            {page.title}({pagePath(page.page_key)})은 아직 발행한 적이 없어요.
          </p>
        ) : (
          <ol className="divide-y divide-slate-100">
            {history.data.map((row, i) => (
              <li
                key={`${row.created_at}-${i}`}
                className="flex flex-wrap items-start justify-between gap-3 px-4 py-3 text-sm"
              >
                <div className="min-w-0">
                  <p className="font-medium text-slate-800">
                    {row.status === 'PUBLISHED' ? `버전 ${row.version} 발행` : '발행 취소 (비공개)'}
                    {i === 0 && (
                      <span className="ml-1.5 rounded bg-blue-50 px-1.5 py-0.5 text-xs text-blue-700">
                        지금
                      </span>
                    )}
                  </p>
                  <p className="truncate text-xs text-slate-500">
                    {row.published_by_email ?? '자동'}
                    {row.memo ? ` · ${row.memo}` : ''}
                  </p>
                </div>
                <time className="shrink-0 text-xs text-slate-400">{when(row.created_at)}</time>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  )
}
