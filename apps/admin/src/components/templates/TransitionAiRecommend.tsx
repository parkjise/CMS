import { Sparkles } from 'lucide-react'
import { Button } from '@cms/ui'
import { isAxiosError } from 'axios'
import type { TransitionPlan, TransitionRecommendResult } from '@/hooks/useTransitionPlans'
import { pickErrorMessage } from '@/lib/errorMessages'

interface TransitionAiRecommendProps {
  plan: TransitionPlan
  pending: boolean
  disabled: boolean
  result?: TransitionRecommendResult
  error: unknown
  onRecommend: () => void
}

const remainingText = (remaining: number | null): string =>
  remaining === null ? '이번 달 남은 횟수 제한 없음' : `이번 달 남은 횟수 ${remaining}회`

/**
 * AI 배치 추천 받기 (T-364, 전환 기획서 3장 2단계 · 5장).
 * 부르기 전에 분석할 블록 수와 남은 횟수를 보여 준다. 추천은 미리보기에만 반영되고,
 * 실패 · 한도 초과여도 기본 배치로 그대로 적용할 수 있다.
 */
const TransitionAiRecommend = ({
  plan,
  pending,
  disabled,
  result,
  error,
  onRecommend,
}: TransitionAiRecommendProps) => {
  const ai = plan.ai
  if (!ai?.available || (ai.eligible === 0 && !result)) return null
  const remaining = ai.usage.remaining
  const used = remaining === 0
  const failed = result && (result.outcome === 'failed' || result.outcome === 'limit')

  return (
    <section
      aria-label="AI 배치 추천"
      className="space-y-1.5 rounded-lg border border-violet-200 bg-violet-50/50 p-2"
    >
      <p className="text-xs text-slate-600">
        {ai.eligible > 0
          ? `디자인을 고를 수 있는 블록 ${ai.eligible}개를 AI가 살펴봐요 · ${remainingText(remaining)}`
          : '직접 고른 블록은 AI가 다시 고르지 않아요.'}
      </p>
      {ai.eligible > 0 && (
        <Button
          variant="secondary"
          onClick={onRecommend}
          disabled={pending || disabled || used}
          className="w-full"
        >
          <Sparkles className="mr-1 h-4 w-4" aria-hidden />
          {pending ? 'AI가 살펴보고 있어요…' : 'AI 배치 추천 받기'}
        </Button>
      )}
      {used && !result && (
        <p className="text-xs text-amber-700">
          이번 달 AI 사용 한도를 다 썼어요. 기본 배치로 그대로 적용할 수 있어요.
        </p>
      )}
      {result && (
        <p role="status" className={`text-xs ${failed ? 'text-amber-700' : 'text-violet-800'}`}>
          {result.message}
        </p>
      )}
      {Boolean(error) && (
        <p role="alert" className="text-xs text-rose-600">
          {isAxiosError(error) && error.response?.status === 409
            ? '그 사이 전환안이 바뀌어 최신 내용을 다시 불러왔어요. 다시 눌러 주세요.'
            : pickErrorMessage(error, 'AI 추천을 받지 못했어요. 기본 배치로 적용할 수 있어요.')}
        </p>
      )}
    </section>
  )
}

export default TransitionAiRecommend
