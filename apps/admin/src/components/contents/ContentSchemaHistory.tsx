import dayjs from 'dayjs'
import { Modal } from '@cms/ui'
import { useContentSchemas } from '@/hooks/useContentTypes'
import { changeText } from '@/lib/contentSchema'

interface ContentSchemaHistoryProps {
  typeId: string
  onClose: () => void
}

/** 칸 구성 버전 이력 (T-278, CM-03 '스키마 버전') — 최근 버전부터, 앞 버전과 달라진 점 */
export function ContentSchemaHistory({ typeId, onClose }: ContentSchemaHistoryProps) {
  const { data, isLoading, isError } = useContentSchemas(typeId)
  return (
    <Modal open onClose={onClose} title="칸 구성 이력" size="md">
      {isLoading ? (
        <p className="text-sm text-slate-400">불러오는 중…</p>
      ) : isError || !data ? (
        <p className="text-sm text-rose-600">이력을 불러오지 못했어요.</p>
      ) : (
        <ol className="space-y-3" aria-label="칸 구성 버전">
          {data.versions.map((v) => (
            <li key={v.version} className="rounded-md border border-slate-200 px-3 py-2">
              <p className="text-sm font-medium text-slate-800">
                버전 {v.version}
                {v.version === data.current && <span className="ml-2 text-xs text-indigo-600">지금</span>}
              </p>
              <p className="text-xs text-slate-500">
                {dayjs(v.created_at).format('YYYY-MM-DD HH:mm')}
                {v.author_email && ` · ${v.author_email}`} · 칸 {v.field_count}개
              </p>
              {v.changes.length > 0 ? (
                <ul className="mt-1 list-disc pl-5 text-sm text-slate-600">
                  {v.changes.map((c, i) => (
                    <li key={`${c.kind}-${c.field_key}-${i}`}>{changeText(c)}</li>
                  ))}
                </ul>
              ) : (
                <p className="mt-1 text-sm text-slate-400">처음 버전</p>
              )}
            </li>
          ))}
        </ol>
      )}
    </Modal>
  )
}
