import { beforeAll, describe, expect, it, vi } from 'vitest'
import { render } from '@testing-library/react'
import type { FloatingLayout } from '@cms/types'
import type { PublicSite } from '@/lib/publicSite.types'
import { olivaManifest } from '@/templates/oliva/manifest'
import { olivaSample } from '@/templates/oliva/sample-content'
import { lumaManifest } from '@/templates/luma/manifest'
import { lumaSample } from '@/templates/luma/sample-content'
import { dynaManifest } from '@/templates/dyna/manifest'
import { dynaSample } from '@/templates/dyna/sample-content'
import { resolvePageSections, resolveSiteInfo } from '@/templates/shared/resolveSections'
import {
  dockCss,
  footerCss,
  footerSupports,
  readDockStyle,
  readFooterStyle,
} from '@/templates/shared/footerStyle'

vi.mock('swiper', () => ({
  default: class {
    destroy = vi.fn()
    autoplay = { running: true, start: vi.fn(), stop: vi.fn() }
  },
}))
vi.mock('swiper/modules', () => ({
  EffectCreative: {},
  EffectFade: {},
  A11y: {},
  Autoplay: {},
  Keyboard: {},
  Navigation: {},
  Pagination: {},
  Thumbs: {},
}))
vi.mock('gsap', () => ({
  gsap: { fromTo: vi.fn(), registerPlugin: vi.fn(), context: () => ({ revert: vi.fn() }) },
}))
vi.mock('gsap/ScrollTrigger', () => ({ ScrollTrigger: {} }))
vi.mock('@/lib/api', () => ({ publicApi: { get: vi.fn(), post: vi.fn() } }))
vi.mock('@/lib/recaptcha', () => ({ executeRecaptcha: vi.fn(async () => null) }))
vi.mock('@/templates/shared/board/CustomBoard', () => ({ CustomBoard: () => null }))

import OlivaTemplate from '@/templates/oliva/Template'
import LumaTemplate from '@/templates/luma/Template'
import DynaTemplate from '@/templates/dyna/Template'

/** T-413b 푸터 · 떠 있는 버튼 묶음 디자인 */

beforeAll(() => {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: false,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }))
  globalThis.ResizeObserver ??= class {
    observe() {}
    disconnect() {}
    unobserve() {}
  } as unknown as typeof ResizeObserver
})

const layout = (extra: Partial<FloatingLayout>): FloatingLayout => ({
  grouped: true,
  items: {},
  ...extra,
})

const siteWith = (floating: FloatingLayout | null): PublicSite =>
  ({
    member: { enabled: false, reservations: false, social_login: false },
    tenant: {
      id: 't-1',
      slug: 'demo',
      name: '데모',
      template_type: 'RESTAURANT',
      plan_type: 'BASIC',
      custom_domain: null,
    },
    sections: [],
    seo_settings: null,
    sns_settings: { instagram_url: 'https://instagram.com/x', show_in_footer: true },
    template: null,
    site_settings: floating ? { floating_layout: floating } : null,
  }) as unknown as PublicSite

const TEMPLATES = {
  oliva: { C: OlivaTemplate, manifest: olivaManifest, sample: olivaSample },
  luma: { C: LumaTemplate, manifest: lumaManifest, sample: lumaSample },
  dyna: { C: DynaTemplate, manifest: dynaManifest, sample: dynaSample },
} as const

const renderTpl = (key: keyof typeof TEMPLATES, floating: FloatingLayout | null) => {
  const { C, manifest, sample } = TEMPLATES[key]
  const site = siteWith(floating)
  return render(
    <div data-template={key}>
      <C
        site={site}
        tenantSlug="demo"
        pageKey="home"
        sections={resolvePageSections(manifest, sample, [], 'home')}
        siteInfo={{
          ...resolveSiteInfo(sample, site),
          phone: '02-123-4567',
          address: '서울시 중구 1',
        }}
        preview={false}
      />
    </div>
  )
}

describe('값 거르기', () => {
  it('틀린 색 · 칸은 버리고 간격은 범위 안으로', () => {
    const f = readFooterStyle(
      layout({
        footer: { bg: 'url(x)', color: '#fff', show: { terms: false, map: false } as never },
      })
    )!
    expect(f.bg).toBeNull()
    expect(f.color).toBe('#fff')
    expect(f.show).toEqual({ terms: false })
    expect(readDockStyle(layout({ dock: { gap: 99 } }))?.gap).toBe(40)
    expect(readFooterStyle(layout({}))).toBeNull()
  })
})

describe('CSS', () => {
  it('푸터 배경 · 글자 색 · 숨길 칸', () => {
    const css = footerCss(
      readFooterStyle(
        layout({
          footer: { bg: '#101010', color: '#eeeeee', show: { sns: false, copyright: false } },
        })
      ),
      'luma'
    )
    expect(css).toContain('[data-template] .luma-footer[data-footer-style]{background:#101010}')
    expect(css).toContain(':is(h2,h3,h4,p,span,a,address,small,dt,dd,li,strong){color:#eeeeee}')
    expect(css).toContain(
      "[data-footer-part~='sns'],[data-template] .luma-footer[data-footer-style] [data-footer-part~='copyright']{display:none}"
    )
  })

  it('못 하는 칸 — 다이나는 SNS, 올리바는 연락처', () => {
    expect(footerSupports('dyna')).not.toContain('sns')
    expect(footerSupports('oliva')).not.toContain('contact')
    expect(footerSupports('luma')).toContain('contact')
  })

  it('버튼 사이 간격', () => {
    const css = dockCss(readDockStyle(layout({ dock: { gap: 20 } })), 'dyna')
    expect(css).toContain('[data-floating-key="buttons"]{gap:20px}')
    expect(css).toContain('.quick-menu__rail{gap:20px}')
  })

  it('휴대폰 아래 막대 — 처음 값과 같으면 CSS 없음, 다이나 · 루마는 끄고 올리바는 켠다', () => {
    expect(dockCss(readDockStyle(layout({ dock: { mobileBar: true } })), 'dyna')).toBe('')
    expect(dockCss(readDockStyle(layout({ dock: { mobileBar: false } })), 'dyna')).toContain(
      '.quick-menu__bar{display:none}'
    )
    expect(dockCss(readDockStyle(layout({ dock: { mobileBar: false } })), 'luma')).toContain(
      '.luma-mbar{display:none}'
    )
    const oliva = dockCss(readDockStyle(layout({ dock: { mobileBar: true } })), 'oliva')
    expect(oliva).toContain(
      '[data-floating-key="buttons"][data-floating-key="buttons"]{left:0;right:0;bottom:0'
    )
    expect(oliva).toContain('padding-bottom:calc(64px')
  })
})

describe.each(['oliva', 'luma', 'dyna'] as const)('%s 푸터', (key) => {
  it('디자인 표시 · 칸 표시 · CSS', () => {
    const { container } = renderTpl(
      key,
      layout({ footer: { bg: '#123456', show: { copyright: false } }, dock: { gap: 4 } })
    )
    const footer = container.querySelector('footer[data-footer-style]')
    expect(footer?.getAttribute('data-footer-supports')).toContain('copyright')
    expect(footer?.querySelector('[data-footer-part="copyright"]')).not.toBeNull()
    expect(footer?.querySelector('[data-footer-part="terms"]')).not.toBeNull()
    const css = container.querySelector('style[data-footer-css]')?.textContent ?? ''
    expect(css).toContain('#123456')
    expect(css).toContain('gap:4px')
  })

  it('값이 없으면 예전 그대로 — CSS 없음', () => {
    const { container } = renderTpl(key, null)
    expect(container.querySelector('footer[data-footer-style]')).not.toBeNull()
    expect(container.querySelector('style[data-footer-css]')).toBeNull()
  })
})
