/**
 * 공통 블록 배치 (T-356) — `CONTENT_BLOCK` 의 layout 이 `common-` 으로 시작하면 어느 템플릿에서든
 * 공통 블록으로 그린다. 백엔드 `section_manage.COMMON_LAYOUTS` 와 같게 둔다.
 */
export const COMMON_LAYOUTS = [
  'common-heading',
  'common-richtext',
  'common-media',
  'common-button',
  // 반복 블록 (T-357)
  'common-cards',
  'common-list',
  'common-gallery',
  'common-timeline',
  'common-faq',
  // 표 · 지도 · 문의 폼 · 조직도 · 직원 소개 (T-358)
  'common-table',
  'common-map',
  'common-form',
  'common-org',
  'common-team',
  // 구분선 · 이미지 (T-378c) — 버튼과 함께 코드형 모든 페이지에 넣는 기본 블록
  'common-divider',
  'common-image',
  // 빈 섹션 (T-384b) — 높이만 있는 빈 자리, 요소를 얹는 바탕
  'common-spacer',
] as const

export type CommonLayout = (typeof COMMON_LAYOUTS)[number]

export const isCommonLayout = (layout: string | null | undefined): layout is CommonLayout =>
  (COMMON_LAYOUTS as readonly string[]).includes(layout ?? '')
