import { useState } from 'react'
import { ArrowDown, ArrowUp, Lock, RotateCcw, Sparkles } from 'lucide-react'
import type { TransitionPlan, TransitionPlanUpdate } from '@/hooks/useTransitionPlans'
import { SwitchBadge } from '@/components/templates/SwitchDetailPanel'
import { layoutLabel, MOVABLE, orderedSections } from '@/lib/transitionChoices'

interface TransitionBlockChoicesProps {
  plan: TransitionPlan
  pageKey: string
  pending: boolean
  onChange: (body: Omit<TransitionPlanUpdate, 'version'>) => void
}

/**
 * 블록별 다른 디자인 · 위치 · 기본 배치로 복원 (T-362, 전환 기획서 3장 4단계).
 * 다른 디자인은 항목을 하나도 잃지 않는 공통 디자인만 고를 수 있다.
 * AI 가 고른 블록은 'AI 추천'과 이유를 보여 준다 — 직접 고르거나 복원하면 잠긴다 (T-364).
 */
const TransitionBlockChoices = ({
  plan,
  pageKey,
  pending,
  onChange,
}: TransitionBlockChoicesProps) => {
  const [reasonOpen, setReasonOpen] = useState<string>()
  const page = plan.detail.pages.find((p) => p.page_key === pageKey)
  if (!page) return null
  const sections = orderedSections(page, plan.manual_choices.orders?.[pageKey])
  const movable = sections.filter((s) => MOVABLE.has(s.result)).map((s) => s.id)

  const move = (id: string, step: -1 | 1) => {
    const next = [...movable]
    const from = next.indexOf(id)
    const to = from + step
    if (from < 0 || to < 0 || to >= next.length) return
    ;[next[from], next[to]] = [next[to], next[from]]
    onChange({ orders: { [pageKey]: next } })
  }

  return (
    <section aria-label={`${page.title} 블록`} className="space-y-2">
      <h2 className="font-semibold text-slate-800">{page.title} 블록</h2>
      <ul className="space-y-2">
        {sections.map((section) => {
          const design = section.design
          const index = movable.indexOf(section.id)
          return (
            <li
              key={section.id}
              aria-label={section.label}
              className="space-y-1.5 rounded-lg border border-slate-200 px-2 py-1.5"
            >
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="min-w-0 flex-1 truncate">{section.label}</span>
                <SwitchBadge result={section.result} />
                {design?.locked && (
                  <span className="inline-flex items-center gap-0.5 text-xs text-blue-700">
                    <Lock className="h-3 w-3" aria-hidden />
                    직접 고름
                  </span>
                )}
                {design?.ai && (
                  <span className="inline-flex items-center gap-0.5 text-xs text-violet-700">
                    <Sparkles className="h-3 w-3" aria-hidden />
                    AI 추천
                  </span>
                )}
              </div>
              {design?.ai && (
                <div className="text-xs text-slate-600">
                  <button
                    type="button"
                    aria-expanded={reasonOpen === section.id}
                    onClick={() =>
                      setReasonOpen(reasonOpen === section.id ? undefined : section.id)
                    }
                    className="text-violet-700 underline-offset-2 hover:underline"
                  >
                    이유 보기
                  </button>
                  {reasonOpen === section.id && <p className="mt-0.5">{design.ai.message}</p>}
                </div>
              )}
              {(design || index >= 0) && (
                <div className="flex flex-wrap items-center gap-1">
                  {design && (
                    <label className="flex items-center gap-1 text-xs text-slate-600">
                      다른 디자인
                      <select
                        value={design.layout}
                        disabled={pending}
                        onChange={(e) => onChange({ layouts: { [section.id]: e.target.value } })}
                        className="rounded border border-slate-300 px-1 py-0.5 text-xs"
                      >
                        {design.candidates.map((layout) => (
                          <option key={layout} value={layout}>
                            {layoutLabel(layout)}
                            {layout === design.default ? ' (기본)' : ''}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  {index >= 0 && movable.length > 1 && (
                    <>
                      <button
                        type="button"
                        aria-label={`${section.label} 위로`}
                        disabled={pending || index === 0}
                        onClick={() => move(section.id, -1)}
                        className="rounded p-0.5 text-slate-500 hover:bg-slate-100 disabled:opacity-40"
                      >
                        <ArrowUp className="h-3.5 w-3.5" aria-hidden />
                      </button>
                      <button
                        type="button"
                        aria-label={`${section.label} 아래로`}
                        disabled={pending || index === movable.length - 1}
                        onClick={() => move(section.id, 1)}
                        className="rounded p-0.5 text-slate-500 hover:bg-slate-100 disabled:opacity-40"
                      >
                        <ArrowDown className="h-3.5 w-3.5" aria-hidden />
                      </button>
                    </>
                  )}
                  {(design?.locked || design?.ai) && (
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => onChange({ layouts: { [section.id]: null } })}
                      className="inline-flex items-center gap-0.5 rounded px-1 text-xs text-slate-500 hover:bg-slate-100"
                    >
                      <RotateCcw className="h-3 w-3" aria-hidden />
                      기본 배치로 복원
                    </button>
                  )}
                </div>
              )}
            </li>
          )
        })}
      </ul>
      {plan.manual_choices.orders?.[pageKey] && (
        <button
          type="button"
          disabled={pending}
          onClick={() =>
            onChange({
              orders: {
                [pageKey]: page.sections.filter((s) => MOVABLE.has(s.result)).map((s) => s.id),
              },
            })
          }
          className="inline-flex items-center gap-0.5 text-xs text-slate-500 hover:text-slate-700"
        >
          <RotateCcw className="h-3 w-3" aria-hidden />
          순서를 기본으로
        </button>
      )}
    </section>
  )
}

export default TransitionBlockChoices
