/**
 * 스튜디오 캔버스에서 떠 있는 요소 끌기 (T-380c, 스튜디오 기획 5.1) — 순수 함수.
 * 놓은 상자는 관리자에 보내고, 관리자가 가장자리 기준 자리로 바꿔 초안에 저장한다.
 */

export interface DragBox {
  left: number
  top: number
  width: number
  height: number
}

/** 가장자리 착 붙기 거리 */
export const DRAG_SNAP = 8
/** 이만큼 안 움직였으면 끌기가 아니라 고르기 */
export const DRAG_THRESHOLD = 4

/**
 * 누른 곳에서 옮길 떠 있는 요소 — 이름이 있는 조상 중 화면에 고정된 것 (편집 모드 버튼은 빼고).
 * 가운데 나란히 놓인 팝업처럼 고정된 줄 안에 있는 것은 `data-floating-drag` 로 표시한다 (T-381)
 */
export function floatingElementOf(target: Element | null, win: Window): HTMLElement | null {
  let el = target?.closest?.<HTMLElement>('[data-floating-key]') ?? null
  while (el) {
    if (el.hasAttribute('data-floating-drag') || win.getComputedStyle(el).position === 'fixed') return el
    el = el.parentElement?.closest<HTMLElement>('[data-floating-key]') ?? null
  }
  return null
}

/** 화면 안으로 — 가장자리 8px 안이면 가장자리에 붙인다 */
export function snapBox(box: DragBox, viewport: { width: number; height: number }): DragBox {
  const axis = (start: number, size: number, total: number) => {
    const max = Math.max(0, total - size)
    const v = Math.min(Math.max(start, 0), max)
    if (v <= DRAG_SNAP) return 0
    if (max - v <= DRAG_SNAP) return max
    return Math.round(v)
  }
  return {
    ...box,
    left: axis(box.left, box.width, viewport.width),
    top: axis(box.top, box.height, viewport.height),
  }
}

export const boxesOverlap = (a: DragBox, b: DragBox): boolean =>
  a.left < b.left + b.width && b.left < a.left + a.width && a.top < b.top + b.height && b.top < a.top + a.height

/** 다른 떠 있는 요소와 겹치는지 — 놓으면 홈페이지가 가까운 빈자리로 비켜 준다 */
export function overlapsOther(box: DragBox, others: DragBox[]): boolean {
  return others.some((other) => other.width > 0 && other.height > 0 && boxesOverlap(box, other))
}
