import { useState } from 'react'
import dayjs from 'dayjs'
import { Button, Modal, toast } from '@cms/ui'
import {
  type ContentBlockVersion,
  useContentBlockVersions,
  useRollbackContentBlock,
} from '@/hooks/useContentBlocks'
import { pickErrorMessage } from '@/lib/errorMessages'
import { fieldLabel } from '@/lib/fieldLabels'

const SOURCE_LABEL: Record<ContentBlockVersion['source'], string> = {
  migration: '처음 옮김',
  create: '만듦',
  edit: '블록에서 고침',
  section: '섹션에서 고침',
  rename: '이름 바꿈',
  rollback: '되돌림',
}

const changedText = (changed: string[]) =>
  changed.map((key) => (key === 'name' ? '이름' : fieldLabel(key))).join(', ')

interface BlockVersionHistoryProps {
  blockId: string
  blockName: string
  usageCount: number
  canEdit: boolean
  onClose: () => void
}

/** 공통 블록 버전 (T-280, CM-04 '버전') — 최근부터, 그 버전으로 되돌리기 */
export function BlockVersionHistory({ blockId, blockName, usageCount, canEdit, onClose }: BlockVersionHistoryProps) {
  const { data, isLoading, isError } = useContentBlockVersions(blockId)
  const rollback = useRollbackContentBlock()
  const [confirming, setConfirming] = useState<number | null>(null)

  const run = (version: number) =>
    rollback.mutate(
      { id: blockId, version },
      {
        onSuccess: () => {
          toast.success(`버전 ${version}(으)로 되돌렸어요.`)
          onClose()
        },
        onError: (err) => toast.error(pickErrorMessage(err, '되돌리지 못했어요.')),
      }
    )

  return (
    <Modal open onClose={onClose} title={`버전 이력 — ${blockName}`} size="md">
      {isLoading ? (
        <p className="text-sm text-slate-400">불러오는 중…</p>
      ) : isError || !data ? (
        <p className="text-sm text-rose-600">이력을 불러오지 못했어요.</p>
      ) : (
        <ol className="max-h-[60vh] space-y-2 overflow-y-auto" aria-label="블록 버전">
          {data.map((v) => (
            <li key={v.version} className="rounded-md border border-slate-200 px-3 py-2 text-sm">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-medium text-slate-800">
                    버전 {v.version}
                    <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-normal text-slate-600">
                      {SOURCE_LABEL[v.source] ?? v.source}
                    </span>
                    {v.is_current && <span className="ml-1 text-xs text-indigo-600">지금</span>}
                  </p>
                  <p className="text-xs text-slate-500">
                    {dayjs(v.created_at).format('YYYY-MM-DD HH:mm')}
                    {v.author_email && ` · ${v.author_email}`}
                    {v.name !== blockName && ` · 이름 '${v.name}'`}
                  </p>
                  {v.memo && <p className="mt-0.5 text-xs text-slate-500">{v.memo}</p>}
                  <p className="mt-0.5 text-slate-600">
                    {v.changed.length > 0 ? `바뀐 곳: ${changedText(v.changed)}` : '처음 버전'}
                  </p>
                </div>
                {canEdit && !v.is_current && (
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    loading={rollback.isPending && confirming === v.version}
                    onClick={() => (confirming === v.version ? run(v.version) : setConfirming(v.version))}
                  >
                    {confirming === v.version ? '되돌리기 확인' : '이 버전으로'}
                  </Button>
                )}
              </div>
              {confirming === v.version && (
                <p className="mt-2 rounded bg-amber-50 p-2 text-xs text-amber-800" role="alert">
                  버전 {v.version} 값으로 새로 저장해요.
                  {usageCount > 0 && ` 이 블록을 쓰는 ${usageCount}곳도 함께 바뀌어요.`}
                </p>
              )}
            </li>
          ))}
        </ol>
      )}
    </Modal>
  )
}
