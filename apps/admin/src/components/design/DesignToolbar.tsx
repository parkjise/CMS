import { PageSwitcher } from '@/components/pages/PageSwitcher'
import { Link } from 'react-router'
import { Columns2, Eye, LayoutTemplate, Monitor, Redo2, Smartphone, Tablet, Undo2 } from 'lucide-react'
import { PublishControls } from '@/components/pages/PublishControls'
import { SaveStatus } from '@/components/design/SaveStatus'
import { useCanEdit } from '@/hooks/useCanEdit'
import type { Page } from '@/hooks/usePages'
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
  { key: 'both', label: 'PC · 모바일 나란히', icon: Columns2, wide: true },
]

const ICON_BUTTON =
  'inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-600 hover:bg-slate-100 hover:text-slate-800 disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:bg-transparent'

/**
 * 스튜디오 상단바 (T-269 → T-376, 스튜디오 기획 3장 · 목업) —
 * 왼쪽: ◧ Studio(관리자로 돌아가기) · 사이트 이름 · 페이지 고르기 · ↶ ↷(편집기 안 변경 기록, T-271)
 * 가운데: PC · 태블릿 · 모바일 · 나란히
 * 오른쪽: ☁ 저장 상태 · [미리보기](스튜디오 화면이 미리보기로 바뀐다) · [발행](T-275).
 * 편집은 초안만 바꾸고, 발행해야 홈페이지에 보인다.
 */
export function DesignToolbar({ page, version }: DesignToolbarProps) {
  const view = useDesignStore((s) => s.view)
  const setView = useDesignStore((s) => s.setView)
  const setPreviewing = useDesignStore((s) => s.setPreviewing)
  const select = useDesignStore((s) => s.select)
  const canEdit = useCanEdit()
  const siteName = useAuthStore((s) => s.user?.tenant_name || s.tenantSlug) ?? ''
  const { undo, redo, flush } = useDesignSession(page.id)
  const lastDone = useDesignSessionStore((s) => s.past.at(-1))
  const nextUndone = useDesignSessionStore((s) => s.future.at(-1))

  const openPreview = () => {
    const { view: now, device } = useDesignStore.getState()
    // 나란히면 지금 고치던 기기로
    setPreviewing(now === 'both' ? device : now)
  }

  return (
    // 좁은 화면에서는 줄을 바꿔 저장 · 발행 버튼이 화면 밖으로 밀리지 않게 (T-328)
    // 넓은 화면: 왼쪽 · 가운데 · 오른쪽 세 묶음이 서로 겹치지 않게 (양쪽이 같이 늘어 가운데가 가운데에 온다)
    <header className="flex min-h-[52px] shrink-0 flex-wrap items-center gap-x-1.5 gap-y-2 border-b border-[#e6e6e6] bg-white px-3 py-2 text-xs lg:flex-nowrap lg:py-0">
      <div className="flex w-full min-w-0 items-center gap-1.5 lg:w-auto lg:flex-1">
        <Link
          to={adminPagePath(page.page_key)}
          aria-label="관리자 화면으로 돌아가기"
          title="관리자 화면으로 돌아가기"
          className="inline-flex h-8 items-center gap-2 rounded-md pr-1.5 hover:bg-slate-100"
        >
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-[7px] bg-[#1e1e21] text-white">
            <LayoutTemplate className="h-[18px] w-[18px]" aria-hidden />
          </span>
          <b className="text-[15px] tracking-tight text-slate-900 max-[1440px]:hidden">Studio</b>
        </Link>
        <span className="mx-1 h-5 border-l border-[#e6e6e6]" aria-hidden />
        {siteName && (
          <span className="hidden max-w-40 truncate rounded-md border border-[#e6e6e6] px-2 py-1.5 font-medium text-slate-800 min-[1440px]:inline" title="사이트">
            {siteName}
          </span>
        )}
        <div className="min-w-0 flex-1 lg:flex-none">
          <h1 className="sr-only">{page.title}</h1>
          {/* 다른 페이지 디자인으로 바로 (T-338) — 저장 안 한 변경이 있으면 나가기 확인이 먼저 */}
          <PageSwitcher pageKey={page.page_key} suffix="/design" className="w-full lg:w-auto" />
        </div>
        <span className="mx-1 h-5 border-l border-[#e6e6e6]" aria-hidden />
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

      <div
        role="radiogroup"
        aria-label="화면 보기"
        className="flex shrink-0 items-center gap-0.5 rounded-[9px] bg-[#f0f0f1] p-[3px] max-lg:mx-auto"
      >
        {VIEWS.map(({ key, label, icon: Icon, wide }) => (
          <button
            key={key}
            type="button"
            role="radio"
            aria-checked={view === key}
            aria-label={label}
            title={label}
            onClick={() => setView(key)}
            className={`${wide ? 'hidden lg:inline-flex' : 'inline-flex'} h-7 w-9 items-center justify-center rounded-md ${
              view === key ? 'bg-white text-slate-900 shadow-[0_1px_4px_rgba(20,19,38,0.11)]' : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <Icon className="h-4 w-4" aria-hidden />
          </button>
        ))}
      </div>

      <div className="ml-auto flex items-center justify-end gap-1.5 lg:flex-1">
        <SaveStatus pageId={page.id} version={version} publishStatus={page.publish_status} />
        <button
          type="button"
          onClick={openPreview}
          title="공개 전 화면 보기"
          aria-label="미리보기"
          className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#e6e6e6] bg-white px-2.5 text-[13px] font-medium text-slate-800 hover:bg-slate-50"
        >
          <Eye className="h-4 w-4" aria-hidden />
          <span className="max-[1440px]:hidden">미리보기</span>
        </button>
        {/* 발행 (T-275) — 기다리던 변경을 먼저 저장하고 발행 */}
        <PublishControls
          page={page}
          beforePublish={flush}
          size="sm"
          collapseOnMobile
          withFloating
          onIssue={(issue) =>
            issue.section_id && select({ sectionId: issue.section_id, field: issue.field_key }, 'tree')
          }
        />
      </div>
    </header>
  )
}
