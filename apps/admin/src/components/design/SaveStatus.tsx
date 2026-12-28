import { useEffect, useRef, useState } from 'react'
import { AlertCircle, Cloud, Loader2 } from 'lucide-react'
import { useRetrySave } from '@/hooks/useDesignSession'
import type { Page } from '@/hooks/usePages'
import { PUBLISH_LABEL, needsPublish } from '@/lib/publishStatus'
import { countWrites } from '@/lib/designOps'
import { useDesignSessionStore } from '@/stores/designSessionStore'
import { useDesignStore } from '@/stores/designStore'

interface SaveStatusProps {
  pageId: string
  /** 발행 상태 (T-275) */
  publishStatus?: Page['publish_status']
  /** 마지막 페이지 버전 — 저장할 때마다 오른다 */
  version: number | null | undefined
}

const timeOf = (at: number) =>
  new Date(at).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })

/**
 * 저장 상태 (T-271 → T-376 상단으로) — ☁ 저장됨 / 저장 기다리는 중 / 저장 중 / 저장 실패(다시 시도).
 * 누르면 발행 상태 · 초안 버전 · 변경 내역(이번 편집에서 한 변경 — 되돌리기 기록)을 연다.
 */
export function SaveStatus({ pageId, version, publishStatus }: SaveStatusProps) {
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
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div ref={ref} className="relative flex items-center gap-1 text-xs text-slate-500">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={`변경 내역 ${past.length}`}
        title="저장 상태 · 변경 내역"
        className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-md px-2 hover:bg-slate-100"
      >
        <span role="status" aria-live="polite" className="inline-flex items-center gap-1.5 [&>span]:max-[1440px]:sr-only">
          {status === 'saving' ? (
            <Loader2 className="h-4 w-4 animate-spin text-[#0d99ff]" aria-hidden />
          ) : status === 'error' ? (
            <AlertCircle className="h-4 w-4 text-rose-600" aria-hidden />
          ) : (
            // 좁은 화면에서는 글자를 숨기므로 색으로도 — 기다리는 중 · 입력칸 저장 안 됨은 주황
            <Cloud
              className={`h-4 w-4 ${status === 'pending' || formDirty ? 'text-amber-600' : ''}`}
              aria-hidden
            />
          )}
          {formDirty && status === 'saved' && (
            <span className="text-amber-700" title="입력칸에 저장하지 않은 내용이 있어요 — 오른쪽 [저장]을 눌러 주세요">
              입력칸 저장 안 됨
            </span>
          )}
          {!formDirty && status === 'saved' && <span className="text-[#007be5]">저장됨</span>}
          {status === 'pending' && <span className="text-amber-700">저장 기다리는 중 ({waiting})</span>}
          {status === 'saving' && <span>저장 중…</span>}
          {status === 'error' && (
            <span className="max-w-64 truncate text-rose-700" title={error ?? undefined}>
              저장 실패{error ? ` — ${error}` : ''}
            </span>
          )}
        </span>
      </button>
      {status === 'error' && (
        <button
          type="button"
          onClick={retry}
          className="h-7 whitespace-nowrap rounded border border-rose-200 px-2 font-medium text-rose-700 hover:bg-rose-50"
        >
          다시 시도
        </button>
      )}
      {/* 발행 상태 (T-275) — 저장과 따로, 늘 보이게 */}
      {publishStatus && (
        <span
          className={`hidden whitespace-nowrap rounded px-1.5 py-0.5 text-[11px] font-medium 2xl:inline ${
            needsPublish(publishStatus) ? 'bg-amber-50 text-amber-700' : 'bg-emerald-50 text-emerald-700'
          }`}
        >
          {PUBLISH_LABEL[publishStatus]}
        </span>
      )}
      {open && (
        <div
          role="dialog"
          aria-label="변경 내역"
          className="absolute right-0 top-10 z-50 w-72 rounded-lg border border-slate-200 bg-white p-2 text-xs shadow-lg"
        >
          {formDirty && (
            <p className="mb-1 rounded bg-amber-50 px-2 py-1 text-amber-800">
              입력칸에 저장하지 않은 내용이 있어요 — 오른쪽 [저장]을 눌러 주세요
            </p>
          )}
          <div className="flex flex-wrap items-center gap-2 px-2 py-1">
            {publishStatus && needsPublish(publishStatus) && (
              <span className="text-amber-700">
                {PUBLISH_LABEL[publishStatus]} — [발행]해야 홈페이지에 보여요
              </span>
            )}
            {typeof version === 'number' && <span className="text-slate-500">마지막 버전 {version}</span>}
          </div>
          <p className="mt-1 border-t border-slate-100 px-2 pt-2 font-medium text-slate-700">
            변경 내역 {past.length}
          </p>
          <div className="max-h-64 overflow-y-auto">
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
          </div>
          <p className="mt-1 border-t border-slate-100 px-2 pt-1 text-[11px] text-slate-400">
            섹션 추가 · 복제 · 삭제 뒤에는 되돌릴 수 없어 내역이 비워져요.
          </p>
        </div>
      )}
    </div>
  )
}
