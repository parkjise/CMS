import { useEffect, useRef, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ArrowUp, Sparkles } from 'lucide-react'
import { toast } from '@cms/ui'
import { useAiUsage } from '@/hooks/useAiUsage'
import { useCanEdit } from '@/hooks/useCanEdit'
import { fieldsOp } from '@/hooks/useDesignEdit'
import { useDesignSession } from '@/hooks/useDesignSession'
import type { DraftSection } from '@/hooks/usePageDraft'
import { INSTRUCTION_MAX, TONES, copyFields } from '@/lib/aiCopy'
import { api } from '@/lib/api'
import { pickErrorMessage } from '@/lib/errorMessages'
import { fieldLabel } from '@/lib/fieldLabels'
import { useDesignStore } from '@/stores/designStore'
import { useFeatureStore } from '@/stores/featureStore'

interface AiPanelProps {
  pageId: string
  pageTitle: string
  sections: DraftSection[]
}

interface Turn {
  id: number
  sectionId: string
  field: string
  ask: string
  suggestions: string[] | null
  failed?: boolean
}

let turnId = 0

/**
 * 스튜디오 왼쪽 [AI] 패널 (T-377, 목업 AI 편집 · 기획 3장) — 위에 대화가 쌓이고 아래 입력칸이 붙어 있다.
 * 캔버스에서 블록 · 글을 고르고 빠른 요청(말투)을 누르거나 아래 칸에 요청을 써서 Enter 로 보내면
 * 문구 3개를 받는다 (직접 쓴 요청 T-385 — 500자, 문구 추천과 같은 월 횟수). [적용]은 초안에 넣고
 * ⌘Z 로 되돌린다 — 발행해야 홈페이지에 보인다.
 */
export function AiPanel({ pageId, pageTitle, sections }: AiPanelProps) {
  const queryClient = useQueryClient()
  const enabled = useFeatureStore((s) => s.isEnabled('AI_COPY_SUGGEST'))
  const canEdit = useCanEdit()
  const usage = useAiUsage()
  const selection = useDesignStore((s) => s.selection)
  const section = sections.find((s) => s.id === selection.sectionId)
  const fields = section ? copyFields(section.settings) : []
  const [field, setField] = useState('')
  const [turns, setTurns] = useState<Turn[]>([])
  const [draft, setDraft] = useState('')
  const { apply } = useDesignSession(pageId)
  const endRef = useRef<HTMLDivElement>(null)

  // 고른 칸이 문구 칸이면 그 칸, 아니면 첫 문구 칸
  const fieldKeys = fields.map((f) => f.field_key).join(',')
  useEffect(() => {
    const keys = fieldKeys ? fieldKeys.split(',') : []
    setField(keys.includes(selection.field ?? '') ? (selection.field as string) : (keys[0] ?? ''))
  }, [fieldKeys, selection.field])

  useEffect(() => {
    endRef.current?.scrollIntoView?.({ block: 'end' })
  }, [turns])

  const suggest = useMutation({
    mutationFn: async ({
      target,
      tone,
      key,
      instruction,
    }: {
      target: DraftSection
      tone: string
      key: string
      instruction?: string
      id: number
    }) => {
      const { data } = await api.post('/v1/ai/suggest-copy', {
        section_type: target.section_type,
        field: key,
        current_value: target.settings.find((s) => s.field_key === key)?.field_value ?? '',
        tone,
        count: 3,
        ...(instruction ? { instruction } : {}),
      })
      return data.data.suggestions as string[]
    },
    onSuccess: (suggestions, { id }) =>
      setTurns((list) => list.map((t) => (t.id === id ? { ...t, suggestions } : t))),
    onError: (err, { id }) => {
      setTurns((list) => list.map((t) => (t.id === id ? { ...t, failed: true } : t)))
      toast.error(pickErrorMessage(err, 'AI 문구를 받지 못했어요. 직접 써 주세요.'))
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['ai-usage'] }),
  })

  const ask = (tone: (typeof TONES)[number]) => {
    if (!section || !field || suggest.isPending) return
    const id = ++turnId
    setTurns((list) => [
      ...list,
      { id, sectionId: section.id, field, ask: `${fieldLabel(field)} 문구를 ${tone.label}`, suggestions: null },
    ])
    suggest.mutate({ target: section, tone: tone.key, key: field, id })
  }

  /** 직접 쓴 요청 (T-385) — 말투는 기본(전문적인), 요청 문장이 방향을 정한다 */
  const send = () => {
    const text = draft.trim()
    if (!section || !field || !text || suggest.isPending) return
    const id = ++turnId
    setTurns((list) => [...list, { id, sectionId: section.id, field, ask: text, suggestions: null }])
    suggest.mutate({ target: section, tone: 'professional', key: field, instruction: text, id })
    setDraft('')
  }

  const applyText = (turn: Turn, text: string) => {
    const target = sections.find((s) => s.id === turn.sectionId)
    const op = target && fieldsOp(target, [{ field: turn.field, value: text }], `AI 문구 — ${fieldLabel(turn.field)}`)
    if (!op) {
      toast.error('그 블록이 없어져 넣을 수 없어요.')
      return
    }
    apply(op)
    toast.success('적용했어요 · ⌘Z 로 되돌릴 수 있어요')
  }

  const remaining = usage.data?.copy_suggest.remaining
  const target = section ? `${section.label}${field ? ` › ${fieldLabel(field)}` : ''}` : `페이지 · ${pageTitle}`
  const ready = enabled && canEdit && Boolean(section) && Boolean(field)

  return (
    <div className="flex min-h-full flex-col">
      <div className="flex-1 space-y-3 px-3 pb-3">
        {turns.length === 0 ? (
          <div className="grid justify-items-center gap-1.5 px-4 pb-4 pt-8 text-center text-xs text-slate-500">
            <span className="grid h-9 w-9 place-items-center rounded-full bg-[#f1edff] text-[#7b61ff]">
              <Sparkles className="h-5 w-5" aria-hidden />
            </span>
            <b className="text-[13px] text-slate-900">무엇을 바꿀까요?</b>
            <p className="leading-[18px]">
              캔버스에서 블록이나 글을 고른 뒤 아래 칸에 원하는 것을 쓰거나 빠른 요청을 눌러 주세요. 바꿀 문구 3개를 제안해 드려요.
            </p>
          </div>
        ) : (
          <ol aria-label="AI 대화" className="space-y-3">
            {turns.map((turn) => (
              <li key={turn.id} className="space-y-2">
                <p className="ml-auto w-fit max-w-[85%] whitespace-pre-wrap break-words rounded-xl rounded-br-sm bg-[#f1f2f5] px-3 py-2 text-[13px] text-slate-800">
                  {turn.ask}
                </p>
                <div className="rounded-xl border border-[#ece8ff] bg-white p-2.5 text-[13px]">
                  <p className="mb-1.5 flex items-center gap-1 text-xs font-semibold text-[#5b45d6]">
                    <Sparkles className="h-3.5 w-3.5" aria-hidden />
                    AI · 제안 {turn.suggestions?.length ?? 3}개
                  </p>
                  {turn.failed ? (
                    <p className="text-xs text-rose-600">제안을 받지 못했어요. 잠시 뒤 다시 눌러 주세요.</p>
                  ) : !turn.suggestions ? (
                    <p className="text-xs text-slate-500" role="status">
                      문구를 만들고 있어요…
                    </p>
                  ) : (
                    <ul aria-label="제안 문구" className="space-y-1.5">
                      {turn.suggestions.map((text) => (
                        <li key={text} className="flex items-start gap-2 rounded-lg bg-[#f8f8fb] p-2">
                          <span className="flex-1">{text}</span>
                          <button
                            type="button"
                            onClick={() => applyText(turn, text)}
                            className="shrink-0 rounded-md border border-[#e6e6e6] bg-white px-2 py-0.5 text-xs font-medium text-slate-800 hover:bg-slate-50"
                          >
                            적용
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                  {turn.suggestions && (
                    <p className="mt-1.5 text-[11px] text-slate-500">적용해도 ⌘Z 로 한 번에 되돌릴 수 있어요.</p>
                  )}
                </div>
              </li>
            ))}
          </ol>
        )}
        <p className="rounded-lg bg-[#f5f6f8] p-2.5 text-xs leading-relaxed text-slate-600">
          AI 는 선택한 칸만 바꿔요. 넣은 문구는 초안이라 발행해야 홈페이지에 보여요.
        </p>
        <div ref={endRef} />
      </div>
      <div className="sticky bottom-0 border-t border-[#e6e6e6] bg-white pb-3 pt-2">
        {!enabled ? (
          <p className="px-3 text-xs text-slate-500">지금 요금제에서는 AI 문구 추천을 쓸 수 없어요.</p>
        ) : !canEdit ? (
          <p className="px-3 text-xs text-slate-500">보기 전용 계정은 AI 로 문구를 바꿀 수 없어요.</p>
        ) : (
          <>
            <div role="group" aria-label="빠른 요청" className="flex flex-wrap gap-1.5 px-3 pb-2">
              {TONES.map((tone) => (
                <button
                  key={tone.key}
                  type="button"
                  disabled={!ready || suggest.isPending}
                  onClick={() => ask(tone)}
                  className="h-7 whitespace-nowrap rounded-full border border-[#e6e6e6] bg-white px-2.5 text-xs text-slate-700 hover:border-[#7b61ff] hover:text-[#5b45d6] disabled:opacity-40"
                >
                  {tone.label}
                </button>
              ))}
            </div>
            <div className="mx-3 rounded-xl border border-[#dcdde3] bg-white p-2 shadow-[0_1px_3px_#0000000f]">
              <p className="flex h-[22px] max-w-full items-center truncate rounded-md bg-[#f3f4f7] px-2 text-xs text-slate-600">
                ◎ {target}
              </p>
              {fields.length > 1 && (
                <select
                  aria-label="바꿀 칸"
                  value={field}
                  onChange={(e) => setField(e.target.value)}
                  className="mt-1.5 h-8 w-full rounded-md border border-[#e6e6e6] bg-white px-2 text-xs"
                >
                  {fields.map((f) => (
                    <option key={f.field_key} value={f.field_key}>
                      {fieldLabel(f.field_key)}
                    </option>
                  ))}
                </select>
              )}
              <div className="mt-1.5 flex items-end gap-1.5">
                <textarea
                  aria-label="AI 에게 요청"
                  value={draft}
                  maxLength={INSTRUCTION_MAX}
                  rows={2}
                  disabled={!ready}
                  placeholder={ready ? '예) 주말 브런치를 강조해서 짧게' : ''}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => {
                    // Enter 로 보내기 · Shift+Enter 는 줄 바꿈 · 한글 조합 중 Enter 는 글자 확정만
                    if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing) return
                    e.preventDefault()
                    send()
                  }}
                  className="min-h-[40px] flex-1 resize-none rounded-md border-0 px-1 py-1 text-[13px] leading-[18px] outline-none placeholder:text-slate-400 disabled:bg-transparent"
                />
                <button
                  type="button"
                  aria-label="보내기"
                  disabled={!ready || !draft.trim() || suggest.isPending}
                  onClick={send}
                  className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[#7b61ff] text-white hover:bg-[#6a50f0] disabled:opacity-40"
                >
                  <ArrowUp className="h-4 w-4" aria-hidden />
                </button>
              </div>
              <p className="mt-1.5 flex justify-between gap-2 text-[11px] text-slate-400">
                <span>
                {!section
                  ? '캔버스나 레이어에서 블록을 먼저 골라 주세요.'
                  : !field
                    ? '이 블록에는 AI 로 바꿀 문구 칸이 없어요.'
                    : remaining === null
                      ? '이번 달 남은 횟수 · 무제한'
                      : remaining !== undefined
                        ? `이번 달 남은 횟수 ${remaining}`
                        : '요청을 쓰고 Enter 로 보내 주세요'}
                </span>
                {draft && (
                  <span aria-label="글자 수" className="shrink-0 tabular-nums">
                    {draft.length}/{INSTRUCTION_MAX}
                  </span>
                )}
              </p>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
