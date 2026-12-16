import type { SectionType } from '@cms/types'

// 화면에 보이는 섹션 종류 이름 — 모든 종류를 채워 내부 코드(HERO_SLIDER 등)가 보이지 않게 (T-319a)
export const SECTION_TYPE_LABELS: Record<string, string> = {
  HERO_BANNER: '히어로 배너',
  INTRO: '소개',
  SERVICES: '서비스/진료',
  GALLERY: '갤러리',
  RESERVATION: '예약 안내',
  CONTACT: '연락처',
  MAP: '지도',
  PORTFOLIO: '포트폴리오',
  TEAM: '팀 소개',
  FAQ: 'FAQ',
  BOARD_LATEST: '게시판 연결',
  CONTENT_LIST: '콘텐츠 연결',
  TEXT: '텍스트',
  CARD_GRID: '카드 그리드',
  CTA: '행동 유도 (CTA)',
  // 코드형 템플릿 섹션
  HERO_SLIDER: '메인 비주얼',
  VIDEO_PLAYLIST: '영상 목록',
  STATS: '숫자 카드',
  NOTICE_LATEST: '공지 최신 글',
  SUB_HERO: '페이지 상단',
  CONTENT_BLOCK: '콘텐츠 블록',
  HISTORY_TIMELINE: '연혁',
  BOARD: '게시판',
} satisfies Record<SectionType, string> & Record<string, string>

/** 섹션 종류 한글 이름 — 모르는 종류는 '섹션' (T-328: 디자인 편집기 속성 패널도 같은 이름) */
export const sectionTypeLabel = (sectionType: string): string =>
  SECTION_TYPE_LABELS[sectionType] ?? '섹션'
