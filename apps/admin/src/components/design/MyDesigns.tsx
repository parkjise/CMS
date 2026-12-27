import { useState } from 'react'
import { Pencil, Trash2 } from 'lucide-react'
import { Button, Input, Modal, toast } from '@cms/ui'
import { SectionSketch } from '@/components/content/SectionSketch'
import { useCanEdit } from '@/hooks/useCanEdit'
import { useLibraryInsert } from '@/hooks/useLibraryInsert'
import type { Page } from '@/hooks/usePages'
import {
  DESIGN_NAME_MAX,
  type SavedDesign,
  insertSavedDesign,
  useDeleteDesign,
  useRenameDesign,
  useSavedDesigns,
} from '@/hooks/useSavedDesigns'
import { type LibraryKind, UNDO_MS, kindKey, matchesQuery } from '@/lib/designLibrary'
import { pickErrorMessage } from '@/lib/errorMessages'
import { sectionTileInfo } from '@/lib/sectionTiles'

interface MyDesignsProps {
  page: Page
  /** 넣을 자리 — 섹션 id 아래, null 맨 위, undefined 맨 아래 */
  place: string | null | undefined
  where: string
  /** 이 페이지에 넣을 수 있는 종류 · 이름 */
  kinds: LibraryKind[]
  canAdd: boolean
  query: string
  large?: boolean
  onInserted?: () => void
}

const savedOn = (iso: string) => {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '' : `${d.getMonth() + 1}월 ${d.getDate()}일 저장`
}

/**
 * 디자인 라이브러리 [내 디자인] (T-389, 스튜디오 기획 13장) — 꾸며서 저장한 블록.
 * 누르면 고른 자리에 따로 고치는 새 블록으로 들어가고 알림 [되돌리기], 이름 바꾸기 · 지우기.
 * 지금 템플릿에서 저장한 것만 보인다.
 */
export function MyDesigns({
  page,
  place,
  where,
  kinds,
  canAdd,
  query,
  large,
  onInserted,
}: MyDesignsProps) {
  const list = useSavedDesigns()
  const canEdit = useCanEdit()
  const { insert, undo, busy } = useLibraryInsert(page)
  const [renaming, setRenaming] = useState<SavedDesign | null>(null)
  const [removing, setRemoving] = useState<SavedDesign | null>(null)

  if (list.isLoading) {
    return (
      <div
        className="h-32 animate-pulse rounded-lg bg-slate-100"
        aria-label="내 디자인 불러오는 중"
      />
    )
  }
  const designs = (list.data?.designs ?? []).filter((d) =>
    matchesQuery({ ...d, label: d.name }, '', query)
  )
  const kindOf = (d: SavedDesign) => kinds.find((k) => kindKey(k) === kindKey(d)) ?? null

  const put = async (design: SavedDesign) => {
    const kind = kindOf(design)
    if (!kind) return
    const fresh = await insert({ ...kind, label: design.name }, place, () =>
      insertSavedDesign(design.id, page.page_key)
    )
    if (!fresh) return
    onInserted?.()
    toast.action(
      `‘${design.name}’을(를) 넣었어요.`,
      { label: '되돌리기', onClick: () => void undo(fresh.id) },
      { duration: UNDO_MS }
    )
  }

  return (
    <div className="space-y-2">
      <p className="text-xs text-slate-500">
        {list.data ? `${list.data.designs.length} / ${list.data.limit}개` : ''} — 오른쪽 패널 [모양]
        탭 맨 아래 [내 디자인 저장]으로 모아요.
      </p>
      {designs.length === 0 ? (
        <p className="rounded-lg bg-[#f5f6f8] p-2.5 text-xs text-slate-600">
          {query.trim()
            ? '맞는 내 디자인이 없어요.'
            : '아직 저장한 디자인이 없어요. 꾸민 블록을 고르고 [내 디자인 저장]을 눌러 보세요.'}
        </p>
      ) : (
        <ul
          className={`grid gap-2 ${large ? 'grid-cols-2' : 'grid-cols-1'}`}
          aria-label="내 디자인 목록"
        >
          {designs.map((design) => {
            const kind = kindOf(design)
            const info = sectionTileInfo(design.section_type, design.variant)
            const reason = !canAdd
              ? '이 페이지에는 더 넣을 수 없어요.'
              : !kind
                ? '이 페이지에는 이 종류 블록을 넣을 수 없어요.'
                : null
            return (
              <li
                key={design.id}
                className="group relative rounded-lg border border-[#e6e6e6] bg-white p-2 hover:border-[#0d99ff]"
              >
                <button
                  type="button"
                  onClick={() => void put(design)}
                  disabled={Boolean(reason) || busy}
                  title={reason ?? `눌러서 ${where}에 넣어요`}
                  className="block w-full text-left disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <div className={large ? '[&>div]:h-24' : ''}>
                    <SectionSketch shape={info.shape} />
                  </div>
                  <b className="mt-1.5 block truncate pr-12 text-[13px] text-slate-900">
                    {design.name}
                  </b>
                  <small className="block truncate text-xs text-slate-500">
                    {kind?.label ?? info.description} · {savedOn(design.created_at)}
                  </small>
                  {reason && <small className="block text-[11px] text-amber-700">{reason}</small>}
                </button>
                {canEdit && (
                  <div className="absolute right-1.5 top-1.5 flex gap-0.5">
                    <button
                      type="button"
                      onClick={() => setRenaming(design)}
                      aria-label={`${design.name} 이름 바꾸기`}
                      className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden />
                    </button>
                    <button
                      type="button"
                      onClick={() => setRemoving(design)}
                      aria-label={`${design.name} 지우기`}
                      className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden />
                    </button>
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}
      {renaming && <RenameDialog design={renaming} onClose={() => setRenaming(null)} />}
      {removing && <DeleteDialog design={removing} onClose={() => setRemoving(null)} />}
    </div>
  )
}

function RenameDialog({ design, onClose }: { design: SavedDesign; onClose: () => void }) {
  const rename = useRenameDesign()
  const [name, setName] = useState(design.name)
  const error = name.trim()
    ? name.trim().length > DESIGN_NAME_MAX
      ? `${DESIGN_NAME_MAX}자까지예요.`
      : null
    : '이름을 넣어 주세요.'
  return (
    <Modal open onClose={onClose} title="내 디자인 이름 바꾸기" size="sm">
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault()
          if (error) return
          rename.mutate(
            { id: design.id, name: name.trim() },
            {
              onSuccess: () => {
                toast.success('이름을 바꿨어요.')
                onClose()
              },
              onError: (err) => toast.error(pickErrorMessage(err, '이름을 바꾸지 못했어요.')),
            }
          )
        }}
      >
        <Input
          label="이름"
          value={name}
          maxLength={DESIGN_NAME_MAX}
          onChange={(e) => setName(e.target.value)}
          error={error ?? undefined}
        />
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            취소
          </Button>
          <Button type="submit" disabled={Boolean(error)} loading={rename.isPending}>
            바꾸기
          </Button>
        </div>
      </form>
    </Modal>
  )
}

function DeleteDialog({ design, onClose }: { design: SavedDesign; onClose: () => void }) {
  const remove = useDeleteDesign()
  return (
    <Modal open onClose={onClose} title="내 디자인 지우기" size="sm">
      <div className="space-y-4">
        <p className="text-sm text-slate-700">
          ‘{design.name}’을(를) 지울까요? 이미 페이지에 넣은 블록은 그대로 남아요.
        </p>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            취소
          </Button>
          <Button
            type="button"
            variant="danger"
            loading={remove.isPending}
            onClick={() =>
              remove.mutate(design.id, {
                onSuccess: () => {
                  toast.success('지웠어요.')
                  onClose()
                },
                onError: (err) => toast.error(pickErrorMessage(err, '지우지 못했어요.')),
              })
            }
          >
            지우기
          </Button>
        </div>
      </div>
    </Modal>
  )
}
