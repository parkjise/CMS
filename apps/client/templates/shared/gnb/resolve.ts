import type { TemplateManifest, TemplatePage } from '@cms/types'
import { applyMenu } from '@/lib/menuSettings'
import { menuLinks } from '@/lib/menuTree'
import { customPages, memberEnabled, pageHidden } from '@/lib/publicSite.types'
import { boardPageKey } from '@/lib/publicPosts'
import { pageHref, type CodeTemplateProps } from '../contracts'
import type { Entry } from './Gnb'

export type GnbContext = Pick<
  CodeTemplateProps,
  | 'site'
  | 'siteInfo'
  | 'tenantSlug'
  | 'onCustomDomain'
  | 'previewQuery'
  | 'pageKey'
  | 'menuTree'
  | 'menuItems'
  | 'boards'
> & { manifest: Pick<TemplateManifest, 'pages'> }

export function resolveGnb({
  site,
  siteInfo,
  tenantSlug,
  onCustomDomain,
  previewQuery,
  pageKey,
  manifest,
  menuTree = site.site_settings?.menu_tree,
  menuItems = site.site_settings?.menu_items,
  boards = site.boards ?? [],
}: GnbContext) {
  const noSlug = !!onCustomDomain && !previewQuery
  const href = (key: string) => pageHref(tenantSlug, key, previewQuery, { noSlug })
  const pages: TemplatePage[] = [
    ...manifest.pages.filter((p) => !pageHidden(site, p.key)),
    ...customPages(site).map(
      (p): TemplatePage => ({
        key: p.page_key,
        title: p.title,
        parent: p.parent_key ?? undefined,
        menu: p.parent_key ? 'sub' : p.show_in_menu ? 'gnb' : 'none',
        default_sections: [],
      })
    ),
  ]
  const keys = new Set(pages.map((p) => p.key))
  const main = pages.filter((p) => p.menu === 'gnb')
  const parent = (b: (typeof boards)[number]) => main.find((p) => p.key === b.menu_parent)?.key
  const boardLinks = (key?: string) =>
    boards
      .filter((b) => parent(b) === key)
      .map((b) => ({
        key: 'board:' + b.id,
        label: b.name,
        href: href(boardPageKey(b.slug)),
      }))
  const items: Entry[] = menuTree
    ? menuLinks(menuTree, {
        page: (key) => (keys.has(key) ? { href: href(key) } : null),
        board: (slug) => href(boardPageKey(slug)),
      })
    : applyMenu(
        [
          ...main.map((p) => ({
            key: p.key,
            label: p.title,
            href: href(p.key),
            children: [
              ...pages
                .filter((c) => c.parent === p.key && c.menu === 'sub')
                .map((c) => ({ key: c.key, label: c.tab_title ?? c.title, href: href(c.key) })),
              ...boardLinks(p.key),
            ],
          })),
          ...boardLinks(),
        ],
        menuItems,
        true
      )
  const base = noSlug ? '' : '/' + tenantSlug
  // 회원 경로는 템플릿 페이지 미리보기의 page 키가 아니다.
  const account: Entry[] = memberEnabled(site)
    ? [
        { label: '로그인', href: base + '/member/login' },
        { label: '회원가입', href: base + '/member/join' },
      ]
    : []
  return {
    items,
    account,
    home: href('home'),
    currentHref: href(pageKey),
    brand: siteInfo.brand_name || site.tenant.name,
    logoUrl: siteInfo.logo_url,
  }
}
