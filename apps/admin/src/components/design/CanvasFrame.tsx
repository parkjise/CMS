import { useCallback, useEffect, useRef, useState } from 'react'
import { toast } from '@cms/ui'
import { useCanEdit } from '@/hooks/useCanEdit'
import { fieldsOp } from '@/hooks/useDesignEdit'
import { useDesignSession } from '@/hooks/useDesignSession'
import { usePreviewPage } from '@/hooks/usePages'
import type { DraftSection } from '@/hooks/usePageDraft'
import { type DesignMessage, designMessage, parseDesignMessage } from '@/lib/designMessages'
import { fieldLabel } from '@/lib/fieldLabels'
import { listKeyOf } from '@/lib/fieldPath'
import { knownSelection } from '@/lib/designTree'
import { CANVAS_WIDTH, canvasFit } from '@/lib/designCanvas'
import { buildDesignCanvasUrl, clientOrigin } from '@/lib/previewUrl'
import { useAuthStore } from '@/stores/authStore'
import { useDesignStore } from '@/stores/designStore'

interface CanvasFrameProps {
  pageId: string
  pageTitle: string
  sections: DraftSection[]
}


// 미리보기 주소가 지났다는 알림이 이어져도 새 주소는 이 간격보다 자주 받지 않는다
const RETRY_GAP_MS = 5000

/**
 * 디자인 편집기 중앙 캔버스 (T-269, PM-03) — 실제 홈페이지를 iframe 으로 그린다.
 * 관리자 미리보기 주소(10분 토큰, 숨김 페이지 포함)를 `design=1` 로 열어 배너 없이,
 * 캔버스에서 누른 요소를 트리 · 속성 패널과 맞춘다(postMessage, 홈페이지 origin 만).
 * 고칠 수 있는 계정이면 캔버스에 알려 두 번 눌러 고치게 한다 (T-270) — 글자는 바로 저장,
 * 사진 · 버튼은 바꾸기 창. 저장에 실패하면 캔버스를 다시 그려 저장된 값으로 되돌린다.
 */
export function CanvasFrame({ pageId, pageTitle, sections }: CanvasFrameProps) {
  const tenantSlug = useAuthStore((s) => s.tenantSlug) ?? ''
  const device = useDesignStore((s) => s.device)
  const selection = useDesignStore((s) => s.selection)
  const selectedFrom = useDesignStore((s) => s.selectedFrom)
  const select = useDesignStore((s) => s.select)
  const canvasVersion = useDesignStore((s) => s.canvasVersion)
  const reloadCanvas = useDesignStore((s) => s.reloadCanvas)
  const openDialog = useDesignStore((s) => s.openDialog)
  const canEdit = useCanEdit()
  const { mutateAsync: requestPreview } = usePreviewPage()
  const { apply } = useDesignSession(pageId)

  const frameRef = useRef<HTMLIFrameElement>(null)
  // 캔버스 자리 크기 — 실제 기기 폭으로 그리고 자리에 맞게 줄인다 (T-341)
  const areaRef = useRef<HTMLDivElement>(null)
  const [area, setArea] = useState({ width: 0, height: 0 })
  useEffect(() => {
    const el = areaRef.current
    if (!el) return
    const measure = () => setArea({ width: el.clientWidth, height: el.clientHeight })
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])
  const fit = canvasFit(area.width, area.height, CANVAS_WIDTH[device])
  const [src, setSrc] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)
  const [ready, setReady] = useState(false)
  const lastRequest = useRef(0)
  const sectionsRef = useRef(sections)
  useEffect(() => {
    sectionsRef.current = sections
  }, [sections])

  const load = useCallback(async () => {
    lastRequest.current = Date.now()
    setReady(false)
    try {
      const { token, page_key } = await requestPreview(pageId)
      setFailed(false)
      setSrc(buildDesignCanvasUrl(tenantSlug, token, page_key))
    } catch {
      setFailed(true)
    }
  }, [requestPreview, pageId, tenantSlug])

  // 처음 · 저장한 뒤마다 새 주소로 다시 그린다
  useEffect(() => {
    void load()
  }, [load, canvasVersion])

  const post = useCallback((msg: ReturnType<typeof designMessage>) => {
    const origin = clientOrigin()
    if (origin) frameRef.current?.contentWindow?.postMessage(msg, origin)
  }, [])

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== clientOrigin() || e.source !== frameRef.current?.contentWindow) return
      const msg = parseDesignMessage(e.data)
      if (!msg) return
      if (msg.type === 'ready') setReady(true)
      if (canEdit && msg.type === 'key') handleEdit('', '', msg)
      else if (canEdit && msg.sectionId && msg.field) handleEdit(msg.sectionId, msg.field, msg)
      if (msg.type === 'expired' && Date.now() - lastRequest.current > RETRY_GAP_MS) void load()
      if (msg.type === 'select') {
        select(
          knownSelection(sectionsRef.current, { sectionId: msg.sectionId, field: msg.field }),
          'canvas',
        )
      }
    }
    const handleEdit = (sectionId: string, field: string, msg: DesignMessage) => {
      if (msg.type === 'image') openDialog({ kind: 'image', sectionId, field })
      if (msg.type === 'link') openDialog({ kind: 'link', sectionId, field, urlField: msg.urlField })
      if (msg.type === 'edit' && typeof msg.value === 'string') {
        const section = sectionsRef.current.find((s) => s.id === sectionId)
        const op = section
          ? fieldsOp(section, [{ field, value: msg.value, format: msg.format ?? 'plain' }], `${section.label} · ${fieldLabel(listKeyOf(field))} 고침`)
          : null
        if (!op) {
          toast.error('고친 칸을 찾지 못했어요. 화면을 새로 불러올게요.')
          reloadCanvas()
          return
        }
        // 캔버스에 이미 보이는 글자 — 저장 뒤 다시 그리지 않는다 (자동저장, T-271)
        apply(op, { reload: false })
      }
      // 캔버스 안에서 누른 단축키 (T-271) — 편집기 화면과 같게
      if (msg.type === 'key' && msg.value) useDesignStore.getState().keyHandler?.(msg.value)
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [load, select, canEdit, openDialog, apply, reloadCanvas])

  // 디자인 탭 값은 저장 전에도 캔버스에 바로 (T-272) — 준비되면 전부, 그 뒤엔 바뀐 섹션만
  const postedStyles = useRef(new Map<string, string>())
  useEffect(() => {
    if (!ready) {
      postedStyles.current.clear()
      return
    }
    for (const s of sections) {
      const json = JSON.stringify(s.style ?? {})
      if (postedStyles.current.get(s.id) === json) continue
      postedStyles.current.set(s.id, json)
      post(designMessage('style', s.id, null, { value: json }))
    }
  }, [ready, sections, post])

  // 캔버스가 준비되면 고칠 수 있는지 알리고, 다시 그린 뒤에도 고른 곳으로 돌아간다
  useEffect(() => {
    if (!ready) return
    post(designMessage('mode', null, null, { value: canEdit ? 'edit' : 'view' }))
    const { selection: current } = useDesignStore.getState()
    if (current.sectionId) post(designMessage('select', current.sectionId, current.field))
  }, [ready, canEdit, post])

  // 트리에서 고른 선택을 캔버스에 — 테두리 · 그 위치로 스크롤 (캔버스에서 누른 선택은 되돌리지 않는다)
  useEffect(() => {
    if (ready && selectedFrom === 'tree') {
      post(designMessage('select', selection.sectionId, selection.field))
    }
  }, [ready, selection, selectedFrom, post])

  return (
    <div className="relative flex h-full flex-col bg-slate-100 p-4">
      <div ref={areaRef} className="flex min-h-0 flex-1 justify-center overflow-hidden">
        {failed ? (
          <div role="alert" className="m-auto max-w-sm text-center text-sm text-slate-600">
            <p>화면을 불러오지 못했어요.</p>
            <button
              type="button"
              onClick={() => void load()}
              className="mt-3 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              다시 시도
            </button>
          </div>
        ) : src ? (
          // 줄인 크기만큼 자리를 잡고, 안의 iframe 은 실제 기기 폭으로 그린 뒤 줄인다 — 크기가 재는 값이라 style
          <div
            className="shrink-0 overflow-hidden rounded-md border border-slate-200 bg-white shadow-sm"
            style={{
              width: fit.width * fit.scale,
              height: fit.height ? fit.height * fit.scale : '100%',
            }}
          >
            <iframe
              ref={frameRef}
              key={src}
              src={src}
              title={`${pageTitle} 편집 화면`}
              data-device-width={fit.width}
              className="block origin-top-left bg-white"
              style={{
                width: fit.width,
                height: fit.height || '100%',
                transform: fit.scale < 1 ? `scale(${fit.scale})` : undefined,
              }}
            />
          </div>
        ) : (
          <div
            className="m-auto h-8 w-8 animate-spin rounded-full border-2 border-slate-300 border-t-blue-600"
            aria-label="불러오는 중"
          />
        )}
      </div>
      {src && !failed && (
        <p
          className="pointer-events-none absolute bottom-6 right-6 rounded-full bg-slate-900/70 px-2.5 py-1 text-[11px] font-medium text-white"
          data-testid="canvas-zoom"
        >
          {fit.width}px · {Math.round(fit.scale * 100)}%
        </p>
      )}
    </div>
  )
}
