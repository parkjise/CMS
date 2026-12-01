/**
 * 디자인 편집기 캔버스 연결 (T-269, 페이지 기획서 PM-03) — 관리자 편집기 iframe 안 미리보기와
 * 관리자 화면이 postMessage 로 선택을 맞춘다.
 *
 * 메시지는 `{ source: 'cms-design', type, sectionId, field }` 하나의 모양이다.
 * - 캔버스 → 관리자: ready(그릴 준비 끝) · select(클릭한 섹션 · 위젯) · expired(미리보기 시간 지남)
 * - 관리자 → 캔버스: select(트리에서 고른 섹션 · 위젯 — 테두리 · 스크롤)
 */
export const DESIGN_SOURCE = 'cms-design'

export type DesignMessageType = 'ready' | 'select' | 'expired'

export interface DesignMessage {
  source: typeof DESIGN_SOURCE
  type: DesignMessageType
  sectionId: string | null
  field: string | null
}

const TYPES: ReadonlySet<string> = new Set(['ready', 'select', 'expired'])

export const designMessage = (
  type: DesignMessageType,
  sectionId: string | null = null,
  field: string | null = null,
): DesignMessage => ({ source: DESIGN_SOURCE, type, sectionId, field })

/** 받은 데이터가 편집기 메시지인지 — 다른 스크립트(확장 프로그램 등)의 메시지는 무시한다 */
export function parseDesignMessage(data: unknown): DesignMessage | null {
  if (!data || typeof data !== 'object') return null
  const msg = data as Record<string, unknown>
  if (msg.source !== DESIGN_SOURCE || typeof msg.type !== 'string' || !TYPES.has(msg.type)) {
    return null
  }
  const text = (v: unknown) => (typeof v === 'string' && v.length > 0 && v.length <= 200 ? v : null)
  return designMessage(msg.type as DesignMessageType, text(msg.sectionId), text(msg.field))
}

/** 주소의 origin — 잘못된 주소면 null (메시지를 아무 곳에나 보내지 않는다) */
export function originOf(url: string | undefined): string | null {
  if (!url) return null
  try {
    return new URL(url).origin
  } catch {
    return null
  }
}

export interface DesignTarget {
  sectionId: string
  field: string | null
}

/**
 * 누른 요소가 속한 섹션 · 위젯.
 * 위젯 = 글자 · 사진 칸(`data-field` + `data-section-id`), 섹션 = 테마형 감싸개(`data-section-wrapper`)
 * 또는 코드형 섹션 요소(`data-section-id`). 어느 섹션에도 없으면(머리글 · 바닥글) null.
 */
export function resolveTarget(el: Element | null): DesignTarget | null {
  const widget = el?.closest('[data-field][data-section-id]')
  if (widget) {
    return {
      sectionId: widget.getAttribute('data-section-id') ?? '',
      field: widget.getAttribute('data-field'),
    }
  }
  const wrapper = el?.closest('[data-section-wrapper]')
  if (wrapper) return { sectionId: wrapper.getAttribute('data-section-wrapper') ?? '', field: null }
  const coded = el?.closest('[data-section-id]')
  if (coded) return { sectionId: coded.getAttribute('data-section-id') ?? '', field: null }
  return null
}

const css = (value: string) =>
  typeof CSS !== 'undefined' && CSS.escape ? CSS.escape(value) : value.replace(/["\\]/g, '\\$&')

/** 섹션 · 위젯의 화면 요소들 — 코드형은 한 섹션이 여러 요소로 나뉘어 있을 수 있다 */
export function targetElements(doc: Document, target: DesignTarget): Element[] {
  const id = css(target.sectionId)
  if (target.field) {
    // 목록 위젯(slides)이면 그 안 칸(slides.0.title …)까지
    const field = css(target.field)
    return Array.from(
      doc.querySelectorAll(
        `[data-section-id="${id}"][data-field="${field}"], [data-section-id="${id}"][data-field^="${field}."]`,
      ),
    )
  }
  const wrapper = doc.querySelector(`[data-section-wrapper="${id}"]`)
  if (wrapper) return [wrapper]
  return Array.from(doc.querySelectorAll(`[data-section-id="${id}"]`))
}

export interface Box {
  top: number
  left: number
  width: number
  height: number
}

/** 요소들을 모두 감싸는 상자 (화면 기준) — 크기 없는 요소(숨김)는 빼고, 없으면 null */
export function unionBox(rects: Pick<DOMRect, 'top' | 'left' | 'right' | 'bottom'>[]): Box | null {
  const shown = rects.filter((r) => r.right > r.left || r.bottom > r.top)
  if (shown.length === 0) return null
  const top = Math.min(...shown.map((r) => r.top))
  const left = Math.min(...shown.map((r) => r.left))
  const right = Math.max(...shown.map((r) => r.right))
  const bottom = Math.max(...shown.map((r) => r.bottom))
  return { top, left, width: right - left, height: bottom - top }
}

export const sameTarget = (a: DesignTarget | null, b: DesignTarget | null): boolean =>
  a?.sectionId === b?.sectionId && (a?.field ?? null) === (b?.field ?? null)

/**
 * 캔버스를 품을 수 있는 곳 (CSP frame-ancestors) — 자기 자신과 관리자 주소만.
 * next.config 의 미리보기 `design=1` 응답 헤더에 쓴다.
 */
export function designFrameAncestors(adminUrl = process.env.NEXT_PUBLIC_ADMIN_URL): string {
  const admin = originOf(adminUrl)
  return `frame-ancestors 'self'${admin ? ` ${admin}` : ''}`
}
