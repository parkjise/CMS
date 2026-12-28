import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { Sparkles } from 'lucide-react'
import { PageTitle } from '@/components/layout/PageTitle'
import { StartBriefStep } from '@/components/ai/start/StartBriefStep'
import { StartQuestionsStep } from '@/components/ai/start/StartQuestionsStep'
import { StartPlanStep } from '@/components/ai/start/StartPlanStep'
import { StartBuildStep } from '@/components/ai/start/StartBuildStep'
import {
  type BuildJob,
  type PlanPage,
  type PlanResponse,
  type TemplatePlan,
  type StartAnswer,
  type StartBrief,
  type StartQuestion,
  useCurrentBuild,
  useStartBuild,
  useStartPlan,
  useStartQuestions,
  useStartUsage,
} from '@/hooks/useAiStart'
import { useCanEdit } from '@/hooks/useCanEdit'
import { pickErrorMessage } from '@/lib/errorMessages'

/**
 * AI 로 처음 만들기 (스튜디오 기획 14.1 ②, T-394b · T-395b) — ① 한 줄 소개 → ② 짧은 질문
 * → ③ 구성안 → [초안 만들기] → ④ 만드는 중 → 스튜디오.
 */

type Step = 1 | 2 | 3 | 4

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
  const startBuild = useStartBuild()
  // 같은 [초안 만들기]를 두 번 눌러도 한 번만 (서버가 같은 작업을 돌려준다)
  const requestId = useRef<string>(crypto.randomUUID())

  const [step, setStep] = useState<Step>(1)
  const [brief, setBrief] = useState<StartBrief>(EMPTY_BRIEF)
  const [touched, setTouched] = useState(false)
  const [questions, setQuestions] = useState<StartQuestion[]>([])
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [plan, setPlan] = useState<PlanResponse | null>(null)
  const [photos, setPhotos] = useState<string[]>([])
  const [job, setJob] = useState<BuildJob | null>(null)
  const [pending, setPending] = useState<{ template: TemplatePlan; pages: PlanPage[] } | null>(
    null,
  )
  const [confirmSwitch, setConfirmSwitch] = useState(false)
  const [buildError, setBuildError] = useState<string | null>(null)
  const [resumed, setResumed] = useState(false)
  const [skipResume, setSkipResume] = useState(false)

  // 만드는 중에 새로 고침 · 창을 닫았다 열면 — 그 작업을 찾아 남은 페이지만 이어서 (T-397)
  const current = useCurrentBuild(canEdit)
  const unfinished = current.data && current.data.pages.some((p) => p.status !== 'done')
  useEffect(() => {
    if (unfinished && current.data && !job && step === 1 && !skipResume) {
      requestId.current = current.data.request_id
      setJob(current.data)
      setResumed(true)
      setStep(4)
    }
  }, [unfinished, current.data, job, step, skipResume])

  // 이어 만들기 대신 처음부터 — 새 작업이라 [초안 만들기]에서 횟수를 한 번 더 쓴다
  const startOver = () => {
    requestId.current = crypto.randomUUID()
    setSkipResume(true)
    setResumed(false)
    setJob(null)
    setStep(1)
  }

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

  const build = (template: TemplatePlan, pages: PlanPage[], confirm = false) => {
    setBuildError(null)
    setPending({ template, pages })
    const list: StartAnswer[] = questions.map((q) => ({
      id: q.id,
      question: q.text,
      answer: answers[q.id] ?? '',
    }))
    startBuild.mutate(
      {
        request_id: requestId.current,
        brief,
        answers: list,
        template_id: template.template_id,
        pages: pages.map((p) => ({
          key: p.key,
          refs: p.blocks.map((b) => b.ref),
          review: p.blocks.filter((b) => b.review).map((b) => b.ref),
        })),
        confirm_switch: confirm,
        photos,
      },
      {
        onSuccess: (data) => {
          setConfirmSwitch(false)
          setJob(data)
          setStep(4)
        },
        onError: (e) => {
          const message = pickErrorMessage(e, '초안을 만들지 못했어요. 잠시 뒤 다시 눌러 주세요.')
          // 지금과 다른 템플릿 — 바로 바뀐다는 확인을 받고 다시 보낸다
          if ((e as { response?: { status?: number } })?.response?.status === 409 && message.includes('바로 바뀌어요')) {
            setConfirmSwitch(true)
            return
          }
          setBuildError(message)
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
            photos={photos}
            onPhotos={setPhotos}
            usedUp={usage.data?.remaining === 0}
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
          <StartPlanStep
            plan={plan}
            usage={usage.data ?? plan.usage}
            onBack={() => setStep(2)}
            onBuild={(template, pages) => {
              setConfirmSwitch(false)
              build(template, pages)
            }}
            building={startBuild.isPending}
            buildError={buildError}
            confirmSwitch={confirmSwitch}
            onConfirmSwitch={() => pending && build(pending.template, pending.pages, true)}
            onCancelSwitch={() => setConfirmSwitch(false)}
          />
        )}
        {step === 4 && job && (
          <>
            {resumed && (
              <div
                role="status"
                className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-md bg-blue-50 p-3 text-sm text-blue-800"
              >
                <span>만들던 초안을 이어서 만들어요. 횟수는 다시 쓰지 않아요.</span>
                <button type="button" onClick={startOver} className="text-xs underline">
                  처음부터 새로 만들기 (횟수 1번 더 써요)
                </button>
              </div>
            )}
            <StartBuildStep job={job} />
          </>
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
