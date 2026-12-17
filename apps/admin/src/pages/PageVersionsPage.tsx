import { PageSwitcher } from '@/components/pages/PageSwitcher'
import { useEffect, useState } from 'react'
import { PUBLISH_LOCKED_MESSAGE, usePermissions } from '@/hooks/usePermissions'
import { Link, useParams } from 'react-router'
import { ArrowLeft, ArrowRight, RotateCcw } from 'lucide-react'
import { Button, Modal, toast } from '@cms/ui'
import { PublishCheckDialog } from '@/components/pages/PublishCheckDialog'
import { PublishControls } from '@/components/pages/PublishControls'
import { useCanEdit } from '@/hooks/useCanEdit'
import { HOME_PAGE, type Page, usePages } from '@/hooks/usePages'
import {
  DRAFT_REF,
  type CheckIssue,
  type DiffSection,
  type PageVersions,
  usePageDiff,
  usePageVersions,
  useRollbackPage,
} from '@/hooks/usePageVersions'
import { useSchedules } from '@/hooks/useSchedules'
import { pickErrorMessage } from '@/lib/errorMessages'
import { fieldLabel } from '@/lib/fieldLabels'
import { adminPagePath, pagePath, rememberLastPage } from '@/lib/pageKey'
import {
  CHANGE_LABEL,
  defaultPair,
  diffValueText,
  sectionNotes,
  versionSourceLabel,
} from '@/lib/pageVersions'
import { PUBLISH_LABEL } from '@/lib/publishStatus'

const when = (iso: string) =>
  new Date(iso).toLocaleString('ko-KR', {
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })

const refName = (ref: string) => (ref === DRAFT_REF ? '지금 초안' : `버전 ${ref}`)

/**
 * 페이지 버전 (T-276, 페이지 기획서 PM-06 ② · `/admin/pages/:key/versions`) — 버전 목록,
 * 두 버전(또는 지금 초안) 섹션 · 칸 단위 비교, 그 버전으로 되돌리기(초안 → 발행).
 */
export function PageVersionsPage() {
  const { pageKey = HOME_PAGE } = useParams<{ pageKey: string }>()
  // 하위 메뉴 [디자인 편집] · [버전 관리] · [발행 이력]이 이 페이지로 연다 (T-338)
  useEffect(() => rememberLastPage(pageKey), [pageKey])
  const pages = usePages()
  const page = pages.data?.pages.find((p) => p.page_key === pageKey)

  if (pages.data && !page) {
    return (
      <div className="space-y-4 p-6 md:p-8">
        <BackLink pageKey={pageKey} />
        <div className="rounded-md border border-slate-200 bg-white p-6 text-sm text-slate-600">
          페이지를 찾을 수 없어요. 지웠거나 주소가 바뀌었을 수 있어요.
        </div>
      </div>
    )
  }
  return (
    <div className="space-y-6 p-6 md:p-8">
      <div>
        <BackLink pageKey={pageKey} />
        <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-baseline gap-2">
            <h1 className="text-2xl font-bold text-slate-900">
              {page ? `${page.title} 버전` : '버전'}
            </h1>
            <span className="text-sm text-slate-500">{pagePath(pageKey)}</span>
            <PageSwitcher pageKey={pageKey} suffix="/versions" className="self-center" />
            {page && (
              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-xs text-slate-600">
                {PUBLISH_LABEL[page.publish_status]}
              </span>
            )}
          </div>
          {page && (
            <div className="flex gap-2">
              <PublishControls page={page} showVersions={false} />
            </div>
          )}
        </div>
      </div>
      {page ? (
        <VersionsBody page={page} />
      ) : (
        <div className="h-40 animate-pulse rounded-lg bg-slate-100" />
      )}
    </div>
  )
}

/**
 * 요약 카드 (T-295, 원본 PM-06 와이어프레임) — 현재 상태 · 공개 버전 · 편집 초안 · 예약.
 * 예약은 [예약 발행] 버튼과 같은 목록(이 페이지의 '예약됨')을 함께 쓴다.
 */
function VersionSummary({ page, data }: { page: Page; data: PageVersions }) {
  const schedules = useSchedules('scheduled', { kind: 'page', key: page.page_key })
  const next = schedules.data?.items.slice().sort((a, b) => a.run_at.localeCompare(b.run_at))[0]
  const cards: [string, string, string][] = [
    [
      '현재 상태',
      PUBLISH_LABEL[page.publish_status],
      page.is_public ? '공개 페이지' : '숨김 페이지',
    ],
    [
      '공개 버전',
      data.published_version === null ? '없음' : `v${data.published_version}`,
      data.published_version === null
        ? '홈페이지에 공개된 버전이 없어요'
        : '홈페이지에 보이는 버전',
    ],
    [
      '편집 초안',
      data.draft_version === null ? '변경 있음' : `v${data.draft_version}`,
      data.draft_version === null
        ? '발행하면 새 버전이 돼요'
        : `버전 ${data.draft_version}과 같아요`,
    ],
    [
      '예약',
      schedules.isError ? '—' : `${schedules.data?.items.length ?? 0}건`,
      next ? `다음 ${next.run_at_local} (${next.timezone_label})` : '예약된 발행이 없어요',
    ],
  ]
  return (
    <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="버전 요약">
      {cards.map(([label, value, hint]) => (
        <div key={label} className="rounded-lg border border-slate-200 bg-white px-4 py-3">
          <dt className="text-xs font-medium text-slate-500">{label}</dt>
          <dd className="mt-1 text-xl font-semibold text-slate-900">{value}</dd>
          <dd className="mt-0.5 truncate text-xs text-slate-500" title={hint}>
            {hint}
          </dd>
        </div>
      ))}
    </dl>
  )
}

function BackLink({ pageKey }: { pageKey: string }) {
  return (
    <Link
      to={adminPagePath(pageKey)}
      className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800"
    >
      <ArrowLeft className="h-4 w-4" aria-hidden />
      페이지로
    </Link>
  )
}

function VersionsBody({ page }: { page: Page }) {
  const canEdit = useCanEdit()
  const versions = usePageVersions(page.id)
  const [pair, setPair] = useState<[string, string] | null>(null)
  const [rollbackTo, setRollbackTo] = useState<number | null>(null)

  useEffect(() => {
    if (versions.data && pair === null) setPair(defaultPair(versions.data))
  }, [versions.data, pair])

  if (versions.isLoading) return <div className="h-40 animate-pulse rounded-lg bg-slate-100" />
  if (versions.isError || !versions.data) {
    return (
      <p className="text-sm text-red-600">버전을 불러오지 못했어요. 잠시 뒤 다시 열어 주세요.</p>
    )
  }
  const data = versions.data
  if (!data.versions.length) {
    return (
      <div className="rounded-md border border-slate-200 bg-white p-6 text-sm text-slate-600">
        아직 버전이 없어요. [발행]하면 첫 버전이 생겨요.
      </div>
    )
  }
  const refs = [DRAFT_REF, ...data.versions.map((v) => String(v.version))]

  return (
    <div className="space-y-6">
      <VersionSummary page={page} data={data} />
      <div className="grid gap-6 lg:grid-cols-[22rem_minmax(0,1fr)]">
        <section aria-label="버전 목록" className="space-y-2">
          <div className="rounded-lg border border-dashed border-slate-300 bg-white px-3 py-2 text-sm">
            <p className="font-medium text-slate-800">지금 초안</p>
            <p className="text-xs text-slate-500">
              {data.draft_version === null
                ? '발행 안 한 변경이 있어요'
                : `버전 ${data.draft_version}과 같아요`}
            </p>
          </div>
          <ol className="divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white">
            {data.versions.map((v) => {
              const live = v.version === data.published_version
              return (
                <li key={v.version} className="space-y-1.5 px-3 py-2 text-sm">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-semibold text-slate-900">버전 {v.version}</span>
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 text-xs text-slate-600">
                      {versionSourceLabel(v.source)}
                    </span>
                    {live && (
                      <span className="rounded bg-blue-50 px-1.5 py-0.5 text-xs text-blue-700">
                        공개 중
                      </span>
                    )}
                    {v.version === data.draft_version && (
                      <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-xs text-emerald-700">
                        초안과 같음
                      </span>
                    )}
                  </div>
                  <p className="truncate text-xs text-slate-500">
                    {v.author_email ?? '자동'} · {when(v.created_at)} · 섹션 {v.section_count}개
                    {v.memo ? ` · ${v.memo}` : ''}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => setPair([String(v.version), DRAFT_REF])}
                      className="rounded border border-slate-200 px-2 py-0.5 text-xs text-slate-700 hover:bg-slate-50"
                    >
                      초안과 비교
                    </button>
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => setRollbackTo(v.version)}
                        className="inline-flex items-center gap-1 rounded border border-slate-200 px-2 py-0.5 text-xs text-slate-700 hover:bg-slate-50"
                      >
                        <RotateCcw className="h-3 w-3" aria-hidden />이 버전으로 되돌리기
                      </button>
                    )}
                  </div>
                </li>
              )
            })}
          </ol>
        </section>

        <section aria-label="버전 비교" className="min-w-0 space-y-3">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <RefSelect
              label="기준"
              value={pair?.[0] ?? ''}
              refs={refs}
              onChange={(r) => setPair([r, pair?.[1] ?? DRAFT_REF])}
            />
            <ArrowRight className="h-4 w-4 text-slate-400" aria-hidden />
            <RefSelect
              label="비교"
              value={pair?.[1] ?? ''}
              refs={refs}
              onChange={(r) => setPair([pair?.[0] ?? r, r])}
            />
          </div>
          {pair ? (
            <DiffView pageId={page.id} base={pair[0]} target={pair[1]} />
          ) : (
            <p className="text-sm text-slate-500">비교할 두 버전을 골라 주세요.</p>
          )}
        </section>

        {rollbackTo !== null && (
          <RollbackDialog
            page={page}
            version={rollbackTo}
            draftChanged={data.draft_version === null}
            onClose={() => setRollbackTo(null)}
          />
        )}
      </div>
    </div>
  )
}

function RefSelect({
  label,
  value,
  refs,
  onChange,
}: {
  label: string
  value: string
  refs: string[]
  onChange: (ref: string) => void
}) {
  return (
    <label className="inline-flex items-center gap-1.5">
      <span className="text-slate-500">{label}</span>
      <select
        aria-label={`${label} 버전`}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-8 rounded-md border border-slate-200 bg-white px-2 text-sm"
      >
        {refs.map((r) => (
          <option key={r} value={r}>
            {refName(r)}
          </option>
        ))}
      </select>
    </label>
  )
}

function DiffView({ pageId, base, target }: { pageId: string; base: string; target: string }) {
  const diff = usePageDiff(pageId, base, target)
  if (base === target)
    return <p className="text-sm text-slate-500">같은 버전이에요. 다른 버전을 골라 주세요.</p>
  if (diff.isLoading) return <div className="h-32 animate-pulse rounded-lg bg-slate-100" />
  if (diff.isError || !diff.data) return <p className="text-sm text-red-600">비교하지 못했어요.</p>
  const { summary, sections } = diff.data
  return (
    <div className="space-y-3">
      <p className="text-sm text-slate-600" aria-live="polite">
        {refName(base)} → {refName(target)}: 추가 {summary.added} · 삭제 {summary.removed} · 변경{' '}
        {summary.changed} · 그대로 {summary.unchanged}
      </p>
      {sections.length === 0 ? (
        <p className="rounded-md border border-slate-200 bg-white p-4 text-sm text-slate-500">
          바뀐 것이 없어요.
        </p>
      ) : (
        <ul className="space-y-2">
          {sections.map((s) => (
            <DiffCard key={s.id} section={s} />
          ))}
        </ul>
      )}
    </div>
  )
}

const CHANGE_TONE: Record<DiffSection['change'], string> = {
  added: 'bg-emerald-50 text-emerald-700',
  removed: 'bg-red-50 text-red-700',
  changed: 'bg-amber-50 text-amber-700',
}

function DiffCard({ section }: { section: DiffSection }) {
  const notes = sectionNotes(section)
  return (
    <li className="rounded-lg border border-slate-200 bg-white p-3 text-sm">
      <div className="flex items-center gap-2">
        <span
          className={`rounded px-1.5 py-0.5 text-xs font-medium ${CHANGE_TONE[section.change]}`}
        >
          {CHANGE_LABEL[section.change]}
        </span>
        <span className="font-medium text-slate-900">{section.label ?? section.section_type}</span>
        <span className="text-xs text-slate-400">{section.section_type}</span>
      </div>
      {notes.length > 0 && <p className="mt-1 text-xs text-slate-500">{notes.join(' · ')}</p>}
      {section.fields.length > 0 && (
        <table className="mt-2 w-full table-fixed text-xs">
          <thead>
            <tr className="text-left text-slate-500">
              <th className="w-1/5 py-1 font-medium">칸</th>
              <th className="py-1 font-medium">전</th>
              <th className="py-1 font-medium">후</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {section.fields.map((f) => (
              <tr key={f.field_key} className="align-top">
                <td className="py-1 pr-2 text-slate-600">{fieldLabel(f.field_key)}</td>
                <td className="break-words py-1 pr-2 text-red-700 line-through decoration-red-300">
                  {diffValueText(f.before)}
                </td>
                <td className="break-words py-1 text-emerald-700">{diffValueText(f.after)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </li>
  )
}

function RollbackDialog({
  page,
  version,
  draftChanged,
  onClose,
}: {
  page: Page
  version: number
  draftChanged: boolean
  onClose: () => void
}) {
  const rollback = useRollbackPage()
  // 승인 흐름(T-286)이면 발행자 · 관리자만 바로 발행 — 그 밖은 초안으로만 되돌린다
  const { canPublish } = usePermissions()
  const [publish, setPublish] = useState(canPublish)
  const [blocked, setBlocked] = useState<CheckIssue[] | null>(null)

  const run = async () => {
    try {
      const result = await rollback.mutateAsync({
        pageId: page.id,
        version,
        publish: publish && canPublish,
      })
      if (result.errors.length) {
        setBlocked(result.errors)
        return
      }
      toast.success(
        result.published_version
          ? `버전 ${version}(으)로 되돌려 발행했어요.`
          : `버전 ${version}을 초안으로 되돌렸어요. [발행]하면 홈페이지에 보여요.`
      )
      onClose()
    } catch (error) {
      toast.error(pickErrorMessage(error, '되돌리지 못했습니다.'))
    }
  }

  if (blocked) {
    return (
      <PublishCheckDialog
        title={`버전 ${version}을 초안으로 되돌렸어요 — 발행은 막혔어요`}
        check={{ errors: blocked, warnings: [] }}
        onPublish={onClose}
        onClose={onClose}
      />
    )
  }
  return (
    <Modal open onClose={onClose} title={`버전 ${version}으로 되돌리기`} size="sm">
      <div className="space-y-4 text-sm text-slate-700">
        <p>
          {page.title} 초안을 버전 {version} 내용으로 바꿔요.
        </p>
        {draftChanged && (
          <p className="rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-800">
            발행 안 한 지금 초안은 &lsquo;초안 보관&rsquo; 버전으로 남아서 나중에 다시 볼 수 있어요.
          </p>
        )}
        <label
          className="flex items-center gap-2"
          title={canPublish ? undefined : PUBLISH_LOCKED_MESSAGE}
        >
          <input
            type="checkbox"
            checked={publish && canPublish}
            disabled={!canPublish}
            onChange={(e) => setPublish(e.target.checked)}
          />
          되돌린 뒤 바로 발행
        </label>
        <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
          <Button type="button" variant="secondary" onClick={onClose}>
            취소
          </Button>
          <Button type="button" onClick={run} disabled={rollback.isPending}>
            되돌리기
          </Button>
        </div>
      </div>
    </Modal>
  )
}
