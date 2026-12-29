import type { DesignDevice, DesignView } from '@/stores/designStore'

/** 기기별 캔버스 폭 — 홈페이지가 이 폭의 레이아웃으로 그려진다 (T-341: PC 는 실제 PC 폭) */
export const CANVAS_WIDTH: Record<DesignDevice, number> = { pc: 1440, tablet: 768, mobile: 390 }

/** 기기별 화면 높이 — 캔버스의 홈페이지 창은 이 높이로 보이고 안에서 스크롤한다 (T-376) */
export const CANVAS_HEIGHT: Record<DesignDevice, number> = { pc: 900, tablet: 1024, mobile: 844 }

/** 나란히 볼 때 화면 사이 간격 (목업과 같다) */
export const FRAME_GAP = 120

/** 확대 범위 — 목업과 같다 */
export const ZOOM_MIN = 0.1
export const ZOOM_MAX = 2
/** [+] · [−] 한 번에 바뀌는 비율 */
export const ZOOM_STEP = 1.25

/** 맞춤 여백 — 위는 화면 이름 · 안내 줄, 아래는 도구 막대 자리 */
const FIT_PAD_X = 48
export const FIT_PAD_TOP = 76
const FIT_PAD_BOTTOM = 88

/** 상단 화면 전환 → 캔버스에 띄울 화면들 (왼쪽부터) */
export function framesOf(view: DesignView): DesignDevice[] {
  return view === 'both' ? ['pc', 'mobile'] : [view]
}

export interface FrameLayout {
  /** 화면마다 왼쪽 끝 위치 (줄이기 전 px) */
  x: Partial<Record<DesignDevice, number>>
  width: number
  height: number
}

/** 디자인 판 최대 높이 (T-405b) — 아주 긴 페이지는 여기서 자른다 */
export const BOARD_MAX_HEIGHT = 30000

/** 판 높이 — 홈페이지가 알려 준 페이지 높이, 모르면 화면 한 칸. 최대 BOARD_MAX_HEIGHT */
export function boardHeight(device: DesignDevice, pageHeight: number | null | undefined): number {
  if (!pageHeight || !Number.isFinite(pageHeight) || pageHeight <= 0) return CANVAS_HEIGHT[device]
  return Math.min(BOARD_MAX_HEIGHT, Math.max(CANVAS_HEIGHT[device], Math.ceil(pageHeight)))
}

/** 화면들을 가로로 늘어놓은 크기 — 위쪽을 맞춘다. heights 가 있으면 그 높이(디자인 판) */
export function layoutFrames(
  devices: DesignDevice[],
  heights?: Partial<Record<DesignDevice, number>>,
): FrameLayout {
  const x: FrameLayout['x'] = {}
  let left = 0
  for (const d of devices) {
    x[d] = left
    left += CANVAS_WIDTH[d] + FRAME_GAP
  }
  return {
    x,
    width: Math.max(0, left - FRAME_GAP),
    height: Math.max(0, ...devices.map((d) => heights?.[d] ?? CANVAS_HEIGHT[d])),
  }
}

/** 캔버스 시점 — 확대 배율과 옮긴 거리(px) */
export interface Camera {
  zoom: number
  x: number
  y: number
}

const clampZoom = (zoom: number) => Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, zoom))

/**
 * 맞춤 (목업 fit) — 화면들이 캔버스에 다 보이게 줄이고 가운데에 둔다. 100% 보다 키우지는 않는다.
 * 자리를 아직 모르면(0) 100% 로 둔다.
 */
export function fitCamera(areaWidth: number, areaHeight: number, layout: FrameLayout): Camera {
  if (areaWidth <= 0 || areaHeight <= 0 || layout.width <= 0) {
    return { zoom: 1, x: 0, y: FIT_PAD_TOP }
  }
  const zoom = clampZoom(
    Math.min(
      (areaWidth - FIT_PAD_X * 2) / layout.width,
      (areaHeight - FIT_PAD_TOP - FIT_PAD_BOTTOM) / layout.height,
      1,
    ),
  )
  const freeY = areaHeight - FIT_PAD_TOP - FIT_PAD_BOTTOM - layout.height * zoom
  return {
    zoom,
    x: Math.round((areaWidth - layout.width * zoom) / 2),
    y: Math.round(FIT_PAD_TOP + Math.max(0, freeY / 2)),
  }
}

/** (cx, cy) 를 중심으로 확대 · 축소 — 그 점 아래의 화면이 그대로 있게 */
export function zoomAround(camera: Camera, factor: number, cx: number, cy: number): Camera {
  const zoom = clampZoom(camera.zoom * factor)
  if (zoom === camera.zoom) return camera
  return {
    zoom,
    x: cx - ((cx - camera.x) * zoom) / camera.zoom,
    y: cy - ((cy - camera.y) * zoom) / camera.zoom,
  }
}

/** 미리보기 화면 크기 — 실제 기기 크기로 그리고 자리에 맞게 줄인다. PC 는 자리를 꽉 채운다 */
export interface PreviewBox {
  width: number
  height: number
  scale: number
}

export function previewBox(device: DesignDevice, areaWidth: number, areaHeight: number): PreviewBox {
  if (device === 'pc') return { width: Math.max(0, areaWidth), height: Math.max(0, areaHeight), scale: 1 }
  const width = CANVAS_WIDTH[device]
  const height = CANVAS_HEIGHT[device]
  const scale =
    areaWidth > 0 && areaHeight > 0 ? Math.min(1, areaWidth / width, areaHeight / height) : 1
  return { width, height, scale }
}

/**
 * 디자인 판 맞춤 (T-405b) — 판은 길어서 폭에 맞추고 맨 위부터 보여 준다. 100% 보다 키우지 않는다.
 * 높이는 보지 않는다 — 페이지 높이가 늦게 와도 시점이 튀지 않게
 */
export function fitBoardCamera(areaWidth: number, layout: Pick<FrameLayout, 'width'>): Camera {
  if (areaWidth <= 0 || layout.width <= 0) return { zoom: 1, x: 0, y: FIT_PAD_TOP }
  const zoom = clampZoom(Math.min((areaWidth - FIT_PAD_X * 2) / layout.width, 1))
  return { zoom, x: Math.round((areaWidth - layout.width * zoom) / 2), y: FIT_PAD_TOP }
}

/** 판 위 한 점(px)이 캔버스 자리 위쪽 근처에 오게 — 레이어에서 고른 섹션으로 옮길 때 */
export function cameraToShow(camera: Camera, worldY: number, top = FIT_PAD_TOP): Camera {
  return { ...camera, y: Math.round(top - worldY * camera.zoom) }
}
