/**
 * 디자인 라이브러리 (T-378e, 스튜디오 기획 3장 · 4장) — 넣을 수 있는 블록을 홈페이지 순서대로
 * 컴포넌트(종류)로 묶는다. 묶음 이름 · '전체' 없이 종류 이름과 개수만. 디자인 종류는 지금 템플릿이
 * 가진 것만 — 같은 종류 안 다른 모양 고르기 · 교체 · 헤더 바꾸기는 2단계(Phase 37).
 */

export type LibraryGroup =
  | 'header'
  | 'hero'
  | 'sub-hero'
  | 'greeting'
  | 'intro'
  | 'history'
  | 'menu-cards'
  | 'menu-board'
  | 'photos'
  | 'reviews'
  | 'cards'
  | 'text'
  | 'image'
  | 'faq'
  | 'button'
  | 'news'
  | 'map'
  | 'form'
  | 'cta'
  | 'footer'

/** 홈페이지 순서 — 위에서 아래로 */
export const LIBRARY_GROUPS: { key: LibraryGroup; label: string }[] = [
  { key: 'header', label: '헤더' },
  { key: 'hero', label: '메인 비주얼' },
  { key: 'sub-hero', label: '서브 상단' },
  { key: 'greeting', label: '인사말' },
  { key: 'intro', label: '소개' },
  { key: 'history', label: '연혁' },
  { key: 'menu-cards', label: '메뉴 카드' },
  { key: 'menu-board', label: '메뉴판' },
  { key: 'photos', label: '사진 모음' },
  { key: 'reviews', label: '후기' },
  { key: 'cards', label: '카드 · 목록' },
  { key: 'text', label: '글' },
  { key: 'image', label: '이미지' },
  { key: 'faq', label: '자주 묻는 질문' },
  { key: 'button', label: '버튼 · 구분선' },
  { key: 'news', label: '소식 목록' },
  { key: 'map', label: '지도' },
  { key: 'form', label: '문의 폼' },
  { key: 'cta', label: '예약 안내 띠' },
  { key: 'footer', label: '푸터' },
]

/** 헤더 · 푸터는 블록이 아니라 모든 페이지에 같이 보인다 — 지금은 보기만 */
export const FIXED_GROUPS: LibraryGroup[] = ['header', 'footer']

export interface LibraryKind {
  section_type: string
  variant?: string | null
  label: string
}

// 앞에서부터 맞는 첫 규칙 — 종류 · 배치 · 이름을 한 줄로 붙여 찾는다
const RULES: [LibraryGroup, RegExp][] = [
  ['sub-hero', /SUB_HERO/],
  ['hero', /HERO|메인 배너|메인 비주얼/],
  ['history', /HISTORY|timeline|milestone|연혁|타임라인/],
  ['greeting', /greeting|인사말/],
  ['menu-board', /menu-carte|메뉴판/],
  ['menu-cards', /menu-|drink|wine|course|메뉴|음료|코스/],
  ['reviews', /REVIEW|testimonial|후기/],
  ['faq', /FAQ|faq|문답|질문/],
  ['news', /BOARD_LATEST|CONTENT_LIST|NOTICE|story-board|게시판|소식/],
  ['form', /CONTACT|form|inquiry|문의|예약 신청/],
  ['map', /MAP|map|location|transit|visit-info|지도|오시는 길|위치|찾아오는/],
  ['cta', /CTA|cta|consult|예약 안내|안내 배너|바로가기/],
  ['photos', /GALLERY|gallery|photo|tour|갤러리|사진 모음|사진 넘기기/],
  ['button', /common-button|common-divider|common-spacer|버튼|구분선|빈 섹션/],
  ['image', /common-image|common-media|사진과 글/],
  ['text', /TEXT|heading|richtext|page-intro|detail-list|제목|본문|소개 문구|번호 붙은/],
  [
    'intro',
    /INTRO|story|statements|kitchen|season|space-|light-|소개 글|장면 소개|이야기|철학|미션/,
  ],
]

export const groupOf = (kind: LibraryKind): LibraryGroup => {
  const text = `${kind.section_type} ${kind.variant ?? ''} ${kind.label}`
  return RULES.find(([, re]) => re.test(text))?.[0] ?? 'cards'
}

export const groupLabel = (group: LibraryGroup): string =>
  LIBRARY_GROUPS.find((g) => g.key === group)?.label ?? group

/** 디자인 하나의 키 — 코드형 배치마다 따로 */
export const kindKey = (kind: Pick<LibraryKind, 'section_type' | 'variant'>): string =>
  kind.variant ? `${kind.section_type}:${kind.variant}` : kind.section_type

/** 이미 놓인 섹션의 종류 — 배치(layout) 칸이 있으면 그것까지 */
export const sectionKind = (section: {
  section_type: string
  label: string
  settings?: { field_key: string; field_value: string | null }[]
}): LibraryKind => ({
  section_type: section.section_type,
  variant: section.settings?.find((s) => s.field_key === 'layout')?.field_value || null,
  label: section.label,
})

/** 검색 — 이름 · 설명에 들어 있으면, 공백은 무시 */
export const matchesQuery = (kind: LibraryKind, description: string, query: string): boolean => {
  const q = query.replace(/\s+/g, '').toLowerCase()
  if (!q) return true
  return `${kind.label}${description}${groupLabel(groupOf(kind))}`
    .replace(/\s+/g, '')
    .toLowerCase()
    .includes(q)
}

// ── 즐겨찾기 — 이 브라우저에 사업체마다 ──

const favoritesKey = (tenant: string) => `cms.designFavorites.${tenant}`

export const loadFavorites = (tenant: string): string[] => {
  try {
    const raw = JSON.parse(window.localStorage.getItem(favoritesKey(tenant)) ?? '[]')
    return Array.isArray(raw) ? raw.filter((v): v is string => typeof v === 'string') : []
  } catch {
    return []
  }
}

export const saveFavorites = (tenant: string, keys: string[]): void => {
  try {
    window.localStorage.setItem(favoritesKey(tenant), JSON.stringify(keys))
  } catch {
    // 저장소를 못 쓰면 이번 화면에서만
  }
}

export const toggleFavorite = (keys: string[], key: string): string[] =>
  keys.includes(key) ? keys.filter((k) => k !== key) : [...keys, key]

/** 넣기 알림의 [되돌리기] 시간 */
export const UNDO_MS = 5000
