import type { StartQuestion } from '@/hooks/useAiStart'

interface StartQuestionsStepProps {
  questions: StartQuestion[]
  answers: Record<string, string>
  onAnswer: (id: string, value: string) => void
  onBack: () => void
  onNext: () => void
  busy: boolean
  failed: boolean
}

const ANSWER_MAX = 200

/** ② 짧은 질문 (T-394b) — 모르면 건너뛰기, 그 자리는 확인 필요로 남는다 */
export function StartQuestionsStep({
  questions,
  answers,
  onAnswer,
  onBack,
  onNext,
  busy,
  failed,
}: StartQuestionsStepProps) {
  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-semibold text-slate-900">몇 가지만 더 여쭤볼게요</h2>
        <p className="text-sm text-slate-500">
          모자란 것만, 최대 3개예요. 모르면 건너뛰세요 — 그 자리는 ‘확인 필요’로 남겨요.
        </p>
      </div>

      <ul className="space-y-3">
        {questions.map((q) => {
          const value = answers[q.id] ?? ''
          return (
            <li key={q.id} className="rounded-lg border border-slate-200 p-4">
              <div className="flex items-start justify-between gap-3">
                <p id={`${q.id}-text`} className="text-sm font-semibold text-slate-900">
                  {q.text}
                </p>
                <button
                  type="button"
                  disabled={!value}
                  onClick={() => onAnswer(q.id, '')}
                  aria-label={`${q.text} 건너뛰기`}
                  className="shrink-0 text-xs text-slate-500 underline disabled:no-underline disabled:opacity-50"
                >
                  {value ? '건너뛰기' : '건너뜀'}
                </button>
              </div>
              {q.kind === 'choice' ? (
                <div role="group" aria-labelledby={`${q.id}-text`} className="mt-2 flex flex-wrap gap-2">
                  {q.choices.map((c) => (
                    <button
                      key={c}
                      type="button"
                      aria-pressed={value === c}
                      onClick={() => onAnswer(q.id, value === c ? '' : c)}
                      className={`rounded-full border px-3 py-1.5 text-sm ${
                        value === c
                          ? 'border-blue-600 bg-blue-50 font-semibold text-blue-700'
                          : 'border-slate-200 text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              ) : (
                <input
                  type="text"
                  aria-labelledby={`${q.id}-text`}
                  maxLength={ANSWER_MAX}
                  value={value}
                  placeholder={q.placeholder ?? ''}
                  onChange={(e) => onAnswer(q.id, e.target.value)}
                  className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
              )}
            </li>
          )
        })}
      </ul>

      {failed && (
        <p role="alert" className="text-sm text-red-600">
          구성안을 가져오지 못했어요. 잠시 뒤 다시 눌러 주세요.
        </p>
      )}
      <div className="flex justify-between">
        <button
          type="button"
          onClick={onBack}
          className="h-10 rounded-lg border border-slate-300 px-4 text-sm text-slate-700 hover:bg-slate-50"
        >
          이전
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={onNext}
          className="h-10 rounded-lg bg-blue-600 px-5 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-300"
        >
          {busy ? '구성안 만드는 중…' : '구성안 보기'}
        </button>
      </div>
    </div>
  )
}
