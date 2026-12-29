import { useState } from 'react'
import { CalendarClock } from 'lucide-react'
import { Button, Modal, toast } from '@cms/ui'
import type { ReviewTarget } from '@/hooks/useReviews'
import {
  DEFAULT_TIMEZONES,
  useCancelSchedule,
  useCreateSchedule,
  useSchedules,
} from '@/hooks/useSchedules'
import { pickErrorMessage } from '@/lib/errorMessages'

/** 한 시간 뒤 정각 — 입력 칸의 처음 값 (그 기기 시각 기준) */
const nextHour = () => {
  const d = new Date(Date.now() + 60 * 60 * 1000)
  d.setMinutes(0, 0, 0)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:00`
}

/**
 * [예약 발행] (T-288, CM-07 ③) — 날짜 · 시각 · 시간대(기본 한국)를 골라 그때 발행.
 * 예약이 있으면 그 시각과 [예약 취소]. 발행 권한이 있는 사람에게만 보인다(서버도 막는다).
 */
export function ScheduleButton({
  kind,
  targetKey,
  size = 'sm',
  dialogOpen,
  onDialogClose,
}: {
  kind: ReviewTarget
  targetKey: string
  size?: 'sm' | 'md'
  /**
   * 창만 쓸 때 (T-405c, 스튜디오 위 막대 [발행 ▾] 펼침) — 단추 · 예약 표시 없이 이 값대로 창을 연다.
   * 줄 때는 onDialogClose 도 준다.
   */
  dialogOpen?: boolean
  onDialogClose?: () => void
}) {
  const list = useSchedules('scheduled', { kind, key: targetKey }).data
  const create = useCreateSchedule()
  const cancel = useCancelSchedule()
  const [ownOpen, setOwnOpen] = useState(false)
  const dialogOnly = dialogOpen !== undefined
  const open = dialogOnly ? dialogOpen : ownOpen
  const setOpen = (next: boolean) => (dialogOnly ? !next && onDialogClose?.() : setOwnOpen(next))
  const [when, setWhen] = useState(nextHour)
  const [timezone, setTimezone] = useState('Asia/Seoul')
  const current = list?.items?.[0]
  const zones =
    list?.timezones && Object.keys(list.timezones).length ? list.timezones : DEFAULT_TIMEZONES

  if (current && !dialogOnly) {
    return (
      <span className="inline-flex items-center gap-2 rounded-lg bg-violet-50 px-3 py-1.5 text-sm text-violet-800">
        <CalendarClock className="h-4 w-4" aria-hidden />
        예약 {current.run_at_local} ({current.timezone_label})
        <button
          type="button"
          className="text-xs underline"
          disabled={cancel.isPending}
          onClick={() =>
            cancel.mutate(current.id, {
              onSuccess: () => toast.success('예약을 취소했어요.'),
              onError: (err) => toast.error(pickErrorMessage(err, '예약을 취소하지 못했어요.')),
            })
          }
        >
          예약 취소
        </button>
      </span>
    )
  }

  return (
    <>
      {!dialogOnly && (
        <Button type="button" size={size} variant="secondary" onClick={() => setOpen(true)}>
          <CalendarClock className="mr-1 h-4 w-4" aria-hidden />
          예약 발행
        </Button>
      )}
      <Modal open={open} onClose={() => setOpen(false)} title="예약 발행">
        <div className="space-y-4 text-sm">
          <p className="text-slate-600">
            정한 시각에 지금 초안을 홈페이지에 발행해요. 그 전까지는 지금 공개본이 보여요.
          </p>
          <label className="block">
            <span className="mb-1 block font-medium text-slate-700">발행 시각</span>
            <input
              type="datetime-local"
              value={when}
              onChange={(e) => setWhen(e.target.value)}
              className="h-10 w-full rounded-lg border border-slate-300 px-3"
            />
          </label>
          <label className="block">
            <span className="mb-1 block font-medium text-slate-700">시간대</span>
            <select
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3"
            >
              {Object.entries(zones).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              취소
            </Button>
            <Button
              type="button"
              loading={create.isPending}
              disabled={!when}
              onClick={() =>
                create.mutate(
                  { target_kind: kind, target_key: targetKey, run_at: when, timezone },
                  {
                    onSuccess: (row) => {
                      setOpen(false)
                      toast.success(
                        `${row.run_at_local} (${row.timezone_label})에 발행하도록 예약했어요.`
                      )
                    },
                    onError: (err) => toast.error(pickErrorMessage(err, '예약하지 못했어요.')),
                  }
                )
              }
            >
              예약
            </Button>
          </div>
        </div>
      </Modal>
    </>
  )
}
