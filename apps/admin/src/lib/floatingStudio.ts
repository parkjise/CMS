import type {
  FloatingItem,
  FloatingKey,
  FloatingLayout,
  FloatingPlacement,
  FloatingXEdge,
  FloatingYEdge,
  QuickButton,
  QuickButtonKey,
  QuickMenuConfig,
} from '@cms/types'
import { EMPTY_FLOATING_LAYOUT, MAX_QUICK_BUTTONS } from '@cms/types'

/**
 * 스튜디오 떠 있는 요소 (T-380c, 스튜디오 기획 5.1 · 5.2 · 5.4) — 저장할 배치(FloatingLayout)를
 * 바꾸는 순수 함수. 화면은 바꾼 배치를 초안으로 저장하고 캔버스를 다시 그린다.
 */

export type FloatingDevice = 'pc' | 'mobile'

export const FLOATING_LABELS: Record<FloatingKey, string> = {
  quick_menu: '퀵메뉴',
  buttons: '떠 있는 버튼',
  kakao: '카카오톡',
  top: '맨 위로',
  call: '전화 걸기',
  consult: '상담 · 예약',
}

/** 묶음을 풀었을 때 따로 옮기는 버튼 */
export const BUTTON_KEYS = ['kakao', 'top', 'call', 'consult'] as const
export type ButtonKey = (typeof BUTTON_KEYS)[number]

/** 지금 템플릿 — 버튼 기본값 · 쓸 수 있는 버튼이 달라진다 */
export interface FloatingTemplate {
  /** 코드형 — 맨 위로 버튼이 기본으로 꺼져 있다 (템플릿 퀵메뉴 · 자체 버튼) */
  isCode: boolean
  /** 다이나 · 루마 — 카카오 · 맨 위로 · 상담은 퀵메뉴 안에 있다 */
  quickMenu: boolean
}

/** 켜기 기본값 — 저장한 값이 없을 때 홈페이지가 그리는 것과 같게 (client FloatingButtons) */
export const buttonDefaultOn = (key: ButtonKey, tpl: FloatingTemplate): boolean => {
  if (key === 'top') return !tpl.isCode
  // 카카오는 SNS 설정의 "떠 있는 버튼"과 카카오 주소가 있을 때 보인다
  return key === 'kakao'
}

export const availableButtons = (_tpl: FloatingTemplate): ButtonKey[] => [...BUTTON_KEYS]

/** 퀵메뉴가 있는 템플릿 — 없으면 "이 디자인에는 없어요" (기획 5.2, 만들어 넣지 않는다) */
const QUICK_MENU_TEMPLATES = new Set(['TPL_DYNA', 'TPL_LUMA'])
export const hasQuickMenu = (templateCode: string | null | undefined): boolean =>
  Boolean(templateCode && QUICK_MENU_TEMPLATES.has(templateCode))

export const QUICK_BUTTON_LABELS: Record<QuickButtonKey, string> = {
  consult: '간편상담',
  reserve: '예약',
  call: '전화',
  kakao: '카카오톡',
  top: '맨 위로',
  location: '오시는 길',
  link: '직접 링크',
}
export const QUICK_BUTTON_KEYS: QuickButtonKey[] = ['consult', 'reserve', 'call', 'kakao', 'location', 'top', 'link']

const EMPTY_ITEM: FloatingItem = { pc: null, mobile: null, hidden_pages: [] }

export const itemOf = (layout: FloatingLayout, key: FloatingKey): FloatingItem => ({
  ...EMPTY_ITEM,
  ...layout.items[key],
})

const withItem = (layout: FloatingLayout, key: FloatingKey, item: FloatingItem): FloatingLayout => ({
  ...EMPTY_FLOATING_LAYOUT,
  ...layout,
  items: { ...layout.items, [key]: item },
})

// ── 자리 ─────────────────────────────────────────────────────────────

/** 9칸 위치 고르기 (↖ ↑ ↗ ← · → ↙ ↓ ↘) */
export const GRID: { x: FloatingXEdge; y: FloatingYEdge; label: string; arrow: string }[] = [
  { x: 'left', y: 'top', label: '왼쪽 위', arrow: '↖' },
  { x: 'center', y: 'top', label: '가운데 위', arrow: '↑' },
  { x: 'right', y: 'top', label: '오른쪽 위', arrow: '↗' },
  { x: 'left', y: 'middle', label: '왼쪽 가운데', arrow: '←' },
  { x: 'center', y: 'middle', label: '가운데', arrow: '·' },
  { x: 'right', y: 'middle', label: '오른쪽 가운데', arrow: '→' },
  { x: 'left', y: 'bottom', label: '왼쪽 아래', arrow: '↙' },
  { x: 'center', y: 'bottom', label: '가운데 아래', arrow: '↓' },
  { x: 'right', y: 'bottom', label: '오른쪽 아래', arrow: '↘' },
]

/** 9칸에서 고른 자리 — 가장자리에서 24px (가운데는 0) */
export const DEFAULT_OFFSET = 24
export const placementAt = (x: FloatingXEdge, y: FloatingYEdge, base?: FloatingPlacement | null): FloatingPlacement => ({
  x_edge: x,
  x: x === 'center' ? 0 : base && base.x_edge === x && base.x_unit === 'px' ? base.x : DEFAULT_OFFSET,
  x_unit: 'px',
  y_edge: y,
  y: y === 'middle' ? 0 : base && base.y_edge === y && base.y_unit === 'px' ? base.y : DEFAULT_OFFSET,
  y_unit: 'px',
})

export const placementOf = (item: FloatingItem, device: FloatingDevice): FloatingPlacement | null =>
  device === 'pc' ? item.pc : item.mobile

/** 자리 바꾸기 — null 이면 그 기기는 템플릿 기본 자리로 되돌린다 */
export const setPlacement = (
  layout: FloatingLayout,
  key: FloatingKey,
  device: FloatingDevice,
  placement: FloatingPlacement | null
): FloatingLayout => {
  const item = itemOf(layout, key)
  return withItem(layout, key, device === 'pc' ? { ...item, pc: placement } : { ...item, mobile: placement })
}

/** 가장자리에서 거리 칸 (px) — 0 ~ 2000, 가운데 줄은 0 고정 */
export const setOffset = (placement: FloatingPlacement, axis: 'x' | 'y', value: number): FloatingPlacement => {
  const safe = Math.max(0, Math.min(2000, Math.round(Number.isFinite(value) ? value : 0)))
  return axis === 'x'
    ? { ...placement, x: placement.x_edge === 'center' ? 0 : safe, x_unit: 'px' }
    : { ...placement, y: placement.y_edge === 'middle' ? 0 : safe, y_unit: 'px' }
}

/**
 * 캔버스에서 놓은 자리 → 가장자리 기준 자리 (기획 5.1 1 · 2번).
 * 가까운 가장자리(왼쪽 · 가운데 · 오른쪽, 위 · 가운데 · 아래)에 붙이고, 8px 안이면 가장자리에 착 붙인다.
 */
export const SNAP = 8
export function placementFromBox(
  box: { left: number; top: number; width: number; height: number },
  viewport: { width: number; height: number }
): FloatingPlacement {
  const cx = box.left + box.width / 2
  const cy = box.top + box.height / 2
  const x_edge: FloatingXEdge = cx < viewport.width / 3 ? 'left' : cx > (viewport.width * 2) / 3 ? 'right' : 'center'
  const y_edge: FloatingYEdge = cy < viewport.height / 3 ? 'top' : cy > (viewport.height * 2) / 3 ? 'bottom' : 'middle'
  const snap = (n: number) => {
    const v = Math.max(0, Math.round(n))
    return v <= SNAP ? 0 : v
  }
  const x = x_edge === 'left' ? snap(box.left) : x_edge === 'right' ? snap(viewport.width - box.left - box.width) : 0
  // 세로 가운데는 화면 높이의 % (위에서) — 크기가 달라도 같은 느낌의 자리
  if (y_edge === 'middle') {
    const percent = Math.max(0, Math.min(100, Math.round((box.top / viewport.height) * 100)))
    return { x_edge, x, x_unit: 'px', y_edge: 'top', y: percent, y_unit: '%' }
  }
  const y = y_edge === 'top' ? snap(box.top) : snap(viewport.height - box.top - box.height)
  return { x_edge, x, x_unit: 'px', y_edge, y, y_unit: 'px' }
}

/** 9칸에서 지금 자리 — 칸 테두리 표시 */
export const cellOf = (p: FloatingPlacement | null): { x: FloatingXEdge; y: FloatingYEdge } | null => {
  if (!p) return null
  if (p.y_unit === '%') return { x: p.x_edge, y: p.y < 34 ? 'top' : p.y > 66 ? 'bottom' : 'middle' }
  return { x: p.x_edge, y: p.y_edge }
}

// ── 켜기 · 숨기기 · 묶음 ─────────────────────────────────────────────

export const isOn = (layout: FloatingLayout, key: ButtonKey, tpl: FloatingTemplate): boolean =>
  layout.items[key]?.enabled ?? buttonDefaultOn(key, tpl)

export const setEnabled = (layout: FloatingLayout, key: FloatingKey, enabled: boolean): FloatingLayout =>
  withItem(layout, key, { ...itemOf(layout, key), enabled })

/** 보일 페이지 — 끄면 그 페이지에서만 숨긴다 */
export const setVisibleOn = (layout: FloatingLayout, key: FloatingKey, pageKey: string, visible: boolean): FloatingLayout => {
  const item = itemOf(layout, key)
  const hidden = new Set(item.hidden_pages)
  if (visible) hidden.delete(pageKey)
  else hidden.add(pageKey)
  return withItem(layout, key, { ...item, hidden_pages: [...hidden] })
}

export const setGrouped = (layout: FloatingLayout, grouped: boolean): FloatingLayout => ({
  ...EMPTY_FLOATING_LAYOUT,
  ...layout,
  grouped,
})

export const setConsultLink = (layout: FloatingLayout, link: string | null): FloatingLayout => ({
  ...EMPTY_FLOATING_LAYOUT,
  ...layout,
  consult_link: link?.trim() || null,
})

/** 지금 묶음이면 '떠 있는 버튼' 하나, 풀었으면 버튼마다 — 왼쪽 목록 · 끌기 대상 */
export const buttonTargets = (layout: FloatingLayout, tpl: FloatingTemplate): FloatingKey[] =>
  layout.grouped ? ['buttons'] : availableButtons(tpl).filter((key) => isOn(layout, key, tpl))

// ── 퀵메뉴 버튼 고르기 (T-380b 값) ───────────────────────────────────

/** 지금 템플릿 기본 구성을 처음 고를 때 쓰는 시작값 */
export const STARTER_QUICK: QuickMenuConfig = {
  direction: 'vertical',
  buttons: [{ key: 'consult' }, { key: 'location' }, { key: 'top' }],
}

export const setQuickMenu = (layout: FloatingLayout, quick: QuickMenuConfig | null): FloatingLayout => ({
  ...EMPTY_FLOATING_LAYOUT,
  ...layout,
  quick_menu: quick && quick.buttons.length ? quick : null,
})

/** 버튼 켜기 · 끄기 — 켜면 맨 아래(맨 위로 앞)에 넣는다, 직접 링크는 따로 */
export const toggleQuickButton = (quick: QuickMenuConfig, key: QuickButtonKey, on: boolean): QuickMenuConfig => {
  const rest = quick.buttons.filter((b) => b.key !== key)
  if (!on) return { ...quick, buttons: rest }
  if (rest.length >= MAX_QUICK_BUTTONS) return quick
  const button: QuickButton = { key }
  const topAt = rest.findIndex((b) => b.key === 'top')
  const buttons = topAt >= 0 && key !== 'top' ? [...rest.slice(0, topAt), button, ...rest.slice(topAt)] : [...rest, button]
  return { ...quick, buttons }
}

export const moveQuickButton = (quick: QuickMenuConfig, index: number, delta: -1 | 1): QuickMenuConfig => {
  const to = index + delta
  if (to < 0 || to >= quick.buttons.length) return quick
  const buttons = [...quick.buttons]
  ;[buttons[index], buttons[to]] = [buttons[to], buttons[index]]
  return { ...quick, buttons }
}

export const updateQuickButton = (quick: QuickMenuConfig, index: number, patch: Partial<QuickButton>): QuickMenuConfig => ({
  ...quick,
  buttons: quick.buttons.map((b, i) => (i === index ? { ...b, ...patch } : b)),
})

/** 저장할 수 없는 버튼 — 예약 · 직접 링크는 열 곳, 직접 링크는 이름 (서버와 같은 규칙) */
export const quickButtonProblem = (button: QuickButton): string | null => {
  if ((button.key === 'reserve' || button.key === 'link') && !button.href?.trim()) return '열 곳을 골라 주세요.'
  if (button.key === 'link' && !button.label?.trim()) return '이름을 넣어 주세요.'
  return null
}

/** 퀵메뉴와 떠 있는 버튼에 같은 버튼 — "퀵메뉴에 이미 있어요" (기획 5.4, 하나만 켜도록 권한다) */
export function duplicatedInQuickMenu(layout: FloatingLayout, tpl: FloatingTemplate): ButtonKey[] {
  if (!tpl.quickMenu) return []
  // 고른 값이 없으면 템플릿 기본 퀵메뉴 — 다이나 · 루마 모두 상담 · 맨 위로가 있다
  const keys = new Set<string>(layout.quick_menu?.buttons.map((b) => b.key) ?? ['consult', 'top'])
  // 퀵메뉴의 '상담'은 간편상담 창 — 떠 있는 '상담 · 예약' 버튼과 같은 일
  return availableButtons(tpl).filter((key) => keys.has(key) && isOn(layout, key, tpl))
}

/** 서버에 보낼 수 있는 배치 — 열 곳 · 이름을 아직 안 넣은 퀵메뉴 버튼이 있으면 기다린다 */
export const savable = (layout: FloatingLayout): boolean =>
  !layout.quick_menu || layout.quick_menu.buttons.every((b) => quickButtonProblem(b) === null)

export const FLOATING_KEYS: ReadonlySet<string> = new Set<FloatingKey>([
  'quick_menu',
  'buttons',
  'kakao',
  'top',
  'call',
  'consult',
])

/** 캔버스가 보낸 놓은 상자 (left · top · width · height · 화면 vw · vh) — 모양이 틀리면 null */
export function droppedBox(
  value: string | null | undefined
): { left: number; top: number; width: number; height: number; vw: number; vh: number } | null {
  if (!value) return null
  try {
    const box = JSON.parse(value) as Record<string, unknown>
    const keys = ['left', 'top', 'width', 'height', 'vw', 'vh'] as const
    if (!keys.every((k) => typeof box[k] === 'number' && Number.isFinite(box[k]))) return null
    if ((box.vw as number) <= 0 || (box.vh as number) <= 0) return null
    return box as { left: number; top: number; width: number; height: number; vw: number; vh: number }
  } catch {
    return null
  }
}

// ── 팝업 (T-381, 기획 5.3) ───────────────────────────────────────────

export const POPUP_PREFIX = 'popup:'
export const popupTarget = (id: string) => `${POPUP_PREFIX}${id}` as const
/** `popup:{id}` 면 id, 아니면 null */
export const popupIdOf = (target: string | null | undefined): string | null =>
  target?.startsWith(POPUP_PREFIX) ? target.slice(POPUP_PREFIX.length) || null : null

export const POPUP_SIZE_LABELS = { small: '작게', medium: '보통', large: '크게' } as const
export const POPUP_MOBILE_LABELS = { center: '가운데', sheet: '아래 시트' } as const

/** 지금 홈페이지에 보일 기간인지 — 꺼져 있거나 기간 밖이면 안내 */
export function popupLiveNow(
  popup: { is_active: boolean; starts_at: string | null; ends_at: string | null },
  now: number = Date.now()
): boolean {
  if (!popup.is_active) return false
  if (popup.starts_at && Date.parse(popup.starts_at) > now) return false
  if (popup.ends_at && Date.parse(popup.ends_at) < now) return false
  return true
}
