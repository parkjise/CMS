import { useState } from 'react'
import dayjs from 'dayjs'
import { Button, Modal, toast } from '@cms/ui'
import {
  type ContentVersionSource,
  useContentVersion,
  useContentVersions,
  useRollbackContentItem,
} from '@/hooks/useContentItems'
import { pickErrorMessage } from '@/lib/errorMessages'

const SOURCE_LABEL: Record<ContentVersionSource, string> = {
  migration: '처음 옮김',
  save: '저장',
  autosave: '자동저장',
  publish: '공개',
  rollback: '되돌림',
}

interface ContentVersionHistoryProps {
  itemId: string
  title: string
  /** 저장하지 않은 변경이 있으면 되돌리기 전에 알린다 */
  dirty?: boolean
  canEdit: boolean
  onClose: () => void
  onRolledBack?: () => void
}

/** 콘텐츠 버전 이력 (T-279, CM-01 · 02) — 최근부터, 지금 내용과 비교 · 되돌리기 */
export function ContentVersionHistory({
  itemId,
  title,
  dirty = false,
  canEdit,
  onClose,
  onRolledBack,
}: ContentVersionHistoryProps) {
  const { data, isLoading, isError } = useContentVersions(itemId)
  const [picked, setPicked] = useState<number | null>(null)

  return (
    <Modal open onClose={onClose} title={`버전 이력 — ${title}`} size="lg">
      {picked !== null ? (
        <VersionCompare
          itemId={itemId}
          version={picked}
          dirty={dirty}
          canEdit={canEdit}
          onBack={() => setPicked(null)}
          onRolledBack={() => {
            onRolledBack?.()
            onClose()
          }}
        />
      ) : isLoading ? (
        <p className="text-sm text-slate-400">불러오는 중…</p>
      ) : isError || !data ? (
        <p className="text-sm text-rose-600">이력을 불러오지 못했어요.</p>
      ) : (
        <ol className="max-h-[60vh] space-y-2 overflow-y-auto" aria-label="버전 목록">
          {data.versions.map((v) => (
            <li
              key={v.version}
              className="flex flex-wrap items-start justify-between gap-2 rounded-md border border-slate-200 px-3 py-2"
            >
              <div className="min-w-0 text-sm">
                <p className="font-medium text-slate-800">
                  버전 {v.version}
                  <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-normal text-slate-600">
                    {SOURCE_LABEL[v.source] ?? v.source}
                  </span>
                  {v.is_current && <span className="ml-1 text-xs text-indigo-600">지금</span>}
                  {v.is_published && <span className="ml-1 text-xs text-emerald-600">공개 중</span>}
                </p>
                <p className="text-xs text-slate-500">
                  {dayjs(v.created_at).format('YYYY-MM-DD HH:mm')}
                  {v.author_email && ` · ${v.author_email}`}
                </p>
                {v.memo && <p className="mt-0.5 text-xs text-slate-500">{v.memo}</p>}
                <p className="mt-0.5 text-slate-600">
                  {v.changed.length > 0 ? `바뀐 곳: ${v.changed.join(', ')}` : '처음 버전'}
                </p>
              </div>
              {!v.is_current && (
                <Button type="button" size="sm" variant="secondary" onClick={() => setPicked(v.version)}>
                  지금과 비교
                </Button>
              )}
            </li>
          ))}
        </ol>
      )}
    </Modal>
  )
}

interface VersionCompareProps {
  itemId: string
  version: number
  dirty: boolean
  canEdit: boolean
  onBack: () => void
  onRolledBack: () => void
}

function VersionCompare({ itemId, version, dirty, canEdit, onBack, onRolledBack }: VersionCompareProps) {
  const { data, isLoading, isError } = useContentVersion(itemId, version)
  const rollback = useRollbackContentItem()
  const [confirming, setConfirming] = useState(false)

  if (isLoading) return <p className="text-sm text-slate-400">불러오는 중…</p>
  if (isError || !data) return <p className="text-sm text-rose-600">버전을 불러오지 못했어요.</p>

  const run = () =>
    rollback.mutate(
      { id: itemId, version },
      {
        onSuccess: () => {
          toast.success(`버전 ${version}(으)로 되돌렸어요.`)
          onRolledBack()
        },
        onError: (err) => toast.error(pickErrorMessage(err, '되돌리지 못했어요.')),
      }
    )

  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-600">
        버전 {data.version}({SOURCE_LABEL[data.source] ?? data.source},{' '}
        {dayjs(data.created_at).format('MM.DD HH:mm')})과 지금 내용의 다른 곳이에요.
      </p>
      {data.diff.length === 0 ? (
        <p className="text-sm text-slate-500">지금 내용과 같아요.</p>
      ) : (
        <table className="w-full table-fixed text-sm" aria-label="버전 비교">
          <thead>
            <tr className="text-left text-xs text-slate-500">
              <th className="w-24 py-1 font-medium">곳</th>
              <th className="py-1 font-medium">버전 {data.version}</th>
              <th className="py-1 font-medium">지금</th>
            </tr>
          </thead>
          <tbody>
            {data.diff.map((d) => (
              <tr key={d.key} className="border-t border-slate-100 align-top">
                <th scope="row" className="py-2 pr-2 text-left font-medium text-slate-700">
                  {d.label}
                </th>
                <td className="break-words py-2 pr-2 text-rose-700">{d.before || '(비어 있음)'}</td>
                <td className="break-words py-2 text-emerald-700">{d.after || '(비어 있음)'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {data.source === 'autosave' && (
        <p className="text-xs text-slate-500">자동저장 버전은 편집 화면에서 [불러오기]로 가져와요.</p>
      )}
      {confirming && (
        <p className="rounded-md bg-amber-50 p-3 text-sm text-amber-800" role="alert">
          버전 {data.version} 내용으로 새로 저장해요. 공개 중이면 홈페이지에도 바로 보여요.
          {dirty && ' 지금 편집하며 저장하지 않은 내용은 사라져요.'}
        </p>
      )}
      <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
        <Button type="button" variant="secondary" onClick={onBack}>
          목록으로
        </Button>
        {canEdit && data.can_rollback && (
          <Button
            type="button"
            loading={rollback.isPending}
            onClick={() => (confirming ? run() : setConfirming(true))}
          >
            {confirming ? '되돌리기 확인' : '이 버전으로 되돌리기'}
          </Button>
        )}
      </div>
    </div>
  )
}
