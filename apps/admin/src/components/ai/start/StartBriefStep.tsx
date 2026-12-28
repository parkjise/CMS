import type { StartBrief } from '@/hooks/useAiStart'
import type { IndustryType } from '@/hooks/useTemplates'

interface StartBriefStepProps {
  brief: StartBrief
  onChange: (brief: StartBrief) => void
  onNext: () => void
  busy: boolean
  failed: boolean
}

// 목업 ① — 업종은 쉬운 말로
const START_INDUSTRIES: { value: IndustryType; label: string }[] = [
  { value: 'RESTAURANT', label: '식당 · 카페' },
  { value: 'HOSPITAL', label: '병원' },
  { value: 'STARTUP', label: '기업 · 사무실' },
  { value: 'PENSION', label: '숙박' },
  { value: 'GENERAL', label: '그 밖' },
]

const DESCRIPTION_MAX = 300
const DEFAULT_COLOR = '#2563eb'

const chip = (on: boolean) =>
  `rounded-full border px-3 py-1.5 text-sm ${
    on
      ? 'border-blue-600 bg-blue-50 font-semibold text-blue-700'
      : 'border-slate-200 text-slate-700 hover:border-slate-300'
  }`

/** ① 한 줄 소개 (T-394b) */
export function StartBriefStep({ brief, onChange, onNext, busy, failed }: StartBriefStepProps) {
  const text = brief.description.trim()
  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-semibold text-slate-900">어떤 가게인지 알려 주세요</h2>
        <p className="text-sm text-slate-500">가입할 때 적은 업종은 미리 채워 뒀어요.</p>
      </div>

      <fieldset>
        <legend className="mb-2 text-sm font-medium text-slate-700">업종</legend>
        <div className="flex flex-wrap gap-2">
          {START_INDUSTRIES.map((it) => (
            <button
              key={it.value}
              type="button"
              aria-pressed={brief.industry === it.value}
              className={chip(brief.industry === it.value)}
              onClick={() => onChange({ ...brief, industry: it.value })}
            >
              {it.label}
            </button>
          ))}
        </div>
      </fieldset>

      <div>
        <label htmlFor="start-description" className="mb-2 block text-sm font-medium text-slate-700">
          한 줄 소개
        </label>
        <textarea
          id="start-description"
          rows={3}
          maxLength={DESCRIPTION_MAX}
          value={brief.description}
          placeholder="예: 성수동 이탈리안 식당이에요. 메뉴와 오시는 길을 보여주고 싶어요."
          onChange={(e) => onChange({ ...brief, description: e.target.value })}
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
        />
        <p className="mt-1 text-right text-xs text-slate-400">
          {brief.description.length}/{DESCRIPTION_MAX}
        </p>
      </div>

      <fieldset>
        <legend className="mb-2 text-sm font-medium text-slate-700">
          있으면 좋아요 (건너뛰어도 돼요)
        </legend>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            aria-pressed={brief.color !== null}
            className={chip(brief.color !== null)}
            onClick={() =>
              onChange({ ...brief, color: brief.color === null ? DEFAULT_COLOR : null })
            }
          >
            좋아하는 색
          </button>
          {brief.color !== null && (
            <input
              type="color"
              aria-label="좋아하는 색 고르기"
              value={brief.color}
              onChange={(e) => onChange({ ...brief, color: e.target.value })}
              className="h-9 w-12 cursor-pointer rounded border border-slate-200"
            />
          )}
        </div>
        <p className="mt-2 text-xs text-slate-500">
          로고 · 가게 사진은 초안을 만들 때 올려요. 사진은 AI 가 만들지 않아요 — 올린 사진이
          없으면 템플릿 예시 사진을 넣어 둬요.
        </p>
      </fieldset>

      {failed && (
        <p role="alert" className="text-sm text-red-600">
          질문을 가져오지 못했어요. 잠시 뒤 다시 눌러 주세요.
        </p>
      )}
      <div className="flex justify-end">
        <button
          type="button"
          disabled={!text || busy}
          onClick={onNext}
          className="h-10 rounded-lg bg-blue-600 px-5 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-300"
        >
          {busy ? '생각하는 중…' : '다음'}
        </button>
      </div>
    </div>
  )
}
