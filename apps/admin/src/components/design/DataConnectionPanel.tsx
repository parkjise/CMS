import { useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Link2 } from 'lucide-react'
import { Button, toast } from '@cms/ui'
import { useCanEdit } from '@/hooks/useCanEdit'
import { useContentTags } from '@/hooks/useContentItems'
import {
  DISPLAY_LABEL,
  type DataDisplay,
  type DataSlot,
  type DataSourceOption,
  type DataSourcePreview,
  type DataSourceValue,
  type DataSourceView,
  mismatchReason,
  useDataSource,
  useDetachDataSource,
  usePreviewDataSource,
  useSaveDataSource,
  useStarterContent,
} from '@/hooks/useDataSource'
import { type DraftSection, pageDraftKey } from '@/hooks/usePageDraft'
import { pickErrorMessage } from '@/lib/errorMessages'
import { useFeatureOn } from '@/lib/navItems'
import { useDesignStore } from '@/stores/designStore'

const SORT_LABELS: Record<string, string> = {
  order: '정해 둔 순서',
  latest: '최근 공개 순',
  title: '제목 순',
  oldest: '오래된 순',
  board: '게시판 목록 순서',
}
const LIMIT_MAX = 24
const EMPTY_TEXT_MAX = 100
const SELECT =
  'h-9 w-full rounded-md border border-slate-300 bg-white px-2 text-sm focus:border-blue-500 focus:outline-none disabled:bg-slate-50'
/** 데이터 연결을 위젯 탭 대신 [콘텐츠] 탭에서 고르는 섹션 */
const LINKED_IN_FORM = new Set(['CONTENT_LIST', 'BOARD_LATEST'])

interface DataConnectionPanelProps {
  pageId: string
  section: DraftSection
}

/**
 * [데이터 연결] 탭 (T-282, PM-05) — 직접 입력 / 콘텐츠 연결, 데이터 · 필터 · 정렬 · 개수,
 * 필드 매핑(자리 ← 칸, 종류가 안 맞으면 까닭), [데이터 미리보기] · [적용].
 * 직접 입력으로 돌려도 연결 설정은 남고, 위젯 값은 그대로라 되돌리면 예전 값이 보인다.
 */
export function DataConnectionPanel({ pageId, section }: DataConnectionPanelProps) {
  const query = useDataSource(section.id)
  if (query.isLoading)
    return <div className="h-48 animate-pulse rounded-lg bg-slate-100" aria-label="불러오는 중" />
  if (query.isError || !query.data)
    return <p className="text-sm text-rose-600">데이터 연결을 불러올 수 없습니다.</p>
  const view = query.data
  if (!view.supported || !view.widget) {
    return (
      <p className="rounded-lg bg-slate-50 p-4 text-sm leading-relaxed text-slate-600">
        {LINKED_IN_FORM.has(section.section_type)
          ? '이 섹션은 [콘텐츠] 탭에서 보여 줄 콘텐츠 · 게시판을 골라요.'
          : '이 위젯은 데이터 연결을 쓸 수 없어요. 카드 그리드 · 자주 묻는 질문 · 텍스트 위젯과 코드형 템플릿의 메뉴 · 카드 · 사진 · 문답 · 연혁 · 고객사 같은 목록 블록을 연결할 수 있어요.'}
      </p>
    )
  }
  return <ConnectionForm key={JSON.stringify(view.data_source)} pageId={pageId} view={view} />
}

/** 처음 연결할 때 — 첫 데이터 · 추천 매핑 */
const initialValue = (view: DataSourceView): DataSourceValue => {
  if (view.data_source?.source) return { ...view.data_source }
  const first = view.sources.find((s) => s.is_active)
  return {
    mode: view.data_source?.mode ?? 'manual',
    source: first ? { kind: first.kind, id: first.id } : undefined,
    sort: first?.sorts[0],
    limit: view.widget?.repeat ? Math.min(6, view.widget.max_limit ?? LIMIT_MAX) : undefined,
    display: view.widget?.displays?.[0],
    mapping: first ? { ...first.suggested_mapping } : {},
  }
}

function ConnectionForm({ pageId, view }: { pageId: string; view: DataSourceView }) {
  const widget = view.widget!
  const canEdit = useCanEdit()
  const queryClient = useQueryClient()
  const reloadCanvas = useDesignStore((s) => s.reloadCanvas)
  const save = useSaveDataSource(view.section_id)
  const starter = useStarterContent(view.section_id)
  const contentsOn = useFeatureOn('CONTENT_MANAGE')
  const detach = useDetachDataSource(view.section_id)
  const [confirmDetach, setConfirmDetach] = useState(false)
  const savedConnected = view.data_source?.mode === 'content'
  const preview = usePreviewDataSource(view.section_id)
  const [value, setValue] = useState<DataSourceValue>(() => initialValue(view))
  const source = view.sources.find(
    (s) => s.kind === value.source?.kind && s.id === value.source?.id
  )
  const tags = useContentTags(source?.kind === 'content_type').data ?? []
  const connected = value.mode === 'content'
  const { reset: resetPreview } = preview

  // 설정을 바꾸면 예전 미리보기는 지운다
  useEffect(() => resetPreview(), [value, resetPreview])

  const set = (patch: Partial<DataSourceValue>) => setValue((v) => ({ ...v, ...patch }))
  const pickSource = (raw: string) => {
    const [kind, id] = raw.split(':')
    const next = view.sources.find((s) => s.kind === kind && s.id === id)
    if (!next) return
    set({
      source: { kind: next.kind, id: next.id },
      category_id: null,
      tag_id: null,
      sort: next.sorts[0],
      mapping: { ...next.suggested_mapping },
    })
  }
  const missing = widget.slots.filter((s) => s.required && !value.mapping?.[s.key])
  // 출력 방식 (T-296, 원본 PM-05) — 반복 카드 위젯만. 코드형 블록은 템플릿 디자인 그대로라 없음
  const displays = widget.displays ?? []
  // 개수 상한 — 코드형 템플릿 블록은 디자인에 맞는 만큼 (T-309)
  const limitMax = widget.max_limit ?? LIMIT_MAX
  const applyNow = () =>
    save.mutate(value, {
      onSuccess: async () => {
        toast.success(
          connected
            ? '연결을 초안에 저장했어요. 발행하면 홈페이지에 보여요.'
            : '직접 입력으로 돌렸어요.'
        )
        await queryClient.invalidateQueries({ queryKey: pageDraftKey(pageId) })
        reloadCanvas()
      },
      onError: (err) => toast.error(pickErrorMessage(err, '연결을 저장하지 못했어요.')),
    })

  // [지금 내용으로 콘텐츠 만들고 연결] (T-367) — 고객이 누를 때만
  const runStarter = () =>
    starter.mutate(undefined, {
      onSuccess: async (next) => {
        setValue(initialValue(next))
        toast.success('지금 내용으로 콘텐츠를 만들고 연결했어요. 이제 콘텐츠 관리에서 고치면 돼요.')
        await queryClient.invalidateQueries({ queryKey: pageDraftKey(pageId) })
        reloadCanvas()
      },
      onError: (err) => toast.error(pickErrorMessage(err, '콘텐츠를 만들지 못했어요.')),
    })

  const runDetach = () =>
    detach.mutate(undefined, {
      onSuccess: async () => {
        setConfirmDetach(false)
        toast.success('지금 보이는 데이터를 이 위젯에 복사하고 직접 입력으로 바꿨어요.')
        await queryClient.invalidateQueries({ queryKey: pageDraftKey(pageId) })
        reloadCanvas()
      },
      onError: (err) => toast.error(pickErrorMessage(err, '연결을 해제하지 못했어요.')),
    })

  return (
    <div className="space-y-5 text-sm">
      <ProblemList problems={view.problems ?? []} />
      {view.block_name && (
        <p className="rounded-lg bg-amber-50 p-3 text-amber-800" role="note">
          공통 블록 &lsquo;{view.block_name}&rsquo;에 이어진 섹션이에요. 연결은 이 위젯에만
          적용돼요.
        </p>
      )}
      {widget.starter && !savedConnected && canEdit && contentsOn && (
        <div className="rounded-lg border border-violet-200 bg-violet-50 p-3" role="note">
          <p className="text-violet-900">
            이 블록 내용을 콘텐츠 관리로 옮겨 두면, 템플릿을 바꿔도 같은 내용이 새 디자인에 이어져요.
          </p>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            className="mt-2"
            onClick={runStarter}
            disabled={starter.isPending}
          >
            지금 내용으로 콘텐츠 만들고 연결
          </Button>
        </div>
      )}
      <fieldset disabled={!canEdit}>
        <legend className="mb-2 font-medium text-slate-800">데이터 입력 방식</legend>
        <div className="flex gap-4">
          <label className="flex items-center gap-1.5">
            <input
              type="radio"
              name="data-mode"
              checked={!connected}
              onChange={() => set({ mode: 'manual' })}
            />
            직접 입력
          </label>
          <label className="flex items-center gap-1.5">
            <input
              type="radio"
              name="data-mode"
              checked={connected}
              disabled={view.sources.length === 0}
              onChange={() => set({ mode: 'content' })}
            />
            콘텐츠 연결
          </label>
        </div>
        {view.sources.length === 0 && (
          <p className="mt-2 text-xs text-slate-500">연결할 콘텐츠 유형 · 게시판이 아직 없어요.</p>
        )}
        {!connected && view.data_source?.source && (
          <p className="mt-2 text-xs text-slate-500">
            직접 입력 중이에요. 예전 연결 설정은 남아 있어서 다시 고르면 그대로 쓸 수 있어요.
          </p>
        )}
      </fieldset>

      {connected && (
        <fieldset disabled={!canEdit} className="space-y-3">
          <label className="block">
            <span className="mb-1 block font-medium text-slate-700">데이터 소스</span>
            <select
              className={SELECT}
              value={source ? `${source.kind}:${source.id}` : ''}
              onChange={(e) => pickSource(e.target.value)}
            >
              {!source && <option value="">골라 주세요</option>}
              <SourceGroup
                label="콘텐츠 유형"
                sources={view.sources.filter((s) => s.kind === 'content_type')}
              />
              <SourceGroup
                label="게시판"
                sources={view.sources.filter((s) => s.kind === 'board')}
              />
            </select>
          </label>
          {source && !source.is_active && (
            <p className="text-xs text-rose-600" role="alert">
              꺼 두거나 운영을 멈춘 데이터예요. 켠 뒤 연결해 주세요.
            </p>
          )}
          {source && (
            <div className="grid grid-cols-2 gap-2">
              <label className="block">
                <span className="mb-1 block text-xs text-slate-500">카테고리</span>
                <select
                  className={SELECT}
                  value={value.category_id ?? ''}
                  onChange={(e) => set({ category_id: e.target.value || null })}
                >
                  <option value="">전체</option>
                  {source.categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
              {source.kind === 'content_type' && (
                <label className="block">
                  <span className="mb-1 block text-xs text-slate-500">태그</span>
                  <select
                    className={SELECT}
                    value={value.tag_id ?? ''}
                    onChange={(e) => set({ tag_id: e.target.value || null })}
                  >
                    <option value="">전체</option>
                    {tags.map((t) => (
                      <option key={t.id} value={t.id}>
                        #{t.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <label className="block">
                <span className="mb-1 block text-xs text-slate-500">정렬</span>
                <select
                  className={SELECT}
                  value={value.sort ?? ''}
                  onChange={(e) => set({ sort: e.target.value })}
                >
                  {source.sorts.map((s) => (
                    <option key={s} value={s}>
                      {SORT_LABELS[s] ?? s}
                    </option>
                  ))}
                </select>
              </label>
              {widget.repeat ? (
                <label className="block">
                  <span className="mb-1 block text-xs text-slate-500">
                    표시 개수 (최대 {limitMax}개)
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={limitMax}
                    className={SELECT}
                    value={value.limit ?? Math.min(6, limitMax)}
                    onChange={(e) => set({ limit: Number(e.target.value) })}
                  />
                </label>
              ) : (
                <p className="self-end text-xs text-slate-500">첫 항목 하나를 보여 줘요.</p>
              )}
              {displays.length > 0 && (
                <div className="col-span-2">
                  <label className="block">
                    <span className="mb-1 block text-xs text-slate-500">출력 방식</span>
                    <select
                      className={SELECT}
                      value={value.display ?? displays[0]}
                      onChange={(e) => set({ display: e.target.value as DataDisplay })}
                    >
                      {displays.map((d) => (
                        <option key={d} value={d}>
                          {DISPLAY_LABEL[d].label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <p className="mt-1 text-xs text-slate-500">
                    {DISPLAY_LABEL[value.display ?? displays[0]].hint}
                  </p>
                </div>
              )}
              <p className="col-span-2 text-xs text-slate-500">공개(발행)한 것만 보여요.</p>
            </div>
          )}

          {source && (
            <div className="space-y-2">
              <p className="font-medium text-slate-800">필드 매핑</p>
              <ul className="space-y-2" aria-label="필드 매핑">
                {widget.slots.map((slot) => (
                  <MappingRow
                    key={slot.key}
                    slot={slot}
                    source={source}
                    value={value.mapping?.[slot.key] ?? ''}
                    onChange={(field) => {
                      const mapping = { ...value.mapping }
                      if (field) mapping[slot.key] = field
                      else delete mapping[slot.key]
                      set({ mapping })
                    }}
                  />
                ))}
              </ul>
              {missing.length > 0 && (
                <p className="text-xs text-rose-600" role="alert">
                  {missing.map((s) => `'${s.label}'`).join(', ')} 자리에 넣을 칸을 골라 주세요.
                </p>
              )}
            </div>
          )}

          {source && widget.repeat && (
            <label className="block">
              <span className="mb-1 block text-xs text-slate-500">결과가 없을 때 문구</span>
              <input
                className={SELECT}
                maxLength={EMPTY_TEXT_MAX}
                value={value.empty_text ?? ''}
                placeholder="예: 준비 중이에요."
                onChange={(e) => set({ empty_text: e.target.value })}
              />
            </label>
          )}
        </fieldset>
      )}

      {connected && preview.data && (
        <PreviewList slots={widget.slots} preview={preview.data} repeat={widget.repeat} />
      )}

      {savedConnected && canEdit && (
        <div className="rounded-lg border border-slate-200 p-3">
          {confirmDetach ? (
            <div className="space-y-2" role="alertdialog" aria-label="연결 해제 확인">
              <p className="text-slate-700">
                지금 보이는 데이터를 이 위젯 값으로 복사하고 연결을 끊어요. 이후 원본이 바뀌어도 이
                위젯은 그대로예요.
              </p>
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => setConfirmDetach(false)}
                >
                  취소
                </Button>
                <Button type="button" size="sm" loading={detach.isPending} onClick={runDetach}>
                  복사하고 연결 해제
                </Button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              className="text-sm font-medium text-slate-600 underline hover:text-slate-900"
              onClick={() => setConfirmDetach(true)}
            >
              연결 해제하고 이 위젯만 고치기
            </button>
          )}
        </div>
      )}

      <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-4">
        {connected && (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            loading={preview.isPending}
            disabled={!source || missing.length > 0}
            onClick={() =>
              preview.mutate(value, {
                onError: (err) =>
                  toast.error(pickErrorMessage(err, '미리보기를 불러오지 못했어요.')),
              })
            }
          >
            데이터 미리보기
          </Button>
        )}
        {canEdit && (
          <Button
            type="button"
            size="sm"
            loading={save.isPending}
            disabled={connected && (!source || missing.length > 0)}
            onClick={applyNow}
          >
            적용
          </Button>
        )}
      </div>
    </div>
  )
}

function SourceGroup({ label, sources }: { label: string; sources: DataSourceOption[] }) {
  if (sources.length === 0) return null
  return (
    <optgroup label={label}>
      {sources.map((s) => (
        <option key={s.id} value={`${s.kind}:${s.id}`}>
          {s.name}
          {s.is_active ? '' : ' (꺼짐)'}
        </option>
      ))}
    </optgroup>
  )
}

interface MappingRowProps {
  slot: DataSlot
  source: DataSourceOption
  value: string
  onChange: (field: string) => void
}

/** 자리 ← 칸 — 종류가 안 맞는 칸은 고를 수 없고 까닭을 함께 */
function MappingRow({ slot, source, value, onChange }: MappingRowProps) {
  const id = `map-${slot.key}`
  const picked = source.fields.find((f) => f.key === value)
  const stale = value && !picked
  return (
    <li className="grid grid-cols-[6rem_1fr] items-center gap-2">
      <label htmlFor={id} className="text-slate-700">
        {slot.label}
        {slot.required && <span className="text-rose-500"> *</span>}
      </label>
      <div>
        <select
          id={id}
          className={SELECT}
          value={stale ? '' : value}
          onChange={(e) => onChange(e.target.value)}
        >
          <option value="">{slot.required ? '골라 주세요' : '비워 두기'}</option>
          {source.fields.map((field) => {
            const reason = mismatchReason(slot, field)
            return (
              <option
                key={field.key}
                value={field.key}
                disabled={reason !== null}
                title={reason ?? undefined}
              >
                ← {field.label}
                {reason ? ` — ${reason}` : ''}
              </option>
            )
          })}
        </select>
        {stale && (
          <p className="mt-1 text-xs text-amber-700" role="alert">
            예전에 고른 칸이 데이터에서 사라졌어요. 다시 골라 주세요.
          </p>
        )}
      </div>
    </li>
  )
}

function PreviewList({
  slots,
  preview,
  repeat,
}: {
  slots: DataSlot[]
  preview: DataSourcePreview
  repeat: boolean
}) {
  if (!preview.available) {
    return (
      <p className="rounded-lg bg-amber-50 p-3 text-amber-800" role="status">
        지금은 이 데이터를 읽을 수 없어요. 홈페이지는 직접 입력 값을 보여 줘요.
      </p>
    )
  }
  if (preview.items.length === 0) {
    return (
      <p className="rounded-lg bg-slate-50 p-3 text-slate-600" role="status">
        보여 줄 공개 데이터가 없어요.
        {preview.empty_text && ` 홈페이지에는 '${preview.empty_text}'가 보여요.`}
      </p>
    )
  }
  return (
    <section aria-label="데이터 미리보기" className="space-y-2">
      <p className="flex items-center gap-1 text-xs text-slate-500">
        <Link2 className="h-3.5 w-3.5" aria-hidden />
        실제 결과 {repeat ? `앞 ${preview.items.length}개` : '첫 항목'}
      </p>
      <ul className="space-y-2">
        {preview.items.map((item, index) => (
          <li key={index} className="overflow-hidden rounded-md border border-slate-200 bg-white">
            {slots
              .filter((s) => s.kind === 'image' && item[s.key])
              .map((s) => (
                <img
                  key={s.key}
                  src={item[s.key]}
                  alt=""
                  className="aspect-[4/3] w-full object-cover"
                />
              ))}
            <dl className="space-y-1 p-3">
              {slots
                .filter((s) => s.kind !== 'image')
                .map((s) => (
                  <div key={s.key} className="flex gap-2 text-xs">
                    <dt className="w-16 shrink-0 text-slate-400">{s.label}</dt>
                    <dd className="min-w-0 flex-1 truncate text-slate-800">
                      {s.kind === 'flag'
                        ? item[s.key] === 'true'
                          ? '예'
                          : '아니오'
                        : item[s.key]?.startsWith('post:')
                          ? '게시글 주소'
                          : item[s.key] || '—'}
                    </dd>
                  </div>
                ))}
            </dl>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** 원본 변경 경고 (T-283) — 오류는 발행을 막고 경고는 확인 뒤 발행 */
function ProblemList({
  problems,
}: {
  problems: { level: string; message: string; code: string }[]
}) {
  if (problems.length === 0) return null
  return (
    <ul className="space-y-1.5" aria-label="연결 문제">
      {problems.map((p) => (
        <li
          key={`${p.code}:${p.message}`}
          role={p.level === 'error' ? 'alert' : 'status'}
          className={`rounded-md p-2.5 text-xs ${
            p.level === 'error' ? 'bg-rose-50 text-rose-700' : 'bg-amber-50 text-amber-800'
          }`}
        >
          {p.level === 'error' ? '발행 전 고쳐야 해요 · ' : ''}
          {p.message}
        </li>
      ))}
    </ul>
  )
}
