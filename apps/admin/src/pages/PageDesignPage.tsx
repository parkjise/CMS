import { rememberLastPage } from '@/lib/pageKey'
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { ArrowLeft } from 'lucide-react'
import { CanvasEditDialogs } from '@/components/design/CanvasEditDialogs'
import { ShortcutsDialog } from '@/components/design/ShortcutsDialog'
import { CanvasFrame } from '@/components/design/CanvasFrame'
import { DesignToolbar } from '@/components/design/DesignToolbar'
import { InspectorPanel } from '@/components/design/InspectorPanel'
import { ReviewBar } from '@/components/design/ReviewNotice'
import { LeaveGuard } from '@/components/design/LeaveGuard'
import { SectionDialogs } from '@/components/design/SectionDialogs'
import { DesignLibraryModal, LibraryPreviewBar } from '@/components/design/DesignLibrary'
import { StudioLeft } from '@/components/design/StudioLeft'
import { StudioPreview } from '@/components/design/StudioPreview'
import { useAutosave } from '@/hooks/useDesignSession'
import { useDesignKeyboard } from '@/hooks/useDesignKeyboard'
import type { Page } from '@/hooks/usePages'
import type { DraftSection } from '@/hooks/usePageDraft'
import { useDesignSessionStore } from '@/stores/designSessionStore'
import { HOME_PAGE, usePages } from '@/hooks/usePages'
import { usePageDraft } from '@/hooks/usePageDraft'
import { useDesignStore } from '@/stores/designStore'

/** 좁은 화면(1024px 미만)에서 한 번에 한 칸만 — 구조 · 화면 · 속성 (T-328, QA 2026-12-16) */
type Pane = 'tree' | 'canvas' | 'inspector'
const PANES: { key: Pane; label: string }[] = [
  { key: 'tree', label: '구조' },
  { key: 'canvas', label: '화면' },
  { key: 'inspector', label: '속성' },
]
const paneClass = (active: boolean) => `${active ? 'block' : 'hidden'} min-h-0 lg:block`

/**
 * 디자인 스튜디오 (T-269 → T-376, 스튜디오 기획 3장 · 목업 `docs/mockups/studio.html`) — 전체 화면 3단.
 * 상단바 / 좌 세로 메뉴 7개 + 패널(T-377) · 중앙 캔버스(실제 홈페이지, 확대 · 이동 · 나란히, 아래 도구 막대) ·
 * 우 [페이지][디자인], 세 곳이 같은 선택을 본다. [미리보기]를 누르면 화면 전체가 미리보기로 바뀐다.
 */
export function PageDesignPage() {
  const { pageKey = HOME_PAGE } = useParams<{ pageKey: string }>()
  // 하위 메뉴 [디자인 편집] · [버전 관리] · [발행 이력]이 이 페이지로 연다 (T-338)
  useEffect(() => rememberLastPage(pageKey), [pageKey])
  const pages = usePages()
  const page = pages.data?.pages.find((p) => p.page_key === pageKey)
  const draft = usePageDraft(page?.id)
  const reset = useDesignStore((s) => s.reset)
  const resetSession = useDesignSessionStore((s) => s.reset)
  const previewing = useDesignStore((s) => s.previewing)
  useAutosave(page?.id)
  const [pane, setPane] = useState<Pane>('canvas')
  // 좁은 화면에서 섹션을 고르면 바로 속성 칸으로
  const selectedId = useDesignStore((s) => s.selection.sectionId)
  useEffect(() => {
    if (selectedId) setPane((p) => (p === 'tree' ? 'inspector' : p))
  }, [selectedId])

  // 다른 페이지를 열면 선택 · 기기 · 변경 기록을 처음으로
  useEffect(() => {
    reset()
    resetSession()
  }, [reset, resetSession, page?.id])
  // 스튜디오를 나가면 페이지 설정 창도 닫는다 (페이지끼리 옮길 때는 그대로, T-405c)
  useEffect(() => () => useDesignStore.setState({ pageSettingsFor: null }), [])

  const notFound = (pages.data && !page) || draft.isError
  return (
    // studio-root: 스크롤 막대를 얇게, 마우스를 올린 곳만 (T-405c, studioPanels.css)
    <div className="studio-root fixed inset-0 z-40 flex flex-col bg-white text-slate-900">
      {notFound ? (
        <div className="m-auto max-w-sm space-y-3 text-center text-sm text-slate-600">
          <p>페이지를 찾을 수 없어요. 지웠거나 주소가 바뀌었을 수 있어요.</p>
          <Link to="/admin/pages" className="inline-flex items-center gap-1 font-medium text-blue-600">
            <ArrowLeft className="h-4 w-4" aria-hidden /> 페이지 목록
          </Link>
        </div>
      ) : !page || !draft.data ? (
        <div className="m-auto h-8 w-8 animate-spin rounded-full border-2 border-slate-300 border-t-blue-600" aria-label="불러오는 중" />
      ) : (
        <>
          <DesignToolbar page={page} version={draft.data.version} />
          <ReviewBar sections={draft.data.sections} />
          <div role="tablist" aria-label="편집 칸" className="flex shrink-0 border-b border-slate-200 lg:hidden">
            {PANES.map(({ key, label }) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={pane === key}
                onClick={() => setPane(key)}
                className={`flex-1 border-b-2 py-2 text-sm font-medium ${
                  pane === key ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="grid min-h-0 flex-1 grid-cols-1 bg-[#f0f0f0] lg:grid-cols-[auto_minmax(0,1fr)_22rem]">
            <div className={`${paneClass(pane === 'tree')} bg-white`}>
              <StudioLeft page={page} sections={draft.data.sections} />
            </div>
            <main className={paneClass(pane === 'canvas')}>
              <CanvasFrame
                pageId={page.id}
                pageKey={page.page_key}
                pageTitle={page.title}
                sections={draft.data.sections}
              />
            </main>
            <div className={`${paneClass(pane === 'inspector')} bg-white lg:border-l lg:border-[#e6e6e6]`}>
              <InspectorPanel page={page} sections={draft.data.sections} />
            </div>
          </div>
          <CanvasEditDialogs pageId={page.id} sections={draft.data.sections} />
          <ShortcutsDialog />
          <SectionDialogs page={page} sections={draft.data.sections} />
          <DesignLibraryModal page={page} sections={draft.data.sections} />
          <LibraryPreviewBar page={page} />
          {previewing && <StudioPreview page={page} />}
          <DesignShortcuts page={page} sections={draft.data.sections} />
          <LeaveGuard pageId={page.id} />
        </>
      )}
    </div>
  )
}

/** 단축키 — 초안을 읽은 뒤에만 */
function DesignShortcuts({ page, sections }: { page: Page; sections: DraftSection[] }) {
  useDesignKeyboard(page.id, page.page_key, sections)
  return null
}
