import { useMemo, useState } from 'react'
import dayjs from 'dayjs'
import { Link, useNavigate } from 'react-router'
import { Blocks, Copy, History, Pencil, Plus, Trash2 } from 'lucide-react'
import { Button, Input, Modal, toast } from '@cms/ui'
import { BlockVersionHistory } from '@/components/contents/BlockVersionHistory'
import { useCanEdit } from '@/hooks/useCanEdit'
import {
  type ContentBlock,
  useContentBlockKinds,
  useContentBlocks,
  useCreateContentBlock,
  useDeleteContentBlock,
  useDuplicateContentBlock,
  useRenameContentBlock,
} from '@/hooks/useContentBlocks'
import { BLOCK_TABS, type BlockTab, blockTab } from '@/lib/blockKinds'
import { pickErrorMessage } from '@/lib/errorMessages'
import { adminPagePath } from '@/lib/pageKey'

const NAME_MAX = 40

/**
 * 공통 블록 (T-260 · T-280, 콘텐츠 관리 기획서 CM-04) — 종류 탭 · 카드(사용 N곳 · 수정 · 복제) ·
 * 직접 등록 · 이름 · 버전 · 지우기
 */
export function ContentBlocksPage() {
  const canEdit = useCanEdit()
  const duplicate = useDuplicateContentBlock()
  const { data: blocks, isLoading, isError } = useContentBlocks()
  const [renaming, setRenaming] = useState<ContentBlock | null>(null)
  const [deleting, setDeleting] = useState<ContentBlock | null>(null)
  const [history, setHistory] = useState<ContentBlock | null>(null)
  const [creating, setCreating] = useState(false)
  const [tab, setTab] = useState<BlockTab>('all')
  const counts = useMemo(() => {
    const result: Record<BlockTab, number> = { all: 0, banner: 0, card: 0, cta: 0, faq: 0, other: 0 }
    for (const b of blocks ?? []) {
      result.all += 1
      result[blockTab(b.section_type)] += 1
    }
    return result
  }, [blocks])
  const shown = (blocks ?? []).filter((b) => tab === 'all' || blockTab(b.section_type) === tab)

  return (
    <div className="space-y-6 p-6 md:p-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">공통 블록</h1>
          <p className="mt-1 text-sm text-slate-500">
            여러 페이지에 같은 섹션을 넣을 때 써요. 여기서 직접 등록하거나 섹션 편집 화면의 [공통
            블록으로 저장]으로 만들고, 섹션 추가에서 &lsquo;공통 블록에서&rsquo;로 넣어요.
          </p>
        </div>
        {canEdit && (
          <Button type="button" onClick={() => setCreating(true)}>
            <Plus className="mr-1 h-4 w-4" aria-hidden="true" />
            블록 등록
          </Button>
        )}
      </div>

      {(blocks?.length ?? 0) > 0 && (
        <div role="tablist" aria-label="블록 종류" className="flex flex-wrap gap-1 border-b border-slate-200">
          {BLOCK_TABS.filter((t) => t.key !== 'other' || counts.other > 0).map((t) => (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={tab === t.key}
              onClick={() => setTab(t.key)}
              className={`-mb-px border-b-2 px-3 py-2 text-sm ${
                tab === t.key
                  ? 'border-blue-600 font-medium text-blue-700'
                  : 'border-transparent text-slate-500 hover:text-slate-700'
              }`}
            >
              {t.label} {counts[t.key]}
            </button>
          ))}
        </div>
      )}

      {isLoading ? (
        <div className="h-24 animate-pulse rounded-lg bg-slate-100" />
      ) : isError ? (
        <div className="rounded-md border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          공통 블록을 불러오지 못했습니다. 잠시 후 다시 시도해주세요.
        </div>
      ) : !blocks || blocks.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-slate-300 p-8 text-center">
          <Blocks className="h-8 w-8 text-slate-300" aria-hidden="true" />
          <p className="font-medium text-slate-900">아직 공통 블록이 없어요</p>
          <p className="text-sm text-slate-500">
            [블록 등록]으로 바로 만들거나, 페이지 관리에서 섹션을 열고 [공통 블록으로 저장]을 눌러
            보세요.
          </p>
        </div>
      ) : shown.length === 0 ? (
        <p className="rounded-lg border border-dashed border-slate-200 p-8 text-center text-sm text-slate-400">
          이 종류의 블록이 없어요.
        </p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3" aria-label="공통 블록 목록">
          {shown.map((block) => (
            <li key={block.id} className="flex flex-col rounded-lg border border-slate-200 bg-white p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <Link
                    to={`/admin/contents/blocks/${block.id}`}
                    className="font-medium text-slate-900 hover:text-blue-700"
                  >
                    {block.name}
                  </Link>
                  <p className="text-xs text-slate-500">
                    {block.type_label} · 버전 {block.version} · 수정{' '}
                    {dayjs(block.updated_at).format('YYYY.MM.DD')}
                  </p>
                  <p className="mt-1 text-sm font-medium text-slate-700">사용 {block.usage.length}곳</p>
                </div>
                <span className="flex items-center">
                  <button
                    type="button"
                    aria-label={`${block.name} 버전 이력`}
                    onClick={() => setHistory(block)}
                    className="rounded p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                  >
                    <History className="h-4 w-4" />
                  </button>
                {canEdit && (
                  <>
                    <button
                      type="button"
                      aria-label={`${block.name} 복제`}
                      onClick={() =>
                        duplicate.mutate(block.id, {
                          onSuccess: (copy) => toast.success(`'${copy.name}'(으)로 복제했어요.`),
                          onError: (err) => toast.error(pickErrorMessage(err, '복제하지 못했어요.')),
                        })
                      }
                      className="rounded p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                    >
                      <Copy className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      aria-label={`${block.name} 이름 바꾸기`}
                      onClick={() => setRenaming(block)}
                      className="rounded p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      aria-label={`${block.name} 지우기`}
                      onClick={() => setDeleting(block)}
                      className="rounded p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </>
                )}
                </span>
              </div>
              {block.usage.length > 0 && (
                <ul className="mt-2 flex flex-wrap gap-2 text-xs" aria-label={`${block.name} 쓰는 곳`}>
                  {block.usage.map((u) => (
                    <li key={u.section_id}>
                      <Link
                        to={adminPagePath(u.page_key, `/sections/${u.section_id}`)}
                        className="rounded bg-slate-100 px-2 py-1 text-slate-600 hover:bg-slate-200"
                      >
                        {u.page_key === 'home' ? '홈' : u.page_key} · {u.label}
                        {!u.is_active && ' (숨김)'}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
              <div className="mt-auto pt-3">
                <Link
                  to={`/admin/contents/blocks/${block.id}`}
                  className="text-sm text-blue-700 hover:underline"
                >
                  {canEdit ? '수정' : '보기'}
                </Link>
              </div>
            </li>
          ))}
        </ul>
      )}

      {creating && <CreateDialog onClose={() => setCreating(false)} />}
      {history && (
        <BlockVersionHistory
          blockId={history.id}
          blockName={history.name}
          usageCount={history.usage.length}
          canEdit={canEdit}
          onClose={() => setHistory(null)}
        />
      )}
      <RenameDialog block={renaming} onClose={() => setRenaming(null)} />
      <DeleteDialog block={deleting} onClose={() => setDeleting(null)} />
    </div>
  )
}

function RenameDialog({ block, onClose }: { block: ContentBlock | null; onClose: () => void }) {
  const rename = useRenameContentBlock()
  const [name, setName] = useState('')
  const [shown, setShown] = useState<string | null>(null)
  if (block && shown !== block.id) {
    setShown(block.id)
    setName(block.name)
  }
  return (
    <Modal open={block !== null} onClose={onClose} title="블록 이름 바꾸기" size="sm">
      {block && (
        <div className="space-y-4">
          <Input label="이름" value={name} maxLength={NAME_MAX} onChange={(e) => setName(e.target.value)} />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={onClose}>
              취소
            </Button>
            <Button
              type="button"
              loading={rename.isPending}
              disabled={!name.trim() || name.trim() === block.name}
              onClick={() =>
                rename.mutate(
                  { id: block.id, name: name.trim() },
                  {
                    onSuccess: () => {
                      toast.success('이름을 바꿨어요.')
                      onClose()
                    },
                    onError: (err) => toast.error(pickErrorMessage(err, '이름을 바꾸지 못했어요.')),
                  }
                )
              }
            >
              저장
            </Button>
          </div>
        </div>
      )}
    </Modal>
  )
}

function DeleteDialog({ block, onClose }: { block: ContentBlock | null; onClose: () => void }) {
  const remove = useDeleteContentBlock()
  const used = (block?.usage.length ?? 0) > 0
  return (
    <Modal open={block !== null} onClose={onClose} title="블록을 지울까요?" size="sm">
      {block && (
        <div className="space-y-4">
          {used ? (
            <p className="rounded-md bg-amber-50 p-3 text-sm text-amber-800" role="note">
              <strong>{block.name}</strong> 블록을 {block.usage.length}곳에서 쓰고 있어요. 각
              섹션에서 [연결 끊고 이 섹션만 고치기]를 먼저 눌러 주세요.
            </p>
          ) : (
            <p className="text-sm text-slate-600">
              <strong className="text-slate-900">{block.name}</strong> 블록을 지워요. 이미 복사해
              넣은 섹션은 그대로예요.
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={onClose}>
              {used ? '닫기' : '취소'}
            </Button>
            {!used && (
              <Button
                type="button"
                variant="danger"
                loading={remove.isPending}
                onClick={() =>
                  remove.mutate(block.id, {
                    onSuccess: () => {
                      toast.success('블록을 지웠어요.')
                      onClose()
                    },
                    onError: (err) => toast.error(pickErrorMessage(err, '블록을 지우지 못했어요.')),
                  })
                }
              >
                지우기
              </Button>
            )}
          </div>
        </div>
      )}
    </Modal>
  )
}

/** 블록 직접 등록 (T-280) — 종류 · 이름을 고르면 시작 문구로 만들고 수정 화면으로 */
function CreateDialog({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate()
  const kinds = useContentBlockKinds().data ?? []
  const create = useCreateContentBlock()
  const [picked, setPicked] = useState('')
  const [name, setName] = useState('')
  const kind = kinds.find((k) => `${k.section_type}:${k.variant ?? ''}` === picked)

  return (
    <Modal open onClose={onClose} title="블록 등록" size="sm">
      <div className="space-y-4">
        <label className="block text-sm">
          <span className="mb-1 block font-medium text-slate-700">종류</span>
          <select
            aria-label="블록 종류"
            value={picked}
            onChange={(e) => {
              setPicked(e.target.value)
              const next = kinds.find((k) => `${k.section_type}:${k.variant ?? ''}` === e.target.value)
              if (next && !name.trim()) setName(next.label.slice(0, NAME_MAX))
            }}
            className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
          >
            <option value="" disabled>
              종류를 골라 주세요
            </option>
            {kinds.map((k) => (
              <option key={`${k.section_type}:${k.variant ?? ''}`} value={`${k.section_type}:${k.variant ?? ''}`}>
                {k.label}
              </option>
            ))}
          </select>
        </label>
        <Input label="이름" value={name} maxLength={NAME_MAX} onChange={(e) => setName(e.target.value)} />
        <p className="text-xs text-slate-500">시작 문구로 만들어져요. 다음 화면에서 내용을 고쳐 주세요.</p>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            취소
          </Button>
          <Button
            type="button"
            loading={create.isPending}
            disabled={!kind || !name.trim()}
            onClick={() =>
              kind &&
              create.mutate(
                { section_type: kind.section_type, variant: kind.variant, name: name.trim() },
                {
                  onSuccess: (block) => {
                    toast.success('블록을 만들었어요.')
                    navigate(`/admin/contents/blocks/${block.id}`)
                  },
                  onError: (err) => toast.error(pickErrorMessage(err, '블록을 만들지 못했어요.')),
                }
              )
            }
          >
            만들기
          </Button>
        </div>
      </div>
    </Modal>
  )
}
