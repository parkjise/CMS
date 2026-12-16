import { useFeatureStore } from '@/stores/featureStore'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Copy, RefreshCw, ShieldCheck, Sparkles } from 'lucide-react'
import { Button, Modal, toast } from '@cms/ui'
import {
  type BrandVoice,
  type CenterInput,
  type CenterTask,
  type CenterTone,
  type Generation,
  outputText,
  useCenterHistory,
  useCenterOptions,
  useGenerate,
  useImportDraft,
  useSaveBrandVoice,
} from '@/hooks/useAiCenter'
import { useContentItems } from '@/hooks/useContentItems'
import { useContentTypes } from '@/hooks/useContentTypes'
import { usePermissions } from '@/hooks/usePermissions'
import { pickErrorMessage } from '@/lib/errorMessages'
import { PageTitle } from '@/components/layout/PageTitle'

/**
 * AI 콘텐츠 센터 (T-289, 원본 CM-06) — 작업 8종 · 브랜드 톤 · 이력 · 비용.
 * 결과는 늘 초안. 편집기로 가져오려면 확인 네 가지를 체크하고 '초안' 콘텐츠로만 만든다.
 */

const TASK_ORDER: CenterTask[] = [
  'draft',
  'summary',
  'polish',
  'translate',
  'faq',
  'seo',
  'alt',
  'quality',
]
const FALLBACK_TASKS: Record<CenterTask, string> = {
  draft: '초안 작성',
  summary: '요약',
  polish: '문장 개선',
  translate: '번역',
  faq: 'FAQ',
  seo: 'SEO 메타',
  alt: '대체 텍스트',
  quality: '품질 검사',
}
const TEXT_TASKS: CenterTask[] = ['summary', 'polish', 'translate', 'quality', 'faq', 'seo']
const VIEWS = [
  { key: 'make', label: '만들기' },
  { key: 'history', label: '이력 · 비용' },
  { key: 'voice', label: '브랜드 톤' },
] as const

const inputClass = 'h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm'
const words = (raw: string) =>
  raw
    .split(',')
    .map((w) => w.trim())
    .filter(Boolean)
const usd = (n: number) => `$${n.toFixed(n < 0.01 ? 4 : 2)}`

export const AiCenterPage = () => {
  const [view, setView] = useState<(typeof VIEWS)[number]['key']>('make')
  const month = useCenterHistory().data?.month

  return (
    <div className="space-y-6 p-6 md:p-8">
      <PageTitle
        title="AI 콘텐츠 센터"
        description="초안 · 요약 · 문장 개선 · 번역 · FAQ · SEO · 대체 텍스트 · 품질 검사를 한곳에서 해요."
      />

      <div className="flex gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
        <p>
          AI 결과는 초안이에요. 사실 · 출처 · 저작권 · 개인정보를 확인한 뒤 쓰세요. 전화번호 ·
          이메일은 가려서 보내고, 주민등록번호 · 카드 · 계좌번호가 있으면 보내지 않아요. AI 가
          답하지 못해도 직접 쓸 수 있어요.
        </p>
      </div>

      {month && (
        <p className="text-sm text-slate-600" aria-label="이번 달 사용">
          이번 달 {month.count}회 · 약 {usd(month.cost_usd)} · 한도{' '}
          {month.quota_limit === null
            ? `${month.quota_used}회 (무제한)`
            : `${month.quota_used}/${month.quota_limit}회`}
        </p>
      )}

      <div
        role="tablist"
        aria-label="AI 콘텐츠 센터"
        className="flex gap-1 border-b border-slate-200"
      >
        {VIEWS.map((v) => (
          <button
            key={v.key}
            type="button"
            role="tab"
            aria-selected={view === v.key}
            onClick={() => setView(v.key)}
            className={`-mb-px border-b-2 px-3 py-2 text-sm font-medium ${
              view === v.key ? 'border-blue-600 text-blue-700' : 'border-transparent text-slate-500'
            }`}
          >
            {v.label}
          </button>
        ))}
      </div>

      {view === 'make' && <MakePanel />}
      {view === 'history' && <HistoryPanel />}
      {view === 'voice' && <VoicePanel />}
    </div>
  )
}

// ── 만들기 ────────────────────────────────────────────────────────────────

const MakePanel = () => {
  const options = useCenterOptions().data
  const generate = useGenerate()
  const { canEdit } = usePermissions()
  const tasks = options?.tasks ?? FALLBACK_TASKS
  const [task, setTask] = useState<CenterTask>('draft')
  const [tone, setTone] = useState<CenterTone | ''>('')
  const [topic, setTopic] = useState('')
  const [keywords, setKeywords] = useState('')
  const [length, setLength] = useState<'short' | 'medium' | 'long'>('medium')
  const [source, setSource] = useState<'text' | 'item'>('text')
  const [text, setText] = useState('')
  const [itemId, setItemId] = useState('')
  const [locale, setLocale] = useState('en')
  const [imageDescription, setImageDescription] = useState('')
  const [imageContext, setImageContext] = useState('')
  const [result, setResult] = useState<Generation | null>(null)
  const [failure, setFailure] = useState<string | null>(null)
  // 콘텐츠 관리가 꺼진 사업체는 콘텐츠 목록 API 가 403 — 부르지 않고 '콘텐츠에서 고르기'도 숨긴다 (T-328)
  const contentsEnabled = useFeatureStore((s) => s.isEnabled('CONTENT_MANAGE'))
  const items = useContentItems({ page: 1, size: 50 }, { enabled: contentsEnabled }).data?.items ?? []

  const input = (): CenterInput => {
    const base: CenterInput = tone ? { tone } : {}
    if (task === 'draft') return { ...base, topic, keywords: words(keywords), length }
    if (task === 'alt')
      return { ...base, image_description: imageDescription, image_context: imageContext }
    const body: CenterInput =
      source === 'item' && itemId ? { ...base, content_item_id: itemId } : { ...base, text }
    if (task === 'faq' || task === 'seo') body.topic = topic
    if (task === 'translate') body.locale = locale
    return body
  }

  const run = () => {
    setFailure(null)
    generate.mutate(
      { task, input: input() },
      {
        onSuccess: (row) => {
          setResult(row)
          if (row.masked.length) toast.info(`${row.masked.join(' · ')}는 가려서 보냈어요.`)
        },
        onError: (err) => {
          setResult(null)
          setFailure(pickErrorMessage(err, 'AI 가 지금 답하지 못해요. 직접 작성해 주세요.'))
        },
      }
    )
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
      <div className="space-y-4">
        <div role="tablist" aria-label="작업" className="flex flex-wrap gap-1.5">
          {TASK_ORDER.map((key) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={task === key}
              onClick={() => {
                setTask(key)
                setResult(null)
                setFailure(null)
              }}
              className={`rounded-full border px-3 py-1 text-sm ${
                task === key
                  ? 'border-blue-600 bg-blue-50 text-blue-700'
                  : 'border-slate-200 text-slate-600'
              }`}
            >
              {tasks[key]}
            </button>
          ))}
        </div>

        {(task === 'draft' || task === 'faq' || task === 'seo') && (
          <Field label={task === 'draft' ? '주제' : '주제 (글 대신)'}>
            <input
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              maxLength={200}
              placeholder="예: 신규 서비스 소개"
              className={inputClass}
            />
          </Field>
        )}
        {task === 'draft' && (
          <>
            <Field label="키워드 (쉼표로)">
              <input
                value={keywords}
                onChange={(e) => setKeywords(e.target.value)}
                className={inputClass}
              />
            </Field>
            <Field label="길이">
              <select
                value={length}
                onChange={(e) => setLength(e.target.value as typeof length)}
                className={inputClass}
              >
                {Object.entries(
                  options?.lengths ?? { short: '짧게', medium: '보통', long: '길게' }
                ).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </Field>
          </>
        )}
        {TEXT_TASKS.includes(task) && (
          <>
            <fieldset className="flex gap-4 text-sm">
              <legend className="sr-only">글 고르기</legend>
              <label className="flex items-center gap-1.5">
                <input
                  type="radio"
                  checked={source === 'text'}
                  onChange={() => setSource('text')}
                />
                직접 붙여 넣기
              </label>
              {contentsEnabled && (
                <label className="flex items-center gap-1.5">
                  <input
                    type="radio"
                    checked={source === 'item'}
                    onChange={() => setSource('item')}
                  />
                  콘텐츠에서 고르기
                </label>
              )}
            </fieldset>
            {source === 'text' ? (
              <Field label="글">
                <textarea
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  maxLength={6000}
                  rows={8}
                  className="w-full rounded-lg border border-slate-300 p-3 text-sm"
                />
              </Field>
            ) : (
              <Field label="콘텐츠">
                <select
                  value={itemId}
                  onChange={(e) => setItemId(e.target.value)}
                  className={inputClass}
                >
                  <option value="">고르세요</option>
                  {items.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.title}
                    </option>
                  ))}
                </select>
              </Field>
            )}
          </>
        )}
        {task === 'translate' && (
          <Field label="언어">
            <select
              value={locale}
              onChange={(e) => setLocale(e.target.value)}
              className={inputClass}
            >
              {Object.entries(options?.locales ?? { en: '영어' }).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </Field>
        )}
        {task === 'alt' && (
          <>
            <Field label="사진에 무엇이 있나요">
              <input
                value={imageDescription}
                onChange={(e) => setImageDescription(e.target.value)}
                maxLength={200}
                placeholder="예: 창가 쪽 진료 의자 두 대"
                className={inputClass}
              />
            </Field>
            <Field label="어디에 쓰이나요 (선택)">
              <input
                value={imageContext}
                onChange={(e) => setImageContext(e.target.value)}
                maxLength={200}
                placeholder="예: 병원 소개 페이지"
                className={inputClass}
              />
            </Field>
          </>
        )}
        <Field label="말투">
          <select
            value={tone}
            onChange={(e) => setTone(e.target.value as CenterTone | '')}
            className={inputClass}
          >
            <option value="">
              브랜드 톤 ({options ? options.tones[options.voice.tone] : '기본'})
            </option>
            {Object.entries(options?.tones ?? {}).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </Field>
        <Button type="button" onClick={run} loading={generate.isPending} disabled={!canEdit}>
          <Sparkles className="mr-1 h-4 w-4" aria-hidden />
          생성
        </Button>
      </div>

      <div>
        {failure && (
          <div
            role="alert"
            className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"
          >
            {failure}
          </div>
        )}
        {!failure && !result && (
          <p className="rounded-lg border border-dashed border-slate-200 p-8 text-center text-sm text-slate-400">
            왼쪽에서 작업을 고르고 [생성]을 눌러 주세요.
          </p>
        )}
        {result && (
          <ResultCard
            row={result}
            onRetry={run}
            retrying={generate.isPending}
            checklist={options?.checklist ?? {}}
          />
        )}
      </div>
    </div>
  )
}

const Field = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <label className="block text-sm">
    <span className="mb-1 block font-medium text-slate-700">{label}</span>
    {children}
  </label>
)

const ResultCard = ({
  row,
  onRetry,
  retrying,
  checklist,
}: {
  row: Generation
  onRetry?: () => void
  retrying?: boolean
  checklist: Record<string, string>
}) => {
  const [importing, setImporting] = useState(false)
  const out = row.output
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(outputText(row.task, out))
      toast.success('복사했어요.')
    } catch {
      toast.error('복사하지 못했어요.')
    }
  }
  return (
    <section
      aria-label="결과"
      className="space-y-3 rounded-lg border border-slate-200 bg-white p-4"
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded bg-amber-100 px-1.5 py-0.5 text-xs font-medium text-amber-800">
          초안
        </span>
        <span className="text-sm font-medium text-slate-700">{row.task_label}</span>
        {row.masked.length > 0 && (
          <span className="text-xs text-slate-500">{row.masked.join(' · ')} 가려서 보냄</span>
        )}
      </div>
      {out && <OutputView task={row.task} out={out} />}
      <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3">
        {onRetry && (
          <Button type="button" size="sm" variant="secondary" onClick={onRetry} loading={retrying}>
            <RefreshCw className="mr-1 h-4 w-4" aria-hidden />
            다시 생성
          </Button>
        )}
        <Button type="button" size="sm" variant="ghost" onClick={copy}>
          <Copy className="mr-1 h-4 w-4" aria-hidden />
          복사
        </Button>
        {row.task === 'draft' && row.status === 'ok' && !row.used_at && (
          <Button type="button" size="sm" onClick={() => setImporting(true)}>
            편집기로 가져오기
          </Button>
        )}
      </div>
      {importing && (
        <ImportModal row={row} checklist={checklist} onClose={() => setImporting(false)} />
      )}
    </section>
  )
}

const OutputView = ({
  task,
  out,
}: {
  task: CenterTask
  out: NonNullable<Generation['output']>
}) => {
  if (task === 'draft') {
    return (
      <div className="space-y-2 text-sm text-slate-800">
        <h3 className="text-lg font-semibold">{out.title}</h3>
        {out.summary && <p className="text-slate-600">{out.summary}</p>}
        {(out.body ?? []).map((block, i) =>
          block.type === 'ul' ? (
            <ul key={i} className="list-disc pl-5">
              {(block.items ?? []).map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          ) : (
            <p key={i} className="whitespace-pre-line">
              {block.text}
            </p>
          )
        )}
      </div>
    )
  }
  if (task === 'faq') {
    return (
      <dl className="space-y-2 text-sm">
        {(out.faqs ?? []).map((f) => (
          <div key={f.question}>
            <dt className="font-medium">Q. {f.question}</dt>
            <dd className="whitespace-pre-line text-slate-600">A. {f.answer}</dd>
          </div>
        ))}
      </dl>
    )
  }
  if (task === 'seo') {
    return (
      <dl className="space-y-1 text-sm">
        <dt className="text-xs text-slate-500">검색 제목</dt>
        <dd>{out.meta_title}</dd>
        <dt className="text-xs text-slate-500">검색 설명</dt>
        <dd>{out.meta_description}</dd>
        {(out.keywords ?? []).length > 0 && (
          <>
            <dt className="text-xs text-slate-500">키워드</dt>
            <dd>{(out.keywords ?? []).join(', ')}</dd>
          </>
        )}
      </dl>
    )
  }
  if (task === 'alt') {
    return (
      <dl className="space-y-1 text-sm">
        <dt className="text-xs text-slate-500">대체 텍스트</dt>
        <dd>{out.alt}</dd>
        {out.caption && (
          <>
            <dt className="text-xs text-slate-500">사진 설명</dt>
            <dd>{out.caption}</dd>
          </>
        )}
      </dl>
    )
  }
  if (task === 'quality') {
    return (
      <div className="space-y-2 text-sm">
        <p className="text-2xl font-bold text-slate-900">
          {out.score ?? '-'}
          <span className="text-sm font-normal text-slate-500"> / 100</span>
        </p>
        {out.summary && <p className="text-slate-600">{out.summary}</p>}
        <ul className="space-y-1" aria-label="고칠 점">
          {(out.issues ?? []).map((issue, i) => (
            <li key={i} className="flex gap-2">
              <span className="shrink-0 rounded bg-slate-100 px-1.5 text-xs leading-5">
                {issue.label}
              </span>
              {issue.message}
            </li>
          ))}
        </ul>
      </div>
    )
  }
  // 요약 · 문장 개선 · 번역
  const list = out.points ?? out.notes ?? []
  return (
    <div className="space-y-2 text-sm text-slate-800">
      {out.title && <h3 className="font-semibold">{out.title}</h3>}
      <p className="whitespace-pre-line">{out.summary ?? out.text}</p>
      {list.length > 0 && (
        <ul className="list-disc pl-5 text-slate-600">
          {list.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      )}
    </div>
  )
}

const ImportModal = ({
  row,
  checklist,
  onClose,
}: {
  row: Generation
  checklist: Record<string, string>
  onClose: () => void
}) => {
  const navigate = useNavigate()
  const types = useContentTypes().data?.types ?? []
  const importDraft = useImportDraft()
  const [typeId, setTypeId] = useState('')
  const [checked, setChecked] = useState<string[]>([])
  const keys = Object.keys(checklist)
  const ready = typeId && keys.length > 0 && keys.every((k) => checked.includes(k))
  return (
    <Modal open onClose={onClose} title="편집기로 가져오기">
      <div className="space-y-4 text-sm">
        <p className="text-slate-600">
          '초안' 콘텐츠로 만들어요. 공개하려면 편집기에서 다시 확인하고 발행해요.
        </p>
        <label className="block">
          <span className="mb-1 block font-medium text-slate-700">콘텐츠 유형</span>
          <select value={typeId} onChange={(e) => setTypeId(e.target.value)} className={inputClass}>
            <option value="">고르세요</option>
            {types.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </label>
        <fieldset className="space-y-1.5">
          <legend className="mb-1 font-medium text-slate-700">확인했나요</legend>
          {Object.entries(checklist).map(([key, label]) => (
            <label key={key} className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={checked.includes(key)}
                onChange={(e) =>
                  setChecked((prev) =>
                    e.target.checked ? [...prev, key] : prev.filter((k) => k !== key)
                  )
                }
              />
              {label}
            </label>
          ))}
        </fieldset>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            취소
          </Button>
          <Button
            type="button"
            disabled={!ready}
            loading={importDraft.isPending}
            onClick={() =>
              importDraft.mutate(
                { id: row.id, type_id: typeId, checked },
                {
                  onSuccess: (item) => {
                    toast.success('초안 콘텐츠로 만들었어요.')
                    navigate(`/admin/contents/${item.id}`)
                  },
                  onError: (err) => toast.error(pickErrorMessage(err, '가져오지 못했어요.')),
                }
              )
            }
          >
            가져오기
          </Button>
        </div>
      </div>
    </Modal>
  )
}

// ── 이력 · 비용 ───────────────────────────────────────────────────────────

const STATUS_LABEL: Record<string, string> = { ok: '완료', failed: '실패', blocked: '막음' }

const HistoryPanel = () => {
  const [task, setTask] = useState<CenterTask | ''>('')
  const { data, isLoading } = useCenterHistory(task || undefined)
  const options = useCenterOptions().data
  const tasks = options?.tasks ?? FALLBACK_TASKS
  const [open, setOpen] = useState<string | null>(null)
  if (isLoading || !data) return <div className="h-32 animate-pulse rounded-lg bg-slate-100" />
  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-500">
        {data.scope === 'all' ? '사업체 전체 이력이에요 (관리자).' : '내가 만든 이력만 보여요.'}
      </p>
      {data.month.by_task.length > 0 && (
        <table className="w-full text-sm" aria-label="이번 달 작업별 비용">
          <thead className="text-left text-xs text-slate-500">
            <tr>
              <th className="py-1">작업</th>
              <th>횟수</th>
              <th>토큰</th>
              <th>추정 비용</th>
            </tr>
          </thead>
          <tbody>
            {data.month.by_task.map((row) => (
              <tr key={row.task} className="border-t border-slate-100">
                <td className="py-1">{row.task_label}</td>
                <td>{row.count}</td>
                <td>{row.tokens.toLocaleString()}</td>
                <td>{usd(row.cost_usd)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <label className="flex items-center gap-2 text-sm">
        작업
        <select
          value={task}
          onChange={(e) => setTask(e.target.value as CenterTask | '')}
          className="h-9 rounded-lg border border-slate-300 bg-white px-2"
        >
          <option value="">모두</option>
          {TASK_ORDER.map((key) => (
            <option key={key} value={key}>
              {tasks[key]}
            </option>
          ))}
        </select>
      </label>
      {data.items.length === 0 ? (
        <p className="rounded-md border border-dashed border-slate-200 p-6 text-center text-sm text-slate-400">
          아직 만든 것이 없어요.
        </p>
      ) : (
        <ul className="space-y-2" aria-label="생성 이력">
          {data.items.map((row) => (
            <li key={row.id} className="rounded-lg border border-slate-200 bg-white p-3 text-sm">
              <button
                type="button"
                className="flex w-full flex-wrap items-center gap-2 text-left"
                aria-expanded={open === row.id}
                onClick={() => setOpen(open === row.id ? null : row.id)}
              >
                <span className="font-medium">{row.task_label}</span>
                <span
                  className={`rounded px-1.5 text-xs ${
                    row.status === 'ok'
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-rose-50 text-rose-700'
                  }`}
                >
                  {STATUS_LABEL[row.status] ?? row.status}
                </span>
                {row.used_at && <span className="text-xs text-blue-700">가져옴</span>}
                <span className="ml-auto text-xs text-slate-500">
                  {new Date(row.created_at).toLocaleString('ko-KR')} ·{' '}
                  {row.created_by ?? '알 수 없음'} · {row.tokens.toLocaleString()} 토큰 ·{' '}
                  {usd(row.cost_usd)}
                  {row.model && ` · ${row.model} (${row.prompt_version})`}
                </span>
              </button>
              {open === row.id && (
                <div className="mt-3 space-y-2">
                  {row.error && <p className="text-rose-700">{row.error}</p>}
                  {row.output && <ResultCard row={row} checklist={options?.checklist ?? {}} />}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

// ── 브랜드 톤 ─────────────────────────────────────────────────────────────

const VoicePanel = () => {
  const options = useCenterOptions().data
  if (!options) return <div className="h-32 animate-pulse rounded-lg bg-slate-100" />
  return <VoiceForm initial={options.voice} tones={options.tones} />
}

const VoiceForm = ({ initial, tones }: { initial: BrandVoice; tones: Record<string, string> }) => {
  const { isAdmin } = usePermissions()
  const save = useSaveBrandVoice()
  const [tone, setTone] = useState<CenterTone>(initial.tone)
  const [description, setDescription] = useState(initial.description)
  const [prefer, setPrefer] = useState(initial.prefer.join(', '))
  const [avoid, setAvoid] = useState(initial.avoid.join(', '))
  return (
    <form
      className="max-w-xl space-y-4"
      onSubmit={(e) => {
        e.preventDefault()
        save.mutate(
          { tone, description, prefer: words(prefer), avoid: words(avoid) },
          {
            onSuccess: () => toast.success('브랜드 톤을 저장했어요.'),
            onError: (err) => toast.error(pickErrorMessage(err, '저장하지 못했어요.')),
          }
        )
      }}
    >
      <p className="text-sm text-slate-500">
        모든 AI 작업의 기본 말투예요.{!isAdmin && ' 관리자만 바꿀 수 있어요.'}
      </p>
      <fieldset disabled={!isAdmin} className="space-y-4">
        <Field label="기본 말투">
          <select
            value={tone}
            onChange={(e) => setTone(e.target.value as CenterTone)}
            className={inputClass}
          >
            {Object.entries(tones).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="브랜드 소개">
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            maxLength={300}
            rows={3}
            placeholder="예: 동네에서 20년 된 편안한 치과"
            className="w-full rounded-lg border border-slate-300 p-3 text-sm"
          />
        </Field>
        <Field label="자주 쓸 말 (쉼표로)">
          <input
            value={prefer}
            onChange={(e) => setPrefer(e.target.value)}
            className={inputClass}
          />
        </Field>
        <Field label="쓰지 않을 말 (쉼표로)">
          <input value={avoid} onChange={(e) => setAvoid(e.target.value)} className={inputClass} />
        </Field>
        {isAdmin && (
          <Button type="submit" loading={save.isPending}>
            저장
          </Button>
        )}
      </fieldset>
    </form>
  )
}
