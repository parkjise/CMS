import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { reviewMarks } from '@/lib/reviewMarks'
import { toast } from '@cms/ui'
import { useCanEdit } from '@/hooks/useCanEdit'
import { fieldsOp } from '@/hooks/useDesignEdit'
import { useDesignSession } from '@/hooks/useDesignSession'
import { usePages, usePreviewPage } from '@/hooks/usePages'
import type { DraftSection } from '@/hooks/usePageDraft'
import { type DesignMessage, designMessage, parseDesignMessage } from '@/lib/designMessages'
import { fieldLabel } from '@/lib/fieldLabels'
import { listKeyOf, pairedUrlField, pathLabel, readField } from '@/lib/fieldPath'
import { linkBadgeOf } from '@/lib/elementLink'
import type { SectionStyle } from '@/lib/styleSchema'
import { isMovableField, MOVES_LABEL, parseMove, parseMoves, setMove } from '@/lib/fieldMove'
import { isPlacedSection, parsePlace, setPlace } from '@/lib/placeBox'
import { useFreeMove } from '@/hooks/useFreeMove'
import { knownSelection } from '@/lib/designTree'
import { basicChangeLabel, basicLayoutOf, handleValue } from '@/lib/basicBlock'
import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  type Camera,
  ZOOM_STEP,
  boardHeight,
  cameraToShow,
  fitBoardCamera,
  fitCamera,
  framesOf,
  layoutFrames,
  zoomAround,
} from '@/lib/designCanvas'
import { buildDesignCanvasUrl, clientOrigin } from '@/lib/previewUrl'
import type { FloatingKey } from '@cms/types'
import { useFloatingEditor } from '@/hooks/useFloatingLayout'
import { DEFAULT_POPUP_LAYOUT } from '@cms/types'
import { parseBoardLooks } from '@/lib/savedStyles'
import { useSavedStyles } from '@/hooks/useSavedStyles'
import { FLOATING_KEYS, droppedBox, placementFromBox, popupIdOf, popupTarget, setPlacement } from '@/lib/floatingStudio'
import { useAuthStore } from '@/stores/authStore'
import { type DesignDevice, type LookPreview, useDesignStore } from '@/stores/designStore'
import { parseCardField, parseNativeSlider } from '@/lib/cardGroup'
import { LOOK_PREVIEW_DELAY_MS, withLookParam } from '@/lib/looks'
import { CanvasToolbar } from '@/components/design/CanvasToolbar'
import { BoardOverlay } from '@/components/design/BoardOverlay'
import { type BoardLayout, type BoardWheel, parseBoardLayout, parseBoardWheel } from '@/lib/boardLayout'

interface CanvasFrameProps {
  pageId: string
  pageKey: string
  pageTitle: string
  sections: DraftSection[]
}

// 미리보기 주소가 지났다는 알림이 이어져도 새 주소는 이 간격보다 자주 받지 않는다
const RETRY_GAP_MS = 5000

/** 캔버스 안에서 옮길 주소 — 같은 홈페이지 안 경로만 보낸다 */
export const canvasPath = (url: string): string => {
  try {
    const u = new URL(url)
    return `${u.pathname}${u.search}`
  } catch {
    return ''
  }
}
/** 미리보기 열쇠(10분)가 끝나기 전에 새로 받는 간격 */
const PREVIEW_RENEW_MS = 8 * 60 * 1000

const DEVICE_NAME: Record<DesignDevice, string> = { pc: 'PC', tablet: '태블릿', mobile: '모바일' }

/** 글자를 치는 곳 — 캔버스 단축키(V · H · Space · 확대)를 쓰지 않는다 */
const typing = (target: EventTarget | null): boolean => {
  const el = target as HTMLElement | null
  return Boolean(
    el?.closest?.('input, textarea, select, [contenteditable=""], [contenteditable="true"], [role="dialog"], [role="menu"]'),
  )
}

/**
 * 스튜디오 가운데 캔버스 (T-269 → T-376) — 실제 홈페이지를 iframe 으로 그린다.
 * 관리자 미리보기 주소(10분 토큰, 숨김 페이지 포함)를 `design=1` 로 열어 배너 없이,
 * 캔버스에서 누른 요소를 트리 · 속성 패널과 맞춘다(postMessage, 홈페이지 origin 만).
 *
 * T-376: 목업처럼 회색 바탕 위에 기기 화면을 띄우고 확대 · 이동한다. 상단 [나란히]면 PC · 모바일을
 * 같이 띄우고, 어느 쪽을 눌러도 같은 선택을 본다. 아래 도구 막대 · 오른쪽 아래 확대 상자.
 */
/** 캔버스가 보낸 색 목록 — #RRGGBB 만, 8개까지 */
const paletteOf = (value: string | null | undefined): string[] => {
  try {
    const list: unknown = JSON.parse(value ?? '[]')
    return Array.isArray(list)
      ? list.filter((c): c is string => typeof c === 'string' && /^#[0-9a-fA-F]{6}$/.test(c)).slice(0, 8)
      : []
  } catch {
    return []
  }
}

/** 고정 영역을 눌렀을 때 (T-378a, 스튜디오 4장 잠긴 영역) — 캔버스 🔒 이름표와 같은 이유 */
const LOCKED_HELP = {
  header: '머리글은 모든 페이지에 같이 보여요. 메뉴는 왼쪽 [페이지]에서, 로고 · 연락처는 사이트 설정에서 바꿔요.',
  footer: '바닥글은 모든 페이지에 같이 보여요. 회사 정보 · 연락처는 사이트 설정에서 바꿔요.',
} as const

export function CanvasFrame({ pageId, pageKey, pageTitle, sections }: CanvasFrameProps) {
  const tenantSlug = useAuthStore((s) => s.tenantSlug) ?? ''
  // 판 위 링크 표시 (T-417b) — 페이지 이름 · 지운 페이지
  const sitePages = usePages().data?.pages
  const sectionById = new Map(sections.map((s) => [s.id, s]))
  const pageKeys = sitePages ? new Set(sitePages.map((p) => p.page_key)) : null
  const linkBadge = (sectionId: string, field: string, boardKind: 'text' | 'image' | 'button' | 'link') => {
    const section = sectionById.get(sectionId)
    if (!section) return null
    const urlField = boardKind === 'image' ? null : pairedUrlField(section.settings, field, boardKind === 'button')
    return linkBadgeOf({
      sectionId,
      field,
      boardKind,
      style: (section.style ?? {}) as SectionStyle,
      urlField,
      urlValue: urlField ? readField(section.settings, urlField) : '',
      names: {
        pageTitle: (key) => (key === 'home' ? '홈' : (sitePages?.find((p) => p.page_key === key)?.title ?? null)),
        sectionLabel: (id) => sectionById.get(id)?.label ?? null,
      },
      pageKeys,
    })
  }
  const view = useDesignStore((s) => s.view)
  const device = useDesignStore((s) => s.device)
  const setDevice = useDesignStore((s) => s.setDevice)
  const tool = useDesignStore((s) => s.tool)
  const setTool = useDesignStore((s) => s.setTool)
  const fitVersion = useDesignStore((s) => s.fitVersion)
  const requestFit = useDesignStore((s) => s.requestFit)
  const previewing = useDesignStore((s) => s.previewing)
  const canvasVersion = useDesignStore((s) => s.canvasVersion)
  const { mutateAsync: requestPreview } = usePreviewPage()

  // 가운데 화면 (T-405b) — 디자인 판(페이지 전체 · 멈춘 그림) 또는 예전 실제 화면
  const surface = useDesignStore((s) => s.surface)
  const setSurface = useDesignStore((s) => s.setSurface)
  const board = surface === 'board'
  // 판 모드 홈페이지가 보낸 자리 — 기기마다
  const [boardLayouts, setBoardLayouts] = useState<Partial<Record<DesignDevice, BoardLayout>>>({})
  const selection = useDesignStore((s) => s.selection)
  const chromePart = useDesignStore((s) => s.chromePart)
  const selectedFrom = useDesignStore((s) => s.selectedFrom)

  const devices = framesOf(view)
  const frameHeight = (d: DesignDevice) => (board ? boardHeight(d, boardLayouts[d]?.height) : CANVAS_HEIGHT[d])
  const layout = layoutFrames(devices, board ? Object.fromEntries(devices.map((d) => [d, frameHeight(d)])) : undefined)

  // 캔버스 자리 크기 — 맞춤에 쓴다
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

  // 시점 — 화면 전환 · 자리 크기 바뀜 · [맞춤]마다 다시 맞춘다
  const [camera, setCamera] = useState<Camera>({ zoom: 1, x: 0, y: 48 })
  const cameraRef = useRef(camera)
  useEffect(() => {
    cameraRef.current = camera
  }, [camera])
  useLayoutEffect(() => {
    const frames = layoutFrames(framesOf(view))
    // 판은 길어서 폭에 맞추고 맨 위부터 (페이지 높이가 늦게 와도 시점이 튀지 않게 높이는 안 본다)
    setCamera(board ? fitBoardCamera(area.width, frames) : fitCamera(area.width, area.height, frames))
  }, [area.width, area.height, view, fitVersion, board])

  const zoomBy = useCallback(
    (factor: number, cx?: number, cy?: number) => {
      setCamera((c) => zoomAround(c, factor, cx ?? area.width / 2, cy ?? area.height / 2))
    },
    [area.width, area.height],
  )

  // src 는 iframe 을 처음 연 주소 — 바뀌면 캔버스를 처음부터 다시 불러온다.
  // latest 는 지금 쓸 주소(새 미리보기 열쇠) — iframe 은 그대로 두고 안에서 조용히 옮긴다
  const [src, setSrc] = useState<string | null>(null)
  const [latest, setLatest] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)
  const lastRequest = useRef(0)

  const request = useCallback(async () => {
    lastRequest.current = Date.now()
    const { token, page_key } = await requestPreview(pageId)
    return buildDesignCanvasUrl(tenantSlug, token, page_key, board)
  }, [requestPreview, pageId, tenantSlug, board])

  const load = useCallback(async () => {
    try {
      const url = await request()
      setFailed(false)
      setBoardLayouts({})
      useDesignStore.setState({ boardLayouts: {} })
      setSrc(url)
      setLatest(url)
    } catch {
      setFailed(true)
    }
  }, [request])

  // 처음 · 페이지를 바꿨을 때 · 저장에 실패했을 때만 처음부터 다시 그린다
  useEffect(() => {
    void load()
  }, [load, canvasVersion])

  // 새 열쇠로 조용히 — 미리보기 열쇠에는 그때의 초안이 담겨 있어 저장한 뒤에도 새로 받는다.
  // 잇달아 저장하면 마지막에 받은 것만 쓴다
  const renewSeq = useRef(0)
  const renew = useCallback(() => {
    const seq = ++renewSeq.current
    request()
      .then((url) => {
        if (seq === renewSeq.current) setLatest(url)
      })
      .catch(() => undefined)
  }, [request])

  // 저장한 뒤 — 캔버스를 다시 불러오지 않고 안에서 저장된 값으로 (보던 자리 · 고른 칸 그대로)
  const canvasRefresh = useDesignStore((s) => s.canvasRefresh)
  const seenRefresh = useRef(canvasRefresh)
  useEffect(() => {
    if (canvasRefresh === seenRefresh.current) return
    seenRefresh.current = canvasRefresh
    if (src) renew()
  }, [canvasRefresh, src, renew])

  // 미리보기 열쇠는 10분이면 끝난다 — 끝나기 전에 새 열쇠로 조용히 바꾼다
  useEffect(() => {
    if (!src) return
    const timer = window.setInterval(renew, PREVIEW_RENEW_MS)
    return () => window.clearInterval(timer)
  }, [src, renew])

  // 모양 카드에 마우스를 올린 동안 그 모양으로 (T-388b) — 잠깐 멈췄을 때만 다시 그린다
  const lookPreview = useDesignStore((s) => s.lookPreview)
  const aiPreview = useDesignStore((s) => s.aiPreview)
  const [shownPreview, setShownPreview] = useState<LookPreview | null>(null)
  useEffect(() => {
    const timer = window.setTimeout(() => setShownPreview(lookPreview), LOOK_PREVIEW_DELAY_MS)
    return () => window.clearTimeout(timer)
  }, [lookPreview])
  const frameSrc = latest && shownPreview ? withLookParam(latest, shownPreview) : latest

  const onExpired = useCallback(() => {
    if (Date.now() - lastRequest.current > RETRY_GAP_MS) void load()
  }, [load])

  // 화면 이동 — 이동 도구 · Space 를 누른 채 끌기 · 휠
  const [space, setSpace] = useState(false)
  const panning = tool === 'hand' || space
  const drag = useRef<{ x: number; y: number; cx: number; cy: number } | null>(null)
  const [dragging, setDragging] = useState(false)

  useEffect(() => {
    const el = areaRef.current
    if (!el) return
    // 화면 밖 회색 바탕에서 휠 — ⌘/Ctrl 이면 확대, 아니면 이동. 홈페이지 위 휠은 그 페이지를 스크롤한다
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const rect = el.getBoundingClientRect()
      if (e.metaKey || e.ctrlKey) {
        setCamera((c) => zoomAround(c, Math.exp(-e.deltaY * 0.01), e.clientX - rect.left, e.clientY - rect.top))
      } else {
        setCamera((c) => ({ ...c, x: c.x - e.deltaX, y: c.y - e.deltaY }))
      }
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [])

  // 판 안에서 굴린 휠 (T-405b) — 판 위 자리를 캔버스 자리로 바꿔 옮기거나 확대
  const onBoardWheel = useCallback(
    (d: DesignDevice, w: BoardWheel) => {
      if (w.zoom) {
        const c = cameraRef.current
        const cx = c.x + ((layout.x[d] ?? 0) + w.x) * c.zoom
        const cy = c.y + w.y * c.zoom
        setCamera((cam) => zoomAround(cam, Math.exp(-w.dy * 0.01), cx, cy))
      } else {
        setCamera((c) => ({ ...c, x: c.x - w.dx, y: c.y - w.dy }))
      }
    },
    [layout.x],
  )
  const onBoardLayout = useCallback((d: DesignDevice, next: BoardLayout) => {
    setBoardLayouts((all) => ({ ...all, [d]: next }))
    useDesignStore.getState().setBoardLayout(d, next)
  }, [])

  // 판의 슬라이드 단추 (T-405b) — 나란히 볼 때 두 판 모두 그 장으로
  // 장 목록(T-412c)도 같은 요청으로
  const slideRequest = useDesignStore((s) => s.slideRequest)
  const onSlide = useCallback((sectionId: string, index: number) => {
    useDesignStore.getState().requestSlide(sectionId, index)
  }, [])

  // 레이어에서 고른 섹션이 판 밖이면 그쪽으로 옮긴다 (판 안은 스크롤이 없다)
  useEffect(() => {
    if (!board || selectedFrom !== 'tree' || !selection.sectionId) return
    const box = boardLayouts[device]?.sections.find((s) => s.id === selection.sectionId)?.box
    if (!box) return
    const c = cameraRef.current
    const viewTop = -c.y / c.zoom
    const viewBottom = (area.height - c.y) / c.zoom
    if (box.top >= viewTop && box.top + Math.min(box.height, 200) <= viewBottom) return
    setCamera((cam) => cameraToShow(cam, box.top))
    // 자리가 새로 와도 다시 옮기지 않는다 — 고른 순간만
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [board, selection.sectionId, selectedFrom, device])

  // 캔버스 단축키 — V 고르기 · H 이동 · Space 누른 채 끌기 · ⌘+ ⌘− 확대 · ⌘0 · Shift+1 맞춤
  useEffect(() => {
    if (previewing) return
    const onKey = (e: KeyboardEvent) => {
      if (typing(e.target)) return
      const mod = e.metaKey || e.ctrlKey
      if (e.key === ' ' && !mod) {
        e.preventDefault()
        setSpace(true)
        return
      }
      if (mod && (e.key === '=' || e.key === '+')) {
        e.preventDefault()
        zoomBy(ZOOM_STEP)
      } else if (mod && e.key === '-') {
        e.preventDefault()
        zoomBy(1 / ZOOM_STEP)
      } else if (mod && e.key === '0') {
        e.preventDefault()
        requestFit()
      } else if (!mod && !e.altKey && e.shiftKey && (e.key === '!' || e.code === 'Digit1')) {
        requestFit()
      } else if (!mod && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'v') {
        setTool('select')
      } else if (!mod && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'h') {
        setTool('hand')
      }
    }
    const onUp = (e: KeyboardEvent) => {
      if (e.key === ' ') setSpace(false)
    }
    const onBlur = () => setSpace(false)
    window.addEventListener('keydown', onKey)
    window.addEventListener('keyup', onUp)
    window.addEventListener('blur', onBlur)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('keyup', onUp)
      window.removeEventListener('blur', onBlur)
    }
  }, [previewing, zoomBy, requestFit, setTool])

  const zoomPct = Math.round(camera.zoom * 100)
  // 위 막대 [57% ▾] (T-405c) — 지금 배율을 알리고, 펼침에서 고른 것을 따른다
  const setCanvasZoom = useDesignStore((s) => s.setCanvasZoom)
  useEffect(() => setCanvasZoom(camera.zoom), [camera.zoom, setCanvasZoom])
  const zoomRequest = useDesignStore((s) => s.zoomRequest)
  const seenZoom = useRef(zoomRequest?.seq ?? 0)
  useEffect(() => {
    if (!zoomRequest || zoomRequest.seq === seenZoom.current) return
    seenZoom.current = zoomRequest.seq
    if (zoomRequest.kind === 'in') zoomBy(ZOOM_STEP)
    else if (zoomRequest.kind === 'out') zoomBy(1 / ZOOM_STEP)
    else zoomBy(zoomRequest.kind / cameraRef.current.zoom)
  }, [zoomRequest, zoomBy])
  const many = devices.length > 1

  return (
    <div className="relative h-full overflow-hidden bg-[#f0f0f0]" data-testid="studio-canvas">
      {aiPreview ? (
        <div
          role="status"
          className="pointer-events-none absolute left-1/2 top-3 z-20 -translate-x-1/2 rounded-full bg-[#5b45d6] px-4 py-1.5 text-xs text-white shadow"
        >
          AI 제안 미리 보는 중 — 아직 바뀌지 않았어요. [적용]을 누르면 넣어요
        </div>
      ) : (
        shownPreview && (
          <div
            role="status"
            className="pointer-events-none absolute left-1/2 top-3 z-20 -translate-x-1/2 rounded-full bg-slate-900/90 px-4 py-1.5 text-xs text-white shadow"
          >
            미리 보는 중: <b>{shownPreview.label}</b> — 마우스를 떼면 원래대로 돌아가요
          </div>
        )
      )}
      <div ref={areaRef} className="absolute inset-0">
        {failed ? (
          <div role="alert" className="absolute inset-0 m-auto h-fit max-w-sm text-center text-sm text-slate-600">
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
          // 기기 화면들을 실제 크기로 놓고 시점만큼 옮기고 줄인다 — 재는 값이라 style
          <div
            data-testid="canvas-world"
            data-zoom={camera.zoom}
            className="absolute left-0 top-0 origin-top-left"
            style={{
              width: layout.width,
              height: layout.height,
              transform: `translate(${camera.x}px, ${camera.y}px) scale(${camera.zoom})`,
            }}
          >
            {devices.map((d) => (
              <div
                key={d}
                className="absolute top-0"
                style={{ left: layout.x[d], width: CANVAS_WIDTH[d], height: frameHeight(d) }}
              >
                {/* 화면 이름 — 줄여도 같은 크기로 보이게 배율을 거꾸로 */}
                <button
                  type="button"
                  onClick={() => setDevice(d)}
                  className={`absolute bottom-full left-0 flex origin-bottom-left items-baseline gap-2 whitespace-nowrap pb-1.5 text-[11px] font-medium ${
                    many && device === d ? 'text-[#007be5]' : 'text-slate-500'
                  }`}
                  style={{ transform: `scale(${1 / camera.zoom})` }}
                  title={many ? `${DEVICE_NAME[d]} 화면에서 고치기` : undefined}
                >
                  <span>
                    {DEVICE_NAME[d]} — {pageTitle}
                  </span>
                  <small className="text-slate-400">
                    {CANVAS_WIDTH[d]} × {board ? (boardLayouts[d]?.height ?? '…') : CANVAS_HEIGHT[d]}
                  </small>
                </button>
                <DesignFrame
                  device={d}
                  src={src}
                  liveSrc={frameSrc ?? src}
                  pageId={pageId}
                  title={`${pageTitle} 편집 화면${many ? ` (${DEVICE_NAME[d]})` : ''}`}
                  sections={sections}
                  current={many && device === d}
                  zoom={camera.zoom}
                  onExpired={onExpired}
                  board={board}
                  onLayout={onBoardLayout}
                  onWheel={onBoardWheel}
                  slideRequest={slideRequest}
                />
                {board && boardLayouts[d] && (
                  <BoardOverlay
                    layout={boardLayouts[d]}
                    sections={sections}
                    selectedId={selection.sectionId}
                    zoom={camera.zoom}
                    labels={!many || device === d}
                    onSelect={(id) => useDesignStore.getState().select({ sectionId: id, field: null }, 'tree')}
                    onSlide={onSlide}
                    linkBadge={linkBadge}
                    onChrome={(part) => useDesignStore.getState().openChrome(part)}
                    chromePart={chromePart}
                  />
                )}
              </div>
            ))}
          </div>
        ) : (
          <div
            className="absolute inset-0 m-auto h-8 w-8 animate-spin rounded-full border-2 border-slate-300 border-t-blue-600"
            aria-label="불러오는 중"
          />
        )}
        {/* 이동 중에는 홈페이지 대신 덮개가 끌기를 받는다 (iframe 은 바깥 끌기를 못 받는다) */}
        {panning && (
          <div
            data-testid="pan-layer"
            className={`absolute inset-0 z-10 ${dragging ? 'cursor-grabbing' : 'cursor-grab'}`}
            onPointerDown={(e) => {
              drag.current = { x: e.clientX, y: e.clientY, cx: cameraRef.current.x, cy: cameraRef.current.y }
              setDragging(true)
              e.currentTarget.setPointerCapture?.(e.pointerId)
            }}
            onPointerMove={(e) => {
              const start = drag.current
              if (!start) return
              setCamera((c) => ({ ...c, x: start.cx + e.clientX - start.x, y: start.cy + e.clientY - start.y }))
            }}
            onPointerUp={() => {
              drag.current = null
              setDragging(false)
            }}
            onPointerCancel={() => {
              drag.current = null
              setDragging(false)
            }}
          />
        )}
      </div>

      <p className="pointer-events-none absolute left-4 top-3 z-20 hidden rounded-lg bg-white/85 px-2.5 py-1.5 text-[11px] text-slate-500 shadow-[0_0_0_1px_rgba(0,0,0,0.06)] lg:block">
        <kbd className="rounded border border-b-2 border-slate-300 bg-slate-50 px-1 font-sans text-slate-700">Space</kbd>{' '}
        끌어서 이동 ·{' '}
        <kbd className="rounded border border-b-2 border-slate-300 bg-slate-50 px-1 font-sans text-slate-700">⌘</kbd>+휠 확대
      </p>

      {/* 디자인 판 · 예전 실제 화면 고르기 (T-405b) — Phase 40 QA(T-416) 뒤 뺀다 */}
      <div
        role="radiogroup"
        aria-label="가운데 화면"
        className="absolute right-4 top-3 z-20 flex rounded-lg bg-white p-0.5 text-[11px] shadow-[0_0_0_1px_rgba(0,0,0,0.06),0_2px_8px_rgba(0,0,0,0.08)]"
      >
        {(
          [
            ['board', '디자인 판', '페이지 전체를 멈춘 그림으로 펼쳐 꾸며요'],
            ['live', '실제 화면', '예전처럼 실제 홈페이지 화면에서 고쳐요'],
          ] as const
        ).map(([key, label, help]) => (
          <button
            key={key}
            type="button"
            role="radio"
            aria-checked={surface === key}
            title={help}
            onClick={() => surface !== key && setSurface(key)}
            className={`rounded-md px-2.5 py-1 font-medium ${
              surface === key ? 'bg-[#e5f4ff] text-[#007be5]' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <CanvasToolbar pageKey={pageKey} />

      <div
        role="group"
        aria-label="확대"
        className="absolute bottom-4 right-4 z-20 flex items-center rounded-lg bg-white shadow-[0_0_0_1px_rgba(0,0,0,0.06),0_2px_8px_rgba(0,0,0,0.08)]"
      >
        <button
          type="button"
          aria-label="축소"
          title="축소 (⌘−)"
          onClick={() => zoomBy(1 / ZOOM_STEP)}
          className="h-8 min-w-8 rounded-lg px-1.5 text-slate-700 hover:bg-slate-100"
        >
          −
        </button>
        <button
          type="button"
          aria-label={`${zoomPct}% — 화면에 맞추기`}
          title="화면에 맞추기 (⇧1)"
          onClick={requestFit}
          data-testid="canvas-zoom"
          className="h-8 min-w-12 rounded-lg px-1.5 text-xs tabular-nums text-slate-700 hover:bg-slate-100"
        >
          {zoomPct}%
        </button>
        <button
          type="button"
          aria-label="확대"
          title="확대 (⌘+)"
          onClick={() => zoomBy(ZOOM_STEP)}
          className="h-8 min-w-8 rounded-lg px-1.5 text-slate-700 hover:bg-slate-100"
        >
          +
        </button>
      </div>
    </div>
  )
}

interface DesignFrameProps {
  device: DesignDevice
  /** iframe 을 연 주소 — 바뀌면 처음부터 다시 불러온다 */
  src: string
  /** 지금 보여 줄 주소(새 열쇠 · 모양 미리 보기) — 다르면 iframe 안에서 조용히 옮긴다 */
  liveSrc: string
  pageId: string
  title: string
  sections: DraftSection[]
  /** 나란히 볼 때 지금 고치는 화면 */
  current: boolean
  /** 캔버스 확대 비율 — 홈페이지가 선택 이름표를 같은 크기로 그리게 알린다 */
  zoom: number
  onExpired: () => void
  /** 디자인 판 (T-405b) — 홈페이지가 보낸 자리 · 휠을 받는다 */
  board?: boolean
  onLayout?: (device: DesignDevice, layout: BoardLayout) => void
  onWheel?: (device: DesignDevice, wheel: BoardWheel) => void
  /** 판의 슬라이드 단추 — seq 가 바뀌면 그 장으로 */
  slideRequest?: { sectionId: string; index: number; seq: number } | null
}

/**
 * 기기 화면 하나 — 홈페이지와 주고받는 메시지는 자기 iframe 것만 받는다.
 * 고칠 수 있는 계정이면 캔버스에 알려 두 번 눌러 고치게 한다 (T-270) — 글자는 바로 저장,
 * 사진 · 버튼은 바꾸기 창. 저장에 실패하면 캔버스를 다시 그려 저장된 값으로 되돌린다.
 */
function DesignFrame({
  device,
  src,
  liveSrc,
  pageId,
  title,
  sections,
  current,
  zoom,
  onExpired,
  board = false,
  onLayout,
  onWheel,
  slideRequest,
}: DesignFrameProps) {
  const selection = useDesignStore((s) => s.selection)
  const selectedFrom = useDesignStore((s) => s.selectedFrom)
  const selectedFrame = useDesignStore((s) => s.selectedFrame)
  const select = useDesignStore((s) => s.select)
  const setDevice = useDesignStore((s) => s.setDevice)
  const view = useDesignStore((s) => s.view)
  const reloadCanvas = useDesignStore((s) => s.reloadCanvas)
  const remountCanvas = useDesignStore((s) => s.remountCanvas)
  const openDialog = useDesignStore((s) => s.openDialog)
  const canEdit = useCanEdit()
  const { apply } = useDesignSession(pageId)
  const frameRef = useRef<HTMLIFrameElement>(null)
  const [ready, setReady] = useState(false)
  const sectionsRef = useRef(sections)
  useEffect(() => {
    sectionsRef.current = sections
  }, [sections])

  // 떠 있는 요소 끌어 놓기 (T-380c) — 초안에 저장한 뒤 캔버스를 다시 그린다
  const { layout: floatingLayout, popups: floatingPopups, change: changeFloating, changePopup } = useFloatingEditor({
    onSaved: reloadCanvas,
    onError: () => {
      toast.error('위치를 저장하지 못했어요. 다시 시도해 주세요.')
      remountCanvas()
    },
  })
  // 글 · 버튼 끌어 옮기기 (T-384a) — 켠 템플릿(올리바 먼저)에서, 고칠 수 있는 계정만
  const freeMove = useFreeMove()
  const movable = canEdit && freeMove
  const movableRef = useRef(movable)
  movableRef.current = movable
  const floatingRef = useRef(floatingLayout)
  const popupsRef = useRef(floatingPopups)
  useEffect(() => {
    floatingRef.current = floatingLayout
    popupsRef.current = floatingPopups
  }, [floatingLayout, floatingPopups])

  // 새 주소면 다시 준비를 기다린다
  useEffect(() => setReady(false), [src])

  // 판 자리 · 휠을 넘길 곳 — 바뀌어도 메시지 받기를 다시 달지 않게
  const onLayoutRef = useRef(onLayout)
  const onWheelRef = useRef(onWheel)
  useEffect(() => {
    onLayoutRef.current = onLayout
    onWheelRef.current = onWheel
  }, [onLayout, onWheel])


  const post = useCallback((msg: ReturnType<typeof designMessage>) => {
    const origin = clientOrigin()
    if (origin) frameRef.current?.contentWindow?.postMessage(msg, origin)
  }, [])

  // 확대 비율 — 선택 이름표 · 손잡이가 줄여 봐도 같은 크기로 (목업)
  useEffect(() => {
    if (ready) post(designMessage('zoom', null, null, { value: String(Math.round(zoom * 1000) / 1000) }))
  }, [ready, zoom, post])

  // 새 열쇠 · 모양 미리 보기 — 캔버스를 다시 불러오지 않고 안에서 그 주소로 옮긴다
  // (보던 자리 · 고른 칸 · 열어 둔 슬라이드가 그대로)
  const shownSrc = useRef(src)
  useEffect(() => {
    shownSrc.current = src
  }, [src])
  useEffect(() => {
    if (!ready || liveSrc === shownSrc.current) return
    shownSrc.current = liveSrc
    post(designMessage('refresh', null, null, { value: canvasPath(liveSrc) }))
  }, [ready, liveSrc, post])

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== clientOrigin() || e.source !== frameRef.current?.contentWindow) return
      const msg = parseDesignMessage(e.data)
      if (!msg) return
      if (msg.type === 'ready') setReady(true)
      // 디자인 판 (T-405b) — 자리 · 휠
      if (board && msg.type === 'layout') {
        const next = parseBoardLayout(msg.value)
        if (next) onLayoutRef.current?.(device, next)
      }
      if (board && msg.type === 'wheel') {
        const w = parseBoardWheel(msg.value)
        if (w) onWheelRef.current?.(device, w)
      }
      if (canEdit && msg.type === 'key') handleEdit('', '', msg)
      else if (canEdit && msg.sectionId && msg.field) handleEdit(msg.sectionId, msg.field, msg)
      if (msg.type === 'expired') onExpired()
      // 블록 사이 ＋ (T-378a) — 그 자리에 넣는 블록 고르기 창
      if (canEdit && msg.type === 'insert') useDesignStore.getState().requestAdd(msg.sectionId)
      // 고정 영역 (T-378a) — 고칠 곳 안내
      if (msg.type === 'locked') toast.info(LOCKED_HELP[msg.value === 'footer' ? 'footer' : 'header'])
      // 기본 블록 손잡이로 바꾼 값 (T-378c) — 버튼 크기 · 사진 비율, 저장 뒤 다시 그린다
      if (canEdit && msg.type === 'setting' && msg.sectionId && msg.field) {
        const section = sectionsRef.current.find((s) => s.id === msg.sectionId)
        const value = handleValue(section, msg.field, msg.value)
        const layout = basicLayoutOf(section)
        const op =
          section && layout && value !== null
            ? fieldsOp(section, [{ field: msg.field, value }], `${section.label} · ${basicChangeLabel(layout, msg.field, value)}`)
            : null
        if (op) apply(op, { reload: true })
        else reloadCanvas()
      }
      // 떠 있는 요소 (T-380c) — 누르면 고르기, 끌어 놓으면 그 자리를 초안에
      // 팝업 끌어 놓기 (T-381) — PC 자리만 (휴대폰은 가운데 · 아래 시트)
      const popupId = msg.type === 'floating' ? popupIdOf(msg.field) : null
      if (popupId) {
        if (view === 'both') setDevice(device)
        useDesignStore.getState().setFloatingTarget(popupTarget(popupId))
        const box = canEdit && device !== 'mobile' ? droppedBox(msg.value) : null
        const entry = popupsRef.current.find((p) => p.id === popupId)
        if (box && entry) {
          changePopup(popupId, {
            ...DEFAULT_POPUP_LAYOUT,
            ...entry.layout,
            pc: placementFromBox(box, { width: box.vw, height: box.vh }),
          })
        }
      }
      if (msg.type === 'floating' && msg.field && FLOATING_KEYS.has(msg.field)) {
        const current = floatingRef.current
        const raw = msg.field as FloatingKey
        const key: FloatingKey = current?.grouped && raw !== 'quick_menu' ? 'buttons' : raw
        if (view === 'both') setDevice(device)
        useDesignStore.getState().setFloatingTarget(key)
        const box = canEdit && current ? droppedBox(msg.value) : null
        if (box && current) {
          const placement = placementFromBox(box, { width: box.vw, height: box.vh })
          changeFloating(setPlacement(current, key, device === 'mobile' ? 'mobile' : 'pc', placement))
        }
      }
      // 끌어 옮긴 글 · 버튼 (T-384a) — 그 화면(PC · 휴대폰) 거리를 초안에, ⌘Z 로 되돌린다
      if (msg.type === 'move' && msg.sectionId && msg.field) {
        const section = sectionsRef.current.find((s) => s.id === msg.sectionId)
        const moved = parseMove(msg.value)
        if (!movableRef.current || !section || !moved || !isMovableField(section, msg.field)) {
          toast.info('이 칸은 옮길 수 없어요. 연결한 콘텐츠 · 게시판 글은 제자리에 둬요.')
          remountCanvas()
        } else {
          if (view === 'both') setDevice(device)
          const before = section.style ?? {}
          const after = setMove(before, msg.field, moved.device, { x: moved.x, y: moved.y })
          apply(
            {
              kind: 'style',
              sectionId: section.id,
              key: `move.${msg.field}.${moved.device}`,
              label: `${section.label} · ${pathLabel(msg.field)} 옮김`,
              before,
              after,
            },
            { reload: false },
          )
        }
      }
      // 여러 칸을 한 번에 — 함께 끌기 · 줄 맞추기 · 같은 간격 (T-408a), 되돌리기 한 번
      if (msg.type === 'moves' && msg.sectionId) {
        const section = sectionsRef.current.find((s) => s.id === msg.sectionId)
        const got = parseMoves(msg.value)
        const moves = got?.moves.filter((m) => section && isMovableField(section, m.field)) ?? []
        if (!movableRef.current || !section || !got || moves.length === 0) {
          toast.info('이 칸들은 옮길 수 없어요. 연결한 콘텐츠 · 게시판 글은 제자리에 둬요.')
          remountCanvas()
        } else {
          if (view === 'both') setDevice(device)
          const before = section.style ?? {}
          const after = moves.reduce((acc, m) => setMove(acc, m.field, got.device, { x: m.x, y: m.y }), before)
          apply(
            {
              kind: 'style',
              sectionId: section.id,
              key: `move.multi.${got.device}`,
              label: `${section.label} · ${moves.length}개 ${MOVES_LABEL[got.action]}`,
              before,
              after,
            },
            { reload: false },
          )
        }
      }
      // Shift 로 누른 칸 — 여러 개 고르기에 더하거나 빼기 (T-408a)
      if (msg.type === 'multi' && msg.sectionId && msg.field) {
        if (view === 'both') setDevice(device)
        useDesignStore
          .getState()
          .toggleMulti(
            msg.sectionId,
            msg.field,
            (field) => knownSelection(sectionsRef.current, { sectionId: msg.sectionId, field }),
            'canvas',
            device,
          )
      }
      // 섹션 위에 얹은 요소 자리 (T-384b) — 끌기 · 폭 · 높이 · 화살표
      if (msg.type === 'place' && msg.sectionId) {
        const section = sectionsRef.current.find((s) => s.id === msg.sectionId)
        const placed = parsePlace(msg.value)
        if (!movableRef.current || !section || !placed || !isPlacedSection(section)) {
          remountCanvas()
        } else {
          if (view === 'both') setDevice(device)
          const before = section.style ?? {}
          const { device: placeDevice, ...box } = placed
          apply(
            {
              kind: 'style',
              sectionId: section.id,
              key: `place.${placeDevice}`,
              label: `${section.label} 옮김`,
              before,
              after: setPlace(before, placeDevice, box),
            },
            { reload: false },
          )
        }
      }
      // 템플릿 색 — 글자색 견본 (T-378b)
      if (msg.type === 'palette') useDesignStore.getState().setPalette(paletteOf(msg.value))
      // 지금 글자 · 색 모양 — 저장한 스타일 처음 뽑기 (T-414b)
      if (msg.type === 'looks') useDesignStore.getState().setBoardLooks(device, parseBoardLooks(msg.value))
      if (msg.type === 'select') {
        // 나란히 볼 때 누른 화면이 고치는 기기가 된다 (태블릿은 PC 값을 따른다)
        if (view === 'both') setDevice(device)
        select(
          knownSelection(sectionsRef.current, { sectionId: msg.sectionId, field: msg.field }),
          'canvas',
          device,
          msg.field,
        )
        // 템플릿 원래 슬라이드 (T-411c) — 고를 때마다 새로 (select 가 지운 뒤)
        useDesignStore.getState().setNativeSlider(parseNativeSlider(msg.value))
      }
    }
    const handleEdit = (sectionId: string, field: string, msg: DesignMessage) => {
      if (msg.type === 'image') openDialog({ kind: 'image', sectionId, field })
      if (msg.type === 'link') openDialog({ kind: 'link', sectionId, field, urlField: msg.urlField })
      if (msg.type === 'textlink') {
        const picked = textLinkOf(msg.value)
        if (picked) openDialog({ kind: 'textlink', sectionId, field, ...picked })
      }
      if (msg.type === 'edit' && typeof msg.value === 'string') {
        const section = sectionsRef.current.find((s) => s.id === sectionId)
        const op = section
          ? fieldsOp(section, [{ field, value: msg.value, format: msg.format ?? 'plain' }], `${section.label} · ${fieldLabel(listKeyOf(field))} 고침`)
          : null
        if (!op) {
          toast.error('고친 칸을 찾지 못했어요. 화면을 새로 불러올게요.')
          remountCanvas()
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
  }, [select, setDevice, view, device, canEdit, openDialog, apply, reloadCanvas, remountCanvas, onExpired, changeFloating, changePopup, board])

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

  // 글 일부 링크 창의 답 (T-417c) — 캔버스가 고른 글에 걸고 저장한다
  const textLinkReply = useDesignStore((s) => s.textLinkReply)
  useEffect(() => {
    if (textLinkReply) post(designMessage('textlink', null, null, { value: textLinkReply.href }))
  }, [textLinkReply, post])

  // AI 제안 글 미리 보기 (T-393a) — 준비되면(다시 그린 뒤에도) 글자만 바꿔 보인다.
  // 거둘 때는 AI 패널이 캔버스를 다시 그린다
  const textPreview = useDesignStore((s) => s.textPreview)
  useEffect(() => {
    if (!ready) return
    for (const t of textPreview) post(designMessage('text', t.sectionId, t.field, { value: t.value }))
  }, [ready, textPreview, post])

  // 새로 넣은 블록 — 다시 그린 캔버스가 준비되면 그쪽으로 내리고 깜빡인다 (T-378a)
  const flashRequest = useDesignStore((s) => s.flashRequest)
  const flashed = useRef(0)
  useEffect(() => {
    if (!ready || !flashRequest || flashed.current === flashRequest.n) return
    flashed.current = flashRequest.n
    post(designMessage('flash', flashRequest.id))
  }, [ready, flashRequest, post])

  // 캔버스가 준비되면 고칠 수 있는지 알리고, 다시 그린 뒤에도 고른 곳으로 돌아간다
  useEffect(() => {
    if (!ready) return
    post(designMessage('mode', null, null, { value: canEdit ? 'edit' : 'view' }))
    post(designMessage('move', null, null, { value: movable ? 'on' : 'off' }))
    const { selection: now } = useDesignStore.getState()
    if (now.sectionId) post(designMessage('select', now.sectionId, now.field))
  }, [ready, canEdit, movable, post])

  // 판의 슬라이드 단추 (T-405b) — 그 장으로, 다시 그린 뒤에는 보내지 않는다(처음 장부터)
  const sentSlide = useRef(0)
  useEffect(() => {
    if (!ready || !slideRequest || slideRequest.seq === sentSlide.current) return
    sentSlide.current = slideRequest.seq
    post(designMessage('slide', slideRequest.sectionId, null, { value: String(slideRequest.index) }))
  }, [ready, slideRequest, post])

  // 확인 필요 블록 노란 테두리 (T-396b) — 다시 그린 뒤에도, 표시가 풀리면 바로
  const reviewIds = JSON.stringify(sections.filter((s) => reviewMarks(s).length > 0).map((s) => s.id))
  useEffect(() => {
    if (!ready) return
    post(designMessage('review', null, null, { value: reviewIds }))
  }, [ready, reviewIds, post])

  // 고른 팝업을 캔버스에 띄운다 (T-381) — 다시 그린 뒤에도
  const floatingTarget = useDesignStore((s) => s.floatingTarget)
  useEffect(() => {
    if (!ready) return
    post(designMessage('popup', null, popupIdOf(floatingTarget)))
  }, [ready, floatingTarget, post])

  // 판에서 마우스 올렸을 때 모습 보기 (T-410) — 두 기기 캔버스 모두
  // 저장한 스타일 (T-414b) — 고치는 대로 판에 바로 (저장 전에도). 준비되면 지금 값부터
  const savedView = useSavedStyles().data
  // 아직 못 읽었으면 보내지 않는다 — 홈페이지가 그린 값을 비우지 않게
  const savedJson = savedView === undefined ? null : savedView.styles ? JSON.stringify(savedView.styles) : ''
  useEffect(() => {
    if (ready && savedJson !== null) post(designMessage('savedStyles', null, null, { value: savedJson }))
  }, [ready, savedJson, post])

  const hoverView = useDesignStore((s) => s.hoverView)
  useEffect(() => {
    if (!ready) return
    post(designMessage('hoverView', hoverView?.sectionId ?? null, hoverView?.field ?? null))
  }, [ready, hoverView, post])

  // 줄 맞추기 · 같은 간격 (T-408a) — 고치는 기기 캔버스만 재서 돌려준다
  const arrangeRequest = useDesignStore((s) => s.arrangeRequest)
  const editingDevice = useDesignStore((s) => s.device)
  const sentArrange = useRef(0)
  useEffect(() => {
    if (!ready || !arrangeRequest || arrangeRequest.seq === sentArrange.current) return
    if ((editingDevice === 'mobile') !== (device === 'mobile')) return
    sentArrange.current = arrangeRequest.seq
    const { sectionId, fields, action, gap } = arrangeRequest
    post(designMessage('arrange', sectionId, null, { value: JSON.stringify({ fields, action, gap }) }))
  }, [ready, arrangeRequest, editingDevice, device, post])

  // 다른 곳에서 고른 선택을 이 화면에 — 테두리 · 그 위치로 스크롤.
  // 이 화면에서 누른 선택은 되돌리지 않는다 (나란히 볼 때 다른 화면은 따라온다)
  useEffect(() => {
    if (!ready) return
    if (selectedFrom === 'canvas' && selectedFrame === device) return
    // 카드 묶음 · 카드 하나(T-411b)는 고른 칸 이름('@cards' · '@card.N')으로
    const exact = useDesignStore.getState().exactField
    post(designMessage('select', selection.sectionId, parseCardField(exact) !== null ? exact : selection.field))
  }, [ready, selection, selectedFrom, selectedFrame, device, post])

  // 여러 개 고름을 캔버스에 (T-408a) — 고르기 알림 뒤에 (나란히 볼 때 다른 화면도 고르기가 목록을 지우지 않게). 칸마다 테두리 · 함께 끌기. 하나면 그 칸(또는 섹션)을 고르게
  const multi = useDesignStore((s) => s.multi)
  useEffect(() => {
    if (!ready) return
    const { selection: now, exactField } = useDesignStore.getState()
    post(designMessage('multi', now.sectionId, multi.length > 1 ? null : exactField, { value: JSON.stringify(multi) }))
  }, [ready, multi, post])

  return (
    <iframe
      ref={frameRef}
      key={src}
      src={src}
      title={title}
      data-device-width={CANVAS_WIDTH[device]}
      className={`block h-full w-full bg-white ${
        current
          ? 'shadow-[0_0_0_2px_#0d99ff,0_2px_12px_rgba(0,0,0,0.08)]'
          : 'shadow-[0_0_0_1px_rgba(0,0,0,0.1),0_2px_12px_rgba(0,0,0,0.08)]'
      }`}
    />
  )
}

/** 캔버스가 알려 준 고른 글 · 지금 주소 (T-417c) */
function textLinkOf(value: string | null | undefined): { text: string; href: string | null } | null {
  try {
    const data = JSON.parse(value ?? '') as { text?: unknown; href?: unknown }
    return {
      text: typeof data.text === 'string' ? data.text.slice(0, 80) : '',
      href: typeof data.href === 'string' ? data.href : null,
    }
  } catch {
    return null
  }
}
