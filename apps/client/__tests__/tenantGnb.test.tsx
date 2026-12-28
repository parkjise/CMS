import { describe, it, expect } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { renderToStaticMarkup } from 'react-dom/server'
import { dynaManifest } from '@/templates/dyna/manifest'
import { resolveGnb, type GnbContext } from '@/templates/shared/gnb/resolve'
import { TenantGnb } from '@/templates/shared/gnb/TenantGnb'
import { gnbIds } from '@/templates/shared/gnb/registry'
import { findCodeTemplate } from '@/templates/registry'
import { CodeTemplateRenderer } from '@/templates/CodeTemplateRenderer'

const ctx: GnbContext = {
  manifest: dynaManifest,
  tenantSlug: 'myshop',
  siteInfo: { brand_name: '우리 상점', logo_url: '/custom.svg' },
  pageKey: 'about',
  site: {
    tenant: {
      id: '1',
      slug: 'myshop',
      name: '상점',
      template_type: 'COMPANY',
      plan_type: 'BASIC',
      custom_domain: null,
    },
    sections: [],
    seo_settings: null,
    sns_settings: null,
    template: null,
    member: { enabled: true, reservations: false, social_login: false },
  },
}
describe('공통 GNB', () => {
  it.each([...gnbIds])('%s 로고, 회원, 하위 메뉴 및 페이지 링크', (variant) => {
    const { container } = render(<TenantGnb {...ctx} variant={variant} />)
    expect(screen.getByAltText('우리 상점').closest('a')).toHaveAttribute('href', '/myshop')
    const toggle = screen.getByRole('button', { name: '메뉴 열기' })
    fireEvent.click(toggle)
    expect(container.querySelector('.tg-panel a[href="/myshop/about-history"]')).toBeTruthy()
    expect(container.querySelector('.tg-panel a[aria-current="page"]')).toHaveAttribute(
      'href',
      '/myshop/about'
    )
    expect(container.querySelector('a[href="/myshop/member/join"]')).toBeTruthy()
    fireEvent.keyDown(toggle, { key: 'Escape' })
    expect(container.querySelector('.tg-panel')).toBeNull()
  })
  it('그룹, 새 창, 게시판, 숨긴 페이지와 미리보기 주소', () => {
    const base = { target: null, slug: null, new_window: false, children: [] }
    const { container } = render(
      <TenantGnb
        {...ctx}
        variant="GNB005"
        previewQuery="tpl=TPL_DYNA&gnb=GNB005"
        menuTree={[
          {
            ...base,
            label: '소식',
            type: 'group',
            children: [
              {
                ...base,
                label: '외부',
                type: 'url',
                target: 'https://example.org',
                new_window: true,
              },
              { ...base, label: '게시판', type: 'board', slug: 'jobs' },
              { ...base, label: '없는 메뉴', type: 'page', target: 'missing' },
            ],
          },
        ]}
      />
    )
    fireEvent.click(screen.getByText('소식'))
    expect(screen.getByText('외부').closest('a')).toHaveAttribute('rel', 'noopener noreferrer')
    expect(container.querySelector('.tg-drop a[target="_blank"]')).toBeTruthy()
    expect(screen.getByText('게시판').closest('a')).toHaveAttribute(
      'href',
      '/myshop/preview?tpl=TPL_DYNA&gnb=GNB005&page=b%2Fjobs'
    )
    expect(screen.queryByText('없는 메뉴')).toBeNull()
  })
  it('메뉴 재정렬, 숨김, 커스텀 도메인, 회원 비활성, 빈 트리', () => {
    const data = resolveGnb({
      ...ctx,
      site: { ...ctx.site, member: undefined },
      onCustomDomain: true,
      menuItems: [
        { key: 'business', visible: true, label: '특별전' },
        { key: 'about', visible: false, label: null },
      ],
    })
    expect(data.items[0]).toMatchObject({ label: '특별전', href: '/business' })
    expect(data.items.some((x) => x.key === 'about')).toBe(false)
    expect(data.home).toBe('/')
    expect(data.account).toEqual([])
    expect(resolveGnb({ ...ctx, menuTree: [] }).items).toEqual([])
  })
  it.each(['dyna', 'oliva', 'luma'])('%s 템플릿 선택 적용과 기존 헤더 유지', async (key) => {
    const entry = findCodeTemplate(key)!
    const input = { entry, tenantSlug: 'myshop', site: ctx.site, pageKey: 'about', preview: true }
    const markup = async (variant?: 'GNB007') =>
      renderToStaticMarkup(await CodeTemplateRenderer({ ...input, gnbVariant: variant }))
    expect(await markup('GNB007')).toContain('data-tenant-gnb="GNB007"')
    expect(await markup()).not.toContain('data-tenant-gnb=')
  })
})
