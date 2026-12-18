import { SAVED_DRAFT } from '@/lib/publishStatus'
import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { EyeOff } from 'lucide-react'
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
import { AiCopyHelper } from '@/components/design/AiCopyHelper'
import { DataConnectionPanel } from '@/components/design/DataConnectionPanel'
import { StyleControls } from '@/components/design/StyleControls'
import { fieldLabel } from '@/lib/fieldLabels'
import { adminPagePath, pagePath } from '@/lib/pageKey'
import { type InspectorTab, type PendingMove, useDesignStore } from '@/stores/designStore'

interface InspectorPanelProps {
  page: Page
  sections: DraftSection[]
}

const TABS: { key: InspectorTab; label: string }[] = [
  { key: 'content', label: '콘텐츠' },
  { key: 'design', label: '디자인' },
  { key: 'data', label: '데이터 연결' },
]

/**
 * 디자인 편집기 우측 속성 패널 (T-269, PM-03) — [콘텐츠] [디자인] [데이터 연결] 탭.
 * 콘텐츠는 기존 섹션 폼(저장하면 캔버스를 다시 그린다), 디자인은 PM-04(V3-08),
 * 데이터 연결은 PM-05 패널(T-282).
 */
export function InspectorPanel({ page, sections }: InspectorPanelProps) {
  const tab = useDesignStore((s) => s.tab)
  const setTab = useDesignStore((s) => s.setTab)
  const selection = useDesignStore((s) => s.selection)
  const section = sections.find((s) => s.id === selection.sectionId)
  const templates = useTemplates()
  const current = templates.data?.templates.find(
    (t) => t.id === templates.data?.current_template_id
  )
  const isCodeTemplate = current?.renderer === 'code'

  return (
    <aside aria-label="속성" className="flex h-full flex-col">
      <div
        role="tablist"
        aria-label="속성"
        className="flex shrink-0 border-b border-slate-200 px-2"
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
            className={`-mb-px border-b-2 px-3 py-2.5 text-sm font-medium ${
              tab === key
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-slate-500 hover:text-slate-700'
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
        {tab === 'content' &&
          (section ? (
            <SectionContent
              key={section.id}
              section={section}
              field={selection.field}
              pageId={page.id}
            />
          ) : (
            <PageSummary page={page} count={sections.length} />
          ))}
        {tab === 'design' &&
          (!section ? (
            <Notice>
              섹션을 고르면 여백 · 배경 · 정렬 · 글자 같은 디자인을 기기별로 바꿀 수 있어요.
            </Notice>
          ) : (
            <div className="space-y-4">
              <StyleControls
                key={section.id}
                pageId={page.id}
                section={section}
                renderer={isCodeTemplate ? 'code' : 'theme'}
              />
            </div>
          ))}
        {tab === 'data' &&
          (!section ? (
            <Notice>
              섹션을 고르면 직접 입력 대신 콘텐츠 · 게시판 데이터로 채우고 칸을 이어 줄 수 있어요.
            </Notice>
          ) : (
            <DataConnectionPanel key={section.id} pageId={page.id} section={section} />
          ))}
      </div>
    </aside>
  )
}

function Notice({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-lg bg-slate-50 p-4 text-sm leading-relaxed text-slate-600">{children}</p>
  )
}

function PageSummary({ page, count }: { page: Page; count: number }) {
  return (
    <div className="space-y-3 text-sm">
      <div>
        <p className="font-semibold text-slate-900">{page.title}</p>
        <p className="text-slate-500">
          {pagePath(page.page_key)} · 섹션 {count}개{page.is_public ? '' : ' · 숨김 페이지'}
        </p>
      </div>
      <p className="text-slate-600">
        왼쪽 구조나 가운데 화면에서 섹션 · 요소를 누르면 여기서 고칠 수 있어요.
      </p>
      <Link
        to={adminPagePath(page.page_key, '?tab=settings')}
        className="inline-block font-medium text-blue-600 hover:underline"
      >
        페이지 설정 (이름 · 주소 · SEO)
      </Link>
    </div>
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
    const key = escapeCss(field)
    const input = formRef.current?.querySelector<HTMLElement>(
      `[name="${key}"], #${key}, [data-field="${key}"]`
    )
    input?.scrollIntoView?.({ block: 'center' })
    input?.focus({ preventScroll: true })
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
      if (next) useDesignStore.setState({ ...next, formDirty: false })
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
            선택한 요소: {fieldLabel(field)}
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
      {shared.dialog}
      {/* AI 문구 도우미 (T-292, 원본 PM-03) — 넣으면 초안에만 */}
      <AiCopyHelper
        key={`${section.id}:${field ?? ''}`}
        sectionType={section.section_type}
        settings={sectionQuery.data.settings}
        selectedField={field}
        onApply={(fieldKey, value) =>
          handleSubmit([{ field_key: fieldKey, field_value: value, value_type: 'STRING' }])
        }
      />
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
        open={Boolean(pendingMove)}
        target={pendingMove?.tab ? '다른 탭으로' : '다른 섹션으로'}
        onStay={cancelMove}
        onDiscard={confirmMove}
        onSave={saveThenMove}
      />
    </div>
  )
}
