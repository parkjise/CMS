/**
 * 떠 있는 요소 위치 (T-379, 스튜디오 기획 5장) — 서버 schemas/floating.py 와 같은 모양.
 * 가장자리 기준 ("오른쪽에서 24px, 위에서 40%"), PC · 휴대폰 따로, 비면 템플릿 기본 자리.
 */

export type FloatingXEdge = 'left' | 'center' | 'right'
export type FloatingYEdge = 'top' | 'middle' | 'bottom'
export type FloatingUnit = 'px' | '%'

export interface FloatingPlacement {
  x_edge: FloatingXEdge
  x: number
  x_unit: FloatingUnit
  y_edge: FloatingYEdge
  y: number
  y_unit: FloatingUnit
}

/** quick_menu: 퀵메뉴 · buttons: 떠 있는 버튼 묶음 · 나머지: 묶음을 풀었을 때 버튼 하나씩 */
export type FloatingKey = 'quick_menu' | 'buttons' | 'kakao' | 'top' | 'call' | 'consult'

export interface FloatingItem {
  /** 켜기 · 끄기 (T-380a) — 없으면 템플릿 기본: 카카오는 SNS 노출 설정, 전화 · 상담은 꺼짐 */
  enabled?: boolean | null
  pc: FloatingPlacement | null
  /** 휴대폰에서 옮기기 전까지 null — 템플릿 기본 자리 */
  mobile: FloatingPlacement | null
  /** 이 페이지들에서만 숨긴다 (페이지 주소) */
  hidden_pages: string[]
}

export interface FloatingLayout {
  /** 떠 있는 버튼을 묶음으로 함께 옮긴다 (기본) */
  grouped: boolean
  items: Partial<Record<FloatingKey, FloatingItem>>
  /** 상담 · 예약 버튼이 여는 곳 (T-380a) — page:{주소} · 외부 주소, 없으면 버튼을 그리지 않는다 */
  consult_link?: string | null
}

export type PopupSize = 'small' | 'medium' | 'large'

export interface PopupLayout {
  /** null 이면 가운데 */
  pc: FloatingPlacement | null
  size: PopupSize
  /** 휴대폰은 자유 배치하지 않는다 — 가운데 또는 아래에서 올라오는 시트 */
  mobile: 'center' | 'sheet'
}

/** 서버 한도 — 가장자리에서 거리 px (schemas/floating.py MAX_OFFSET_PX) */
export const FLOATING_MAX_OFFSET_PX = 2000

export const EMPTY_FLOATING_LAYOUT: FloatingLayout = { grouped: true, items: {}, consult_link: null }
export const DEFAULT_POPUP_LAYOUT: PopupLayout = { pc: null, size: 'medium', mobile: 'center' }
