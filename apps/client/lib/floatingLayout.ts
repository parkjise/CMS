import type { CSSProperties } from 'react'
import type {
  FloatingItem,
  FloatingLayout,
  FloatingPlacement,
  QuickButtonKey,
  QuickMenuConfig,
} from '@cms/types'

/**
 * 떠 있는 요소 자리 (T-380a, 스튜디오 기획 5.1) — 관리자가 저장한 자리(T-379)대로 그린다.
 *
 * - 자리는 CSS 변수로 넘기고 globals.css 의 `[data-fe-pc]` · `[data-fe-m]` 가 그린다 — 화면 폭
 *   (768px)으로 PC · 휴대폰을 고르므로 처음 그릴 때부터 제자리다 (깜빡임 없음).
 * - 비운 자리는 템플릿 기본 자리 그대로 (속성을 붙이지 않는다).
 * - 화면 밖으로 넘치거나 서로 겹치면 arrangeFloating 이 안쪽 · 빈자리로 비켜 놓는다 (5.1 4 · 5번).
 */

type Side = 'pc' | 'm'

const len = (value: number, unit: string) => `${value}${unit}`

/** 가장자리 기준 자리 → CSS 변수 (left · right · top · bottom · 가운데 맞춤 이동) */
export function placementVars(p: FloatingPlacement, side: Side): Record<string, string> {
  const vars: Record<string, string> = {}
  const key = (name: string) => `--fe-${side}-${name}`
  vars[key('l')] = p.x_edge === 'left' ? len(p.x, p.x_unit) : p.x_edge === 'center' ? '50%' : 'auto'
  vars[key('r')] = p.x_edge === 'right' ? len(p.x, p.x_unit) : 'auto'
  vars[key('tx')] = p.x_edge === 'center' ? '-50%' : '0px'
  vars[key('t')] = p.y_edge === 'top' ? len(p.y, p.y_unit) : p.y_edge === 'middle' ? '50%' : 'auto'
  vars[key('b')] = p.y_edge === 'bottom' ? len(p.y, p.y_unit) : 'auto'
  vars[key('ty')] = p.y_edge === 'middle' ? '-50%' : '0px'
  return vars
}

export interface FloatingAttrs {
  style?: CSSProperties
  'data-fe-pc'?: ''
  'data-fe-m'?: ''
}

/** 요소에 붙일 속성 — 저장한 자리가 없으면 빈 객체 (템플릿 기본 자리) */
export function floatingAttrs(item: FloatingItem | null | undefined): FloatingAttrs {
  if (!item || (!item.pc && !item.mobile)) return {}
  const vars = {
    ...(item.pc ? placementVars(item.pc, 'pc') : {}),
    ...(item.mobile ? placementVars(item.mobile, 'm') : {}),
  }
  return {
    style: vars as CSSProperties,
    ...(item.pc ? { 'data-fe-pc': '' as const } : {}),
    ...(item.mobile ? { 'data-fe-m': '' as const } : {}),
  }
}

/** 이 페이지에서 숨겼는지 (5.1 6번 — 위치는 사이트 공통, 숨기기만 페이지마다) */
export const hiddenOn = (
  item: FloatingItem | null | undefined,
  pageKey: string | undefined
): boolean => Boolean(item && pageKey && item.hidden_pages?.includes(pageKey))

/** 켜기 · 끄기 — 저장한 값이 없으면 템플릿 기본(fallback) */
export const enabledOr = (item: FloatingItem | null | undefined, fallback: boolean): boolean =>
  item?.enabled ?? fallback

/** 상담 버튼 링크 — page:{주소} 는 사이트 페이지 주소로, 그 밖에는 그대로 */
/** 사이트 링크 — page:{주소} 는 사이트 페이지 주소로, 그 밖에는 그대로 */
export function siteLink(link: string | null | undefined, toPage: (key: string) => string): string | null {
  const value = link?.trim()
  if (!value) return null
  if (value.startsWith('page:')) return toPage(value.slice('page:'.length))
  return value
}

/** 상담 버튼 링크 */
export const consultHref = (
  layout: FloatingLayout | null | undefined,
  toPage: (key: string) => string
): string | null => siteLink(layout?.consult_link, toPage)

export const isExternal = (href: string): boolean => /^https?:\/\//i.test(href)

// ── 화면 밖 · 겹침 비키기 ─────────────────────────────────────────────

export interface FloatingBox {
  x: number
  y: number
  w: number
  h: number
  /** 옮기지 않는 요소 (편집 모드 버튼 등) — 다른 요소가 비켜 간다 */
  fixed?: boolean
}

export interface Nudge {
  dx: number
  dy: number
}

/** 요소 사이 · 화면 가장자리와 띄울 거리 */
export const FLOATING_GAP = 8

const overlaps = (a: FloatingBox, b: FloatingBox, gap: number) =>
  a.x < b.x + b.w + gap && b.x < a.x + a.w + gap && a.y < b.y + b.h + gap && b.y < a.y + a.h + gap

const clampAxis = (pos: number, size: number, max: number, gap: number) => {
  if (size + gap * 2 >= max) return gap // 화면보다 크면 앞쪽 가장자리에 맞춘다
  return Math.min(Math.max(pos, gap), max - size - gap)
}

/**
 * 비킬 거리 — 화면 안으로 당긴 뒤, 앞 요소(문서 순서 · 옮기지 않는 요소 먼저)와 겹치면
 * 위 · 아래 · 옆 중 가장 덜 움직이는 빈자리로 옮긴다 (5.1 5번). 입력 순서대로 결과를 돌려준다.
 */
export function arrangeFloating(
  boxes: FloatingBox[],
  viewport: { w: number; h: number },
  gap = FLOATING_GAP
): Nudge[] {
  const order = boxes
    .map((_, i) => i)
    .sort((a, b) => Number(Boolean(boxes[b].fixed)) - Number(Boolean(boxes[a].fixed)))
  const placed: FloatingBox[] = []
  const result: Nudge[] = boxes.map(() => ({ dx: 0, dy: 0 }))

  for (const i of order) {
    const box = boxes[i]
    if (box.fixed) {
      placed.push(box)
      continue
    }
    const clamp = (b: FloatingBox): FloatingBox => ({
      ...b,
      x: clampAxis(b.x, b.w, viewport.w, gap),
      y: clampAxis(b.y, b.h, viewport.h, gap),
    })
    let next = clamp(box)
    const free = (b: FloatingBox) => placed.every((other) => !overlaps(b, other, gap))
    for (let round = 0; round < placed.length * 2 && !free(next); round += 1) {
      const hit = placed.find((other) => overlaps(next, other, gap))
      if (!hit) break
      const candidates = [
        { ...next, y: hit.y - next.h - gap },
        { ...next, y: hit.y + hit.h + gap },
        { ...next, x: hit.x - next.w - gap },
        { ...next, x: hit.x + hit.w + gap },
      ]
        .filter(
          (c) =>
            c.x >= gap - 0.5 &&
            c.y >= gap - 0.5 &&
            c.x + c.w <= viewport.w - gap + 0.5 &&
            c.y + c.h <= viewport.h - gap + 0.5
        )
        .sort(
          (a, b) =>
            Number(free(b)) - Number(free(a)) ||
            Math.abs(a.x - next.x) +
              Math.abs(a.y - next.y) -
              (Math.abs(b.x - next.x) + Math.abs(b.y - next.y))
        )
      if (!candidates.length) break
      next = candidates[0]
    }
    placed.push(next)
    result[i] = { dx: Math.round(next.x - box.x), dy: Math.round(next.y - box.y) }
  }
  return result
}

/** 문서에서 떠 있는 요소를 찾아 비켜 놓는다 — 이전 비킴을 지우고 잰 뒤 다시 정한다 */
export function arrangeFloatingIn(doc: Document, win: Window): void {
  const elements = Array.from(doc.querySelectorAll<HTMLElement>('[data-floating]'))
  for (const el of elements) {
    el.style.removeProperty('--fe-nx')
    el.style.removeProperty('--fe-ny')
    el.removeAttribute('data-fe-nudged')
  }
  const visible = elements.filter((el) => {
    const rect = el.getBoundingClientRect()
    return rect.width > 0 && rect.height > 0 && win.getComputedStyle(el).position === 'fixed'
  })
  const boxes = visible.map((el) => {
    const rect = el.getBoundingClientRect()
    return {
      x: rect.left,
      y: rect.top,
      w: rect.width,
      h: rect.height,
      fixed: el.dataset.floating === 'fixed',
    }
  })
  const nudges = arrangeFloating(boxes, { w: win.innerWidth, h: win.innerHeight })
  nudges.forEach(({ dx, dy }, i) => {
    if (!dx && !dy) return
    const el = visible[i]
    el.style.setProperty('--fe-nx', `${dx}px`)
    el.style.setProperty('--fe-ny', `${dy}px`)
    el.setAttribute('data-fe-nudged', '')
  })
}

/** 공개 사이트 응답 → 떠 있는 버튼 설정 (서버 화면에서 FloatingButtons 에 넘긴다) */
export const floatingConfig = (
  site: {
    site_settings?: { floating_layout?: FloatingLayout | null; phone?: string | null } | null
  },
  pageKey: string,
  pageBase: string
) => ({
  layout: site.site_settings?.floating_layout ?? null,
  pageKey,
  phone: site.site_settings?.phone ?? null,
  pageBase,
})

/** 퀵메뉴 (T-380a) — PC 자리 · 휴대폰 자리를 따로 붙일 때 (다이나는 휴대폰에서 버튼 줄만 떠 있다) */
export const pcOnly = (item: FloatingItem | null | undefined): FloatingAttrs =>
  item ? floatingAttrs({ ...item, mobile: null }) : {}
export const mobileOnly = (item: FloatingItem | null | undefined): FloatingAttrs =>
  item ? floatingAttrs({ ...item, pc: null }) : {}

/** 위쪽 3분의 1 안 — 펼침 창을 아래로 열어도 화면 안에 들어간다 */
const nearTop = (p: FloatingPlacement) =>
  p.y_edge === 'top' && (p.y_unit === '%' ? p.y < 34 : p.y < 260)

/** 펼침 창이 화면 안쪽으로 열리게 — 왼쪽에 놓으면 오른쪽으로, 맨 위 가까이면 아래로 */
export const openTowards = (item: FloatingItem | null | undefined) => ({
  'data-fe-x': item?.pc?.x_edge === 'left' ? 'left' : undefined,
  'data-fe-y': item?.pc && nearTop(item.pc) ? 'top' : undefined,
})

/** 템플릿이 퀵메뉴에 넘길 값 — 저장한 자리와 지금 페이지 */
export interface QuickMenuPlacement {
  item?: FloatingItem | null
  pageKey?: string
  /** 고른 버튼 (T-380b, quickButtons 결과) — 없으면 템플릿 기본 구성 */
  buttons?: ResolvedQuickButton[] | null
  direction?: 'vertical' | 'horizontal'
}

// ── 퀵메뉴 버튼 고르기 (T-380b, 기획 5.2) ─────────────────────────────

/** 템플릿 기본 이름 — 템플릿이 자기 이름으로 덮어쓸 수 있다 */
export const QUICK_LABELS: Record<QuickButtonKey, string> = {
  consult: '간편상담',
  reserve: '예약',
  call: '전화',
  kakao: '카카오톡',
  top: '맨 위로',
  location: '오시는 길',
  link: '링크',
}

export interface ResolvedQuickButton {
  key: QuickButtonKey
  label: string
  /** 링크 버튼 — 상담(창 열기) · 맨 위로(스크롤)는 없다 */
  href?: string
  external?: boolean
}

export interface QuickButtonContext {
  toPage: (key: string) => string
  phone?: string | null
  kakaoUrl?: string | null
  locationHref?: string | null
  /** 템플릿 기본 이름 */
  labels?: Partial<Record<QuickButtonKey, string>>
}

/**
 * 고른 버튼 → 그릴 버튼 — 순서 그대로, 그릴 수 없는 버튼(전화번호 · 카카오 주소 · 열 곳이 없음)은 뺀다.
 * 고른 값이 없으면 null — 템플릿 기본 구성을 그린다.
 */
export function quickButtons(
  config: QuickMenuConfig | null | undefined,
  ctx: QuickButtonContext,
): ResolvedQuickButton[] | null {
  if (!config?.buttons?.length) return null
  const label = (key: QuickButtonKey, own?: string | null) => own?.trim() || ctx.labels?.[key] || QUICK_LABELS[key]
  const out: ResolvedQuickButton[] = []
  for (const button of config.buttons) {
    const name = label(button.key, button.label)
    const link = (href: string | null | undefined) => {
      const value = siteLink(href, ctx.toPage)
      if (value) out.push({ key: button.key, label: name, href: value, external: isExternal(value) })
    }
    switch (button.key) {
      case 'consult':
      case 'top':
        out.push({ key: button.key, label: name })
        break
      case 'call': {
        const tel = ctx.phone?.replace(/[^0-9+]/g, '')
        if (tel) out.push({ key: 'call', label: name, href: `tel:${tel}` })
        break
      }
      case 'kakao':
        link(ctx.kakaoUrl)
        break
      case 'location':
        link(ctx.locationHref)
        break
      default:
        link(button.href)
    }
  }
  return out
}

/** 템플릿이 퀵메뉴에 넘길 값 — 저장한 자리 · 지금 페이지 · 고른 버튼 */
export const quickMenuPlacement = (
  layout: FloatingLayout | null | undefined,
  pageKey: string,
  ctx: QuickButtonContext,
): QuickMenuPlacement => ({
  item: layout?.items.quick_menu,
  pageKey,
  buttons: quickButtons(layout?.quick_menu, ctx),
  direction: layout?.quick_menu?.direction ?? 'vertical',
})
