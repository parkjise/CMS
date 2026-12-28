import { useCallback, useEffect, useRef, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router'
import { ArrowUp, Sparkles } from 'lucide-react'
import { toast } from '@cms/ui'
import { BlockEditTurn } from '@/components/design/BlockEditTurn'
import { useAiUsage } from '@/hooks/useAiUsage'
import { useCanEdit } from '@/hooks/useCanEdit'
import { fieldsOp } from '@/hooks/useDesignEdit'
import { useDesignSession, writeAll } from '@/hooks/useDesignSession'
import { useFloatingEditor } from '@/hooks/useFloatingLayout'
import { useLibraryInsert } from '@/hooks/useLibraryInsert'
import type { Page } from '@/hooks/usePages'
import {
  type DraftSection,
  type PageDraft,
  fetchPageDraft,
  pageDraftKey,
} from '@/hooks/usePageDraft'
import { useTemplateLooks } from '@/hooks/useTemplateLooks'
import { INSTRUCTION_MAX, TONES, copyFields } from '@/lib/aiCopy'
import { api } from '@/lib/api'
import { type DesignOp, EMPTY_WRITES, addWrites, reverseOp } from '@/lib/designOps'
import { pickErrorMessage } from '@/lib/errorMessages'
import { fieldLabel } from '@/lib/fieldLabels'
import { lookKindOf } from '@/lib/looks'
import type { CommandResult } from '@/lib/studioCommands'
import { UNDO_MS } from '@/lib/designLibrary'
import {
  type ChangeRow,
  type EditPlan,
  type RowContext,
  type StudioEditResponse,
  buildEditPlan,
  changeRows,
  textPreviews,
} from '@/lib/studioEdit'
import { useDesignSessionStore } from '@/stores/designSessionStore'
import { useDesignStore } from '@/stores/designStore'
import { useFeatureStore } from '@/stores/featureStore'

interface AiPanelProps {
  page: Page
  sections: DraftSection[]
}

type Scope = 'block' | 'page' | 'site'

/** 사이트 전체 (T-393b) — 지금 페이지가 아닌 페이지의 블록 */
interface OtherPage {
  id: string
  title: string
  pageKey: string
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

/** 말로 꾸미기 — 고른 블록 하나(T-392) · 페이지 전체(T-393a)의 변경 목록 */
export interface BlockTurn {
  kind: 'block'
  id: number
  scope: Scope
  /** 고른 블록 — 페이지 전체에서 블록 없이 보냈으면 null */
  sectionId: string | null
  ask: string
  status: 'pending' | 'ready' | 'failed' | 'applied' | 'cancelled'
  /** 답을 받은 때의 페이지 블록 — 미리 보기 · 적용은 이 값을 기준으로 */
  bases?: DraftSection[]
  /** 블록 넣기 · 헤더 · 푸터가 있어 알림 [되돌리기]로 돌린다 (⌘Z 기록이 비워진다) */
  undoByToast?: boolean
  /** 사이트 전체 — 다른 페이지 초안 (목록 · 적용용, 캔버스 미리 보기는 지금 페이지만) */
  others?: OtherPage[]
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

const editLabel = (turn: BlockTurn, pageTitle: string) => {
  const one = turn.scope === 'block' ? turn.bases?.find((s) => s.id === turn.sectionId) : undefined
  if (turn.scope === 'site') return 'AI 말로 꾸미기 — 사이트 전체'
  return `AI 말로 꾸미기 — ${one ? one.label : `${pageTitle} 전체`}`
}
const PART_LABEL = { header: '헤더', footer: '푸터' } as const

/**
 * 스튜디오 왼쪽 [AI] 패널 (T-377, 목업 AI 편집 · 기획 3장 · 14장) — 위에 대화가 쌓이고 아래 입력칸이 붙어 있다.
 * - 글 칸을 고르고 요청하면 문구 3개 (T-385 — 500자, 문구 추천과 같은 월 횟수)
 * - 블록을 고르고 요청하면 그 블록의 글 · 디자인 · 모양 변경 목록 (T-392). 받자마자 캔버스에 미리 보이고
 *   (저장하지 않는다) 줄마다 체크를 뺄 수 있다. [적용]은 묶음 하나로 넣어 ⌘Z 한 번에 되돌린다
 * 빠른 요청(말투)은 고른 글 칸 · 없으면 첫 문구 칸의 문구 3개. 발행해야 홈페이지에 보인다.
 */
export function AiPanel({ page, sections }: AiPanelProps) {
  const pageId = page.id
  const pageTitle = page.title
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const enabled = useFeatureStore((s) => s.isEnabled('AI_COPY_SUGGEST'))
  const canEdit = useCanEdit()
  const usage = useAiUsage()
  const looks = useTemplateLooks()
  const selection = useDesignStore((s) => s.selection)
  const setAiPreview = useDesignStore((s) => s.setAiPreview)
  const setLookPreview = useDesignStore((s) => s.setLookPreview)
  const setTextPreview = useDesignStore((s) => s.setTextPreview)
  const reloadCanvas = useDesignStore((s) => s.reloadCanvas)
  const library = useLibraryInsert(page)
  const chromeEditor = useFloatingEditor({
    onSaved: reloadCanvas,
    onError: () => toast.error('헤더 · 푸터 모양을 저장하지 못했어요. 다시 시도해 주세요.'),
  })
  const layoutRef = useRef(chromeEditor.layout)
  layoutRef.current = chromeEditor.layout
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
  /** 캔버스에 글자를 바꿔 보였으면 거둘 때 다시 그린다 */
  const textShown = useRef(false)
  const [scopeChoice, setScopeChoice] = useState<Scope | null>(null)

  // 글 칸을 골랐으면 문구 3개, 블록만 골랐으면 말로 꾸미기
  const copyMode = Boolean(
    section && selection.field && fields.some((f) => f.field_key === selection.field)
  )
  // 블록을 골랐으면 [이 블록], 아니면 [이 페이지 전체] — 사용자가 고르면 그대로
  const scope: Scope =
    scopeChoice === 'site' ? 'site' : !section ? 'page' : (scopeChoice ?? 'block')
  const mode: 'copy' | Scope = copyMode && scope === 'block' ? 'copy' : scope
  useEffect(() => setScopeChoice(null), [selection.sectionId])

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
    setTurns((list) =>
      list.map((t) => (t.id === id && t.kind === 'block' ? { ...t, ...patch } : t))
    )

  const stopPreview = useCallback(() => {
    if (shown.current) preview(shown.current, 'backward')
    shown.current = null
    setAiPreview(false)
    setLookPreview(null)
    setTextPreview([])
    if (textShown.current) reloadCanvas()
    textShown.current = false
  }, [preview, setAiPreview, setLookPreview, setTextPreview, reloadCanvas])

  // 패널을 닫거나 다른 페이지로 가면 미리 보기를 거둔다
  useEffect(() => stopPreview, [stopPreview])

  const lookGroupOf = (s: DraftSection) => looks.data?.blocks[lookKindOf(s)]

  const planOf = (turn: BlockTurn, checked: string[]): EditPlan | null => {
    if (!turn.bases || !turn.rows) return null
    const rows = turn.rows.filter((r) => checked.includes(r.id))
    return buildEditPlan(turn.bases, rows, editLabel(turn, pageTitle))
  }

  const startPreview = (turn: BlockTurn, checked: string[]) => {
    stopPreview()
    const plan = planOf(turn, checked)
    if (!plan || !turn.rows || !turn.bases) return
    const rows = turn.rows.filter((r) => checked.includes(r.id))
    if (plan.op) preview(plan.op, 'forward')
    shown.current = plan.op
    setAiPreview(true)
    // 모양 — 블록 여럿 · 헤더 · 푸터를 캔버스 주소 하나로
    const shownLooks: { target: string; look: string; label: string }[] = []
    for (const r of rows) {
      if (r.kind === 'look' && r.sectionId) {
        const base = turn.bases.find((s) => s.id === r.sectionId)
        const key = r.look ?? (base ? lookGroupOf(base)?.default : undefined)
        if (key) shownLooks.push({ target: r.sectionId, look: key, label: r.after })
      } else if (r.kind === 'chrome') {
        const key = r.look ?? looks.data?.[r.part]?.default
        if (key) shownLooks.push({ target: r.part, look: key, label: r.after })
      }
    }
    const [first, ...more] = shownLooks
    if (first) setLookPreview({ ...first, ...(more.length ? { more } : {}) })
    const texts = textPreviews(rows)
    setTextPreview(texts)
    textShown.current = texts.length > 0
  }

  /** 앞에서 미리 보던 답은 넣지 않은 것으로 */
  const closeOpenTurns = () => {
    stopPreview()
    setTurns((list) =>
      list.map((t) =>
        t.kind === 'block' && t.status === 'ready' ? { ...t, status: 'cancelled' } : t
      )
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
      setTurns((list) =>
        list.map((t) => (t.id === id && t.kind === 'copy' ? { ...t, suggestions } : t))
      ),
    onError: (err, { id }) => {
      setTurns((list) =>
        list.map((t) => (t.id === id && t.kind === 'copy' ? { ...t, failed: true } : t))
      )
      toast.error(pickErrorMessage(err, 'AI 문구를 받지 못했어요. 직접 써 주세요.'))
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['ai-usage'] }),
  })

  const edit = useMutation({
    mutationFn: async ({
      target,
      instruction,
      scope: asked,
    }: {
      target: DraftSection | null
      instruction: string
      scope: Scope
      id: number
    }) => {
      // 서버는 저장된 값을 본다 — 기다리던 변경을 먼저 저장
      if (!(await flush())) throw new SaveFirstError(MSG_SAVE_FIRST)
      const { data } = await api.post('/v1/ai/studio-edit', {
        page_id: pageId,
        ...(target ? { section_id: target.id } : {}),
        scope: asked,
        instruction,
      })
      const res = data.data as StudioEditResponse
      // 사이트 전체 — 바뀌는 다른 페이지의 지금 초안 (전 → 후를 보이고, 적용은 그 위에)
      const others: OtherPage[] = []
      if (asked === 'site') {
        const ids = new Set(
          res.results.flatMap((r) => (r.ok && r.page_id && r.page_id !== pageId ? [r.page_id] : []))
        )
        for (const id of ids) {
          const d = await queryClient.fetchQuery({
            queryKey: pageDraftKey(id),
            queryFn: () => fetchPageDraft(id),
            staleTime: 0,
          })
          others.push({ id, title: d.page.title, pageKey: d.page.page_key, sections: d.sections })
        }
      }
      return { res, others }
    },
    onSuccess: ({ res, others }, { id, target, scope: asked }) => {
      const bases = queryClient.getQueryData<PageDraft>(pageDraftKey(pageId))?.sections ?? sections
      const chrome: NonNullable<RowContext['chrome']> = {}
      for (const part of ['header', 'footer'] as const) {
        const group = looks.data?.[part]
        const now = chromeEditor.layout?.chrome?.[part]
        if (group) chrome[part] = { group, current: typeof now === 'string' ? now : null }
      }
      const site = asked === 'site'
      // 사이트 전체면 지금 페이지 결과 · 헤더 · 푸터만 여기서, 다른 페이지는 그 페이지 블록으로
      const mine = site
        ? res.results.filter((r) => !r.page_id || r.page_id === pageId)
        : res.results
      const here = changeRows(mine, bases, {
        looksOf: lookGroupOf,
        boards: res.boards,
        chrome,
      }).map((r) =>
        site && r.sectionId ? { ...r, pageId, group: `${pageTitle} · ${r.group}` } : r
      )
      const there = others.flatMap((o) =>
        changeRows(
          res.results.filter((r) => r.page_id === o.id),
          o.sections,
          { looksOf: lookGroupOf }
        ).map((r) => ({ ...r, pageId: o.id, group: `${o.title} · ${r.group}` }))
      )
      const rows = [
        ...here.filter((r) => r.sectionId),
        ...there,
        ...here.filter((r) => !r.sectionId),
      ]
      const turn: BlockTurn = {
        kind: 'block',
        id,
        scope: asked,
        sectionId: target?.id ?? null,
        ask: '',
        status: 'ready',
        bases,
        others,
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
    if (!text || busy) return
    if (mode === 'copy' && (!section || !field)) return
    if (mode === 'block' && !section) return
    const id = ++turnId
    if (mode === 'copy' && section) {
      setTurns((list) => [
        ...list,
        { kind: 'copy', id, sectionId: section.id, field, ask: text, suggestions: null },
      ])
      suggest.mutate({ target: section, tone: 'professional', key: field, instruction: text, id })
    } else {
      const asked: Scope = mode === 'copy' ? 'block' : mode
      closeOpenTurns()
      setTurns((list) => [
        ...list,
        {
          kind: 'block',
          id,
          scope: asked,
          sectionId: section?.id ?? null,
          ask: text,
          status: 'pending',
        },
      ])
      edit.mutate({ target: section ?? null, instruction: text, scope: asked, id })
    }
    setDraft('')
  }

  const applyText = (turn: CopyTurn, text: string) => {
    const target = sections.find((s) => s.id === turn.sectionId)
    const op =
      target &&
      fieldsOp(target, [{ field: turn.field, value: text }], `AI 문구 — ${fieldLabel(turn.field)}`)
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

  /** 헤더 · 푸터 모양 — 기본 모양이면 비운다 (헤더 · 푸터 디자인 창과 같게) */
  const setChrome = (changes: { part: 'header' | 'footer'; look: string | null }[]) => {
    const layout = layoutRef.current
    if (!layout || !changes.length) return
    const chrome = { ...(layout.chrome ?? {}) }
    for (const c of changes) {
      const group = looks.data?.[c.part]
      chrome[c.part] = c.look === null || c.look === group?.default ? null : c.look
    }
    chromeEditor.change({ ...layout, chrome })
  }

  /** 사이트 전체 적용 (T-393b) — 지금 페이지는 편집 기록으로, 다른 페이지는 바로 저장,
   * 헤더 · 푸터는 사이트 설정. ⌘Z 는 페이지마다라 기록을 비우고 알림 [되돌리기] 하나로 모두 */
  const applySite = async (turn: BlockTurn) => {
    const checked = (turn.rows ?? []).filter((r) => (turn.checked ?? []).includes(r.id))
    const label = editLabel(turn, pageTitle)
    const plan = planOf(turn, turn.checked ?? [])
    stopPreview()
    updateTurn(turn.id, { status: 'applied', undoByToast: true })
    if (plan?.op) {
      apply(plan.op, { reload: true })
      await flush()
    }
    const written: { id: string; op: DesignOp }[] = []
    let failed = false
    for (const o of turn.others ?? []) {
      const op = buildEditPlan(
        o.sections,
        checked.filter((r) => r.pageId === o.id),
        label
      ).op
      if (!op) continue
      try {
        await writeAll(o.id, addWrites(EMPTY_WRITES, op, 'forward'))
        written.push({ id: o.id, op })
      } catch {
        failed = true
      }
      void queryClient.invalidateQueries({ queryKey: pageDraftKey(o.id) })
    }
    const chromeBefore = (plan?.chrome ?? []).map((c) => {
      const now = layoutRef.current?.chrome?.[c.part]
      return { part: c.part, look: typeof now === 'string' ? now : null }
    })
    setChrome(plan?.chrome ?? [])
    // 다른 페이지 변경은 이 페이지 ⌘Z 에 없다 — 되돌리기는 알림 하나로만
    useDesignSessionStore.getState().clearHistory()
    if (failed) toast.error('일부 페이지에 넣지 못했어요. 그 페이지에서 다시 요청해 주세요.')
    const pages = new Set(checked.flatMap((r) => (r.pageId ? [r.pageId] : [])))
    toast.action(
      `사이트 전체에 적용했어요 · 페이지 ${pages.size}개`,
      {
        label: '되돌리기',
        onClick: () => {
          void (async () => {
            if (plan?.op) {
              apply(reverseOp(plan.op), { reload: true })
              await flush()
            }
            for (const w of written) {
              try {
                await writeAll(w.id, addWrites(EMPTY_WRITES, reverseOp(w.op), 'forward'))
              } catch {
                toast.error('일부 페이지를 되돌리지 못했어요. 그 페이지에서 직접 고쳐 주세요.')
              }
              void queryClient.invalidateQueries({ queryKey: pageDraftKey(w.id) })
            }
            setChrome(chromeBefore)
            useDesignSessionStore.getState().clearHistory()
          })()
        },
      },
      { duration: UNDO_MS * 2 }
    )
  }

  const applyEdit = async (turn: BlockTurn) => {
    if (turn.scope === 'site') return applySite(turn)
    const plan = planOf(turn, turn.checked ?? [])
    stopPreview()
    if (!plan || (!plan.op && !plan.inserts.length && !plan.chrome.length)) return
    // 글 · 모양은 홈페이지가 다시 그려야 보인다
    if (plan.op) apply(plan.op, { reload: true })
    if (!plan.inserts.length && !plan.chrome.length) {
      updateTurn(turn.id, { status: 'applied' })
      toast.success('적용했어요 · ⌘Z 한 번이면 모두 되돌려요')
      return
    }
    updateTurn(turn.id, { status: 'applied', undoByToast: true })
    const chromeBefore = plan.chrome.map((c) => {
      const now = layoutRef.current?.chrome?.[c.part]
      return { part: c.part, look: typeof now === 'string' ? now : null }
    })
    setChrome(plan.chrome)
    // 블록 넣기 — 블록 추가 창과 같은 길 (서버가 만들고 자리로 옮김). 게시판은 넣은 뒤 연결
    const inserted: DraftSection[] = []
    for (const ins of plan.inserts) {
      const fresh = await library.insert(
        { section_type: ins.section_type, variant: ins.variant, label: ins.label },
        ins.after_section_id ?? undefined
      )
      if (!fresh) break
      inserted.push(fresh)
      const linked = Object.entries(ins.settings).map(([field, value]) => ({ field, value }))
      const op = linked.length ? fieldsOp(fresh, linked, `${fresh.label} 게시판 연결`) : null
      if (op) {
        apply(op, { reload: true })
        await flush()
      }
    }
    const parts = plan.chrome.map((c) => PART_LABEL[c.part]).join(' · ')
    const what = [
      inserted.length ? `블록 ${inserted.length}개를 넣고` : '',
      parts ? `${parts} 모양을 바꾸고` : '',
    ]
      .filter(Boolean)
      .join(' ')
    toast.action(
      `적용했어요 · ${what} 나머지도 넣었어요.`,
      {
        label: '되돌리기',
        onClick: () => {
          void (async () => {
            for (const s of [...inserted].reverse()) await library.undo(s.id)
            if (plan.op) {
              // 넣기가 기록을 비웠다 — 반대 방향 묶음을 새로 넣어 돌린다
              apply(reverseOp(plan.op), { reload: true })
              await flush()
            }
            setChrome(chromeBefore)
          })()
        },
      },
      { duration: UNDO_MS * 2 }
    )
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
  const target =
    mode === 'copy' && section
      ? `${section.label} › ${fieldLabel(field)}`
      : mode === 'block' && section
        ? `${section.label} · 블록 전체`
        : mode === 'site'
          ? '사이트 전체'
          : `페이지 · ${pageTitle} 전체`
  const ready = enabled && canEdit
  const canSend =
    ready &&
    (mode === 'page' ||
      mode === 'site' ||
      (Boolean(section) && (mode === 'block' || Boolean(field))))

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
              원하는 것을 쓰면 이 페이지를 바꿔 드려요. 블록을 고르면 그 블록만, 글 칸을 고르면 바꿀
              문구 3개를 제안해요.
            </p>
            {/* 빈 페이지 — AI 로 처음 만들기 입구 (스튜디오 기획 14.1 ②, T-395b) */}
            {sections.length === 0 && (
              <button
                type="button"
                onClick={() => navigate('/admin/ai-start')}
                className="mt-2 rounded-md border border-[#d9d0ff] bg-[#f7f5ff] px-3 py-1.5 text-[12px] font-medium text-[#5b3fd6] hover:bg-[#efeaff]"
              >
                AI 로 처음부터 만들기
              </button>
            )}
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
                    onOpenPage={(key) => navigate(`/admin/pages/${key}/design`)}
                  />
                ) : (
                  <div className="rounded-xl border border-[#ece8ff] bg-white p-2.5 text-[13px]">
                    <p className="mb-1.5 flex items-center gap-1 text-xs font-semibold text-[#5b45d6]">
                      <Sparkles className="h-3.5 w-3.5" aria-hidden />
                      AI · 제안 {turn.suggestions?.length ?? 3}개
                    </p>
                    {turn.failed ? (
                      <p className="text-xs text-rose-600">
                        제안을 받지 못했어요. 잠시 뒤 다시 눌러 주세요.
                      </p>
                    ) : !turn.suggestions ? (
                      <p className="text-xs text-slate-500" role="status">
                        문구를 만들고 있어요…
                      </p>
                    ) : (
                      <ul aria-label="제안 문구" className="space-y-1.5">
                        {turn.suggestions.map((text) => (
                          <li
                            key={text}
                            className="flex items-start gap-2 rounded-lg bg-[#f8f8fb] p-2"
                          >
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
                      <p className="mt-1.5 text-[11px] text-slate-500">
                        적용해도 ⌘Z 로 한 번에 되돌릴 수 있어요.
                      </p>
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
            : mode === 'site'
              ? 'AI 는 모든 페이지 블록의 디자인 · 모양과 헤더 · 푸터 모양만 바꿔요. 글 · 블록 넣기는 [이 페이지 전체]에서 해 주세요.'
              : mode === 'page'
                ? 'AI 는 이 페이지의 블록 넣기 · 순서 · 숨기기 · 글 · 디자인과 헤더 · 푸터 모양을 바꿔요. 공개 · 결제 · 블록 지우기는 직접 해 주세요.'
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
                  disabled={!ready || !section || !field || busy}
                  onClick={() => ask(tone)}
                  className="h-7 whitespace-nowrap rounded-full border border-[#e6e6e6] bg-white px-2.5 text-xs text-slate-700 hover:border-[#7b61ff] hover:text-[#5b45d6] disabled:opacity-40"
                >
                  {tone.label}
                </button>
              ))}
            </div>
            <div className="mx-3 rounded-xl border border-[#dcdde3] bg-white p-2 shadow-[0_1px_3px_#0000000f]">
              <div className="flex items-center gap-1.5">
                <p className="flex h-[22px] min-w-0 flex-1 items-center truncate rounded-md bg-[#f3f4f7] px-2 text-xs text-slate-600">
                  ◎ {target}
                </p>
                <div
                  role="group"
                  aria-label="바꿀 범위"
                  className="flex shrink-0 rounded-md bg-[#f3f4f7] p-0.5"
                >
                  {(
                    [
                      ['block', '이 블록'],
                      ['page', '이 페이지 전체'],
                      ['site', '사이트 전체'],
                    ] as const
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      aria-pressed={scope === key}
                      disabled={key === 'block' && !section}
                      onClick={() => setScopeChoice(key)}
                      className={`h-[18px] rounded px-1.5 text-[11px] ${
                        scope === key
                          ? 'bg-white font-semibold text-[#5b45d6] shadow-sm'
                          : 'text-slate-500'
                      } disabled:opacity-40`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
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
                        : mode === 'site'
                          ? '예) 모든 페이지 위쪽 제목 블록 배경을 어둡게, 글은 흰색으로'
                          : mode === 'page'
                            ? '예) 공지사항 최근 글을 소개 아래에 넣고, 후기는 숨겨 줘'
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
                  {remaining === null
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
