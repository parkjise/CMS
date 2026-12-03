import { useState } from 'react'
import { useCancelSchedule, useSchedules } from '@/hooks/useSchedules'
import { Link } from 'react-router'
import dayjs from 'dayjs'
import { ClipboardCheck } from 'lucide-react'
import { Button, Textarea, toast } from '@cms/ui'
import {
  type ReviewDetail,
  type ReviewRow,
  useReview,
  useReviewAction,
  useReviews,
} from '@/hooks/useReviews'
import { usePermissions } from '@/hooks/usePermissions'
import { pickErrorMessage } from '@/lib/errorMessages'
import { adminPagePath } from '@/lib/pageKey'

const TABS: { key: string; label: string }[] = [
  { key: 'pending', label: '검토 대기' },
  { key: 'approved', label: '승인 · 발행 대기' },
  { key: 'rejected', label: '반려' },
  { key: 'published', label: '발행' },
  // 예약 발행 (T-288)
  { key: 'schedules', label: '예약' },
]
const TONE: Record<string, string> = {
  pending: 'bg-amber-50 text-amber-700',
  approved: 'bg-blue-50 text-blue-700',
  rejected: 'bg-rose-50 text-rose-700',
  published: 'bg-emerald-50 text-emerald-700',
  cancelled: 'bg-slate-100 text-slate-500',
}
const ACTIONS: Record<string, string> = {
  request: '검토 요청',
  comment: '의견',
  approve: '승인',
  reject: '반려',
  publish: '발행',
  cancel: '요청 취소',
}

const targetHref = (row: ReviewRow) =>
  row.target_kind === 'page' ? adminPagePath(row.target_key) : `/admin/contents/${row.target_key}`

/**
 * 발행 · 승인 (T-287, 원본 CM-07 ②) — 검토 대기 · 승인 · 반려 · 발행 목록,
 * 고르면 공개본 → 새 초안 변경 비교 · 이력 · 의견 · [반려][승인][승인하고 발행].
 */
export function ReviewsPage() {
  const [state, setState] = useState('pending')
  const [selected, setSelected] = useState<string | null>(null)
  const { data, isLoading } = useReviews(state === 'schedules' ? undefined : state)
  const schedules = useSchedules('scheduled')
  const { approvalOn } = usePermissions()

  return (
    <div className="space-y-6 p-6 md:p-8">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900">
          <ClipboardCheck className="h-6 w-6 text-slate-400" aria-hidden />
          발행 · 승인
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          콘텐츠 · 페이지의 새 초안은 검토와 승인을 거쳐 공개돼요. 공개된 내용은 발행할 때까지
          그대로예요.
          {!approvalOn && ' (지금은 승인 흐름이 꺼져 있어 바로 발행도 할 수 있어요.)'}
        </p>
      </div>

      <div
        role="tablist"
        aria-label="상태"
        className="flex flex-wrap gap-1 border-b border-slate-200"
      >
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={state === t.key}
            onClick={() => {
              setState(t.key)
              setSelected(null)
            }}
            className={`-mb-px border-b-2 px-3 py-2 text-sm font-medium ${
              state === t.key
                ? 'border-blue-600 text-blue-700'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            {t.label}{' '}
            {t.key === 'schedules'
              ? (schedules.data?.counts?.scheduled ?? 0)
              : (data?.counts?.[t.key] ?? 0)}
          </button>
        ))}
      </div>

      {state === 'schedules' ? (
        <ScheduleList />
      ) : (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
          <div>
            {isLoading ? (
              <div className="h-32 animate-pulse rounded-lg bg-slate-100" />
            ) : (data?.items ?? []).length === 0 ? (
              <p className="rounded-md border border-dashed border-slate-200 p-6 text-center text-sm text-slate-400">
                이 상태의 요청이 없어요.
              </p>
            ) : (
              <ul className="space-y-2" aria-label="검토 요청">
                {(data?.items ?? []).map((row) => (
                  <li key={row.id}>
                    <button
                      type="button"
                      onClick={() => setSelected(row.id)}
                      aria-current={selected === row.id ? 'true' : undefined}
                      className={`w-full rounded-lg border p-3 text-left ${
                        selected === row.id
                          ? 'border-blue-400 bg-blue-50/40'
                          : 'border-slate-200 bg-white hover:bg-slate-50'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <span className="min-w-0 flex-1 truncate font-medium text-slate-900">
                          {row.target_label}
                        </span>
                        <span className={`rounded px-1.5 py-0.5 text-[11px] ${TONE[row.status]}`}>
                          {row.status_label}
                        </span>
                      </span>
                      <span className="mt-0.5 block text-xs text-slate-500">
                        {row.target_kind === 'page' ? '페이지' : '콘텐츠'} ·{' '}
                        {row.requested_by ?? '알 수 없음'} ·{' '}
                        {dayjs(row.created_at).format('MM.DD HH:mm')}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div>{selected ? <ReviewPanel id={selected} /> : null}</div>
        </div>
      )}
    </div>
  )
}

function ReviewPanel({ id }: { id: string }) {
  const { data, isLoading } = useReview(id)
  const action = useReviewAction(id)
  const [comment, setComment] = useState('')
  if (isLoading || !data) return <div className="h-64 animate-pulse rounded-lg bg-slate-100" />

  const run = (
    kind: 'comments' | 'approve' | 'reject' | 'publish' | 'cancel',
    body: Record<string, unknown>,
    done: string
  ) =>
    action.mutate(
      { action: kind, body },
      {
        onSuccess: () => {
          setComment('')
          toast.success(done)
        },
        onError: (err) => toast.error(pickErrorMessage(err, '처리하지 못했어요.')),
      }
    )

  return (
    <section
      className="space-y-4 rounded-lg border border-slate-200 bg-white p-5"
      aria-label="검토 내용"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-lg font-semibold text-slate-900">{data.target_label}</p>
          <p className="text-xs text-slate-500">
            {data.status_label} · 요청 {data.requested_by}
            {data.decided_by && ` · 결정 ${data.decided_by}`}
          </p>
        </div>
        <Link to={targetHref(data)} className="text-sm text-blue-700 hover:underline">
          {data.target_kind === 'page' ? '페이지 열기' : '콘텐츠 열기'}
        </Link>
      </div>
      {data.memo && (
        <p className="rounded-md bg-slate-50 p-3 text-sm text-slate-700">{data.memo}</p>
      )}

      <Changes detail={data} />

      <ol className="space-y-2 border-t border-slate-100 pt-3 text-sm" aria-label="이력">
        {data.events.map((e, i) => (
          <li key={i} className="flex gap-2">
            <span className="w-20 shrink-0 text-xs text-slate-400">
              {dayjs(e.created_at).format('MM.DD HH:mm')}
            </span>
            <span>
              <strong className="font-medium text-slate-800">
                {ACTIONS[e.action] ?? e.action}
              </strong>
              <span className="text-xs text-slate-500"> · {e.author ?? '알 수 없음'}</span>
              {e.body && (
                <span className="mt-0.5 block whitespace-pre-line text-slate-700">{e.body}</span>
              )}
            </span>
          </li>
        ))}
      </ol>

      <Textarea
        label="의견 · 반려 사유"
        rows={2}
        value={comment}
        maxLength={2000}
        onChange={(e) => setComment(e.target.value)}
      />
      <div className="flex flex-wrap justify-end gap-2">
        <Button
          type="button"
          variant="ghost"
          disabled={!comment.trim() || action.isPending}
          onClick={() => run('comments', { body: comment }, '의견을 남겼어요.')}
        >
          의견 남기기
        </Button>
        {data.can_cancel && (
          <Button
            type="button"
            variant="ghost"
            onClick={() => run('cancel', {}, '요청을 취소했어요.')}
          >
            요청 취소
          </Button>
        )}
        {data.can_reject && (
          <Button
            type="button"
            variant="secondary"
            disabled={!comment.trim() || action.isPending}
            title={comment.trim() ? undefined : '반려 사유를 적어 주세요'}
            onClick={() => run('reject', { comment }, '반려했어요.')}
          >
            반려
          </Button>
        )}
        {data.can_approve && (
          <Button
            type="button"
            variant="secondary"
            loading={action.isPending}
            onClick={() => run('approve', { comment }, '승인했어요. 발행자가 발행하면 공개돼요.')}
          >
            승인
          </Button>
        )}
        {data.can_publish && (
          <Button
            type="button"
            loading={action.isPending}
            onClick={() =>
              data.status === 'pending' && data.can_approve
                ? run('approve', { comment, publish: true }, '승인하고 발행했어요.')
                : run('publish', {}, '발행했어요.')
            }
          >
            {data.status === 'pending' && data.can_approve ? '승인하고 발행' : '발행'}
          </Button>
        )}
      </div>
    </section>
  )
}

/** 공개본 → 새 초안 변경 비교 */
function Changes({ detail }: { detail: ReviewDetail }) {
  const fields = detail.diff.fields ?? []
  const layout = detail.diff.layout
  if (detail.target_kind === 'content_item') {
    return (
      <dl className="space-y-2" aria-label="변경 비교">
        {fields.length === 0 && <p className="text-sm text-slate-500">공개본과 같아요.</p>}
        {fields.map((f) => (
          <div key={f.key} className="rounded-md border border-slate-100 p-2 text-xs">
            <dt className="font-medium text-slate-700">{f.label}</dt>
            <dd className="mt-1 grid gap-2 sm:grid-cols-2">
              <span className="whitespace-pre-line rounded bg-rose-50 p-1.5 text-slate-600 line-through decoration-rose-300">
                {f.before || '(비어 있음)'}
              </span>
              <span className="whitespace-pre-line rounded bg-emerald-50 p-1.5 text-slate-800">
                {f.after || '(비어 있음)'}
              </span>
            </dd>
          </div>
        ))}
      </dl>
    )
  }
  return (
    <div aria-label="변경 비교" className="space-y-2 text-sm">
      {layout && (
        <p className="text-slate-600">
          섹션 추가 {layout.summary.added} · 삭제 {layout.summary.removed} · 변경{' '}
          {layout.summary.changed}
        </p>
      )}
      <ul className="space-y-1 text-xs text-slate-600">
        {(layout?.sections ?? []).map((s) => (
          <li key={s.id}>
            {{ added: '추가', removed: '삭제', changed: '변경' }[s.change] ?? s.change} ·{' '}
            {s.label ?? '섹션'}
            {s.fields.length > 0 && ` (${s.fields.map((f) => f.field_key).join(', ')})`}
          </li>
        ))}
      </ul>
    </div>
  )
}

/** 예약 발행 목록 (T-288) — 가까운 시각부터, [예약 취소] */
function ScheduleList() {
  const { data, isLoading } = useSchedules()
  const cancel = useCancelSchedule()
  const items = (data?.items ?? []).filter((s) => s.status !== 'cancelled')
  if (isLoading) return <div className="h-32 animate-pulse rounded-lg bg-slate-100" />
  if (items.length === 0) {
    return (
      <p className="rounded-md border border-dashed border-slate-200 p-6 text-center text-sm text-slate-400">
        예약한 발행이 없어요. 콘텐츠 · 페이지 화면의 [예약 발행]으로 정해요.
      </p>
    )
  }
  return (
    <ul className="space-y-2" aria-label="예약 발행">
      {items.map((s) => (
        <li
          key={s.id}
          className="flex flex-wrap items-center gap-3 rounded-lg border border-slate-200 bg-white p-3"
        >
          <div className="min-w-0 flex-1">
            <p className="truncate font-medium text-slate-900">{s.target_label}</p>
            <p className="text-xs text-slate-500">
              {s.target_kind === 'page' ? '페이지' : '콘텐츠'} · {s.run_at_local} (
              {s.timezone_label}) · {s.created_by ?? '알 수 없음'}
              {s.result && ` · ${s.result}`}
            </p>
          </div>
          <span className={`rounded px-1.5 py-0.5 text-[11px] ${SCHEDULE_TONE[s.status] ?? ''}`}>
            {s.status_label}
          </span>
          {s.status === 'scheduled' && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() =>
                cancel.mutate(s.id, {
                  onSuccess: () => toast.success('예약을 취소했어요.'),
                  onError: (err) => toast.error(pickErrorMessage(err, '예약을 취소하지 못했어요.')),
                })
              }
            >
              예약 취소
            </Button>
          )}
        </li>
      ))}
    </ul>
  )
}

const SCHEDULE_TONE: Record<string, string> = {
  scheduled: 'bg-violet-50 text-violet-700',
  done: 'bg-emerald-50 text-emerald-700',
  failed: 'bg-rose-50 text-rose-700',
}
