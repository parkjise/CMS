import type { SectionStyle } from '@/lib/widgetStyle'
import type {
  FloatingLayout,
  SavedStyles,
  PopupLayout,
  PublicBoard,
  PublicFieldGroup,
  PublicGeo,
  PublicMenuNode,
  SiteInfoFields,
} from '@cms/types'
import type { MenuOverride } from './menuSettings'

export interface PublicTenant {
  id: string
  slug: string
  name: string
  template_type: string
  plan_type: string
  custom_domain: string | null
}

export interface PublicSettingItem {
  field_key: string
  field_value: string | null
  value_type: string
  /** 템플릿 샘플 값 그대로인지 (기획서 11.8) */
  is_sample?: boolean
}

export interface PublicSection {
  id: string
  section_type: string
  label: string
  display_order: number
  is_active: boolean
  /** 섹션이 속한 페이지 ('home' | 'about' …, 기본 home) — T-117 */
  page_key?: string
  settings: PublicSettingItem[]
  /** 디자인 — PC 기본 + 태블릿 · 휴대폰 덮어쓰기 (T-266 칸, T-272 적용) */
  style?: SectionStyle
  /** 데이터 연결 (T-282) — mode 'content' 면 칸 값은 서버가 연결 결과로 바꿔 보낸다 */
  /** display — 출력 방식 CARD · LIST · GALLERY (T-296, 카드 그리드만) */
  data_source?: { mode?: string; empty_text?: string; display?: string } | null
  /** 데이터 연결 결과로 채운 칸 (T-310) — 편집 모드에서 잠근다 */
  bound_keys?: string[]
  /** 상위 섹션 (V3-06 위젯 계층) — style.place 가 있으면 그 섹션 위에 얹는다 (T-384b) */
  parent_section_id?: string | null
}

export interface PublicSnsSettings {
  kakao_url: string | null
  instagram_url: string | null
  facebook_url: string | null
  youtube_url: string | null
  blog_url: string | null
  naver_url: string | null
  /** 노출 위치 (T-038-A, 기획서 AD-03) — 예전 응답에는 없을 수 있어 선택 */
  show_in_footer?: boolean
  show_floating?: boolean
  floating_position?: FloatingPosition
}

/** 카카오톡 플로팅 버튼 위치 */
export type FloatingPosition = 'BOTTOM_RIGHT' | 'BOTTOM_LEFT'

export interface PublicSeoSettings {
  meta_title: string | null
  meta_description: string | null
  og_image_url: string | null
  google_analytics_id: string | null
  naver_site_verification: string | null
  google_site_verification: string | null
  /** 소셜 공유 제목 · 설명, 대표 주소, 검색 노출 (T-129) — 이전 백엔드 응답에는 없을 수 있다 */
  og_title?: string | null
  og_description?: string | null
  canonical_url?: string | null
  robots_txt?: string | null
  robots?: string
  /** 대표 키워드 (T-040-A) — 이전 백엔드 응답에는 없을 수 있다 */
  keywords?: string[]
  /** 기업 소개 · 주제 · 공식 프로필 · AI 크롤러 정책 (T-221) — 설정 전이면 null */
  geo?: PublicGeo | null
}

export interface PublicTemplate {
  template_type: string
  /** 템플릿 코드 ('TPL_DYNA') — 코드형 템플릿 레지스트리 키 (T-117) */
  code?: string | null
  renderer?: 'theme' | 'code'
  styling?: 'tailwind' | 'scss'
  version?: string
  name: string
  css_variables: Record<string, string>
  section_layouts: unknown[]
}

/** 방문자 회원 기능 (T-115) — 기능 플래그 SITE_MEMBER · MEMBER_RESERVATION · MEMBER_SOCIAL_LOGIN */
export interface PublicMemberFlags {
  enabled: boolean
  reservations: boolean
  social_login: boolean
}

/** 사업체 공통 정보 (T-036-A · T-222) — 관리자 사이트 관리 → 기본정보. 숨긴 항목은 null.
 * 이전 백엔드 응답 · 캐시에는 T-222 칸이 없을 수 있다 */
type LegacySiteField =
  | 'phone'
  | 'email'
  | 'address'
  | 'address_detail'
  | 'hours_weekday'
  | 'hours_saturday'
  | 'hours_note'
  | 'parking'
  | 'ceo'
  | 'business_number'
  | 'logo_url'
  | 'favicon_url'

export type PublicSiteSettings = Pick<SiteInfoFields, LegacySiteField> &
  Partial<Omit<SiteInfoFields, LegacySiteField>> & {
    /** 상단 메뉴 (T-036-B) — 없으면 템플릿 기본 메뉴 */
    menu_items?: MenuOverride[] | null
    /** 메뉴 트리 (T-223) — 지금 템플릿용 트리를 저장했으면 menu_items 대신 이것만 그린다 */
    menu_tree?: PublicMenuNode[] | null
    /** 트리에서 숨긴 연결 대상 (페이지 key · board:id) — 사이트맵에서 뺀다 */
    menu_hidden?: string[]
    /** 관리자가 숨긴 공개 항목 (T-222) — 값은 이미 null */
    hidden_fields?: PublicFieldGroup[]
    /** 떠 있는 요소 위치 (T-379) — 없으면 템플릿 기본 자리, 미리보기는 초안 */
    floating_layout?: FloatingLayout | null
    /** 저장한 스타일 (T-414) — 비면 아직 안 만듦, 미리보기는 초안 */
    saved_styles?: SavedStyles | null
  }

/**
 * 페이지 (T-239, 페이지 관리) — 템플릿 기본 페이지는 숨김 · SEO 만(행이 없으면 공개),
 * 직접 만든 페이지는 공개된 것만 온다
 */
export interface PublicPage {
  page_key: string
  title: string
  /** COMMON: 템플릿을 바꿀 때 이전 템플릿에만 있던 페이지를 같은 주소로 남긴 공통 페이지 (T-359) */
  origin: 'TEMPLATE' | 'CUSTOM' | 'COMMON'
  parent_key: string | null
  show_in_menu: boolean
  is_public: boolean
  seo_title: string | null
  seo_description: string | null
  og_image_url: string | null
  noindex: boolean
  /** 페이지 대표 주소 (T-268) — 비면 사이트 대표 주소 + 경로 */
  canonical_url?: string | null
  /** 언어 (T-284) — 같은 원문(원문은 자기 id)끼리 언어 버전 */
  id?: string | null
  locale?: string
  source_page_id?: string | null
  /** 접근 권한 (T-305) — 잠긴 페이지 섹션은 sections 에 없고 lib/pageAccess 로 받는다 */
  access_level?: 'PUBLIC' | 'MEMBERS' | 'PASSWORD'
  /** 페이지 전체 움직임 (T-415) — 미리보기는 초안, 없으면 {} (lib/scrollScene readMotion) */
  motion?: Record<string, unknown>
}

/** 홈페이지 언어 바꾸기 (T-284) — 언어 홈이 공개된 언어만, 기본 언어 먼저 */
export interface PublicLocale {
  code: string
  label: string
  /** 그 언어 홈 — 기본 언어는 home */
  home_key: string
}

export interface PublicSite {
  tenant: PublicTenant
  sections: PublicSection[]
  seo_settings: PublicSeoSettings | null
  sns_settings: PublicSnsSettings | null
  /** 이전 백엔드 응답 · 캐시에는 없을 수 있다 */
  site_settings?: PublicSiteSettings | null
  template: PublicTemplate | null
  member?: PublicMemberFlags
  /** 사용 중인 새 게시판 (T-140-B) */
  boards?: PublicBoard[]
  /** 코드형 공지 페이지가 따를 공지 게시판 (T-220) — 테마형은 boards 안에 */
  notice_board?: PublicBoard | null
  /** 페이지 (T-239) — 이전 백엔드 응답 · 캐시에는 없다 */
  pages?: PublicPage[]
  /** 사이트 언어 (T-284) — 하나뿐이면 빈 목록 */
  locales?: PublicLocale[]
  /** 홈페이지 팝업 (T-299) — 켜져 있고 끝나지 않은 것. 시작 전 팝업도 와서 홈페이지가 시각으로 거른다 */
  popups?: PublicPopup[]
}

/** 홈페이지 팝업 (T-299, 관리자 사이트 관리 › 팝업 관리) */
export interface PublicPopup {
  id: string
  title: string
  image_url: string
  link_url: string | null
  new_window: boolean
  starts_at: string | null
  ends_at: string | null
  /** 위치 · 크기 · 휴대폰 모양 (T-379) — 없으면 가운데 · 보통 */
  layout?: PopupLayout | null
}

/** 지금 보일 팝업 — 노출 기간 안 (시작 · 끝 시각은 비우면 제한 없음) */
export const livePopups = (popups: PublicPopup[], now: number): PublicPopup[] =>
  popups.filter(
    (p) =>
      (!p.starts_at || Date.parse(p.starts_at) <= now) && (!p.ends_at || now < Date.parse(p.ends_at)),
  )

/** 페이지 설정 — 없으면 null (템플릿 기본 페이지는 공개로 본다) */
export const pageOf = (site: PublicSite, key: string): PublicPage | null =>
  site.pages?.find((p) => p.page_key === key) ?? null

/** 숨긴 템플릿 기본 페이지 — 주소로 들어와도 404 (홈은 숨길 수 없다) */
export const pageHidden = (site: PublicSite, key: string): boolean =>
  key !== 'home' && pageOf(site, key)?.is_public === false

/**
 * 관리자 미리보기 (T-244) — 미리보는 페이지는 숨김이어도 공개처럼 그린다.
 * 서버는 미리보기 주소에서만 그 숨김 페이지를 함께 보낸다.
 */
export const withPreviewPage = (site: PublicSite, key: string): PublicSite => ({
  ...site,
  pages: site.pages?.map((p) => (p.page_key === key ? { ...p, is_public: true } : p)),
})

/**
 * 템플릿 매니페스트에 없는 페이지 — 직접 만든 페이지 (T-239), 코드형이면 공통 페이지(T-359)도.
 * 공통 페이지는 공통 블록으로 그려 코드형 템플릿에서만 보인다
 */
const ownPage = (site: PublicSite, p: PublicPage): boolean =>
  p.origin === 'CUSTOM' || (p.origin === 'COMMON' && site.template?.renderer === 'code')

/** 직접 만든 · 공통 공개 페이지 — 기본 언어만 (메뉴 · 템플릿 목록). 언어 버전은 routePages (T-284) */
export const customPages = (site: PublicSite): PublicPage[] =>
  (site.pages ?? []).filter(
    (p) => ownPage(site, p) && p.is_public && (p.locale ?? 'ko') === 'ko'
  )

/** 주소로 찾는 공개 페이지 — 언어 버전(/{lang}/…)까지 (T-284) */
export const routePages = (site: PublicSite): PublicPage[] =>
  (site.pages ?? []).filter((p) => ownPage(site, p) && p.is_public)

/** 회원 메뉴 · 화면을 보여줄지 — 응답에 없으면(이전 버전 캐시 등) 숨긴다 */
export const memberEnabled = (site: PublicSite | null | undefined): boolean =>
  Boolean(site?.member?.enabled)
