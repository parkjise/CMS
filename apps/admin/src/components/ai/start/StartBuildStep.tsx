import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { CheckCircle2, CircleDashed, Loader2, XCircle } from 'lucide-react'
import { toast } from '@cms/ui'
import { type BuildJob, type BuildPageState, buildStartPage } from '@/hooks/useAiStart'
import { pickErrorMessage } from '@/lib/errorMessages'

interface StartBuildStepProps {
  job: BuildJob
}

const HOME_KEY = 'home'
export const STUDIO_HINT = '초안을 만들었어요. 첫 화면 제목을 직접 고쳐 보세요.'

const studioPath = (key: string) => `/admin/pages/${encodeURIComponent(key)}/design`

/**
 * ④ 만드는 중 (T-395b) — 구성안 페이지를 하나씩 만든다. 실패한 페이지만 [다시 만들기]
 * (횟수 그대로). 모두 끝나면 홈 스튜디오를 연다.
 */
export function StartBuildStep({ job: first }: StartBuildStepProps) {
  const navigate = useNavigate()
  const [job, setJob] = useState(first)
  const [running, setRunning] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const started = useRef(false)

  const build = useCallback(
    async (keys: string[]) => {
      setError(null)
      let latest: BuildJob | null = null
      for (const key of keys) {
        setRunning(key)
        try {
          latest = await buildStartPage(first.request_id, key)
          setJob(latest)
        } catch (e) {
          setError(pickErrorMessage(e, '만들지 못했어요. 잠시 뒤 [다시 만들기]를 눌러 주세요.'))
          setJob((j) => ({
            ...j,
            pages: j.pages.map((p) => (p.key === key ? { ...p, status: 'failed' } : p)),
          }))
          break
        }
      }
      setRunning(null)
      if (latest && latest.pages.every((p) => p.status === 'done')) {
        toast.info(STUDIO_HINT)
        navigate(studioPath(HOME_KEY))
      }
    },
    [first.request_id, navigate],
  )

  // 처음 한 번 — 아직 안 만든 페이지를 차례로 (새로 고침해도 다시 불러도 같은 작업)
  useEffect(() => {
    if (started.current) return
    started.current = true
    void build(first.pages.filter((p) => p.status !== 'done').map((p) => p.key))
  }, [build, first.pages])

  const failed = job.pages.filter((p) => p.status === 'failed')
  const allDone = job.pages.every((p) => p.status === 'done')

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-semibold text-slate-900">
          {allDone
            ? '다 만들었어요'
            : running === null && failed.length > 0
              ? '만들지 못한 페이지가 있어요'
              : '초안을 만들고 있어요'}
        </h2>
        <p className="text-sm text-slate-500">
          {job.template_name} 템플릿 · 페이지 {job.pages.length}개. 공개 전까지 방문자에게
          보이는 글은 그대로예요.
        </p>
      </div>

      <ul aria-label="만드는 페이지" className="space-y-2">
        {job.pages.map((p) => (
          <PageRow key={p.key} page={p} running={running === p.key} />
        ))}
      </ul>

      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-end gap-3">
        {failed.length > 0 && !running && (
          <button
            type="button"
            onClick={() => void build(failed.map((p) => p.key))}
            className="h-10 rounded-lg border border-slate-300 px-4 text-sm text-slate-700 hover:bg-slate-50"
          >
            실패한 페이지 다시 만들기
          </button>
        )}
        <button
          type="button"
          disabled={running !== null || !job.pages.some((p) => p.status === 'done')}
          onClick={() => navigate(studioPath(HOME_KEY))}
          className="h-10 rounded-lg bg-blue-600 px-5 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-300"
        >
          스튜디오 열기
        </button>
      </div>
      <p className="text-xs text-slate-500">
        만들기 전 상태는 페이지마다 ‘AI 로 만들기 전’ 버전으로 남겨 뒀어요 — [버전]에서 되돌릴 수
        있어요. 다시 만들어도 횟수는 다시 쓰지 않아요.
      </p>
    </div>
  )
}

const PageRow = ({ page, running }: { page: BuildPageState; running: boolean }) => {
  const label = running
    ? '만드는 중'
    : page.status === 'done'
      ? '다 만들었어요'
      : page.status === 'failed'
        ? '실패'
        : '기다리는 중'
  const Icon = running ? Loader2 : page.status === 'done' ? CheckCircle2 : page.status === 'failed' ? XCircle : CircleDashed
  const color =
    page.status === 'done' ? 'text-emerald-600' : page.status === 'failed' && !running ? 'text-red-600' : 'text-slate-400'
  return (
    <li className="flex items-center gap-3 rounded-md border border-slate-200 px-3 py-2 text-sm">
      <Icon className={`h-4 w-4 shrink-0 ${color} ${running ? 'animate-spin' : ''}`} aria-hidden />
      <span className="min-w-0 flex-1 text-slate-900">{page.title}</span>
      <span className={`text-xs ${color}`}>{label}</span>
      {page.status === 'failed' && page.message && !running && (
        <span className="sr-only">{page.message}</span>
      )}
    </li>
  )
}
