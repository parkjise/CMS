import { useEffect, useMemo, useState } from 'react'
import { Maximize2, Plus, Search, Star } from 'lucide-react'
import { Button, Modal, toast } from '@cms/ui'
import { SectionSketch } from '@/components/content/SectionSketch'
import { useCanEdit } from '@/hooks/useCanEdit'
import { useLibraryInsert } from '@/hooks/useLibraryInsert'
import type { Page } from '@/hooks/usePages'
import type { DraftSection } from '@/hooks/usePageDraft'
import { useSectionLimits } from '@/hooks/useSections'
import {
  FIXED_GROUPS,
  LIBRARY_GROUPS,
  type LibraryGroup,
  type LibraryKind,
  UNDO_MS,
  groupLabel,
  groupOf,
  kindKey,
  loadFavorites,
  matchesQuery,
  saveFavorites,
  sectionKind,
  toggleFavorite,
} from '@/lib/designLibrary'
import { topAncestor } from '@/lib/designTree'
import { sectionTileInfo } from '@/lib/sectionTiles'
import { useAuthStore } from '@/stores/authStore'
import { useDesignStore } from '@/stores/designStore'
import { ChromeLookPicker } from '@/components/design/ChromeLookPicker'
import { LibraryLookSwap } from '@/components/design/LibraryLookSwap'
import { MyDesigns } from '@/components/design/MyDesigns'
import { useTemplates } from '@/hooks/useTemplates'

type Filter = 'all' | 'favorites' | 'mine'

interface LibraryProps {
  page: Page
  sections: DraftSection[]
}

/** 넣을 자리 — 섹션 id 아래, null 맨 위, undefined 맨 아래 */
type Place = string | null | undefined

const topSections = (sections: DraftSection[]) =>
  sections.filter((s) => !s.parent_section_id).sort((a, b) => a.display_order - b.display_order)

const placeLabel = (sections: DraftSection[], place: Place): string =>
  place === undefined
    ? '이 페이지 맨 아래'
    : place === null
      ? '이 페이지 맨 위'
      : `‘${sections.find((s) => s.id === place)?.label ?? '고른 블록'}’ 아래`

/** 라이브러리 화면들이 같이 쓰는 것 — 넣을 수 있는 디자인 · 즐겨찾기 · 넣을 자리 */
function useLibrary({ page, sections }: LibraryProps) {
  const canEdit = useCanEdit()
  const limits = useSectionLimits(page.page_key)
  const tenant = useAuthStore((s) => s.tenantSlug) ?? ''
  const selection = useDesignStore((s) => s.selection)
  const [favorites, setFavorites] = useState<string[]>(() => loadFavorites(tenant))
  const addable = limits.data?.addable_types
  const kinds: LibraryKind[] = useMemo(() => addable ?? [], [addable])
  const counts = useMemo(() => {
    const map = new Map<LibraryGroup, number>()
    for (const k of kinds) map.set(groupOf(k), (map.get(groupOf(k)) ?? 0) + 1)
    return map
  }, [kinds])
  // 이 페이지에서 쓰는 종류 — 초록 점
  const used = useMemo(
    () => new Set(topSections(sections).map((s) => groupOf(sectionKind(s)))),
    [sections]
  )
  const picked = selection.sectionId ? topAncestor(sections, selection.sectionId) : null
  const pickedSection = picked ? sections.find((s) => s.id === picked) : undefined
  // 처음엔 고른 블록의 종류, 없으면 헤더 (기획 3장)
  const startGroup: LibraryGroup = pickedSection ? groupOf(sectionKind(pickedSection)) : 'header'
  const favorite = (key: string) => {
    const next = toggleFavorite(favorites, key)
    setFavorites(next)
    saveFavorites(tenant, next)
  }
  const canAdd = canEdit && Boolean(limits.data?.can_add)
  return {
    kinds,
    counts,
    used,
    favorites,
    favorite,
    startGroup,
    defaultPlace: (picked ?? undefined) as Place,
    canAdd,
    pickedSection,
    reason: canEdit ? (limits.data?.reason ?? null) : '볼 수만 있는 계정이에요.',
    isLoading: limits.isLoading,
  }
}

const visibleKinds = (
  kinds: LibraryKind[],
  group: LibraryGroup,
  filter: Filter,
  query: string,
  favorites: string[]
) => {
  // 검색 · 즐겨찾기는 모든 종류에서 찾는다
  const searching = query.trim() !== '' || filter === 'favorites'
  return kinds.filter((k) => {
    if (filter === 'favorites' && !favorites.includes(kindKey(k))) return false
    if (!searching && groupOf(k) !== group) return false
    return matchesQuery(k, sectionTileInfo(k.section_type, k.variant).description, query)
  })
}

interface ControlsProps {
  filter: Filter
  setFilter: (f: Filter) => void
  query: string
  setQuery: (q: string) => void
  group: LibraryGroup
  setGroup: (g: LibraryGroup) => void
  counts: Map<LibraryGroup, number>
  used: Set<LibraryGroup>
}

const TAB =
  'h-7 flex-1 rounded-md text-xs font-medium aria-pressed:bg-white aria-pressed:text-slate-900 aria-pressed:shadow-sm disabled:opacity-50'

function LibraryControls({
  filter,
  setFilter,
  query,
  setQuery,
  group,
  setGroup,
  counts,
  used,
}: ControlsProps) {
  const countOf = (g: LibraryGroup) => (FIXED_GROUPS.includes(g) ? 1 : (counts.get(g) ?? 0))
  // 헤더 · 푸터와 넣을 수 있는 디자인이 있는 종류만
  const groups = LIBRARY_GROUPS.filter((g) => countOf(g.key) > 0)
  return (
    <div className="space-y-2">
      <div
        className="flex gap-1 rounded-lg bg-[#f0f1f3] p-0.5 text-slate-600"
        role="group"
        aria-label="보기"
      >
        <button
          type="button"
          className={TAB}
          aria-pressed={filter === 'all'}
          onClick={() => setFilter('all')}
        >
          전체
        </button>
        <button
          type="button"
          className={TAB}
          aria-pressed={filter === 'favorites'}
          onClick={() => setFilter('favorites')}
        >
          즐겨찾기
        </button>
        <button
          type="button"
          className={TAB}
          aria-pressed={filter === 'mine'}
          onClick={() => setFilter('mine')}
        >
          내 디자인
        </button>
      </div>
      <label className="relative block">
        <Search
          className="pointer-events-none absolute left-2 top-2 h-4 w-4 text-slate-400"
          aria-hidden
        />
        <input
          type="search"
          aria-label="디자인 검색"
          placeholder="이름으로 찾기 (예: 지도)"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="h-8 w-full rounded-md border border-[#e6e6e6] pl-7 pr-2 text-sm focus:border-[#0d99ff] focus:outline-none"
        />
      </label>
      <label className="block text-xs text-slate-500">
        <span className="sr-only">컴포넌트</span>
        <select
          aria-label="컴포넌트"
          value={group}
          onChange={(e) => setGroup(e.target.value as LibraryGroup)}
          disabled={query.trim() !== '' || filter !== 'all'}
          className="h-8 w-full rounded-md border border-[#e6e6e6] bg-white px-2 text-sm text-slate-900 disabled:bg-slate-50 disabled:text-slate-400"
        >
          {groups.map((g) => (
            <option key={g.key} value={g.key}>
              {used.has(g.key) ? '● ' : ''}
              {g.label} ({countOf(g.key)})
            </option>
          ))}
        </select>
        <span className="mt-1 block">
          <span className="text-emerald-600">●</span> 이 페이지에서 쓰는 종류
        </span>
      </label>
    </div>
  )
}

interface CardProps {
  kind: LibraryKind
  favorite: boolean
  onFavorite: () => void
  onPick: () => void
  /** 두 번 누르면 바로 넣기 (크게 보기) */
  onDouble?: () => void
  hint: string
  disabled: boolean
  selected?: boolean
  large?: boolean
}

function DesignCard({
  kind,
  favorite,
  onFavorite,
  onPick,
  onDouble,
  hint,
  disabled,
  selected,
  large,
}: CardProps) {
  const info = sectionTileInfo(kind.section_type, kind.variant)
  const id = `lib-hint-${kindKey(kind).replace(/[^a-zA-Z0-9-]/g, '-')}${large ? '-lg' : ''}`
  return (
    <div
      className={`group relative rounded-lg border bg-white p-2 ${
        selected
          ? 'border-[#0d99ff] ring-2 ring-[#0d99ff]/30'
          : 'border-[#e6e6e6] hover:border-[#0d99ff]'
      }`}
    >
      <button
        type="button"
        onClick={onPick}
        onDoubleClick={onDouble}
        disabled={disabled}
        title={hint}
        aria-describedby={id}
        aria-pressed={large ? selected : undefined}
        className="block w-full text-left disabled:cursor-not-allowed disabled:opacity-60"
      >
        <div className={large ? '[&>div]:h-24' : ''}>
          <SectionSketch shape={info.shape} />
        </div>
        <b className="mt-1.5 block truncate pr-6 text-[13px] text-slate-900">{kind.label}</b>
        <small className="block truncate text-xs text-slate-500">{info.description}</small>
        <span id={id} className="sr-only">
          {hint}
        </span>
      </button>
      <button
        type="button"
        onClick={onFavorite}
        aria-pressed={favorite}
        aria-label={`${kind.label} 즐겨찾기`}
        className="absolute right-1.5 top-1.5 rounded p-1 text-slate-400 hover:bg-slate-100 aria-pressed:text-amber-500"
      >
        <Star className="h-3.5 w-3.5" fill={favorite ? 'currentColor' : 'none'} aria-hidden />
      </button>
    </div>
  )
}

function FixedGroupNote({ group }: { group: LibraryGroup }) {
  return (
    <p className="rounded-lg bg-[#f5f6f8] p-2.5 text-xs leading-relaxed text-slate-600" role="note">
      지금 쓰는 <b>{groupLabel(group)}</b>는 모든 페이지에 같이 보여요. 글 · 메뉴는 사이트 설정에서
      고쳐요.
    </p>
  )
}

/** 헤더 · 푸터 묶음 (T-388b) — 고를 모양이 있으면 고르기(확인 창), 없으면 안내만 */
function FixedGroup({ group, isCode }: { group: LibraryGroup; isCode: boolean }) {
  const part = group === 'footer' ? 'footer' : 'header'
  return (
    <div className="space-y-3">
      <FixedGroupNote group={group} />
      {isCode && <ChromeLookPicker only={part} />}
    </div>
  )
}

/** 지금 템플릿이 코드형인지 — 모양 고르기는 코드형만 (T-387) */
function useIsCodeTemplate(): boolean {
  const templates = useTemplates()
  const current = templates.data?.templates?.find(
    (t) => t.id === templates.data?.current_template_id
  )
  return current?.renderer === 'code'
}

/** 넣기 + 알림 [되돌리기] 5초 */
function useInsertWithUndo(page: Page) {
  const { insert, undo, busy } = useLibraryInsert(page)
  const add = async (kind: LibraryKind, place: Place) => {
    const fresh = await insert(kind, place)
    if (!fresh) return null
    toast.action(
      `‘${fresh.label}’을(를) 넣었어요.`,
      { label: '되돌리기', onClick: () => void undo(fresh.id) },
      { duration: UNDO_MS }
    )
    return fresh
  }
  return { add, insert, undo, busy }
}

/** 왼쪽 [디자인] 패널 (T-378e) — 고르면 바로 넣기, [크게 보기]는 창으로 */
export function DesignLibraryPanel({ page, sections }: LibraryProps) {
  const lib = useLibrary({ page, sections })
  const { add, busy } = useInsertWithUndo(page)
  const setLibraryOpen = useDesignStore((s) => s.setLibraryOpen)
  const [filter, setFilter] = useState<Filter>('all')
  const [query, setQuery] = useState('')
  const [group, setGroup] = useState<LibraryGroup>(lib.startGroup)
  // 캔버스에서 다른 블록을 고르면 그 종류로
  useEffect(() => setGroup(lib.startGroup), [lib.startGroup])
  const shown = visibleKinds(lib.kinds, group, filter, query, lib.favorites)
  const where = placeLabel(sections, lib.defaultPlace)
  const fixed = filter === 'all' && query.trim() === '' && FIXED_GROUPS.includes(group)
  // 고른 블록과 같은 종류를 볼 때 — 그 블록의 다른 모양 [교체] (T-388b)
  const isCode = useIsCodeTemplate()
  const swap =
    isCode && filter === 'all' && query.trim() === '' && group === lib.startGroup

  return (
    <div className="space-y-3 px-3 pb-3">
      <LibraryControls
        filter={filter}
        setFilter={setFilter}
        query={query}
        setQuery={setQuery}
        group={group}
        setGroup={setGroup}
        counts={lib.counts}
        used={lib.used}
      />
      <button
        type="button"
        onClick={() => setLibraryOpen(true)}
        className="flex h-8 w-full items-center justify-center gap-1.5 rounded-lg border border-[#e6e6e6] text-xs font-medium text-slate-700 hover:bg-[#f7f8fa]"
      >
        <Maximize2 className="h-3.5 w-3.5" aria-hidden />
        크게 보기
      </button>
      {!lib.canAdd && lib.reason && (
        <p className="rounded-lg bg-amber-50 p-2.5 text-xs text-amber-800" role="status">
          {lib.reason}
        </p>
      )}
      {filter === 'mine' ? (
        <MyDesigns
          page={page}
          place={lib.defaultPlace}
          where={where}
          kinds={lib.kinds}
          canAdd={lib.canAdd}
          query={query}
        />
      ) : fixed ? (
        <FixedGroup group={group} isCode={isCode} />
      ) : lib.isLoading ? (
        <div
          className="h-32 animate-pulse rounded-lg bg-slate-100"
          aria-label="디자인 불러오는 중"
        />
      ) : shown.length === 0 ? (
        <p className="rounded-lg bg-[#f5f6f8] p-2.5 text-xs text-slate-600">
          {filter === 'favorites'
            ? '즐겨찾기한 디자인이 없어요. 카드의 ☆ 를 눌러 모아 두세요.'
            : '맞는 디자인이 없어요.'}
        </p>
      ) : (
        <>
          {swap && lib.pickedSection && (
            <LibraryLookSwap
              key={lib.pickedSection.id}
              page={page}
              section={lib.pickedSection}
              addable={lib.kinds}
              canAdd={lib.canAdd}
            />
          )}
          <ul className="grid grid-cols-1 gap-2" aria-label="디자인 목록">
            {shown.map((kind) => (
              <li key={kindKey(kind)}>
                <DesignCard
                  kind={kind}
                  favorite={lib.favorites.includes(kindKey(kind))}
                  onFavorite={() => lib.favorite(kindKey(kind))}
                  onPick={() => void add(kind, lib.defaultPlace)}
                  hint={`눌러서 ${where}에 넣어요`}
                  disabled={!lib.canAdd || busy}
                />
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}

/** [크게 보기] 창 (T-378e) — 큰 카드 · 넣을 자리 · [미리 보기] · [넣기], 두 번 누르면 바로 넣기 */
export function DesignLibraryModal({ page, sections }: LibraryProps) {
  const open = useDesignStore((s) => s.libraryOpen)
  const setLibraryOpen = useDesignStore((s) => s.setLibraryOpen)
  if (!open) return null
  return <LibraryModalBody page={page} sections={sections} onClose={() => setLibraryOpen(false)} />
}

function LibraryModalBody({ page, sections, onClose }: LibraryProps & { onClose: () => void }) {
  const lib = useLibrary({ page, sections })
  const { add, insert, busy } = useInsertWithUndo(page)
  const setLibraryPreview = useDesignStore((s) => s.setLibraryPreview)
  const [filter, setFilter] = useState<Filter>('all')
  const [query, setQuery] = useState('')
  const [group, setGroup] = useState<LibraryGroup>(lib.startGroup)
  const [picked, setPicked] = useState<string | null>(null)
  const [place, setPlace] = useState<Place>(lib.defaultPlace)
  const shown = visibleKinds(lib.kinds, group, filter, query, lib.favorites)
  const pickedKind = lib.kinds.find((k) => kindKey(k) === picked) ?? null
  const fixed = filter === 'all' && query.trim() === '' && FIXED_GROUPS.includes(group)
  const where = placeLabel(sections, place)
  const tops = topSections(sections)
  const placeValue = place === undefined ? '__end' : place === null ? '__top' : place

  const putIn = async (kind: LibraryKind) => {
    if (await add(kind, place)) onClose()
  }
  const preview = async () => {
    if (!pickedKind) return
    const fresh = await insert(pickedKind, place)
    if (!fresh) return
    onClose()
    setLibraryPreview({ sectionId: fresh.id, label: fresh.label })
  }

  return (
    <Modal open onClose={onClose} title="디자인 라이브러리" size="xl">
      <div className="grid gap-4 sm:grid-cols-[13rem_minmax(0,1fr)]">
        <LibraryControls
          filter={filter}
          setFilter={setFilter}
          query={query}
          setQuery={setQuery}
          group={group}
          setGroup={setGroup}
          counts={lib.counts}
          used={lib.used}
        />
        <div className="max-h-[55vh] min-h-48 overflow-y-auto">
          {filter === 'mine' ? (
            <MyDesigns
              large
              page={page}
              place={place}
              where={where}
              kinds={lib.kinds}
              canAdd={lib.canAdd}
              query={query}
              onInserted={onClose}
            />
          ) : fixed ? (
            <FixedGroupNote group={group} />
          ) : shown.length === 0 ? (
            <p className="text-sm text-slate-500">
              {filter === 'favorites' ? '즐겨찾기한 디자인이 없어요.' : '맞는 디자인이 없어요.'}
            </p>
          ) : (
            <ul className="grid grid-cols-2 gap-3" aria-label="디자인 목록 (크게)">
              {shown.map((kind) => (
                <li key={kindKey(kind)}>
                  <DesignCard
                    large
                    kind={kind}
                    selected={picked === kindKey(kind)}
                    favorite={lib.favorites.includes(kindKey(kind))}
                    onFavorite={() => lib.favorite(kindKey(kind))}
                    onPick={() => setPicked(kindKey(kind))}
                    onDouble={() => void putIn(kind)}
                    hint={`골라서 ${where}에 넣어요 (두 번 누르면 바로)`}
                    disabled={!lib.canAdd || busy}
                  />
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
        <label className="flex items-center gap-2 text-sm text-slate-700">
          넣을 자리
          <select
            value={placeValue}
            onChange={(e) => {
              const v = e.target.value
              setPlace(v === '__end' ? undefined : v === '__top' ? null : v)
            }}
            className="h-8 rounded-md border border-slate-300 bg-white px-2 text-sm"
          >
            <option value="__top">맨 위</option>
            {tops.map((s) => (
              <option key={s.id} value={s.id}>
                ‘{s.label}’ 아래
              </option>
            ))}
            <option value="__end">맨 아래</option>
          </select>
        </label>
        <span className="flex-1" />
        <Button
          variant="secondary"
          onClick={() => void preview()}
          disabled={!pickedKind || !lib.canAdd || busy}
        >
          미리 보기
        </Button>
        <Button
          onClick={() => pickedKind && void putIn(pickedKind)}
          disabled={!pickedKind || !lib.canAdd || busy}
        >
          <Plus className="mr-1 h-4 w-4" aria-hidden />
          넣기
        </Button>
      </div>
    </Modal>
  )
}

/**
 * [미리 보기] 뒤 캔버스 위 띠 (T-378e) — 블록은 이미 초안에 들어가 있다(실제 글 · 사진 · 휴대폰 보기 그대로).
 * [넣기]는 그대로 두고, [취소]는 빼고, [다른 것 보기]는 빼고 라이브러리를 다시 연다.
 */
export function LibraryPreviewBar({ page }: { page: Page }) {
  const preview = useDesignStore((s) => s.libraryPreview)
  const setLibraryPreview = useDesignStore((s) => s.setLibraryPreview)
  const setLibraryOpen = useDesignStore((s) => s.setLibraryOpen)
  const { undo, busy } = useLibraryInsert(page)
  if (!preview) return null
  const drop = async (reopen: boolean) => {
    if (!(await undo(preview.sectionId))) return
    setLibraryPreview(null)
    if (reopen) setLibraryOpen(true)
  }
  return (
    <div
      role="region"
      aria-label="디자인 미리 보기"
      className="fixed bottom-24 left-1/2 z-40 flex -translate-x-1/2 items-center gap-2 rounded-xl border border-[#e6e6e6] bg-white px-4 py-2.5 text-sm shadow-lg"
    >
      <span className="text-slate-700">
        <b className="text-slate-900">‘{preview.label}’</b> 이걸로 할까요?
      </span>
      <Button size="sm" variant="secondary" disabled={busy} onClick={() => void drop(true)}>
        다른 것 보기
      </Button>
      <Button size="sm" variant="secondary" disabled={busy} onClick={() => void drop(false)}>
        취소
      </Button>
      <Button
        size="sm"
        disabled={busy}
        onClick={() => {
          setLibraryPreview(null)
          toast.success(`‘${preview.label}’을(를) 넣었어요.`)
        }}
      >
        넣기
      </Button>
    </div>
  )
}
