import { useState } from 'react'
import { useTransitionMetrics } from '@/hooks/useTransitionMetrics'

const PERIODS = [7, 30, 90] as const

const percent = (value: number | null) =>
  value === null ? '—' : `${Math.round(value * 1000) / 10}%`

interface StatProps {
  label: string
  value: string
  hint: string
}

const Stat = ({ label, value, hint }: StatProps) => (
  <div className="rounded-lg bg-slate-50 p-3">
    <p className="text-xs font-medium text-slate-500">{label}</p>
    <p className="mt-1 text-lg font-bold text-slate-900">{value}</p>
    <p className="mt-0.5 text-xs text-slate-400">{hint}</p>
  </div>
)

/**
 * 템플릿 전환 출시 지표 (T-365b, 전환 기획서 7장) — 완료율 · 직접 바꾼 블록 비율 ·
 * AI 추천 유지율 · 전환당 AI 비용 · 되돌리기 사유.
 */
export function TransitionMetricsCard() {
  const [days, setDays] = useState<number>(30)
  const { data, isLoading, isError } = useTransitionMetrics(days)

  return (
    <section
      className="rounded-xl border border-slate-200 bg-white p-5"
      aria-labelledby="transition-metrics-title"
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 id="transition-metrics-title" className="text-sm font-semibold text-slate-900">
          템플릿 전환 지표
        </h2>
        <select
          aria-label="기간"
          className="rounded-md border border-slate-300 px-2 py-1 text-xs"
          value={days}
          onChange={(e) => setDays(Number(e.target.value))}
        >
          {PERIODS.map((d) => (
            <option key={d} value={d}>
              최근 {d}일
            </option>
          ))}
        </select>
      </div>

      {isLoading && <p className="text-sm text-slate-400">불러오는 중…</p>}
      {isError && <p className="text-sm text-red-500">전환 지표를 불러오지 못했습니다.</p>}

      {data && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat
              label="전환 완료율"
              value={percent(data.completion_rate)}
              hint={`전환안 ${data.plans_created}개 중 ${data.applied}개 적용`}
            />
            <Stat
              label="직접 바꾼 블록"
              value={percent(data.manual_ratio)}
              hint={`블록 ${data.blocks}개 중 ${data.manual_blocks}개`}
            />
            <Stat
              label="AI 추천 유지율"
              value={percent(data.ai_keep_rate)}
              hint={`추천 ${data.ai_recommended}개 중 ${data.ai_kept}개 그대로 적용`}
            />
            <Stat
              label="전환당 AI 비용"
              value={
                data.ai_cost_per_transition_usd === null
                  ? '—'
                  : `$${data.ai_cost_per_transition_usd}`
              }
              hint={`토큰 ${data.ai_tokens.toLocaleString()} · 추정 $${data.ai_cost_usd}`}
            />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">
              되돌리기 사유 (모두 {data.rollbacks}번)
            </p>
            <ul className="mt-1 space-y-0.5 text-sm text-slate-600">
              {data.rollback_reasons.map((r) => (
                <li key={r.reason} className="flex justify-between">
                  <span>{r.label}</span>
                  <span className="text-slate-400">{r.count}번</span>
                </li>
              ))}
            </ul>
            {data.rollback_notes.length > 0 && (
              <ul className="mt-2 list-disc space-y-0.5 pl-5 text-xs text-slate-500">
                {data.rollback_notes.map((note, i) => (
                  <li key={i}>{note}</li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </section>
  )
}
