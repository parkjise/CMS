import { useState } from 'react'
import { Sparkles } from 'lucide-react'
import type { BodyNode } from '@cms/types'
import { Button, toast } from '@cms/ui'
import { AiDrawer } from '@/components/ai/AiDrawer'
import { useAiAssist, useAiAssistEnabled } from '@/hooks/useAiAssist'
import { useApplyCategorySuggestions } from '@/hooks/useContentItems'
import { AI_SITE_ASSIST, CLASSIFY_ITEMS_MAX, type SuggestedCategory } from '@/lib/aiAssist'
import { pickErrorMessage } from '@/lib/errorMessages'
import { bodyToText } from '@/lib/richBody'

const TRIGGER =
  'inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium text-violet-700 hover:bg-violet-50 disabled:cursor-not-allowed disabled:text-slate-400 disabled:hover:bg-transparent'

const AiError = ({ error }: { error: unknown }) => (
  <p className="text-sm text-rose-600" role="alert">
    {pickErrorMessage(error, 'AI 가 알맞은 답을 주지 못했어요. 잠시 뒤 다시 시도해 주세요.')}
  </p>
)

const Kind = ({ category }: { category: SuggestedCategory }) =>
  category.current ? (
    <span className="rounded bg-slate-100 px-1.5 py-0.5 text-xs text-slate-500">지금 카테고리</span>
  ) : category.existing ? (
    <span className="text-xs text-slate-400">있는 카테고리</span>
  ) : (
    <span className="rounded bg-violet-50 px-1.5 py-0.5 text-xs text-violet-700">새 카테고리</span>
  )

interface ContentCategoryAssistProps {
  typeId: string
  title: string
  summary: string
  body: BodyNode[]
  categoryId: string
  /** 새 카테고리면 그 화면이 만든 뒤 고른다 — 콘텐츠 저장은 그 화면의 버튼으로 */
  onApply: (choice: SuggestedCategory) => Promise<void> | void
}

/** 카테고리 옆 [✨ 카테고리 추천] (T-281, CM-05 AI 분류 제안) — 그 유형 카테고리에서 먼저 고른다 */
export function ContentCategoryAssist({
  typeId,
  title,
  summary,
  body,
  categoryId,
  onApply,
}: ContentCategoryAssistProps) {
  const enabled = useAiAssistEnabled(AI_SITE_ASSIST)
  const assist = useAiAssist('content_category')
  const [open, setOpen] = useState(false)
  const [picked, setPicked] = useState(0)
  const [applying, setApplying] = useState(false)
  if (!enabled) return null

  const result = assist.data?.result
  const choice = result?.choices[picked]
  const generate = () =>
    assist.mutate(
      {
        content_type_id: typeId,
        title,
        summary,
        text: bodyToText(body),
        category_id: categoryId || null,
      },
      {
        onSuccess: ({ result: r }) =>
          setPicked(
            Math.max(
              r.choices.findIndex((c) => !c.current),
              0
            )
          ),
      }
    )
  const apply = async () => {
    if (!choice) return
    setApplying(true)
    try {
      await onApply(choice)
      setOpen(false)
    } catch (err) {
      toast.error(pickErrorMessage(err, '카테고리를 만들지 못했어요.'))
    } finally {
      setApplying(false)
    }
  }

  return (
    <>
      <button
        type="button"
        className={TRIGGER}
        disabled={!title.trim()}
        title={!title.trim() ? '제목을 먼저 써 주세요.' : undefined}
        onClick={() => {
          assist.reset()
          setOpen(true)
        }}
      >
        <Sparkles className="h-3.5 w-3.5" aria-hidden />
        카테고리 추천
      </button>
      <AiDrawer
        open={open}
        onClose={() => setOpen(false)}
        title="AI 로 카테고리 추천"
        usage={assist.data?.usage}
        footer={
          <>
            <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
              닫기
            </Button>
            {result ? (
              <Button
                type="button"
                loading={applying}
                disabled={!choice || choice.current}
                onClick={apply}
              >
                {choice && !choice.existing ? '만들고 고르기' : '이 카테고리로'}
              </Button>
            ) : (
              <Button type="button" loading={assist.isPending} onClick={generate}>
                추천받기
              </Button>
            )}
          </>
        }
      >
        <p className="text-xs text-slate-500">
          이 유형의 카테고리에서 먼저 골라요. 맞는 것이 없으면 새 카테고리를 제안하고, 고르면 바로
          만들어요.
        </p>
        {assist.isPending && <div className="h-16 animate-pulse rounded-lg bg-slate-100" />}
        {assist.isError && <AiError error={assist.error} />}
        {result && !assist.isPending && (
          <ul className="space-y-2" aria-label="추천 카테고리">
            {result.choices.map((c, index) => (
              <li key={c.category_id ?? c.path}>
                <label className="flex items-start gap-2 rounded-md border border-slate-200 p-3 text-sm">
                  <input
                    type="radio"
                    name="ai-category"
                    className="mt-1"
                    checked={picked === index}
                    onChange={() => setPicked(index)}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="font-medium text-slate-800">{c.path}</span>
                      <Kind category={c} />
                    </span>
                    {c.reason && (
                      <span className="mt-1 block text-xs text-slate-500">{c.reason}</span>
                    )}
                  </span>
                </label>
              </li>
            ))}
          </ul>
        )}
      </AiDrawer>
    </>
  )
}

interface ContentClassifyAssistProps {
  typeId: string
  typeName: string
  /** 비우면 카테고리 없는 콘텐츠 최근 30개 */
  itemIds?: string[]
  onClose: () => void
  onDone?: () => void
}

/**
 * AI 분류 제안 (T-281, CM-05) — 저장된 콘텐츠 여러 개에 카테고리를 제안,
 * 고른 줄만 한 번에 적용(새 카테고리도 그때 만든다).
 */
export function ContentClassifyAssist({
  typeId,
  typeName,
  itemIds = [],
  onClose,
  onDone,
}: ContentClassifyAssistProps) {
  const assist = useAiAssist('content_classify')
  const apply = useApplyCategorySuggestions(typeId)
  const [picked, setPicked] = useState<string[]>([])
  const result = assist.data?.result
  const chosen = itemIds.length > 0
  const tooMany = itemIds.length > CLASSIFY_ITEMS_MAX

  const generate = () =>
    assist.mutate(
      { content_type_id: typeId, item_ids: itemIds },
      { onSuccess: ({ result: r }) => setPicked(r.assignments.map((a) => a.item_id)) }
    )

  const save = () => {
    const lines = (result?.assignments ?? [])
      .filter((a) => picked.includes(a.item_id))
      .map(({ item_id, suggestion: s }) =>
        s.category_id
          ? { item_id, category_id: s.category_id }
          : { item_id, new_name: s.name, parent_id: s.parent_id }
      )
    apply.mutate(lines, {
      onSuccess: ({ changed, created }) => {
        toast.success(
          created.length > 0
            ? `${changed}개 콘텐츠를 분류하고 새 카테고리 ${created.map((n) => `'${n}'`).join(', ')}를 만들었어요.`
            : `${changed}개 콘텐츠를 분류했어요.`
        )
        onDone?.()
        onClose()
      },
      onError: (err) => toast.error(pickErrorMessage(err, '분류하지 못했어요.')),
    })
  }

  const toggle = (id: string) =>
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]))
  const newNames = [
    ...new Set(
      (result?.assignments ?? [])
        .filter((a) => picked.includes(a.item_id) && !a.suggestion.existing)
        .map((a) => a.suggestion.path)
    ),
  ]

  return (
    <AiDrawer
      open
      onClose={onClose}
      title={`AI 분류 제안 — ${typeName}`}
      usage={assist.data?.usage}
      footer={
        <>
          <Button type="button" variant="secondary" onClick={onClose}>
            닫기
          </Button>
          {result && result.assignments.length > 0 ? (
            <Button
              type="button"
              loading={apply.isPending}
              disabled={picked.length === 0}
              onClick={save}
            >
              고른 {picked.length}개 적용
            </Button>
          ) : (
            <Button type="button" loading={assist.isPending} disabled={tooMany} onClick={generate}>
              {result ? '다시 제안받기' : '제안받기'}
            </Button>
          )}
        </>
      }
    >
      <p className="text-xs text-slate-500">
        {chosen
          ? `고른 콘텐츠 ${itemIds.length}개의 카테고리를 제안해요.`
          : `카테고리가 없는 콘텐츠(최근 ${CLASSIFY_ITEMS_MAX}개까지)의 카테고리를 제안해요.`}{' '}
        저장된 내용으로 판단하고, 적용하기 전에는 아무것도 바뀌지 않아요.
      </p>
      {tooMany && (
        <p className="text-sm text-rose-600" role="alert">
          한 번에 {CLASSIFY_ITEMS_MAX}개까지 제안받을 수 있어요.
        </p>
      )}
      {assist.isPending && <div className="h-24 animate-pulse rounded-lg bg-slate-100" />}
      {assist.isError && <AiError error={assist.error} />}
      {result && !assist.isPending && (
        <>
          <p className="text-sm text-slate-700" role="status">
            {result.asked}개 중 {result.assignments.length}개를 바꾸자고 제안했어요.
            {result.unchanged > 0 &&
              ` ${result.unchanged}개는 지금 그대로 두거나 맞는 곳을 찾지 못했어요.`}
          </p>
          {result.assignments.length > 0 && (
            <ul className="space-y-2" aria-label="분류 제안">
              {result.assignments.map((a) => (
                <li key={a.item_id}>
                  <label className="flex items-start gap-2 rounded-md border border-slate-200 p-3 text-sm">
                    <input
                      type="checkbox"
                      className="mt-1"
                      aria-label={`${a.title} 적용`}
                      checked={picked.includes(a.item_id)}
                      onChange={() => toggle(a.item_id)}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium text-slate-800">{a.title}</span>
                      <span className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-600">
                        <span className="text-slate-400">{a.current_path ?? '카테고리 없음'}</span>
                        <span aria-hidden>→</span>
                        <span className="font-medium">{a.suggestion.path}</span>
                        <Kind category={a.suggestion} />
                      </span>
                      {a.suggestion.reason && (
                        <span className="mt-1 block text-xs text-slate-500">
                          {a.suggestion.reason}
                        </span>
                      )}
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          )}
          {newNames.length > 0 && (
            <p className="rounded-md bg-violet-50 p-3 text-xs text-violet-800" role="note">
              적용하면 새 카테고리 {newNames.map((n) => `'${n}'`).join(', ')}를 만들어요.
            </p>
          )}
        </>
      )}
    </AiDrawer>
  )
}
