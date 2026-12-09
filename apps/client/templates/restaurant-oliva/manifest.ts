import type { TemplateManifest } from '@cms/types'

/**
 * restaurant-oliva — 디자인 목업(docs/mockups/design-templates/restaurant-oliva) 이식 템플릿 (Phase 26, T-303)
 * 음식점 업종(RESTAURANT, T-301). 서브 페이지 · 게시판 연결은 T-304.
 *
 * css_variables 는 CMS 공통 토큰(theme.ts 짧은 키) — styles/_tokens.scss 가 목업 변수로 이어 준다.
 */
export const restaurantOlivaManifest: TemplateManifest = {
  key: 'restaurant-oliva',
  id: 'TPL_RESTAURANT_OLIVA',
  name: '레스토랑 올리바',
  renderer: 'code',
  styling: 'scss',
  version: '1.0.0',
  pages: [
    {
      key: 'home',
      title: '홈',
      menu: 'none',
      default_sections: [
        'HERO_SLIDER',
        'CONTENT_BLOCK',
        'INTRO',
        'CONTENT_BLOCK',
        'CONTENT_BLOCK',
        'CONTENT_BLOCK',
        'CONTENT_BLOCK',
        'CONTENT_BLOCK',
        'CONTENT_BLOCK',
        'RESERVATION',
        'MAP',
      ],
    },
  ],
  sections: [
    'HERO_SLIDER',
    'INTRO',
    'CONTENT_BLOCK',
    'RESERVATION',
    'MAP',
    // 연결 섹션 — 어느 페이지에나 (T-262 ~). 화면은 T-304 에서 공용 화면으로
    'CONTENT_LIST',
    'BOARD_LATEST',
  ],
  css_variables: {
    primary: '#303c2b',
    primary_hover: '#242d20',
    on_primary: '#fffcf3',
    secondary: '#ebe5d7',
    accent: '#747767',
    background: '#f5f1e7',
    surface: '#ebe5d7',
    text_primary: '#303c2b',
    text_secondary: '#747767',
    border: '#cdcdbd',
    font_heading: "'Cormorant Garamond', 'Noto Serif KR', Georgia, serif",
    font_body: "'Noto Sans KR', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    border_radius_base: '0px',
    border_radius_card: '0px',
  },
}
