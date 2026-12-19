import type { TemplateManifest } from '@cms/types'

/**
 * oliva — 디자인 목업(docs/mockups/design-templates/oliva) 이식 템플릿 (Phase 26, T-303)
 * 음식점 업종(RESTAURANT, T-301). 서브 페이지 · 예약 · 소식 · 회원 · 약관은 T-304.
 *
 * css_variables 는 CMS 공통 토큰(theme.ts 짧은 키) — styles/_tokens.scss 가 목업 변수로 이어 준다.
 */
export const olivaManifest: TemplateManifest = {
  key: 'oliva',
  id: 'TPL_OLIVA',
  name: '올리바',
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
    // 서브 페이지 (T-304) — 상단(SUB_HERO) + 본문 블록(CONTENT_BLOCK 의 layout) + 끝에 예약 안내 · 오시는 길(MAP)
    {
      key: 'story',
      title: '우리의 이야기',
      menu: 'gnb',
      default_sections: ['SUB_HERO', 'CONTENT_BLOCK', 'CONTENT_BLOCK', 'CONTENT_BLOCK', 'CONTENT_BLOCK', 'CONTENT_BLOCK', 'MAP'],
    },
    {
      key: 'menu',
      title: '메뉴',
      menu: 'gnb',
      default_sections: [
        'SUB_HERO',
        'CONTENT_BLOCK',
        'CONTENT_BLOCK',
        'CONTENT_BLOCK',
        'CONTENT_BLOCK',
        'CONTENT_BLOCK',
        'CONTENT_BLOCK',
        'MAP',
      ],
    },
    {
      key: 'space',
      title: '공간',
      menu: 'gnb',
      default_sections: ['SUB_HERO', 'CONTENT_BLOCK', 'CONTENT_BLOCK', 'CONTENT_BLOCK', 'CONTENT_BLOCK', 'CONTENT_BLOCK', 'MAP'],
    },
    {
      key: 'location',
      title: '오시는 길',
      menu: 'gnb',
      default_sections: ['SUB_HERO', 'CONTENT_BLOCK', 'CONTENT_BLOCK', 'CONTENT_BLOCK', 'CONTENT_BLOCK', 'MAP'],
    },
    // 게시판 — BOARD 섹션의 board 값: notice(소식) | reservation(예약 · 문의 폼)
    { key: 'notice', title: '소식', menu: 'gnb', default_sections: ['SUB_HERO', 'BOARD'] },
    // 예약은 헤더의 [예약] 버튼 · 메인 예약 띠 · 서브 페이지 예약 안내에서 들어온다 (상단 메뉴에는 없음)
    {
      key: 'reservation',
      title: '예약 · 문의',
      menu: 'none',
      default_sections: ['SUB_HERO', 'BOARD', 'CONTENT_BLOCK', 'CONTENT_BLOCK', 'MAP'],
    },
  ],
  sections: [
    'HERO_SLIDER',
    'INTRO',
    'CONTENT_BLOCK',
    'RESERVATION',
    'MAP',
    'SUB_HERO',
    'BOARD',
    // 연결 섹션 — 어느 페이지에나 (T-262 ~). 화면은 공용(templates/shared/connect, T-304)
    'CONTENT_LIST',
    'BOARD_LATEST',
  ],
  // 공통 블록 (T-356) — 색 · 글꼴 · 모서리는 css_variables 를 따른다
  common_style: {
    content_width: '1280px',
    heading_align: 'center',
    section_space: '120px',
    section_space_mobile: '64px',
    button_weight: '500',
  },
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
