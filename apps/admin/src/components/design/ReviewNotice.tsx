import { AlertTriangle } from 'lucide-react'
import { toast } from '@cms/ui'
import { useCanEdit } from '@/hooks/useCanEdit'
import { useConfirmReview } from '@/hooks/useConfirmReview'
import { useDesignSession } from '@/hooks/useDesignSession'
import type { DraftSection } from '@/hooks/usePageDraft'
import { pickErrorMessage } from '@/lib/errorMessages'
import { fieldLabel } from '@/lib/fieldLabels'
import { REVIEW_ALL, nextSpot, reviewMarks, reviewSpots } from '@/lib/reviewMarks'
import { useDesignStore } from '@/stores/designStore'

const markLabel = (mark: string) => (mark === REVIEW_ALL ? '블록 전체 (예시 글)' : fieldLabel(mark))

/**
 * 스튜디오 위쪽 "확인 필요 N곳 — [보기]" (T-396b, 스튜디오 기획 14.3).
 * [보기]를 누를 때마다 다음 자리를 고른다 — 캔버스 · 레이어 · 오른쪽 패널이 따라간다.
 */
export function ReviewBar({ sections }: { sections: DraftSection[] }) {
  const spots = reviewSpots(sections)
  const select = useDesignStore((s) => s.select)
  if (!spots.length) return null
  const go = () => {
    const now = useDesignStore.getState().selection
    const next = nextSpot(spots, now)
    if (next) select({ sectionId: next.sectionId, field: next.field }, 'tree')
  }
  return (
    <div
      role="status"
      aria-label="확인 필요"
      className="flex shrink-0 items-center gap-2 border-b border-amber-200 bg-amber-50 px-4 py-1.5 text-xs text-amber-900"
    >
      <AlertTriangle className="h-4 w-4 shrink-0 text-amber-500" aria-hidden />
      <span>
        <b>확인 필요 {spots.length}곳</b> — AI 가 예시로 넣은 가격 · 영업시간 · 주소 · 후기 등이에요. 확인해야 공개할 수
        있어요.
      </span>
      <button
        type="button"
        onClick={go}
        className="ml-auto shrink-0 rounded border border-amber-300 bg-white px-2 py-0.5 font-medium hover:bg-amber-100"
      >
        보기
      </button>
    </div>
  )
}

/** 고른 블록의 확인 필요 칸 + [확인했어요] (T-396b) — 칸을 고치면 저절로 풀린다 */
export function ReviewBox({ pageId, section }: { pageId: string; section: DraftSection }) {
  const marks = reviewMarks(section)
  const canEdit = useCanEdit()
  const confirm = useConfirmReview(pageId)
  const { flush } = useDesignSession(pageId)
  if (!marks.length) return null
  const ok = async (mark: string) => {
    // 고치던 글이 있으면 먼저 저장 — 초안을 다시 읽어도 잃지 않게
    if (!(await flush())) return
    confirm.mutate(
      { sectionId: section.id, field: mark === REVIEW_ALL ? null : mark },
      { onError: (error) => toast.error(pickErrorMessage(error, '확인 표시를 풀지 못했어요.')) }
    )
  }
  return (
    <section aria-label="확인 필요 칸" className="mx-3 mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs">
      <p className="flex items-center gap-1.5 font-semibold text-amber-900">
        <AlertTriangle className="h-3.5 w-3.5 text-amber-500" aria-hidden /> 확인 필요
      </p>
      <p className="mt-1 leading-relaxed text-amber-800">
        {marks.includes(REVIEW_ALL)
          ? 'AI 가 예시 글을 넣은 블록이에요. 실제 내용인지 확인한 뒤 [확인했어요]를 눌러 주세요.'
          : 'AI 가 예시로 넣은 정보예요. 실제 정보로 고치면 저절로 풀리고, 이대로 맞으면 [확인했어요]를 눌러 주세요.'}
      </p>
      <ul className="mt-2 space-y-1">
        {marks.map((mark) => (
          <li key={mark} className="flex items-center gap-2 rounded bg-white px-2 py-1">
            <span className="min-w-0 flex-1 truncate text-slate-800">{markLabel(mark)}</span>
            {canEdit && (
              <button
                type="button"
                onClick={() => void ok(mark)}
                disabled={confirm.isPending}
                aria-label={`${markLabel(mark)} 확인했어요`}
                className="shrink-0 rounded border border-amber-300 px-2 py-0.5 font-medium text-amber-900 hover:bg-amber-100 disabled:opacity-50"
              >
                확인했어요
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}
