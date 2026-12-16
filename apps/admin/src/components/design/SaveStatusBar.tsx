import { useEffect, useRef, useState } from 'react'
import { AlertCircle, CheckCircle2, History, Loader2 } from 'lucide-react'
import { useRetrySave } from '@/hooks/useDesignSession'
import type { Page } from '@/hooks/usePages'
import { PUBLISH_LABEL, needsPublish } from '@/lib/publishStatus'
import { countWrites } from '@/lib/designOps'
import { useDesignSessionStore } from '@/stores/designSessionStore'
import { useDesignStore } from '@/stores/designStore'

interface SaveStatusBarProps {
  pageId: string
  /** 발행 상태 (T-275) */
  publishStatus?: Page['publish_status']
  /** 마지막 페이지 버전 — 저장할 때마다 오른다 */
  version: number | null | undefined
}

const timeOf = (at: number) =>
  new Date(at).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })

/**
 * 디자인 편집기 하단 상태 줄 (T-271, PM-03) — ● 저장됨 / 저장 기다리는 중 / 저장 중 / 저장 실패(다시 시도),
 * 초안 버전, 변경 내역(이번 편집에서 한 변경 — 되돌리기 기록).
 */
export function SaveStatusBar({ pageId, version, publishStatus }: SaveStatusBarProps) {
  const status = useDesignSessionStore((s) => s.status)
  const error = useDesignSessionStore((s) => s.error)
  const waiting = useDesignSessionStore((s) => countWrites(s.writes))
  const past = useDesignSessionStore((s) => s.past)
  // 속성 패널 입력칸은 [저장]을 눌러야 저장된다 — 고친 채로는 '저장됨'이라 하지 않는다 (T-328)
  const formDirty = useDesignStore((s) => s.formDirty)
  const retry = useRetrySave(pageId)
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [open])

  return (
    <footer className="flex min-h-9 shrink-0 flex-wrap items-center gap-x-4 gap-y-1 border-t border-slate-200 bg-white px-3 text-xs text-slate-600">
      <span role="status" aria-live="polite" className="inline-flex items-center gap-1.5">
        {formDirty && status === 'saved' && (
          <>
            <span className="h-2 w-2 rounded-full bg-amber-500" aria-hidden />
            입력칸에 저장하지 않은 내용이 있어요 — 오른쪽 [저장]을 눌러 주세요
          </>
        )}
        {!formDirty && status === 'saved' && (
          <>
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" aria-hidden />
            저장됨
          </>
        )}
        {status === 'pending' && (
          <>
            <span className="h-2 w-2 rounded-full bg-amber-500" aria-hidden />
            저장 기다리는 중 ({waiting})
          </>
        )}
        {status === 'saving' && (
          <>
            <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-600" aria-hidden />
            저장 중…
          </>
        )}
        {status === 'error' && (
          <>
            <AlertCircle className="h-3.5 w-3.5 text-rose-600" aria-hidden />
            <span className="text-rose-700">저장 실패 — {error}</span>
          </>
        )}
      </span>
      {status === 'error' && (
        <button
          type="button"
          onClick={retry}
          className="rounded border border-rose-200 px-2 py-0.5 font-medium text-rose-700 hover:bg-rose-50"
        >
          다시 시도
        </button>
      )}
      {publishStatus && (
        <span
          className={`rounded px-1.5 py-0.5 ${
            needsPublish(publishStatus) ? 'bg-amber-50 text-amber-700' : 'bg-emerald-50 text-emerald-700'
          }`}
        >
          {PUBLISH_LABEL[publishStatus]}
          {needsPublish(publishStatus) && ' — [발행]해야 홈페이지에 보여요'}
        </span>
      )}
      {typeof version === 'number' && <span className="text-slate-500">마지막 버전 {version}</span>}
      <div ref={ref} className="relative ml-auto">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          className="inline-flex items-center gap-1 rounded px-2 py-0.5 hover:bg-slate-100"
        >
          <History className="h-3.5 w-3.5" aria-hidden />
          변경 내역 {past.length}
        </button>
        {open && (
          <div
            role="dialog"
            aria-label="변경 내역"
            className="absolute bottom-8 right-0 z-50 max-h-72 w-72 overflow-y-auto rounded-lg border border-slate-200 bg-white p-2 shadow-lg"
          >
            {past.length === 0 ? (
              <p className="p-2 text-slate-500">이번 편집에서 바꾼 것이 없어요.</p>
            ) : (
              <ol className="space-y-0.5">
                {[...past].reverse().map(({ op, at }, i) => (
                  <li key={`${at}-${i}`} className="flex justify-between gap-2 rounded px-2 py-1 hover:bg-slate-50">
                    <span className="truncate text-slate-700">{op.label}</span>
                    <time className="shrink-0 text-slate-400">{timeOf(at)}</time>
                  </li>
                ))}
              </ol>
            )}
            <p className="mt-1 border-t border-slate-100 px-2 pt-1 text-[11px] text-slate-400">
              섹션 추가 · 복제 · 삭제 뒤에는 되돌릴 수 없어 내역이 비워져요.
            </p>
          </div>
        )}
      </div>
    </footer>
  )
}
