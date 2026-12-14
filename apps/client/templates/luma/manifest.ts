import type { TemplateManifest } from '@cms/types'

/**
 * luma — 디자인 목업(docs/mockups/design-templates/luma) 이식 템플릿 (Phase 31, T-318a)
 * 병원 업종(HOSPITAL). 메인 화면 · 헤더 · 푸터 · 퀵메뉴는 T-318a, 병원 소개 6쪽은 T-318b, 나머지 서브 페이지는 T-318c~d.
 *
 * css_variables 는 CMS 공통 토큰(theme.ts 짧은 키) — styles/_tokens.scss 가 목업 변수로 이어 준다.
 */
export const lumaManifest: TemplateManifest = {
  key: 'luma',
  id: 'TPL_LUMA',
  name: '루마',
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
        'MAP',
        'CONTENT_BLOCK',
        'RESERVATION',
      ],
    },
    // 병원 소개 묶음 (T-318b) — 위에 위치 메뉴(템플릿이 그림) + SUB_HERO(머리) + 본문 블록 + 끝에 예약 안내(sub-cta)
    {
      key: 'about',
      title: '병원 소개',
      tab_title: '병원 소개 · 진료철학',
      menu: 'gnb',
      default_sections: ['CONTENT_BLOCK', 'CONTENT_BLOCK', 'CONTENT_BLOCK', 'CONTENT_BLOCK'],
    },
    { key: 'doctors', title: '의료진 소개', menu: 'sub', parent: 'about', default_sections: ['SUB_HERO', 'CONTENT_BLOCK', 'CONTENT_BLOCK'] },
    { key: 'equipment', title: '디지털 장비', menu: 'sub', parent: 'about', default_sections: ['SUB_HERO', 'CONTENT_BLOCK', 'CONTENT_BLOCK'] },
    {
      key: 'visit',
      title: '진료시간·오시는 길',
      menu: 'sub',
      parent: 'about',
      default_sections: ['SUB_HERO', 'CONTENT_BLOCK', 'CONTENT_BLOCK', 'CONTENT_BLOCK'],
    },
    { key: 'tour', title: '치과 둘러보기', menu: 'sub', parent: 'about', default_sections: ['SUB_HERO', 'CONTENT_BLOCK', 'CONTENT_BLOCK'] },
    { key: 'press', title: '언론 보도', menu: 'sub', parent: 'about', default_sections: ['SUB_HERO', 'CONTENT_BLOCK', 'CONTENT_BLOCK'] },
  ],
  sections: [
    'HERO_SLIDER',
    'INTRO',
    'CONTENT_BLOCK',
    'MAP',
    'RESERVATION',
    'SUB_HERO',
    // 연결 섹션 — 어느 페이지에나 (T-262 ~). 화면은 공용(templates/shared/connect)
    'CONTENT_LIST',
    'BOARD_LATEST',
  ],
  css_variables: {
    primary: '#493c75',
    primary_hover: '#1f1a33',
    on_primary: '#ffffff',
    secondary: '#f4f2f8',
    accent: '#493c75',
    background: '#ffffff',
    surface: '#f8f9fa',
    text_primary: '#1c1c1c',
    text_secondary: '#71717a',
    border: '#e5e7eb',
    font_heading: "'Pretendard Variable', Pretendard, -apple-system, BlinkMacSystemFont, system-ui, sans-serif",
    font_body: "'Pretendard Variable', Pretendard, -apple-system, BlinkMacSystemFont, system-ui, sans-serif",
    border_radius_base: '999px',
    border_radius_card: '20px',
  },
}
