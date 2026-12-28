import { useState } from 'react'
import { ArrowDown, ArrowUp, X } from 'lucide-react'
import type { PlanPage, PlanResponse, StartUsage } from '@/hooks/useAiStart'
import {
  BLOCK_MAX,
  HOME_KEY,
  PAGE_MAX,
  addBlock,
  addPage,
  addableBlocks,
  addablePages,
  moveBlock,
  removeBlock,
  removePage,
  reviewCount,
} from '@/lib/aiStartPlan'

interface StartPlanStepProps {
  plan: PlanResponse
  usage: StartUsage
  onBack: () => void
}

/**
 * ③ 구성안 (T-394b) — 템플릿 3개 중 고르고, 페이지 · 블록을 빼거나 더하거나 순서를 바꾼다.
 * 템플릿마다 고친 구성안을 따로 기억한다. [초안 만들기]는 T-395.
 */
export function StartPlanStep({ plan, usage, onBack }: StartPlanStepProps) {
  const [code, setCode] = useState(plan.plans[0]?.code ?? '')
  const [edited, setEdited] = useState<Record<string, PlanPage[]>>(() =>
    Object.fromEntries(plan.plans.map((p) => [p.code, p.pages])),
  )
  const [pageKey, setPageKey] = useState(HOME_KEY)

  const pages = edited[code] ?? []
  const catalog = plan.catalogs[code] ?? []
  const current = pages.find((p) => p.key === pageKey) ?? pages[0]
  const setPages = (next: PlanPage[]) => setEdited((e) => ({ ...e, [code]: next }))
  const morePages = addablePages(pages, catalog)
  const moreBlocks = current ? addableBlocks(pages, catalog, current.key) : []
  const review = reviewCount(pages)

  if (plan.plans.length === 0) {
    return (
      <div className="space-y-4">
        <p className="text-sm text-slate-600">고를 수 있는 템플릿이 없어요. 요금제를 확인해 주세요.</p>
        <button type="button" onClick={onBack} className="text-sm underline">
          이전
        </button>
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-semibold text-slate-900">이렇게 만들어 볼게요</h2>
        <p className="text-sm text-slate-500">
          템플릿을 고르고, 페이지와 블록을 빼거나 더하거나 순서를 바꿀 수 있어요.
        </p>
      </div>

      <div role="radiogroup" aria-label="추천 템플릿" className="grid gap-3 sm:grid-cols-3">
        {plan.plans.map((p, i) => (
          <button
            key={p.code}
            type="button"
            role="radio"
            aria-checked={p.code === code}
            onClick={() => {
              setCode(p.code)
              setPageKey(HOME_KEY)
            }}
            className={`rounded-lg border p-4 text-left ${
              p.code === code ? 'border-blue-600 ring-2 ring-blue-100' : 'border-slate-200 hover:border-slate-300'
            }`}
          >
            <span className="block text-sm font-semibold text-slate-900">
              {p.name}
              {i === 0 && <span className="ml-2 text-xs font-normal text-blue-600">추천 1순위</span>}
            </span>
            <span className="mt-1 block text-xs text-slate-500">{p.reason}</span>
          </button>
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-[14rem_1fr]">
        <div>
          <h3 className="mb-2 text-sm font-medium text-slate-700">페이지 {pages.length}개</h3>
          <ul aria-label="만들 페이지" className="space-y-1.5">
            {pages.map((p) => (
              <li
                key={p.key}
                className={`flex items-center justify-between rounded-md border px-3 py-2 text-sm ${
                  current?.key === p.key ? 'border-blue-600 bg-blue-50' : 'border-slate-200'
                }`}
              >
                <button
                  type="button"
                  aria-current={current?.key === p.key ? 'true' : undefined}
                  onClick={() => setPageKey(p.key)}
                  className="min-w-0 flex-1 truncate text-left"
                >
                  {p.title}
                </button>
                {p.key !== HOME_KEY && (
                  <button
                    type="button"
                    aria-label={`${p.title} 페이지 빼기`}
                    onClick={() => {
                      setPages(removePage(pages, p.key))
                      if (pageKey === p.key) setPageKey(HOME_KEY)
                    }}
                    className="ml-2 text-slate-400 hover:text-red-600"
                  >
                    <X className="h-4 w-4" aria-hidden />
                  </button>
                )}
              </li>
            ))}
          </ul>
          {morePages.length > 0 && pages.length < PAGE_MAX && (
            <select
              aria-label="페이지 더하기"
              value=""
              onChange={(e) => {
                setPages(addPage(pages, catalog, e.target.value))
                setPageKey(e.target.value)
              }}
              className="mt-2 w-full rounded-md border border-dashed border-blue-300 px-2 py-2 text-sm text-blue-700"
            >
              <option value="">+ 페이지 더하기</option>
              {morePages.map((p) => (
                <option key={p.key} value={p.key}>
                  {p.title}
                </option>
              ))}
            </select>
          )}
        </div>

        {current && (
          <div>
            <h3 className="mb-2 text-sm font-medium text-slate-700">
              {current.title} — 블록 {current.blocks.length}개
            </h3>
            <ol aria-label={`${current.title} 블록`} className="space-y-1.5">
              {current.blocks.map((b, i) => (
                <li
                  key={b.ref}
                  className="flex items-center gap-2 rounded-md border border-slate-200 px-3 py-2 text-sm"
                >
                  <span className="min-w-0 flex-1">
                    <span className="text-slate-900">{b.label}</span>
                    {b.look && <em className="ml-2 text-xs not-italic text-slate-500">{b.look}</em>}
                    {b.review && (
                      <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 text-xs text-amber-800">
                        확인 필요
                      </span>
                    )}
                  </span>
                  <button
                    type="button"
                    aria-label={`${b.label} 위로`}
                    disabled={i === 0}
                    onClick={() => setPages(moveBlock(pages, current.key, b.ref, -1))}
                    className="text-slate-400 hover:text-slate-700 disabled:opacity-30"
                  >
                    <ArrowUp className="h-4 w-4" aria-hidden />
                  </button>
                  <button
                    type="button"
                    aria-label={`${b.label} 아래로`}
                    disabled={i === current.blocks.length - 1}
                    onClick={() => setPages(moveBlock(pages, current.key, b.ref, 1))}
                    className="text-slate-400 hover:text-slate-700 disabled:opacity-30"
                  >
                    <ArrowDown className="h-4 w-4" aria-hidden />
                  </button>
                  <button
                    type="button"
                    aria-label={`${b.label} 빼기`}
                    disabled={current.blocks.length <= 1}
                    onClick={() => setPages(removeBlock(pages, current.key, b.ref))}
                    className="text-slate-400 hover:text-red-600 disabled:opacity-30"
                  >
                    <X className="h-4 w-4" aria-hidden />
                  </button>
                </li>
              ))}
            </ol>
            {moreBlocks.length > 0 && current.blocks.length < BLOCK_MAX && (
              <select
                aria-label="블록 더하기"
                value=""
                onChange={(e) => setPages(addBlock(pages, catalog, current.key, e.target.value))}
                className="mt-2 w-full rounded-md border border-dashed border-blue-300 px-2 py-2 text-sm text-blue-700"
              >
                <option value="">+ 블록 더하기</option>
                {moreBlocks.map((b) => (
                  <option key={b.ref} value={b.ref}>
                    {b.label}
                  </option>
                ))}
              </select>
            )}
          </div>
        )}
      </div>

      <div className="space-y-1 rounded-lg bg-slate-50 p-4 text-sm text-slate-700">
        <p>
          <b>사용량</b> — 처음 만들기는 이번 달 {usage.limit}번 중 {usage.used}번 썼어요. 초안
          만들기 때 1번을 써요. 글 다듬기 횟수와는 따로예요.
        </p>
        {review > 0 && <p>확인 필요 블록 {review}개 — 만든 뒤 사장님이 직접 확인해 주세요.</p>}
        <p className="text-xs text-slate-500">
          이미 홈페이지가 있으면 초안에만 만들고, 지금 상태를 버전으로 남겨요. 공개 전까지
          방문자에게 보이는 홈페이지는 그대로예요.
        </p>
      </div>

      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="h-10 rounded-lg border border-slate-300 px-4 text-sm text-slate-700 hover:bg-slate-50"
        >
          이전
        </button>
        <div className="flex items-center gap-3">
          <span className="text-xs text-slate-500">
            {usage.remaining === 0
              ? '이번 달 처음 만들기를 다 썼어요.'
              : '다음 업데이트에서 만들 수 있어요.'}
          </span>
          <button
            type="button"
            disabled
            className="h-10 cursor-not-allowed rounded-lg bg-slate-300 px-5 text-sm font-medium text-white"
          >
            초안 만들기
          </button>
        </div>
      </div>
    </div>
  )
}
