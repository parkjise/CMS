import { useCallback, useEffect, useRef, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ArrowUp, Sparkles } from 'lucide-react'
import { toast } from '@cms/ui'
import { BlockEditTurn } from '@/components/design/BlockEditTurn'
import { useAiUsage } from '@/hooks/useAiUsage'
import { useCanEdit } from '@/hooks/useCanEdit'
import { fieldsOp } from '@/hooks/useDesignEdit'
import { useDesignSession } from '@/hooks/useDesignSession'
import { type DraftSection, type PageDraft, pageDraftKey } from '@/hooks/usePageDraft'
import { useTemplateLooks } from '@/hooks/useTemplateLooks'
import { INSTRUCTION_MAX, TONES, copyFields } from '@/lib/aiCopy'
import { api } from '@/lib/api'
import type { DesignOp } from '@/lib/designOps'
import { pickErrorMessage } from '@/lib/errorMessages'
import { fieldLabel } from '@/lib/fieldLabels'
import { type LookGroup, lookKindOf } from '@/lib/looks'
import type { CommandResult } from '@/lib/studioCommands'
import { type ChangeRow, type StudioEditResponse, buildEditOp, changeRows } from '@/lib/studioEdit'
import { useDesignStore } from '@/stores/designStore'
import { useFeatureStore } from '@/stores/featureStore'

interface AiPanelProps {
  pageId: string
  pageTitle: string
  sections: DraftSection[]
}

interface CopyTurn {
  kind: 'copy'
  id: number
  sectionId: string
  field: string
  ask: string
  suggestions: string[] | null
  failed?: boolean
}

/** 말로 꾸미기 (T-392) — 고른 블록 하나의 변경 목록 */
export interface BlockTurn {
  kind: 'block'
  id: number
  sectionId: string
  ask: string
  status: 'pending' | 'ready' | 'failed' | 'applied' | 'cancelled'
  /** 요청을 보낼 때의 블록 — 미리 보기 · 적용은 이 값을 기준으로 */
  base?: DraftSection
  looks?: LookGroup
  summary?: string
  rows?: ChangeRow[]
  rejected?: CommandResult[]
  checked?: string[]
  error?: string
}

type Turn = CopyTurn | BlockTurn

let turnId = 0

const MSG_EDIT_FAILED = 'AI 가 답을 만들지 못했어요. 다시 요청해 주세요.'
const MSG_SAVE_FIRST = '저장하지 못한 변경이 있어 보내지 않았어요. 저장한 뒤 다시 요청해 주세요.'

class SaveFirstError extends Error {}

const editLabel = (section: DraftSection) => `AI 말로 꾸미기 — ${section.label}`

/**
 * 스튜디오 왼쪽 [AI] 패널 (T-377, 목업 AI 편집 · 기획 3장 · 14장) — 위에 대화가 쌓이고 아래 입력칸이 붙어 있다.
 * - 글 칸을 고르고 요청하면 문구 3개 (T-385 — 500자, 문구 추천과 같은 월 횟수)
 * - 블록을 고르고 요청하면 그 블록의 글 · 디자인 · 모양 변경 목록 (T-392). 받자마자 캔버스에 미리 보이고
 *   (저장하지 않는다) 줄마다 체크를 뺄 수 있다. [적용]은 묶음 하나로 넣어 ⌘Z 한 번에 되돌린다
 * 빠른 요청(말투)은 고른 글 칸 · 없으면 첫 문구 칸의 문구 3개. 발행해야 홈페이지에 보인다.
 */
export function AiPanel({ pageId, pageTitle, sections }: AiPanelProps) {
  const queryClient = useQueryClient()
  const enabled = useFeatureStore((s) => s.isEnabled('AI_COPY_SUGGEST'))
  const canEdit = useCanEdit()
  const usage = useAiUsage()
  const looks = useTemplateLooks()
  const selection = useDesignStore((s) => s.selection)
  const setAiPreview = useDesignStore((s) => s.setAiPreview)
  const setLookPreview = useDesignStore((s) => s.setLookPreview)
  const section = sections.find((s) => s.id === selection.sectionId)
  const fields = section ? copyFields(section.settings) : []
  const [field, setField] = useState('')
  const [turns, setTurns] = useState<Turn[]>([])
  const [draft, setDraft] = useState('')
  const { apply, preview, flush } = useDesignSession(pageId)
  const endRef = useRef<HTMLDivElement>(null)
  const boxRef = useRef<HTMLTextAreaElement>(null)
  /** 지금 캔버스에 미리 보이는 변경 — 되돌릴 때 반대로 */
  const shown = useRef<DesignOp | null>(null)

  // 글 칸을 골랐으면 문구 3개, 블록만 골랐으면 말로 꾸미기
  const mode: 'copy' | 'block' =
    section && selection.field && fields.some((f) => f.field_key === selection.field) ? 'copy' : 'block'

  // 고른 칸이 문구 칸이면 그 칸, 아니면 첫 문구 칸
  const fieldKeys = fields.map((f) => f.field_key).join(',')
  useEffect(() => {
    const keys = fieldKeys ? fieldKeys.split(',') : []
    setField(keys.includes(selection.field ?? '') ? (selection.field as string) : (keys[0] ?? ''))
  }, [fieldKeys, selection.field])

  useEffect(() => {
    endRef.current?.scrollIntoView?.({ block: 'end' })
  }, [turns])

  const updateTurn = (id: number, patch: Partial<BlockTurn>) =>
    setTurns((list) => list.map((t) => (t.id === id && t.kind === 'block' ? { ...t, ...patch } : t)))

  const stopPreview = useCallback(() => {
    if (shown.current) preview(shown.current, 'backward')
    shown.current = null
    setAiPreview(false)
    setLookPreview(null)
  }, [preview, setAiPreview, setLookPreview])

  // 패널을 닫거나 다른 페이지로 가면 미리 보기를 거둔다
  useEffect(() => stopPreview, [stopPreview])

  const startPreview = (turn: BlockTurn, checked: string[]) => {
    stopPreview()
    if (!turn.base || !turn.rows) return
    const rows = turn.rows.filter((r) => checked.includes(r.id))
    const op = buildEditOp(turn.base, rows, editLabel(turn.base))
    if (op) preview(op, 'forward')
    shown.current = op
    setAiPreview(true)
    const look = rows.find((r) => r.kind === 'look')
    const key = look?.kind === 'look' ? (look.look ?? turn.looks?.default) : undefined
    if (look && key) setLookPreview({ target: turn.base.id, look: key, label: look.after })
  }

  /** 앞에서 미리 보던 답은 넣지 않은 것으로 */
  const closeOpenTurns = () => {
    stopPreview()
    setTurns((list) =>
      list.map((t) => (t.kind === 'block' && t.status === 'ready' ? { ...t, status: 'cancelled' } : t)),
    )
  }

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
      setTurns((list) => list.map((t) => (t.id === id && t.kind === 'copy' ? { ...t, suggestions } : t))),
    onError: (err, { id }) => {
      setTurns((list) => list.map((t) => (t.id === id && t.kind === 'copy' ? { ...t, failed: true } : t)))
      toast.error(pickErrorMessage(err, 'AI 문구를 받지 못했어요. 직접 써 주세요.'))
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['ai-usage'] }),
  })

  const edit = useMutation({
    mutationFn: async ({ target, instruction }: { target: DraftSection; instruction: string; id: number }) => {
      // 서버는 저장된 값을 본다 — 기다리던 변경을 먼저 저장
      if (!(await flush())) throw new SaveFirstError(MSG_SAVE_FIRST)
      const { data } = await api.post('/v1/ai/studio-edit', {
        page_id: pageId,
        section_id: target.id,
        instruction,
      })
      return data.data as StudioEditResponse
    },
    onSuccess: (res, { id, target }) => {
      const fresh = queryClient
        .getQueryData<PageDraft>(pageDraftKey(pageId))
        ?.sections.find((s) => s.id === target.id)
      const base = fresh ?? target
      const group = looks.data?.blocks[lookKindOf(base)]
      const rows = changeRows(res.results, base, group)
      const turn: BlockTurn = {
        kind: 'block',
        id,
        sectionId: base.id,
        ask: '',
        status: 'ready',
        base,
        looks: group,
        summary: res.summary,
        rows,
        rejected: res.results.filter((r) => !r.ok),
        checked: rows.map((r) => r.id),
      }
      setTurns((list) => list.map((t) => (t.id === id ? { ...turn, ask: t.ask } : t)))
      if (rows.length) startPreview(turn, turn.checked ?? [])
    },
    onError: (err, { id }) =>
      updateTurn(id, {
        status: 'failed',
        error: err instanceof SaveFirstError ? err.message : pickErrorMessage(err, MSG_EDIT_FAILED),
      }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['ai-usage'] }),
  })

  const busy = suggest.isPending || edit.isPending

  const ask = (tone: (typeof TONES)[number]) => {
    if (!section || !field || busy) return
    const id = ++turnId
    setTurns((list) => [
      ...list,
      {
        kind: 'copy',
        id,
        sectionId: section.id,
        field,
        ask: `${fieldLabel(field)} 문구를 ${tone.label}`,
        suggestions: null,
      },
    ])
    suggest.mutate({ target: section, tone: tone.key, key: field, id })
  }

  /** 직접 쓴 요청 — 글 칸이면 문구 3개(T-385, 말투는 기본), 블록이면 말로 꾸미기(T-392) */
  const send = () => {
    const text = draft.trim()
    if (!section || !text || busy) return
    if (mode === 'copy' && !field) return
    const id = ++turnId
    if (mode === 'copy') {
      setTurns((list) => [
        ...list,
        { kind: 'copy', id, sectionId: section.id, field, ask: text, suggestions: null },
      ])
      suggest.mutate({ target: section, tone: 'professional', key: field, instruction: text, id })
    } else {
      closeOpenTurns()
      setTurns((list) => [...list, { kind: 'block', id, sectionId: section.id, ask: text, status: 'pending' }])
      edit.mutate({ target: section, instruction: text, id })
    }
    setDraft('')
  }

  const applyText = (turn: CopyTurn, text: string) => {
    const target = sections.find((s) => s.id === turn.sectionId)
    const op = target && fieldsOp(target, [{ field: turn.field, value: text }], `AI 문구 — ${fieldLabel(turn.field)}`)
    if (!op) {
      toast.error('그 블록이 없어져 넣을 수 없어요.')
      return
    }
    apply(op)
    toast.success('적용했어요 · ⌘Z 로 되돌릴 수 있어요')
  }

  const toggleRow = (turn: BlockTurn, rowId: string) => {
    const now = turn.checked ?? []
    const checked = now.includes(rowId) ? now.filter((r) => r !== rowId) : [...now, rowId]
    updateTurn(turn.id, { checked })
    startPreview(turn, checked)
  }

  const applyEdit = (turn: BlockTurn) => {
    if (!turn.base || !turn.rows) return
    const checked = turn.checked ?? []
    const op = buildEditOp(
      turn.base,
      turn.rows.filter((r) => checked.includes(r.id)),
      editLabel(turn.base),
    )
    stopPreview()
    if (!op) return
    // 글 · 모양은 홈페이지가 다시 그려야 보인다
    apply(op, { reload: true })
    updateTurn(turn.id, { status: 'applied' })
    toast.success('적용했어요 · ⌘Z 한 번이면 모두 되돌려요')
  }

  const cancelEdit = (turn: BlockTurn) => {
    stopPreview()
    updateTurn(turn.id, { status: 'cancelled' })
  }

  const retryEdit = (turn: BlockTurn) => {
    cancelEdit(turn)
    setDraft(turn.ask)
    boxRef.current?.focus()
  }

  const remaining = usage.data?.copy_suggest.remaining
  const target = section
    ? mode === 'copy'
      ? `${section.label} › ${fieldLabel(field)}`
      : `${section.label} · 블록 전체`
    : `페이지 · ${pageTitle}`
  const ready = enabled && canEdit && Boolean(section)
  const canSend = ready && (mode === 'block' || Boolean(field))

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
              캔버스에서 블록을 고르고 원하는 것을 쓰면 글 · 디자인 · 모양을 바꿔 드려요. 글 칸을 고르면 바꿀 문구 3개를
              제안해요.
            </p>
          </div>
        ) : (
          <ol aria-label="AI 대화" className="space-y-3">
            {turns.map((turn) => (
              <li key={turn.id} className="space-y-2">
                <p className="ml-auto w-fit max-w-[85%] whitespace-pre-wrap break-words rounded-xl rounded-br-sm bg-[#f1f2f5] px-3 py-2 text-[13px] text-slate-800">
                  {turn.ask}
                </p>
                {turn.kind === 'block' ? (
                  <BlockEditTurn
                    turn={turn}
                    onToggle={(rowId) => toggleRow(turn, rowId)}
                    onApply={() => applyEdit(turn)}
                    onCancel={() => cancelEdit(turn)}
                    onRetry={() => retryEdit(turn)}
                  />
                ) : (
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
                )}
              </li>
            ))}
          </ol>
        )}
        <p className="rounded-lg bg-[#f5f6f8] p-2.5 text-xs leading-relaxed text-slate-600">
          {mode === 'copy'
            ? 'AI 는 선택한 칸만 바꿔요.'
            : 'AI 는 고른 블록의 글 · 디자인 · 모양만 바꿔요. 공개 · 결제 · 블록 지우기는 직접 해 주세요.'}{' '}
          넣은 것은 초안이라 발행해야 홈페이지에 보여요.
        </p>
        <div ref={endRef} />
      </div>
      <div className="sticky bottom-0 border-t border-[#e6e6e6] bg-white pb-3 pt-2">
        {!enabled ? (
          <p className="px-3 text-xs text-slate-500">지금 요금제에서는 AI 편집을 쓸 수 없어요.</p>
        ) : !canEdit ? (
          <p className="px-3 text-xs text-slate-500">보기 전용 계정은 AI 로 바꿀 수 없어요.</p>
        ) : (
          <>
            <div role="group" aria-label="빠른 요청" className="flex flex-wrap gap-1.5 px-3 pb-2">
              {TONES.map((tone) => (
                <button
                  key={tone.key}
                  type="button"
                  disabled={!ready || !field || busy}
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
              {mode === 'copy' && fields.length > 1 && (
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
                  ref={boxRef}
                  aria-label="AI 에게 요청"
                  value={draft}
                  maxLength={INSTRUCTION_MAX}
                  rows={2}
                  disabled={!canSend}
                  placeholder={
                    !canSend
                      ? ''
                      : mode === 'copy'
                        ? '예) 주말 브런치를 강조해서 짧게'
                        : '예) 휴대폰에서는 한 줄에 하나씩, 사진은 크게'
                  }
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
                  disabled={!canSend || !draft.trim() || busy}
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
