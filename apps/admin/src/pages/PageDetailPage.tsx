import { useRef, useEffect } from 'react'
import { Link, Navigate, useLocation, useParams, useSearchParams } from 'react-router'
import { ArrowLeft, Paintbrush } from 'lucide-react'
import { PageSections } from '@/components/content/PageSections'
import { PageSettingsForm } from '@/components/pages/PageSettingsForm'
import { PageViewButtons } from '@/components/pages/PageViewButtons'
import { PublishControls } from '@/components/pages/PublishControls'
import { HOME_PAGE, usePages } from '@/hooks/usePages'
import { pagePath, adminPagePath, designPagePath, rememberLastPage } from '@/lib/pageKey'
import { ACCESS_BADGE } from '@/lib/pageAccess'

type Tab = 'sections' | 'settings'

/** 페이지 편집 (T-238) — [섹션] 은 예전 콘텐츠 편집 화면, [설정] 은 이름 · 주소 · 공개 · SEO */
export function PageDetailPage() {
  const { pageKey = HOME_PAGE } = useParams<{ pageKey: string }>()
  // 하위 메뉴 [디자인 편집] · [버전 관리] · [발행 이력]이 이 페이지로 연다 (T-338)
  useEffect(() => rememberLastPage(pageKey), [pageKey])
  const [searchParams, setSearchParams] = useSearchParams()
  const { data, isLoading } = usePages()
  const { search } = useLocation()
  const page = data?.pages.find((p) => p.page_key === pageKey)
  // 설정에서 주소를 바꾸면 같은 페이지를 새 주소로 연다
  const lastId = useRef<string | undefined>(undefined)
  if (page) lastId.current = page.id
  const moved = !page ? data?.pages.find((p) => p.id === lastId.current) : undefined
  if (moved) return <Navigate to={adminPagePath(moved.page_key, search)} replace />
  // 설정은 페이지 직접 추가 기능이 켜진 사업체만 바꿀 수 있다 (서버도 막는다)
  const canSet = Boolean(data?.enabled && page)
  const tab: Tab = canSet && searchParams.get('tab') === 'settings' ? 'settings' : 'sections'

  if (!isLoading && data && !page) {
    return (
      <div className="space-y-4 p-6 md:p-8">
        <BackLink />
        <div className="rounded-md border border-slate-200 bg-white p-6 text-sm text-slate-600">
          페이지를 찾을 수 없어요. 지웠거나 주소가 바뀌었을 수 있어요.
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6 p-6 md:p-8">
      <div>
        <BackLink />
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-bold text-slate-900">
            {page?.title ?? (pageKey === HOME_PAGE ? '홈' : pageKey)}
          </h1>
          <span className="text-sm text-slate-500">{pagePath(pageKey)}</span>
          {page && !page.is_public && (
            <span className="rounded bg-amber-50 px-1.5 py-0.5 text-xs text-amber-700">숨김</span>
          )}
          {page && page.access_level && page.access_level !== 'PUBLIC' && (
            <span className="rounded bg-violet-50 px-1.5 py-0.5 text-xs text-violet-700">
              {ACCESS_BADGE[page.access_level]}
            </span>
          )}
          {page && (
            // 좁은 화면이면 버튼이 줄을 바꾼다 — 글자가 세로로 쪼개지거나 화면 밖으로 밀리지 않게 (T-319a)
            // 보기 · 편집 도구와 발행을 나눠 묶는다 — 높이를 맞추고 주 버튼은 [발행] 하나 (T-342)
            <div className="flex w-full flex-wrap items-center gap-2 sm:ml-auto sm:w-auto [&>*]:shrink-0 [&>*]:whitespace-nowrap">
              <Link
                to={designPagePath(page.page_key)}
                className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-4 text-sm font-medium text-blue-700 hover:bg-blue-100"
              >
                <Paintbrush className="h-4 w-4" aria-hidden />
                디자인 편집
              </Link>
              <PageViewButtons page={page} />
              <span className="mx-1 hidden h-6 w-px bg-slate-200 sm:block" aria-hidden />
              <PublishControls page={page} />
            </div>
          )}
        </div>
        <p className="mt-1 text-sm text-slate-500">
          이 페이지에 보이는 섹션을 관리합니다. 드래그로 순서를 바꾸고 토글로 노출 여부를
          조정하세요.
        </p>
      </div>

      {canSet && (
        <div
          role="tablist"
          aria-label="페이지 편집"
          className="flex gap-1 border-b border-slate-200"
        >
          {(
            [
              ['sections', '섹션'],
              ['settings', '설정'],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={tab === value}
              onClick={() =>
                setSearchParams(value === 'settings' ? { tab: 'settings' } : {}, { replace: true })
              }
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

      {tab === 'settings' && page && data ? (
        <PageSettingsForm
          page={page}
          pages={data.pages}
          memberEnabled={Boolean(data.member_enabled)}
        />
      ) : (
        <PageSections pageKey={pageKey} />
      )}
    </div>
  )
}

function BackLink() {
  return (
    <Link
      to="/admin/pages"
      className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-700"
    >
      <ArrowLeft className="h-4 w-4" aria-hidden="true" /> 페이지 목록
    </Link>
  )
}
