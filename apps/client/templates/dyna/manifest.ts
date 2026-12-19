import type { TemplateManifest } from '@cms/types'

/**
 * dyna — 디자인 목업(docs/mockups/design-templates/dyna) 이식 템플릿 (기획서 11.7)
 * 이름·ID 는 오픈 이슈 #25 결정: TPL_DYNA
 *
 * css_variables 는 색상·폰트·모서리만 둔다 (theme.ts 짧은 키).
 * 화면 폭에 따라 바뀌는 간격 토큰(--spacing-gutter 등)은 styles/_tokens.scss 에만 둔다
 * — 여기 넣으면 미디어쿼리 값을 덮어쓴다.
 */
export const dynaManifest: TemplateManifest = {
  key: 'dyna',
  id: 'TPL_DYNA',
  name: '다이나',
  renderer: 'code',
  styling: 'scss',
  version: '1.0.0',
  pages: [
    {
      key: 'home',
      title: '홈',
      menu: 'none',
      default_sections: ['HERO_SLIDER', 'INTRO', 'STATS', 'SERVICES', 'VIDEO_PLAYLIST', 'NOTICE_LATEST'],
    },
    // 서브 페이지 (T-122) — 상단 비주얼(SUB_HERO) + 본문 블록(CONTENT_BLOCK 의 layout 으로 구분)
    // 회사소개 6쪽 — 기업형 목업 (T-314b)
    {
      key: 'about',
      title: '회사소개',
      tab_title: '회사개요',
      menu: 'gnb',
      default_sections: ['SUB_HERO', 'CONTENT_BLOCK', 'CONTENT_BLOCK', 'CONTENT_BLOCK', 'CONTENT_BLOCK'],
    },
    { key: 'about-greeting', title: 'CEO 인사말', menu: 'sub', parent: 'about', default_sections: ['SUB_HERO', 'CONTENT_BLOCK', 'CONTENT_BLOCK'] },
    {
      key: 'about-history',
      title: '연혁',
      menu: 'sub',
      parent: 'about',
      default_sections: ['SUB_HERO', 'HISTORY_TIMELINE'],
    },
    { key: 'about-vision', title: '비전·핵심가치', menu: 'sub', parent: 'about', default_sections: ['SUB_HERO', 'CONTENT_BLOCK', 'CONTENT_BLOCK'] },
    { key: 'about-organization', title: '조직도', menu: 'sub', parent: 'about', default_sections: ['SUB_HERO', 'CONTENT_BLOCK', 'CONTENT_BLOCK'] },
    {
      key: 'about-location',
      title: '오시는 길',
      menu: 'sub',
      parent: 'about',
      default_sections: ['SUB_HERO', 'CONTENT_BLOCK'],
    },
    // 사업분야 4쪽 — 기업형 목업 (T-314c)
    {
      key: 'business',
      title: '사업분야',
      tab_title: '사업소개',
      menu: 'gnb',
      default_sections: ['SUB_HERO', 'CONTENT_BLOCK', 'CONTENT_BLOCK', 'CONTENT_BLOCK'],
    },
    { key: 'business-products', title: '제품·서비스', menu: 'sub', parent: 'business', default_sections: ['SUB_HERO', 'CONTENT_BLOCK'] },
    { key: 'business-tech', title: '기술력·경쟁력', menu: 'sub', parent: 'business', default_sections: ['SUB_HERO', 'CONTENT_BLOCK', 'CONTENT_BLOCK'] },
    { key: 'business-cert', title: '인증 및 특허', menu: 'sub', parent: 'business', default_sections: ['SUB_HERO', 'CONTENT_BLOCK', 'CONTENT_BLOCK'] },
    // 포트폴리오 3쪽 — 기업형 목업 (T-314d)
    {
      key: 'portfolio',
      title: '포트폴리오',
      tab_title: '주요 실적',
      menu: 'gnb',
      default_sections: ['SUB_HERO', 'CONTENT_BLOCK', 'CONTENT_BLOCK'],
    },
    { key: 'portfolio-projects', title: '프로젝트·납품 사례', menu: 'sub', parent: 'portfolio', default_sections: ['SUB_HERO', 'CONTENT_BLOCK'] },
    { key: 'portfolio-partners', title: '고객사·파트너', menu: 'sub', parent: 'portfolio', default_sections: ['SUB_HERO', 'CONTENT_BLOCK', 'CONTENT_BLOCK'] },
    // 홍보센터 3쪽 (T-314d) — 공지사항은 게시판 (T-123). BOARD 섹션의 board 값: notice | consult | reservation
    { key: 'notice', title: '홍보센터', tab_title: '공지사항', menu: 'gnb', default_sections: ['SUB_HERO', 'BOARD'] },
    { key: 'news', title: '회사소식·뉴스', menu: 'sub', parent: 'notice', default_sections: ['SUB_HERO', 'CONTENT_BLOCK'] },
    { key: 'downloads', title: '자료실', menu: 'sub', parent: 'notice', default_sections: ['SUB_HERO', 'CONTENT_BLOCK'] },
    // 고객지원 3쪽 — 기업형 목업 (T-314e)
    { key: 'inquiry', title: '고객지원', tab_title: '문의하기', menu: 'gnb', default_sections: ['SUB_HERO', 'CONTENT_BLOCK'] },
    { key: 'faq', title: '자주 묻는 질문', menu: 'sub', parent: 'inquiry', default_sections: ['SUB_HERO', 'CONTENT_BLOCK', 'CONTENT_BLOCK'] },
    {
      key: 'recruit',
      title: '채용정보',
      menu: 'sub',
      parent: 'inquiry',
      default_sections: ['SUB_HERO', 'CONTENT_BLOCK', 'CONTENT_BLOCK', 'CONTENT_BLOCK', 'CONTENT_BLOCK'],
    },
    // 상담 · 예약 게시판 — 기업형 목업 메뉴에는 없어 메뉴 밖 페이지로 둔다 (지우지 않음, T-314e)
    {
      key: 'consult',
      title: '상담·예약',
      tab_title: '온라인 상담',
      menu: 'none',
      default_sections: ['SUB_HERO', 'BOARD'],
    },
    {
      key: 'reservation',
      title: '온라인 예약',
      menu: 'sub',
      parent: 'consult',
      default_sections: ['SUB_HERO', 'BOARD'],
    },
  ],
  sections: [
    'HERO_SLIDER',
    'INTRO',
    'STATS',
    'SERVICES',
    'VIDEO_PLAYLIST',
    'NOTICE_LATEST',
    'SUB_HERO',
    'CONTENT_BLOCK',
    'HISTORY_TIMELINE',
    'MAP',
    'BOARD',
    // 연결 섹션 (T-262 ~) — 어느 페이지에나 더하고, 기본 페이지는 정해진 구성 사이에 끼운다
    'CONTENT_LIST',
    'BOARD_LATEST',
  ],
  // 공통 블록 (T-356) — 색 · 글꼴 · 모서리는 css_variables 를 따른다
  common_style: { content_width: '1200px', heading_align: 'left', section_space: '100px' },
  css_variables: {
    primary: '#0064ff',
    primary_hover: '#0052cc',
    on_primary: '#ffffff',
    secondary: '#f0f5fa',
    accent: '#0064ff',
    background: '#ffffff',
    surface: '#f8fafc',
    text_primary: '#0f172a',
    text_secondary: '#475569',
    border: '#e2e8f0',
    font_heading: "'Archivo', 'Pretendard Variable', 'Pretendard', system-ui, sans-serif",
    font_body: "'Archivo', 'Pretendard Variable', 'Pretendard', system-ui, sans-serif",
    border_radius_base: '8px',
    border_radius_card: '14px',
  },
}
