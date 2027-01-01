import { beforeAll, describe, expect, it, vi } from 'vitest'
import { render } from '@testing-library/react'
import type { HeaderStyle } from '@cms/types'
import type { PublicSite } from '@/lib/publicSite.types'
import { olivaManifest } from '@/templates/oliva/manifest'
import { olivaSample } from '@/templates/oliva/sample-content'
import { lumaManifest } from '@/templates/luma/manifest'
import { lumaSample } from '@/templates/luma/sample-content'
import { dynaManifest } from '@/templates/dyna/manifest'
import { dynaSample } from '@/templates/dyna/sample-content'
import { resolvePageSections, resolveSiteInfo } from '@/templates/shared/resolveSections'
import {
  headerCss,
  headerHidden,
  headerSupports,
  noticeHref,
  readHeaderStyle,
} from '@/templates/shared/headerStyle'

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

/** T-413a 헤더 디자인 — 사이트 공통 값을 세 템플릿 헤더에 */

beforeAll(() => {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: false,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }))
  // 다이나 헤더가 메뉴 폭을 잰다
  globalThis.ResizeObserver ??= class {
    observe() {}
    disconnect() {}
    unobserve() {}
  } as unknown as typeof ResizeObserver
})

const layout = (header: HeaderStyle) => ({ grouped: true, items: {}, header })

const siteWith = (header: HeaderStyle | null, template_type = 'RESTAURANT'): PublicSite =>
  ({
    member: { enabled: false, reservations: false, social_login: false },
    tenant: {
      id: 't-1',
      slug: 'demo',
      name: '데모',
      template_type,
      plan_type: 'BASIC',
      custom_domain: null,
    },
    sections: [],
    seo_settings: null,
    sns_settings: null,
    template: null,
    site_settings: header ? { floating_layout: layout(header) } : null,
  }) as PublicSite

const TEMPLATES = {
  oliva: { C: OlivaTemplate, manifest: olivaManifest, sample: olivaSample },
  luma: { C: LumaTemplate, manifest: lumaManifest, sample: lumaSample },
  dyna: { C: DynaTemplate, manifest: dynaManifest, sample: dynaSample },
} as const

const renderTpl = (key: keyof typeof TEMPLATES, header: HeaderStyle | null, pageKey = 'home') => {
  const { C, manifest, sample } = TEMPLATES[key]
  const site = siteWith(header)
  return render(
    <div data-template={key}>
      <C
        site={site}
        tenantSlug="demo"
        pageKey={pageKey}
        sections={resolvePageSections(manifest, sample, [], pageKey)}
        siteInfo={{ ...resolveSiteInfo(sample, site), phone: '02-123-4567' }}
        preview={false}
      />
    </div>
  )
}

describe('값 거르기', () => {
  it('틀린 값은 버리고 숫자는 범위 안으로', () => {
    const s = readHeaderStyle(
      layout({
        bg: 'red;}body{display:none',
        color: '#fff',
        height: 999,
        shape: 'circle' as never,
        notice: { text: '  1월 휴무  ', href: 'page:notice' },
      })
    )!
    expect(s.bg).toBeNull()
    expect(s.color).toBe('#fff')
    expect(s.height).toBe(160)
    expect(s.shape).toBeNull()
    expect(s.notice?.text).toBe('1월 휴무')
  })

  it('안내 띠 글이 비면 띠 없음 · 값이 없으면 null', () => {
    expect(readHeaderStyle(layout({ notice: { text: '  ' } }))?.notice).toBeNull()
    expect(readHeaderStyle({ grouped: true, items: {} })).toBeNull()
    expect(readHeaderStyle(null)).toBeNull()
  })

  it('숨길 페이지 · 안내 띠 링크', () => {
    const s = readHeaderStyle(layout({ hiddenPages: ['about'] }))
    expect(headerHidden(s, 'about')).toBe(true)
    expect(headerHidden(s, 'home')).toBe(false)
    const toPage = (k: string) => (k === 'notice' ? '/demo/notice' : undefined)
    expect(noticeHref('page:notice', toPage)).toBe('/demo/notice')
    expect(noticeHref('page:gone', toPage)).toBeNull()
    expect(noticeHref('https://a.kr', toPage)).toBe('https://a.kr')
    expect(noticeHref('javascript:alert(1)', toPage)).toBeNull()
    expect(noticeHref('//evil.com', toPage)).toBeNull()
  })
})

describe('CSS', () => {
  it('모든 규칙을 템플릿 묶음 안으로 — 미디어 안도', () => {
    const css = headerCss(
      readHeaderStyle(layout({ bg: '#112233', mobileMenu: 'full', menuAlign: 'center' })),
      'oliva'
    )
    expect(css).toContain('[data-template] .oliva-header[data-header-style]{background:#112233}')
    expect(css).toMatch(/@media \(max-width:820px\)\{\[data-template\] \.oliva-drawer\{/)
    expect(css).toMatch(
      /@media \(min-width:821px\)\{\[data-template\] \.oliva-header\[data-header-style\] \.oliva-header__nav\{margin-inline:auto\}/
    )
  })

  it('스크롤한 뒤 · 그림자 · 애니메이션', () => {
    const css = headerCss(
      readHeaderStyle(layout({ scrolledBg: '#ffffffee', scrolledShadow: false, anim: 'down' })),
      'luma'
    )
    expect(css).toContain(
      '.luma-header[data-header-style][data-scrolled]{background:#ffffffee;box-shadow:none}'
    )
    expect(css).toContain(
      '@keyframes cms-header-down{from{opacity:0;translate:0 -100%}to{opacity:1;translate:none}}'
    )
  })

  it('높이 — 다이나는 메인 비주얼을 그만큼 당기고, 위로 넣기면 당기지 않는다', () => {
    const over = headerCss(readHeaderStyle(layout({ height: 100 })), 'dyna')
    expect(over).toContain('.header[data-header-style]{height:100px}')
    expect(over).toContain(
      '.hero-slider,[data-template] .sub-hero,[data-template] .sub-hero--plain{margin-top:-100px}'
    )
    const above = headerCss(readHeaderStyle(layout({ place: 'above' })), 'dyna')
    expect(above).toContain('{margin-top:0}')
  })

  it('올리바 — 안내 띠만큼 본문을 내리고, 겹치기는 못 한다 (첫 화면이 꽉 찬 사진이 아님)', () => {
    const s = readHeaderStyle(layout({ place: 'overlap', notice: { text: '공지' } }))
    expect(headerCss(s, 'oliva', { notice: true, visual: true })).toContain(
      '#main.oliva-main{padding-top:132px}'
    )
    expect(headerSupports('oliva')).not.toContain('place')
  })

  it('루마 — 높이는 --header-h 로, 숨기면 0', () => {
    const s = readHeaderStyle(layout({ height: 90, mobileHeight: 56 }))
    const css = headerCss(s, 'luma')
    expect(css).toContain('[data-luma-root]{--header-h:90px}')
    expect(css).toContain(
      '@media (max-width:640px){[data-template] [data-luma-root]{--header-h:56px}}'
    )
    expect(headerCss(s, 'luma', { hidden: true })).toContain('--header-h:0px')
  })

  it('못 하는 칸 — 올리바는 로고 크기가 없다', () => {
    expect(headerSupports('oliva')).not.toContain('logoHeight')
    expect(headerSupports('luma')).toContain('logoHeight')
    expect(headerCss(readHeaderStyle(layout({ logoHeight: 40 })), 'oliva')).not.toContain('40px')
  })
})

describe.each(['oliva', 'luma', 'dyna'] as const)('%s 헤더', (key) => {
  it('디자인 표시 · 안내 띠 · CSS', () => {
    const { container } = renderTpl(key, {
      bg: '#123456',
      notice: { text: '설 연휴 안내', href: 'https://a.kr' },
    })
    const header = container.querySelector('[data-header-style]')
    expect(header?.getAttribute('data-header-supports')).toContain('notice')
    const notice = container.querySelector('[data-header-notice] a')
    expect(notice?.textContent).toBe('설 연휴 안내')
    expect(notice?.getAttribute('target')).toBe('_blank')
    expect(container.querySelector('style[data-header-css]')?.textContent).toContain('#123456')
  })

  it('숨길 페이지에서는 헤더를 그리지 않는다', () => {
    const { container } = renderTpl(key, { hiddenPages: ['home'], notice: { text: '공지' } })
    expect(container.querySelector('[data-header-style]')).toBeNull()
    expect(container.querySelector('[data-header-notice]')).toBeNull()
  })

  it('값이 없으면 예전 그대로 — CSS 없음', () => {
    const { container } = renderTpl(key, null)
    expect(container.querySelector('[data-header-style]')).not.toBeNull()
    expect(container.querySelector('style[data-header-css]')).toBeNull()
  })
})

describe('루마 위로 넣기', () => {
  it('홈에서도 겹치는 투명 헤더를 끈다', () => {
    const over = renderTpl('luma', { bg: '#000000' })
    expect(over.container.querySelector('.luma-header')?.className).not.toContain('is-scrolled')
    over.unmount()
    const above = renderTpl('luma', { place: 'above' })
    expect(above.container.querySelector('.luma-header')?.className).toContain('is-scrolled')
  })
})
