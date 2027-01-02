import { SAVED_DRAFT } from '@/lib/publishStatus'
import { parseCardField } from '@/lib/cardGroup'
import { ReviewBox } from '@/components/design/ReviewNotice'
import type { FloatingKey } from '@cms/types'
import { FloatingInspector } from '@/components/design/FloatingInspector'
import { PopupInspector } from '@/components/design/PopupInspector'
import { popupIdOf } from '@/lib/floatingStudio'
import { useCallback, useEffect, useRef, useState } from 'react'
import { EyeOff, Layers, SlidersHorizontal } from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from '@cms/ui'
import { getFormForType } from '@/components/content/forms'
import { preserveRichText } from '@/components/content/forms/utils'
import { ReadOnlyFieldset } from '@/components/layout/ReadOnlyFieldset'
import { UnsavedFormDialog } from '@/components/layout/UnsavedFormDialog'
import { MobileSettingsForm } from '@/components/content/forms/MobileSettingsForm'
import { sectionTypeLabel } from '@/lib/sectionTypeLabels'
import { useDirtyCapture } from '@/hooks/useDirtyCapture'
import type { Page } from '@/hooks/usePages'
import { type DraftSection, pageDraftKey } from '@/hooks/usePageDraft'
import { type SettingUpdate, useSection, useUpdateSection } from '@/hooks/useSection'
import { useDesignSession } from '@/hooks/useDesignSession'
import { fieldValueOf } from '@/lib/designOps'
import { useTemplates } from '@/hooks/useTemplates'
import { SectionBlockBar } from '@/components/contents/SectionBlockBar'
import { useSharedBlockConfirm } from '@/components/contents/SharedBlockConfirm'
import { DataConnectionPanel } from '@/components/design/DataConnectionPanel'
import { StyleControls } from '@/components/design/StyleControls'
import { useSelectedElement } from '@/hooks/useSelectedElement'
import { LookPicker } from '@/components/design/LookPicker'
import { SavedStylesPanel } from './SavedStylesPanel'
import { PageMotionSec } from './PageMotionSec'
import { SceneEditor } from './SceneEditor'
import { ChromeLookPicker } from '@/components/design/ChromeLookPicker'
import { ChromeArea } from '@/components/design/ChromeArea'
import { SaveDesignButton } from '@/components/design/SaveDesignButton'
import { BoundItemPanel } from '@/components/design/BoundItemPanel'
import { BoardPostsNotice } from '@/components/design/BoardPostsNotice'
import { pathLabel } from '@/lib/fieldPath'
import { type InspectorTab, type PendingMove, useDesignStore } from '@/stores/designStore'

interface InspectorPanelProps {
  page: Page
  sections: DraftSection[]
}

/** [디자인] 안 작은 탭 — 위 [디자인] 탭과 이름이 겹치지 않게 '모양' (T-376) */
const TABS: { key: InspectorTab; label: string }[] = [
  { key: 'content', label: '내용' },
  { key: 'design', label: '모양' },
  { key: 'data', label: '데이터 연결' },
]

/**
 * 스튜디오 오른쪽 패널 (T-269 → T-376, 스튜디오 기획 3장 · 목업) — 위 [페이지] [디자인] 탭.
 * 아무것도 고르지 않으면 [페이지](이름 · 주소 · 메뉴 · 공개 범위 · 검색 노출을 바로 고친다, T-377),
 * 블록을 고르면 [디자인]으로 — 안에서 [내용](기존 섹션 폼, 저장하면 캔버스를 다시 그린다) ·
 * [모양](PM-04, V3-08) · [데이터 연결](PM-05, T-282).
 */
export function InspectorPanel({ page, sections }: InspectorPanelProps) {
  const tab = useDesignStore((s) => s.tab)
  const setTab = useDesignStore((s) => s.setTab)
  const exactField = useDesignStore((s) => s.exactField)
  const selection = useDesignStore((s) => s.selection)
  const section = sections.find((s) => s.id === selection.sectionId)
  const templates = useTemplates()
  const current = templates.data?.templates.find(
    (t) => t.id === templates.data?.current_template_id
  )
  const isCodeTemplate = current?.renderer === 'code'
  const pageView = !section
  const floatingTarget = useDesignStore((s) => s.floatingTarget)
  const chromePart = useDesignStore((s) => s.chromePart)
  // 요소 하나를 골랐으면 디자인 탭은 그 요소 칸만 (T-406b)
  const element = useSelectedElement(section)
  // 카드 묶음 · 카드 하나(T-411b)를 고르면 블록 모양 고르기는 숨긴다
  const cardPicked = parseCardField(useDesignStore((st) => st.exactField)) !== null

  // 공통 영역 판 (T-413c) — 헤더 · 푸터 · 떠 있는 버튼
  if (chromePart) {
    return (
      <aside aria-label="속성" className="flex h-full flex-col bg-white">
        <ChromeArea />
      </aside>
    )
  }

  // 떠 있는 요소를 골랐으면 그 설정 (T-380c)
  if (floatingTarget) {
    return (
      <aside aria-label="속성" className="flex h-full flex-col bg-white">
        {popupIdOf(floatingTarget) ? (
          <PopupInspector key={floatingTarget} popupId={popupIdOf(floatingTarget) as string} />
        ) : (
          <FloatingInspector floatingKey={floatingTarget as FloatingKey} pageKey={page.page_key} pageTitle={page.title} />
        )}
      </aside>
    )
  }

  return (
    <aside aria-label="속성" className="flex h-full flex-col bg-white">
      {/* 스크롤 장면 편집기 창 (T-415b) — 섹션 칸 · 페이지 전체 움직임 칸에서 연다 */}
      <SceneEditor page={page} sections={sections} />
      {/* 오른쪽은 디자인만 (T-405c, 목업) — 페이지 설정은 왼쪽 [페이지] ⚙ 창으로 옮겼다 */}
      <div className="flex h-11 shrink-0 items-center border-b border-[#e6e6e6] px-3">
        <h2 className="inline-flex h-[30px] items-center gap-1.5 rounded-[7px] bg-[#f0f1f4] px-2.5 text-[13px] font-semibold text-slate-900">
          <SlidersHorizontal className="h-4 w-4" aria-hidden />
          디자인
        </h2>
      </div>
      <div id="right-panel" className="flex min-h-0 flex-1 flex-col">
        {pageView ? (
          <div className="min-h-0 flex-1 overflow-y-auto">
            <div className="flex items-center gap-2.5 border-b border-[#e6e6e6] px-4 py-3">
              <span className="grid h-6 w-6 place-items-center rounded-md bg-[#f5f5f5] text-[#8c8c8c]">
                <Layers className="h-3.5 w-3.5" aria-hidden />
              </span>
              <span className="min-w-0">
                <b className="block truncate text-xs font-semibold text-[#1e1e1e]">{page.title}</b>
                <small className="block text-[11px] text-[#8c8c8c]">고른 것이 없어요</small>
              </span>
            </div>
            <div className="space-y-1.5 border-b border-[#e6e6e6] px-4 py-3 text-[11px] leading-relaxed text-[#8c8c8c]">
              <p>판이나 왼쪽 레이어에서 섹션을 고르면 여기에 그 섹션의 디자인이 나와요.</p>
              <p>
                페이지 이름 · 주소 · 검색 결과 모습 · 접근 권한은 왼쪽 <b className="text-[#5c5c5c]">[페이지]</b>{' '}
                목록의 ⚙ 에서 바꿔요.
              </p>
            </div>
            {/* 페이지 전체 움직임 (T-415b) — 코드형 템플릿만 (홈페이지가 코드형에서 그린다) */}
            {isCodeTemplate && <PageMotionSec key={`motion-${page.id}`} pageId={page.id} />}
            {/* 저장한 스타일 (T-414b) — 코드형 템플릿만 (홈페이지가 코드형에서 그린다) */}
            {isCodeTemplate && <SavedStylesPanel />}
            {isCodeTemplate && (
              // 헤더 · 푸터 고르기 자체의 위 여백 · 선은 빼고 이 칸에 맞춘다
              <div className="p-4 [&>section]:mt-0 [&>section]:border-t-0 [&>section]:pt-0">
                <ChromeLookPicker />
              </div>
            )}
          </div>
        ) : (
          section && (
            <>
              <ReviewBox key={`review-${section.id}`} pageId={page.id} section={section} />
              <div
                role="tablist"
                aria-label="속성"
                className="mx-3 mt-3 flex shrink-0 gap-0.5 rounded-md bg-[#f5f5f5] p-0.5"
              >
                {TABS.map(({ key, label }) => (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    id={`inspector-tab-${key}`}
                    aria-selected={tab === key}
                    aria-controls="inspector-panel"
                    onClick={() => setTab(key)}
                    className={`h-7 flex-1 whitespace-nowrap rounded px-2 text-xs font-medium ${
                      tab === key
                        ? 'bg-white text-slate-900 shadow-[0_0_0_1px_rgba(0,0,0,0.06),0_1px_2px_rgba(0,0,0,0.1)]'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div
                role="tabpanel"
                id="inspector-panel"
                aria-labelledby={`inspector-tab-${tab}`}
                className="min-h-0 flex-1 overflow-y-auto p-4"
              >
                {tab === 'content' && (
                  <SectionContent
                    key={section.id}
                    section={section}
                    field={
                      // 목록 안 칸까지 (slides.1.copy_primary) — 캔버스에서 고른 그 칸으로 찾아간다
                      exactField && selection.field && exactField.startsWith(`${selection.field}.`)
                        ? exactField
                        : selection.field
                    }
                    pageId={page.id}
                  />
                )}
                {tab === 'design' && (
                  <div className="space-y-4">
                    {isCodeTemplate && !element && !cardPicked && (
                      <LookPicker key={`look-${section.id}`} pageId={page.id} section={section} />
                    )}
                    <StyleControls
                      key={section.id}
                      pageId={page.id}
                      section={section}
                      renderer={isCodeTemplate ? 'code' : 'theme'}
                    />
                    {!element && <SaveDesignButton key={`save-${section.id}`} pageId={page.id} section={section} />}
                  </div>
                )}
                {tab === 'data' && (
                  <DataConnectionPanel key={section.id} pageId={page.id} section={section} />
                )}
              </div>
            </>
          )
        )}
      </div>
    </aside>
  )
}

interface SectionContentProps {
  section: DraftSection
  field: string | null
  pageId: string
}

/** 설정 값이 바뀌었는지 알아보는 짧은 열쇠 */
const settingsKey = (settings: { field_key: string; field_value: string | null }[]): string => {
  let hash = 0
  for (const ch of settings.map((s) => `${s.field_key}=${s.field_value ?? ''}`).join('\u0000')) {
    hash = (hash * 31 + ch.charCodeAt(0)) | 0
  }
  return String(hash)
}

const escapeCss = (value: string) =>
  typeof CSS !== 'undefined' && CSS.escape ? CSS.escape(value) : value.replace(/[^\w-]/g, '')

/** 고른 섹션의 콘텐츠 폼 — 섹션 편집 화면(AD-02)과 같은 폼 · 같은 저장 */
function SectionContent({ section, field, pageId }: SectionContentProps) {
  const queryClient = useQueryClient()
  const reloadCanvas = useDesignStore((s) => s.reloadCanvas)
  const sectionQuery = useSection(section.id)
  const update = useUpdateSection(section.id)
  const shared = useSharedBlockConfirm({ id: section.id, block_id: sectionQuery.data?.block_id })
  const { apply, flush } = useDesignSession(pageId)
  const formRef = useRef<HTMLDivElement>(null)
  // 입력칸을 고친 채 다른 섹션 · 탭으로 가려 하면 묻는다 (T-328, QA 2026-12-16)
  const setFormDirty = useDesignStore((s) => s.setFormDirty)
  const pendingMove = useDesignStore((s) => s.pendingMove)
  const confirmMove = useDesignStore((s) => s.confirmMove)
  const cancelMove = useDesignStore((s) => s.cancelMove)
  const forSettings = Boolean(pendingMove && 'pageSettingsFor' in pendingMove)
  const moveAfterSave = useRef<PendingMove | null>(null)
  const submitting = useRef(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const markDirty = useCallback(() => setFormDirty(true), [setFormDirty])
  const dirtyHandlers = useDirtyCapture(markDirty)

  // 이 섹션 폼이 닫히면(이동 확정 · 삭제) 고친 표시도 지운다
  useEffect(() => () => setFormDirty(false), [setFormDirty])

  const saveThenMove = () => {
    const form = formRef.current?.querySelector('form')
    if (!form) {
      cancelMove()
      return
    }
    const target = pendingMove
    moveAfterSave.current = target
    cancelMove()
    form.requestSubmit()
    // 입력 검사에 걸려 제출되지 않았으면 다음 [저장]이 엉뚱하게 이동하지 않게
    window.setTimeout(() => {
      if (!submitting.current && moveAfterSave.current === target) moveAfterSave.current = null
    }, 0)
  }

  // 고른 위젯 칸으로 — 폼마다 칸 이름이 달라 찾을 수 있을 때만
  useEffect(() => {
    if (!field || !sectionQuery.data) return
    // 목록 안 칸(slides.1.copy_primary)이면 그 칸 → 그 항목 → 목록 순서로 찾는다
    const parts = field.split('.')
    let target: HTMLElement | null = null
    for (let n = parts.length; n > 0 && !target; n -= 1) {
      const key = escapeCss(parts.slice(0, n).join('.'))
      target =
        formRef.current?.querySelector<HTMLElement>(
          `[name="${key}"], #${key}, [data-field="${key}"]`
        ) ?? null
    }
    if (!target) return
    target.scrollIntoView?.({ block: 'center' })
    // 입력칸으로 커서를 옮기지 않는다 — 캔버스에서 두 번 눌러 고치거나 끄는 중에
    // 키보드가 오른쪽 칸으로 빠지면 친 글자가 엉뚱한 칸에 들어간다
    // 어느 칸인지 잠깐 표시
    target.classList.add('ring-2', 'ring-blue-400', 'rounded-md')
    const timer = window.setTimeout(
      () => target?.classList.remove('ring-2', 'ring-blue-400', 'rounded-md'),
      1600
    )
    return () => window.clearTimeout(timer)
  }, [field, sectionQuery.data])

  const handleSubmit = async (settings: SettingUpdate[]) => {
    submitting.current = true
    try {
      await save(settings)
    } finally {
      submitting.current = false
      moveAfterSave.current = null
    }
  }

  const save = async (settings: SettingUpdate[]) => {
    const original = sectionQuery.data?.settings ?? []
    // 캔버스에서 고친 값이 아직 저장 전이면 먼저 — 폼 저장 뒤에 덮어쓰지 않게 (T-271)
    if (!(await flush())) {
      toast.error('저장하지 못한 변경이 있어요. 상태 줄에서 다시 시도한 뒤 저장해 주세요.')
      return
    }
    const payload = preserveRichText(original, settings)
    // 공통 블록을 다른 곳에서도 쓰면 "N곳에 영향" 확인 (T-283)
    if (!(await shared.confirm())) return
    try {
      await update.mutateAsync({ settings: payload })
      toast.success(SAVED_DRAFT)
      setFormDirty(false)
      // 이미 저장된 변경 — 되돌리기 기록에만 (T-271)
      apply(
        {
          kind: 'fields',
          sectionId: section.id,
          label: `${section.label} 폼 저장`,
          before: Object.fromEntries(
            payload.map((s) => [s.field_key, fieldValueOf(original, s.field_key)])
          ),
          after: Object.fromEntries(
            payload.map((s) => [
              s.field_key,
              {
                value: s.field_value ?? '',
                format: s.value_type === 'RICH_TEXT' ? 'rich' : 'plain',
              },
            ])
          ),
        },
        { persisted: true }
      )
      await queryClient.invalidateQueries({ queryKey: pageDraftKey(pageId) })
      reloadCanvas()
      // [저장하고 이동]으로 저장했으면 기다리던 곳으로
      const next = moveAfterSave.current
      moveAfterSave.current = null
      if (next) useDesignStore.setState((s) => ({ ...next, contentDirty: false, formDirty: s.settingsDirty }))
    } catch {
      toast.error('저장에 실패했습니다. 잠시 후 다시 시도해주세요.')
    }
  }

  if (sectionQuery.isLoading) {
    return <div className="h-64 animate-pulse rounded-lg bg-slate-100" aria-label="불러오는 중" />
  }
  if (sectionQuery.isError || !sectionQuery.data) {
    return <p className="text-sm text-rose-600">섹션을 불러올 수 없습니다.</p>
  }

  const Form = getFormForType(section.section_type, section.settings)
  return (
    <div className="space-y-4">
      <div>
        <p className="font-semibold text-slate-900">{section.label}</p>
        {/* 내부 코드(HERO_BANNER) 대신 한글 종류 이름 (T-328) */}
        <p className="text-xs text-slate-500">{sectionTypeLabel(section.section_type)}</p>
        {field && (
          <p className="mt-2 inline-block rounded bg-blue-50 px-2 py-0.5 text-xs text-blue-700">
            선택한 요소: {pathLabel(field)}
          </p>
        )}
      </div>
      {!section.is_active && (
        <p className="flex items-center gap-1.5 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
          <EyeOff className="h-4 w-4 shrink-0" aria-hidden />
          숨긴 섹션이라 화면에는 보이지 않아요.
        </p>
      )}
      <SectionBlockBar section={sectionQuery.data} />
      {/* 연결된 칸 · 게시판 글은 원본 데이터 (T-378d) */}
      <BoundItemPanel section={sectionQuery.data} />
      <BoardPostsNotice section={sectionQuery.data} />
      {shared.dialog}
      {/* 속성 패널 안 폼은 저장 버튼을 제자리에 — 화면 아래 고정 막대로 옮기지 않는다 (T-337) */}
      <div ref={formRef} {...dirtyHandlers} data-save-bar-inline>
        <ReadOnlyFieldset>
          <Form
            // 캔버스 · 되돌리기로 서버 값이 바뀌면 폼을 새 값으로 다시 연다 — 예전 값으로 덮어쓰지 않게 (T-271)
            key={settingsKey(sectionQuery.data.settings)}
            section={sectionQuery.data}
            isSaving={update.isPending}
            onSubmit={handleSubmit}
          />
          {/* 휴대폰 설정 — 섹션 편집의 [모바일 설정] 탭과 같은 스위치 (T-328) */}
          <details
            className="mt-6 rounded-lg border border-slate-200 p-3"
            onToggle={(e) => setMobileOpen(e.currentTarget.open)}
          >
            <summary className="cursor-pointer text-sm font-medium text-slate-700">휴대폰 설정</summary>
            {mobileOpen && (
              <div className="mt-3">
                <MobileSettingsForm
                  key={settingsKey(sectionQuery.data.settings)}
                  section={sectionQuery.data}
                  isSaving={update.isPending}
                  onSubmit={handleSubmit}
                />
              </div>
            )}
          </details>
        </ReadOnlyFieldset>
      </div>
      <UnsavedFormDialog
        // 페이지 설정 창만 고친 채면 그 창이 묻는다 (T-405c)
        open={Boolean(pendingMove) && !forSettings}
        target={pendingMove?.tab ? '다른 탭으로' : '다른 섹션으로'}
        onStay={cancelMove}
        onDiscard={confirmMove}
        onSave={saveThenMove}
      />
    </div>
  )
}
