/**
 * 공통 영역 판 (T-413c, 스튜디오 기획 16.6) — 헤더 · 푸터 · 떠 있는 버튼 값 고치기.
 *
 * 값은 떠 있는 요소 설정 초안(`floating_draft`)의 header · footer · dock 칸 (T-413a · b).
 * 비운 칸은 템플릿 처음 값이라, 처음 값으로 되돌리면 칸을 지운다.
 */
import type {
  DockStyle,
  FloatingItem,
  FloatingLayout,
  FloatingPlacement,
  FooterPart,
  FooterStyle,
  HeaderStyle,
} from '@cms/types'

export const HEADER_LIMITS = {
  height: [40, 160],
  mobileHeight: [40, 120],
  margin: [0, 60],
  logoHeight: [16, 120],
} as const
export const DOCK_GAP_MAX = 40
export const NOTICE_MAX = 80

export const FOOTER_PARTS: [FooterPart, string][] = [
  ['terms', '약관 · 개인정보처리방침'],
  ['company', '회사 정보'],
  ['contact', '연락처'],
  ['sns', 'SNS'],
  ['copyright', '저작권'],
]

/** 템플릿이 못 하는 칸의 이유 (홈페이지 data-*-supports 에 없을 때) */
export const UNSUPPORTED_NOTE = '이 템플릿 헤더 · 푸터에는 없는 칸이에요'

const empty = (v: unknown): boolean =>
  v === null || v === undefined || v === '' || (Array.isArray(v) && v.length === 0)

/** 비운 칸을 지운 사본 — 다 비면 null (템플릿 처음 값) */
function compact<T extends object>(value: T): T | null {
  const out: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(value)) {
    if (empty(v)) continue
    if (typeof v === 'object' && !Array.isArray(v)) {
      const inner = compact(v as object)
      if (inner) out[k] = inner
      continue
    }
    out[k] = v
  }
  return Object.keys(out).length ? (out as T) : null
}

export function setHeader(layout: FloatingLayout, patch: Partial<HeaderStyle>): FloatingLayout {
  return { ...layout, header: compact({ ...(layout.header ?? {}), ...patch }) }
}

export function setFooter(layout: FloatingLayout, patch: Partial<FooterStyle>): FloatingLayout {
  return { ...layout, footer: compact({ ...(layout.footer ?? {}), ...patch }) }
}

/** 푸터에 보일 것 — 켜면 칸을 지운다 (비우면 보임) */
export function setFooterShow(
  layout: FloatingLayout,
  part: FooterPart,
  on: boolean
): FloatingLayout {
  const show = { ...(layout.footer?.show ?? {}), [part]: on ? null : false }
  return setFooter(layout, { show })
}

export function setDock(layout: FloatingLayout, patch: Partial<DockStyle>): FloatingLayout {
  return { ...layout, dock: compact({ ...(layout.dock ?? {}), ...patch }) }
}

/** 헤더 숨길 페이지 켜고 끄기 */
export function toggleHiddenPage(layout: FloatingLayout, pageKey: string): FloatingLayout {
  const list = layout.header?.hiddenPages ?? []
  const next = list.includes(pageKey) ? list.filter((k) => k !== pageKey) : [...list, pageKey]
  return setHeader(layout, { hiddenPages: next })
}

export type ChromeResetPart = 'header' | 'footer' | 'dock'

/** 템플릿 처음대로 — 그 칸을 통째로 지운다 (모양 이름 chrome 은 그대로) */
export const resetPart = (layout: FloatingLayout, part: ChromeResetPart): FloatingLayout => ({
  ...layout,
  [part]: null,
})

// ── 떠 있는 버튼 쪽 ─────────────────────────────────────────────

/** 쪽을 바꾸는 떠 있는 요소 — 퀵메뉴 · 버튼 묶음 */
export const SIDE_KEYS = ['quick_menu', 'buttons'] as const
const EDGE_GAP = 24

const sideOf = (item: FloatingItem | undefined): 'left' | 'right' | null => {
  const edge = item?.pc?.x_edge
  return edge === 'left' || edge === 'right' ? edge : null
}

/** 지금 쪽 — 옮긴 적이 없으면 null (템플릿 기본 자리) */
export function dockSide(layout: FloatingLayout, keys: readonly string[]): 'left' | 'right' | null {
  for (const key of SIDE_KEYS) {
    if (!keys.includes(key)) continue
    const side = sideOf(layout.items[key])
    if (side) return side
  }
  return null
}

const placeAt = (
  p: FloatingPlacement | null | undefined,
  side: 'left' | 'right'
): FloatingPlacement => ({
  x_edge: side,
  x: p && (p.x_edge === 'left' || p.x_edge === 'right') ? p.x : EDGE_GAP,
  x_unit: p && (p.x_edge === 'left' || p.x_edge === 'right') ? p.x_unit : 'px',
  y_edge: p?.y_edge ?? 'bottom',
  y: p?.y ?? EDGE_GAP,
  y_unit: p?.y_unit ?? 'px',
})

/**
 * 판에 있는 퀵메뉴 · 버튼 묶음을 그쪽으로 — 거리는 그대로 두고 가장자리만 바꾼다.
 * 옮긴 적이 없으면 아래에서 24px.
 */
export function setDockSide(
  layout: FloatingLayout,
  keys: readonly string[],
  side: 'left' | 'right'
): FloatingLayout {
  const items = { ...layout.items }
  for (const key of SIDE_KEYS) {
    if (!keys.includes(key)) continue
    const item: FloatingItem = items[key] ?? { pc: null, mobile: null, hidden_pages: [] }
    items[key] = { ...item, pc: placeAt(item.pc, side), mobile: placeAt(item.mobile, side) }
  }
  return { ...layout, items }
}

// ── 되돌리기 ───────────────────────────────────────────────────

const MAX_HISTORY = 50

/** 공통 영역 판 안 되돌리기 기록 — 블록 기록과 따로 (⌘Z 는 판이 열린 동안 여기부터) */
export class ChromeHistory {
  private past: FloatingLayout[] = []
  private future: FloatingLayout[] = []

  push(before: FloatingLayout): void {
    this.past.push(before)
    if (this.past.length > MAX_HISTORY) this.past.shift()
    this.future = []
  }

  undo(current: FloatingLayout): FloatingLayout | null {
    const prev = this.past.pop()
    if (!prev) return null
    this.future.push(current)
    return prev
  }

  redo(current: FloatingLayout): FloatingLayout | null {
    const next = this.future.pop()
    if (!next) return null
    this.past.push(current)
    return next
  }

  get size(): number {
    return this.past.length
  }
}

/** 판이 알려 준 지원 칸 — 모르면(null) 모두 된다고 본다 */
export const supported = (list: string[] | null | undefined, key: string): boolean =>
  !list || list.includes(key)
