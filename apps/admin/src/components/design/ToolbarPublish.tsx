import { type ReactNode, useState } from 'react'
import { useNavigate } from 'react-router'
import { History } from 'lucide-react'
import { toast } from '@cms/ui'
import { RequestReviewButton } from '@/components/contents/ReviewBar'
import { ScheduleButton } from '@/components/contents/ScheduleButton'
import { ToolbarMenu, type ToolbarMenuEntry } from '@/components/design/ToolbarMenu'
import { PublishHistory } from '@/components/pages/PublishControls'
import { useCanEdit } from '@/hooks/useCanEdit'
import type { Page } from '@/hooks/usePages'
import type { CheckIssue } from '@/hooks/usePageVersions'
import { PUBLISH_LOCKED_MESSAGE, usePermissions } from '@/hooks/usePermissions'
import { usePublishFlow } from '@/hooks/usePublishFlow'
import { useCancelSchedule, useSchedules } from '@/hooks/useSchedules'
import { pickErrorMessage } from '@/lib/errorMessages'
import { versionsPagePath } from '@/lib/pageVersions'
import { needsPublish } from '@/lib/publishStatus'
import { useDesignSessionStore } from '@/stores/designSessionStore'

interface ToolbarPublishProps {
  page: Page
  beforePublish: () => Promise<boolean>
  onIssue: (issue: CheckIssue) => void
  onPreview: () => void
  /** 이번에 고친 것을 하나 되돌린다 — [기록 ▾] 의 '이번에 고친 것' 줄 */
  undo: () => void
  /** [기록 ▾] 과 [발행] 사이 (확대 비율) */
  between?: ReactNode
}

const MOD = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl+'
/** [기록 ▾] 에 보일 최근 변경 수 */
const RECENT = 6

/**
 * 스튜디오 위 막대 오른쪽 (T-405c, 디자인 판 목업) — [기록 ▾] · (확대) · [발행 | ▾].
 * 예전 [발행 이력] · [버전] · [예약 발행] 단추를 펼침으로 모았다. 할 수 있는 일은 그대로다.
 */
export function ToolbarPublish({ page, beforePublish, onIssue, onPreview, undo, between }: ToolbarPublishProps) {
  const canEdit = useCanEdit()
  const { canPublish } = usePermissions()
  const flow = usePublishFlow(page, beforePublish, { withFloating: true, onIssue })
  const navigate = useNavigate()
  const [historyOpen, setHistoryOpen] = useState(false)
  const [scheduleOpen, setScheduleOpen] = useState(false)
  const past = useDesignSessionStore((s) => s.past)
  const schedule = useSchedules('scheduled', { kind: 'page', key: page.page_key }).data?.items?.[0]
  const cancel = useCancelSchedule()
  const pending = needsPublish(page.publish_status)
  const published = page.publish_status === 'published' || page.publish_status === 'changed'

  const recent = past.slice(-RECENT).reverse()
  const history: ToolbarMenuEntry[] = [
    { key: 'publications', label: '발행 이력', onSelect: () => setHistoryOpen(true) },
    {
      key: 'versions',
      label: '버전 — 저장해 둔 모습으로 돌아가기',
      onSelect: () => navigate(versionsPagePath(page.page_key)),
    },
    '-',
    { heading: recent.length ? `이번에 고친 것 — 누르면 그 전으로 (${MOD}Z)` : '이번에 고친 것이 아직 없어요' },
    ...recent.map((entry, i) => ({
      key: `undo-${past.length - i}`,
      label: entry.op.label,
      disabled: !canEdit,
      // 맨 위(가장 최근)는 한 번, 그 아래는 그만큼 더 되돌린다
      onSelect: () => {
        for (let n = 0; n <= i; n += 1) undo()
      },
    })),
  ]

  const more: ToolbarMenuEntry[] = [
    schedule
      ? {
          key: 'schedule-cancel',
          label: `예약 취소 — ${schedule.run_at_local} (${schedule.timezone_label})`,
          onSelect: () =>
            cancel.mutate(schedule.id, {
              onSuccess: () => toast.success('예약을 취소했어요.'),
              onError: (err) => toast.error(pickErrorMessage(err, '예약을 취소하지 못했어요.')),
            }),
        }
      : { key: 'schedule', label: '예약 발행 — 날짜 · 시간 정하기', onSelect: () => setScheduleOpen(true) },
    {
      key: 'unpublish',
      label: '발행 취소 — 이전 발행본 · 비공개로',
      disabled: !published,
      onSelect: () => setHistoryOpen(true),
    },
    { key: 'preview', label: '발행 전에 미리보기', hint: `${MOD}P`, onSelect: onPreview },
  ]

  return (
    <>
      <ToolbarMenu
        label="기록"
        title="기록 — 발행 이력 · 버전 · 이번에 고친 것"
        alignRight
        trigger={
          <>
            <History className="h-4 w-4" aria-hidden />
            <span className="text-[9px] opacity-70" aria-hidden>
              ▾
            </span>
          </>
        }
        entries={history}
      />
      {between}
      <span className="mx-1 h-5 w-px shrink-0 bg-[#e6e6e6]" aria-hidden />
      {canEdit && canPublish && (
        <div className="flex shrink-0">
          <button
            type="button"
            onClick={() => void flow.run()}
            disabled={flow.busy}
            title={pending ? '저장한 초안을 홈페이지에 공개해요' : '이미 공개된 그대로예요'}
            className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-l-md bg-[#0d99ff] px-3.5 text-xs font-semibold text-white hover:bg-[#0b88e6] disabled:opacity-50"
          >
            발행
            {pending && <span className="h-1.5 w-1.5 rounded-full bg-amber-300" aria-label="발행 안 된 변경 있음" />}
          </button>
          <ToolbarMenu
            label="발행 더 보기"
            alignRight
            trigger={<span className="text-[10px]">▾</span>}
            entries={more}
            className="[&>button]:h-8 [&>button]:min-w-0 [&>button]:rounded-l-none [&>button]:rounded-r-md [&>button]:border-l [&>button]:border-white/35 [&>button]:bg-[#0d99ff] [&>button]:px-2 [&>button]:text-white [&>button:hover]:bg-[#0b88e6]"
          />
        </div>
      )}
      {/* 발행 권한이 없으면 검토 요청 (T-287) — 승인되면 발행자가 발행 */}
      {canEdit && !canPublish && (
        <span title={PUBLISH_LOCKED_MESSAGE}>
          <RequestReviewButton kind="page" targetKey={page.page_key} size="sm" />
        </span>
      )}
      {historyOpen && <PublishHistory page={page} onClose={() => setHistoryOpen(false)} />}
      {canEdit && canPublish && (
        <ScheduleButton
          kind="page"
          targetKey={page.page_key}
          dialogOpen={scheduleOpen}
          onDialogClose={() => setScheduleOpen(false)}
        />
      )}
      {flow.dialog}
    </>
  )
}
