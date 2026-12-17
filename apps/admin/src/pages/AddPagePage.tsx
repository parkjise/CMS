import { Link, useNavigate, useSearchParams } from 'react-router'
import { ArrowLeft, Lock } from 'lucide-react'
import { PageTitle } from '@/components/layout/PageTitle'
import { AddPageForm } from '@/components/pages/AddPageForm'
import { useCanEdit } from '@/hooks/useCanEdit'
import { usePages } from '@/hooks/usePages'
import { adminPagePath, treeOrder } from '@/lib/pageKey'

const LIST = '/admin/pages'

/**
 * 페이지 추가 화면 (T-339, 2026-12-17 사용자 요청 — 창 대신 전체 화면, 탭 없이 한 화면).
 * 주소 `/admin/pages/_new` — 목록 [페이지 추가] · 하위 메뉴 [페이지 추가] · [⋯] 복제(`?copy=페이지 id`).
 */
export function AddPagePage() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const canEdit = useCanEdit()
  const { data, isLoading, isError } = usePages()
  const pages = treeOrder(data?.pages ?? [])
  const copyId = params.get('copy')
  const copyFrom = copyId ? (pages.find((p) => p.id === copyId) ?? null) : null

  const blocked = !data
    ? null
    : !canEdit
      ? '보기 전용 계정은 페이지를 추가할 수 없어요.'
      : !data.enabled
        ? '이 사업체는 페이지 직접 추가가 꺼져 있어요. 템플릿 기본 페이지만 쓸 수 있어요.'
        : !data.limits.can_create
          ? (data.limits.reason ?? '더 이상 페이지를 추가할 수 없어요.')
          : null

  return (
    <div className="space-y-6 p-6 md:p-8">
      <div>
        <Link
          to={LIST}
          className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden />
          페이지 목록
        </Link>
        <div className="mt-2">
          <PageTitle
            title={copyFrom ? `'${copyFrom.title}' 복제` : '페이지 추가'}
            description="이름과 주소만 넣으면 만들 수 있어요. 검색 노출 · 고급은 비워 두어도 돼요."
          />
        </div>
      </div>

      {isLoading ? (
        <div className="h-96 max-w-3xl animate-pulse rounded-xl bg-slate-100" />
      ) : isError || !data ? (
        <p className="max-w-3xl rounded-md border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          페이지 목록을 불러오지 못했어요. 잠시 뒤 다시 열어 주세요.
        </p>
      ) : blocked ? (
        <p
          role="note"
          className="flex max-w-3xl items-center gap-2 rounded-md border border-slate-200 bg-white p-4 text-sm text-slate-600"
        >
          <Lock className="h-4 w-4 shrink-0" aria-hidden />
          {blocked}
        </p>
      ) : (
        <AddPageForm
          key={copyFrom?.id ?? 'new'}
          pages={pages}
          copyFrom={copyFrom}
          onCancel={() => navigate(LIST)}
          onCreated={(page) => navigate(adminPagePath(page.page_key), { replace: true })}
        />
      )}
    </div>
  )
}
