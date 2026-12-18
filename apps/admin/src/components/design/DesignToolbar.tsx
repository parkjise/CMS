import { PageSwitcher } from '@/components/pages/PageSwitcher'
import { Link } from 'react-router'
import { ArrowLeft, Eye, Monitor, Redo2, Smartphone, Tablet, Undo2 } from 'lucide-react'
import { PublishControls } from '@/components/pages/PublishControls'
import { toast } from '@cms/ui'
import { useCanEdit } from '@/hooks/useCanEdit'
import { type Page, usePreviewPage } from '@/hooks/usePages'
import { pickErrorMessage } from '@/lib/errorMessages'
import { adminPagePath } from '@/lib/pageKey'
import { buildSectionDraftUrl } from '@/lib/previewUrl'
import { useAuthStore } from '@/stores/authStore'
import { type DesignDevice, useDesignStore } from '@/stores/designStore'
import { useDesignSession } from '@/hooks/useDesignSession'
import { useDesignSessionStore } from '@/stores/designSessionStore'

// 단축키 표시 — 맥은 ⌘, 그 밖은 Ctrl+
const MOD = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl+'

interface DesignToolbarProps {
  page: Page
}

const DEVICES: { key: DesignDevice; label: string; icon: typeof Monitor }[] = [
  { key: 'pc', label: 'PC', icon: Monitor },
  { key: 'tablet', label: '태블릿', icon: Tablet },
  { key: 'mobile', label: '휴대폰', icon: Smartphone },
]

const ICON_BUTTON =
  'inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-700 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent'

/**
 * 디자인 편집기 상단 툴바 (T-269, PM-03) — [뒤로] 페이지 이름 · [PC][태블릿][휴대폰] ·
 * [되돌리기][다시 실행](편집기 안 변경 기록, T-271) · [미리보기][발행 이력][발행](T-275).
 * 편집은 초안만 바꾸고, 발행해야 홈페이지에 보인다.
 */
export function DesignToolbar({ page }: DesignToolbarProps) {
  const device = useDesignStore((s) => s.device)
  const setDevice = useDesignStore((s) => s.setDevice)
  const canEdit = useCanEdit()
  const tenantSlug = useAuthStore((s) => s.tenantSlug) ?? ''
  const preview = usePreviewPage()
  const { undo, redo, flush } = useDesignSession(page.id)
  const lastDone = useDesignSessionStore((s) => s.past.at(-1))
  const nextUndone = useDesignSessionStore((s) => s.future.at(-1))

  const openPreview = async () => {
    // 팝업 차단을 피하려고 누른 순간 탭을 먼저 연다 (페이지 [미리보기]와 같은 방식)
    const win = window.open('', '_blank')
    if (!win) {
      toast.error('새 탭이 차단되었습니다. 브라우저에서 팝업을 허용해주세요.')
      return
    }
    try {
      const { token, page_key } = await preview.mutateAsync(page.id)
      win.opener = null
      win.location.href = `${buildSectionDraftUrl(tenantSlug, token, page_key)}${
        device === 'pc' ? '' : `&device=${device}`
      }`
    } catch (error) {
      win.close()
      toast.error(pickErrorMessage(error, '미리보기를 열지 못했습니다.'))
    }
  }

  return (
    // 좁은 화면에서는 줄을 바꿔 저장 · 발행 버튼이 화면 밖으로 밀리지 않게 (T-328)
    <header className="flex min-h-14 shrink-0 flex-wrap items-center gap-x-3 gap-y-2 border-b border-slate-200 bg-white px-3 py-2 lg:flex-nowrap lg:py-0">
      <Link
        to={adminPagePath(page.page_key)}
        className="inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-sm text-slate-600 hover:bg-slate-100"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden />
        뒤로
      </Link>
      <div className="min-w-0">
        <h1 className="sr-only">{page.title}</h1>
        {/* 다른 페이지 디자인으로 바로 (T-338) — 저장 안 한 변경이 있으면 나가기 확인이 먼저 */}
        <PageSwitcher pageKey={page.page_key} suffix="/design" />
      </div>

      <div
        role="radiogroup"
        aria-label="편집 기기"
        className="mx-auto flex items-center gap-0.5 rounded-lg bg-slate-100 p-0.5"
      >
        {DEVICES.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            role="radio"
            aria-checked={device === key}
            aria-label={label}
            title={label}
            onClick={() => setDevice(key)}
            className={`inline-flex h-7 w-9 items-center justify-center rounded-md ${
              device === key ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            <Icon className="h-4 w-4" aria-hidden />
          </button>
        ))}
      </div>

      <div className="flex items-center gap-1">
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

      <div className="flex items-center gap-2">
        {canEdit && (
          <button
            type="button"
            onClick={openPreview}
            disabled={preview.isPending}
            className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <Eye className="h-4 w-4" aria-hidden />
            미리보기
          </button>
        )}
        {/* 발행 (T-275) — 기다리던 변경을 먼저 저장하고 발행 */}
        <PublishControls page={page} beforePublish={flush} size="sm" collapseOnMobile />
      </div>
    </header>
  )
}
