import type { PublicSitemapPost } from '@cms/types'
import { NOTICE_BOARD, boardPageKey, fetchSitemapPosts } from '@/lib/publicPosts'
import { fetchPublicSite } from '@/lib/publicSite'
import { customPages, pageOf, type PublicSite, routePages } from '@/lib/publicSite.types'
import { CUSTOM_HOST_HEADER } from '@/lib/siteHost'
import { CODE_TEMPLATE_MANIFESTS, codeTemplateKey } from '@/templates/manifests'

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000'

const customHostOf = (request: Request) => request.headers.get(CUSTOM_HOST_HEADER)

// 관리자 SEO 화면이 [생성 결과 확인]으로 읽는다 (T-225) — 누구나 보는 공개 문서
const XML_HEADERS = {
  'Content-Type': 'application/xml; charset=utf-8',
  'Access-Control-Allow-Origin': '*',
}

interface Context {
  params: Promise<{ tenant_slug: string }>
}

interface SitemapUrl {
  path: string
  lastmod: string
}

function escapeXml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

function buildSitemap(urls: Array<{ loc: string; lastmod: string }>): string {
  const items = urls
    .map(
      (u) =>
        `  <url>\n    <loc>${escapeXml(u.loc)}</loc>\n    <lastmod>${u.lastmod}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>1.0</priority>\n  </url>`
    )
    .join('\n')
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${items}\n</urlset>\n`
}

/** 메인 뒤에 붙는 주소 (T-140-C) — 테마형은 페이지 없이 게시판만 (T-141), 공지도 게시판으로 (T-176) */
function sitePaths(site: PublicSite, posts: PublicSitemapPost[]): SitemapUrl[] {
  const key = codeTemplateKey(site.template?.renderer === 'code' ? site.template.code : null)
  const manifest = CODE_TEMPLATE_MANIFESTS.find((m) => m.key === key)
  // 메뉴에서 숨긴 곳은 아직 준비 중일 수 있어 알리지 않는다. 주소로는 그대로 열린다
  // 메뉴 트리(T-223)에서 숨긴 연결 대상도 같은 뜻
  const hidden = new Set([
    ...(site.site_settings?.menu_items ?? [])
      .filter((item) => item.visible === false)
      .map((item) => item.key),
    ...(site.site_settings?.menu_hidden ?? []),
  ])
  const now = new Date().toISOString()
  // 숨긴 페이지 · 검색 결과 제외 페이지는 뺀다 (T-239)
  const unlisted = (key: string) => {
    const page = pageOf(site, key)
    return page?.is_public === false || page?.noindex === true
  }
  const pages = [
    ...(manifest?.pages ?? []).map((page) => page.key),
    // 직접 만든 공개 페이지 — 코드형 · 테마형 모두 (T-239 · T-240)
    ...customPages(site).map((page) => page.page_key),
    // 언어 버전 · 언어 홈 (T-284) — /{lang}, /{lang}/…
    ...routePages(site)
      .filter((page) => (page.locale ?? 'ko') !== 'ko')
      .map((page) => page.page_key),
  ]
    .filter((key) => key !== 'home' && !hidden.has(key) && !unlisted(key))
    .map((key) => ({ path: `/${key}`, lastmod: now }))
  // 검색 노출을 끈 게시판은 글까지 뺀다 (T-146)
  const boards = (site.boards ?? []).filter(
    (board) =>
      !hidden.has(`board:${board.id}`) &&
      board.seo_index !== false &&
      board.read_access !== 'MEMBER'
  )
  const newest = new Map<string, string>()
  const postUrls = posts.flatMap((post) => {
    // 테마형 공지는 boards 에 들어 있다 — 주소는 boardPageKey 가 /notice 로 (T-176)
    const base =
      post.is_system && manifest
        ? post.board_slug === NOTICE_BOARD && !hidden.has(NOTICE_BOARD)
          ? `/${NOTICE_BOARD}`
          : null
        : boards.some((board) => board.slug === post.board_slug)
          ? `/${boardPageKey(post.board_slug)}`
          : null
    if (!base) return []
    // 글은 최근 수정 순 — 처음 만난 값이 게시판의 최종 수정일
    if (!newest.has(post.board_slug)) newest.set(post.board_slug, post.updated_at)
    return [{ path: `${base}/${post.id}`, lastmod: post.updated_at }]
  })
  return [
    ...pages,
    ...boards.map((board) => ({
      path: `/${boardPageKey(board.slug)}`,
      lastmod: newest.get(board.slug) ?? now,
    })),
    ...postUrls,
  ]
}

export async function GET(request: Request, { params }: Context): Promise<Response> {
  const { tenant_slug } = await params
  const site = await fetchPublicSite(tenant_slug)
  if (!site) {
    return new Response(buildSitemap([]), { status: 200, headers: XML_HEADERS })
  }

  // 고객 도메인으로 들어오면 그 주소로 (T-137)
  const host = customHostOf(request)
  const base = host ? `https://${host}` : `${SITE_URL}/${tenant_slug}`
  const posts = (await fetchSitemapPosts(tenant_slug)) ?? []
  const xml = buildSitemap([
    { loc: base, lastmod: new Date().toISOString() },
    ...sitePaths(site, posts).map(({ path, lastmod }) => ({ loc: `${base}${path}`, lastmod })),
  ])

  return new Response(xml, {
    status: 200,
    headers: {
      ...XML_HEADERS,
      'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300',
    },
  })
}
