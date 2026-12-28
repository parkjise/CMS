import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { ArrowLeft, RefreshCw } from 'lucide-react'
import { Button, Modal, toast } from '@cms/ui'
import { PageTitle } from '@/components/layout/PageTitle'
import { SwitchBadge } from '@/components/templates/SwitchDetailPanel'
import KeepStyleOption from '@/components/templates/KeepStyleOption'
import { SwitchNotices } from '@/components/templates/SwitchNotices'
import TransitionAiRecommend from '@/components/templates/TransitionAiRecommend'
import TransitionBlockChoices from '@/components/templates/TransitionBlockChoices'
import {
  type TransitionPlan,
  type TransitionPlanUpdate,
  type TransitionPreview,
  useApplyTransitionPlan,
  useCreateTransitionPlan,
  useRecommendTransitionLayouts,
  useTransitionPlan,
  useTransitionPreview,
  useUpdateTransitionPlan,
} from '@/hooks/useTransitionPlans'
import { isAxiosError } from 'axios'
import { pickErrorMessage } from '@/lib/errorMessages'
import { buildSitePageUrl, buildTransitionPreviewUrl, MISSING_SLUG_MESSAGE } from '@/lib/previewUrl'
import { useAuthStore } from '@/stores/authStore'

type View = 'pc' | 'mobile' | 'compare'

const VIEWS: Array<{ value: View; label: string }> = [
  { value: 'pc', label: 'PC' },
  { value: 'mobile', label: '모바일' },
  { value: 'compare', label: '기존과 비교' },
]

const FRAME_WIDTH: Record<View, string> = {
  pc: 'w-full',
  mobile: 'w-[375px]',
  compare: 'w-full',
}

/** 그 사이 전환안이 다시 계산돼 버전이 낡았다 */
const isConflict = (error: unknown): boolean =>
  isAxiosError(error) && error.response?.status === 409

interface ConflictDetail {
  page_key?: string
  title?: string
  reason?: string
}

/** 적용이 막힌 페이지 — 발행 안 한 수정 (T-363) */
const draftPages = (error: unknown): ConflictDetail[] => {
  if (!isAxiosError(error)) return []
  const details: unknown = error.response?.data?.error?.details
  if (!Array.isArray(details)) return []
  return (details as ConflictDetail[]).filter((d) => d.reason === 'draft')
}

/** 같은 전환안 · 버전을 다시 보내면 앞 결과 — 중복 적용 방지 키 */
const newKey = (): string =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`

/** 바뀐 것 — 다른 관리자가 고쳐 다시 계산했을 때 */
const changedCount = (plan: TransitionPlan): number =>
  plan.changed.sections.length + plan.changed.pages.length + (plan.changed.menu ? 1 : 0)

const STATUS_NOTICE: Partial<Record<TransitionPlan['status'], string>> = {
  EXPIRED: '이 전환안은 시간이 지났어요. [다시 계산하기]를 눌러 새로 만들어 주세요.',
  STALE: '같은 템플릿으로 새 전환안을 만들어 이 전환안은 지난 것이 됐어요.',
  APPLIED: '이미 적용한 전환안이에요.',
}

/**
 * 템플릿 전환안 미리보기 (T-361, 전환 기획서 3장) — 내 홈페이지를 전환안대로 바꾼 모습.
 * 왼쪽: 페이지별 결과 — 누르면 그 페이지로. 오른쪽: PC · 모바일 · 지금 홈페이지와 나란히 비교.
 * 화면을 열면 지금 규칙으로 전환안을 새로 만든다. 실제 홈페이지는 바뀌지 않는다.
 */
export function TransitionPreviewPage() {
  const { templateId = '' } = useParams()
  const tenantSlug = useAuthStore((s) => s.tenantSlug) ?? ''
  const create = useCreateTransitionPlan()
  const [planId, setPlanId] = useState<string>()
  const plan = useTransitionPlan(planId)
  const preview = useTransitionPreview()
  const update = useUpdateTransitionPlan(planId)
  const apply = useApplyTransitionPlan(planId)
  const recommend = useRecommendTransitionLayouts(planId)
  const navigate = useNavigate()
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [link, setLink] = useState<TransitionPreview>()
  const [pageKey, setPageKey] = useState('home')
  const [view, setView] = useState<View>('pc')
  const started = useRef(false)

  const makePlan = useCallback(() => {
    setLink(undefined)
    create.mutate(templateId, { onSuccess: (made) => setPlanId(made.id) })
    // create 는 매번 새 객체 — 템플릿이 바뀔 때만 다시 만든다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [templateId])

  // 화면을 열면 한 번 — 개발 모드에서 두 번 그려도 전환안은 하나만
  useEffect(() => {
    if (started.current) return
    started.current = true
    makePlan()
  }, [makePlan])

  const current = plan.data
  const status = current?.status
  const planVersion = current?.version
  // 검토 중인 전환안이면 미리보기 주소를 받는다 — 전환안이 다시 계산되면(버전이 오르면) 새로
  useEffect(() => {
    if (!planId || status !== 'DRAFT') return
    preview.mutate(planId, { onSuccess: setLink })
    // preview 는 매번 새 객체 — 전환안 · 버전이 바뀔 때만
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [planId, status, planVersion])

  const reload = () => {
    recommend.reset()
    if (!current || current.status !== 'DRAFT') {
      makePlan()
      return
    }
    void plan.refetch()
    preview.mutate(current.id, { onSuccess: setLink })
  }

  // 고를 때마다 저장 — 버전이 오르면 위 효과가 미리보기 주소를 새로 받는다
  const choose = (body: Omit<TransitionPlanUpdate, 'version'>) => {
    if (!current) return
    update.mutate({ version: current.version, ...body })
  }
  // AI 배치 추천 (T-364) — 보고 있는 버전으로, 결과는 미리보기에만
  const askAi = () => {
    if (!current) return
    recommend.mutate(current.version)
  }
  const busy = update.isPending || recommend.isPending
  // 같은 버전을 다시 누르면 같은 키 — 서버가 앞 결과를 돌려준다
  const applyKey = useMemo(newKey, [planId, current?.version])
  const blocking = current?.validation.blocking ?? 0
  const canApply = status === 'DRAFT' && blocking === 0 && !busy
  const confirmApply = () => {
    if (!current) return
    apply.mutate(
      { version: current.version, idempotency_key: applyKey },
      {
        onSuccess: (applied) => {
          setConfirmOpen(false)
          toast.success('새 디자인으로 바꿨어요. [이전 템플릿으로 롤백]으로 되돌릴 수 있어요.')
          // 템플릿 화면에서 예시가 남은 블록을 안내한다 (T-372)
          navigate('/admin/templates', {
            state: {
              sampleBlocks: applied.sample_blocks ?? [],
              designReset: applied.design_reset ?? [],
            },
          })
        },
        onError: () => setConfirmOpen(false),
      }
    )
  }
  const drafts409 = draftPages(apply.error)
  const chosenPages = new Set(current?.manual_choices.add_pages ?? [])
  const togglePage = (key: string) => {
    const next = new Set(chosenPages)
    if (next.has(key)) next.delete(key)
    else next.add(key)
    choose({ add_pages: [...next].sort() })
  }

  const error = create.error ?? plan.error ?? preview.error
  // 검토 중인 전환안만 — 만료 · 낡은 전환안의 지난 주소는 보이지 않는다
  const frameSrc =
    link && tenantSlug && status === 'DRAFT'
      ? buildTransitionPreviewUrl(tenantSlug, link.token, link.version, pageKey)
      : ''
  const drafts = new Set(
    (current?.detail.flags ?? []).filter((f) => f.kind === 'draft').map((f) => f.page_key)
  )
  const added = current?.detail.new_pages ?? []

  return (
    <div className="space-y-4">
      <Link
        to="/admin/templates"
        className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-700"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden />
        템플릿으로
      </Link>
      <PageTitle
        title="내 홈페이지로 미리보기"
        description="전환안대로 바꾼 내 홈페이지예요. 문의 · 예약 · 결제는 실제로 보내지 않아요."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button
              variant="ghost"
              onClick={reload}
              disabled={create.isPending || preview.isPending}
            >
              <RefreshCw className="mr-1 h-4 w-4" aria-hidden />
              {current && current.status !== 'DRAFT' ? '다시 계산하기' : '다시 불러오기'}
            </Button>
            <Button onClick={() => setConfirmOpen(true)} disabled={!canApply || apply.isPending}>
              이 디자인으로 적용
            </Button>
          </div>
        }
      />

      <p className="text-sm text-slate-500">
        바꾸면 이렇게 보여요. 아직 홈페이지는 바뀌지 않았어요.
        {current && ` 전환안 버전 ${current.version}`}
      </p>
      {!tenantSlug && (
        <p role="alert" className="text-sm text-rose-600">
          {MISSING_SLUG_MESSAGE}
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-rose-600">
          {pickErrorMessage(error, '전환안을 불러오지 못했어요. 잠시 뒤 다시 시도해 주세요.')}
        </p>
      )}
      {status && STATUS_NOTICE[status] && (
        <p role="status" className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
          {STATUS_NOTICE[status]}
        </p>
      )}
      {current && changedCount(current) > 0 && (
        <p role="status" className="rounded-lg bg-blue-50 px-3 py-2 text-sm text-blue-800">
          다른 관리자가 고친 내용이 있어 다시 계산했어요 — 블록 {current.changed.sections.length}개
          {current.changed.pages.length > 0 && ` · 페이지 ${current.changed.pages.length}개`}
          {current.changed.menu && ' · 메뉴'}
        </p>
      )}
      {blocking > 0 && status === 'DRAFT' && (
        <p role="status" className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
          새 템플릿에서 그대로 보여 줄 수 없는 블록 {blocking}개가 있어 적용할 수 없어요. 블록
          내용을 바꾸거나 지운 뒤 [다시 불러오기]를 눌러 주세요.
        </p>
      )}
      {apply.error && (
        <div role="alert" className="space-y-1 text-sm text-rose-600">
          <p>{pickErrorMessage(apply.error, '적용하지 못했어요. 지금 홈페이지는 그대로예요.')}</p>
          {drafts409.length > 0 && (
            <ul className="list-inside list-disc">
              {drafts409.map((d) => (
                <li key={d.page_key}>
                  <Link to="/admin/pages" className="underline">
                    {d.title ?? d.page_key}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      {update.error && (
        <p role="alert" className="text-sm text-rose-600">
          {isConflict(update.error)
            ? '다른 관리자가 바꿔 최신 전환안을 다시 불러왔어요. 다시 골라 주세요.'
            : pickErrorMessage(update.error, '고른 내용을 저장하지 못했어요.')}
        </p>
      )}
      {current && (current.changed.dropped?.length ?? 0) > 0 && (
        <p role="status" className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
          내용이 바뀌어 더는 고를 수 없는 선택 {current.changed.dropped?.length}개를 기본으로
          되돌렸어요. 다시 골라 주세요.
        </p>
      )}
      {(create.isPending || (planId && plan.isLoading)) && (
        <p className="text-sm text-slate-500">바뀌는 모습을 계산하고 있어요…</p>
      )}

      {current && (
        <div className="grid gap-4 lg:grid-cols-[16rem_1fr]">
          <aside className="space-y-4 text-sm">
            {/* 내가 정한 디자인 유지 (T-373) — 전환안에 저장해 미리보기 · 적용이 함께 따른다 */}
            <KeepStyleOption
              checked={Boolean(current.manual_choices.keep_style)}
              onChange={(keep) => choose({ keep_style: keep })}
              styles={current.detail.styles}
              disabled={busy || status !== 'DRAFT'}
            />
            {/* 바꾸기 전에 확인할 것 — 디자인 · 예시 · 메뉴 (T-374) */}
            <SwitchNotices detail={current.detail} />
            <nav aria-label="페이지별 결과">
              <h2 className="mb-2 font-semibold text-slate-800">페이지별 결과</h2>
              <ul className="space-y-1">
                {current.detail.pages.map((page) => (
                  <li key={page.page_key}>
                    <button
                      type="button"
                      onClick={() => setPageKey(page.page_key)}
                      aria-current={pageKey === page.page_key ? 'page' : undefined}
                      className={`flex w-full flex-wrap items-center gap-1.5 rounded-lg px-2 py-1.5 text-left hover:bg-slate-100 ${
                        pageKey === page.page_key ? 'bg-slate-100 font-medium' : ''
                      }`}
                    >
                      <span className="min-w-0 flex-1 truncate">{page.title}</span>
                      <SwitchBadge result={page.result} page />
                      {drafts.has(page.page_key) && (
                        <span className="w-full text-xs text-amber-700">
                          발행 안 한 수정이 있어요 — 적용하면 함께 공개돼요
                        </span>
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            </nav>
            {added.length > 0 && (
              <section aria-label="추가 가능한 메뉴">
                <h2 className="mb-1 font-semibold text-slate-800">추가 가능한 메뉴</h2>
                <p className="mb-2 text-xs text-slate-500">
                  새 템플릿의 예시 페이지예요. 체크한 페이지만 메뉴에 추가돼요.
                </p>
                <ul className="space-y-1 text-slate-600">
                  {added.map((page) => (
                    <li key={page.page_key}>
                      <label className="flex items-center gap-1.5">
                        <input
                          type="checkbox"
                          checked={chosenPages.has(page.page_key)}
                          disabled={busy || status !== 'DRAFT'}
                          onChange={() => togglePage(page.page_key)}
                        />
                        {page.title}
                      </label>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {status === 'DRAFT' && (
              <TransitionAiRecommend
                plan={current}
                pending={recommend.isPending}
                disabled={update.isPending}
                result={recommend.data}
                error={recommend.error}
                onRecommend={askAi}
              />
            )}
            {status === 'DRAFT' && (
              <TransitionBlockChoices
                plan={current}
                pageKey={pageKey}
                pending={busy}
                onChange={choose}
              />
            )}
          </aside>

          <section aria-label="미리보기" className="min-w-0 space-y-2">
            <div
              role="radiogroup"
              aria-label="보기"
              className="inline-flex rounded-lg bg-slate-100 p-0.5"
            >
              {VIEWS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  role="radio"
                  aria-checked={view === option.value}
                  onClick={() => setView(option.value)}
                  className={`rounded-md px-3 py-1 text-sm ${
                    view === option.value ? 'bg-white font-medium shadow-sm' : 'text-slate-600'
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
            {frameSrc ? (
              <div
                className={view === 'compare' ? 'grid gap-3 xl:grid-cols-2' : 'flex justify-center'}
              >
                {view === 'compare' && (
                  <figure className="space-y-1">
                    <figcaption className="text-xs font-medium text-slate-500">
                      지금 홈페이지
                    </figcaption>
                    <iframe
                      title="지금 홈페이지"
                      src={buildSitePageUrl(tenantSlug, pageKey)}
                      className="h-[75vh] w-full rounded-lg border border-slate-200 bg-white"
                    />
                  </figure>
                )}
                <figure className={`space-y-1 ${FRAME_WIDTH[view]}`}>
                  {view === 'compare' && (
                    <figcaption className="text-xs font-medium text-slate-500">바꾼 뒤</figcaption>
                  )}
                  <iframe
                    key={frameSrc}
                    title="바꾼 뒤 미리보기"
                    src={frameSrc}
                    className="h-[75vh] w-full rounded-lg border border-slate-200 bg-white"
                  />
                </figure>
              </div>
            ) : (
              status === 'DRAFT' && (
                <p className="text-sm text-slate-500">미리보기를 여는 중이에요…</p>
              )
            )}
          </section>
        </div>
      )}
      <Modal
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title="이 디자인으로 바꿀까요?"
        size="sm"
      >
        <div className="space-y-4 text-sm text-slate-700">
          <p>
            미리 본 모습 그대로 홈페이지를 바꿔요
            {current && ` (전환안 버전 ${current.version})`}
            {current?.manual_choices.keep_style && ' — 내가 정한 디자인도 옮겨요'}. 바꾼 뒤에도 [이전 템플릿으로 롤백]으로
            되돌릴 수 있고, 그 사이 들어온 문의 · 글은 그대로 남아요.
          </p>
          <div className="flex justify-end gap-2">
            <Button
              variant="ghost"
              onClick={() => setConfirmOpen(false)}
              disabled={apply.isPending}
            >
              취소
            </Button>
            <Button onClick={confirmApply} disabled={apply.isPending}>
              {apply.isPending ? '바꾸는 중…' : '바꾸기'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}

export default TransitionPreviewPage
