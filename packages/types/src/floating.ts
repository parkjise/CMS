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

/** 퀵메뉴 버튼 (T-380b) — 상담(간편상담 창) · 예약 · 전화 · 카카오 · 맨 위로 · 오시는 길 · 직접 링크 */
export type QuickButtonKey = 'consult' | 'reserve' | 'call' | 'kakao' | 'top' | 'location' | 'link'

export interface QuickButton {
  key: QuickButtonKey
  /** 비면 템플릿 기본 이름 (10자까지) */
  label?: string | null
  /** 예약 · 직접 링크가 여는 곳 — page:{주소} · 외부 주소 */
  href?: string | null
}

export interface QuickMenuConfig {
  direction: 'vertical' | 'horizontal'
  /** 1 ~ 8개, 직접 링크 말고는 한 번씩 */
  buttons: QuickButton[]
}

export const MAX_QUICK_BUTTONS = 8
export const MAX_QUICK_LABEL = 10

export interface FloatingLayout {
  /** 떠 있는 버튼을 묶음으로 함께 옮긴다 (기본) */
  grouped: boolean
  items: Partial<Record<FloatingKey, FloatingItem>>
  /** 상담 · 예약 버튼이 여는 곳 (T-380a) — page:{주소} · 외부 주소, 없으면 버튼을 그리지 않는다 */
  consult_link?: string | null
  /** 퀵메뉴 버튼 고르기 (T-380b) — 없으면 템플릿 기본 구성 */
  quick_menu?: QuickMenuConfig | null
  /** 헤더 · 푸터 모양 (T-387) — 없으면 템플릿 기본 모양, 템플릿을 바꾸면 지워진다 */
  chrome?: ChromeLooks | null
  /** 헤더 디자인 (T-413a) — 비운 칸은 템플릿 처음 값, 템플릿을 바꿔도 남는다 */
  header?: HeaderStyle | null
  /** 푸터 디자인 (T-413b) — 모양(여러 칸 · 한 줄)은 chrome.footer */
  footer?: FooterStyle | null
  /** 떠 있는 버튼 묶음 (T-413b) — 쪽은 items 자리로 */
  dock?: DockStyle | null
}

export type FooterPart = 'terms' | 'company' | 'contact' | 'sns' | 'copyright'

/** 푸터 디자인 (T-413b) — 비운 칸은 템플릿 처음 값, show 는 비우면 보인다 */
export interface FooterStyle {
  bg?: string | null
  color?: string | null
  show?: Partial<Record<FooterPart, boolean | null>> | null
}

/** 떠 있는 버튼 묶음 (T-413b) */
export interface DockStyle {
  /** 버튼 사이 간격 0 ~ 40 */
  gap?: number | null
  /** 휴대폰에서 아래 막대로 — 비우면 템플릿 처음 값 */
  mobileBar?: boolean | null
}

/** 헤더 위 안내 띠 — 글이 비면 띠 없음 */
export interface HeaderNotice {
  text: string
  bg?: string | null
  color?: string | null
  /** page:{주소} · https:// · 사이트 안 주소 */
  href?: string | null
}

/** 헤더 디자인 (T-413a, 스튜디오 기획 16.6) — 사이트 공통 */
export interface HeaderStyle {
  /** 메인 비주얼과 겹치기 · 위로 넣기 */
  place?: 'overlap' | 'above' | null
  /** 스크롤해도 따라오기 */
  sticky?: boolean | null
  scrolledBg?: string | null
  scrolledShadow?: boolean | null
  /** 둥근 띠 · 가장자리까지 · 안쪽 폭 */
  shape?: 'pill' | 'full' | 'inner' | null
  height?: number | null
  mobileHeight?: number | null
  /** 바깥 여백 (위 · 양옆) */
  margin?: number | null
  bg?: string | null
  color?: string | null
  menuColor?: string | null
  /** 아래 선 */
  line?: boolean | null
  shadow?: 'none' | 'sm' | 'md' | null
  logoHeight?: number | null
  menuAlign?: 'left' | 'center' | 'right' | null
  notice?: HeaderNotice | null
  /** 휴대폰 메뉴 — 옆에서 · 위에서 · 전체 화면 */
  mobileMenu?: 'side' | 'top' | 'full' | null
  anim?: 'none' | 'fade' | 'down' | null
  /** 헤더를 숨길 페이지 주소 */
  hiddenPages?: string[]
}

export interface ChromeLooks {
  header?: string | null
  footer?: string | null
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

export const EMPTY_FLOATING_LAYOUT: FloatingLayout = {
  grouped: true,
  items: {},
  consult_link: null,
  quick_menu: null,
}
export const DEFAULT_POPUP_LAYOUT: PopupLayout = { pc: null, size: 'medium', mobile: 'center' }
