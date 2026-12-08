import { useState } from 'react'
import { ArrowDown, ArrowUp, History, Plus, Trash2 } from 'lucide-react'
import type { FieldOption, GroupSubFieldType } from '@cms/types'
import { Button, Input, Toggle, toast } from '@cms/ui'
import { ContentImpactDialog } from '@/components/contents/ContentImpactDialog'
import { ContentSchemaHistory } from '@/components/contents/ContentSchemaHistory'
import {
  type ContentFieldInput,
  type ContentFieldsImpact,
  type ContentFieldType,
  type ContentType,
  useContentFieldsImpact,
  useContentTypes,
  useSaveContentFields,
} from '@/hooks/useContentTypes'
import { needsConfirm } from '@/lib/contentSchema'
import {
  CONTENT_LINK_TYPES,
  CONTENT_ONLY_TYPES,
  FIELD_TYPES,
  GROUP_SUB_TYPES,
  MAX_FIELDS,
  MAX_GROUP_SUB_FIELDS,
  nextOptionValue,
  RICH_TEXT_TYPE,
  usesChoices,
} from '@/lib/customFields'
import { pickErrorField, pickErrorMessage } from '@/lib/errorMessages'

/** 콘텐츠 칸 종류 — 게시판 칸에서 별점(리뷰형 게시판 전용)을 빼고, 긴 글 뒤에 서식 글 ·
 * 사진 뒤에 동영상 · 파일 (T-277), 끝에 콘텐츠 참조 · 반복 그룹 (T-278) */
const CONTENT_FIELD_TYPES = [
  ...FIELD_TYPES.filter((t) => t.value !== 'RATING').flatMap((t) =>
    t.value === 'TEXTAREA' ? [t, RICH_TEXT_TYPE] : t.value === 'IMAGE' ? [t, ...CONTENT_ONLY_TYPES] : [t],
  ),
  ...CONTENT_LINK_TYPES,
] as {
  value: ContentFieldType
  label: string
}[]

const KEY_PATTERN = /^[a-z][a-z0-9_]{1,49}$/

/** 반복 그룹 안 칸 — 있던 칸(saved)은 키를 바꿀 수 없다 */
interface DraftSub {
  uid: string
  key: string
  label: string
  field_type: GroupSubFieldType
  is_required: boolean
  options: FieldOption[]
  saved: boolean
}

interface DraftField {
  /** 화면 안에서만 쓰는 구분 값 */
  uid: string
  id?: string
  field_key: string
  label: string
  field_type: ContentFieldType
  is_required: boolean
  help_text: string
  placeholder: string
  options: FieldOption[]
  min: string
  max: string
  /** 콘텐츠 참조 (T-278) */
  target_type_id: string
  multiple: boolean
  /** 반복 그룹 (T-278) */
  sub_fields: DraftSub[]
}

let uidCounter = 0
const nextUid = () => `draft-${(uidCounter += 1)}`

const toDraft = (type: ContentType): DraftField[] =>
  type.fields.map((f) => ({
    uid: f.id,
    id: f.id,
    field_key: f.field_key,
    label: f.label,
    field_type: f.field_type,
    is_required: f.is_required,
    help_text: f.help_text,
    placeholder: f.placeholder,
    options: f.field_options.choices ?? [],
    min: f.field_options.min?.toString() ?? '',
    max: f.field_options.max?.toString() ?? '',
    target_type_id: f.field_options.target_type_id ?? '',
    multiple: f.field_options.multiple ?? false,
    sub_fields: (f.field_options.sub_fields ?? []).map((sub) => ({
      uid: nextUid(),
      key: sub.key,
      label: sub.label,
      field_type: sub.field_type,
      is_required: sub.is_required,
      options: sub.choices ?? [],
      saved: true,
    })),
  }))

/** 새 그룹 칸 키 — item_1, item_2 … (그룹 안에서 하나) */
const nextSubKey = (subs: DraftSub[]): string => {
  let number = 1
  while (subs.some((s) => s.key === `item_${number}`)) number += 1
  return `item_${number}`
}

const numberOrNull = (text: string): number | null => (text.trim() === '' ? null : Number(text))

const toInput = (draft: DraftField): ContentFieldInput => ({
  ...(draft.id ? { id: draft.id } : draft.field_key ? { field_key: draft.field_key } : {}),
  label: draft.label.trim(),
  field_type: draft.field_type,
  is_required: draft.is_required,
  help_text: draft.help_text.trim(),
  placeholder: draft.placeholder.trim(),
  ...(usesChoices(draft.field_type) ? { options: draft.options } : {}),
  ...(draft.field_type === 'NUMBER'
    ? { min: numberOrNull(draft.min), max: numberOrNull(draft.max) }
    : {}),
  ...(draft.field_type === 'REFERENCE'
    ? { target_type_id: draft.target_type_id || null, multiple: draft.multiple }
    : {}),
  ...(draft.field_type === 'GROUP'
    ? {
        sub_fields: draft.sub_fields.map((sub) => ({
          key: sub.key,
          label: sub.label.trim(),
          field_type: sub.field_type,
          is_required: sub.is_required,
          ...(sub.field_type === 'SELECT' ? { options: sub.options } : {}),
        })),
      }
    : {}),
})

/** 화면에서 먼저 막는 것 — 서버도 같은 규칙으로 다시 막는다 */
function draftError(draft: DraftField): string | null {
  if (!draft.label.trim()) return '칸 이름을 입력해 주세요.'
  if (!draft.id && draft.field_key && !KEY_PATTERN.test(draft.field_key))
    return '칸 키는 영문 소문자로 시작하고 영문 소문자 · 숫자 · _ 2~50자예요.'
  if (usesChoices(draft.field_type) && draft.options.length === 0)
    return '선택지를 하나 이상 넣어 주세요.'
  if (draft.options.some((o) => !o.label.trim())) return '비어 있는 선택지가 있어요.'
  if (draft.field_type === 'REFERENCE' && !draft.target_type_id) return '참조할 콘텐츠 유형을 골라 주세요.'
  if (draft.field_type === 'GROUP') {
    if (draft.sub_fields.length === 0) return '반복 그룹에 칸을 하나 이상 넣어 주세요.'
    if (draft.sub_fields.some((s) => !s.label.trim())) return '이름이 비어 있는 그룹 칸이 있어요.'
    if (draft.sub_fields.some((s) => s.field_type === 'SELECT' && s.options.length === 0))
      return '고르기 그룹 칸에 선택지를 하나 이상 넣어 주세요.'
    if (draft.sub_fields.some((s) => s.options.some((o) => !o.label.trim()))) return '비어 있는 선택지가 있어요.'
  }
  return null
}

interface ContentFieldsEditorProps {
  type: ContentType
  editable: boolean
}

/** 유형의 칸 — 목록 전체를 한 번에 저장한다 (CM-03, 순서는 목록 순서) */
export function ContentFieldsEditor({ type, editable }: ContentFieldsEditorProps) {
  const save = useSaveContentFields()
  const check = useContentFieldsImpact()
  const types = useContentTypes().data?.types ?? []
  const [impact, setImpact] = useState<ContentFieldsImpact | null>(null)
  const [historyOpen, setHistoryOpen] = useState(false)
  const [drafts, setDrafts] = useState<DraftField[]>(() => toDraft(type))
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [dirty, setDirty] = useState(false)

  const change = (uid: string, patch: Partial<DraftField>) => {
    setDrafts((list) => list.map((d) => (d.uid === uid ? { ...d, ...patch } : d)))
    setErrors((e) => {
      const { [uid]: _removed, ...rest } = e
      return rest
    })
    setDirty(true)
  }

  const move = (index: number, delta: number) => {
    setDrafts((list) => {
      const next = [...list]
      const [item] = next.splice(index, 1)
      next.splice(index + delta, 0, item)
      return next
    })
    setDirty(true)
  }

  const remove = (uid: string) => {
    setDrafts((list) => list.filter((d) => d.uid !== uid))
    setDirty(true)
  }

  const add = () => {
    setDrafts((list) => [
      ...list,
      {
        uid: nextUid(),
        field_key: '',
        label: '',
        field_type: 'TEXT',
        is_required: false,
        help_text: '',
        placeholder: '',
        options: [],
        min: '',
        max: '',
        target_type_id: '',
        multiple: false,
        sub_fields: [],
      },
    ])
    setDirty(true)
  }

  // fields.{순서}.{칸} → 그 줄에 표시
  const showError = (err: unknown, fallback: string) => {
    const message = pickErrorMessage(err, fallback)
    const index = Number(pickErrorField(err)?.match(/^fields\.(\d+)/)?.[1] ?? NaN)
    const draft = Number.isNaN(index) ? undefined : drafts[index]
    if (draft) setErrors({ [draft.uid]: message })
    else toast.error(message)
  }

  const persist = () => {
    save.mutate(
      { id: type.id, fields: drafts.map(toInput) },
      {
        onSuccess: () => {
          toast.success('칸을 저장했어요.')
          setImpact(null)
          setDirty(false)
        },
        onError: (err) => {
          setImpact(null)
          showError(err, '칸을 저장하지 못했어요.')
        },
      },
    )
  }

  const submit = () => {
    const found: Record<string, string> = {}
    for (const draft of drafts) {
      const message = draftError(draft)
      if (message) found[draft.uid] = message
    }
    setErrors(found)
    if (Object.keys(found).length > 0) return
    // 저장 전 영향 분석 (T-278) — 걸리는 콘텐츠 · 섹션이 있으면 먼저 보여 준다
    check.mutate(
      { id: type.id, fields: drafts.map(toInput) },
      {
        onSuccess: (result) => {
          if (needsConfirm(result.changes, result.sections.length)) setImpact(result)
          else persist()
        },
        onError: (err) => showError(err, '칸을 확인하지 못했어요.'),
      },
    )
  }

  return (
    <section className="space-y-4 rounded-lg border border-slate-200 bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
            추가 칸
            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-xs font-normal text-slate-600">
              칸 구성 버전 {type.schema_version}
            </span>
            <button
              type="button"
              className="inline-flex items-center gap-1 text-xs font-normal text-slate-500 underline-offset-2 hover:underline"
              onClick={() => setHistoryOpen(true)}
            >
              <History className="h-3.5 w-3.5" aria-hidden="true" />
              변경 이력
            </button>
          </h2>
          <p className="text-xs text-slate-500">
            유형마다 더 받을 정보예요. 칸은 {MAX_FIELDS}개까지, 값이 있는 칸은 종류를 바꿀 수 없어요.
          </p>
        </div>
        {editable && (
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={add}
            disabled={drafts.length >= MAX_FIELDS}
          >
            <Plus className="mr-1 h-4 w-4" aria-hidden="true" />칸 추가
          </Button>
        )}
      </div>

      {drafts.length === 0 ? (
        <p className="rounded-md border border-dashed border-slate-200 p-4 text-center text-sm text-slate-400">
          추가 칸이 없어요. 기본 칸만으로도 쓸 수 있어요.
        </p>
      ) : (
        <ol className="space-y-3" aria-label="추가 칸 목록">
          {drafts.map((draft, index) => (
            <FieldRow
              key={draft.uid}
              draft={draft}
              index={index}
              last={index === drafts.length - 1}
              editable={editable}
              types={types.filter((t) => t.deleted_at === null)}
              error={errors[draft.uid]}
              onChange={(patch) => change(draft.uid, patch)}
              onMove={(delta) => move(index, delta)}
              onRemove={() => remove(draft.uid)}
            />
          ))}
        </ol>
      )}

      {editable && (
        <div className="flex items-center justify-end gap-3">
          {dirty && <span className="text-xs text-amber-600">저장하지 않은 변경이 있어요</span>}
          <Button type="button" disabled={!dirty} loading={save.isPending || check.isPending} onClick={submit}>
            칸 저장
          </Button>
        </div>
      )}
      {impact && (
        <ContentImpactDialog
          impact={impact}
          saving={save.isPending}
          onSave={persist}
          onClose={() => setImpact(null)}
        />
      )}
      {historyOpen && <ContentSchemaHistory typeId={type.id} onClose={() => setHistoryOpen(false)} />}
    </section>
  )
}

interface FieldRowProps {
  draft: DraftField
  index: number
  last: boolean
  editable: boolean
  /** 참조할 수 있는 유형 (T-278) */
  types: ContentType[]
  error?: string
  onChange: (patch: Partial<DraftField>) => void
  onMove: (delta: number) => void
  onRemove: () => void
}

function FieldRow({ draft, index, last, editable, types, error, onChange, onMove, onRemove }: FieldRowProps) {
  const title = draft.label || `새 칸 ${index + 1}`
  return (
    <li
      className={`space-y-3 rounded-lg border p-4 ${error ? 'border-rose-300' : 'border-slate-200'}`}
      aria-label={title}
    >
      <div className="grid gap-3 sm:grid-cols-[1fr_180px_auto]">
        <Input
          label="칸 이름"
          value={draft.label}
          maxLength={50}
          disabled={!editable}
          onChange={(e) => onChange({ label: e.target.value })}
        />
        <label className="block text-sm">
          <span className="mb-1 block font-medium text-slate-700">종류</span>
          <select
            value={draft.field_type}
            disabled={!editable}
            onChange={(e) => onChange({ field_type: e.target.value as ContentFieldType })}
            className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
          >
            {CONTENT_FIELD_TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
        </label>
        <div className="flex items-end gap-1 pb-1">
          <Toggle
            label="필수"
            size="sm"
            checked={draft.is_required}
            disabled={!editable}
            onChange={(e) => onChange({ is_required: e.target.checked })}
          />
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {draft.id ? (
          <p className="text-xs text-slate-500">
            칸 키 <code className="rounded bg-slate-100 px-1">{draft.field_key}</code> (바꿀 수 없음)
          </p>
        ) : (
          <Input
            label="칸 키 (비우면 자동)"
            value={draft.field_key}
            maxLength={50}
            placeholder="예: price"
            disabled={!editable}
            onChange={(e) => onChange({ field_key: e.target.value.trim() })}
          />
        )}
        <Input
          label="안내 문구"
          value={draft.help_text}
          maxLength={200}
          disabled={!editable}
          onChange={(e) => onChange({ help_text: e.target.value })}
        />
      </div>

      {usesChoices(draft.field_type) && (
        <ChoiceEditor
          options={draft.options}
          editable={editable}
          onChange={(options) => onChange({ options })}
        />
      )}
      {draft.field_type === 'REFERENCE' && (
        <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
          <label className="block text-sm">
            <span className="mb-1 block font-medium text-slate-700">참조할 유형</span>
            <select
              value={draft.target_type_id}
              disabled={!editable}
              onChange={(e) => onChange({ target_type_id: e.target.value })}
              className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
            >
              <option value="">유형 고르기</option>
              {types.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                  {t.is_active ? '' : ' (꺼짐)'}
                </option>
              ))}
            </select>
          </label>
          <div className="flex items-end pb-1">
            <Toggle
              label="여러 개 고르기"
              size="sm"
              checked={draft.multiple}
              disabled={!editable}
              onChange={(e) => onChange({ multiple: e.target.checked })}
            />
          </div>
        </div>
      )}
      {draft.field_type === 'GROUP' && (
        <GroupSubEditor subs={draft.sub_fields} editable={editable} onChange={(sub_fields) => onChange({ sub_fields })} />
      )}
      {draft.field_type === 'NUMBER' && (
        <div className="grid grid-cols-2 gap-3 sm:max-w-xs">
          <Input
            label="최솟값"
            type="number"
            value={draft.min}
            disabled={!editable}
            onChange={(e) => onChange({ min: e.target.value })}
          />
          <Input
            label="최댓값"
            type="number"
            value={draft.max}
            disabled={!editable}
            onChange={(e) => onChange({ max: e.target.value })}
          />
        </div>
      )}

      {error && (
        <p className="text-sm text-rose-600" role="alert">
          {error}
        </p>
      )}

      {editable && (
        <div className="flex justify-end gap-1">
          <button
            type="button"
            className="rounded p-2 text-slate-400 hover:bg-slate-100 disabled:opacity-30"
            aria-label={`${title} 위로`}
            disabled={index === 0}
            onClick={() => onMove(-1)}
          >
            <ArrowUp className="h-4 w-4" />
          </button>
          <button
            type="button"
            className="rounded p-2 text-slate-400 hover:bg-slate-100 disabled:opacity-30"
            aria-label={`${title} 아래로`}
            disabled={last}
            onClick={() => onMove(1)}
          >
            <ArrowDown className="h-4 w-4" />
          </button>
          <button
            type="button"
            className="rounded p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
            aria-label={`${title} 빼기`}
            onClick={onRemove}
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      )}
    </li>
  )
}

function ChoiceEditor({
  options,
  editable,
  onChange,
}: {
  options: FieldOption[]
  editable: boolean
  onChange: (options: FieldOption[]) => void
}) {
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-medium text-slate-700">선택지</legend>
      {options.map((option, i) => (
        <div key={option.value} className="flex items-center gap-2">
          <input
            aria-label={`선택지 ${i + 1}`}
            value={option.label}
            maxLength={100}
            disabled={!editable}
            onChange={(e) =>
              onChange(options.map((o, j) => (j === i ? { ...o, label: e.target.value } : o)))
            }
            className="h-9 flex-1 rounded-lg border border-slate-300 px-3 text-sm"
          />
          {editable && (
            <button
              type="button"
              className="rounded p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
              aria-label={`선택지 ${i + 1} 빼기`}
              onClick={() => onChange(options.filter((_, j) => j !== i))}
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
        </div>
      ))}
      {editable && (
        <Button
          type="button"
          size="sm"
          variant="secondary"
          onClick={() =>
            onChange([...options, { value: nextOptionValue(options.map((o) => o.value)), label: '' }])
          }
        >
          선택지 추가
        </Button>
      )}
    </fieldset>
  )
}

/** 반복 그룹 칸 편집 (T-278) — 한 줄에 들어갈 칸 목록 */
function GroupSubEditor({
  subs,
  editable,
  onChange,
}: {
  subs: DraftSub[]
  editable: boolean
  onChange: (subs: DraftSub[]) => void
}) {
  const change = (uid: string, patch: Partial<DraftSub>) =>
    onChange(subs.map((s) => (s.uid === uid ? { ...s, ...patch } : s)))
  const move = (index: number, delta: number) => {
    const next = [...subs]
    const [sub] = next.splice(index, 1)
    next.splice(index + delta, 0, sub)
    onChange(next)
  }
  return (
    <fieldset className="space-y-2 rounded-lg bg-slate-50 p-3">
      <legend className="text-sm font-medium text-slate-700">한 줄에 들어갈 칸</legend>
      {subs.map((sub, i) => (
        <div key={sub.uid} className="space-y-2 rounded-md border border-slate-200 bg-white p-2">
          <div className="grid gap-2 sm:grid-cols-[1fr_150px_auto_auto]">
            <input
              aria-label={`그룹 칸 ${i + 1} 이름`}
              value={sub.label}
              maxLength={50}
              disabled={!editable}
              placeholder="칸 이름"
              onChange={(e) => change(sub.uid, { label: e.target.value })}
              className="h-9 rounded-lg border border-slate-300 px-3 text-sm"
            />
            <select
              aria-label={`그룹 칸 ${i + 1} 종류`}
              value={sub.field_type}
              disabled={!editable}
              onChange={(e) => change(sub.uid, { field_type: e.target.value as GroupSubFieldType })}
              className="h-9 rounded-lg border border-slate-300 bg-white px-2 text-sm"
            >
              {GROUP_SUB_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
            <Toggle
              label="필수"
              size="sm"
              checked={sub.is_required}
              disabled={!editable}
              onChange={(e) => change(sub.uid, { is_required: e.target.checked })}
            />
            {editable && (
              <div className="flex">
                <button
                  type="button"
                  className="rounded p-1.5 text-slate-400 hover:bg-slate-100 disabled:opacity-30"
                  aria-label={`그룹 칸 ${i + 1} 위로`}
                  disabled={i === 0}
                  onClick={() => move(i, -1)}
                >
                  <ArrowUp className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  className="rounded p-1.5 text-slate-400 hover:bg-slate-100 disabled:opacity-30"
                  aria-label={`그룹 칸 ${i + 1} 아래로`}
                  disabled={i === subs.length - 1}
                  onClick={() => move(i, 1)}
                >
                  <ArrowDown className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  className="rounded p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                  aria-label={`그룹 칸 ${i + 1} 빼기`}
                  onClick={() => onChange(subs.filter((s) => s.uid !== sub.uid))}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>
          {sub.saved && (
            <p className="text-xs text-slate-400">
              키 <code>{sub.key}</code>
            </p>
          )}
          {sub.field_type === 'SELECT' && (
            <ChoiceEditor
              options={sub.options}
              editable={editable}
              onChange={(options) => change(sub.uid, { options })}
            />
          )}
        </div>
      ))}
      {editable && (
        <Button
          type="button"
          size="sm"
          variant="secondary"
          disabled={subs.length >= MAX_GROUP_SUB_FIELDS}
          onClick={() =>
            onChange([
              ...subs,
              {
                uid: nextUid(),
                key: nextSubKey(subs),
                label: '',
                field_type: 'TEXT',
                is_required: false,
                options: [],
                saved: false,
              },
            ])
          }
        >
          그룹 칸 추가
        </Button>
      )}
    </fieldset>
  )
}
