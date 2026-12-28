/**
 * 템플릿 전용 라우트 공통 처리 (app/(code)/tpl-{key}/[tenant_slug]/[[...path]]).
 * 미들웨어가 /{slug}[/{page}[/{id}]] 를 /tpl-{key}/{slug}/... 로 rewrite 한다.
 *
 * - 테넌트가 실제로 이 템플릿을 쓰는지 다시 확인 — 템플릿을 바꾼 직후 미들웨어 기억 때문에
 *   잘못 들어오면 404 대신 전환 안내 화면 (곧 다시 불러옴, T-037-F)
 * - 페이지 키는 매니페스트에 있는 것만, 상세·글쓰기({id})는 BOARD 페이지만
 * - b/{게시판}[/{글}] 는 사용 중인 새 게시판만 (T-140-B) — 공지는 /notice 가 있어 /b/notice 는 404
 * - member/{page} 는 회원 화면을 직접 그리는 템플릿만 (T-124, 회원 기능 꺼져 있으면 404)
 */
import ContentTracker from '@/components/analytics/ContentTracker'
import { headers } from 'next/headers'
import { CUSTOM_HOST_HEADER } from '@/lib/siteHost'
import { boardSeoMeta, canonicalMeta, pageSeoMeta } from '@/lib/seoMeta'
import type { PublicBoard } from '@cms/types'
import type { Metadata } from 'next'
import { cookies } from 'next/headers'
import { notFound } from 'next/navigation'
import { EditToolbar } from '@/components/edit/EditToolbar'
import { FloatingButtons } from '@/components/layout/FloatingButtons'
import { floatingConfig } from '@/lib/floatingLayout'
import { KAKAO_BUTTON_TEMPLATES, snsShown } from './shared/snsDisplay'
import { isFormScreen, resolveBoardRoute } from '@/lib/boardRoute'
import { buildLocalBusinessJsonLd, serializeJsonLd } from '@/lib/jsonLd'
import { BOARD_PATH, NOTICE_BOARD, boardPageKey, fetchPublicPost } from '@/lib/publicPosts'
import { fetchSitePolicy } from '@/lib/fetchSitePolicy'
import { type PolicyKind, type SitePolicy, isPolicyKind, policyVersionParam } from '@/lib/sitePolicy'
import { fetchPublicSite } from '@/lib/publicSite'
import {
  routePages,
  memberEnabled,
  pageHidden,
  pageOf,
  type PublicSite,
} from '@/lib/publicSite.types'
import { countSampleSettings } from '@/lib/sampleCount'
import { isLockedPage, loadLockedPage, pageOfKey, withPageSections } from '@/lib/pageAccess'
import { CodeTemplateRenderer } from './CodeTemplateRenderer'
import { MEMBER_PAGES, MEMBER_SCREEN_TEMPLATES, isMemberPage, type MemberPageKey } from './memberPages'
import type { CodeTemplateEntry, LockedPage } from './shared/contracts'
import { TemplateSwitching } from './shared/TemplateSwitching'
import { PageLockGate } from './shared/lock/PageLockGate'

export interface CodeRouteParams {
  tenant_slug: string
  path?: string[]
}

interface Resolved {
  site: PublicSite
  pageKey: string
  detailId?: string
  pageTitle: string
  /** 방문자 회원 화면 (T-124) */
  memberPage?: MemberPageKey
  /** 새 게시판 화면 (T-140-B) */
  board?: PublicBoard
  /** 새 게시판의 글 제목 — 메타 제목 */
  postTitle?: string
  /** 이용약관 · 개인정보처리방침 (T-200) */
  policy?: SitePolicy
}

/** 테넌트는 있는데 지금 다른 템플릿을 쓴다 — 방금 바꿨고 미들웨어가 아직 이전 템플릿을 기억하는 중 */
export const SWITCHING = 'switching'
type Resolution = Resolved | typeof SWITCHING | null

const usesTemplate = (entry: CodeTemplateEntry, site: PublicSite): boolean =>
  site.template?.code?.toLowerCase() === entry.manifest.id.toLowerCase()

async function resolveMember(
  entry: CodeTemplateEntry,
  params: CodeRouteParams,
): Promise<Resolution> {
  const [, page, ...extra] = params.path ?? []
  if (extra.length > 0 || !isMemberPage(page)) return null
  if (!MEMBER_SCREEN_TEMPLATES.has(entry.manifest.key)) return null
  const site = await fetchPublicSite(params.tenant_slug)
  if (!site || !memberEnabled(site)) return null
  if (!usesTemplate(entry, site)) return SWITCHING
  return { site, pageKey: 'member', pageTitle: MEMBER_PAGES[page], memberPage: page }
}

async function resolveBoard(
  entry: CodeTemplateEntry,
  params: CodeRouteParams,
): Promise<Resolution> {
  const site = await fetchPublicSite(params.tenant_slug)
  if (!site) return null
  if (!usesTemplate(entry, site)) return SWITCHING
  const route = await resolveBoardRoute(site, params.tenant_slug, (params.path ?? []).slice(1))
  if (!route) return null
  return {
    site,
    pageKey: boardPageKey(route.board.slug),
    detailId: route.detailId,
    pageTitle: route.board.name,
    board: route.board,
    postTitle: route.post?.title,
  }
}

async function resolvePolicy(
  entry: CodeTemplateEntry,
  params: CodeRouteParams,
  kind: PolicyKind,
): Promise<Resolution> {
  if ((params.path ?? []).length !== 1) return null
  const site = await fetchPublicSite(params.tenant_slug)
  if (!site) return null
  if (!usesTemplate(entry, site)) return SWITCHING
  const policy = await fetchSitePolicy(params.tenant_slug, kind)
  if (!policy) return null
  return { site, pageKey: kind, pageTitle: policy.title, policy }
}

async function resolve(entry: CodeTemplateEntry, params: CodeRouteParams): Promise<Resolution> {
  if (params.path?.[0] === 'member') return resolveMember(entry, params)
  const first = params.path?.[0]
  if (isPolicyKind(first)) return resolvePolicy(entry, params, first)
  if (params.path?.[0] === BOARD_PATH) return resolveBoard(entry, params)
  const [pageKey = 'home', detailId, ...extra] = params.path ?? []
  const page = entry.manifest.pages.find((p) => p.key === pageKey)
  // 여러 단계 직접 페이지 (T-267) — /about/team 처럼 전체 경로가 직접 만든 페이지 주소면 그 페이지.
  // 게시판 페이지의 글 상세(/{page}/{글})는 아래 기존 규칙으로
  const path = params.path ?? []
  const hasDetail = Boolean(page && (page.detail || page.default_sections.includes('BOARD')))
  if (path.length > 1 && !(page && path.length === 2 && hasDetail)) {
    const site = await fetchPublicSite(params.tenant_slug)
    if (!site) return null
    const fullKey = path.map((s) => decodeURIComponent(s)).join('/')
    const nested = routePages(site).find((p) => p.page_key === fullKey)
    if (!nested) return null
    if (!usesTemplate(entry, site)) return SWITCHING
    return { site, pageKey: nested.page_key, pageTitle: nested.title }
  }
  if (extra.length > 0 || pageKey === 'home' && params.path?.length) return null
  if (page && detailId && !hasDetail) return null
  // 매니페스트에 없는 주소는 직접 만든 페이지만 (T-239) — 상세 주소는 없다
  if (!page && detailId) return null

  const site = await fetchPublicSite(params.tenant_slug)
  if (!site) return null
  // 없는 주소는 템플릿 전환 안내가 아니라 404 — 직접 만든 페이지인지 먼저 본다
  const custom = page ? null : routePages(site).find((p) => p.page_key === pageKey)
  if (!page && !custom) return null
  if (!usesTemplate(entry, site)) return SWITCHING

  if (!page) return custom ? { site, pageKey, pageTitle: custom.title } : null
  // 숨긴 템플릿 기본 페이지 (T-239)
  if (pageHidden(site, pageKey)) return null
  return {
    site,
    pageKey,
    detailId: detailId ? decodeURIComponent(detailId) : undefined,
    pageTitle: detailId === 'write' ? '글쓰기' : (page.tab_title ?? page.title),
  }
}

export async function codeRouteMetadata(
  entry: CodeTemplateEntry,
  params: CodeRouteParams,
): Promise<Metadata> {
  const resolved = await resolve(entry, params)
  if (!resolved) return { title: '페이지를 찾을 수 없습니다', robots: { index: false, follow: false } }
  if (resolved === SWITCHING) return { robots: { index: false, follow: false } }
  // 메인은 [tenant_slug] 레이아웃 메타 그대로 + 대표 주소
  if (resolved.pageKey === 'home') return canonicalMeta(resolved.site)
  const path = [resolved.pageKey, resolved.detailId].filter(Boolean).join('/')
  // 공지 상세는 글 제목으로 (T-139) — 샘플 글이면 없어서 페이지 제목
  const post =
    resolved.pageKey === NOTICE_BOARD && resolved.detailId
      ? await fetchPublicPost(params.tenant_slug, NOTICE_BOARD, resolved.detailId)
      : null
  const title = `${resolved.postTitle ?? post?.title ?? resolved.pageTitle} | ${resolved.site.tenant.name}`
  // 페이지별 검색 설정 (T-239) — 목록 화면에만, 글 · 상세 화면은 글 제목 그대로
  const listPage =
    !resolved.detailId && !resolved.board && !resolved.policy && !resolved.memberPage
      ? pageOf(resolved.site, resolved.pageKey)
      : null
  const pageMeta = listPage !== null ? pageSeoMeta(listPage, title) : { title }
  return {
    ...pageMeta,
    ...(resolved.memberPage ? {} : canonicalMeta(resolved.site, `/${path}`, listPage)),
    // 상담 상세(개인 문의) · 회원 화면은 검색엔진 색인 제외. 그 밖에는 키를 넣지 않는다 —
    // undefined 도 레이아웃의 검색 노출 설정(T-129)을 덮어써 서브 페이지가 숨겨지지 않는다
    ...((resolved.pageKey === 'consult' && resolved.detailId) || resolved.memberPage
      ? { robots: { index: false, follow: false } }
      : {}),
    ...(resolved.board ? boardSeoMeta(resolved.board, resolved.site.tenant.name, resolved.postTitle) : {}),
    // 회원 글쓰기 · 고치기 화면은 검색에 내지 않는다 (T-150-B)
    ...(resolved.board && isFormScreen(resolved.detailId) ? { robots: { index: false, follow: false } } : {}),
  }
}

export async function CodeRoutePage({
  entry,
  params,
  searchParams,
}: {
  entry: CodeTemplateEntry
  params: CodeRouteParams
  searchParams: Record<string, string | undefined>
}) {
  const resolved = await resolve(entry, params)
  if (!resolved) notFound()
  if (resolved === SWITCHING) return <TemplateSwitching />
  const onCustomDomain = Boolean((await headers()).get(CUSTOM_HOST_HEADER))
  const { pageKey, detailId, memberPage, board } = resolved
  let { site } = resolved
  // 이전 버전 (?v=2, T-224) — 없는 버전이면 404
  const version = resolved.policy ? policyVersionParam(searchParams.v) : null
  const policy =
    resolved.policy && version !== null && version !== resolved.policy.version
      ? await fetchSitePolicy(params.tenant_slug, resolved.policy.kind, version)
      : resolved.policy
  if (resolved.policy && !policy) notFound()
  // 잠긴 페이지 (T-306) — 쿠키 토큰으로 섹션을 받고, 안 되면 잠금 화면
  const lockedPage = memberPage || board || policy ? undefined : pageOfKey(site, pageKey)
  let locked: LockedPage | undefined
  if (lockedPage && isLockedPage(lockedPage)) {
    const result = await loadLockedPage(params.tenant_slug, lockedPage, await cookies())
    if (result.kind === 'open') site = withPageSections(site, result.sections)
    else
      locked = {
        title: lockedPage.title,
        gate: (
          <PageLockGate
            tenantSlug={params.tenant_slug}
            pageKey={pageKey}
            title={lockedPage.title}
            lock={result.lock}
            memberEnabled={memberEnabled(site)}
          />
        ),
      }
  }
  const pageSections = locked
    ? []
    : site.sections.filter((s) => (s.page_key ?? 'home') === pageKey)

  return (
    <>
      {pageKey === 'home' && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(buildLocalBusinessJsonLd(site)) }}
        />
      )}
      {!memberPage && <EditToolbar sampleCount={countSampleSettings(pageSections)} />}
      {/* 콘텐츠 성과 수집 (T-290) — 회원 · 약관 화면은 빼고 */}
      {!memberPage && !policy && <ContentTracker slug={params.tenant_slug} pageKey={pageKey} />}
      <CodeTemplateRenderer
        entry={entry}
        site={site}
        tenantSlug={params.tenant_slug}
        onCustomDomain={onCustomDomain}
        pageKey={pageKey}
        detailId={detailId}
        query={{ q: searchParams.q, p: searchParams.p, c: searchParams.c }}
        member={memberPage ? { page: memberPage, query: searchParams } : undefined}
        board={board}
        policy={policy ?? undefined}
        locked={locked}
      />
      {/* 관리자 로그인 · 편집 모드 진입 (T-125-A — 예전엔 코드형 템플릿에 입구가 없었음).
          카카오 · 상단으로는 템플릿 퀵메뉴가 맡으므로 끄고, 오른쪽 퀵메뉴와 겹치지 않게 왼쪽 */}
      {!memberPage && (
        <FloatingButtons
          tenantSlug={params.tenant_slug}
          // 빠른 메뉴가 없는 템플릿은 공통 카카오톡 버튼 — 관리자 노출 · 위치를 따른다 (T-331)
          kakaoUrl={KAKAO_BUTTON_TEMPLATES.has(entry.manifest.key) ? (site.sns_settings?.kakao_url ?? null) : null}
          showKakao={snsShown(site.sns_settings).floating}
          kakaoPosition={site.sns_settings?.floating_position ?? 'BOTTOM_RIGHT'}
          withScrollTop={false}
          side="left"
          floating={floatingConfig(site, pageKey, onCustomDomain ? '' : `/${params.tenant_slug}`)}
        />
      )}
    </>
  )
}
