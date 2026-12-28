import {
  BarChart3,
  ClipboardList,
  CreditCard,
  Globe,
  Layers,
  LayoutDashboard,
  Library,
  type LucideIcon,
  MessageSquare,
  PenTool,
  Users,
} from 'lucide-react'

import {
  PAGES_DESIGN_PATH,
  PAGES_HISTORY_PATH,
  PAGES_NEW_PATH,
  PAGES_VERSIONS_PATH,
} from '@/lib/pageKey'

/** 신고된 글 — 메뉴에 처리 안 한 신고 수를 보인다 (T-229) */
export const REPORTS_PATH = '/admin/posts/reports'

/** 낯선 검색 용어를 한 줄로 (T-230) — 메뉴 툴팁 · 화면 제목 아래에 같은 말 */
export const SITE_HINTS = {
  seo: '검색엔진에 보이는 제목 · 설명',
  aeo: '자주 묻는 질문을 답변 형식으로',
  geo: 'AI 답변 서비스에 브랜드 소개',
} as const

/** 사이트 공통 설정 (T-221, 사이트 관리 기획서) — 첫 화면은 기본정보 */
export const SITE_HOME = '/admin/site/info'

export interface AdminNavChild {
  to: string
  label: string
  /** 마우스를 올리면 보이는 한 줄 설명 (T-230) */
  hint?: string
  /** [고급] 아래로 접는 메뉴 (T-383) */
  advanced?: boolean
}

export interface AdminNavItem {
  to: string
  icon: LucideIcon
  label: string
  children?: AdminNavChild[]
}

/** 분석 묶음 — 방문자 분석 · 월간 리포트 (T-383). 화면 주소가 아니라 펼침 메뉴 이름표 */
export const INSIGHTS_GROUP = '/admin/_insights'

/**
 * 왼쪽 메뉴 (T-383, 스튜디오 기획 6장 · 2026-12-26 사용자 결정) — 대시보드 · 디자인 편집 · 콘텐츠 ·
 * 게시판 · 문의 · 사이트 설정 · 템플릿 · 분석 · 요금제 · 팀원.
 * - 페이지 관리 → [디자인 편집] 한 줄(스튜디오). 페이지 목록 · 메뉴 관리 화면은 주소 그대로 두고
 *   스튜디오 페이지 패널에서 연다 (휴지통 · 언어 버전 · 외부 링크 메뉴가 아직 그쪽에만 있다)
 * - SNS 설정은 사이트 설정 안, 월간 리포트는 분석 안 — 주소는 그대로
 * - 콘텐츠의 유형 · 공통 블록 · 성과 · AI · 발행 승인 · 다국어는 [고급]으로 접는다 (`advanced`)
 */
export const ADMIN_NAVIGATION: AdminNavItem[] = [
  { to: '/admin/dashboard', icon: LayoutDashboard, label: '대시보드' },
  { to: PAGES_DESIGN_PATH, icon: PenTool, label: '디자인 편집' },
  {
    to: '/admin/contents',
    icon: Library,
    label: '콘텐츠',
    // 독립 콘텐츠 관리 (T-255, 콘텐츠 관리 기획서 3장) — 목록 · 작성(T-256) · 카테고리 · 태그(T-257)
    children: [
      { to: '/admin/contents', label: '콘텐츠 목록' },
      { to: '/admin/contents/new', label: '콘텐츠 작성' },
      { to: '/admin/contents/taxonomy', label: '카테고리 · 태그' },
      { to: '/admin/contents/types', label: '콘텐츠 유형', advanced: true },
      // 공통 블록 — 넣기는 스튜디오 [＋ 블록], 목록은 여기 (T-383)
      { to: '/admin/contents/blocks', label: '공통 블록', advanced: true },
      // 콘텐츠 성과 분석 (T-291)
      { to: '/admin/contents/performance', label: '콘텐츠 성과', advanced: true },
      // AI 콘텐츠 센터 (T-289)
      { to: '/admin/contents/ai', label: 'AI 콘텐츠 센터', advanced: true },
      // 발행 · 승인 (T-287) — 검토 요청 · 승인 · 반려
      { to: '/admin/contents/review', label: '발행 · 승인', advanced: true },
      // 다국어 콘텐츠 (T-285) — 다국어 페이지 스위치가 켜졌을 때
      { to: '/admin/contents/translations', label: '다국어 콘텐츠', advanced: true },
    ],
  },
  {
    to: '/admin/boards',
    icon: ClipboardList,
    label: '게시판',
    // 11 → 6 (T-229, 2026-11-23 사용자 결정) — 디자인 · 필드 · 카테고리 · 권한 · 설정은
    // 게시판을 고른 뒤 탭으로. 예전 주소(/admin/boards/design 등)는 마지막 게시판으로 그대로 열린다
    children: [
      { to: '/admin/boards', label: '게시판 목록' },
      { to: '/admin/boards/new', label: '게시판 만들기' },
      { to: '/admin/posts', label: '게시글 관리' },
      { to: REPORTS_PATH, label: '신고된 글' },
      { to: '/admin/boards/trash', label: '휴지통' },
      { to: '/admin/boards/history', label: '변경 기록' },
    ],
  },
  { to: '/admin/inquiries', icon: MessageSquare, label: '문의' },
  {
    to: '/admin/site',
    icon: Globe,
    label: '사이트 설정',
    children: [
      { to: SITE_HOME, label: '사이트 기본정보' },
      { to: '/admin/site/policies', label: '약관 · 정책 관리' },
      // 홈페이지 팝업 (T-299) — 기간 · 순서는 여기, 위치는 스튜디오 (T-381)
      { to: '/admin/site/popups', label: '팝업 관리' },
      { to: '/admin/sns', label: 'SNS 설정' },
      { to: '/admin/site/seo', label: 'SEO 설정', hint: SITE_HINTS.seo },
      { to: '/admin/site/aeo', label: 'AEO 설정', hint: SITE_HINTS.aeo },
      { to: '/admin/site/geo', label: 'GEO 설정', hint: SITE_HINTS.geo },
    ],
  },
  { to: '/admin/templates', icon: Layers, label: '템플릿' },
  {
    to: INSIGHTS_GROUP,
    icon: BarChart3,
    label: '분석',
    children: [
      { to: '/admin/analytics', label: '방문자 분석' },
      { to: '/admin/reports', label: '월간 리포트' },
    ],
  },
  { to: '/admin/billing', icon: CreditCard, label: '요금제' },
  // 팀원 · 역할 · 승인 흐름 (T-286) — 관리자만
  { to: '/admin/team', icon: Users, label: '팀원' },
]

/**
 * 1뎁스 메뉴가 켜져 있는지 — [디자인 편집]은 스튜디오 · 페이지 화면(/admin/pages/…) 전부 (T-383)
 */
export function isTopActive(pathname: string, to: string) {
  if (to === PAGES_DESIGN_PATH)
    return pathname === '/admin/pages' || pathname.startsWith('/admin/pages/')
  return pathname === to || pathname.startsWith(`${to}/`)
}

/** 접힌 사이드바 아이콘이 여는 주소 — 묶음은 보이는 첫 하위 메뉴 (분석 묶음은 주소가 없다, T-383) */
export const topLinkOf = (item: { to: string; children?: { to: string }[] }) =>
  item.children?.[0]?.to ?? item.to

const matches = (pathname: string, to: string) => pathname === to || pathname.startsWith(`${to}/`)

/** 2뎁스 현재 화면 — 더 구체적인 형제 메뉴가 있으면 그쪽만 (목록과 생성이 함께 켜지지 않게) */
export function isChildActive(pathname: string, to: string, siblings: { to: string }[]) {
  // 게시판별 화면 — 글은 게시글 관리, 나머지 탭(필드 · 디자인 · 설정)은 게시판 목록 (T-187 → T-229)
  const boardPosts = /^\/admin\/boards\/[^/]+\/posts(?:\/.*)?$/.test(pathname)
  if (boardPosts && siblings.some((item) => item.to === '/admin/posts'))
    return to === '/admin/posts'
  // 페이지별 디자인 편집기 · 버전 화면은 하위 메뉴 [디자인 편집] · [버전 관리]로 켠다 (T-338)
  if (siblings.some((item) => item.to === PAGES_DESIGN_PATH)) {
    if (/^\/admin\/pages\/[^_/][^/]*\/design$/.test(pathname)) return to === PAGES_DESIGN_PATH
    if (/^\/admin\/pages\/[^_/][^/]*\/versions$/.test(pathname)) return to === PAGES_VERSIONS_PATH
    if (to === '/admin/pages') return pathname === to || /^\/admin\/pages\/[^_/]/.test(pathname)
  }
  return (
    matches(pathname, to) &&
    !siblings.some((other) => other.to.startsWith(`${to}/`) && matches(pathname, other.to))
  )
}

/** 왼쪽 메뉴에서 빠졌지만 메뉴 검색으로는 찾을 수 있는 화면 (T-383) */
export const SEARCH_ONLY: AdminNavItem[] = [
  { to: '/admin/pages', icon: Layers, label: '페이지 목록' },
  { to: '/admin/site/menu', icon: Globe, label: '메뉴 관리' },
]

/**
 * 페이지 화면 — 메뉴에서는 빠졌지만 (T-383) 주소는 그대로다. 화면 위 경로 표시용
 * (목록 · 메뉴 관리는 스튜디오 페이지 패널에서 연다)
 */
const PAGES_BASE: AdminNavItem = {
  to: '/admin/pages',
  icon: Layers,
  label: '페이지 관리',
  children: [
    { to: '/admin/pages', label: '페이지 목록' },
    { to: PAGES_NEW_PATH, label: '페이지 추가' },
    { to: PAGES_DESIGN_PATH, label: '디자인 편집' },
    { to: PAGES_VERSIONS_PATH, label: '버전 관리' },
    { to: PAGES_HISTORY_PATH, label: '발행 이력' },
  ],
}

export function breadcrumbsFor(pathname: string) {
  const inPages = pathname === PAGES_BASE.to || pathname.startsWith(`${PAGES_BASE.to}/`)
  const base = inPages
    ? PAGES_BASE
    : ADMIN_NAVIGATION.find(({ to }) => pathname === to || pathname.startsWith(`${to}/`))
  if (pathname === '/admin/posts')
    return [{ label: '게시판', to: '/admin/boards' }, { label: '게시글 관리' }]
  if (pathname === '/admin/posts/reports')
    return [{ label: '게시판', to: '/admin/boards' }, { label: '신고된 글' }]
  // AI 로 처음 만들기 (T-394b) — 메뉴에 없고 대시보드에서 들어온다
  if (pathname === '/admin/ai-start')
    return [{ label: '대시보드', to: '/admin/dashboard' }, { label: 'AI 로 홈페이지 만들기' }]
  // 펼침 메뉴 안으로 옮긴 화면 (SNS 설정 · 방문자 분석 · 월간 리포트, T-383) — 묶음 이름 / 화면 이름
  if (!base) {
    const group = ADMIN_NAVIGATION.find((item) =>
      item.children?.some(({ to }) => pathname === to || pathname.startsWith(`${to}/`))
    )
    const child = group?.children?.find(
      ({ to }) => pathname === to || pathname.startsWith(`${to}/`)
    )
    if (group && child) return [{ label: group.label }, { label: child.label }]
  }
  if (!base) return [{ label: pathname === '/admin/403' ? '접근 권한 안내' : '관리자' }]
  const crumbs: { label: string; to?: string }[] = [{ label: base.label, to: base.to }]
  if (pathname !== base.to) {
    const tail = pathname.slice(base.to.length)
    if (base.to === '/admin/boards') {
      const entry = base.children?.find((item) => item.to === pathname)
      if (entry) crumbs.push({ label: entry.label })
      else if (tail === '/new') crumbs.push({ label: '게시판 추가' })
      else if (tail === '/trash') crumbs.push({ label: '휴지통' })
      else if (tail === '/history') crumbs.push({ label: '변경 기록' })
      else if (tail.endsWith('/settings')) crumbs.push({ label: '게시판 설정' })
      else if (tail.endsWith('/connection')) crumbs.push({ label: '홈페이지 연결' })
      else if (tail.endsWith('/fields')) crumbs.push({ label: '필드 관리' })
      else if (tail.endsWith('/design')) crumbs.push({ label: '게시판 디자인' })
      else if (tail.endsWith('/categories')) crumbs.push({ label: '카테고리 관리' })
      else if (tail.endsWith('/permissions')) crumbs.push({ label: '게시판 권한' })
      else if (tail.endsWith('/operation')) crumbs.push({ label: '운영 설정' })
      else {
        const boardPath = pathname.split('/posts')[0]
        crumbs.push({ label: '게시글 목록', to: `${boardPath}/posts` })
        if (tail.endsWith('/new')) crumbs.push({ label: '글쓰기' })
        else if (tail.endsWith('/edit')) crumbs.push({ label: '게시글 수정' })
      }
    } else if (base.to === '/admin/inquiries') {
      crumbs.push({ label: '문의 상세' })
    } else if (base.to === '/admin/site') {
      const entry = base.children?.find((item) => item.to === pathname)
      if (entry) crumbs.push({ label: entry.label })
    } else if (base.to === '/admin/pages') {
      const entry = base.children?.find((item) => item.to === pathname)
      if (entry) crumbs.push({ label: entry.label })
      else if (tail.endsWith('/design')) crumbs.push({ label: '디자인 편집' })
      else if (tail.endsWith('/versions')) crumbs.push({ label: '버전 관리' })
      // 페이지 이름은 화면 제목에 — 경로는 '페이지 편집 / 섹션 편집' 만 (T-238)
      else
        crumbs.push(
          tail.includes('/sections/')
            ? { label: '페이지 편집', to: pathname.split('/sections/')[0] }
            : { label: '페이지 편집' }
        )
      if (tail.includes('/sections/')) crumbs.push({ label: '섹션 편집' })
    }
  }
  return crumbs
}
