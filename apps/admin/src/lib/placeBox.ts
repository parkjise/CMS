import type { DraftSection } from '@/hooks/usePageDraft'
import type { SectionStyle } from '@/lib/styleSchema'

/**
 * 섹션 위에 얹은 요소 (T-384b, 스튜디오 기획 2장 2번) — 서버 `schemas/section_style.py` ·
 * 홈페이지 `lib/placeBox.ts` 와 같은 모양.
 * 상위 섹션의 하위 블록이고 `style.place = { pc: { x, y, w?, h? }, mobile: {...} }` — 섹션 왼쪽 위에서
 * 잰 px (PC 는 1440 캔버스 기준). 휴대폰을 안 정하면 홈페이지가 PC 자리를 화면 폭 비율로 줄인다.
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
export type PlaceDevice = 'pc' | 'mobile'

const LEFT = 1440
const TOP = 4000
const MIN = 16

export type PlacedLayout = 'common-heading' | 'common-richtext' | 'common-button' | 'common-image' | 'common-divider'

/** 얹을 수 있는 요소 — 서버 PLACED_LAYOUTS 와 같은 순서. 처음 자리는 1440 캔버스 가운데쯤 */
export const PLACED_KINDS: { layout: PlacedLayout; label: string; place: PlaceBox }[] = [
  { layout: 'common-heading', label: '제목', place: { x: 480, y: 40, w: 480 } },
  { layout: 'common-richtext', label: '텍스트', place: { x: 480, y: 120, w: 480 } },
  { layout: 'common-button', label: '버튼', place: { x: 600, y: 200, w: 240 } },
  { layout: 'common-image', label: '이미지', place: { x: 560, y: 40, w: 320, h: 240 } },
  { layout: 'common-divider', label: '구분선', place: { x: 560, y: 40, w: 320 } },
]

/** 얹은 요소인가 — 상위 섹션이 있고 자리가 있으면 */
export const isPlacedSection = (section: DraftSection | undefined): boolean =>
  Boolean(section?.parent_section_id && (section.style as SectionStyle | undefined)?.place?.pc)

export const placeOf = (style: SectionStyle | undefined): Place => style?.place ?? {}

const intIn = (v: unknown, min: number, max: number): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max

/** 캔버스가 보낸 자리 — 모양이 틀리면 null */
export function parsePlace(value: string | null | undefined): (PlaceBox & { device: PlaceDevice }) | null {
  try {
    const raw = JSON.parse(value ?? '') as Record<string, unknown>
    if (!intIn(raw.x, -LEFT, LEFT) || !intIn(raw.y, -TOP, TOP)) return null
    const box: PlaceBox & { device: PlaceDevice } = { x: raw.x, y: raw.y, device: raw.device === 'mobile' ? 'mobile' : 'pc' }
    if (raw.w !== undefined) {
      if (!intIn(raw.w, MIN, LEFT)) return null
      box.w = raw.w
    }
    if (raw.h !== undefined) {
      if (!intIn(raw.h, MIN, TOP)) return null
      box.h = raw.h
    }
    return box
  } catch {
    return null
  }
}

/** 한 기기 자리를 바꾼 새 디자인 — null 이면 휴대폰 자리를 지운다(PC 자리 따르기). PC 자리는 지우지 않는다 */
export function setPlace(style: SectionStyle | undefined, device: PlaceDevice, box: PlaceBox | null): SectionStyle {
  const next: SectionStyle = { ...style }
  const place: Place = { ...(next.place ?? {}) }
  if (box === null) {
    if (device === 'mobile') delete place.mobile
  } else {
    place[device] = { ...box }
  }
  next.place = place
  return next
}
