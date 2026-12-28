import { useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { ExternalLink, Link2 } from 'lucide-react'
import { toast } from '@cms/ui'
import { useCanEdit } from '@/hooks/useCanEdit'
import { boundItemKey, useBoundItem } from '@/hooks/useBoundItem'
import { useUpdateContentItem } from '@/hooks/useContentItems'
import {
  type BoundItem,
  type BoundItemField,
  boundTarget,
  contentEditPath,
  contentPatch,
  postEditPath,
} from '@/lib/boundItem'
import { pickErrorMessage } from '@/lib/errorMessages'
import { useDesignStore } from '@/stores/designStore'

interface BoundItemPanelProps {
  section: { id: string; bound_keys?: string[] }
}

const LINK = 'inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline'

/**
 * 연결된 칸을 캔버스에서 눌렀을 때 (T-378d, 스튜디오 기획 4장) — 그 항목이 어느 데이터인지.
 * 콘텐츠면 글자 칸을 바로 고친다(콘텐츠 › 그 유형 데이터라 다른 페이지 · 관리자 화면도 같이 바뀜).
 * 게시판 글이면 읽기만 하고 [이 글 고치기 ↗]로 게시판 편집 화면을 새 탭으로.
 */
export function BoundItemPanel({ section }: BoundItemPanelProps) {
  const exactField = useDesignStore((s) => s.exactField)
  const target = boundTarget(section, exactField)
  const query = useBoundItem(section.id, target?.index ?? null)
  if (!target) return null
  if (query.isPending) {
    return (
      <div
        className="h-24 animate-pulse rounded-lg bg-slate-100"
        aria-label="연결 항목 불러오는 중"
      />
    )
  }
  if (query.isError || !query.data) {
    return (
      <p className="rounded-lg bg-slate-50 p-3 text-xs text-slate-600" role="status">
        {pickErrorMessage(
          query.error,
          '연결된 항목을 찾지 못했어요. [데이터 연결] 탭에서 확인해 주세요.'
        )}
      </p>
    )
  }
  return (
    <BoundItemCard
      key={query.data.item_id}
      sectionId={section.id}
      index={target.index}
      slot={target.slot}
      item={query.data}
    />
  )
}

interface CardProps {
  sectionId: string
  index: number
  slot: string
  item: BoundItem
}

function BoundItemCard({ sectionId, index, slot, item }: CardProps) {
  const isPost = item.source_kind === 'board'
  const href = isPost ? postEditPath(item.source_id, item.item_id) : contentEditPath(item.item_id)
  return (
    <section
      aria-label="연결된 데이터"
      className="space-y-3 rounded-lg border border-blue-200 bg-blue-50/40 p-3"
    >
      <div className="space-y-1">
        <p className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
          <Link2 className="h-4 w-4 text-blue-600" aria-hidden />
          {isPost ? '게시판' : '콘텐츠'} › {item.source_name}
        </p>
        <p className="text-xs text-slate-600">
          {isPost
            ? '게시판 글이에요. 제목 · 본문 · 첨부 · 공개 설정은 게시판에서 고쳐요.'
            : '콘텐츠 데이터예요. 여기서 고치면 관리자 화면과 다른 페이지의 같은 항목도 함께 바뀌어요. 추가 · 삭제 · 순서는 콘텐츠에서 해요.'}
        </p>
      </div>
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">
        <dt className="text-slate-500">{isPost ? '제목' : '항목'}</dt>
        <dd className="truncate text-slate-900">{item.title || '(제목 없음)'}</dd>
        {item.published_at && (
          <>
            <dt className="text-slate-500">{isPost ? '작성일' : '공개일'}</dt>
            <dd className="text-slate-900">{item.published_at}</dd>
          </>
        )}
        <dt className="text-slate-500">공개 상태</dt>
        <dd className="text-slate-900">{item.status === 'DRAFT' ? '초안' : '공개'}</dd>
      </dl>
      {!isPost && (
        <div className="space-y-2">
          {item.fields.map((f) => (
            <BoundFieldRow
              key={f.slot}
              sectionId={sectionId}
              index={index}
              item={item}
              field={f}
              focused={f.slot === slot}
            />
          ))}
          {!item.editable && (
            <p className="text-xs text-slate-500">
              번역 페이지라 원문 대신 번역을 보여 줘요. 번역은 콘텐츠 › 번역에서 고쳐요.
            </p>
          )}
        </div>
      )}
      <a className={LINK} href={href} target="_blank" rel="noreferrer">
        {isPost ? '이 글 고치기' : '콘텐츠에서 열기'}
        <ExternalLink className="h-3 w-3" aria-hidden />
      </a>
    </section>
  )
}

interface RowProps {
  sectionId: string
  index: number
  item: BoundItem
  field: BoundItemField
  focused: boolean
}

function BoundFieldRow({ sectionId, index, item, field, focused }: RowProps) {
  const canEdit = useCanEdit()
  const queryClient = useQueryClient()
  const reloadCanvas = useDesignStore((s) => s.reloadCanvas)
  const update = useUpdateContentItem()
  const [draft, setDraft] = useState(field.value)
  useEffect(() => setDraft(field.value), [field.value])
  const id = `bound-${field.slot}`
  const patch = field.editable ? contentPatch(field.field, draft) : null

  const commit = async () => {
    if (!patch || draft === field.value) return
    if (field.field === 'title' && draft.trim() === '') {
      toast.error('제목은 비울 수 없어요.')
      setDraft(field.value)
      return
    }
    try {
      await update.mutateAsync({ id: item.item_id, ...patch })
      toast.success(`'${field.label}' 칸을 콘텐츠에 저장했어요.`)
      await queryClient.invalidateQueries({ queryKey: boundItemKey(sectionId, index) })
      reloadCanvas()
    } catch (error) {
      toast.error(pickErrorMessage(error, '저장하지 못했어요. 잠시 후 다시 시도해 주세요.'))
      setDraft(field.value)
    }
  }

  if (!field.editable) {
    return (
      <div className="text-xs">
        <p className="font-medium text-slate-700">{field.label}</p>
        <p className="truncate text-slate-500">
          {field.value || '(비어 있음)'} · 콘텐츠에서 고쳐요
        </p>
      </div>
    )
  }
  return (
    <label htmlFor={id} className="block text-xs">
      <span className={`mb-1 block font-medium ${focused ? 'text-blue-700' : 'text-slate-700'}`}>
        {field.label}
      </span>
      <input
        id={id}
        autoFocus={focused}
        disabled={!canEdit || update.isPending}
        className="h-8 w-full rounded-md border border-slate-300 bg-white px-2 text-sm focus:border-blue-500 focus:outline-none disabled:bg-slate-50"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault()
            void commit()
          } else if (e.key === 'Escape') setDraft(field.value)
        }}
      />
    </label>
  )
}
