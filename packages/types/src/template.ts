import type { SectionType } from './section'

export type TemplateIndustry =
  | 'HOSPITAL'
  | 'PENSION'
  | 'STARTUP'
  | 'RESTAURANT'
  | 'SHOP'
  | 'EDUCATION'
  | 'GENERAL'

export interface CSSVariableSet {
  color_primary: string
  color_secondary: string
  color_accent: string
  color_background: string
  color_surface: string
  color_text_primary: string
  color_text_secondary: string

  font_heading: string
  font_body: string
  font_size_base: string
  font_weight_heading: string

  border_radius_base: string
  border_radius_card: string
  shadow_card: string

  spacing_section: string
  spacing_container: string
}

export interface SectionLayoutConfig {
  hero_style: 'fullscreen' | 'split' | 'centered' | 'magazine'
  card_style: 'grid' | 'list' | 'masonry' | 'carousel'
  nav_style: 'sticky' | 'transparent' | 'sidebar'
  footer_style: 'minimal' | 'full' | 'centered'
}

export interface Template {
  id: string
  name: string
  description: string
  thumbnail_url: string
  preview_url: string
  industry_tags: TemplateIndustry[]
  css_variables: CSSVariableSet
  section_layout: SectionLayoutConfig
  is_premium: boolean
  is_active: boolean
  sort_order: number
  created_at: string
}

export interface TemplateListItem {
  id: string
  name: string
  thumbnail_url: string
  preview_url: string
  industry_tags: TemplateIndustry[]
  is_premium: boolean
  is_current: boolean
}

export interface TenantTemplateOverride {
  id: string
  tenant_id: string
  template_id: string
  css_overrides: Partial<CSSVariableSet>
  applied_at: string
  updated_at: string
}

// ── 코드형 템플릿 (기획서 11.7 ~ 11.9) ─────────────────────────────

/** theme: 공용 섹션 컴포넌트 + CSS 변수 / code: 템플릿 전용 마크업·스타일 */
export type TemplateRenderer = 'theme' | 'code'

/** 코드형 템플릿의 스타일 작성 방식 */
export type TemplateStyling = 'tailwind' | 'scss'

/** 템플릿이 제공하는 페이지 (메인 + 서브) */
export interface TemplatePage {
  /** 'home' | 'about' | 'notice' … — 주소 /{slug}/{key} (home 은 /{slug}) */
  key: string
  /** 메뉴·브레드크럼 이름 */
  title: string
  /** 하위 탭에 보일 이름 (없으면 title) — 예: 메뉴 '회사소개' / 탭 '브랜드 소개' */
  tab_title?: string
  menu: 'gnb' | 'sub' | 'account' | 'none'
  /** 하위 탭 묶음 (예: about-history → about) */
  parent?: string
  /**
   * 상세 주소 /{key}/{id} 를 받는 페이지 (T-318d) — 게시판(BOARD)이 아닌데 목록 블록이
   * 항목 하나를 따로 보여 줄 때 (예: 치료사례 카드 → 사례 글). 없으면 BOARD 페이지만 상세 주소
   */
  detail?: boolean
  default_sections: SectionType[]
}

export interface TemplateManifest {
  /** 코드 폴더 이름 (apps/client/templates/{key}) */
  key: string
  /** templates.id — 'TPL_DYNA' */
  id: string
  name: string
  renderer: TemplateRenderer
  styling: TemplateStyling
  /** 샘플 콘텐츠·마크업 변경 추적 (샘플 이미지 경로에도 사용) */
  version: string
  pages: TemplatePage[]
  /** 코드형 템플릿 공용 헤더 ID. 생략하면 전용 헤더 유지 */
  gnb_variant?: string
  /** 방문자 로그인 화면 ID. 생략하면 기존 회원 화면 유지 */
  login_variant?: string
  /** 지원 섹션 타입 — 없는 타입은 렌더링 생략 */
  sections: SectionType[]
  /** theme.ts KEY_MAP 짧은 키 기준 기본 토큰 */
  css_variables: Record<string, string>
  /** 공통 블록 스타일 (T-356) — 빠진 값은 CMS 기본 (templates/shared/common/commonStyle.ts) */
  common_style?: Partial<CommonStyle>
}

/**
 * 공통 블록 스타일 선언 (T-356, 전환 기획서 4.3) — 템플릿 전용 블록이 없는 콘텐츠를
 * 그 템플릿 느낌으로 그리는 공통 블록이 쓰는 값. 색은 템플릿 토큰(--color-*)을 먼저 따르고
 * 여기 값은 대비 검사 · 대체 값이다.
 */
export interface CommonStyle {
  /** 본문 최대 폭 (예: '1200px') */
  content_width: string
  font_heading: string
  font_body: string
  heading_align: 'left' | 'center'
  background: string
  surface: string
  text: string
  text_muted: string
  primary: string
  on_primary: string
  border: string
  /** 섹션 위아래 여백 — PC · 휴대폰 */
  section_space: string
  section_space_mobile: string
  /** 사진 · 카드 모서리 */
  radius: string
  /** 버튼 모서리 · 글자 굵기 */
  button_radius: string
  button_weight: string
  /** 화면 폭별 열 수 — PC · 태블릿 · 휴대폰 */
  columns: [number, number, number]
}

export interface TemplateApplyRequest {
  template_id: string
  /** keep(기본): 콘텐츠 유지 / replace_with_sample: 템플릿 샘플로 교체 (기획서 11.8) */
  content_mode?: 'keep' | 'replace_with_sample'
  /** 내가 정한 블록 디자인(글자 크기 · 색 · 여백)도 옮기기 — 기본은 새 템플릿 디자인 (T-373) */
  keep_style?: boolean
}

export interface CSSOverrideUpdate {
  css_overrides: Partial<CSSVariableSet>
}
