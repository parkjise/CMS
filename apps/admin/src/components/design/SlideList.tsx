import {
  DndContext,
  type DragEndEvent,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { Copy, Eye, EyeOff, GripVertical, Plus } from 'lucide-react'
import { useDesignSession } from '@/hooks/useDesignSession'
import type { DraftSection } from '@/hooks/usePageDraft'
import { fieldValueOf } from '@/lib/designOps'
import { resolveClientAssetUrl } from '@/lib/previewUrl'
import {
  SLIDE_MAX,
  type SlideItem,
  addSlide,
  duplicateSlide,
  isHidden,
  moveSlide,
  readSlides,
  slideSummary,
  toggleSlide,
  visibleIndex,
} from '@/lib/slideList'
import { useDesignStore } from '@/stores/designStore'
import { Sec } from './elementPanelParts'

interface Props {
  pageId: string
  section: DraftSection
  /** 목록 칸 — slides · hero_photos · gallery */
  field: string
}

/**
 * 장 목록 (T-412c, 기획 16.4) — 작은 그림 · 첫 글, 누르면 판에서 그 장, 복제 · 숨기기 · 추가 · 끌어서 순서.
 * 바꾸면 목록 칸 하나로 저장(⌘Z 한 번). 글 · 사진은 판에서 그 장을 눌러 고친다.
 */
export function SlideList({ pageId, section, field }: Props) {
  const { apply } = useDesignSession(pageId)
  const current = useDesignStore((s) => {
    for (const d of [s.device, 'pc', 'mobile', 'tablet'] as const) {
      const sec = s.boardLayouts[d]?.sections.find((x) => x.id === section.id)
      if (sec?.slides) return sec.slides.current
    }
    return null
  })
  const before = fieldValueOf(section.settings, field)
  const items = readSlides(before.value)
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  )
  const ids = items.map((_, i) => `slide-${i}`)

  const save = (next: SlideItem[] | null, what: string) => {
    if (!next) return
    apply({
      kind: 'fields',
      sectionId: section.id,
      label: `${section.label} · ${what}`,
      before: { [field]: before },
      after: { [field]: { value: JSON.stringify(next), format: 'plain' } },
    })
  }
  const show = (i: number) => {
    const at = visibleIndex(items, i)
    if (at !== null) useDesignStore.getState().requestSlide(section.id, at)
  }
  const onDragEnd = (e: DragEndEvent) => {
    const from = ids.indexOf(String(e.active.id))
    const to = e.over ? ids.indexOf(String(e.over.id)) : -1
    if (from < 0 || to < 0) return
    save(moveSlide(items, from, to), `${from + 1}번 장을 ${to + 1}번째로`)
  }
  const visible = items.filter((x) => !isHidden(x)).length

  return (
    <Sec title={`장 목록 · ${items.length}장`}>
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext items={ids} strategy={verticalListSortingStrategy}>
          <ol className="space-y-1" aria-label="장 목록" data-testid="slide-list">
            {items.map((item, i) => (
              <Row
                key={ids[i]}
                id={ids[i]}
                n={i + 1}
                item={item}
                on={current !== null && visibleIndex(items, i) === current}
                lastVisible={!isHidden(item) && visible <= 1}
                full={items.length >= SLIDE_MAX}
                onShow={() => show(i)}
                onDuplicate={() => save(duplicateSlide(items, i), `${i + 1}번 장 복제`)}
                onToggle={() =>
                  save(
                    toggleSlide(items, i),
                    `${i + 1}번 장 ${isHidden(item) ? '다시 보이기' : '숨기기'}`
                  )
                }
              />
            ))}
          </ol>
        </SortableContext>
      </DndContext>
      <button
        type="button"
        className="fg-btn"
        style={{ marginTop: 6 }}
        disabled={items.length >= SLIDE_MAX}
        title={items.length >= SLIDE_MAX ? `장은 ${SLIDE_MAX}장까지예요` : undefined}
        onClick={() => save(addSlide(items), '장 추가')}
      >
        <Plus size={13} aria-hidden="true" />
        <span>장 추가</span>
      </button>
      <p className="fg-note" style={{ marginTop: 6 }}>
        글 · 사진은 판에서 그 장을 띄워 눌러 고쳐요. 숨긴 장은 홈페이지에 나오지 않아요.
      </p>
    </Sec>
  )
}

interface RowProps {
  id: string
  n: number
  item: SlideItem
  on: boolean
  lastVisible: boolean
  full: boolean
  onShow: () => void
  onDuplicate: () => void
  onToggle: () => void
}

function Row({ id, n, item, on, lastVisible, full, onShow, onDuplicate, onToggle }: RowProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id,
  })
  const { image, text } = slideSummary(item)
  const hidden = isHidden(item)
  return (
    <li
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.6 : 1,
      }}
      className={`flex items-center gap-1.5 rounded-md border px-1 py-1 ${on ? 'border-[#0d99ff] bg-[#e5f4ff]' : 'border-slate-200 bg-white'}`}
      data-hidden={hidden || undefined}
    >
      <button
        type="button"
        className="cursor-grab px-0.5 text-slate-400"
        aria-label={`${n}번 장 끌어서 순서 바꾸기`}
        {...attributes}
        {...listeners}
      >
        <GripVertical size={13} aria-hidden="true" />
      </button>
      <button
        type="button"
        className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
        aria-label={`${n}번 장 보기${hidden ? ' (숨김)' : ''}`}
        aria-pressed={on}
        disabled={hidden}
        onClick={onShow}
        style={hidden ? { opacity: 0.45 } : undefined}
      >
        <span className="h-8 w-12 flex-none overflow-hidden rounded bg-slate-100">
          {image && (
            <img src={resolveClientAssetUrl(image)} alt="" className="h-full w-full object-cover" loading="lazy" />
          )}
        </span>
        <span className="min-w-0 flex-1 truncate text-[11px] text-slate-700">
          <b className="mr-1 tabular-nums text-slate-500">{n}</b>
          {text || '(글 없음)'}
          {hidden && <em className="ml-1 not-italic text-slate-400">숨김</em>}
        </span>
      </button>
      <button
        type="button"
        className="rounded p-1 text-slate-500 hover:bg-slate-100 disabled:opacity-40"
        aria-label={`${n}번 장 복제`}
        disabled={full}
        onClick={onDuplicate}
      >
        <Copy size={13} aria-hidden="true" />
      </button>
      <button
        type="button"
        className="rounded p-1 text-slate-500 hover:bg-slate-100 disabled:opacity-40"
        aria-label={hidden ? `${n}번 장 다시 보이기` : `${n}번 장 숨기기`}
        title={lastVisible ? '보이는 장이 하나는 있어야 해요' : undefined}
        disabled={lastVisible}
        onClick={onToggle}
      >
        {hidden ? <EyeOff size={13} aria-hidden="true" /> : <Eye size={13} aria-hidden="true" />}
      </button>
    </li>
  )
}
