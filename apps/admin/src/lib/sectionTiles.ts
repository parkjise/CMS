/**
 * 섹션 라이브러리 타일 (T-294, 원본 PM-04) — 종류마다 도식 모양 · 한 줄 설명.
 * 키는 섹션 종류(section_type), 코드형 사진+글처럼 배치가 있으면 배치(variant)가 먼저.
 */
export type SectionSketchShape =
  | 'hero'
  | 'text'
  | 'split'
  | 'split-reverse'
  | 'cards'
  | 'gallery'
  | 'list'
  | 'faq'
  | 'cta'
  | 'form'
  | 'map'
  | 'timeline'
  | 'circles'
  // 기본 블록 (T-378c)
  | 'button'
  | 'divider'
  | 'image'

export interface SectionTileInfo {
  shape: SectionSketchShape
  description: string
}

const BY_TYPE: Record<string, SectionTileInfo> = {
  HERO_BANNER: { shape: 'hero', description: '큰 사진 위에 제목 · 버튼' },
  INTRO: { shape: 'split', description: '소개 글과 사진' },
  SERVICES: { shape: 'cards', description: '서비스를 카드로 나란히' },
  GALLERY: { shape: 'gallery', description: '사진 여러 장' },
  CONTACT: { shape: 'form', description: '방문자 문의를 받는 칸' },
  MAP: { shape: 'map', description: '오시는 길 지도' },
  BOARD_LATEST: { shape: 'list', description: '게시판 최신 글' },
  CONTENT_LIST: { shape: 'cards', description: '콘텐츠 관리의 항목 목록' },
  TEXT: { shape: 'text', description: '제목과 글' },
  CARD_GRID: { shape: 'cards', description: '카드 여러 개 (그림 · 제목 · 설명)' },
  CTA: { shape: 'cta', description: '한 줄 안내와 버튼' },
  FAQ: { shape: 'faq', description: '질문을 누르면 답이 펼쳐져요' },
}

const BY_VARIANT: Record<string, SectionTileInfo> = {
  'page-intro': { shape: 'text', description: '페이지 첫머리 소개 글' },
  'media-row': { shape: 'split', description: '사진 옆에 글' },
  'strength-list': { shape: 'list', description: '강점을 목록으로' },
  'area-rows': { shape: 'list', description: '영역마다 한 줄씩 소개' },
  'photo-gallery': { shape: 'gallery', description: '사진 여러 장' },
  'consult-links': { shape: 'cta', description: '상담 · 예약 바로가기' },
  'split-story': { shape: 'split', description: '왼쪽 사진, 오른쪽 이야기' },
  'split-story-reverse': { shape: 'split-reverse', description: '왼쪽 이야기, 오른쪽 사진' },
  'milestone-split': { shape: 'timeline', description: '연도별 주요 이력' },
  'banner-split': { shape: 'split', description: '배너 그림과 글' },
  'criteria-cards': { shape: 'cards', description: '기준을 카드로' },
  'value-circles': { shape: 'circles', description: '가치를 동그라미로' },
  // 다이나 회사 페이지 (기업형, T-314b)
  'corp-stats': { shape: 'cards', description: '숫자와 설명 카드' },
  'corp-profile': { shape: 'list', description: '회사 정보 표' },
  'corp-cards': { shape: 'cards', description: '사진 카드 여러 개' },
  'corp-cta': { shape: 'cta', description: '안내 배너와 버튼 두 개' },
  'corp-greeting': { shape: 'split', description: '대표 사진과 인사말' },
  'corp-values': { shape: 'cards', description: '아이콘 카드 (원칙 · 가치)' },
  'corp-statements': { shape: 'split', description: '미션과 비전 두 칸' },
  'corp-org': { shape: 'timeline', description: '조직도' },
  'corp-location': { shape: 'map', description: '거점 안내와 지도' },
  'corp-table': { shape: 'list', description: '여러 칸 표 (장비 · 사양)' },
  'corp-badges': { shape: 'cards', description: '인증 · 특허를 작은 카드로' },
  'corp-mix': { shape: 'circles', description: '분야별 비중 그래프와 레퍼런스' },
  'corp-partners': { shape: 'cards', description: '고객사 · 파트너 이름(로고) 묶음' },
  'corp-downloads': { shape: 'list', description: '내려받을 자료 목록과 검색' },
  'corp-faq': { shape: 'faq', description: '질문을 누르면 답이 펼쳐져요' },
  'corp-jobs': { shape: 'list', description: '채용 공고와 지원 버튼' },
  'corp-inquiry': { shape: 'form', description: '회사 · 담당자 문의 폼과 상담 안내' },
  // 기본 블록 (T-378c) — 코드형 모든 페이지
  // 공통 블록 (T-356~T-358) — 라이브러리 카드 설명 (T-378e)
  'common-heading': { shape: 'text', description: '작은 제목 · 큰 제목 · 설명' },
  'common-richtext': { shape: 'text', description: '굵게 · 목록 · 링크가 있는 글' },
  'common-media': { shape: 'split', description: '사진 옆에 글' },
  'common-cards': { shape: 'cards', description: '사진 · 제목 · 설명 카드 여러 개' },
  'common-list': { shape: 'list', description: '제목과 설명 목록' },
  'common-gallery': { shape: 'gallery', description: '사진 여러 장' },
  'common-timeline': { shape: 'timeline', description: '연도별 이력' },
  'common-faq': { shape: 'faq', description: '질문을 누르면 답이 펼쳐져요' },
  'common-table': { shape: 'list', description: '열 · 행이 있는 표' },
  'common-map': { shape: 'map', description: '주소 · 전화와 지도' },
  'common-form': { shape: 'form', description: '방문자 문의를 받는 폼' },
  'common-org': { shape: 'cards', description: '부서 · 팀 조직도' },
  'common-team': { shape: 'circles', description: '직원 사진과 소개' },
  'common-button': { shape: 'button', description: '버튼 한 줄 (1~2개)' },
  'common-divider': { shape: 'divider', description: '블록 사이 가로선' },
  'common-image': { shape: 'image', description: '사진 한 장과 설명' },
  'common-spacer': { shape: 'divider', description: '높이만 있는 빈 자리 — 위에 요소를 얹어요' },
}

const FALLBACK: SectionTileInfo = { shape: 'text', description: '내용을 넣어 꾸며요' }

export const sectionTileInfo = (sectionType: string, variant?: string | null): SectionTileInfo =>
  (variant ? BY_VARIANT[variant] : undefined) ?? BY_TYPE[sectionType] ?? FALLBACK
