import { useEffect, useState } from 'react'
import { usePermissions } from '@/hooks/usePermissions'
import { Link, useParams } from 'react-router'
import { ArrowLeft, Sparkles } from 'lucide-react'
import type { BodyNode } from '@cms/types'
import { Button, Input, Textarea, toast } from '@cms/ui'
import { RichTextEditor } from '@/components/boards/RichTextEditor'
import { useAiAssist, useAiAssistEnabled } from '@/hooks/useAiAssist'
import { useCanEdit } from '@/hooks/useCanEdit'
import {
  type TranslationDetail,
  useDeleteTranslation,
  useSaveTranslation,
  useTranslation,
} from '@/hooks/useContentTranslations'
import { AI_SITE_ASSIST } from '@/lib/aiAssist'
import { draftToNodes } from '@/lib/aiPostDraft'
import { pickErrorMessage } from '@/lib/errorMessages'
import { bodyToText } from '@/lib/richBody'

const TITLE_MAX = 100
const SUMMARY_MAX = 300

interface FormState {
  title: string
  summary: string
  body: BodyNode[]
  data: Record<string, unknown>
  status: 'DRAFT' | 'PUBLISHED'
}

const formOf = (detail: TranslationDetail): FormState => {
  const t = detail.translation
  return {
    title: t?.title ?? '',
    summary: t?.summary ?? '',
    body: (t?.body ?? []) as BodyNode[],
    data: Object.fromEntries(detail.fields.map((f) => [f.field_key, t?.data[f.field_key] ?? ''])),
    status: t?.status ?? 'DRAFT',
  }
}

const plain = (value: unknown): string =>
  Array.isArray(value) ? bodyToText(value as BodyNode[]) : String(value ?? '')

/**
 * 번역 좌우 비교 (T-285, 원본 CM-08 ②) — 왼쪽 원문(읽기만), 오른쪽 번역.
 * 원문이 번역 뒤 바뀌었으면 '번역 갱신 필요'와 바뀐 칸 전/후(변경 비교). [AI 번역]은 초안을 채우기만.
 */
export function ContentTranslationEditPage() {
  const { itemId = '', locale = '' } = useParams()
  const { data, isLoading, isError } = useTranslation(itemId, locale)

  if (isLoading) return <div className="m-8 h-64 animate-pulse rounded-lg bg-slate-100" />
  if (isError || !data) {
    return (
      <div className="space-y-4 p-6 md:p-8">
        <BackLink />
        <p className="rounded-md border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          번역할 콘텐츠를 찾을 수 없어요. 언어를 켰는지 · 원문 콘텐츠인지 확인해 주세요.
        </p>
      </div>
    )
  }
  return (
    <Editor
      key={`${data.translation?.id ?? 'new'}:${data.translation?.updated_at ?? ''}`}
      detail={data}
    />
  )
}

function BackLink() {
  return (
    <Link
      to="/admin/contents/translations"
      className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-700"
    >
      <ArrowLeft className="h-4 w-4" aria-hidden />
      다국어 콘텐츠
    </Link>
  )
}

function Editor({ detail }: { detail: TranslationDetail }) {
  const canEdit = useCanEdit()
  const itemId = detail.original.id
  const save = useSaveTranslation(itemId, detail.locale)
  const remove = useDeleteTranslation(itemId, detail.locale)
  const aiEnabled = useAiAssistEnabled(AI_SITE_ASSIST)
  const ai = useAiAssist('content_translate')
  const [form, setForm] = useState<FormState>(() => formOf(detail))
  // 승인 흐름(T-286)이면 번역 공개 · 공개 중 번역 고치기는 발행자 · 관리자만
  const { canPublish } = usePermissions()
  const lockedPublished = !canPublish && detail.translation?.status === 'PUBLISHED'
  const [editorKey, setEditorKey] = useState(0)
  const [showChanges, setShowChanges] = useState(detail.needs_update)
  useEffect(() => setShowChanges(detail.needs_update), [detail.needs_update])

  const set = (patch: Partial<FormState>) => setForm((f) => ({ ...f, ...patch }))
  const original = detail.original

  const runAi = () =>
    ai.mutate(
      { item_id: itemId, locale: detail.locale },
      {
        onSuccess: ({ result }) => {
          set({
            title: result.title.slice(0, TITLE_MAX),
            summary: result.summary.slice(0, SUMMARY_MAX),
            body: result.body.length > 0 ? (draftToNodes(result.body) as BodyNode[]) : form.body,
            data: {
              ...form.data,
              ...Object.fromEntries(
                detail.fields
                  .filter((f) => result.fields[f.field_key])
                  .map((f) => [
                    f.field_key,
                    f.field_type === 'RICH_TEXT'
                      ? draftToNodes([{ type: 'p', text: result.fields[f.field_key] }])
                      : result.fields[f.field_key],
                  ])
              ),
            },
          })
          setEditorKey((k) => k + 1)
          toast.success('AI 번역 초안을 채웠어요. 확인하고 고친 뒤 저장해 주세요.')
        },
        onError: (err) => toast.error(pickErrorMessage(err, 'AI 번역을 받지 못했어요.')),
      }
    )

  const submit = (status: FormState['status']) =>
    save.mutate(
      { ...form, status },
      {
        onSuccess: () =>
          toast.success(
            status === 'PUBLISHED' ? '번역을 공개했어요.' : '번역을 초안으로 저장했어요.'
          ),
        onError: (err) => toast.error(pickErrorMessage(err, '번역을 저장하지 못했어요.')),
      }
    )

  return (
    <div className="space-y-6 p-6 md:p-8">
      <BackLink />
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{original.title}</h1>
          <p className="mt-1 text-sm text-slate-500">
            한국어 → {detail.label} ·{' '}
            {detail.translation
              ? detail.translation.status === 'PUBLISHED'
                ? '공개 중'
                : '초안'
              : '새 번역'}
          </p>
        </div>
        {canEdit && aiEnabled && (
          <Button type="button" variant="secondary" loading={ai.isPending} onClick={runAi}>
            <Sparkles className="mr-1 h-4 w-4" aria-hidden />
            AI 번역
          </Button>
        )}
      </div>

      {detail.needs_update && (
        <div
          className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800"
          role="alert"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p>
              번역한 뒤 원문이 바뀌었어요 — {detail.changes.map((c) => c.label).join(', ')}. 번역도
              고쳐 주세요.
            </p>
            <button
              type="button"
              className="text-xs underline"
              onClick={() => setShowChanges((v) => !v)}
            >
              {showChanges ? '변경 비교 닫기' : '변경 비교'}
            </button>
          </div>
          {showChanges && (
            <dl className="mt-3 space-y-2" aria-label="원문 변경 비교">
              {detail.changes.map((c) => (
                <div key={c.key} className="rounded-md bg-white p-2 text-xs text-slate-700">
                  <dt className="font-medium">{c.label}</dt>
                  <dd className="mt-1 grid gap-2 sm:grid-cols-2">
                    <span className="whitespace-pre-line rounded bg-rose-50 p-1.5 line-through decoration-rose-300">
                      {c.before || '(비어 있음)'}
                    </span>
                    <span className="whitespace-pre-line rounded bg-emerald-50 p-1.5">
                      {c.after || '(비어 있음)'}
                    </span>
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </div>
      )}

      <fieldset
        disabled={!canEdit}
        className="space-y-5 rounded-lg border border-slate-200 bg-white p-5"
      >
        <Pair label="제목" original={original.title}>
          <Input
            label={`제목 (${detail.label})`}
            value={form.title}
            maxLength={TITLE_MAX}
            onChange={(e) => set({ title: e.target.value })}
          />
        </Pair>
        <Pair label="요약" original={original.summary}>
          <Textarea
            label={`요약 (${detail.label})`}
            value={form.summary}
            maxLength={SUMMARY_MAX}
            rows={3}
            onChange={(e) => set({ summary: e.target.value })}
          />
        </Pair>
        <Pair label="본문" original={bodyToText(original.body)}>
          <p className="mb-1 text-sm font-medium text-slate-700">본문 ({detail.label})</p>
          <RichTextEditor
            key={`body-${editorKey}`}
            initial={form.body}
            editable={canEdit}
            onChange={(next) => set({ body: next })}
          />
        </Pair>
        {detail.fields.map((f) => (
          <Pair key={f.field_key} label={f.label} original={plain(original.data[f.field_key])}>
            {f.field_type === 'RICH_TEXT' ? (
              <>
                <p className="mb-1 text-sm font-medium text-slate-700">
                  {f.label} ({detail.label})
                </p>
                <RichTextEditor
                  key={`${f.field_key}-${editorKey}`}
                  initial={
                    (Array.isArray(form.data[f.field_key])
                      ? form.data[f.field_key]
                      : []) as BodyNode[]
                  }
                  editable={canEdit}
                  onChange={(next) => set({ data: { ...form.data, [f.field_key]: next } })}
                />
              </>
            ) : f.field_type === 'TEXTAREA' ? (
              <Textarea
                label={`${f.label} (${detail.label})`}
                rows={3}
                value={String(form.data[f.field_key] ?? '')}
                onChange={(e) => set({ data: { ...form.data, [f.field_key]: e.target.value } })}
              />
            ) : (
              <Input
                label={`${f.label} (${detail.label})`}
                value={String(form.data[f.field_key] ?? '')}
                onChange={(e) => set({ data: { ...form.data, [f.field_key]: e.target.value } })}
              />
            )}
          </Pair>
        ))}
        <p className="text-xs text-slate-500">
          사진 · 선택 · 숫자 칸과 카테고리 · 태그 · 대표 사진은 원문 값을 그대로 써요.
        </p>
      </fieldset>

      {canEdit && lockedPublished && (
        <p className="text-right text-xs text-slate-500" role="note">
          공개 중인 번역은 발행자 · 관리자만 고칠 수 있어요.
        </p>
      )}
      {canEdit && !lockedPublished && (
        <div className="flex flex-wrap justify-end gap-2">
          {detail.translation && (
            <Button
              type="button"
              variant="ghost"
              loading={remove.isPending}
              onClick={() =>
                remove.mutate(undefined, {
                  onSuccess: () => toast.success('번역을 지웠어요. 홈페이지는 원문을 보여 줘요.'),
                  onError: (err) => toast.error(pickErrorMessage(err, '번역을 지우지 못했어요.')),
                })
              }
            >
              번역 지우기
            </Button>
          )}
          <Button
            type="button"
            variant="secondary"
            loading={save.isPending}
            disabled={!form.title.trim()}
            onClick={() => submit('DRAFT')}
          >
            초안 저장
          </Button>
          {canPublish && (
            <Button
              type="button"
              loading={save.isPending}
              disabled={!form.title.trim()}
              onClick={() => submit('PUBLISHED')}
            >
              공개
            </Button>
          )}
        </div>
      )}
    </div>
  )
}

/** 원문(왼쪽) · 번역(오른쪽) 한 줄 */
function Pair({
  label,
  original,
  children,
}: {
  label: string
  original: string
  children: React.ReactNode
}) {
  return (
    <div className="grid gap-3 md:grid-cols-2">
      <div className="rounded-md bg-slate-50 p-3">
        <p className="text-xs font-medium text-slate-500">원문 · {label}</p>
        <p className="mt-1 whitespace-pre-line text-sm text-slate-800">{original || '—'}</p>
      </div>
      <div>{children}</div>
    </div>
  )
}
