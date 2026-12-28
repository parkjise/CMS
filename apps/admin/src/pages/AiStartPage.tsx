import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { Sparkles } from 'lucide-react'
import { PageTitle } from '@/components/layout/PageTitle'
import { StartBriefStep } from '@/components/ai/start/StartBriefStep'
import { StartQuestionsStep } from '@/components/ai/start/StartQuestionsStep'
import { StartPlanStep } from '@/components/ai/start/StartPlanStep'
import {
  type PlanResponse,
  type StartAnswer,
  type StartBrief,
  type StartQuestion,
  useStartPlan,
  useStartQuestions,
  useStartUsage,
} from '@/hooks/useAiStart'
import { useCanEdit } from '@/hooks/useCanEdit'

/**
 * AI 로 처음 만들기 (스튜디오 기획 14.1 ②, T-394b) — ① 한 줄 소개 → ② 짧은 질문 → ③ 구성안.
 * 여기서는 아무것도 만들지 않는다 — [초안 만들기]와 ④ 만드는 중은 T-395.
 */

type Step = 1 | 2 | 3

// ④ 만들기는 T-395
const STEP_LABELS = ['소개', '질문', '구성안', '만들기']

const EMPTY_BRIEF: StartBrief = {
  industry: 'GENERAL',
  description: '',
  has_logo: false,
  has_photos: false,
  color: null,
}

export function AiStartPage() {
  const canEdit = useCanEdit()
  const usage = useStartUsage(canEdit)
  const askQuestions = useStartQuestions()
  const askPlan = useStartPlan()

  const [step, setStep] = useState<Step>(1)
  const [brief, setBrief] = useState<StartBrief>(EMPTY_BRIEF)
  const [touched, setTouched] = useState(false)
  const [questions, setQuestions] = useState<StartQuestion[]>([])
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [plan, setPlan] = useState<PlanResponse | null>(null)

  // 가입할 때 고른 업종을 미리 채운다 — 고객이 고르기 전까지만
  const signupIndustry = usage.data?.industry
  useEffect(() => {
    if (signupIndustry && !touched) setBrief((b) => ({ ...b, industry: signupIndustry }))
  }, [signupIndustry, touched])

  if (!canEdit) {
    return (
      <div className="p-6 md:p-8">
        <PageTitle title="AI 로 홈페이지 만들기" />
        <p className="mt-4 text-sm text-slate-600">보기 전용 계정은 홈페이지를 만들 수 없어요.</p>
      </div>
    )
  }

  const toQuestions = () => {
    askQuestions.mutate(brief, {
      onSuccess: (data) => {
        setQuestions(data.questions)
        setAnswers({})
        setStep(2)
      },
    })
  }

  const toPlan = () => {
    const list: StartAnswer[] = questions.map((q) => ({
      id: q.id,
      question: q.text,
      answer: answers[q.id] ?? '',
    }))
    askPlan.mutate(
      { brief, answers: list },
      {
        onSuccess: (data) => {
          setPlan(data)
          setStep(3)
        },
      },
    )
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-6 md:p-8">
      <PageTitle
        title="AI 로 홈페이지 만들기"
        description="가게 소개를 적으면 AI 가 템플릿과 페이지 · 블록 구성안을 만들어 드려요."
      />

      <ol aria-label="만드는 단계" className="flex flex-wrap gap-2 text-sm">
        {STEP_LABELS.map((label, i) => (
          <li
            key={label}
            aria-current={i + 1 === step ? 'step' : undefined}
            className={`rounded-full px-3 py-1 ${
              i + 1 === step
                ? 'bg-blue-600 font-semibold text-white'
                : i + 1 < step
                  ? 'bg-blue-50 text-blue-700'
                  : 'bg-slate-100 text-slate-500'
            }`}
          >
            {i + 1} {label}
          </li>
        ))}
      </ol>

      <div className="rounded-lg border border-slate-200 bg-white p-5 md:p-6">
        {step === 1 && (
          <StartBriefStep
            brief={brief}
            onChange={(next) => {
              if (next.industry !== brief.industry) setTouched(true)
              setBrief(next)
            }}
            onNext={toQuestions}
            busy={askQuestions.isPending}
            failed={askQuestions.isError}
          />
        )}
        {step === 2 && (
          <StartQuestionsStep
            questions={questions}
            answers={answers}
            onAnswer={(id, value) => setAnswers((a) => ({ ...a, [id]: value }))}
            onBack={() => setStep(1)}
            onNext={toPlan}
            busy={askPlan.isPending}
            failed={askPlan.isError}
          />
        )}
        {step === 3 && plan && (
          <StartPlanStep plan={plan} usage={usage.data ?? plan.usage} onBack={() => setStep(2)} />
        )}
      </div>

      <p className="flex items-center gap-1.5 text-xs text-slate-500">
        <Sparkles className="h-3.5 w-3.5" aria-hidden />
        AI 는 모르는 가격 · 영업시간 · 주소 · 후기를 지어내지 않고 ‘확인 필요’로 남겨요.{' '}
        <Link to="/admin/dashboard" className="underline">
          대시보드로
        </Link>
      </p>
    </div>
  )
}
