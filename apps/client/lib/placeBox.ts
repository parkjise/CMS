/**
 * 섹션 위에 얹은 요소 (T-384b, 스튜디오 기획 2장 2번).
 *
 * 하위 블록(parent_section_id)의 `style.place = { pc: { x, y, w?, h? }, mobile: {...} }` —
 * 상위 섹션 왼쪽 위에서 잰 px(PC 는 1440 캔버스 기준). 서버 `schemas/section_style.py` 와 같은 모양.
 * - 가로 자리는 섹션 폭 비율(x / 1440)로 — 더 넓은 화면에서도 같은 비율 자리
 * - 휴대폰을 따로 안 정하면 PC 자리를 화면 폭 비율로 줄이고, 폭은 화면 안(좌우 16px 여백)으로
 * - 섹션은 얹은 요소가 다 들어가게 높이를 늘린다 (`PlacedLayer`)
 * - 홈페이지가 그린 뒤 섹션을 재서 놓는다 — 검색엔진이 처음 받는 HTML 에는 없다 (2026-12-26 사용자 결정)
 */

export interface PlaceBox {
  x: number
  y: number
  w?: number
  h?: number
}
export interface Place {
  pc?: PlaceBox
  mobile?: PlaceBox
}

/** PC 캔버스 폭 — 서버 PLACE_LEFT 와 같다 */
export const PLACE_BASE_WIDTH = 1440
const PLACE_TOP = 4000
const MIN_SIZE = 16
/** 휴대폰 화면 좌우 여백 */
export const PLACE_GUTTER = 16

const SECTION_ID = /^[0-9a-fA-F-]{8,64}$/

const int = (v: unknown, min: number, max: number): number | undefined =>
  typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max ? v : undefined

function readBox(raw: unknown): PlaceBox | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const r = raw as Record<string, unknown>
  const x = int(r.x ?? 0, -PLACE_BASE_WIDTH, PLACE_BASE_WIDTH)
  const y = int(r.y ?? 0, -PLACE_TOP, PLACE_TOP)
  if (x === undefined || y === undefined) return undefined
  const box: PlaceBox = { x, y }
  const w = int(r.w, MIN_SIZE, PLACE_BASE_WIDTH)
  const h = int(r.h, MIN_SIZE, PLACE_TOP)
  if (w !== undefined) box.w = w
  if (h !== undefined) box.h = h
  return box
}

/** 저장 값 → 얹은 자리 (범위 밖 · 모르는 값은 버린다 — CSS 로 들어가서). PC 자리가 없으면 얹지 않는다 */
export function readPlace(style: unknown): Place | null {
  if (!style || typeof style !== 'object') return null
  const raw = (style as { place?: unknown }).place
  if (!raw || typeof raw !== 'object') return null
  const pc = readBox((raw as Record<string, unknown>).pc)
  if (!pc) return null
  const mobile = readBox((raw as Record<string, unknown>).mobile)
  return mobile ? { pc, mobile } : { pc }
}

interface PlacedSection {
  id: string
  parent_section_id?: string | null
  style?: unknown
}

/** 섹션 위에 얹을 하위 블록인가 — 상위가 이 페이지에 그려지고 자리가 있을 때만 (아니면 예전처럼 차례대로) */
export function isPlaced(section: PlacedSection, drawnIds: ReadonlySet<string>): boolean {
  const parent = section.parent_section_id
  return Boolean(parent && parent !== section.id && drawnIds.has(parent) && readPlace(section.style))
}

/** 상위 섹션 상자 — 게시판처럼 상자 없는 감싸개(data-section-contents)면 안의 바깥 요소 */
export const hostSelector = (parentId: string): string =>
  `:is([data-section-root="${parentId}"]:not([data-section-contents]),[data-section-root="${parentId}"][data-section-contents] > *)`

const pct = (x: number) => `${+((x / PLACE_BASE_WIDTH) * 100).toFixed(4)}%`

/**
 * 얹은 요소 자리 CSS — `[data-placed="id"]` 상자에. 상위 섹션은 자리 기준(position: relative)이 된다.
 * mobileMedia = 홈페이지 휴대폰 미디어 쿼리
 */
export function placeCss(childId: string, parentId: string, place: Place | null, mobileMedia: string): string {
  if (!place?.pc || !SECTION_ID.test(childId) || !SECTION_ID.test(parentId)) return ''
  const sel = `[data-placed="${childId}"]`
  const box = (b: PlaceBox, top: string) =>
    [
      'position:absolute',
      `left:${pct(b.x)}`,
      `top:${top}`,
      b.w ? `width:${b.w}px` : 'width:max-content',
      `max-width:calc(100% - ${PLACE_GUTTER * 2}px)`,
      b.h ? `height:${b.h}px` : '',
      'margin:0',
      'z-index:2',
    ]
      .filter(Boolean)
      .join(';')
  const { pc, mobile } = place
  const small = mobile
    ? `${box(mobile, `${mobile.y}px`)};left:${mobile.x}px`
    : // 휴대폰 자동 — 세로도 화면 폭 비율로
      box(pc, `calc(100vw * ${pc.y} / ${PLACE_BASE_WIDTH})`)
  return [
    `${hostSelector(parentId)}{position:relative}`,
    `${sel}{${box(pc, `${pc.y}px`)}}`,
    `@media ${mobileMedia}{${sel}{${small};translate:var(--place-fit-x, 0px) 0}}`,
  ].join('')
}

/** 휴대폰 화면 맞춤 — 상위 섹션 안(좌우 여백)으로 당길 가로 거리 */
export function placeFitX(left: number, width: number, hostWidth: number): number {
  const min = PLACE_GUTTER
  const max = hostWidth - PLACE_GUTTER - width
  if (width >= hostWidth - PLACE_GUTTER * 2) return Math.round(min - left)
  if (left < min) return Math.round(min - left)
  if (left > max) return Math.round(max - left)
  return 0
}

/** 상위 섹션을 늘릴 높이 — 얹은 요소 아래 끝 중 가장 아래 + 여백. 요소가 없거나 섹션 원래 높이(natural)로 충분하면 0 */
export function placedMinHeight(bottoms: number[], natural = 0): number {
  const lowest = bottoms.filter((b) => Number.isFinite(b) && b > 0)
  if (!lowest.length) return 0
  const need = Math.ceil(Math.max(...lowest) + PLACE_GUTTER)
  // 섹션이 원래 그만큼 높으면 늘리지 않는다 — 템플릿이 정한 높이를 그대로 둔다
  return need > natural ? need : 0
}

/** 섹션 가운데 · 다른 얹은 요소 끝에 이만큼 가까우면 붙는다 */
export const PLACE_SNAP = 6

export interface PlaceDraft {
  left: number
  top: number
  width: number
  height: number
}

/**
 * 끌거나 폭을 바꾼 상자를 섹션 안에 맞춘다 (T-384b) — 왼쪽 · 오른쪽 · 위는 섹션 안, 아래는 섹션이
 * 늘어나니 막지 않는다. 섹션 가운데 · 다른 요소 왼쪽 끝 · 위 끝에 가까우면 붙고, 붙은 선을 돌려준다.
 * 좌표는 섹션 왼쪽 위 기준 px
 */
export function clampPlace(
  box: PlaceDraft,
  hostWidth: number,
  others: PlaceDraft[],
): { box: PlaceDraft; guides: { axis: 'x' | 'y'; pos: number }[] } {
  const width = Math.min(Math.max(MIN_SIZE, box.width), hostWidth)
  let left = Math.min(Math.max(0, box.left), Math.max(0, hostWidth - width))
  let top = Math.max(0, box.top)
  const guides: { axis: 'x' | 'y'; pos: number }[] = []
  const center = hostWidth / 2
  if (Math.abs(left + width / 2 - center) <= PLACE_SNAP) {
    left = center - width / 2
    guides.push({ axis: 'x', pos: center })
  } else {
    const edge = others.find((o) => Math.abs(o.left - left) <= PLACE_SNAP)
    if (edge) {
      left = edge.left
      guides.push({ axis: 'x', pos: edge.left })
    }
  }
  const line = others.find((o) => Math.abs(o.top - top) <= PLACE_SNAP)
  if (line) {
    top = line.top
    guides.push({ axis: 'y', pos: line.top })
  }
  return { box: { left: Math.round(left), top: Math.round(top), width: Math.round(width), height: Math.round(box.height) }, guides }
}

/** 화면 좌표 상자 → 저장할 자리. PC 는 가로를 1440 캔버스 기준으로, 휴대폰은 px 그대로 */
export function toPlaceBox(box: PlaceDraft, hostWidth: number, device: 'pc' | 'mobile', keep: { w: boolean; h: boolean }): PlaceBox {
  const scale = device === 'pc' && hostWidth > 0 ? PLACE_BASE_WIDTH / hostWidth : 1
  const x = Math.round(box.left * scale)
  const out: PlaceBox = {
    x: Math.min(PLACE_BASE_WIDTH, Math.max(-PLACE_BASE_WIDTH, x)),
    y: Math.min(PLACE_TOP, Math.max(-PLACE_TOP, Math.round(box.top))),
  }
  if (keep.w) out.w = Math.min(PLACE_BASE_WIDTH, Math.max(MIN_SIZE, Math.round(box.width)))
  if (keep.h) out.h = Math.min(PLACE_TOP, Math.max(MIN_SIZE, Math.round(box.height)))
  return out
}

/** 스튜디오 바로 보기 — 얹은 요소면 새 자리 CSS 도 (상위는 화면의 상자에서 읽는다) */
export function livePlaceCss(doc: Document, sectionId: string, style: unknown): string {
  const id = sectionId.replace(/["\\]/g, '')
  // 상자는 상위 섹션을 찾은 뒤에야 붙는다 — 판이 막 열렸을 때 온 디자인에도 자리를 잃지 않게
  // 서버가 그린 스타일 태그의 상위 섹션 표시도 본다 (T-416 H2)
  const parent =
    doc.querySelector(`[data-placed="${id}"]`)?.getAttribute('data-placed-parent') ||
    doc.querySelector(`style[data-section-style="${id}"]`)?.getAttribute('data-placed-parent')
  return parent ? placeCss(sectionId, parent, readPlace(style), '(max-width: 767px)') : ''
}
