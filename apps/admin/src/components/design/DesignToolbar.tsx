import { PageSwitcher } from '@/components/pages/PageSwitcher'
import { useEffect } from 'react'
import { useNavigate } from 'react-router'
import { LayoutGrid, Monitor, MonitorSmartphone, Play, Redo2, Smartphone, Tablet, Undo2 } from 'lucide-react'
import { SaveStatus } from '@/components/design/SaveStatus'
import { ToolbarMenu } from '@/components/design/ToolbarMenu'
import { ToolbarPublish } from '@/components/design/ToolbarPublish'
import { SITE_HOME } from '@/components/layout/navigation'
import { useCanEdit } from '@/hooks/useCanEdit'
import type { Page } from '@/hooks/usePages'
import { CANVAS_WIDTH } from '@/lib/designCanvas'
import { adminPagePath } from '@/lib/pageKey'
import { useAuthStore } from '@/stores/authStore'
import { type DesignView, useDesignStore } from '@/stores/designStore'
import { useDesignSession } from '@/hooks/useDesignSession'
import { useDesignSessionStore } from '@/stores/designSessionStore'

// 단축키 표시 — 맥은 ⌘, 그 밖은 Ctrl+
const MOD = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl+'

interface DesignToolbarProps {
  page: Page
  version: number | null | undefined
}

const VIEWS: { key: DesignView; label: string; icon: typeof Monitor; wide?: boolean }[] = [
  { key: 'pc', label: 'PC', icon: Monitor },
  { key: 'tablet', label: '태블릿 (아이패드) — PC 설정을 따라요', icon: Tablet },
  { key: 'mobile', label: '모바일', icon: Smartphone },
  // 나란히는 넓은 화면에서만 (좁으면 두 화면이 너무 작다)
  { key: 'both', label: 'PC · 모바일 나란히', icon: MonitorSmartphone, wide: true },
]

/** 가운데 화면 너비 표시 — 나란히면 두 너비 */
const viewWidth = (view: DesignView) =>
  view === 'both' ? `${CANVAS_WIDTH.pc} · ${CANVAS_WIDTH.mobile}` : String(CANVAS_WIDTH[view])

const ICON_BUTTON =
  'inline-flex h-8 min-w-8 items-center justify-center rounded-md px-1.5 text-[#1e1e1e] hover:bg-[#f5f5f5] disabled:cursor-not-allowed disabled:text-[#c4c4c4] disabled:hover:bg-transparent'

const DIVIDER = <span className="mx-1 h-5 w-px shrink-0 bg-[#e6e6e6]" aria-hidden />

/**
 * 스튜디오 위 막대 (T-269 → T-376 → T-405c 피그마식, 디자인 판 목업) —
 * 왼쪽: [▦ ▾](관리자로 · 이 페이지 설정 · 사이트 설정) · 사이트 / 페이지 · ↶ ↷(편집기 안 변경 기록, T-271)
 * 가운데: PC · 태블릿 · 모바일 · 나란히 + 화면 너비
 * 오른쪽: ☁ 저장 상태 · 보는 사람 · 미리보기 · [기록 ▾] · [확대 ▾] · [발행 | ▾](T-275).
 * 편집은 초안만 바꾸고, 발행해야 홈페이지에 보인다.
 */
export function DesignToolbar({ page, version }: DesignToolbarProps) {
  const view = useDesignStore((s) => s.view)
  const setView = useDesignStore((s) => s.setView)
  const setPreviewing = useDesignStore((s) => s.setPreviewing)
  const select = useDesignStore((s) => s.select)
  const zoom = useDesignStore((s) => s.canvasZoom)
  const requestZoom = useDesignStore((s) => s.requestZoom)
  const requestFit = useDesignStore((s) => s.requestFit)
  const setPageSettingsFor = useDesignStore((s) => s.setPageSettingsFor)
  const canEdit = useCanEdit()
  const navigate = useNavigate()
  const siteName = useAuthStore((s) => s.user?.tenant_name || s.tenantSlug) ?? ''
  const me = useAuthStore((s) => s.user?.email || '나')
  const { undo, redo, flush } = useDesignSession(page.id)
  const lastDone = useDesignSessionStore((s) => s.past.at(-1))
  const nextUndone = useDesignSessionStore((s) => s.future.at(-1))

  const openPreview = () => {
    const { view: now, device } = useDesignStore.getState()
    // 나란히면 지금 고치던 기기로
    setPreviewing(now === 'both' ? device : now)
  }
  // ⌘P 미리보기 (T-405c, 목업) — 브라우저 인쇄 대신
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey || e.key.toLowerCase() !== 'p') return
      if (useDesignStore.getState().previewing) return
      e.preventDefault()
      openPreview()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })
  const openPageSettings = () => {
    useDesignStore.setState({ leftPanel: 'pages' })
    setPageSettingsFor(page.page_key)
  }

  const zoomMenu = (
    <ToolbarMenu
      label="확대 비율"
      title={`확대 비율 ${Math.round(zoom * 100)}%`}
      alignRight
      trigger={
        <>
          <span className="tabular-nums">{Math.round(zoom * 100)}%</span>
          <span className="text-[9px] opacity-70" aria-hidden>
            ▾
          </span>
        </>
      }
      entries={[
        { key: 'in', label: '확대', hint: `${MOD} +`, onSelect: () => requestZoom('in') },
        { key: 'out', label: '축소', hint: `${MOD} −`, onSelect: () => requestZoom('out') },
        { key: 'fit', label: '화면에 맞추기', hint: '⇧ 1', onSelect: requestFit },
        '-',
        { key: '50', label: '50%', onSelect: () => requestZoom(0.5) },
        { key: '100', label: '100%', onSelect: () => requestZoom(1) },
        { key: '200', label: '200%', onSelect: () => requestZoom(2) },
      ]}
    />
  )

  return (
    // 좁은 화면에서는 줄을 바꿔 저장 · 발행 버튼이 화면 밖으로 밀리지 않게 (T-328)
    // 넓은 화면: 왼쪽 · 가운데 · 오른쪽 세 칸 — 양쪽이 같이 늘어 가운데가 가운데에 온다 (목업 .fgt)
    <header className="flex min-h-12 shrink-0 flex-wrap items-center gap-x-1 gap-y-2 border-b border-[#e6e6e6] bg-white px-2 py-2 text-xs text-[#1e1e1e] lg:grid lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] lg:gap-2 lg:py-0">
      <div className="flex w-full min-w-0 items-center gap-1 lg:w-auto">
        <ToolbarMenu
          label="메뉴"
          title="메뉴 — 관리자 화면으로 · 페이지 설정"
          className="[&>button]:bg-[#0c2340] [&>button]:text-white [&>button:hover]:bg-[#16345c]"
          trigger={
            <>
              <LayoutGrid className="h-4 w-4" aria-hidden />
              <span className="text-[9px] opacity-70" aria-hidden>
                ▾
              </span>
            </>
          }
          entries={[
            {
              key: 'admin',
              label: '관리자 화면으로 돌아가기',
              onSelect: () => navigate(adminPagePath(page.page_key)),
            },
            { key: 'page-settings', label: `${page.title} 페이지 설정`, onSelect: openPageSettings },
            { key: 'site', label: '사이트 설정', onSelect: () => navigate(SITE_HOME) },
            {
              key: 'shortcuts',
              label: `단축키 모음 (${MOD}/)`,
              onSelect: () => useDesignStore.getState().setShortcutsOpen(true),
            },
          ]}
        />
        {DIVIDER}
        <div className="flex min-w-0 flex-1 items-center gap-1 lg:flex-none">
          {siteName && (
            <>
              <span className="hidden max-w-40 truncate whitespace-nowrap text-[#8c8c8c] min-[1280px]:inline" title="사이트">
                {siteName}
              </span>
              <span className="hidden text-[#c4c4c4] min-[1280px]:inline" aria-hidden>
                /
              </span>
            </>
          )}
          <h1 className="sr-only">{page.title}</h1>
          {/* 다른 페이지 디자인으로 바로 (T-338) — 저장 안 한 변경이 있으면 나가기 확인이 먼저 */}
          <PageSwitcher pageKey={page.page_key} suffix="/design" bare className="min-w-0" />
        </div>
        {DIVIDER}
        <button
          type="button"
          disabled={!canEdit || !lastDone}
          onClick={() => undo()}
          aria-label="되돌리기"
          title={lastDone ? `되돌리기: ${lastDone.op.label} (${MOD}Z)` : '되돌릴 변경이 없어요'}
          className={ICON_BUTTON}
        >
          <Undo2 className="h-4 w-4" aria-hidden />
        </button>
        <button
          type="button"
          disabled={!canEdit || !nextUndone}
          onClick={() => redo()}
          aria-label="다시 실행"
          title={nextUndone ? `다시 실행: ${nextUndone.op.label} (${MOD}⇧Z)` : '다시 실행할 변경이 없어요'}
          className={ICON_BUTTON}
        >
          <Redo2 className="h-4 w-4" aria-hidden />
        </button>
      </div>

      <div className="flex shrink-0 items-center gap-2 max-lg:mx-auto">
        <div role="radiogroup" aria-label="화면 보기" className="flex items-center gap-0.5 rounded-[9px] bg-[#f5f5f5] p-0.5">
          {VIEWS.map(({ key, label, icon: Icon, wide }) => (
            <button
              key={key}
              type="button"
              role="radio"
              aria-checked={view === key}
              aria-label={label}
              title={label}
              onClick={() => setView(key)}
              className={`${wide ? 'hidden lg:grid' : 'grid'} h-7 w-8 place-items-center rounded-[7px] ${
                view === key
                  ? 'bg-white text-[#1e1e1e] shadow-[0_0_0_1px_rgba(0,0,0,0.08),0_1px_2px_rgba(0,0,0,0.08)]'
                  : 'text-[#8c8c8c] hover:text-[#1e1e1e]'
              }`}
            >
              <Icon className="h-4 w-4" aria-hidden />
            </button>
          ))}
        </div>
        <span className="min-w-16 tabular-nums text-[#8c8c8c]" title="화면 너비 (px)" data-testid="view-width">
          {viewWidth(view)}
        </span>
      </div>

      <div className="ml-auto flex min-w-0 items-center justify-end gap-1 lg:ml-0">
        <SaveStatus pageId={page.id} version={version} publishStatus={page.publish_status} />
        <span
          className="ml-1.5 grid h-[26px] w-[26px] shrink-0 place-items-center rounded-full bg-[#9747ff] text-[11px] font-semibold text-white shadow-[0_0_0_2px_#fff]"
          title={`지금 보는 사람: ${me}`}
          aria-label={`지금 보는 사람: ${me}`}
          role="img"
        >
          {me.slice(0, 1).toUpperCase()}
        </span>
        {DIVIDER}
        <button type="button" onClick={openPreview} title={`미리보기 — 실제 홈페이지로 보기 (${MOD}P)`} aria-label="미리보기" className={ICON_BUTTON}>
          <Play className="h-4 w-4" aria-hidden />
        </button>
        {/* 발행 (T-275) — 기다리던 변경을 먼저 저장하고 발행 */}
        <ToolbarPublish
          page={page}
          beforePublish={flush}
          onIssue={(issue) => {
            if (!issue.section_id) return
            select({ sectionId: issue.section_id, field: issue.field_key }, 'tree')
            // 링크 문제는 그 칸의 [모양] → [링크]로 (T-417c)
            if (issue.field_key && /^LINK_/.test(issue.code)) {
              useDesignStore.getState().setTab('design')
              useDesignStore.getState().setLinkFocus(`${issue.section_id}:${issue.field_key}`)
            }
          }}
          onPreview={openPreview}
          undo={undo}
          between={zoomMenu}
        />
      </div>
    </header>
  )
}
