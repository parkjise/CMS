import { Sparkles } from 'lucide-react'
import type { BlockTurn } from '@/components/design/AiPanel'

/** 거절된 명령 이름 — 공개 · 결제 같은 일은 이유 문장이 이름을 말해 준다 */
const OP_LABEL: Record<string, string> = {
  set_fields: '글 바꾸기',
  set_style: '디자인 바꾸기',
  set_look: '모양 바꾸기',
  set_chrome_look: '헤더 · 푸터 모양',
  insert_block: '블록 넣기',
  move_block: '순서 바꾸기',
  set_visible: '숨기기 · 보이기',
  link_board: '게시판 연결',
}

interface BlockEditTurnProps {
  turn: BlockTurn
  onToggle: (rowId: string) => void
  onApply: () => void
  onCancel: () => void
  onRetry: () => void
  /** 사이트 전체 (T-393b) — [적용] 뒤 페이지 이름을 누르면 그 페이지로 */
  onOpenPage?: (pageKey: string) => void
}

/** 사이트 전체 — 바뀌는 페이지 · 블록 수와 페이지 목록 */
function SitePages({
  turn,
  onOpenPage,
}: {
  turn: BlockTurn
  onOpenPage?: (pageKey: string) => void
}) {
  const rows = (turn.rows ?? []).filter((r) => (turn.checked ?? []).includes(r.id) && r.pageId)
  const blocks = new Set(rows.map((r) => r.sectionId)).size
  const titles = new Map<string, { title: string; key: string | null }>()
  for (const r of rows) {
    if (!r.pageId || titles.has(r.pageId)) continue
    const other = turn.others?.find((o) => o.id === r.pageId)
    titles.set(r.pageId, {
      title: other?.title ?? r.group.split(' · ')[0],
      key: other?.pageKey ?? null,
    })
  }
  if (!titles.size) return null
  const applied = turn.status === 'applied'
  return (
    <div className="mb-1.5 rounded-lg bg-[#f5f3ff] p-2 text-xs text-slate-700">
      <p>
        <b className="font-semibold text-[#5b45d6]">사이트 전체</b> — {titles.size}개 페이지, 블록{' '}
        {blocks}개가 바뀌어요.
      </p>
      <ul aria-label="바뀌는 페이지" className="mt-1 flex flex-wrap gap-1">
        {[...titles].map(([id, page]) => (
          <li key={id}>
            {applied && page.key && onOpenPage ? (
              <button
                type="button"
                onClick={() => onOpenPage(page.key as string)}
                className="rounded bg-white px-1.5 py-0.5 text-[#5b45d6] underline-offset-2 hover:underline"
              >
                {page.title}
              </button>
            ) : (
              <span className="rounded bg-white px-1.5 py-0.5">{page.title}</span>
            )}
          </li>
        ))}
      </ul>
      <p className="mt-1 text-[11px] text-slate-500">
        {applied
          ? '페이지 이름을 누르면 그 페이지로 가서 볼 수 있어요.'
          : '지금 페이지 · 헤더 · 푸터만 캔버스에 미리 보여요. 다른 페이지는 [적용]한 뒤 그 페이지에서 볼 수 있어요.'}
      </p>
    </div>
  )
}

/**
 * 말로 꾸미기 답 하나 (T-392, 목업 ①~③ · ⑤) — 바뀌는 것 한 줄씩 체크 · 하지 않은 것과 이유 ·
 * [적용] [취소] [다시 요청]. 받자마자 캔버스에 미리 보이고, [적용]을 눌러야 초안에 들어간다.
 */
export function BlockEditTurn({
  turn,
  onToggle,
  onApply,
  onCancel,
  onRetry,
  onOpenPage,
}: BlockEditTurnProps) {
  const rows = turn.rows ?? []
  const rejected = turn.rejected ?? []
  const checked = new Set(turn.checked ?? [])
  const open = turn.status === 'ready'

  return (
    <div className="rounded-xl border border-[#ece8ff] bg-white p-2.5 text-[13px]">
      <p className="mb-1.5 flex items-center gap-1 text-xs font-semibold text-[#5b45d6]">
        <Sparkles className="h-3.5 w-3.5" aria-hidden />
        {turn.status === 'failed'
          ? 'AI'
          : `AI · 바꿀 것 ${turn.status === 'pending' ? '' : `${rows.length}개`}`}
      </p>
      {turn.status === 'pending' ? (
        <p className="text-xs text-slate-500" role="status">
          {turn.scope === 'site'
            ? '사이트를 살펴보고 있어요…'
            : turn.scope === 'page'
              ? '페이지를 살펴보고 있어요…'
              : '블록을 살펴보고 있어요…'}
        </p>
      ) : turn.status === 'failed' ? (
        <p className="text-xs text-rose-600">{turn.error}</p>
      ) : (
        <>
          {turn.summary && <p className="mb-1.5 text-slate-800">{turn.summary}</p>}
          {turn.scope === 'site' && <SitePages turn={turn} onOpenPage={onOpenPage} />}
          {rows.length === 0 ? (
            <p className="text-xs text-slate-500">
              바꿀 것이 없어요. 요청을 조금 다르게 써 주세요.
            </p>
          ) : (
            <ul aria-label="바뀌는 것" className="space-y-1">
              {rows.map((row) => (
                <li key={row.id}>
                  <label className="flex items-start gap-2 rounded-lg bg-[#f8f8fb] p-2">
                    <input
                      type="checkbox"
                      checked={checked.has(row.id)}
                      disabled={!open}
                      onChange={() => onToggle(row.id)}
                      className="mt-0.5 accent-[#7b61ff]"
                    />
                    <span className="flex-1">
                      {turn.scope !== 'block' && (
                        <span className="block text-[11px] text-slate-500">{row.group}</span>
                      )}
                      <b className="font-medium text-slate-900">{row.label}</b>
                      <span className="block text-xs text-slate-600">
                        {row.before} → <b className="font-semibold text-[#5b45d6]">{row.after}</b>
                      </span>
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          )}
          {rejected.length > 0 && (
            <ul aria-label="하지 않은 것" className="mt-1.5 space-y-1">
              {rejected.map((r) => (
                <li key={r.index} className="rounded-lg bg-slate-50 p-2 text-xs text-slate-500">
                  {r.op && OP_LABEL[r.op] ? (
                    <b className="font-medium">{OP_LABEL[r.op]} · </b>
                  ) : null}
                  {r.reason}
                </li>
              ))}
            </ul>
          )}
          {open && rows.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={onApply}
                disabled={checked.size === 0}
                className="rounded-md bg-[#7b61ff] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#6a50f0] disabled:opacity-40"
              >
                적용
              </button>
              <button
                type="button"
                onClick={onCancel}
                className="rounded-md border border-[#e6e6e6] bg-white px-2.5 py-1 text-xs font-medium text-slate-800 hover:bg-slate-50"
              >
                취소
              </button>
              <button
                type="button"
                onClick={onRetry}
                className="rounded-md border border-[#e6e6e6] bg-white px-2.5 py-1 text-xs font-medium text-slate-800 hover:bg-slate-50"
              >
                다시 요청
              </button>
            </div>
          )}
          {open && rows.length > 0 && (
            <p className="mt-1.5 text-[11px] text-slate-500">
              {turn.scope === 'site'
                ? '이 페이지 · 헤더 · 푸터는 캔버스에 미리 보이는 중이에요.'
                : turn.scope === 'page'
                  ? '글 · 디자인 · 모양은 캔버스에 미리 보이는 중이에요. 새 블록 · 순서 · 숨기기는 [적용]하면 보여요.'
                  : '글 · 디자인 · 모양은 캔버스에 미리 보이는 중이에요.'}
            </p>
          )}
          {turn.status === 'applied' && (
            <p className="mt-1.5 text-[11px] text-slate-500">
              {turn.undoByToast
                ? '적용했어요 · 알림의 [되돌리기]를 누르면 모두 되돌려요.'
                : '적용했어요 · ⌘Z 한 번이면 모두 되돌려요.'}
            </p>
          )}
          {turn.status === 'cancelled' && rows.length > 0 && (
            <p className="mt-1.5 text-[11px] text-slate-500">넣지 않았어요.</p>
          )}
        </>
      )}
    </div>
  )
}
