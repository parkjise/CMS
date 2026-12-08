import { Link } from 'react-router'
import { ScheduleButton } from '@/components/contents/ScheduleButton'
import { ClipboardCheck } from 'lucide-react'
import { Button, toast } from '@cms/ui'
import { usePermissions } from '@/hooks/usePermissions'
import { type ReviewTarget, usePublishItem, useRequestReview, useReviews } from '@/hooks/useReviews'
import { pickErrorMessage } from '@/lib/errorMessages'

const OPEN = new Set(['pending', 'approved'])

/** 그 콘텐츠 · 페이지의 열린 검토 요청 (대기 · 승인) */
export function useOpenReview(kind: ReviewTarget, key: string | undefined) {
  const { data } = useReviews(undefined, key ? { kind, key } : undefined)
  return key ? data?.items?.find((r) => OPEN.has(r.status)) : undefined
}

/** [검토 요청] — 열린 요청이 있으면 그 상태 (T-287, CM-07 ②) */
export function RequestReviewButton({
  kind,
  targetKey,
  size = 'sm',
}: {
  kind: ReviewTarget
  targetKey: string
  size?: 'sm' | 'md'
}) {
  const open = useOpenReview(kind, targetKey)
  const request = useRequestReview()
  if (open) {
    return (
      <Link
        to="/admin/contents/review"
        className="inline-flex items-center gap-1 rounded-lg bg-amber-50 px-3 py-1.5 text-sm text-amber-800"
      >
        <ClipboardCheck className="h-4 w-4" aria-hidden />
        {open.status_label}
      </Link>
    )
  }
  return (
    <Button
      type="button"
      size={size}
      variant="secondary"
      loading={request.isPending}
      onClick={() =>
        request.mutate(
          { target_kind: kind, target_key: targetKey },
          {
            onSuccess: () => toast.success('검토를 요청했어요. 승인되면 발행돼요.'),
            onError: (err) => toast.error(pickErrorMessage(err, '검토를 요청하지 못했어요.')),
          }
        )
      }
    >
      <ClipboardCheck className="mr-1 h-4 w-4" aria-hidden />
      검토 요청
    </Button>
  )
}

/**
 * 콘텐츠 편집 위 안내 (T-287) — 공개 중인데 새 초안이 있으면 '공개본은 그대로',
 * [검토 요청](승인 흐름) · [새 초안 발행](발행 권한).
 */
export function ContentReviewBar({
  itemId,
  hasDraft,
  isDraft,
}: {
  itemId: string
  hasDraft: boolean
  isDraft: boolean
}) {
  const { canEdit, canPublish, approvalOn } = usePermissions()
  const publish = usePublishItem()
  if (!canEdit || (!hasDraft && !isDraft)) return null
  return (
    <div
      className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-blue-200 bg-blue-50 p-3 text-sm text-blue-900"
      role="note"
    >
      <span>
        {hasDraft
          ? '공개본과 다른 새 초안이 있어요. 홈페이지에는 발행할 때까지 공개본이 보여요.'
          : approvalOn
            ? '초안이에요. 검토를 요청하면 승인 뒤 공개돼요.'
            : '초안이에요. 바로 공개하거나 시각을 정해 예약할 수 있어요.'}
      </span>
      <span className="flex gap-2">
        {approvalOn && <RequestReviewButton kind="content_item" targetKey={itemId} />}
        {/* 예약 발행 (T-288) */}
        {canPublish && <ScheduleButton kind="content_item" targetKey={itemId} />}
        {canPublish && hasDraft && (
          <Button
            type="button"
            size="sm"
            loading={publish.isPending}
            onClick={() =>
              publish.mutate(itemId, {
                onSuccess: () => toast.success('새 초안을 발행했어요. 홈페이지에 반영됐어요.'),
                onError: (err) => toast.error(pickErrorMessage(err, '발행하지 못했어요.')),
              })
            }
          >
            새 초안 발행
          </Button>
        )}
      </span>
    </div>
  )
}
