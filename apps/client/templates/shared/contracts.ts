/**
 * 코드형 템플릿 공통 계약 (기획서 11.7).
 *
 * 템플릿마다 마크업·스타일(SCSS 또는 Tailwind)은 달라도, 받는 데이터 형태는 같다.
 * 그래서 관리자 편집(AD-02)·인라인 편집(12)·AI 어시스턴트(13)는 템플릿 종류를 몰라도 동작한다.
 */
import type { ComponentType, ReactNode } from 'react'
import type { SitePolicy } from '@/lib/sitePolicy'
import type { PublicMenuNode, SectionType, TemplateManifest } from '@cms/types'
import type { PublicSection, PublicSite } from '@/lib/publicSite.types'
import type { MemberPageKey } from '../memberPages'
import type { PublicBoard, PublicPostList } from '@cms/types'
import type { MenuOverride } from '@/lib/menuSettings'

/** 템플릿 섹션 컴포넌트가 받는 props */
export interface CodeSectionProps {
  section: PublicSection
  tenantSlug: string
  /** 테넌트에 실제 섹션이 있으면 true (인라인 편집 가능) — 샘플만으로 그린 섹션은 false */
  editable: boolean
}

/** 템플릿 루트 컴포넌트가 받는 props */
export interface CodeTemplateProps {
  /** 선택한 공통 GNB. 지정하지 않은 템플릿은 자체 헤더를 유지한다. */
  headerSlot?: ReactNode
  site: PublicSite
  tenantSlug: string
  /** 고객 도메인으로 접속 — 링크에 slug 를 넣지 않는다 (T-137) */
  onCustomDomain?: boolean
  /** 현재 페이지 키 ('home' | 'about' …) */
  pageKey: string
  /** 페이지에 그릴 섹션 (샘플 콘텐츠와 합쳐진 결과 — resolvePageSections) */
  sections: ResolvedSection[]
  /** 사이트 공통 정보 (헤더·푸터·퀵메뉴) — 샘플 + 테넌트 값 */
  siteInfo: Record<string, string>
  /** 미리보기 모드 (편집 UI 없음) */
  preview: boolean
  /** 관리자 상단 메뉴 설정 (T-036-B) — 샘플 미리보기면 없음(템플릿 기본 메뉴) */
  menuItems?: MenuOverride[] | null
  /** 메뉴 트리 (T-223) — 있으면 menuItems 대신 이것만, 하위 메뉴는 드롭다운 */
  menuTree?: PublicMenuNode[] | null
  /**
   * 미리보기 링크용 쿼리 ('tpl=TPL_X&content=mine') — 있으면 페이지 링크를
   * /{slug}/preview?{query}&page={key} 로 만들어 미리보기 안에서 이동한다
   */
  previewQuery?: string
  /** 사용 중인 새 게시판 (T-140-B) — 메뉴에 더한다. 샘플 미리보기면 없음 */
  boards?: PublicBoard[]
  /** 지금 페이지가 새 게시판이면 그 게시판 (pageKey 는 'b/{slug}') */
  board?: PublicBoard
  /** 메인 최신 공지의 실제 글 (T-139) — 없으면 섹션의 샘플 글 */
  latestNotices?: PublicPostList | null
  /** 메인 최신 글을 고객이 고른 게시판에서 읽을 때 (T-185) — 없으면 공지 */
  latestFrom?: { pageKey: string; name: string } | null
  /** 게시판 상세·글쓰기 ('{글 id}' | 'write') — /{slug}/{page}/{id} */
  detailId?: string
  /** 목록 검색어(q) · 페이지(p) · 카테고리(c) */
  query?: { q?: string; p?: string; c?: string }
  /**
   * 방문자 회원 화면 (/{slug}/member/{page}, T-124) — 있으면 페이지 섹션 대신
   * 템플릿 디자인의 회원 화면을 헤더 · 서브 히어로 · 푸터 안에 그린다
   */
  member?: MemberRoute
  /** 이용약관 · 개인정보처리방침 (/{slug}/terms · /privacy, T-200) — 있으면 섹션 대신 문서 */
  policy?: SitePolicy
  /** 저장 전 미리보기 토큰 — 콘텐츠 연결 섹션이 초안도 함께 (T-261 · T-263) */
  draftToken?: string
  /**
   * 잠긴 페이지 (T-306, 접근 권한) — 있으면 페이지 섹션 대신 사진 없는 상단 + 잠금 화면.
   * 잠긴 페이지는 샘플 내용으로 채우지 않는다
   */
  locked?: LockedPage
}

export interface LockedPage {
  title: string
  gate: ReactNode
}

export interface MemberRoute {
  page: MemberPageKey
  /** next(로그인 후 이동) · token(비밀번호 재설정) 등 */
  query: Record<string, string | undefined>
}

export interface HrefExtra {
  /** 게시판 상세·글쓰기 */
  id?: string
  q?: string
  p?: number | string
  /** 게시판 카테고리 id (T-149) */
  c?: string
  /** 고객 도메인 — 주소에 slug 를 넣지 않는다 (T-137) */
  noSlug?: boolean
}

/**
 * 페이지 주소 — 실제: /{slug} · /{slug}/{key}[/{id}][?q=&p=]
 * 미리보기: /{slug}/preview?{previewQuery}&page={key}[&id=][&q=&p=]
 */
export function pageHref(
  slug: string,
  key: string,
  previewQuery?: string,
  extra: HrefExtra = {},
): string {
  const params = new URLSearchParams()
  if (extra.c) params.set('c', extra.c)
  if (extra.q) params.set('q', extra.q)
  if (extra.p && Number(extra.p) > 1) params.set('p', String(extra.p))
  if (previewQuery) {
    const preview = new URLSearchParams(previewQuery)
    if (key !== 'home') preview.set('page', key)
    if (extra.id) preview.set('id', extra.id)
    params.forEach((value, name) => preview.set(name, value))
    return `/${slug}/preview?${preview.toString()}`
  }
  const base = extra.noSlug ? '' : `/${slug}`
  const path = key === 'home' ? base || '/' : `${base}/${key}${extra.id ? `/${extra.id}` : ''}`
  const search = params.toString()
  return search ? `${path}?${search}` : path
}

/** 샘플 콘텐츠의 섹션 하나 — 값은 문자열, 목록은 배열/객체 그대로 (렌더링 시 JSON 직렬화) */
export interface SampleSection {
  section_type: SectionType
  label: string
  settings: Record<string, string | unknown[] | Record<string, unknown>>
}

/** 템플릿 샘플 콘텐츠 (기획서 11.8) — 처음 적용할 때 테넌트 데이터로 복사되는 원본 */
export interface SampleContent {
  version: string
  /** 사이트 공통 정보 (상호·연락처·운영 시간·주소 등) */
  site: Record<string, string>
  /** 페이지 키 → 섹션 목록 */
  pages: Record<string, SampleSection[]>
}

export interface ResolvedSection {
  section: PublicSection
  editable: boolean
  /** 아직 샘플 값을 쓰고 있는 설정 키 */
  sampleKeys: string[]
}

/** 매니페스트 + 샘플 (화면 없음 — 미들웨어·라우팅 판단용) */
export interface CodeTemplateMeta {
  manifest: TemplateManifest
  sample: SampleContent
}

export interface CodeTemplateEntry extends CodeTemplateMeta {
  /** 템플릿 루트 컴포넌트 — 템플릿 전용 라우트는 정적 import, 미리보기는 지연 로드 */
  load: () => Promise<{ default: ComponentType<CodeTemplateProps> }>
}
