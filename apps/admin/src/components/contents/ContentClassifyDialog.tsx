import { useMemo, useState } from 'react'
import { Button, Modal, toast } from '@cms/ui'
import { TagInput } from '@/components/contents/TagInput'
import {
  type ContentItem,
  flattenCategories,
  useClassifyContentItems,
  useContentCategories,
} from '@/hooks/useContentItems'
import { pickErrorMessage } from '@/lib/errorMessages'

const KEEP = '__keep__'

interface ContentClassifyDialogProps {
  items: ContentItem[]
  tagSuggestions: string[]
  onClose: () => void
  onDone: () => void
}

/**
 * 일괄 분류 (T-279, CM-01) — 고른 콘텐츠의 카테고리 바꾸기 · 태그 더하기 · 빼기.
 * 카테고리는 유형마다 따로라 한 유형만 골랐을 때 바꿀 수 있다.
 */
export function ContentClassifyDialog({ items, tagSuggestions, onClose, onDone }: ContentClassifyDialogProps) {
  const typeIds = [...new Set(items.map((i) => i.type.id))]
  const singleType = typeIds.length === 1 ? typeIds[0] : undefined
  const categories = flattenCategories(useContentCategories(singleType).data ?? [])
  const classify = useClassifyContentItems()
  const [category, setCategory] = useState(KEEP)
  const [addTags, setAddTags] = useState<string[]>([])
  const [removeIds, setRemoveIds] = useState<string[]>([])
  const usedTags = useMemo(() => {
    const seen = new Map<string, string>()
    for (const item of items) for (const t of item.tags) seen.set(t.id, t.name)
    return [...seen].map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name))
  }, [items])

  const changeCategory = category !== KEEP
  const nothing = !changeCategory && addTags.length === 0 && removeIds.length === 0

  const submit = () =>
    classify.mutate(
      {
        ids: items.map((i) => i.id),
        change_category: changeCategory,
        category_id: changeCategory && category ? category : null,
        add_tags: addTags,
        remove_tag_ids: removeIds,
      },
      {
        onSuccess: ({ changed, skipped }) => {
          if (changed) toast.success(`${changed}개를 분류했어요.`)
          else if (!skipped.length) toast.success('바뀐 콘텐츠가 없어요.')
          if (skipped.length) toast.error(`${skipped.length}개는 태그가 20개를 넘게 되어 그대로 뒀어요.`)
          onDone()
        },
        onError: (err) => toast.error(pickErrorMessage(err, '분류하지 못했어요.')),
      }
    )

  return (
    <Modal open onClose={onClose} title={`${items.length}개 분류`} size="md">
      <div className="space-y-4">
        <label className="block text-sm">
          <span className="mb-1 block font-medium text-slate-700">카테고리</span>
          <select
            aria-label="바꿀 카테고리"
            value={category}
            disabled={!singleType}
            onChange={(e) => setCategory(e.target.value)}
            className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm disabled:bg-slate-50"
          >
            <option value={KEEP}>그대로 두기</option>
            <option value="">카테고리 없음</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
          {!singleType && (
            <span className="mt-1 block text-xs text-slate-500">
              카테고리는 유형마다 달라요. 한 유형의 콘텐츠만 고르면 바꿀 수 있어요.
            </span>
          )}
        </label>
        <TagInput label="더할 태그" value={addTags} onChange={setAddTags} suggestions={tagSuggestions} />
        {usedTags.length > 0 && (
          <fieldset>
            <legend className="mb-1 text-sm font-medium text-slate-700">뺄 태그</legend>
            <div className="flex flex-wrap gap-3">
              {usedTags.map((t) => (
                <label key={t.id} className="inline-flex items-center gap-1.5 text-sm text-slate-700">
                  <input
                    type="checkbox"
                    checked={removeIds.includes(t.id)}
                    onChange={() =>
                      setRemoveIds((ids) => (ids.includes(t.id) ? ids.filter((x) => x !== t.id) : [...ids, t.id]))
                    }
                  />
                  #{t.name}
                </label>
              ))}
            </div>
          </fieldset>
        )}
        <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
          <Button type="button" variant="secondary" onClick={onClose}>
            취소
          </Button>
          <Button type="button" disabled={nothing} loading={classify.isPending} onClick={submit}>
            분류하기
          </Button>
        </div>
      </div>
    </Modal>
  )
}
